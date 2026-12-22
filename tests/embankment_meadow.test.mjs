import test from 'node:test';
import assert from 'node:assert/strict';
import { meadowUnderstory, roadX, channelW, channelShoreDistance } from '../src/station/embankment.js';
import { A } from '../src/station/assets.js';
test('meadow detail is repeatable, varied, and present on both sides of the old road',()=>{
 const plants=meadowUnderstory();
 assert.deepEqual(plants,meadowUnderstory());
 assert.notDeepEqual(plants,meadowUnderstory(99));
 assert.ok(plants.length>1650&&plants.length<3500);
 assert.ok(new Set(plants.map(p=>p.key)).size>=8);
 for(const side of [-1,1])for(const [lo,hi] of [[-110,28],[-315,-110]])assert.ok(plants.filter(p=>p.z>=lo&&p.z<hi&&Math.sign(p.x-roadX(p.z))===side).length>100);
});
test('all jostled clusters avoid the walking corridor and water across 16 seeds',()=>{
 for(let seed=0;seed<16;seed++){
  const plants=meadowUnderstory(seed);
  assert.ok(plants.length>=1650&&plants.length<=3500);
  for(const p of plants){
   assert.ok(A[p.key],p.key);assert.ok(Number.isFinite(p.x+p.z+p.h+p.dy));
   const margin=Math.max(1.15,p.h*1.12);
   assert.ok(Math.abs(p.x-roadX(p.z))>=4.4+margin);
   if(channelW(p.z)>.001)assert.ok(channelShoreDistance(p.x,p.z)>=margin+.45);
  }
 }
});
