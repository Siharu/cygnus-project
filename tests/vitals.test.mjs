import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  drainVitals,
  exhaustion,
  stepExposure,
  coldPenalty,
  exposureHudState,
  defaultVitals,
  ensureExposureVitals,
  FOOD_SECONDS,
  WARMTH_WARN_BELOW,
  WARMTH_WARN_RESET,
  WARMTH_SHIVER_BELOW,
  WARMTH_COLD_BELOW,
  COLD_ONSET_SECONDS,
  COLD_CURE_REST_SECONDS,
  COLD_SPRINT_PENALTY,
  COLD_WARNING_TEXT,
} from '../src/station/vitals.js';
import { ENV, updateEnv } from '../src/env/env.js';
import { computeExposure, updateExposure, shiverOffset, tickExposureVitals } from '../src/env/exposure.js';
import { createDayNight } from '../src/station/day_night.js';
import * as core from '../src/station/story/core.js';

const WX_STORM = { name: 'storm', cloud: 1.0, rain: 1.0, wet: 1.0, fogW: 0.7, mist: 1.8, sun: 0.05, wind: 3.25, windNow: 3.6, wdx: -0.9, wdz: -0.436, flash: 0.2, black: 0 };
const WX_CLEAR = { name: 'clear', cloud: 0.1, rain: 0.0, wet: 0.0, fogW: 0.0, mist: 1.0, sun: 1.0, wind: 1.0, windNow: 1.0, wdx: 0.8, wdz: -0.6, flash: 0, black: 0 };

test('drain: food empties in FOOD_SECONDS at drain 1, never below 0', () => {
  const v = { food: 1, water: 1 };
  drainVitals(v, FOOD_SECONDS / 2);
  assert.ok(Math.abs(v.food - 0.5) < 1e-9);
  drainVitals(v, FOOD_SECONDS * 3);
  assert.equal(v.food, 0); assert.equal(v.water, 0);
});

test('drain: warns once per dip below 0.2, again after recovering', () => {
  const v = { food: 0.21, water: 0.9 };
  assert.deepEqual(drainVitals(v, 10), ['food']);
  assert.deepEqual(drainVitals(v, 10), []);
  v.food = 0.8; drainVitals(v, 0.01);
  v.food = 0.15; assert.deepEqual(drainVitals(v, 0.01), ['food']);
});

test('exhaustion: 0 above 12%, half per empty stat, 1 when both empty', () => {
  assert.equal(exhaustion({ food: 0.5, water: 0.5 }), 0);
  assert.equal(exhaustion({ food: 0.12, water: 0.5 }), 0);
  assert.equal(exhaustion({ food: 0, water: 0.5 }), 0.5);
  assert.equal(exhaustion({ food: 0, water: 0 }), 1);
  const mid = exhaustion({ food: 0.07, water: 0.5 });
  assert.ok(mid > 0.2 && mid < 0.3);
});

