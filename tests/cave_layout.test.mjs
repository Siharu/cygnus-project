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

import {CAVE_DISCOVERIES,canWitnessGiantMushroom} from '../src/station/cave_layout.js';
test('ecology observations are distinct reachable sites and use honest field note language',()=>{
 const ids=new Set();
 assert.ok(CAVE_DISCOVERIES.length>=4);
 for(const q of CAVE_DISCOVERIES){
  assert.ok(!ids.has(q.id));ids.add(q.id);
  assert.ok(caveCanStand(q.x,q.z,.4),q.id);
  assert.ok(caveRouteToExit(q.x,q.z),q.id);
  assert.ok(q.note.length>50);
 }
});
test('giant mushroom reaction requires the real cavern approach and works from alternative routes',()=>{
 assert.equal(canWitnessGiantMushroom(0,8),false);
 assert.equal(canWitnessGiantMushroom(30,-8),false);
 assert.equal(canWitnessGiantMushroom(52,-9),true);
 assert.equal(canWitnessGiantMushroom(90,5),true);
 assert.equal(canWitnessGiantMushroom(69,-7),false,'solid trunk');
 assert.equal(canWitnessGiantMushroom(NaN,-7),false);
});
test('cached ladder guidance is stable at rest and remains traversable after small movements',()=>{
 let p={x:63.5,z:-9};
 const a=caveRouteToExit(p.x,p.z);
 assert.ok(a);
 for(let i=0;i<40;i++)assert.deepEqual(caveRouteToExit(p.x,p.z),a);
 p.x+=.07;p.z+=.07;
 const b=caveRouteToExit(p.x,p.z);
 assert.ok(b&&caveCanStand(b.x,b.z));
 let i=0;
 while(i++<40){const n=caveRouteToExit(p.x,p.z);assert.ok(n);p=n;if(n.final)break;}
 assert.deepEqual([p.x,p.z],CAVE_LAYOUT.exit);
});
