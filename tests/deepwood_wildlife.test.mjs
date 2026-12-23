import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import T from '../lib/three-r187/bootstrap.js';
import {DW_X,DW_Z,dwRand,dwElevation,dwLakeDistance,dwNearest,dwClampLocal} from '../src/station/deepwood_layout.js';
import {routeClear} from '../src/station/woodland.js';
import {createTreeLimbGeometry} from '../src/station/deepwood_tree_mesh.js';
import {planDeepwoodWildlife,createWildlifeActor,stepWildlifeActor,createDeepwoodWildlife,WILD_SPEC,deerEscapeTarget,deerViewDirection,setDeerAtlasFrame,planWhiteOwlPerch,planMacawPerches,owlSightClear,snapOwlPerchToBough,wildlifeIllumination,wildlifeShadowProjection,wildlifeShadowWeight} from '../src/station/deepwood_wildlife.js';
import {deepwoodIrradiance} from '../src/station/deepwood_natural_light.js';
const dist=(x,z,q)=>Math.hypot(x-q.x,z-q.z);
const animals=planDeepwoodWildlife();
test('wildlife plan is deterministic, diverse and grouped in distinct natural habitats',()=>{
 assert.deepEqual(animals,planDeepwoodWildlife());
 assert.equal(animals.length,56);
 const kinds=new Set(animals.map(a=>a.kind));
 assert.equal(kinds.size,12);
 assert.equal(animals.filter(x=>x.kind.startsWith('deer_')).length,10);
 assert.equal(new Set(animals.filter(x=>x.kind.startsWith('deer_')).map(x=>x.group)).size,5-1);
 assert.ok(animals.some(x=>x.kind==='deer_stag'));
 assert.ok(animals.some(x=>x.kind==='deer_doe'));
 assert.equal(animals.filter(x=>x.kind.startsWith('bird')).length,30);
 for(const q of animals){assert.ok(q.nodes.length>=3);}
});
test('actual 3D tree/rock footprints and lake shore constrain every wildlife path segment',()=>{
 const rng=dwRand(0xa323),trees=[],rockSites=[];
 while(trees.length<692){
  const x=-98+196*rng(),z=-248+272*rng(),r=.3+1.5*rng();
  if(dwNearest(x,z).d<3.2||dwLakeDistance(x,z)<2.5)continue;
  trees.push({x,z,r});
 }
 for(let j=0;j<38;j++)rockSites.push({x:-45+90*rng(),z:-180+170*rng(),r:.4+1.8*rng()});
 const list=planDeepwoodWildlife({trees,rockSites});
 assert.ok(list.length>=48,'realistic density leaves abundant habitats');
 for(const q of list){
  const margin=WILD_SPEC[q.kind].clear;
  const open=(x,z)=>dwLakeDistance(x,z)>=(q.kind==='frog'?.6:1.35)+margin&&
   trees.every(t=>dist(x,z,t)>=t.r*.9+margin)&&rockSites.every(t=>dist(x,z,t)>=t.r+margin);
  for(const p of q.nodes)assert.ok(routeClear([q.x,q.z],[p.x,p.z],open));
  assert.ok(Math.hypot(q.x,q.z-11)>5);
 }
});
test('deer graze, individually alert to approaching humans, then flee along walkable routes',()=>{
 const a=createWildlifeActor(animals.find(x=>x.kind==='deer_doe'));
 const home={x:a.x,z:a.z};
 const far={P:{x:a.x+100,z:a.z+100},daylight:1};
 let frames=new Set();
 for(let i=0;i<180;i++){stepWildlifeActor(a,.10,far);frames.add(a.frame);assert.ok(a.visible);}
 assert.ok(frames.has(0)&&frames.has(2)&&[...frames].some(x=>x===3||x===4));
 const player={x:a.x+.8,z:a.z},before=dist(a.x,a.z,player);
 stepWildlifeActor(a,.1,{P:player,daylight:1});
 assert.equal(a.state,'alert');assert.equal(a.frame,1);
 stepWildlifeActor(a,.1,{P:player,daylight:1});
 assert.equal(a.state,'alert');assert.equal(a.frame,7);
 for(let i=0;i<4&&a.state!=='flee';i++)stepWildlifeActor(a,.1,{P:player,daylight:1});
 assert.equal(a.state,'flee');
 const start={x:a.x,z:a.z};let run=false;
 for(let i=0;i<65;i++){
  const x=a.x,z=a.z;stepWildlifeActor(a,.10,{P:player,daylight:1});
  assert.ok(Math.hypot(a.x-x,a.z-z)<=a.sp.flee*.1+.001,'never jumps through terrain');
  if(a.frame===5||a.frame===6)run=true;
 }
 assert.ok(run);assert.ok(dist(a.x,a.z,player)>before+5);
 assert.ok(a.visible,'deer do not vanish beside player');
 assert.ok(dist(a.x,a.z,home)<48);
 assert.ok(dist(a.x,a.z,start)>2);
});
test('herd alarm creates a staggered alert instead of identical immediate movement',()=>{
 const herd=animals.filter(x=>x.group==='grove').map(createWildlifeActor);
 for(const a of herd)stepWildlifeActor(a,.05,{P:{x:1000,z:1000},daylight:1},()=>true,true);
 assert.ok(herd.every(a=>a.state==='alert'));
 assert.ok(new Set(herd.map(a=>a.alertTime)).size>1);
});
test('each bird species roosts before a new storm flight and descends from existing flight',()=>{
 for(const kind of ['bird','bird_redbreast','bird_jay','bird_raven','bird_woodpecker','bird_goldfinch']){
  const b=createWildlifeActor(animals.find(x=>x.kind===kind));
  const e={P:{x:b.x+.5,z:b.z},daylight:1,rain:0,name:'clear'};
  stepWildlifeActor(b,.1,e);assert.equal(b.state,'fly');
  for(let i=0;i<4;i++)stepWildlifeActor(b,.1,e);
  let altitude=b.alt;assert.ok(altitude>0);
  for(let i=0;i<20;i++){
   stepWildlifeActor(b,.1,{...e,name:'storm',rain:.92,storm:.94,windNow:3.4});
   assert.ok(b.alt<=altitude+.001,'no new ascent during storm');
   altitude=b.alt;
  }
  assert.equal(b.state,'hidden');assert.equal(b.visible,false);
  for(let i=0;i<120;i++)stepWildlifeActor(b,.15,{...e,name:'storm',rain:.92,storm:.94});
  assert.equal(b.state,'hidden');
  for(let i=0;i<160;i++)stepWildlifeActor(b,.15,{P:{x:999,z:999},daylight:1,name:'clear'});
  assert.notEqual(b.state,'hidden');
 }
});
test('an offscreen bird is initially roosted at night or if storm climate crosses the shared policy',()=>{
 for(const weather of [{daylight:0},{daylight:1,climate:{alarm:.8}}]){
  const b=createWildlifeActor(animals.find(x=>x.kind==='bird'));
  stepWildlifeActor(b,.1,{P:{x:1000,z:1000},observed:false,...weather});
  assert.equal(b.state,'hidden');assert.equal(b.visible,false);assert.equal(b.alt,0);
 }
});
test('new authored sprite strips are alpha PNGs matching native animation cell dimensions',()=>{
 for(const [kind,s] of Object.entries(WILD_SPEC)){
  const p=fs.readFileSync(new URL('../assets/game/critters/'+(s.art||kind+'.png'),import.meta.url));
  assert.equal(p.subarray(1,4).toString(),'PNG');assert.equal(p[25],6);
  assert.equal(p.readUInt32BE(16),s.n*s.cw);assert.equal(p.readUInt32BE(20),s.ch*(s.rows||1));
 }
 const manifest=JSON.parse(fs.readFileSync(new URL('../assets/game/critters/deepwood_wildlife_manifest.json',import.meta.url)));
 assert.equal(manifest.native_bird_base,'bird.png');assert.equal(manifest.deer.frames,8);
 assert.deepEqual(manifest.deer_directional.rows,['front','front-right three-quarter','side-right','rear-right three-quarter','rear']);
 assert.equal(manifest.deer_directional.stare_frame,7);assert.deepEqual(manifest.deer_directional.dimensions,[768,480]);
});
test('native Three wildlife sprite renderer grounds animals, shadows and uses actual local camera',async()=>{
 const old=globalThis.document,load=T.TextureLoader.prototype.loadAsync;
 globalThis.document={createElement:()=>({width:1,height:1,getContext:()=>({fillRect(){},createRadialGradient:()=>({addColorStop(){}}),translate(){},scale(){},drawImage(){}})})};
 T.TextureLoader.prototype.loadAsync=async()=>new T.Texture({width:1,height:1});
 try{
  const group=new T.Group(),w=await createDeepwoodWildlife({T,group});
  const a=w.list.find(x=>x.kind==='deer_doe');
  const p={x:DW_X+a.x+13,z:DW_Z+a.z+8};
  w.update(0,{x:p.x,z:p.z+10},{name:'clear'},{daylight:1},p,{shadows:true,dt:.016});
  assert.ok(a.s.isSprite);assert.ok(a.s.visible);assert.ok(a.sh.visible);
  assert.ok(Math.abs(a.s.position.y-dwElevation(a.x,a.z)-.025-a.alt)<.00001);
  assert.equal(a.s.material.map.magFilter,T.NearestFilter);
  const other=w.list.find(x=>x!==a&&x.kind===a.kind);
  assert.notEqual(a.s.material.map,other.s.material.map);
  assert.equal(a.s.material.map.source,other.s.material.map.source);
  assert.ok(Number.isInteger(a.renderSector));
  assert.equal(Math.abs(a.s.material.map.repeat.x),1/8);
  assert.equal(a.s.material.map.repeat.y,1/5);
  const color=a.s.material.color.r;
  w.update(.02,{x:p.x,z:p.z+10},{name:'clear'},{daylight:0,moonPhase:.5},p,{shadows:false,dt:.016});
  assert.ok(a.s.material.color.r<color);assert.equal(a.sh.visible,false);
  w.reset();assert.ok(w.list.every(a=>!a.s.visible&&!a.sh.visible));
 }finally{globalThis.document=old;T.TextureLoader.prototype.loadAsync=load;}
});

