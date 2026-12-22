import test from 'node:test';
import assert from 'node:assert/strict';
import { CAVE_GROWTH_PATCHES, CAVE_ROOT_RUNS } from '../src/station/cave_ecosystem.js';
import { CAVE_LAYOUT, CAVE_ROCKS, CAVE_SOLIDS, caveCanStand, caveWalkable, caveRouteToExit }
  from '../src/station/cave_layout.js';
import { undergroundRestore, CITY_UNDERGROUND_ID } from '../src/station/city_underground.js';

test('plant pockets fit the cavern and avoid the physical rock masses and old inspection approach',()=>{
 const ids=new Set(), kinds=new Set();
 for(const p of CAVE_GROWTH_PATCHES){
   assert.ok(!ids.has(p.id)); ids.add(p.id); kinds.add(p.kind);
   assert.ok(p.count>=7 && p.count<=20);
   for(let i=0;i<48;i++){
     const a=i*Math.PI/24;
     assert.ok(caveWalkable(p.x+Math.cos(a)*p.r,p.z+Math.sin(a)*p.r,.05),p.id);
   }
   for(const c of CAVE_SOLIDS)assert.ok(Math.hypot(p.x-c.x,p.z-c.z)>=p.r+c.r,p.id);
   assert.ok(Math.hypot(p.x-63.5,p.z+9)>=p.r+1.35,p.id);
   assert.ok(caveCanStand(p.x,p.z,.4),'low decorative plants are not walls');
 }
 assert.equal(kinds.size,6);
});

test('authored roots branch from giant to the old shelf, rock bases and cavern walls without leaving the floor',()=>{
 let climbers=0;
 for(const root of CAVE_ROOT_RUNS){
   const {points}=root;
   for(let i=1;i<points.length;i++){
     const [x,z]=points[i-1],[gx,gz]=points[i];
     const n=Math.max(1,Math.ceil(Math.hypot(gx-x,gz-z)*10));
     for(let j=0;j<=n;j++)assert.ok(caveWalkable(x+(gx-x)*j/n,z+(gz-z)*j/n),root.id+' off-floor segment '+i);
   }
   if(root.height){
     const [x,z]=points.at(-1), [nx,nz]=root.wallNormal;
     assert.equal(caveWalkable(x+nx*.65,z+nz*.65),false,root.id);
     climbers++;
   }
 }
 assert.ok(climbers>=4);
});

test('old cave saves overlapping the eight new boulders recover nearby, then retain a path to the ladder',()=>{
 const ix=1200,iz=3500;
 for(const {x,z,r} of CAVE_ROCKS){
   assert.equal(caveCanStand(x,z,.4),false);
   const safe=undergroundRestore({map:2,room:9,building:CITY_UNDERGROUND_ID,x:ix+x,z:iz+z},ix,iz);
   let p={x:safe.x-ix,z:safe.z-iz};
   assert.ok(caveCanStand(p.x,p.z,.399));
   assert.ok(Math.hypot(p.x-x,p.z-z)<=r+.68);
   for(let n=0;n<30;n++){
     const next=caveRouteToExit(p.x,p.z);
     assert.ok(next,'route from '+p.x+','+p.z+' near former save '+x+','+z);
     p=next;
     if(next.final)break;
   }
   assert.deepEqual([p.x,p.z],CAVE_LAYOUT.exit);
 }
});
