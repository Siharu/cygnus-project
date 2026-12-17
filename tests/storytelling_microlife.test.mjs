import test from 'node:test';
import assert from 'node:assert/strict';
import { SILVAN_MICRO_LANDMARKS, resolveSafeLandmarkPos } from '../src/station/silvan_landmarks.js';
import {
  RISSET_BELL_RATIOS,
  strouhalFrequency,
  computeGuyWireTarget,
  shouldTriggerCrow,
  shouldTriggerTrainBell,
} from '../src/env/microlife_audio.js';

test('Silvan defines 4 unique off-trail micro-landmarks with grounded examine lines', () => {
  assert.equal(SILVAN_MICRO_LANDMARKS.length, 4);
  const ids = new Set(SILVAN_MICRO_LANDMARKS.map(l => l.id));
  assert.equal(ids.size, 4);
  for (const lm of SILVAN_MICRO_LANDMARKS) {
    assert.ok(lm.n.length > 3);
    assert.ok(lm.note.length > 20);
    assert.ok(lm.acoustic && lm.acoustic.radius >= 5);
  }
});

test('resolveSafeLandmarkPos clamps within walk bounds and clears river channel', () => {
  const riverD = (x, z) => Math.abs(z) - 4.0; // river band along z in [-4, 4]
  const [lx, lz] = resolveSafeLandmarkPos(200, 1.0, { px: 110, pz: 36, riverD, side: 1 });
  assert.equal(lx, 110);
  assert.ok(Math.abs(lz) <= 36);
  assert.ok(riverD(lx, lz) >= 2.8, `expected riverD >= 2.8, got ${riverD(lx, lz)}`);
});

test('Strouhal Aeolian guy-wire frequency scales with wind speed and silences indoors', () => {
  assert.equal(RISSET_BELL_RATIOS.length, 6);
  const fLow = strouhalFrequency(3.0);
  const fHigh = strouhalFrequency(10.0);
  assert.ok(fHigh > fLow, `expected ${fHigh} > ${fLow}`);
  assert.ok(fLow >= 85 && fHigh <= 440);

  const indoors = computeGuyWireTarget({ map: 3, indoors: true, windSpeed: 2.0, gust: 1.0 });
  assert.equal(indoors.gain, 0);

  const calm = computeGuyWireTarget({ map: 6, indoors: false, windSpeed: 0.1, gust: 0 });
  assert.equal(calm.gain, 0);

  const windy = computeGuyWireTarget({ map: 6, indoors: false, windSpeed: 1.8, gust: 0.8 });
  assert.ok(windy.gain > 0);
  assert.ok(windy.freq >= 100);

  const silvan = computeGuyWireTarget({ map: 1, indoors: false, windSpeed: 2.0, gust: 1.0 });
  assert.equal(silvan.gain, 0, 'Silvan should not play guy-wire hum');
});

test('Crow call and distant train bell map/weather gates respect spec', () => {
  assert.equal(shouldTriggerCrow({ map: 1, indoors: false, storm: 0.1, daylight: 0.6 }), true);
  assert.equal(shouldTriggerCrow({ map: 1, indoors: false, storm: 0.8, daylight: 0.6 }), false);
  assert.equal(shouldTriggerCrow({ map: 1, indoors: true, storm: 0, daylight: 0.6 }), false);
  assert.equal(shouldTriggerCrow({ map: 2, indoors: false, storm: 0, daylight: 0.6 }), false);

  assert.equal(shouldTriggerTrainBell({ map: 6, indoors: false, windSpeed: 0.6 }), true);
  assert.equal(shouldTriggerTrainBell({ map: 5, indoors: false, windSpeed: 0.5 }), true);
  assert.equal(shouldTriggerTrainBell({ map: 6, indoors: false, windSpeed: 0.2 }), false);
  assert.equal(shouldTriggerTrainBell({ map: 1, indoors: false, windSpeed: 1.2 }), false);
});
