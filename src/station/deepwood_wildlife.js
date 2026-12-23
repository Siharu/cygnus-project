// Deepwood's own woodland ecology. Native pixel sprites on terrain-grounded
// actors, compact deterministic territories, and local weather/shyness.
// All coordinates in the model are map-local; the scene group supplies DW_X/Z.
import {DW_X,DW_Z,dwRand,dwNearest,dwLakeDistance,dwElevation} from './deepwood_layout.js';
import {birdsNeedShelter,birdsMayReturn} from './bird_weather.js';
import {routeClear} from './woodland.js';
import {deepwoodIrradiance} from './deepwood_natural_light.js';
import {createTreeLimbGeometry,planSolidTree,treeSpine} from './deepwood_tree_mesh.js';
const TAU=Math.PI*2,cl=(x,a,b)=>Math.max(a,Math.min(b,x)),distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const woodlandBird=kind=>kind==='bird'||kind.startsWith('bird_');
export const WILD_SPEC={
 deer_doe:{n:8,rows:5,art:"deer_doe_directions.png",cw:96,ch:96,w:2.88,h:2.88,sh:1.62,walk:1.10,flee:13.5,alert:12.4,bolt:7.0,clear:.43},
 deer_stag:{n:8,rows:5,art:"deer_stag_directions.png",cw:96,ch:96,w:3.10,h:3.10,sh:1.78,walk:1.05,flee:12.9,alert:13.5,bolt:7.4,clear:.45},
 fox:{n:5,cw:84,ch:54,w:2.15,h:1.36,sh:1.05,walk:1.85,flee:6.6,alert:9,bolt:4.6,clear:.22},
 hare:{n:5,cw:64,ch:60,w:1.05,h:.98,sh:.57,walk:2.05,flee:7.1,alert:7.5,bolt:3.8,clear:.18},
 squirrel:{n:5,cw:72,ch:60,w:1.10,h:.92,sh:.58,walk:1.65,flee:5.4,alert:6.2,bolt:3.0,clear:.15},
 frog:{n:4,cw:56,ch:48,w:.70,h:.60,sh:.42,walk:1.05,flee:2.8,alert:3.8,bolt:2.1,clear:.12},
 bird:{n:6,cw:60,ch:60,w:.72,h:.72,sh:.35,walk:.65,flee:3.2,alert:5.5,bolt:2.8,clear:.14},
 bird_redbreast:{n:6,cw:60,ch:60,w:.67,h:.67,sh:.34,walk:.65,flee:3.0,alert:5.4,bolt:2.8,clear:.13},
 bird_jay:{n:6,cw:60,ch:60,w:.91,h:.91,sh:.43,walk:.76,flee:3.6,alert:6.3,bolt:3.1,clear:.17},
 bird_raven:{n:6,cw:96,ch:96,w:1.45,h:1.45,sh:.63,walk:.87,flee:4.8,alert:8.2,bolt:4.2,clear:.24},
 bird_woodpecker:{n:6,cw:60,ch:60,w:.84,h:.84,sh:.37,walk:.68,flee:3.9,alert:6.0,bolt:3.2,clear:.15},
 bird_goldfinch:{n:6,cw:60,ch:60,w:.61,h:.61,sh:.29,walk:.65,flee:3.5,alert:5.4,bolt:2.6,clear:.12},
 bird_white_owl:{n:6,cw:96,ch:96,w:1.42,h:1.42,sh:.54,walk:.52,flee:5.8,alert:10.0,bolt:4.6,clear:.22},
 bird_macaw:{n:6,cw:96,ch:96,w:1.48,h:1.48,sh:.58,walk:.62,flee:5.6,alert:9.5,bolt:4.8,clear:.23},
};
const isDeer=k=>k.startsWith('deer_');
// Each habitat is off the walking line, but visible across it. Herds and
// flocks use their own uneven adjacent territories; never a spawn grid.
const TERRITORIES=[
 {x:-9,z:-7,k:['squirrel','bird','bird_redbreast','bird_redbreast'],range:7},
 {x:13,z:-26,k:['hare','bird_jay','bird_jay'],range:8},
 {x:-4,z:-65,k:['deer_doe','deer_doe','deer_stag'],range:12,herd:'grove'},
 {x:16,z:-79,k:['squirrel','squirrel','bird','bird_jay'],range:9},
 {x:-21,z:-88,k:['fox','hare','bird_redbreast'],range:10},
 {x:-44,z:-103,k:['squirrel','bird_jay'],range:7},
 {x:22,z:-102,k:['deer_doe','deer_doe'],range:12,herd:'lake-valley'},
 {x:54,z:-118,k:['deer_stag','deer_doe'],range:10,herd:'lake-bank'},
 {x:62,z:-123,k:['frog','frog','bird','bird','bird_redbreast'],range:6},
 {x:7,z:-138,k:['fox','squirrel','bird_jay','bird_redbreast'],range:9},
 {x:-28,z:-153,k:['hare','hare','bird','bird_jay'],range:11},
 {x:-49,z:-181,k:['deer_doe','deer_doe','deer_stag'],range:13,herd:'balanced-stone'},
 {x:13,z:-198,k:['fox','hare','squirrel','bird_redbreast'],range:9},
 {x:25,z:-220,k:['bird_jay','bird_jay','bird'],range:7},
 // Additional species do not reshuffle the already reviewed herds.
 {x:-12,z:-47,k:['bird_goldfinch','bird_goldfinch','bird_woodpecker'],range:9},
 {x:24,z:-115,k:['bird_raven','bird_raven','bird_goldfinch'],range:12},
 {x:-36,z:-167,k:['bird_woodpecker','bird_woodpecker','bird_raven','bird_goldfinch'],range:12},
];
function makeOpen(trees,rocks,kind){
 const s=WILD_SPEC[kind],margin=s.clear;
 return (x,z)=>{
  if(x<-76||x>81||z<-234||z>22||dwLakeDistance(x,z)<(kind==='frog'?.6:1.35)+margin)return false;
  if(dwNearest(x,z).d>27)return false;
  if(Math.hypot(x,z-11)<5.0||Math.hypot(x,z-20)<5.0)return false;
  if(trees.some(t=>Math.hypot(t.x-x,t.z-z)<t.r*.9+margin))return false;
  if(rocks.some(r=>Math.hypot(r.x-x,r.z-z)<r.r+margin))return false;
  return true;
 };
}
function clearSegment(a,b,open){return routeClear([a.x,a.z],[b.x,b.z],open);}
function pickTerritory(center,range,open,R,occupied){
 for(let j=0;j<90;j++){
  // A small circular, progressively irregular search around the intended
  // habitat. Keep the initial anchor away from other animals.
  const a=R()*TAU,r=range*.65*Math.sqrt(R());
  const p={x:center.x+Math.cos(a)*r,z:center.z+Math.sin(a)*r};
  if(!open(p.x,p.z)||occupied.some(o=>distance(o,p)<o.s+.46))continue;
  const nodes=[p];
  for(let k=0;k<55&&nodes.length<5;k++){
   const angle=R()*TAU,rr=range*(.30+R()*.40);
   const q={x:p.x+Math.cos(angle)*rr,z:p.z+Math.sin(angle)*rr};
   if(open(q.x,q.z)&&nodes.every(n=>distance(n,q)>range*.18)&&clearSegment(p,q,open))nodes.push(q);
  }
  if(nodes.length>=3)return nodes;
 }
 return null;
}
export function planDeepwoodWildlife({trees=[],rockSites=[],seed=0xb7a0d17}={}){
 const R=dwRand(seed),out=[],occupied=[];
 for(let i=0;i<TERRITORIES.length;i++){
  const q=TERRITORIES[i];
  for(let n=0;n<q.k.length;n++){
   const kind=q.k[n],open=makeOpen(trees,rockSites,kind);
   const nodes=pickTerritory({x:q.x,z:q.z},q.range,open,R,occupied);
   if(!nodes)continue;
   const p=nodes[0],s=WILD_SPEC[kind];
   const scale=isDeer(kind)?(kind==='deer_doe'?.82+R()*.13:.94+R()*.08):.88+R()*.19;
   occupied.push({...p,s:s.clear*scale+.12});
   out.push({kind,x:p.x,z:p.z,nodes,group:q.herd|| (woodlandBird(kind)?'flock-'+i:null),
    scale,seed:(R()*0xffffffff)>>>0});
  }
 }
 return out;
}
/** The one white owl lives on a real, low dead bough of an old tree,
 * never on a floating invisible waypoint. Its perch is chosen only from
 * the final wild-tree layout and faces the trail away from the trunk. */
