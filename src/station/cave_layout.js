// Native map-local floor grid for the abandoned city's limestone caves.
// Coordinates here are local to the legacy room; passage tiles are 2 m wide.
export const CAVE_CELL=2;
const tiles=new Map(), key=(x,z)=>x+','+z;
function rect(x0,z0,x1,z1){
  for(let x=x0;x<=x1;x+=2)for(let z=z0;z<=z1;z+=2)tiles.set(key(x,z),[x,z]);
}

// A narrow descent doglegs west, then opens out into the central gallery.
// Beyond it a long eastbound slot bends south toward the far mycelium chamber.
rect(-2,2,2,8); rect(-2,-6,0,4); rect(-10,-8,0,-6); rect(-10,-16,-8,-6);
rect(-16,-20,-4,-12);                                     // limestone gallery
rect(-30,-18,-22,-10); rect(-22,-16,-14,-14);              // shelf and seep
rect(-10,-26,-8,-20); rect(-20,-28,-8,-26);                // quieter north branch
rect(-20,-26,-18,-16); rect(-22,-18,-18,-16);              // branch rejoins the seep
rect(-4,-18,6,-16); rect(4,-24,6,-16); rect(6,-24,16,-22);
rect(14,-28,22,-18);                                      // glass-cup grotto
rect(20,-20,22,-10); rect(22,-12,26,-10);
// The old terminal footprint remains safe for saves, now a low shelf before
// the passage opens into a much wider irregular drip cavern.
rect(24,-14,32,-4); rect(22,-8,30,-2);
rect(30,-14,36,2); rect(34,-12,50,4); rect(36,-16,46,-12);
rect(38,4,46,8); rect(48,-10,52,2); rect(54,-6,54,0);
rect(32,-12,32,0); rect(48,4,50,6);
// Beyond the surviving low shelf, the terminal volume opens right to its
// scalloped rim. All existing passages and save coordinates stay on the floor.
rect(38,-18,96,12);
rect(42,-26,92,18);
rect(48,-30,88,-26);
rect(54,-34,78,-30);
rect(82,-32,88,-28);
rect(96,-14,100,8);
rect(92,10,96,16);
rect(50,18,84,22);
rect(56,22,72,24);
rect(80,20,88,24);

