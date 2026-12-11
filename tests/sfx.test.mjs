import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickSurface, STEP, SFX } from '../src/station/sfx.js';

test('pickSurface: room floors', () => {
  assert.equal(pickSurface({ room: 0, map: 0 }), 'concrete');
  assert.equal(pickSurface({ room: 9, building: 'cottage', map: 0 }), 'wood');
  assert.equal(pickSurface({ room: 9, building: 'wtower', map: 0 }), 'metal');
  assert.equal(pickSurface({ room: 9, building: 'unknown', map: 0 }), 'concrete');
});

test('pickSurface: maps', () => {
  assert.equal(pickSurface({ room: -1, map: 0, zone: [0, .6, 0] }), 'paving');
  assert.equal(pickSurface({ room: -1, map: 0, zone: [.6, 0, 0] }), 'grass');
  assert.equal(pickSurface({ room: -1, map: 0, zone: [0, 0, 0] }), 'earth');
  assert.equal(pickSurface({ room: -1, map: 2, cityZ: -260 }), 'earth');
  assert.equal(pickSurface({ room: -1, map: 2, cityZ: 0 }), 'asphalt');
  assert.equal(pickSurface({ room: -1, map: 6 }), 'gravel');
});

test('every surface pickSurface can return has a STEP entry', () => {
  for (const s of ['concrete', 'wood', 'board', 'metal', 'paving', 'grass', 'earth', 'asphalt', 'rock', 'wet', 'gravel']) assert.ok(STEP[s], s);
});

test('enemy sounds exist', () => {
  for (const k of ['click', 'swell', 'scream', 'impact']) assert.ok(SFX[k], k);
});
