import test from 'node:test';
import assert from 'node:assert/strict';
import { createLightSystem, daylightAdaptation, computeKeyLightState } from '../src/env/light.js';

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

test('cloud receivers get current camera transforms in both outdoor views', () => {
  const system = createLightSystem();
  const env = scene(.7,.62);
  system.state.cloudShadowStrength = .4;
  for (const perspective of [false,true]) {
    const cam = { isPerspectiveCamera: perspective, isOrthographicCamera: !perspective,
      updateMatrixWorld() { this.matrixWorld = {}; }, projectionMatrixInverse: {} };
    const pu = { ck: {}, uPer: {}, uHasDepth: { value: true },
      uIV: { value: { multiplyMatrices(world, inverse) {
        assert.ok(world);
        assert.equal(world, cam.matrixWorld);
        assert.equal(inverse, cam.projectionMatrixInverse);
        this.updated = true;
      } } },
      uCP: { value: { setFromMatrixPosition(world) { this.world = world; } } } };
    system.updatePostCloud({env, cam, pu, outd:true});
    assert.equal(pu.uIV.value.updated,true);
    assert.equal(pu.uCP.value.world,cam.matrixWorld);
    assert.equal(pu.ck.value,.4);
    system.updatePostCloud({env, cam, pu, outd:false});
    assert.equal(pu.ck.value,0);
  }
});
