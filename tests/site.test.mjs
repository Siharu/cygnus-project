import test from 'node:test';
import assert from 'node:assert/strict';
import { MAP_ENV, MAP_IDS } from '../src/env/maps_env.js';
import { resolveProfile, sampleSite } from '../src/env/site.js';

const env = { wx: { rain: .8, wet: .6 }, wind: { dirx: .6, dirz: .8, speed: 2 } };
test('all maps inherit a profile and register automatically', () => {
  assert.deepEqual(MAP_IDS, Object.keys(MAP_ENV).map(Number));
  for (const map of Object.values(MAP_ENV)) {
    const p = resolveProfile(map);
    assert.equal(p.map, map);
    assert.ok(p.ground && p.acoustics);
  }
});
test('unregistered maps preserve explicit zeros and have safe defaults', () => {
  const p = resolveProfile({ id:999, biome:'temperate_forest',
    environment:{ humidity:0, canopy:0, drainage:0, windExposure:0 } });
  assert.equal(p.humidity+p.canopy+p.drainage,0);
  assert.equal(sampleSite(p,env,0,0,{}).windZ,0);
  assert.equal(resolveProfile({id:1000}).ground,'soil');
});
test('strongest local shelter wins, fades at edge and clears on reuse', () => {
  const p = resolveProfile({ id:999, environment:{ zones:[
    { kind:'shelter', center:[10,12], strength:.8, radius:5, feather:2 },
    { kind:'shelter', center:[10,12], strength:.2, radius:5 }
  ] } });
  const out = {};
  assert.equal(sampleSite(p,env,10,12,out),out);
  assert.equal(out.shelter,.8);
  assert.equal(sampleSite(p,env,14,12,out).shelter,.4);
  assert.equal(sampleSite(p,env,15,12,out).rain,.8);
  assert.equal(out.kind,null);
});
test('indoor and exterior emitters sample independently during a storm', () => {
  const p = resolveProfile(MAP_ENV[1]);
  const inside = sampleSite(p,env,1094,0,{},true);
  assert.equal(inside.rain+inside.windX+inside.windZ,0);
  assert.equal(sampleSite(p,env,1094,0,{}).shelter,.65);
  assert.equal(sampleSite(p,env,990,0,{}).rain,.8);
  assert.equal(env.wx.rain,.8);
});
test('invalid profile inputs fail at load', () => {
  for (const environment of [{canopy:2},{drainage:NaN},{zones:[{kind:'shelter',center:[0,0],radius:-1,strength:1}]}])
    assert.throws(()=>resolveProfile({environment}), RangeError);
});