test('deer sustain an actual head-up, eye-contact beat before deciding to flee; backing away calms one',()=>{
 const a=createWildlifeActor(animals.find(x=>x.kind==='deer_stag'));
 const p={x:a.x+10,z:a.z},initial={x:a.x,z:a.z,bodyX:a.bodyX,bodyZ:a.bodyZ};
 let frames=[],hold=0;
 for(let i=0;i<40&&a.state!=='flee';i++){
  stepWildlifeActor(a,.1,{P:p,daylight:1,sprint:false});
  frames.push(a.frame);if(a.state==='alert'){hold+=.1;assert.equal(a.x,initial.x);assert.equal(a.z,initial.z);assert.ok(a.dx>.95);assert.equal(a.bodyX,initial.bodyX);assert.equal(a.bodyZ,initial.bodyZ);}
 }
 assert.equal(a.state,'flee');assert.ok(hold>=1.2&&hold<=2.8);
 assert.ok(frames.includes(1)&&frames.includes(7));
 const b=createWildlifeActor(animals.find(x=>x.kind==='deer_doe'));
 stepWildlifeActor(b,.1,{P:{x:b.x+9,z:b.z},daylight:1});
 for(let i=0;i<8;i++)stepWildlifeActor(b,.1,{P:{x:b.x+25,z:b.z},daylight:1});
 assert.notEqual(b.state,'flee');
});
test('pursuing deer at full 9.4m/s never reaches them, even at trail edges; escape stays continuous',()=>{
 for(const q of animals.filter(a=>a.kind.startsWith('deer_'))){
  const a=createWildlifeActor(q);
  const n=dwNearest(a.x,a.z),dx=n.dx/n.len,dz=n.dz/n.len;
  const P=dwClampLocal({x:n.px-dx*12,z:n.pz-dz*12},.4);
  // Player does not teleport through the path boundary. Their velocity is
  // exactly the game's normal maximum sprint in main.js.
  const open=(x,z)=>dwLakeDistance(x,z)>1.8&&dwNearest(x,z).d<27&&x>-76&&x<81&&z>-234&&z<22;
  let closest=Infinity,stared=false,escaped=false;
  for(let i=0;i<150;i++){
   const old={x:a.x,z:a.z},d=Math.hypot(P.x-a.x,P.z-a.z)||1;
   const move=Math.min(d,9.4*.05);P.x+=(a.x-P.x)/d*move;P.z+=(a.z-P.z)/d*move;dwClampLocal(P,.4);
   stepWildlifeActor(a,.05,{P,daylight:1,sprint:true},open);
   closest=Math.min(closest,Math.hypot(P.x-a.x,P.z-a.z));
   if(a.frame===7&&a.state==='alert')stared=true;
   if(a.state==='flee')escaped=true;
   assert.ok(Math.hypot(a.x-old.x,a.z-old.z)<=a.sp.flee*.05+.001);
   assert.ok(open(a.x,a.z));
  }
  assert.ok(a.sp.flee>9.4);
  assert.ok(closest>1.4,'deer was never within grabbing distance: '+q.group+' '+closest);
  if(escaped)assert.ok(stared,'flight has a readable stare first');
 }
});
test('deer can choose a clear sideways exit when a direct run is obstructed',()=>{
 const a=createWildlifeActor(animals.find(x=>x.kind==='deer_doe'));
 const p={x:a.x-5,z:a.z};
 const obstacle={x:a.x+3,z:a.z,r:1.9};
 const open=(x,z)=>Math.hypot(x-obstacle.x,z-obstacle.z)>obstacle.r;
 const goal=deerEscapeTarget(a,open,p);
 assert.ok(goal&&routeClear([a.x,a.z],[goal.x,goal.z],open));
 assert.ok(distanceOf(goal,p)>distanceOf(a,p));
 function distanceOf(a,b){return Math.hypot(a.x-b.x,a.z-b.z)}
});