test('exposure sampler: open vs roofZones/windShelter vs indoors across maps 0..6', () => {
  const tod = createDayNight({ search: '' });
  tod.setHour(18.35);
  tod.update(0, WX_STORM);

  // Map 0 open spawn (-6.5, 13.5) and origin (0, 0) are fully exposed
  updateEnv(0.016, 10, { tod, wx: WX_STORM, map: 0, player: { x: -6.5, z: 13.5 }, room: -1 });
  assert.equal(ENV.exposure.outdoors, 1);
  assert.equal(ENV.exposure.roofed, 0);
  assert.equal(ENV.exposure.wetFall, 1);
  assert.ok(ENV.exposure.windChill > 0.8, `open storm windChill=${ENV.exposure.windChill}`);
  assert.equal(ENV.exposure.sky, 1);
  const openChill = ENV.exposure.windChill;

  // Map 0 cottage porch overhang + lee (15, 2) blocks rain and cuts wind chill
  updateExposure(ENV, { map: 0, player: { x: 15, z: 2 }, room: -1 });
  assert.equal(ENV.exposure.outdoors, 1);
  assert.ok(ENV.exposure.roofed >= 0.85);
  assert.ok(ENV.exposure.wetFall <= 0.16);
  assert.ok(ENV.exposure.windChill < openChill * 0.65, `porch windChill=${ENV.exposure.windChill} vs open=${openChill}`);

  // Map 0 indoors (relay0 & depot) gives complete shelter
  updateExposure(ENV, { map: 0, player: { x: 0, z: 0 }, room: 0, building: null });
  assert.deepEqual(ENV.exposure, { outdoors: 0, roofed: 1, lee: 0, wetFall: 0, windChill: 0, sky: 0 });
  updateExposure(ENV, { map: 0, player: { x: 0, z: 0 }, room: 9, building: 'depot' });
  assert.deepEqual(ENV.exposure, { outdoors: 0, roofed: 1, lee: 0, wetFall: 0, windChill: 0, sky: 0 });

  // Collapsed ruin is indoors with slight roof openness
  updateExposure(ENV, { map: 0, player: { x: 0, z: 0 }, room: 9, building: 'ruin' });
  assert.equal(ENV.exposure.outdoors, 0);
  assert.ok(ENV.exposure.roofed >= 0.8 && ENV.exposure.roofed < 1);

  // Map 1 Silvan hollow banyan canopy vs open clearing
  const banyan = computeExposure(ENV, { map: 1, player: { x: 1094, z: 0 }, room: -1 }, {});
  const clearing = computeExposure(ENV, { map: 1, player: { x: 990, z: 0 }, room: -1 }, {});
  assert.ok(banyan.roofed > clearing.roofed && banyan.wetFall < clearing.wetFall);

  // Map 2 City SW shop awning vs open seafront
  const awning = computeExposure(ENV, { map: 2, player: { x: -8.5, z: 1025 }, room: -1 }, {});
  const seafront = computeExposure(ENV, { map: 2, player: { x: 0, z: 1140 }, room: -1 }, {});
  assert.ok(awning.roofed >= 0.8 && seafront.roofed === 0);

  // Map 3 Overlook pine entry vs exposed cliff rim
  const pines = computeExposure(ENV, { map: 3, player: { x: 2000, z: 2013 }, room: -1 }, {});
  const rim = computeExposure(ENV, { map: 3, player: { x: 2000, z: 2002 }, room: -1 }, {});
  assert.ok(pines.roofed > 0 && rim.roofed === 0 && pines.windChill < rim.windChill);

  // Map 5 Wet road roadside canopy
  const road = computeExposure(ENV, { map: 5, player: { x: 4005, z: 3960 }, room: -1 }, {});
  assert.ok(road.roofed >= 0.35 && road.wetFall < 0.7);
});

test('exposure vitals: storm outside triggers soft warning within a few minutes and never kills', () => {
  const tod = createDayNight({ search: '' });
  tod.setHour(18.35);
  tod.update(0, WX_STORM);
  updateEnv(0.016, 0, { tod, wx: WX_STORM, map: 0, player: { x: -6.5, z: 13.5 }, room: -1 });

  const vit = defaultVitals();
  let warnedAt = -1;
  let warnCount = 0;
  let breathCount = 0;
  let caughtAt = -1;
  const rng = () => 0.5;

  for (let sec = 1; sec <= 240; sec++) {
    const ev = stepExposure(vit, ENV.exposure, 1, { resting: false, sunUp: ENV.sun.up, rng });
    if (ev.warnCold) { warnCount++; if (warnedAt < 0) warnedAt = sec; }
    if (ev.breathCue) breathCount++;
    if (ev.caughtCold && caughtAt < 0) caughtAt = sec;
  }

  assert.equal(COLD_WARNING_TEXT, "It's getting cold. Find shelter or you'll catch a cold.");
  assert.equal(warnCount, 1, 'warning fires strictly once per dip');
  assert.ok(warnedAt >= 30 && warnedAt <= 180, `warning fired at ${warnedAt}s (expected within a few minutes)`);
  assert.ok(vit.wetness > 0.9, 'player gets soaked in storm');
  assert.ok(vit.warmth >= 0 && vit.warmth <= 1, 'warmth stays clamped [0,1]');
  assert.ok(breathCount > 5, 'cold-breath cues trigger while chilled');
  assert.ok(caughtAt > warnedAt && vit.cold === true, `cold caught at ${caughtAt}s after warning at ${warnedAt}s`);
});

test('exposure vitals: clear sunny noon does not drain warmth', () => {
  const tod = createDayNight({ search: '' });
  tod.setHour(12);
  tod.update(0, WX_CLEAR);
  updateEnv(0.016, 0, { tod, wx: WX_CLEAR, map: 0, player: { x: -6.5, z: 13.5 }, room: -1 });

  const vit = defaultVitals();
  for (let i = 0; i < 180; i++) {
    const ev = stepExposure(vit, ENV.exposure, 1, { sunUp: ENV.sun.up });
    assert.equal(ev.warnCold, false);
    assert.equal(ev.caughtCold, false);
  }
  assert.equal(vit.warmth, 1);
  assert.equal(vit.wetness, 0);
  assert.equal(vit.cold, false);
});

