import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh,migrate} from '../src/station/story/core.js';
import {citySearchPoint,cityCacheRemaining,claimCityCache} from '../src/station/story/city_search.js';
const clone=s=>migrate(JSON.parse(JSON.stringify(s)));
const kinds=out=>out.items.map(x=>x.id);

test('cache contents persist through full bags and save/reload without rerolls',()=>{
 const s=fresh();
 const failed=claimCityCache(s,'yard',()=>false,()=>.121);
 assert.equal(failed.status,'full'); assert.equal(failed.left,2); assert.equal(failed.changed,true);
 const a=claimCityCache(clone(s),'yard',()=>true,()=>{throw Error('rerolled');});
 const b=claimCityCache(clone(s),'yard',()=>true,()=>.9);
 assert.deepEqual(kinds(a),kinds(b));
 assert.equal(a.left,0);
});
test('partial insertion only removes accepted slots and never refreshes',()=>{
 const s=fresh();let attempts=0;
 const a=claimCityCache(s,'shop',()=>++attempts===1,()=>.65);
 assert.equal(a.items.length,1);assert.equal(a.left,1);
 const b=claimCityCache(clone(s),'shop',()=>true);
 assert.equal(b.items.length,1);assert.equal(b.left,0);
 const after=claimCityCache(s,'shop',()=>true);
 assert.equal(after.items.length,1);
 assert.equal(cityCacheRemaining(s,'shop'),0);
 assert.equal(claimCityCache(s,'shop',()=>{throw Error('respawned');}).status,'empty');
 assert.notEqual(s.flags['citySearch:seed'],undefined);
});
test('world point is a real searchable resource, not a chapter discovery',()=>{
 const q=citySearchPoint('housing',30,40);
 assert.equal(q.resource,'city_cache');assert.equal(q.t,'resource');
 assert.equal(q.searchId,'housing');assert.equal(citySearchPoint('wrong',30,40),null);
});

test('optional city finds are not indexed until both city and specific cache are discovered',async()=>{
 const {citySearchDestinations}=await import('../src/station/story/city_search.js');
 const s=fresh(), objects=[citySearchPoint('shop',-63.9,1004.75),citySearchPoint('yard',125,1047)];
 s.notes.push({id:'city-search-shop',location:'city'});
 assert.deepEqual(citySearchDestinations('unknown',s,objects),[]);
 assert.deepEqual(citySearchDestinations('found',s,objects).map(o=>o.id),['city-search-shop']);
 const out=citySearchDestinations('found',s,objects)[0];assert.equal(out.map,2);assert.equal(out.z,1004.75);
});