test('native deer body uses five authored views and mirrors the diagonals across eight directions',()=>{
 for(let i=0;i<8;i++){
  const theta=i*Math.PI/4,d=deerViewDirection(Math.sin(theta),Math.cos(theta),0,1);
  assert.equal(d.sector,i);assert.equal(d.row,i<=4?i:8-i);assert.equal(d.mirror,i>4);
 }
 // Camera rotates relative to the body; camera-facing sprites don't all
 // remain in the same profile when Drifter approaches from another side.
 assert.equal(deerViewDirection(0,1,1,0).row,2);
 assert.equal(deerViewDirection(0,1,0,-1).row,4);
 assert.equal(deerViewDirection(Math.sin(.43),Math.cos(.43),0,1,0).sector,0);
 assert.equal(deerViewDirection(Math.sin(.8),Math.cos(.8),0,1,0).sector,1);
});
test('directional atlas selects the correct top-down row and mirrors just one animation cell',()=>{
 const t=new T.Texture(),s=WILD_SPEC.deer_stag;
 assert.equal(s.rows,5);
 setDeerAtlasFrame(t,s,0,0,false);
 assert.equal(t.repeat.x,1/8);assert.equal(t.repeat.y,1/5);
 assert.ok(Math.abs(t.offset.y-.8)<1e-10);
 setDeerAtlasFrame(t,s,3,7,true);
 assert.equal(t.repeat.x,-1/8);assert.equal(t.offset.x,1);
 assert.ok(Math.abs(t.offset.y-.2)<1e-10);
 const right=new T.Vector2(0,.5).applyMatrix3(t.matrix);
 const left=new T.Vector2(1,.5).applyMatrix3(t.matrix);
 assert.ok(Math.abs(right.x-1)<1e-10&&Math.abs(left.x-.875)<1e-10);
});