test('exposure vitals: one warning per dip with hysteresis reset above WARMTH_WARN_RESET', () => {
  const stormExp = { outdoors: 1, roofed: 0, wetFall: 1, windChill: 0.95, sky: 1 };
  const indoorExp = { outdoors: 0, roofed: 1, wetFall: 0, windChill: 0, sky: 0 };
  const vit = { food: 0.8, water: 0.8, warmth: WARMTH_WARN_BELOW + 0.02, wetness: 0.8, cold: false, warn: {} };

  const e1 = stepExposure(vit, stormExp, 5);
  assert.equal(e1.warnCold, true);
  // Staying cold does not re-warn
  const e2 = stepExposure(vit, stormExp, 5);
  assert.equal(e2.warnCold, false);
  // Slight warmth between WARN_BELOW and WARN_RESET does not re-arm
  vit.warmth = (WARMTH_WARN_BELOW + WARMTH_WARN_RESET) * 0.5;
  stepExposure(vit, indoorExp, 0.1);
  vit.warmth = WARMTH_WARN_BELOW - 0.05;
  assert.equal(stepExposure(vit, stormExp, 0.5).warnCold, false);
  // Warming above WARMTH_WARN_RESET re-arms warning for next dip
  vit.warmth = WARMTH_WARN_RESET + 0.05;
  stepExposure(vit, indoorExp, 0.5);
  vit.warmth = WARMTH_WARN_BELOW - 0.02;
  assert.equal(stepExposure(vit, stormExp, 0.5).warnCold, true);
});

test('exposure vitals: overhead roofZones shelter dries and warms slowly', () => {
  const porchExp = { outdoors: 1, roofed: 0.85, wetFall: 0.15, windChill: 0.35, sky: 0.15 };
  const vit = { food: 0.8, water: 0.8, warmth: 0.35, wetness: 0.9, cold: false, warn: {} };
  const w0 = vit.warmth, wet0 = vit.wetness;
  for (let i = 0; i < 40; i++) stepExposure(vit, porchExp, 1);
  assert.ok(vit.wetness < wet0, `porch dries wetness (${wet0} -> ${vit.wetness})`);
  assert.ok(vit.warmth > w0, `porch recovers warmth (${w0} -> ${vit.warmth})`);
  assert.equal(vit.cold, false);
});

test('exposure vitals: cold causes mild sprint penalty and sneezes, cured by resting indoors', () => {
  const coldExp = { outdoors: 1, roofed: 0, wetFall: 0.9, windChill: 0.95, sky: 1 };
  const indoorExp = { outdoors: 0, roofed: 1, wetFall: 0, windChill: 0, sky: 0 };
  const vit = { food: 0.8, water: 0.8, warmth: WARMTH_COLD_BELOW - 0.05, wetness: 0.9, cold: false, warn: { cold: 1 } };
  const rng = () => 0.5;

  // Catch cold after COLD_ONSET_SECONDS below WARMTH_COLD_BELOW
  let caught = false;
  for (let i = 0; i < COLD_ONSET_SECONDS + 2; i++) {
    const ev = stepExposure(vit, coldExp, 1, { rng });
    if (ev.caughtCold) caught = true;
  }
  assert.equal(caught, true);
  assert.equal(vit.cold, true);

  // Mild penalty while cold (not punishing)
  const pen = coldPenalty(vit);
  assert.ok(Math.abs(pen.sprintMul - (1 - COLD_SPRINT_PENALTY)) < 1e-6);
  assert.ok(pen.sprintMul > 0.75 && pen.sprintMul < 1);
  assert.ok(pen.staminaRecMul > 0.55 && pen.staminaRecMul < 1);

  // Occasional sneeze cue triggers while cold
  let sneezed = false;
  for (let i = 0; i < 40; i++) {
    if (stepExposure(vit, coldExp, 1, { rng }).sneezeCue) { sneezed = true; break; }
  }
  assert.equal(sneezed, true);

  // Resting indoors warms, dries, and cures cold cleanly
  let cured = false;
  for (let i = 0; i < COLD_CURE_REST_SECONDS + 35; i++) {
    const ev = stepExposure(vit, indoorExp, 1, { resting: true, rng });
    if (ev.curedCold) { cured = true; break; }
  }
  assert.equal(cured, true);
  assert.equal(vit.cold, false);
  assert.ok(vit.warmth > 0.7);
  assert.ok(vit.wetness < 0.35);
  assert.deepEqual(coldPenalty(vit), { sprintMul: 1, staminaRecMul: 1 });
});