export const CAVE_CHAMBERS=Object.freeze([
  {id:'gallery',x:-10,z:-16,title:'Limestone gallery',floor:'dry'},
  {id:'seep',x:-26,z:-14,title:'Western seep',floor:'damp'},
  {id:'grotto',x:18,z:-23,title:'Glass-cup grotto',floor:'wet'},
  {id:'canopy',x:63,z:-10.5,title:'Dripping mycelium cavern',floor:'loam',bounds:{x0:33,x1:101,z0:-35,z1:25}},
]);
const floorTiles=[...tiles.values()];
const bounds={
  x0:Math.min(...floorTiles.map(t=>t[0]))-1,x1:Math.max(...floorTiles.map(t=>t[0]))+1,
  z0:Math.min(...floorTiles.map(t=>t[1]))-1,z1:Math.max(...floorTiles.map(t=>t[1]))+1,
};
export const CAVE_LAYOUT=Object.freeze({
  tiles:floorTiles, cell:CAVE_CELL, entrance:[0,8], exit:[0,8],
  spawn:[0,5.7], bounds, width:bounds.x1-bounds.x0,depth:bounds.z1-bounds.z0,
  chambers:CAVE_CHAMBERS,
});
export const CAVE_FUNGI=Object.freeze([
  {id:'shelf',x:-28,z:-16,kind:'shelf',size:1.4,inspect:{x:-26.5,z:-15},title:'Ochre shelf fungi',note:'Ochre tiers grow from a crack in the damp limestone.'},
  {id:'ink',x:-13,z:-18,kind:'ink',size:1,inspect:{x:-12,z:-16.5},title:'Inkcap cluster',note:'Black rims have started to liquefy where the caps touch.'},
  {id:'coral',x:-18,z:-26,kind:'coral',size:1.15,inspect:{x:-16,z:-26.3},title:'Pale coral fungi',note:'Pale branches keep close to the thin seam of running water.'},
  {id:'cups',x:18,z:-26,kind:'cups',size:1.1,inspect:{x:17,z:-24.5},title:'Glass-cup fungi',note:'Each translucent cup holds a bead of water.'},
  {id:'veil',x:21,z:-19,kind:'veil',size:1.0,inspect:{x:20.2,z:-20.5},title:'Threadveil mushrooms',note:'Fine threads are stretched across the little bell-shaped caps.'},
  {id:'tower',x:69,z:-7,kind:'tower',size:22.5,inspect:{x:63.5,z:-9},title:'Giant mushroom',note:'Pale gills fan out above my head. Water beads along the rim and falls into the dark beyond it.'},
  {id:'spire-north',x:81,z:-22,kind:'spire',size:8.6,inspect:{x:78.5,z:-20},title:'Violet fruiting body',note:'A smaller crown bends toward the oldest growth; its light follows a moment later.'},
  {id:'spire-south',x:80,z:8,kind:'spire',size:6.7,inspect:{x:77.5,z:9.5},title:'Bent fungal spire',note:'A tall, twisted stem rises out of the wet rock.'},
  {id:'satellites',x:78,z:-22,kind:'ink',size:2.2,inspect:{x:76,z:-20.7},title:'Inkcaps below the canopy',note:'Small caps have taken root at the edge of the older mycelium.'},
]);
// Independent signs of an unusual ecosystem: all are existing authored
// features (seep crevice, radial root fibres, wet grove, smaller pulse).
// They do not imply the fungus is sentient or explain the larger mystery.
export const CAVE_DISCOVERIES=Object.freeze([
 {id:'seep-flow',x:-26,z:-14,title:'Water seeping through limestone',note:'Water is collecting along the western shelf. I can see the damp seam leading back into the rock. I don’t know if it’s safe to drink.'},
 {id:'root-network',x:55,z:-12,title:'Threads across the passage',note:'Fine pale fibres run over the limestone and between the smaller stems. Some disappear into the cracks. I can’t tell where the network ends.'},
 {id:'living-light',x:72,z:-17,title:'Light beneath the canopy',note:'The purple glow rises and falls. The smaller fruiting bodies brighten a little later. I should note the pattern, not guess what causes it.'},
 {id:'far-seep',x:87,z:12,title:'Life at the far seep',note:'Tiny plants and caps crowd the damp edges while bare stone remains around the pool. There is water in this chamber; I still can’t verify a safe supply.'}
]);
export function canWitnessGiantMushroom(x,z){
 if(!Number.isFinite(x)||!Number.isFinite(z)||x<45||!caveCanStand(x,z,.30))return false;
 const f=CAVE_FUNGI.find(q=>q.kind==='tower'),dx=f.x-x,dz=f.z-z,d=Math.hypot(dx,dz);
 if(d>27||d<.4)return false;
 // The trunk itself occludes its centre, not the huge cap. Trace to
 // the outer buttress instead of demanding entry into solid geometry.
 const reach=Math.max(0,d-4.8),n=Math.max(1,Math.ceil(reach/.45));
 for(let i=0;i<=n;i++){
   const t=reach/d*i/n;
   if(!caveWalkable(x+dx*t,z+dz*t))return false;
 }
 return true;
}
const occupied=(x,z)=>tiles.has(key(Math.floor((x+1)/2)*2,Math.floor((z+1)/2)*2));
export function caveWalkable(x,z,pad=0){
 if(!Number.isFinite(x)||!Number.isFinite(z)||!occupied(x,z))return false;
 if(!(pad>0))return true;
 return occupied(x-pad,z)&&occupied(x+pad,z)&&occupied(x,z-pad)&&occupied(x,z+pad)
  && occupied(x-pad,z-pad)&&occupied(x-pad,z+pad)&&occupied(x+pad,z-pad)&&occupied(x+pad,z+pad);
}
export function caveWallEdges(){
 const out=[];
 for(const [x,z] of CAVE_LAYOUT.tiles){
   if(!tiles.has(key(x-2,z)))out.push([x-1,z-1,x-1,z+1]);
   if(!tiles.has(key(x+2,z)))out.push([x+1,z-1,x+1,z+1]);
   if(!tiles.has(key(x,z-2)))out.push([x-1,z-1,x+1,z-1]);
   if(!tiles.has(key(x,z+2)))out.push([x-1,z+1,x+1,z+1]);
 }
 return out;
}
export const CAVE_ROCKS=Object.freeze([
 {x:50.5,z:-26.5,r:1.8},{x:59,z:-31.5,r:2.1},{x:85.5,z:-28.5,r:2},
 {x:96.5,z:-8,r:2.2},{x:75,z:19.5,r:2.2},{x:52,z:17.5,r:1.8},
 {x:64,z:9.5,r:1.8},{x:84,z:-3,r:1.6},
]);
export const CAVE_SOLIDS=Object.freeze([{x:58,z:-23,r:2.2},{x:90,z:13,r:2.3},{x:91,z:-21,r:1.7},{x:81,z:-22,r:1.2},{x:80,z:8,r:1.0},...CAVE_ROCKS,...CAVE_FUNGI.filter(f=>f.kind==='tower').flatMap(f=>[{x:f.x,z:f.z,r:3.25},...[.15,1.58,2.84,4.21,5.32].map(a=>({x:f.x+3.65*Math.cos(a),z:f.z+3.65*Math.sin(a),r:1.2}))])]);
export function caveCanStand(x,z,pad=.36){
 return caveWalkable(x,z,pad)&&!CAVE_SOLIDS.some(s=>Math.hypot(x-s.x,z-s.z)<s.r+pad);
}
export function moveCavePlayer(player,dx,dz,originX,originZ,r=.4){
 const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.22));
 let x=player.x-originX,z=player.z-originZ;
 for(let i=0;i<n;i++){
   const nx=x+dx/n,nz=z+dz/n;
   if(caveCanStand(nx,nz,r)){x=nx;z=nz;continue;}
   if(caveCanStand(nx,z,r))x=nx;
   if(caveCanStand(x,nz,r))z=nz;
 }
 player.x=x+originX;player.z=z+originZ;return player;
}
const snap=x=>Math.floor((x+1)/2)*2;
// Existing saves in the exact footprint of a new rock should move to the
// closest usable spot instead of being sent back through the whole cave.
export function caveRecoverStand(x,z,pad=.4){
 if(caveCanStand(x,z,pad))return {x,z};
 if(!caveWalkable(x,z)||!CAVE_ROCKS.some(s=>Math.hypot(x-s.x,z-s.z)<s.r+pad))return null;
 for(let distance=.25;distance<=4;distance+=.25){
   const n=Math.max(12,Math.ceil(distance*18));
   for(let i=0;i<n;i++){
     const a=i*2*Math.PI/n,px=x+Math.cos(a)*distance,pz=z+Math.sin(a)*distance;
     if(caveCanStand(px,pz,pad))return {x:px,z:pz};
   }
 }
 return null;
}
function lineClear(ax,az,bx,bz){
 const n=Math.max(1,Math.ceil(Math.hypot(bx-ax,bz-az)/.20));
 for(let i=0;i<=n;i++)if(!caveCanStand(ax+(bx-ax)*i/n,az+(bz-az)*i/n,.37))return false;
 return true;
}
function routeAnchors(x,z){
 const a=snap(x),b=snap(z);
 if(lineClear(x,z,a,b))return [[a,b]];
 const out=[];
 for(let da=-4;da<=4;da+=2)for(let db=-4;db<=4;db+=2)
   if(lineClear(x,z,a+da,b+db))out.push([a+da,b+db]);
 return out.sort((p,q)=>Math.hypot(p[0]-x,p[1]-z)-Math.hypot(q[0]-x,q[1]-z));
}
const routeNeighbors=new Map();
function caveNeighbors(a,b,id){
 let out=routeNeighbors.get(id);
 if(out)return out;
 out=[];
 for(const [dx,dz] of [[2,0],[-2,0],[0,2],[0,-2]]){
   const x=a+dx,z=b+dz,k=key(x,z);
   if(tiles.has(k)&&lineClear(a,b,x,z))out.push([x,z,k]);
 }
 routeNeighbors.set(id,out);
 return out;
}
export function caveRoute(x,z,tx,tz){
 if(!caveCanStand(x,z,.36)||!caveCanStand(tx,tz,.36))return null;
 if(lineClear(x,z,tx,tz))return {x:tx,z:tz,final:true};
 const path=routeAnchors(x,z),target=new Set(routeAnchors(tx,tz).map(q=>key(...q)));
 const from=new Map(path.map(q=>[key(...q),null]));
 for(let i=0;i<path.length;i++){
   const [a,b]=path[i],id=key(a,b);
   if(target.has(id)){
     const chain=[];let k=id;
     while(k){chain.push(k.split(',').map(Number));k=from.get(k);}
     chain.reverse();
     for(let j=chain.length-1;j>=0;j--){
       const [px,pz]=chain[j];
       if(Math.hypot(px-x,pz-z)>.40&&lineClear(x,z,px,pz))return {x:px,z:pz,final:false};
     }
     return null;
   }
   for(const [nx,nz,ni] of caveNeighbors(a,b,id)){
     if(from.has(ni))continue;
     from.set(ni,id);path.push([nx,nz]);
   }
 }
 return null;
}
// The ladder is a static target. A single reverse traversal replaces a full
// room-wide BFS per HUD frame. Cache the nearby clear steering leg until the
// player reaches it or changes their local anchor; collision is still checked.
let exitTree=null,lastExitLeg=null;
function ladderTree(){
 if(exitTree)return exitTree;
 const target=routeAnchors(...CAVE_LAYOUT.exit),queue=target.map(q=>[...q]);
 const tree=new Map(target.map(q=>[key(...q),null]));
 for(let i=0;i<queue.length;i++){
   const [a,b]=queue[i],id=key(a,b);
   for(const [nx,nz,ni] of caveNeighbors(a,b,id)){
     if(tree.has(ni))continue;
     tree.set(ni,id);queue.push([nx,nz]);
   }
 }
 return exitTree=tree;
}
export function caveRouteToExit(x,z){
 if(!caveCanStand(x,z,.36))return null;
 const [ex,ez]=CAVE_LAYOUT.exit,id=key(snap(x),snap(z));
 if(lastExitLeg?.final&&Math.hypot(x-ex,z-ez)<.4)return {...lastExitLeg.point,final:true};
 if(lastExitLeg?.cell===id&&Math.hypot(x-lastExitLeg.point.x,z-lastExitLeg.point.z)>.4
   &&Math.hypot(x-lastExitLeg.fromX,z-lastExitLeg.fromZ)<.75
   &&(Math.hypot(x-lastExitLeg.fromX,z-lastExitLeg.fromZ)<1e-5||lineClear(x,z,lastExitLeg.point.x,lastExitLeg.point.z))){
   return {...lastExitLeg.point,final:lastExitLeg.final};
 }
 const remember=(px,pz,final=false)=>{
   const point={x:px,z:pz};lastExitLeg={cell:id,point,fromX:x,fromZ:z,final};return {...point,final};
 };
 if(Math.hypot(x-ex,z-ez)<30&&lineClear(x,z,ex,ez))return remember(ex,ez,true);
 const tree=ladderTree();
 const anchor=routeAnchors(x,z).find(q=>tree.has(key(...q)));
 if(!anchor)return null;
 const chain=[anchor];let node=tree.get(key(...anchor));
 // A bounded local lookahead cannot search the whole cave every rendered
 // frame. The reverse tree guarantees each selected leg leads to the ladder.
 for(let i=0;node&&i<12;i++){
   chain.push(node.split(',').map(Number));node=tree.get(node);
 }
 for(let i=chain.length-1;i>=0;i--){
   const [px,pz]=chain[i];
   if(Math.hypot(px-x,pz-z)>.4&&lineClear(x,z,px,pz))return remember(px,pz);
 }
 return null;
}

