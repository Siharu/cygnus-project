import test from 'node:test';
import assert from 'node:assert/strict';
import {createCityGroundStreamPolicy} from '../src/station/city_ground_stream.js';

test('restored far city location fills the actual viewport on its first update',()=>{
 const s=createCityGroundStreamPolicy(32);
 assert.deepEqual(s.request(104,-90,62),{x:104,z:-90,reach:62,budget:Infinity});
 assert.equal(s.request(104.2,-90,62).budget,1);
 assert.equal(s.request(-104,164,105).budget,Infinity);
 assert.equal(s.request(-104,164,105).budget,1);
});
test('reactivation prefills; normal movement and view switches remain budgeted',()=>{
 const s=createCityGroundStreamPolicy(32);
 s.request(0,0,62);
 assert.equal(s.request(1,1,105).budget,1);
 assert.equal(s.request(2,2,62).budget,1);
 s.invalidate();
 assert.equal(s.request(2,2,62).budget,Infinity);
});
