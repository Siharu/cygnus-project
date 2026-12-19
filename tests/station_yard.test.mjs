import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clearScenery, fenceSolids, fencePieces, RUNS } from '../src/station/fences.js';
import { hidesCottageSteps } from '../src/station/station_yard.js';

test('each fence panel stays solid across seams, with both paths and the checkpoint clear', () => {
  const solids = fenceSolids();
  assert.equal(solids.length, RUNS.length);
  const blocked = (x,z,r=0) => solids.some(s => Math.abs(s.x-x)<s.rx+r && Math.abs(s.z-z)<s.rz+r);
  for (const { a, b } of fencePieces()) {
    assert.ok(blocked(...a));
    assert.ok(blocked(...b));
    assert.ok(blocked((a[0]+b[0])/2,(a[1]+b[1])/2));
  }
  for (let z=10; z<15; z+=.2) assert.ok(!blocked(-6.5,z,.4));
  for (let z=22; z<36; z+=.2) {
    assert.ok(!blocked(-21,z,.4));
    assert.ok(!blocked(32,z,.4));
  }
});

test('removing a tree deletes its offset trunk and shadow, preserving adjacent props', () => {
  const trunk = { x: 29.15, z: 8.6, r: .9 };
  const shadow = { x: 29, z: 9, rx: 1.3 };
  const prop = { x: 29, z: 9, r: .2 };
  const circ = [prop, trunk], shadows = [shadow];
  clearScenery({userData:{x:29,z:9,collider:trunk,shadow}},circ,shadows);
  assert.deepEqual(circ,[prop]);
  assert.deepEqual(shadows,[]);
});

test('the porch sightline removes obstructions but preserves distant and low growth', () => {
  const tree = {x:29,z:12,ax:.5,w:14,h:13,c:.03,key:'fol_banyan_tree'};
  const blocked = u => hidesCottageSteps({...tree,...u}, {x:15,z:-3});
  assert.ok(blocked({}));
  assert.ok(!blocked({z:-7}));
  assert.ok(!blocked({x:11,z:-6}));
  assert.ok(!blocked({x:45,z:32}));
  assert.ok(!blocked({key:'fol_fern_clump'}));
});