test('white owl has a real elevated perch and recognizes day/night independently of diurnal birds',()=>{
 const t={x:9.284470060892325,z:-66.15920045309952,h:43.1889738748,r:1.68317,gy:dwElevation(9.284470060892325,-66.15920045309952),type:'giant'};
 const perch=planWhiteOwlPerch([t],[]);
 assert.ok(perch&&perch.perch.y-dwElevation(perch.x,perch.z)>2.5);
 assert.ok(Math.hypot(perch.perch.start[0]-t.x,perch.perch.start[2]-t.z)<t.r);
 assert.ok(perch.nodes.length>=3);
 const a=createWildlifeActor(perch);assert.equal(a.state,'perched');
 const alt=a.alt,P={x:a.x+11,z:a.z};
 for(let i=0;i<20;i++)stepWildlifeActor(a,.1,{P,daylight:0,name:'clear'});
 assert.equal(a.state,'perched');assert.equal(a.alt,alt);
 for(let i=0;i<20;i++)stepWildlifeActor(a,.1,{P,daylight:0,name:'storm',rain:1,wind:4,observed:true});
 assert.equal(a.state,'hidden');assert.equal(a.visible,false);
 const b=createWildlifeActor(perch);
 stepWildlifeActor(b,.15,{P:{x:b.x+2,z:b.z},daylight:1,name:'clear'});
 assert.equal(b.state,'owl_flight');assert.ok(b.alt>2);
});
test('owl mascot sighting needs actual visible owl, clear terrain and player direction',()=>{
 const t={x:9.28,z:-66.16,h:43,r:1.68,gy:dwElevation(9.28,-66.16),type:'giant'};
 const perch=planWhiteOwlPerch([t],[]),a=createWildlifeActor(perch);
 const n=dwNearest(a.x,a.z),dx=a.x-n.px,dz=a.z-n.pz;
 const P={x:DW_X+n.px,z:DW_Z+n.pz,hx:dx,hz:dz};
 assert.ok(owlSightClear(P,a,[t],[]));
 assert.equal(owlSightClear({...P,hx:-dx,hz:-dz},a,[t],[]),false);
 const blocker={x:n.px+dx*.5,z:n.pz+dz*.5,r:.8,h:20};
 assert.equal(owlSightClear(P,a,[t,blocker],[]),false);
 assert.equal(owlSightClear(P,{...a,visible:false},[t],[]),false);
});
test('deer sizes distinguish mature stag and doe and remain larger than old silhouette',()=>{
 assert.ok(WILD_SPEC.deer_stag.h>WILD_SPEC.deer_doe.h&&WILD_SPEC.deer_doe.h>2.46);
 assert.equal(WILD_SPEC.deer_stag.h,WILD_SPEC.deer_stag.w);
 assert.ok(WILD_SPEC.deer_stag.sh>1.36);
});