export function planWhiteOwlPerch(trees=[],rocks=[],seed=0x0a11f0){
 const R=dwRand(seed),options=trees.map((t,i)=>({t,i,n:dwNearest(t.x,t.z)}))
  .filter(({t,n})=>t.h>=12&&t.r>=.6&&n.path.id==='grove'&&t.z>-106&&t.z<-54&&n.d>=4.9&&n.d<=10.7)
  .sort((a,b)=>(Math.abs(a.t.z+67)*.13+Math.abs(a.n.d-7))-(Math.abs(b.t.z+67)*.13+Math.abs(b.n.d-7)));
 for(const {t,i,n} of options){
  const solid=planSolidTree(t,i),height=2.85+R()*.4,at=(height+.23)/(t.h+.23),[sx,sz]=treeSpine(at,solid.v,solid.giant);
  const ca=Math.cos(solid.yaw),sa=Math.sin(solid.yaw),cx=t.x+(sx*ca+sz*sa)*t.r*.84,cz=t.z+(-sx*sa+sz*ca)*t.r*.84;
  const d=Math.hypot(n.px-cx,n.pz-cz)||1,dx=(n.px-cx)/d,dz=(n.pz-cz)/d,r=cl(t.r*.21,.15,.31);
  const start=[cx+dx*t.r*.42,t.gy+height,cz+dz*t.r*.42],end=[cx+dx*(t.r+1.78),t.gy+height+.38,cz+dz*(t.r+1.78)];
  const u=.83,x=start[0]+(end[0]-start[0])*u,z=start[2]+(end[2]-start[2])*u,y=start[1]+(end[1]-start[1])*u+r*.72+.015;
  const open=makeOpen(trees,rocks,'bird_white_owl');
  if(!open(x,z)||Math.hypot(x-n.px,z-n.pz)<n.path.width+.65)continue;
  const nodes=[{x,z}];
  for(let j=0;j<100&&nodes.length<5;j++){
   const a=R()*TAU,len=7+R()*10,q={x:x+Math.cos(a)*len,z:z+Math.sin(a)*len};
   if(open(q.x,q.z)&&nodes.every(v=>distance(v,q)>2.5)&&clearSegment({x,z},q,open))nodes.push(q);
  }
  if(nodes.length<3)continue;
  return {kind:'bird_white_owl',x,z,nodes,group:null,scale:1,seed:0x0a11f0,perch:{x,y,z,start,end,r,variant:solid.v,treeIndex:i,treeX:t.x,treeZ:t.z}};
 }
 return null;
}

/** A small population of canopy macaws. Give each a real bough in
 * a different patch of forest so they are found by exploring, not arranged
 * as three props in a row. Uses distinct existing stems from the final map. */
export function planMacawPerches(trees=[],rocks=[],avoidTree=-1,seed=0x4ca4f){
 const R=dwRand(seed),out=[],used=new Set([avoidTree]),open=makeOpen(trees,rocks,'bird_macaw');
 for(const patch of [{path:'grove',x:10,z:-89},{path:'lake',x:28,z:-109},{path:'lake',x:48,z:-107}]){
  const options=trees.map((t,i)=>({t,i,n:dwNearest(t.x,t.z)}))
   .filter(({t,i,n})=>!used.has(i)&&t.h>10&&t.r>.5&&n.path.id===patch.path&&n.d>=4.9&&n.d<=12)
   .sort((a,b)=>Math.hypot(a.t.x-patch.x,a.t.z-patch.z)-Math.hypot(b.t.x-patch.x,b.t.z-patch.z));
  for(const {t,i,n} of options){
   if(out.some(q=>distance(q,t)<8))continue;
   const solid=planSolidTree(t,i),height=3.1+R()*1.1,at=(height+.23)/(t.h+.23),[sx,sz]=treeSpine(at,solid.v,solid.giant);
   const ca=Math.cos(solid.yaw),sa=Math.sin(solid.yaw),cx=t.x+(sx*ca+sz*sa)*t.r*.84,cz=t.z+(-sx*sa+sz*ca)*t.r*.84;
   const d=Math.hypot(n.px-cx,n.pz-cz)||1,dx=(n.px-cx)/d,dz=(n.pz-cz)/d,r=cl(t.r*.19,.13,.29);
   const start=[cx+dx*t.r*.43,t.gy+height,cz+dz*t.r*.43],end=[cx+dx*(t.r+1.58),t.gy+height+.32+R()*.25,cz+dz*(t.r+1.58)];
   const u=.78,x=start[0]+(end[0]-start[0])*u,z=start[2]+(end[2]-start[2])*u,y=start[1]+(end[1]-start[1])*u+r*.68+.015;
   if(!open(x,z)||Math.hypot(x-n.px,z-n.pz)<n.path.width+.60)continue;
   const nodes=[{x,z}];
   for(let j=0;j<100&&nodes.length<5;j++){
    const a=R()*TAU,len=6+R()*11,q={x:x+Math.cos(a)*len,z:z+Math.sin(a)*len};
    if(open(q.x,q.z)&&nodes.every(v=>distance(v,q)>2.5)&&clearSegment({x,z},q,open))nodes.push(q);
   }
   if(nodes.length<3)continue;
   out.push({kind:'bird_macaw',x,z,nodes,group:'macaw-'+patch.path,scale:1,seed:(R()*0xffffffff)>>>0,
    perch:{x,y,z,start,end,r,variant:solid.v,treeIndex:i,treeX:t.x,treeZ:t.z}});
   used.add(i);break;
  }
 }
 return out;
}

