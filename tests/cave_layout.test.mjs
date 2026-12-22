import test from 'node:test';
import assert from 'node:assert/strict';
import { CAVE_LAYOUT,CAVE_CHAMBERS,CAVE_FUNGI,CAVE_SOLIDS,caveWalkable,caveCanStand,caveRouteToExit,caveWallEdges,moveCavePlayer } from '../src/station/cave_layout.js';
test('the cave floor has one connected grid and includes a separate return loop',()=>{
 const all=new Set(CAVE_LAYOUT.tiles.map(([x,z])=>x+','+z)), seen=new Set();
 const [x,z]=CAVE_LAYOUT.entrance, todo=[[x,z]];let adj=0;
 for(let i=0;i<todo.length;i++){
   const [x,z]=todo[i],k=x+','+z;if(seen.has(k))continue;seen.add(k);
   for(const [a,b] of [[x-2,z],[x+2,z],[x,z-2],[x,z+2]])if(all.has(a+','+b)){adj++;if(!seen.has(a+','+b))todo.push([a,b]);}
 }
 assert.equal(seen.size,all.size);
 assert.ok(adj/2>=all.size);
 assert.ok(CAVE_LAYOUT.width>=60 && CAVE_LAYOUT.depth>=35 && all.size>=200);
 assert.deepEqual(caveWallEdges().length,4*all.size-adj);
});
test('entry, inspection positions and distinct chambers have safe routes to the ladder',()=>{
 const spots=[{x:CAVE_LAYOUT.spawn[0],z:CAVE_LAYOUT.spawn[1]},...CAVE_CHAMBERS,...CAVE_FUNGI.map(f=>f.inspect)];
 for(const spot of spots){
   assert.equal(caveCanStand(spot.x,spot.z,.4),true);
   let p=spot,arrived=false;
   for(let k=0;k<40;k++){
     const next=caveRouteToExit(p.x,p.z);
     assert.ok(next,`No route at ${p.x},${p.z}`);
     if(next.final){assert.deepEqual([next.x,next.z],CAVE_LAYOUT.entrance);arrived=true;break;}
     p=next;
   }
   assert.ok(arrived,'waypoints should eventually reach the return ladder');
 }
});
test('substepped movement cannot tunnel through cave walls or the giant stem',()=>{
 let o={x:1000,z:1005.7};
 moveCavePlayer(o,20,0,1000,1000);
 assert.ok(o.x<1003 && caveCanStand(o.x-1000,o.z-1000,.4));
 const {x,z}=CAVE_SOLIDS[0];assert.equal(caveWalkable(x,z),true);assert.equal(caveCanStand(x,z),false);
 o={x:1000+x-3,z:1000+z};moveCavePlayer(o,8,0,1000,1000);
 assert.ok(o.x<1000+x-1.4);
});
test('the terminal cavern expands well past the preserved approach',()=>{
 const big=CAVE_CHAMBERS.find(c=>c.id==='canopy'), h=CAVE_FUNGI.find(f=>f.kind==='tower');
 assert.ok(big.bounds.x1-big.bounds.x0>=65);
 assert.ok(big.bounds.z1-big.bounds.z0>=55);
 assert.ok(h.size>=20);
 assert.ok(caveCanStand(52,-9,.4));
 assert.ok(caveCanStand(h.inspect.x,h.inspect.z,.4));
 assert.ok(caveCanStand(42,-7,.4),'old viewing positions remain safe');
 for(const [x,z] of [[57,-15],[83,-19],[87,10],[50,14],[92,-9]])
  assert.ok(caveCanStand(x,z,1.25),`spacious peripheral lane at ${x},${z}`);
});