// Secondary, non-interactive colonies keep passages alive without crowding
// route centers. Coordinates are deliberately at the edges of walkable cells.
export const CAVE_DECOR=Object.freeze([
 {x:-1.5,z:1,kind:'pinheads',size:.85},{x:-1.2,z:-5,kind:'mycelium',size:1.2},
 {x:-5,z:-7.5,kind:'pinheads',size:.85},{x:-9.5,z:-10,kind:'veil',size:.65},
 {x:-15.2,z:-14,kind:'ink',size:.88},{x:-5.4,z:-18.5,kind:'coral',size:.78},
 {x:-24.8,z:-17.3,kind:'coral',size:1.1},{x:-28.6,z:-11.5,kind:'shelf',size:1.1,angle:Math.PI*.5,y:.4},
 {x:-12.5,z:-26.4,kind:'pinheads',size:1.05},{x:-18.6,z:-20.5,kind:'mycelium',size:1.2},
 {x:2,z:-17,kind:'pinheads',size:.75},{x:7,z:-23.4,kind:'veil',size:.82},
 {x:15.4,z:-26.7,kind:'cups',size:1.0},{x:20.6,z:-24.9,kind:'coral',size:.9},
 {x:22.2,z:-11,kind:'pinheads',size:1.2},{x:25.1,z:-12.9,kind:'veil',size:.95},
 {x:100.56,z:-5.3,kind:'shelf',size:2.5,angle:-Math.PI*.5,y:1.25},
 {x:24.1,z:-5.7,kind:'cups',size:.85},{x:27.5,z:-3.6,kind:'pinheads',size:1.18},
 {x:36,z:-8.7,kind:'pinheads',size:1.35},{x:44,z:.8,kind:'coral',size:1.22},
 {x:48.7,z:-5,kind:'cups',size:.92},{x:39.5,z:-13.7,kind:'veil',size:1.13},
 {x:49.7,z:4.9,kind:'mycelium',size:1.18},{x:44.7,z:7.1,kind:'pinheads',size:.88},
 {x:86,z:-20,kind:'cups',size:2.15},{x:87,z:10,kind:'veil',size:2.75},
 {x:82,z:13,kind:'mycelium',size:3.5},{x:92,z:2.5,kind:'coral',size:2.3},
 {x:57,z:16.2,kind:'ink',size:1.8},{x:46,z:12,kind:'pinheads',size:1.35},
 {x:55,z:-23.5,kind:'coral',size:2.4},{x:62.5,z:-28,kind:'veil',size:2.0},
 {x:70,z:20,kind:'cups',size:1.7},{x:56,z:-15,kind:'mycelium',size:2.7},
].filter(f=>caveWalkable(f.x,f.z,.10)&&caveCanStand(f.x,f.z,.05)).map(f=>({...f,decorative:true})));