// Align the bottom opaque feathers to the real triangle surface. The
// sprite has a two-pixel transparent gutter, and a tapered branch is not a
// perfect straight cylinder, so the approximate seed height alone floats.
export function snapOwlPerchToBough(T,mesh,group,perch,kind='bird_white_owl',scale=1){
 group.updateMatrixWorld(true);mesh.updateMatrixWorld(true);
 const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0);
 for(const [dx,dz] of [[0,0],[.075,0],[-.075,0],[0,.075],[0,-.075],[.15,0],[-.15,0],[0,.15],[0,-.15]]){
  const origin=group.localToWorld(new T.Vector3(perch.x+dx,perch.y+1.8,perch.z+dz));
  ray.set(origin,down);ray.near=0;ray.far=3.6;
  const hit=ray.intersectObject(mesh,false)[0];if(!hit)continue;
  const p=group.worldToLocal(hit.point.clone());
  perch.x=p.x;perch.z=p.z;
  perch.surfaceY=p.y;perch.y=p.y-.025-WILD_SPEC[kind].h*scale*2/WILD_SPEC[kind].ch+.005;
  return true;
 }
 // Very thin twig edge: conservative visual correction instead of hovering.
 perch.y-=.14;return false;
}

async function attachOwlBough(T,group,perch,ren,naturalLight,kind='bird_white_owl',scale=1){
 if(!perch)return null;
 const geo=createTreeLimbGeometry(T,{variant:perch.variant,detail:true,giant:true});
 const bark=await new T.TextureLoader().loadAsync(new URL('../../assets/game/deepwood_art/deepwood_bark_wrap_'+perch.variant+'.png',import.meta.url).href);
 bark.colorSpace=T.NoColorSpace;bark.magFilter=T.NearestFilter;bark.minFilter=T.NearestMipmapLinearFilter;bark.wrapS=bark.wrapT=T.RepeatWrapping;
 if(ren)bark.anisotropy=Math.min(2,ren.capabilities.getMaxAnisotropy());
 const mat=new T.MeshBasicMaterial({map:bark,color:0xffffff,fog:true});naturalLight?.bind(mat,{kind:'bark',receiveCanopy:true,gain:.9});
 const A=new T.Vector3(...perch.start),B=new T.Vector3(...perch.end),dir=B.clone().sub(A),len=dir.length();dir.normalize();
 let right=new T.Vector3(0,1,0).cross(dir);if(right.lengthSq()<.001)right.set(1,0,0);else right.normalize();
 const up=new T.Vector3().crossVectors(dir,right).normalize(),m=new T.Matrix4().makeBasis(right,up,dir);
 m.scale(new T.Vector3(perch.r,perch.r,len));m.setPosition(A);
 const mesh=new T.Mesh(geo,mat);mesh.name=kind==='bird_white_owl'?'Weathered woodland owl perch':'Weathered canopy macaw perch';mesh.matrixAutoUpdate=false;mesh.matrix.copy(m);group.add(mesh);snapOwlPerchToBough(T,mesh,group,perch,kind,scale);return mesh;
}

/** Actual horizontal and vertical line of sight from the Drifter's eyes.
 * A hidden bird, one behind the player, or a branch screened by a trunk
 * cannot earn the dialogue merely because its coordinates are close. */
export function owlSightClear(P,owl,trees=[],rocks=[],range=13){
 if(!P||!owl?.visible||!['perched','owl_flight'].includes(owl.state)||owl.alpha<.65)return false;
 const x=P.x-DW_X,z=P.z-DW_Z,dx=owl.x-x,dz=owl.z-z,d=Math.hypot(dx,dz);
 if(d<.3||d>range)return false;
 const hd=Math.hypot(P.hx||0,P.hz||0);
 if(hd>.2&&((P.hx||0)*dx+(P.hz||0)*dz)/(hd*d)<-.12)return false;
 const eye=dwElevation(x,z)+1.40,top=dwElevation(owl.x,owl.z)+owl.alt+.48;
 for(let i=1;i<Math.ceil(d/.4);i++){
  const u=i/Math.ceil(d/.4),px=x+dx*u,pz=z+dz*u,py=eye+(top-eye)*u;
  if(dwElevation(px,pz)>py-.12)return false;
 }
 const blocked=(t,r,h)=>{
  const u=((t.x-x)*dx+(t.z-z)*dz)/(d*d);
  if(u<=.02||u>=.98)return false;
  const py=eye+(top-eye)*u;
  return Math.hypot(t.x-x-dx*u,t.z-z-dz*u)<r&&py<dwElevation(t.x,t.z)+h;
 };
 if(trees.some(t=>blocked(t,t.r*.72,t.h)))return false;
 if(rocks.some(t=>blocked(t,t.r*.85,t.r*1.7)))return false;
 return true;
}

