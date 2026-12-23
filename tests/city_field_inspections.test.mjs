import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh,migrate} from '../src/station/story/core.js';
import {citySearchPoint,claimCityCache,citySearchDestinations} from '../src/station/story/city_search.js';
import {cityFieldInspection,canClaimInspectedCache} from '../src/station/story/city_field_inspections.js';

const q=citySearchPoint('shop',-63.9,1004.75);
const at={map:2,room:-1,x:q.x,z:q.z,busy:false,fainted:false};
test('choosing to look is distinct from taking and yields a useful but limited observed note',()=>{
 const s=fresh(),before=JSON.stringify(s.flags),scan=cityFieldInspection(s,q);
 assert.equal(scan.left,2);assert.match(scan.text,/does not make this room safe/);
 assert.equal(scan.record.status,'observed');assert.equal(scan.record.location,'city');
 assert.equal(JSON.stringify(s.flags),before,'inspection does not roll or reserve stock');
 assert.equal(citySearchDestinations('found',s,[q]).length,0);
 s.notes.push(scan.record);
 assert.equal(citySearchDestinations('found',s,[q]).length,1);
 const loaded=migrate(JSON.parse(JSON.stringify(s)));
 assert.equal(cityFieldInspection(loaded,q).record,null);
 assert.equal(cityFieldInspection(loaded,q).left,2);
 assert.deepEqual(loaded.done,s.done,'optional field inspection cannot advance chapter');
});
test('confirmation cannot consume stale remote or inaccessible cache',()=>{
 const s=fresh();
 assert.equal(canClaimInspectedCache(s,q,at),true);
 for(const other of [{map:0},{room:9},{busy:true},{fainted:true},{x:q.x+4},{z:NaN}]){
   assert.equal(canClaimInspectedCache(s,q,{...at,...other}),false);
 }
 assert.equal(canClaimInspectedCache(s,{...q,id:'nonsense'},at),false);
 assert.equal(canClaimInspectedCache(s,{...q,searchId:'unknown'},at),false);
});
test('full bag leaves a discovered cache for a genuine later visit; taking exhausts it only once',()=>{
 const s=fresh(),scan=cityFieldInspection(s,q);s.notes.push(scan.record);
 const a=claimCityCache(s,'shop',()=>false,()=>.62);
 assert.equal(a.status,'full');assert.equal(cityFieldInspection(s,q).left,2);
 const saved=migrate(JSON.parse(JSON.stringify(s)));
 assert.equal(cityFieldInspection(saved,q).record,null);
 assert.equal(claimCityCache(saved,'shop',()=>true).items.length,2);
 assert.equal(canClaimInspectedCache(saved,q,at),false);
 assert.match(cityFieldInspection(saved,q).text,/Nothing else left/);
});
