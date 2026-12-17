import test from 'node:test';
import assert from 'node:assert/strict';
import { daylightAdaptation, computeKeyLightState } from '../src/env/light.js';

const scene = (elevation, coverage = .1, mist = 0) => ({
  sun: { dir: { y: elevation } }, cloud: { coverage }, wx: { mist },
  key: { intensity: 1 }
});

test('daylight adaptation leaves low sun, fog and covered skies alone', () => {
  for (const env of [scene(-.4),scene(.15),scene(.9,1),scene(.9,.55,1)])
    assert.equal(daylightAdaptation(env),0);
  assert.equal(daylightAdaptation(scene(.9)),1);
  const partial = daylightAdaptation(scene(.9,.62));
  assert.ok(partial>0 && partial<1);
});

test('forest canopy attenuates direct daylight more than ambient fill', () => {
  const clear = computeKeyLightState(scene(.9),{map:1});
  const covered = computeKeyLightState(scene(.9,1),{map:1});
  assert.ok(clear.dlIntensity / covered.dlIntensity < clear.hemiIntensity / covered.hemiIntensity);
  for (const env of [scene(.9),scene(.1)])
    assert.equal(computeKeyLightState(env,{map:1,outd:false}).dlIntensity,.4);
});

test('moving cloud shadows peak in broken cloud and soften in mist', () => {
  function strength(coverage, mist=0, outd=true) {
    const env = scene(.7,coverage,mist);
    env.key.shadowStrength = 1;
    return computeKeyLightState(env,{outd}).cloudShadowStrength;
  }
  assert.equal(strength(.1),0);
  assert.equal(strength(.97),0);
  assert.equal(strength(.62,0,false),0);
  assert.ok(strength(.62) > strength(.62,.8));
  assert.ok(strength(.62) > strength(.85));
});
