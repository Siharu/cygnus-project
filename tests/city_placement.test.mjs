import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../src/station/city_layout.js';
import { expand } from '../src/station/city_expand.js';
import { approach } from '../src/station/city_approach.js';
import { cityBuildingFootprint, ARCH_TYPES, resolveModularType } from '../src/station/city_modular.js';
import { MAP_ENEMIES } from '../src/station/enemy_spawns.js';
const lot=([k,x,z,f])=>{const {a,b,h}=cityBuildingFootprint(k,!!f);if(typeof x==='string') x=+x.slice(1)+(x[0]==='e'?-a/2:a/2);if(typeof z==='string') z=+z.slice(1)+(z[0]==='s'?-b/2:b/2);return {k,x,z,a,b,h};};
const overlap=(a,b)=>Math.abs(a.x-b.x)<(a.a+b.a)/2-.01 && Math.abs(a.z-b.z)<(a.b+b.b)/2-.01;
for(const seed of [0x5EA17,5,6,7,123]) test(`city lots never interpenetrate, seed ${seed}`,()=>{
  const E=expand(seed), lots=[...L.BUILDINGS,...E.buildings,...approach().buildings].map(lot);
  assert.ok(E.buildings.length>=200&&E.buildings.length<=260);assert.ok(E.props.length<180&&E.green.length<400);
  for(let i=0;i<lots.length;i++)for(let j=i+1;j<lots.length;j++)assert.ok(!overlap(lots[i],lots[j]),`${JSON.stringify(lots[i])} crosses ${JSON.stringify(lots[j])}`);
  for(const [name,x,z] of [...L.SUPPLIES,...L.NOTES])assert.ok(!lots.some(b=>Math.abs(x-b.x)<b.a/2 && Math.abs(z-b.z)<b.b/2),`${name} lies inside a building`);
  const outer=E.buildings.map(lot);
  for(const e of MAP_ENEMIES[2].entries)for(const [x,z] of [[e.x,e.z],...(e.patrol||[])])assert.ok(!outer.some(b=>Math.abs(x-b.x)<b.a/2 && Math.abs(z-b.z)<b.b/2),`${e.id} blocked by a generated lot`);
  for(const [x,z,r] of [[-63.9,4.75,2],[-77.19,30.72,2],[14.67,81.54,2],[125,47,2],[-32,-114.6,1.3],[-17.1,-114.6,1.3],[16.6,-114.6,1.3],[-116,28.5,2],[-108,28.5,2]])
    assert.ok(!lots.some(b=>Math.hypot(Math.max(0,Math.abs(x-b.x)-b.a/2),Math.max(0,Math.abs(z-b.z)-b.b/2))<r),`blocked reserve ${x},${z}`);
  assert.deepEqual(expand(seed),E);
});
test('factory footprint matches modular types, including mirrored lots',()=>{for(const [k] of L.BUILDINGS){const mod=ARCH_TYPES[resolveModularType(k)];if(!mod)continue;assert.deepEqual(cityBuildingFootprint(k),{a:mod.w,b:mod.d,h:mod.h});assert.deepEqual(cityBuildingFootprint(k,true),{a:mod.d,b:mod.w,h:mod.h});}});
