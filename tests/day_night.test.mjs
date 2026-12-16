import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sampleDayNight,
  createDayNight,
  computeMoonPhase,
  rotateDomeDir,
  MOON_CYCLE_DAYS,
  MOON_LIGHT_FLOOR,
} from '../src/station/day_night.js';
import { weatherLook } from '../src/station/story/chart_model.js';
import { DEFAULT_SETTINGS, fresh, migrate } from '../src/station/story/core.js';

test('sampleDayNight smoothly covers night, dawn, day, and dusk phases', () => {
  const midnight = sampleDayNight(0.5);
  assert.equal(midnight.phase, 'NIGHT');
  assert.equal(midnight.daylight, 0);
  assert.equal(midnight.lampBase, 1);

  const dawn = sampleDayNight(6.2);
  assert.equal(dawn.phase, 'DAWN');
  assert.ok(dawn.twilight > 0.7);
  assert.ok(dawn.daylight > 0.15 && dawn.daylight < 0.7);

  const noon = sampleDayNight(13.0);
  assert.equal(noon.phase, 'DAY');
  assert.equal(noon.daylight, 1);
  assert.equal(noon.twilight, 0);
  assert.equal(noon.lampBase, 0);

  const dusk = sampleDayNight(18.5);
  assert.equal(dusk.phase, 'DUSK');
  assert.ok(dusk.twilight > 0.7);

  const len = Math.hypot(...noon.sunLocal);
  assert.ok(Math.abs(len - 1) < 1e-4);
});

test('sun rises and sets fully through the horizon and stays in scenic camera frustums', () => {
  const preDawn = sampleDayNight(5.5);
  const sunrise = sampleDayNight(6.5);
  const morning = sampleDayNight(9.0);
  const noon = sampleDayNight(12.5);
  const golden = sampleDayNight(17.5);
  const sunset = sampleDayNight(18.8);
  const blueHour = sampleDayNight(19.8);
  const midnight = sampleDayNight(0.5);

  assert.ok(preDawn.sunDir[1] < 0, 'sun is below horizon at 5:30');
  assert.ok(sunrise.sunDir[1] > 0.04 && sunrise.sunDir[1] < 0.22, 'sun just above horizon at 6:30');
  assert.ok(morning.sunDir[1] > sunrise.sunDir[1], 'sun climbs into morning');
  assert.ok(noon.sunDir[1] > 0.6, 'sun peaks high at 12:30');
  assert.ok(golden.sunDir[1] > 0.12 && golden.sunDir[1] < 0.30, 'golden hour sun in frame at 17:30');
  assert.ok(sunset.sunDir[1] > 0.02 && sunset.sunDir[1] < 0.12, 'setting sun above horizon at 18:48');
  assert.ok(blueHour.sunDir[1] < -0.05, 'sun fully below horizon at 19:48');
  assert.ok(midnight.sunDir[1] < -0.35, 'sun deep below horizon at midnight');

  // Sunrise and sunset sit on opposite sides horizontally and well inside +-35 deg FOV
  assert.ok(sunrise.sunDir[0] * sunset.sunDir[0] < 0, 'sunrise and sunset are on opposite sides');
  // the sun now makes a real east-west arc (sunrise far to one side), but the setting sun must still land in the scenic frame
  assert.ok(Math.abs(Math.atan2(golden.sunDir[0], golden.sunDir[2])) < 0.62, 'golden-hour sun azimuth inside camera FOV');
  assert.ok(Math.abs(Math.atan2(sunset.sunDir[0], sunset.sunDir[2])) < 0.62, 'sunset azimuth inside camera FOV');
  assert.ok(Math.abs(Math.atan2(sunrise.sunDir[0], sunrise.sunDir[2])) > 1.2, 'sunrise is far round to the east');
  assert.ok(Math.abs(Math.atan2(sunset.sunDir[0], sunset.sunDir[2])) < 0.62, 'sunset azimuth inside camera FOV');

  // Seamless wrap at 0 / 24
  const h0 = sampleDayNight(0);
  const h24 = sampleDayNight(24);
  for (let i = 0; i < 3; i++) {
    assert.ok(Math.abs(h0.sunDir[i] - h24.sunDir[i]) < 1e-6);
  }
});

