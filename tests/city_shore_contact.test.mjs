import test from 'node:test';
import assert from 'node:assert/strict';
import {cityShoreContact} from '../src/station/city_shore_contact.js';
import {SHORE} from '../src/station/city_expand.js';
test('city contacts register the full real pier width as board, never sand',()=>{
 const origin={x:2000,z:2000};
 // The painted deck begins nine metres inland, not five. Include its
 // leading edge and the four-metre section missed by the old classifier.
 for(const x of [-SHORE.pierW,0,SHORE.pierW])for(const z of [SHORE.water-9,SHORE.water-8,SHORE.water-6,SHORE.water-5,SHORE.water+5,SHORE.pierEnd]){
  const q=cityShoreContact(origin.x+x,origin.z+z,SHORE,origin);
  assert.equal(q.surface,'board');assert.equal(q.wash,0);assert.equal(q.submerged,false);
 }
});
test('just outside the authored inland deck edge and either side remains beach',()=>{
 const origin={x:2000,z:2000},mark=(x,z)=>cityShoreContact(origin.x+x,origin.z+z,SHORE,origin);
 assert.equal(mark(0,SHORE.water-9-.01).surface,'sand');
 for(const x of [-SHORE.pierW-.01,SHORE.pierW+.01])assert.equal(mark(x,SHORE.water-6).surface,'sand');
 assert.equal(mark(0,SHORE.water-9).surface,'board');
 assert.notEqual(mark(0,SHORE.pierEnd+.01).surface,'board');
});
test('beach has a dry, damp, then submerged contact envelope without moving the real coast',()=>{
 const origin={x:2000,z:2000},x=origin.x+12;
 const marks=[SHORE.sand,SHORE.water-2,SHORE.water+4].map(z=>cityShoreContact(x,origin.z+z,SHORE,origin));
 assert.equal(marks[0].surface,'sand');assert.equal(marks[0].wetness,0);
 assert.ok(marks[1].wetness>0);
 assert.equal(marks[2].submerged,true);assert.equal(marks[2].wash,1);
});