test('owl opaque feet snap to real branch triangles, including the transparent sprite gutter',()=>{
 const g=new T.Group();g.position.set(DW_X,0,DW_Z);
 const branch=new T.Mesh(new T.BoxGeometry(2.5,.25,.45),new T.MeshBasicMaterial());
 branch.position.set(6,4.8,-65);g.add(branch);
 const perch={x:6,y:5.12,z:-65};
 assert.ok(snapOwlPerchToBough(T,branch,g,perch));
 assert.ok(Math.abs(perch.surfaceY-4.925)<1e-5);
 assert.ok(Math.abs((perch.y+.025+WILD_SPEC.bird_white_owl.h*2/WILD_SPEC.bird_white_owl.ch)-perch.surfaceY-.005)<.00001);
});

test('owl contact ray hits the real transformed, tapered native tree limb',()=>{
 const t={x:9.28447,z:-66.1592,h:43.18897,r:1.68317,gy:dwElevation(9.28447,-66.1592),type:'giant'};
 const p=planWhiteOwlPerch([t]).perch;
 const group=new T.Group();group.position.set(DW_X,0,DW_Z);
 const A=new T.Vector3(...p.start),B=new T.Vector3(...p.end),dir=B.clone().sub(A),len=dir.length();dir.normalize();
 const right=new T.Vector3(0,1,0).cross(dir).normalize(),up=new T.Vector3().crossVectors(dir,right).normalize();
 const m=new T.Matrix4().makeBasis(right,up,dir);m.scale(new T.Vector3(p.r,p.r,len));m.setPosition(A);
 const mesh=new T.Mesh(createTreeLimbGeometry(T,{variant:p.variant,giant:true,detail:true}),new T.MeshBasicMaterial());
 mesh.matrixAutoUpdate=false;mesh.matrix.copy(m);group.add(mesh);
 assert.ok(snapOwlPerchToBough(T,mesh,group,p),'real limb world matrix must be updated before raycast');
 assert.ok(Number.isFinite(p.surfaceY));
 assert.ok(Math.abs((p.y+.025+WILD_SPEC.bird_white_owl.h*2/WILD_SPEC.bird_white_owl.ch)-p.surfaceY-.005)<.00001);
});

test('macaws perch on separate real limbs near canopy habitats, evade close players and roost at night',()=>{
 const coords=[[12.70,-87.83,42.9,1.32],[27.70,-109.3,34.4,1.0],[47.30,-105.60,38.9,1.4]];
 const trees=coords.map(([x,z,h,r])=>({x,z,h,r,gy:dwElevation(x,z),type:'giant'}));
 const macaws=planMacawPerches(trees,[]);
 assert.equal(macaws.length,3);
 assert.equal(new Set(macaws.map(a=>a.perch.treeIndex)).size,3);
 for(const q of macaws){
  assert.equal(q.kind,'bird_macaw');assert.ok(q.perch.y-dwElevation(q.x,q.z)>2.5);
  const a=createWildlifeActor(q);assert.equal(a.state,'perched');const initialAlt=a.alt;
  for(let i=0;i<20;i++)stepWildlifeActor(a,.1,{P:{x:a.x+14,z:a.z},daylight:1,name:'clear'});
  assert.equal(a.state,'perched');assert.equal(a.alt,initialAlt);
  stepWildlifeActor(a,.1,{P:{x:a.x+2,z:a.z},daylight:1,name:'clear'});
  assert.equal(a.state,'owl_flight');assert.ok(a.alt>2);
  const b=createWildlifeActor(q);
  for(let i=0;i<20;i++)stepWildlifeActor(b,.1,{P:{x:b.x+14,z:b.z},daylight:0,name:'clear',observed:true});
  assert.equal(b.state,'hidden');
 }
});