function createActor(q){
 const R=dwRand(q.seed),s=WILD_SPEC[q.kind],yaw=(q.seed>>>0)/4294967296*TAU;
 return {...q,home:{x:q.x,z:q.z},state:q.perch?'perched':'forage',alt:q.perch?q.perch.y-dwElevation(q.x,q.z):0,face:R()<.5?-1:1,frame:0,alpha:1,bodyX:Math.cos(yaw),bodyZ:Math.sin(yaw),renderSector:null,
  wait:q.kind==='bird_macaw'?20+R()*25:1.4+R()*5.5,clock:R()*3,gait:0,seedFn:R,target:null,hideTime:0,quiet:0,visible:true,
  alertTime:0,alertAge:0,escapeCheck:0,coverWait:0,flightTime:0,flightDur:1.2,flightHeight:1,from:null,sp:s};
}
export {createActor as createWildlifeActor};
const rand=(a,l,h)=>l+a.seedFn()*(h-l);
function threatOf(a,P,pals=[]){
 let p=P,d=distance(a,P);
 for(const other of pals){const dd=distance(a,other);if(dd<d){p=other;d=dd;}}
 return {p,d};
}
function nextNode(a,open,away=null){
 const candidates=a.nodes.filter(n=>distance(a,n)>.65&&clearSegment(a,n,open));
 if(!candidates.length)return null;
 // Fleeing chooses a genuine reachable point further from the disturbance.
 // Wandering picks an alternate node rather than executing an A-B-A loop.
 if(away){
  candidates.sort((x,y)=>distance(y,away)-distance(x,away));
  const current=distance(a,away);
  return distance(candidates[0],away)>current+.2?candidates[0]:null;
 }
 const distinct=candidates.filter(n=>n!==a.prev);
 return (distinct.length?distinct:candidates)[Math.floor(a.seedFn()*(distinct.length||candidates.length))];
}
function escapeNode(a,open,threat){
 const n=nextNode(a,open,threat);if(n)return n;
 // The animal is at an edge of its original home territory. Find a few
 // additional real, walkable paths away rather than vanishing beside the
 // player or blindly retracing towards a disturbance.
 const axis=Math.atan2(a.z-threat.z,a.x-threat.x),before=distance(a,threat);
 for(let i=0;i<18;i++){
  const angle=axis+(a.seedFn()-.5)*2.5,r=rand(a,2.8,7.5);
  const q={x:a.x+Math.cos(angle)*r,z:a.z+Math.sin(angle)*r};
  if(distance(q,a.home)<23&&distance(q,threat)>before+1.2&&open(q.x,q.z)&&clearSegment(a,q,open))return q;
 }
 return null;
}
function settle(a){
 a.state='forage';a.target=null;a.alt=0;a.gait=0;a.wait=rand(a,1.6,6.7);a.alpha=1;a.visible=true;
}
function hide(a,wait=rand(a,12,29)){
 a.state='hidden';a.hideTime=wait;a.alt=0;a.target=null;a.alpha=0;a.visible=false;a.quiet=0;
}
function movement(a,dt,speed){
 if(!a.target)return true;
 const dx=a.target.x-a.x,dz=a.target.z-a.z,l=Math.hypot(dx,dz);
 if(isDeer(a.kind)&&l>.008){a.bodyX=dx/l;a.bodyZ=dz/l;}
 if(l<.008||speed*dt>=l){a.x=a.target.x;a.z=a.target.z;a.prev=a.target;a.target=null;return true;}
 a.x+=dx/l*dt*speed;a.z+=dz/l*dt*speed;
 a.dx=dx/l;a.dz=dz/l;a.gait+=dt;return false;
}
function beginFlight(a,open,away=null){
 const target=away?escapeNode(a,open,away):nextNode(a,open);
 if(!target)return false;
 a.state='fly';a.target=target;a.from={x:a.x,z:a.z};a.flightTime=0;
 a.flightDur=cl(distance(a,target)/a.sp.flee,.75,2.7);
 a.flightHeight=rand(a,.9,1.8);a.escape=!!away;
 return true;
}
function frameFor(a,moving=false,fast=false){
 const k=a.kind;
 if(isDeer(k))return moving?(fast?5+(Math.floor(a.gait*9)%2):3+(Math.floor(a.gait*4)%2)):
  a.state==='alert'?(a.alertAge<.16?1:7):a.state==='cover'?1:a.wait%3.4<1.7?2:0;
 if(woodlandBird(k))return moving?(a.state==='fly'?4+(Math.floor(a.gait*10)%2):3):Math.floor(a.clock*1.5)%3;
 if(k==='frog')return moving?2+(Math.floor(a.gait*6)%2):Math.floor(a.clock*.9)%2;
 return moving?2+Math.floor(a.gait*(fast?8:5))%3:a.state==='alert'?1:Math.floor(a.clock*.8)%2;
}
// Deer aren't catchable mobs. Their home range is much wider than the
// traversable trail. When frightened, pick a clear escape route into cover
// instead of cycling the five forage points or vanishing next to the player.
function deerCover(q){const n=dwNearest(q.x,q.z);return n.d-n.path.walk;}
export function deerEscapeTarget(a,open,threat){
 const away=Math.atan2(a.z-threat.z,a.x-threat.x),before=distance(a,threat);
 let best=null,score=-Infinity;
 const add=q=>{
  const d=distance(a,q),gain=distance(q,threat)-before;
  if(d<.8||gain<-.45||!open(q.x,q.z))return;
  // Wider woodland is an actual unreachable refuge for Drifter. Prefer it,
  // but only along an unobstructed path the deer can physically run along.
  const cover=deerCover(q),alignment=gain/d;
  const value=gain*1.3+Math.min(8,Math.max(-2,cover))*.85+alignment*2
    +Math.min(d,8)*.15+(a.seedFn()-.5)*.32;
  if(value<=score||!clearSegment(a,q,open))return;
  score=value;best=q;
 };
 for(const n of a.nodes)add(n);
 // Fan away from the observer, including sideways escape when a tree, bank
 // or boulder blocks the direct line. Long, clear routes win over tiny steps.
 for(const radius of [10,7,4,2.2]){
  for(const offset of [0,.32,-.32,.65,-.65,1.05,-1.05,1.45,-1.45,2.05,-2.05]){
   const angle=away+offset;
   add({x:a.x+Math.cos(angle)*radius,z:a.z+Math.sin(angle)*radius});
  }
 }
 return best;
}
function deerAlert(a){
 a.state='alert';a.alertAge=0;a.alertTime=rand(a,1.35,2.65);
 a.target=null;a.alt=0;a.gait=0;a.frame=1;
}
function deerBolt(a,open,threat){
 const target=deerEscapeTarget(a,open,threat);
 if(!target)return false;
 a.state='flee';a.target=target;a.gait=0;a.escapeCheck=.13;a.alpha=1;
 return true;
}
function deerHideInCover(a){
 a.state='cover';a.target=null;a.alt=0;a.alpha=1;a.coverWait=rand(a,9,18);a.frame=1;
}
function stepDeer(a,dt,e,open,herdAlarm,th,severe){
 const close=th.d<a.sp.alert,urgent=e.sprint||th.d<a.sp.bolt||severe;
 if(a.state==='cover'){
  a.alt=0;a.frame=7;
  a.dx=(th.p.x-a.x)/(th.d||1);a.dz=(th.p.z-a.z)/(th.d||1);
  a.coverWait-=dt;
  if(th.d<18||severe){if(!deerBolt(a,open,th.p))a.coverWait=.4;}
  else if(th.d>45&&a.coverWait<=0)hide(a,rand(a,15,30));
  else if(th.d>32&&a.coverWait<=0){const n=nextNode(a,open);if(n){a.target=n;a.state='walk';a.gait=0;}}
  return a;
 }
 if(a.state==='flee'){
  // Deer sprint substantially faster than Drifter's 9.4m/s top speed.
  // Replan if he cuts across their current exit, not merely at a waypoint.
  a.escapeCheck-=dt;
  if(a.escapeCheck<=0){
   a.escapeCheck=.20;
   if(a.target&&th.d<14&&distance(a.target,th.p)<th.d+.8){
    const target=deerEscapeTarget(a,open,th.p);if(target)a.target=target;
   }
  }
  const done=movement(a,dt,a.sp.flee);
  a.alt=Math.max(0,Math.sin(a.gait*16))*.13;
  a.frame=frameFor(a,true,true);
  if(done){
   const now=distance(a,th.p);
   if(now>20&&deerCover(a)>1.8){deerHideInCover(a);}
   else {
    const target=deerEscapeTarget(a,open,th.p);
    if(target)a.target=target;
    else if(now>16)deerHideInCover(a);
    else{deerAlert(a);a.alertTime=.24;}
   }
  }
  return a;
 }
 if(a.state!=='alert'&&(close||herdAlarm||severe))deerAlert(a);
 if(a.state==='alert'){
  a.alertAge+=dt;a.alertTime-=dt;
  a.dx=(th.p.x-a.x)/(th.d||1);a.dz=(th.p.z-a.z)/(th.d||1);a.frame=frameFor(a);
  // One readable 'head up, ears toward you' moment, even when startled.
  // Sprinting Drifter shortens the pause, while standing still buys a longer
  // shared look. Backing away releases the animal instead of forcing a chase.
  const minimum=urgent?.32:.68;
  if(a.alertAge>=minimum&&!close&&!herdAlarm&&!severe){settle(a);return a;}
  if(a.alertAge>=minimum&&(urgent||a.alertTime<=0)){
   if(!deerBolt(a,open,th.p))a.alertTime=.35;
  }
  return a;
 }
 if(a.state==='walk'){
  const done=movement(a,dt,a.sp.walk);a.alt=0;a.frame=frameFor(a,true);
  if(done)settle(a);return a;
 }
 a.alt=0;a.wait-=dt;a.frame=frameFor(a);
 if(a.wait<=0){
  a.target=nextNode(a,open);
  if(a.target){a.gait=0;a.state='walk';}else a.wait=rand(a,1.2,3);
 }
 return a;
}
function owlReturn(a){
 a.x=a.perch.x;a.z=a.perch.z;a.alt=a.perch.y-dwElevation(a.x,a.z);
 a.state='perched';a.alpha=1;a.visible=true;a.wait=rand(a,10,25);a.target=null;a.frame=0;
}
function owlFlight(a,open,away){
 const target=escapeNode(a,open,away);
 if(!target)return false;
 a.state='owl_flight';a.target=target;a.from={x:a.x,z:a.z,y:dwElevation(a.x,a.z)+a.alt};a.flightTime=0;
 a.flightDur=cl(distance(a,target)/a.sp.flee,1.0,3.4);a.flightHeight=rand(a,.45,1.2);a.frame=4;a.gait=0;return true;
}
function stepWhiteOwl(a,dt,e,open,th){
 const macaw=a.kind==='bird_macaw',unsafe=birdsNeedShelter(e)||(macaw&&(e.daylight??1)<.12),safe=birdsMayReturn(e)&&(!macaw||(e.daylight??1)>.18); // the owl can remain alert at night
 if(a.state==='hidden'){
  a.hideTime-=dt;a.quiet=safe?a.quiet+dt:0;
  if(a.hideTime<=0&&a.quiet>4&&distance(a.home,e.P||th.p)>25&&distance(a,e.P||th.p)>23)owlReturn(a);
  return a;
 }
 if(unsafe&&a.state!=='owl_shelter'){
  if(e.observed===false){hide(a,rand(a,5,12));return a;}
  a.state='owl_shelter';a.hideTime=0;a.target=null;
 }
 if(a.state==='owl_shelter'){
  // A perched owl folds into the bough rather than taking off in a storm.
  // If already in flight, descend monotonically without a fresh ascent.
  a.hideTime+=dt;a.alpha=cl(1-a.hideTime/1.4,0,1);
  if(Math.hypot(a.x-a.perch.x,a.z-a.perch.z)>.25)a.alt=Math.max(0,a.alt-dt*3.4);
  a.frame=1;if(a.hideTime>=1.4)hide(a,rand(a,5,12));return a;
 }
 if(a.state==='owl_flight'){
  a.flightTime+=dt;a.gait+=dt;const u=cl(a.flightTime/a.flightDur,0,1),q=a.target;
  const endY=dwElevation(q.x,q.z)+2.3;
  a.x=a.from.x+(q.x-a.from.x)*u;a.z=a.from.z+(q.z-a.from.z)*u;
  a.alt=Math.max(0,a.from.y+(endY-a.from.y)*u+Math.sin(Math.PI*u)*a.flightHeight-dwElevation(a.x,a.z));
  const l=distance(a.from,q)||1;a.dx=(q.x-a.from.x)/l;a.dz=(q.z-a.from.z)/l;
  a.frame=4+Math.floor(a.gait*8)%2;
  if(u>.75)a.alpha=cl((1-u)/.25,0,1);
  if(u>=1)hide(a,rand(a,18,32));return a;
 }
 a.state='perched';a.wait-=dt;a.alt=a.perch.y-dwElevation(a.x,a.z);a.alpha=1;
 const nearby=th.d<11;
 a.frame=nearby?1+Math.floor(a.clock*.8)%2:Math.floor(a.clock*.9)%3;
 if(nearby){a.dx=(th.p.x-a.x)/(th.d||1);a.dz=(th.p.z-a.z)/(th.d||1);}
 if(th.d<(e.sprint?6.8:a.sp.bolt))owlFlight(a,open,th.p);
 else if((macaw?(e.daylight??1)>.25:(e.daylight??1)<.22)&&a.wait<=0&&th.d>18){if(!owlFlight(a,open,th.p))a.wait=rand(a,8,17);}
 return a;
}