test('exposureHudState & shiverOffset respect thresholds and calm mode', () => {
  assert.deepEqual(exposureHudState({ warmth: 1, wetness: 0, cold: false }), { wet: 0, chilled: 0, cold: false, any: false });
  assert.deepEqual(exposureHudState({ warmth: 0.5, wetness: 0.3, cold: false }), { wet: 1, chilled: 1, cold: false, any: true });
  assert.deepEqual(exposureHudState({ warmth: 0.2, wetness: 0.8, cold: true }), { wet: 2, chilled: 2, cold: true, any: true });

  assert.deepEqual(shiverOffset(0.2, 0.8, true), { dx: 0, dy: 0 });
  assert.deepEqual(shiverOffset(0.2, 0, false), { dx: 0, dy: 0 });
  const sh = shiverOffset(0.2, 1, false);
  assert.ok(Math.abs(sh.dx) <= 0.025 && Math.abs(sh.dy) <= 0.02);
  assert.ok(Math.abs(sh.dx) > 0 || sh.dy > 0);
});

test('save/load migration: SAVE_VERSION 4 migrates v3 saves with warmth=1, wetness=0, cold=false', () => {
  assert.equal(core.SAVE_VERSION, 4);

  // Simulate a v3 save with only food & water in vit
  const v3 = core.fresh();
  v3.saveVersion = 3;
  v3.vit = { food: 0.62, water: 0.44 };
  const migrated = core.migrate(JSON.parse(JSON.stringify(v3)));
  assert.ok(migrated);
  assert.equal(migrated.saveVersion, 4);
  assert.equal(migrated.vit.food, 0.62);
  assert.equal(migrated.vit.water, 0.44);
  assert.equal(migrated.vit.warmth, 1);
  assert.equal(migrated.vit.wetness, 0);
  assert.equal(migrated.vit.cold, false);

  // Round-trip v4 save with active exposure vitals through createSaves (transient timers stripped)
  const mem = new Map();
  const store = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: k => mem.delete(k) };
  const saves = core.createSaves(store);
  const st = core.createStory();
  st.S.vit.warmth = 0.31;
  st.S.vit.wetness = 0.74;
  st.S.vit.cold = true;
  st.S.vit.warn = { cold: 1 };
  st.S.vit.coldRest = 0.45;
  st.S.vit._breathT = 2.1;
  st.S.vit._sneezeT = 9.4;
  assert.ok(saves.write('slot1', st.S));
  for (const text of [mem.get('drifter.slot1'), core.exportSaveData(st.S)]) {
    const { vit } = JSON.parse(text);
    assert.equal('_breathT' in vit, false);
    assert.equal('_sneezeT' in vit, false);
    assert.equal(vit.warn.cold, 1);
    assert.equal(vit.coldRest, 0.45);
  }
  assert.equal(st.S.vit._breathT, 2.1);
  assert.equal(st.S.vit._sneezeT, 9.4);
  const back = saves.read('slot1');
  assert.ok(back);
  assert.equal(back.saveVersion, 4);
  assert.equal(back.vit.warmth, 0.31);
  assert.equal(back.vit.wetness, 0.74);
  assert.equal(back.vit.cold, true);
  assert.equal('_breathT' in back.vit, false);
  assert.equal('_sneezeT' in back.vit, false);

  // Bad exposure values are repaired safely
  const bad = JSON.parse(JSON.stringify(back));
  bad.vit.warmth = 'bad';
  bad.vit.wetness = -4;
  bad.vit.cold = 0;
  const fixed = core.migrate(bad);
  assert.equal(fixed.vit.warmth, 1);
  assert.equal(fixed.vit.wetness, 0);
  assert.equal(fixed.vit.cold, false);

  // ensureExposureVitals handles null/partial objects
  const clean = ensureExposureVitals({ food: 0.5, water: 0.5 });
  assert.equal(clean.warmth, 1);
  assert.equal(clean.wetness, 0);
  assert.equal(clean.cold, false);
});

