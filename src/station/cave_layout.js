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
rect(24,-14,32,-4); rect(22,-8,30,-2);                    // terminal canopy

export const CAVE_CHAMBERS=Object.freeze([
  {id:'gallery',x:-10,z:-16,title:'Limestone gallery',floor:'dry'},
  {id:'seep',x:-26,z:-14,title:'Western seep',floor:'damp'},
  {id:'grotto',x:18,z:-23,title:'Glass-cup grotto',floor:'wet'},
  {id:'canopy',x:28,z:-8,title:'Mycelium canopy',floor:'loam'},
]);
export const CAVE_LAYOUT=Object.freeze({
  tiles:[...tiles.values()], cell:CAVE_CELL, entrance:[0,8], exit:[0,8],
  spawn:[0,5.7], bounds:{x0:-31,x1:33,z0:-29,z1:9}, width:64,depth:38,
  chambers:CAVE_CHAMBERS,
});
export const CAVE_FUNGI=Object.freeze([
  {id:'shelf',x:-28,z:-16,kind:'shelf',size:1.4,inspect:{x:-26.5,z:-15},title:'Ochre shelf fungi',note:'Ochre tiers grow from a crack in the damp limestone.'},
  {id:'ink',x:-13,z:-18,kind:'ink',size:1,inspect:{x:-12,z:-16.5},title:'Inkcap cluster',note:'Black rims have started to liquefy where the caps touch.'},
  {id:'coral',x:-18,z:-26,kind:'coral',size:1.15,inspect:{x:-16,z:-26.3},title:'Pale coral fungi',note:'Pale branches keep close to the thin seam of running water.'},
  {id:'cups',x:18,z:-26,kind:'cups',size:1.1,inspect:{x:17,z:-24.5},title:'Glass-cup fungi',note:'Each translucent cup holds a bead of water.'},
  {id:'veil',x:21,z:-19,kind:'veil',size:1.0,inspect:{x:20.2,z:-20.5},title:'Threadveil mushrooms',note:'Fine threads are stretched across the little bell-shaped caps.'},
  {id:'tower',x:29,z:-6.7,kind:'tower',size:5.15,inspect:{x:27,z:-9.4},title:'Giant mushroom',note:'The broad cap brushes the low stone shelf. Pale gills fan out above my head.'},
  {id:'satellites',x:31,z:-11,kind:'ink',size:1.3,inspect:{x:29,z:-10.4},title:'Inkcaps below the canopy',note:'Small caps have taken root at the edge of the older mycelium.'},
]);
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
export const CAVE_SOLIDS=Object.freeze(CAVE_FUNGI.filter(f=>f.kind==='tower').map(f=>({x:f.x,z:f.z,r:1.08})));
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
function lineClear(ax,az,bx,bz){
 const n=Math.max(1,Math.ceil(Math.hypot(bx-ax,bz-az)/.20));
 for(let i=0;i<=n;i++)if(!caveCanStand(ax+(bx-ax)*i/n,az+(bz-az)*i/n,.37))return false;
 return true;
}
export function caveRoute(x,z,tx,tz){
 if(!caveCanStand(x,z,.36)||!caveCanStand(tx,tz,.36))return null;
 if(lineClear(x,z,tx,tz))return {x:tx,z:tz,final:true};
 const start=[snap(x),snap(z)], target=key(snap(tx),snap(tz));
 const path=[start], from=new Map([[key(...start),null]]);
 for(let i=0;i<path.length;i++){
   const [a,b]=path[i],id=key(a,b);
   if(id===target){
     const chain=[];let k=id;
     while(k){chain.push(k.split(',').map(Number));k=from.get(k);}
     chain.reverse();
     for(let j=chain.length-1;j>=0;j--){
       const [px,pz]=chain[j];
       if(Math.hypot(px-x,pz-z)>.40&&lineClear(x,z,px,pz))return {x:px,z:pz,final:false};
     }
     return null;
   }
   for(const [dx,dz] of [[2,0],[-2,0],[0,2],[0,-2]]){
     const nx=a+dx,nz=b+dz,ni=key(nx,nz);
     if(from.has(ni)||!lineClear(a,b,nx,nz))continue;
     from.set(ni,id);path.push([nx,nz]);
   }
 }
 return null;
}
export function caveRouteToExit(x,z){return caveRoute(x,z,...CAVE_LAYOUT.exit);}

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
 {x:31.6,z:-5.3,kind:'shelf',size:1.1,angle:-Math.PI*.5,y:.5},
 {x:24.1,z:-5.7,kind:'cups',size:.85},{x:27.5,z:-3.6,kind:'pinheads',size:1.18},
].filter(f=>caveWalkable(f.x,f.z,.10)&&caveCanStand(f.x,f.z,.05)).map(f=>({...f,decorative:true})));