test('moon has 16-day phase cycle, phase-locked rise time, and playable light floor', () => {
  assert.equal(MOON_CYCLE_DAYS, 16, 'moon cycle is 16 in-game days');
  assert.ok(Math.abs(computeMoonPhase(0, 0) - 0.44) < 1e-6, 'day 0 starts at unchanged phase 0.44');
  const p0 = computeMoonPhase(0, 12);
  const pHalf = computeMoonPhase(MOON_CYCLE_DAYS / 2, 12);
  const pFull = computeMoonPhase(MOON_CYCLE_DAYS, 12);
  assert.ok(Math.abs(p0 - pFull) < 1e-6, 'phase repeats every 16 game days');
  assert.ok(Math.abs(((pHalf - p0 + 1) % 1) - 0.5) < 1e-6, '8 days is half a phase cycle');

  // Full moon (0.5): rises near sunset, sits clearly in frame at midnight, sets near sunrise
  const fullSunset = sampleDayNight(18.8, { moonPhase: 0.5 });
  const fullMidnight = sampleDayNight(0.5, { moonPhase: 0.5 });
  const fullNoon = sampleDayNight(12.5, { moonPhase: 0.5 });
  assert.ok(fullSunset.moonDir[1] > 0 && fullSunset.moonDir[1] < 0.12, 'full moon rises near sunset');
  assert.ok(fullMidnight.moonDir[1] > 0.18 && fullMidnight.moonDir[1] < 0.28, 'full moon in frame at midnight');
  assert.ok(fullNoon.moonDir[1] < -0.1, 'full moon below horizon at noon');
  assert.ok(Math.abs(Math.hypot(...fullMidnight.moonDir) - 1) < 1e-5);

  // New moon (0.0): below horizon at midnight, moonlight stays above playable floor
  const newMidnight = sampleDayNight(0.5, { moonPhase: 0.0 });
  assert.ok(newMidnight.moonDir[1] < -0.1, 'new moon below horizon at midnight');
  assert.ok(newMidnight.moonLight >= MOON_LIGHT_FLOOR, 'playable floor on new moon');
  assert.ok(fullMidnight.moonLight > newMidnight.moonLight + 0.5, 'full moon significantly brighter than new moon');
});

test('shadows cast away from active body, lengthen when low, and fade to 0 across handover', () => {
  const sunrise = sampleDayNight(6.5, { moonPhase: 0.5 });
  const noon = sampleDayNight(12.5, { moonPhase: 0.5 });
  assert.equal(sunrise.activeBody, 'sun');
  assert.equal(noon.activeBody, 'sun');
  assert.ok(sunrise.shadowLenMul > noon.shadowLenMul * 1.8, 'sunrise shadows much longer than noon');

  // Shadow direction points opposite to active light horizontal vector
  const sx = Math.cos(sunrise.shadowAng), sz = Math.sin(sunrise.shadowAng);
  const dot = sx * sunrise.sunDir[0] + sz * sunrise.sunDir[2];
  assert.ok(dot < -0.95, 'shadow points directly away from sun');

  // Across sunset handover, shadowStrength reaches 0 before activeBody switches to moon
  let minStrengthNearFlip = 1;
  let prevBody = null;
  for (let h = 18.7; h <= 19.6; h += 0.02) {
    const s = sampleDayNight(h, { moonPhase: 0.5 });
    if (prevBody && s.activeBody !== prevBody) {
      minStrengthNearFlip = Math.min(minStrengthNearFlip, s.shadowStrength);
    }
    prevBody = s.activeBody;
  }
  assert.ok(minStrengthNearFlip < 0.01, 'shadows fade to zero during sun/moon handover');
});

test('createDayNight supports cycle advancement, day rollover, ?moon=, dome rotation, and save/load', () => {
  const tod = createDayNight({ search: '' });
  assert.equal(tod.mode, 'cycle');
  assert.equal(tod.day, 0);
  const h0 = tod.hour;
  tod.update(60, { rain: 0, cloud: 0.1, black: 0 });
  assert.ok(tod.hour !== h0);

  // Full day rollover increments day counter
  const dayStart = tod.day;
  for (let i = 0; i < 40; i++) tod.update(60, { rain: 0, cloud: 0.1, black: 0 });
  assert.ok(tod.day > dayStart, 'day counter increments across midnight');

  // ?moon=0 and ?moon=0.5 URL parameter
  const todNew = createDayNight({ search: '?hour=0.5&moon=0' });
  const todFull = createDayNight({ search: '?hour=0.5&moon=0.5' });
  assert.equal(todNew.moonPhase, 0);
  assert.equal(todFull.moonPhase, 0.5);
  assert.ok(todFull.moonLight > todNew.moonLight + 0.5);

  // Dome rotation converts canonical +Z to -Z at yaw=PI
  const rot = rotateDomeDir([0.5, 0.2, 0.84], Math.PI, [0, 0, 0]);
  assert.ok(Math.abs(rot[0] + 0.5) < 1e-6);
  assert.ok(Math.abs(rot[1] - 0.2) < 1e-6);
  assert.ok(Math.abs(rot[2] + 0.84) < 1e-6);

  // Save/load round trip and old save migration without time field
  tod.setDay(5);
  tod.setHour(18.5);
  const snap = tod.save();
  assert.equal(snap.day, 5);
  const tod2 = createDayNight({ search: '' });
  tod2.load(snap);
  assert.equal(tod2.day, 5);
  assert.ok(Math.abs(tod2.hour - 18.5) < 1e-3);

  const oldSave = fresh();
  delete oldSave.time;
  const migrated = migrate(oldSave);
  assert.ok(migrated && migrated.time.day === 0 && Number.isFinite(migrated.time.hour));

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

  const todDay = createDayNight({ search: '' });
  todDay.setMode('day');
  const dayChart = weatherLook({ hemi: 0.4, sun: 0.1, rain: 0.5, label: 'RAIN' }, todDay);
  assert.equal(dayChart.daylight, 1);
  assert.equal(dayChart.phase, 'DAY');
  assert.ok(dayChart.dark < legacy.dark);
  assert.equal(DEFAULT_SETTINGS.tod, 'cycle');
});