test('a strong station lee shelters without inventing a roof, even just before cold onset', () => {
  const tod = createDayNight({ search: '' });
  tod.setHour(0);
  tod.update(0, WX_STORM);
  updateEnv(0.016, 1, { tod, wx: WX_STORM, map: 0, player: { x: 10.8, z: 2 }, room: -1 });
  assert.equal(ENV.exposure.roofed, 0);
  assert.equal(ENV.exposure.sky, 1);
  assert.ok(ENV.exposure.lee >= 0.5);
  const vit = { ...defaultVitals(), warmth: 0.1, wetness: 0.95, coldExposure: COLD_ONSET_SECONDS - 0.1 };
  for (let i = 0; i < 40; i++) {
    const event = stepExposure(vit, ENV.exposure, 1);
    assert.equal(event.warnCold, false);
    assert.equal(event.caughtCold, false);
  }
  assert.ok(vit.warmth > 0.1);
  assert.ok(vit.wetness < 0.95);
  assert.equal(vit.coldExposure, 0);
  updateEnv(0.016, 2, { tod, wx: WX_STORM, map: 0, player: { x: 0, z: 0 }, room: -1 });
  assert.equal(ENV.exposure.lee, 0);
});

test('partial lee on meadow and embankment cuts wind without blocking rain', () => {
  const env = { wx: { rain: 0.5, storm: 0.5 }, wind: { speed: 2 }, sun: { elev: 0.5 } };
  for (const [map, x, z] of [[4, 3000, 2900], [6, 5010, 4990]]) {
    const lee = computeExposure(env, { map, player: { x, z } }, {});
    const open = computeExposure(env, { map, player: { x, z: z + 20 } }, {});
    assert.ok(lee.lee > 0 && open.lee === 0);
    assert.equal(lee.wetFall, open.wetFall);
    assert.ok(lee.windChill < open.windChill);
    const a = defaultVitals(), b = defaultVitals();
    stepExposure(a, lee, 10);
    stepExposure(b, open, 10);
    assert.ok(a.wetness > 0 && a.wetness < b.wetness);
  }
});

test('paused menus cannot consume the cold warning, and a reload cannot replay it', () => {
  const vit = { ...defaultVitals(), warmth: WARMTH_WARN_BELOW + 0.001, wetness: 1 };
  const env = { exposure: { outdoors: 1, roofed: 0, wetFall: 1, windChill: 1 } };
  const toasts = [];
  const ctx = { P: {}, active: false, toast: text => toasts.push(text) };
  tickExposureVitals(vit, env, 10, ctx);
  assert.equal(vit.warmth, WARMTH_WARN_BELOW + 0.001);
  assert.deepEqual(toasts, []);
  ctx.active = true;
  tickExposureVitals(vit, env, 1, ctx);
  assert.deepEqual(toasts, [COLD_WARNING_TEXT]);
  const { state } = core.parseSaveImport(core.exportSaveData({ ...core.fresh(), vit }));
  tickExposureVitals(state.vit, env, 1, ctx);
  assert.deepEqual(toasts, [COLD_WARNING_TEXT]);
});

test('a cold warning waits behind the ongoing observation without pausing exposure',()=>{
  const vit={...defaultVitals(),warmth:WARMTH_WARN_BELOW+.001,wetness:1};
  const env={exposure:{outdoors:1,roofed:0,wetFall:1,windChill:1}};
  const barks=[],msgEl={style:{opacity:'1'}};
  const ctx={P:{},active:true,msgEl,toast:t=>barks.push(t)};
  tickExposureVitals(vit,env,1,ctx);
  assert.ok(vit.warmth<WARMTH_WARN_BELOW);assert.deepEqual(barks,[]);
  msgEl.style.opacity='0';tickExposureVitals(vit,env,.1,ctx);
  assert.deepEqual(barks,[COLD_WARNING_TEXT]);
  tickExposureVitals(vit,env,.1,ctx);assert.equal(barks.length,1);
  const next={...defaultVitals(),warmth:WARMTH_WARN_BELOW+.001,wetness:1};
  msgEl.style.opacity='1';tickExposureVitals(next,env,1,ctx);
  msgEl.style.opacity='0';tickExposureVitals(next,{exposure:{outdoors:0,roofed:1,windChill:0}},1,ctx);
  assert.equal(barks.length,1,'do not advise finding shelter after already entering it');
});
