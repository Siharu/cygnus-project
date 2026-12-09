import test from 'node:test';
import assert from 'node:assert/strict';
import { sampleDayNight, createDayNight } from '../src/station/day_night.js';
import { weatherLook } from '../src/station/story/chart_model.js';
import { DEFAULT_SETTINGS } from '../src/station/story/core.js';

test('sampleDayNight smoothly covers night, dawn, day, and dusk phases', () => {
  const midnight = sampleDayNight(0.5);
  assert.equal(midnight.phase, 'NIGHT');
  assert.equal(midnight.daylight, 0);
  assert.equal(midnight.lampBase, 1);

  const dawn = sampleDayNight(6.2);
  assert.equal(dawn.phase, 'DAWN');
  assert.ok(dawn.twilight > 0.8);
  assert.ok(dawn.daylight > 0.2 && dawn.daylight < 0.7);

  const noon = sampleDayNight(13.0);
  assert.equal(noon.phase, 'DAY');
  assert.equal(noon.daylight, 1);
  assert.equal(noon.twilight, 0);
  assert.equal(noon.lampBase, 0);

  const dusk = sampleDayNight(18.5);
  assert.equal(dusk.phase, 'DUSK');
  assert.ok(dusk.twilight > 0.8);

  const len = Math.hypot(...noon.sunLocal);
  assert.ok(Math.abs(len - 1) < 1e-4);
});

test('createDayNight supports cycle advancement, preset locking, and storm lamp rules', () => {
  const tod = createDayNight();
  assert.equal(tod.mode, 'cycle');
  const h0 = tod.hour;
  tod.update(60, { rain: 0, cloud: 0.1, black: 0 });
  assert.ok(tod.hour !== h0);

  tod.setMode('day');
  tod.update(10, { rain: 0, cloud: 0.1, black: 0 });
  assert.equal(tod.phase, 'DAY');
  assert.equal(tod.daylight, 1);
  assert.equal(tod.lampFactor, 0);

  tod.update(0, { rain: 0.9, cloud: 0.9, black: 0 });
  assert.ok(tod.lampFactor > 0.4, 'lamps turn on in heavy rain even by day');

  tod.setMode('night');
  tod.update(0, { rain: 0, cloud: 0.1, black: 0 });
  assert.equal(tod.phase, 'NIGHT');
  assert.equal(tod.lampFactor, 1);

  for (let m = 0; m <= 6; m++) {
    tod.setMode('day');
    const dayLook = tod.mapLook(m, { rain: 0 });
    tod.setMode('night');
    const nightLook = tod.mapLook(m, { rain: 0 });
    assert.ok(dayLook.amb[0] > nightLook.amb[0], `map ${m} day ambient brighter than night`);
  }
});

test('weatherLook preserves legacy behavior without tod and adapts with tod', () => {
  const legacy = weatherLook({ hemi: 0.4, sun: 0.1, rain: 0.5, label: 'RAIN' });
  assert.equal(legacy.daylight, 0);
  assert.ok(legacy.dark > 0.4);

  const todDay = createDayNight();
  todDay.setMode('day');
  const dayChart = weatherLook({ hemi: 0.4, sun: 0.1, rain: 0.5, label: 'RAIN' }, todDay);
  assert.equal(dayChart.daylight, 1);
  assert.equal(dayChart.phase, 'DAY');
  assert.ok(dayChart.dark < legacy.dark);
  assert.equal(DEFAULT_SETTINGS.tod, 'cycle');
});