test('local bird pigment is governed by sky visibility, tree shade and real weather',()=>{
 const TOD={daylight:1,sunDir:[.5,.75,.43],moonDir:[0,-1,0]};
 const I=deepwoodIrradiance(TOD,{});
 const open=wildlifeIllumination(I,{}),under=wildlifeIllumination(I,{cover:.85,shadow:.95,contact:.5});
 assert.ok(under.tint.every((v,c)=>v<open.tint[c]*.65));
 assert.ok(wildlifeIllumination(I,{cover:.85,shadow:.95,contact:.5},10).tint[0]>under.tint[0]);
 assert.ok(wildlifeIllumination(I,{shadow:1},0,0).direct>.99);
 const clear=wildlifeShadowWeight(I,{},TOD,{shadowWeight:1});
 assert.ok(clear>.2);
 assert.equal(wildlifeShadowWeight(I,{},TOD,{shadows:false}),0);
 const dark=deepwoodIrradiance(TOD,{cloud:1,rain:1});
 assert.equal(wildlifeShadowWeight(dark,{cloud:1,rain:1},TOD),0);
 const night=deepwoodIrradiance({daylight:0,sunDir:[0,-1,0],moonDir:[0,.8,.6],moonPhase:.5},{});
 assert.ok(wildlifeShadowWeight(night,{},{} )<clear*.5);
});

test('directional sprite silhouette lands on terrain, moves opposite sun, and avoids water',()=>{
 const opts={x:2,z:4,base:2,width:2,height:3,camX:2,camZ:12,elev:()=>0,onLand:()=>true};
 const p=wildlifeShadowProjection({...opts,dir:[.6,.8,0]});
 assert.equal(p.length,12);
 assert.ok(p[6]<p[0]-2);
 assert.equal(p[1],.045);
 const q=wildlifeShadowProjection({...opts,dir:[-.6,.8,0]});
 assert.ok(q[6]>q[0]+2);
 assert.equal(wildlifeShadowProjection({...opts,dir:[.6,.8,0],onLand:()=>false}),null);
 assert.equal(wildlifeShadowProjection({...opts,dir:[1,.01,0]}),null);
});

test('native animated sprite uses its exact alpha cutout for directional cast shadow, hides with settings',async()=>{
 const old=globalThis.document,load=T.TextureLoader.prototype.loadAsync;
 globalThis.document={createElement:()=>({width:96,height:96,getContext:()=>({fillRect(){},createRadialGradient:()=>({addColorStop(){}}),translate(){},scale(){},drawImage(){}})})};
 T.TextureLoader.prototype.loadAsync=async()=>new T.Texture({width:96,height:96});
 try{
  const group=new T.Group(),w=await createDeepwoodWildlife({T,group,canopy:{sample:()=>({cover:0,shadow:0,contact:0})}});
  const a=w.list.find(q=>q.kind==='bird_raven'),p={x:DW_X+a.x+12,z:DW_Z+a.z+8},cam={x:p.x,z:p.z+10},TOD={daylight:1,sunDir:[.2,.9,.3]};
  w.update(0,cam,{},TOD,p,{shadows:true,shadowWeight:1,dt:0});
  assert.ok(a.s.visible&&a.sh.visible&&a.cast.visible);
  assert.equal(a.cast.material.map,a.s.material.map);
  assert.equal(a.cast.material.alphaTest,.38);
  const pos=a.cast.geometry.attributes.position.array;
  assert.ok(pos.some(v=>v!==0));
  a.frame=4;
  w.update(.01,cam,{},TOD,p,{shadows:true,shadowWeight:1,dt:0});
  assert.equal(a.cast.material.map,a.s.material.map);
  w.update(.02,cam,{},TOD,p,{shadows:false,dt:0});
  assert.ok(!a.sh.visible&&!a.cast.visible);
  w.reset();assert.ok(w.list.every(a=>!a.cast.visible));
 }finally{globalThis.document=old;T.TextureLoader.prototype.loadAsync=load;}
});