export function stepWildlifeActor(a,dt,e={},open=()=>true,herdAlarm=false){
 dt=cl(dt,0,.15);const p=e.P||{x:1000,z:1000},th=threatOf(a,p,e.pals||[]);
 const bird=woodlandBird(a.kind),deer=isDeer(a.kind),unsafe=birdsNeedShelter(e)||(e.daylight??1)<.08,safe=birdsMayReturn(e)&&(e.daylight??1)>.15;
 const severe=(e.black??0)>.22||(e.rain??0)>.79||(e.storm??0)>.84||(e.climate?.alarm??0)>.82||(e.flash??0)>.65;
 a.clock+=dt;
 if(a.perch)return stepWhiteOwl(a,dt,e,open,th);
 if(a.state==='hidden'){
  a.hideTime-=dt;
  a.quiet=safe?a.quiet+dt:0;
  // Re-entry happens only while the player is safely beyond the visible
  // habitat, never as a creature popping into existence at Drifter's feet.
  const h=a.home;
  if(a.hideTime<=0&&(!bird||a.quiet>=4+(a.seed%5))&&!severe&&distance(a,p)>32&&distance(h,p)>34){
   const choices=a.nodes.filter(n=>distance(n,p)>24);
   const n=choices[Math.floor(a.seedFn()*choices.length)];
   if(n){a.x=n.x;a.z=n.z;settle(a);}
  }
  return a;
 }
 if(deer)return stepDeer(a,dt,e,open,herdAlarm,th,severe);
 if(bird&&unsafe&&a.state!=='shelter'){
  if(e.observed===false&&a.alt===0){hide(a,rand(a,3,9));return a;}
  // A visible bird can descend from its existing flight, but no storm takeoff.
  a.state='shelter';a.hideTime=0;a.target=nextNode(a,open,th.p);
 }
 if(a.state==='shelter'){
  a.hideTime+=dt;movement(a,dt,Math.min(a.sp.flee,1.3));
  a.alt=Math.max(0,a.alt-dt*1.7);a.alpha=cl(1-a.hideTime/1.35,0,1);
  a.frame=bird?(a.alt>.12?4+(Math.floor(a.clock*8)%2):3):frameFor(a,true,false);
  if(a.hideTime>=1.35)hide(a,rand(a,3,9));
  return a;
 }
 if(a.state==='fly'){
  a.flightTime+=dt;a.gait+=dt;
  const u=cl(a.flightTime/a.flightDur,0,1),q=a.target;
  a.x=a.from.x+(q.x-a.from.x)*u;a.z=a.from.z+(q.z-a.from.z)*u;
  const l=distance(a.from,q)||1;a.dx=(q.x-a.from.x)/l;a.dz=(q.z-a.from.z)/l;
  a.alt=Math.sin(Math.PI*u)*a.flightHeight;
  a.frame=frameFor(a,true);
  if(u>=1){
   a.prev=q;
   if(a.escape&&distance(a,th.p)<13&&beginFlight(a,open,th.p))return a;
   if(a.escape&&distance(a,th.p)>21)hide(a,rand(a,6,15));else settle(a);
  }
  return a;
 }
 if(a.state==='flee'){
  const done=movement(a,dt,a.sp.flee);
  a.alt=Math.max(0,Math.sin(a.gait*(deer?14:17)))*(deer?.09:a.kind==='hare'?.17:.075);
  a.frame=frameFor(a,true,true);
  if(done){
   if(severe){a.state='shelter';a.hideTime=0;a.target=nextNode(a,open,th.p);}
   else if(distance(a,th.p)>17){settle(a);}
   else{a.target=escapeNode(a,open,th.p);if(!a.target){a.state='alert';a.alertTime=rand(a,.45,1.1);a.alt=0;}}
  }
  return a;
 }
 // Individual response times. Nearest companion matters, and a nervous
 // deer reacts to a herd-mate running without all starting on the same tick.
 if(a.state!=='alert'&&(th.d<a.sp.alert||herdAlarm||severe)){
  a.state='alert';a.alertTime=rand(a,.38,deer?1.8:1.1);
  a.target=null;a.alt=0;
 }
 if(a.state==='alert'){
  a.alertTime-=dt;
  a.dx=(th.p.x-a.x)/(th.d||1);a.dz=(th.p.z-a.z)/(th.d||1);a.frame=frameFor(a);
  const bolt=a.sp.bolt+(e.sprint?2:0);
  if(th.d<bolt||severe||a.alertTime<=0){
   if(th.d>=a.sp.alert&&!severe&&!herdAlarm){settle(a);return a;}
   if(bird){
    if(!beginFlight(a,open,th.p)){a.target=nextNode(a,open);if(a.target){a.state='walk';a.gait=0;}else a.alertTime=.6;}
   }else{
    a.target=escapeNode(a,open,th.p);
    if(a.target){a.state='flee';a.gait=0;}
    else a.alertTime=rand(a,.45,1.8); // blocked, stay nervous rather than clip through a solid
   }
  }
  return a;
 }
 if(a.state==='walk'){
  const done=movement(a,dt,a.sp.walk);
  a.alt=bird?Math.max(0,Math.sin(a.gait*11))*.10:a.kind==='hare'?.14*Math.max(0,Math.sin(a.gait*12)):a.kind==='frog'?.12*Math.max(0,Math.sin(a.gait*10)):0;
  a.frame=frameFor(a,true);
  if(done)settle(a);
  return a;
 }
 a.alt=0;a.wait-=dt*(a.kind==='fox'?.8+((e.daylight??1)<.35?.25:0):1);
 a.frame=frameFor(a);
 if(a.wait<=0){
  if(bird&&safe&&a.seedFn()<.24&&beginFlight(a,open))return a;
  a.target=nextNode(a,open);
  if(a.target){a.gait=0;a.state='walk';}
  else a.wait=rand(a,1.2,3.0);
 }
 return a;
}
// The body has a separate facing from the head/attention direction. During
// a stare the deer only lifts/turns its head; its whole body cannot flip
// sideways toward the player. Five authored camera-facing views cover all
// eight compass sectors (three are mirrored). Hysteresis prevents flicker.
export function deerViewDirection(dx,dz,vx,vz,previous=null){
 const angle=Math.atan2(dx*vz-dz*vx,dx*vx+dz*vz);
 let sector=((Math.round(angle/(Math.PI/4))%8)+8)%8;
 if(Number.isInteger(previous)){
  const delta=Math.atan2(Math.sin(angle-previous*Math.PI/4),Math.cos(angle-previous*Math.PI/4));
  if(Math.abs(delta)<Math.PI*(1/8+1/36))sector=previous;
 }
 return {sector,row:sector<=4?sector:8-sector,mirror:sector>4};
}
export function setDeerAtlasFrame(map,spec,row,frame,mirror=false){
 const rx=(mirror?-1:1)/spec.n,ry=1/spec.rows;
 map.repeat.set(rx,ry);
 map.offset.set((frame+(mirror?1:0))/spec.n,1-(row+1)/spec.rows);
 map.updateMatrix();
}
async function loadDeerAtlas(T,kind){
 const sp=WILD_SPEC[kind];
 const map=await new T.TextureLoader().loadAsync(new URL('../../assets/game/critters/'+sp.art,import.meta.url).href);
 map.colorSpace=T.NoColorSpace;
 map.magFilter=map.minFilter=T.NearestFilter;map.generateMipmaps=false;
 map.needsUpdate=true;return map;
}
async function loadFrames(T,kind){
 const sp=WILD_SPEC[kind];
 const tex=await new T.TextureLoader().loadAsync(new URL('../../assets/game/critters/'+kind+'.png',import.meta.url).href);
 const im=tex.image;
 const frames=[false,true].map(flip=>Array.from({length:sp.n},(_,i)=>{
  const cv=document.createElement('canvas');cv.width=sp.cw;cv.height=sp.ch;
  const g=cv.getContext('2d');g.imageSmoothingEnabled=false;
  if(flip){g.translate(sp.cw,0);g.scale(-1,1);}
  g.drawImage(im,i*sp.cw,0,sp.cw,sp.ch,0,0,sp.cw,sp.ch);
  const t=new T.CanvasTexture(cv);t.colorSpace=T.NoColorSpace;
  t.magFilter=t.minFilter=T.NearestFilter;t.generateMipmaps=false;return t;
 }));
 tex.dispose();return frames;
}
function shadowTexture(T){
 const c=document.createElement('canvas');c.width=c.height=32;const g=c.getContext('2d');
 const gr=g.createRadialGradient(16,16,1,16,16,16);
 gr.addColorStop(0,'rgba(8,12,13,.58)');gr.addColorStop(.6,'rgba(8,12,13,.22)');gr.addColorStop(1,'rgba(8,12,13,0)');
 g.fillStyle=gr;g.fillRect(0,0,32,32);const t=new T.CanvasTexture(c);t.colorSpace=T.NoColorSpace;return t;
}
// Match the same canopy hemispheric and direct visibility formulas used by
// painted geometry. A bird higher up a tree does not inherit all floor shade.
export function wildlifeIllumination(ir,sample={},alt=0,weight=1){
 const lift=cl(alt/14,0,.62),cover=cl(sample.cover||0,0,1)*(1-lift),contact=cl(sample.contact||0,0,1)*(1-lift);
 const shadow=cl((sample.shadow||0)*weight,0,1)*(1-lift);
 const sky=Math.max(.36,1-cover*.48-contact*.36);
 const direct=(1-shadow*.97)*(1-contact*.32);
 // A painted sprite supplies feather/skin details; a neutral hemispheric
 // response and subdued chromaticity keep its original pigments intact.
 const tint=ir.ambient.map((v,i)=>cl(v*.66*sky+(ir.solar[i]*.29+ir.lunar[i]*.52)*direct+ir.flash*.75,.045,1.35));
 return {tint,sky,direct};
}
export function wildlifeShadowWeight(ir,W={},TOD={},opts={}){
 if(opts.shadows===false||opts.specialSky)return 0;
 const lunar=ir.moonI>ir.sunI,energy=lunar?ir.moonI*.66:ir.sunI;
 const dir=lunar?ir.moon:ir.sun;
 const up=cl((dir[1]-.10)/.25,0,1);
 const weather=(1-cl(W.rain||0,0,1))*(1-cl(W.black||0,0,1))*(1-cl(((W.cloud||0)-.50)/.44,0,1));
 return cl(energy*.65,0,1)*up*weather*cl(opts.shadowWeight??TOD.shadowStrength??1,0,1);
}
// Project each sprite corner along the incoming rays to the actual terrain.
// Keep the camera-facing sprite's width direction (including mirrored atlas UVs).
export function wildlifeShadowProjection({x,z,base,width,height,camX,camZ,dir,elev=dwElevation,onLand=(x,z)=>dwLakeDistance(x,z)>.3}){
 if(dir[1]<.14)return null;
 const dx=dir[0]/dir[1],dz=dir[2]/dir[1];
 const h=Math.hypot(camX-x,camZ-z)||1,rx=(camZ-z)/h,rz=-(camX-x)/h;
 const out=[];
 for(const [u,v] of [[-.5,0],[.5,0],[-.5,1],[.5,1]]){
  const sx=x+u*width*rx,sz=z+u*width*rz,sy=base+v*height;
  let drop=Math.max(0,sy-elev(sx,sz));
  for(let i=0;i<4;i++){
   const next=cl(sy-elev(sx-dx*drop,sz-dz*drop),0,26);
   drop=drop*.35+next*.65;
  }
  const px=sx-dx*drop,pz=sz-dz*drop;
  if(!onLand(px,pz)||drop>22)return null;
  out.push(px,elev(px,pz)+.045,pz);
 }
 return out;
}
function bindWildlifeSpriteShade(mat,T){
 const key={value:new T.Vector3(.4,.5,0)};
 mat.onBeforeCompile=function(sh){
  sh.uniforms.uWildKey=key;
  sh.vertexShader='varying vec2 vWildUV;\n'+sh.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nvWildUV=uv;');
  sh.fragmentShader='varying vec2 vWildUV; uniform vec3 uWildKey;\n'+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float featherLight=(vWildUV.x-.5)*uWildKey.x+(vWildUV.y-.5)*uWildKey.y;
   diffuseColor.rgb*=clamp(1.+featherLight*uWildKey.z,.72,1.20);
  `);
 };
 mat.customProgramCacheKey=()=> 'deepwood-wildlife-shade-v1';
 return key;
}
function makeWildlifeShadowGeometry(T){
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(12),3));
 geo.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,0,1,1,1],2));
 geo.setIndex([0,1,2,2,1,3]);return geo;
}
export async function createDeepwoodWildlife({T,group,ren,naturalLight,canopy,trees=[],rockSites=[],seed,sfx=()=>{}}){
 const plan=planDeepwoodWildlife({trees,rockSites,seed}),owl=planWhiteOwlPerch(trees,rockSites,seed);
 const macaws=planMacawPerches(trees,rockSites,owl?.perch.treeIndex??-1,seed);
 if(owl)plan.push(owl);plan.push(...macaws);
 const kinds=[...new Set(plan.map(a=>a.kind))];
 const assets=Object.fromEntries(await Promise.all(kinds.map(async k=>[k,await (isDeer(k)?loadDeerAtlas(T,k):loadFrames(T,k))])));
 const grp=new T.Group();grp.name='Deepwood / local forest fauna';group.add(grp);
 for(const q of [owl,...macaws].filter(Boolean)){await attachOwlBough(T,group,q.perch,ren,naturalLight,q.kind,q.scale);q.x=q.perch.x;q.z=q.perch.z;q.nodes[0]={x:q.x,z:q.z};}
 const shTex=shadowTexture(T),shGeo=new T.PlaneGeometry(1,.63).rotateX(-Math.PI*.5);
 const up=new T.Vector3(0,1,0),normal=new T.Vector3();
 let list=[],last=null,owlSeenTime=0;const sightPos=new T.Vector3();
 for(const q of plan){
  const a=createActor(q);
  a.open=makeOpen(trees,rockSites,a.kind);
  const size=a.sp,map=isDeer(a.kind)?assets[a.kind].clone():assets[a.kind][0][0];
  if(isDeer(a.kind))setDeerAtlasFrame(map,size,2,0);
  const mat=new T.SpriteMaterial({map,alphaTest:.38,transparent:false,fog:true,depthWrite:true});
  const spriteKey=bindWildlifeSpriteShade(mat,T);
  const s=new T.Sprite(mat);s.name='Deepwood '+a.kind;s.scale.set(size.w*a.scale,size.h*a.scale,1);s.center.set(.5,0);
  s.position.set(a.x,dwElevation(a.x,a.z)+.025,a.z);s.visible=false;
  const sh=new T.Mesh(shGeo,new T.MeshBasicMaterial({map:shTex,transparent:true,opacity:.64,depthWrite:false,fog:true}));
  sh.name='Deepwood wildlife ground contact';sh.scale.setScalar(size.sh*a.scale);sh.renderOrder=1;sh.visible=false;
  const cast=new T.Mesh(makeWildlifeShadowGeometry(T),new T.MeshBasicMaterial({map,color:0x17201e,side:T.DoubleSide,transparent:true,opacity:.42,alphaTest:.38,depthWrite:false,fog:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}));
  // Three's alpha-test normally includes material opacity. Test the
  // authored cutout first, then apply the physically attenuated opacity.
  cast.material.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <alphatest_fragment>', 'if (diffuseColor.a < alphaTest * opacity) discard;');};
  cast.material.customProgramCacheKey=()=> 'deepwood-wildlife-cast-alpha-v1';
  cast.name='Deepwood wildlife directional silhouette';cast.visible=false;cast.frustumCulled=false;cast.renderOrder=1;
  grp.add(s,sh,cast);a.s=s;a.sh=sh;a.cast=cast;a.spriteKey=spriteKey;list.push(a);
 }
 const counts=list.reduce((c,a)=>(c[a.kind]=(c[a.kind]||0)+1,c),{});
 function reset(){last=null;owlSeenTime=0;for(const a of list){a.s.visible=false;a.sh.visible=false;a.cast.visible=false;}}
 function update(t,cam,W={},TOD={},player,opts={}){
  const dt=cl(opts.dt??(last===null?1/60:t-last),0,.12);last=t;
  const P=player?{x:player.x-DW_X,z:player.z-DW_Z}:{x:cam.x-DW_X,z:cam.z-DW_Z-9};
  const env={...W,storm:opts.storm??W.storm,climate:opts.climate??W.climate,P,pals:(opts.pals||[]).map(p=>({x:p.x-DW_X,z:p.z-DW_Z})),daylight:TOD.daylight,
   sprint:player?Math.hypot(player.vx||0,player.vz||0)>5.5:false};
  const alarms=new Set(list.filter(a=>a.group&&(a.state==='flee'||a.state==='fly'&&a.escape)).map(a=>a.group));
  const ir=opts.irradiance||deepwoodIrradiance(TOD,W);
  const weight=wildlifeShadowWeight(ir,W,TOD,opts),lightDir=ir.moonI>ir.sunI?ir.moon:ir.sun;
  for(const a of list){
   const prev=a.state,d=distance(a,P);
   // Advance weather checks off screen, but only run ordinary local
   // movement for nearby animals. Keep hidden timers ticking.
   if(d<58||a.state==='hidden'||a.state==='shelter'||woodlandBird(a.kind)&&(birdsNeedShelter(env)||(a.kind!=='bird_white_owl'&&(TOD.daylight??1)<.08)))
    stepWildlifeActor(a,dt,{...env,observed:a.s.visible},a.open,alarms.has(a.group));
   if(prev!=='flee'&&a.state==='flee'&&d<15)(opts.sfx||sfx)('rustle',cl((16-d)/16,0,1)*.35);
   const v=a.visible&&a.state!=='hidden'&&distance(a,P)<50;
   const perched=a.state==='perched'&&Number.isFinite(a.perch?.surfaceY);
   a.s.visible=v;a.sh.visible=v&&opts.shadows!==false&&(perched||a.alt<.85);a.cast.visible=false;
   if(!v)continue;
   const gy=dwElevation(a.x,a.z);
   a.s.position.set(a.x,gy+.025+a.alt,a.z);
   // Determine screen-right from actual camera-to-animal orientation, not
   // a hardwired isometric facing convention. Stationary animals keep it.
   if(Number.isFinite(a.dx)&&Number.isFinite(a.dz)){
    const vx=cam.x-DW_X-a.x,vz=cam.z-DW_Z-a.z;
    const facing=a.dx*vz-a.dz*vx;if(Math.abs(facing)>.05)a.face=facing>0?1:-1;
   }
   const m=a.s.material,index=cl(a.frame,0,a.sp.n-1);
   if(isDeer(a.kind)){
    const d=deerViewDirection(a.bodyX,a.bodyZ,cam.x-DW_X-a.x,cam.z-DW_Z-a.z,a.renderSector);
    a.renderSector=d.sector;
    // All instances share the atlas image/texture storage; only local UV
    // transform changes. No huge per-frame image or texture allocation.
    setDeerAtlasFrame(m.map,a.sp,d.row,index,d.mirror);
   }else{
    const frame=assets[a.kind][a.face<0?1:0][index];
    if(m.map!==frame)m.map=frame;
   }
   const fade=a.alpha<.999;if(m.transparent!==fade){m.transparent=fade;m.alphaTest=fade?.045:.38;m.depthWrite=!fade;m.needsUpdate=true;}
   const shade=wildlifeIllumination(ir,canopy?.sample(a.x,a.z),a.alt,opts.shadowWeight??1);
   m.opacity=a.alpha;m.color.setRGB(...shade.tint);
   const cx=cam.x-DW_X-a.x,cz=cam.z-DW_Z-a.z,clen=Math.hypot(cx,cz)||1;
   a.spriteKey.value.set((lightDir[0]*cz-lightDir[2]*cx)/clen,lightDir[1],cl((ir.sunI+ir.moonI)*shade.direct*.55+.11*shade.sky,0,.76));
   if(a.sh.visible){
    a.sh.position.set(a.x,perched?a.perch.surfaceY+.016:gy+.038,a.z);
    a.sh.scale.setScalar(a.sp.sh*a.scale*(perched?.52:1));
    normal.set(dwElevation(a.x-.18,a.z)-dwElevation(a.x+.18,a.z),.36,dwElevation(a.x,a.z-.18)-dwElevation(a.x,a.z+.18)).normalize();
    a.sh.quaternion.setFromUnitVectors(up,perched?up:normal);
    a.sh.material.opacity=(perched?.83:.75*cl(1-a.alt*1.18,0,1))*a.alpha*(.25+.75*cl(TOD.daylight??1,0,1));
   }
   // A real projected alpha silhouette, not a circular flying-bird blob.
   // Preserve exact animation frames and mirrored deer atlas transforms.
   const altitudeFade=cl(1-Math.max(0,a.alt-4)/11,0,1);
   if(weight>.015&&altitudeFade>0&&shade.direct>.05){
    const points=wildlifeShadowProjection({x:a.x,z:a.z,base:gy+.025+a.alt,width:a.sp.w*a.scale,height:a.sp.h*a.scale,camX:cam.x-DW_X,camZ:cam.z-DW_Z,dir:lightDir});
    if(points){
     const groundShade=canopy?.sample((points[0]+points[9])/2,(points[2]+points[11])/2);
     const op=weight*shade.direct*altitudeFade*a.alpha*.68*(1-(groundShade?.shadow||0)*.87*(opts.shadowWeight??1));
     if(op>.012){
      const p=a.cast.geometry.attributes.position;p.array.set(points);p.needsUpdate=true;
      a.cast.material.map=m.map;a.cast.material.opacity=op;a.cast.visible=true;
     }
    }
   }
  }
  const sight=list.find(q=>q.kind==='bird_white_owl');
  let seen=!!(sight?.s.visible&&player&&opts.camera&&owlSightClear(player,sight,trees,rockSites));
  if(seen){
   sightPos.set(DW_X+sight.x,dwElevation(sight.x,sight.z)+sight.alt+.48,DW_Z+sight.z).project(opts.camera);
   seen=Math.abs(sightPos.x)<.91&&Math.abs(sightPos.y)<.91&&sightPos.z>-1&&sightPos.z<1;
  }
  owlSeenTime=seen?Math.min(1,owlSeenTime+dt):0;
 }
 return {list,counts,update,reset,group:grp,owlSighting:()=>owlSeenTime>=.28,owlSightProgress:()=>owlSeenTime,owlPerch:owl?.perch||null};
}
