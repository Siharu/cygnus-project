import test from 'node:test';
import { createRequire } from 'node:module';
import { createWeather } from '../src/station/weather.js';
import assert from 'node:assert/strict';
import {
  ENV,
  updateEnv,
  registerSkyEvent,
  clearSkyEvents,
  setCloudDensityFn,
  defaultCloudDensity,
} from '../src/env/env.js';
import { MAP_ENV, MAP_IDS } from '../src/env/maps_env.js';
import { createDayNight } from '../src/station/day_night.js';
import { windUniforms, windSway, GUST_GLSL } from '../src/station/wind.js';
import {
  createStormFx,
  MAX_DEBRIS_INSTANCES,
  QUALITY_PARTICLE_SCALE,
  DEBRIS_KIND_ID,
  DEFAULT_WIND_SHELTER,
  getEffectiveWindShelter,
  sampleWindShelter,
  sampleGustWave,
  readStormEventOverrides,
  computeDebrisBudget,
  computeGustShake,
  computeRainbowState,
  computeValleyMistState,
  computeCloudLightning,
} from '../src/env/storm.js';

const WX_CLEAR = { name: 'clear', cloud: 0.10, rain: 0.00, wet: 0.0, fogW: 0.0, mist: 1.00, sun: 1.00, wind: 1.00, windNow: 1.00, wdx: 1, wdz: 0, flash: 0, black: 0 };
const WX_MIST = { name: 'mist', cloud: 0.55, rain: 0.00, wet: 0.3, fogW: 0.68, mist: 1.95, sun: 0.45, wind: 0.35, windNow: 0.35, wdx: 0.8, wdz: -0.6, flash: 0, black: 0 };
const WX_DRIZZLE = { name: 'drizzle', cloud: 0.72, rain: 0.28, wet: 0.7, fogW: 0.52, mist: 1.45, sun: 0.32, wind: 1.25, windNow: 1.35, wdx: 0.8, wdz: -0.6, flash: 0, black: 0 };
const WX_STORM = { name: 'storm', cloud: 1.00, rain: 1.00, wet: 1.0, fogW: 0.70, mist: 1.80, sun: 0.05, wind: 3.25, windNow: 4.35, wdx: 1, wdz: 0, flash: 0.85, black: 0 };
const WX_BLACK = { name: 'black', cloud: 1.00, rain: 0.85, wet: 1.0, fogW: 0.70, mist: 1.10, sun: 0.00, wind: 0.50, windNow: 0.50, wdx: 1, wdz: 0, flash: 0, black: 1 };

test('traveling gust-front wave propagates downwind (upwind trees peak before downwind player)', () => {
  const wind = { dirx: 1, dirz: 0, speed: 3.8, gust: 1.0, gustPhase: 0 };
  const upwindX = 0;
  const downwindX = 24; // 24 units downwind along +X

  // Scan gustTravel from 0..10 to find first peak time at upwindX vs downwindX
  let bestUpT = 0, bestUpV = -1;
  let bestDnT = 0, bestDnV = -1;
  for (let i = 0; i <= 400; i++) {
    const tr = (i / 400) * 8;
    const vu = sampleGustWave(upwindX, 0, wind, tr);
    const vd = sampleGustWave(downwindX, 0, wind, tr);
    assert.ok(vu >= 0 && vu <= 1 && vd >= 0 && vd <= 1, 'gust wave stays in [0, 1]');
    if (tr < 4.5 && vu > bestUpV) { bestUpV = vu; bestUpT = tr; }
    if (tr >= bestUpT && tr < bestUpT + 4.0 && vd > bestDnV) { bestDnV = vd; bestDnT = tr; }
  }
  assert.ok(bestUpV > 0.70, `upwind gust peak strong (${bestUpV})`);
  assert.ok(bestDnV > 0.70, `downwind gust peak strong (${bestDnV})`);
  assert.ok(bestDnT > bestUpT + 1.0, `downwind peak (${bestDnT.toFixed(2)}) arrives strictly after upwind peak (${bestUpT.toFixed(2)})`);

  // Verify wind.js shared uniforms & GUST_GLSL
  windSway(12.5, 4.1, 0.6, 0.8, 0.9, 5.2, 0.95);
  assert.equal(windUniforms.uSwayT.value, 12.5);
  assert.ok(Math.abs(windUniforms.uSwayW.value - 4.1) < 1e-6);
  assert.ok(Math.hypot(windUniforms.uWindDir.value.x, windUniforms.uWindDir.value.y) - 1 < 1e-6);
  assert.equal(windUniforms.uGustEnv.value, 0.9);
  assert.equal(windUniforms.uGustPhase.value, 5.2);
  assert.equal(windUniforms.uStorm.value, 0.95);
  assert.ok(GUST_GLSL.includes('gustWaveAt'));
});

test('debris pool respects <=1200 cap, tier 0 = 30%, biome kinds, storm scaling, and absence indoors', () => {
  assert.ok(MAX_DEBRIS_INSTANCES <= 1200 && MAX_DEBRIS_INSTANCES > 0);
  assert.equal(QUALITY_PARTICLE_SCALE[0], 0.30);

  // Every biome debris kind in MAP_ENV[0..6] maps to a known shader kind ID
  for (const id of MAP_IDS) {
    for (const k of MAP_ENV[id].debris.kinds) {
      assert.ok(Number.isInteger(DEBRIS_KIND_ID[k]), `map ${id} kind ${k} has valid id`);
    }
  }

  const tod = createDayNight({ search: '' });
  tod.setHour(15);
  tod.update(0, WX_CLEAR);

  // Clear outdoors tier 1
  updateEnv(0.016, 10, { tod, wx: WX_CLEAR, map: 1, room: -1, quality: 1 });
  const clearB = computeDebrisBudget(ENV, MAP_ENV[1], { out: true });
  assert.ok(clearB.visible && clearB.activeCount > 0 && clearB.activeCount < 250, `calm count reasonable (${clearB.activeCount})`);
  assert.equal(clearB.sprayFrac, 0, 'no puddle spray in dry clear weather');

  // Storm outdoors tier 2 (full)
  tod.update(0, WX_STORM);
  updateEnv(0.016, 10, { tod, wx: WX_STORM, map: 1, room: -1, quality: 2 });
  const stormT2 = computeDebrisBudget(ENV, MAP_ENV[1], { out: true });
  assert.ok(stormT2.activeCount > clearB.activeCount * 4, `storm scales debris heavily (${stormT2.activeCount} vs ${clearB.activeCount})`);
  assert.ok(stormT2.activeCount <= 1200, `storm count capped <= 1200 (${stormT2.activeCount})`);
  assert.ok(stormT2.speedMul > clearB.speedMul * 2, 'storm debris moves much faster');
  assert.ok(stormT2.streak > 0.7, 'storm debris streaks strongly');
  assert.ok(stormT2.sprayFrac > 0.1, 'wet storm produces puddle spray');

  // Storm outdoors tier 0 (30% cap)
  updateEnv(0.016, 10, { tod, wx: WX_STORM, map: 1, room: -1, quality: 0 });
  const stormT0 = computeDebrisBudget(ENV, MAP_ENV[1], { out: true });
  assert.ok(stormT0.activeCount <= Math.floor(MAX_DEBRIS_INSTANCES * 0.30), `tier 0 <= 30% (${stormT0.activeCount})`);
  assert.ok(stormT0.activeCount < stormT2.activeCount * 0.35, 'tier 0 drops particles to ~30%');

  // Absent indoors
  updateEnv(0.016, 10, { tod, wx: WX_STORM, map: 0, room: 0, quality: 2 });
  const indoorB = computeDebrisBudget(ENV, MAP_ENV[0], { out: false });
  assert.equal(indoorB.activeCount, 0);
  assert.equal(indoorB.visible, false);
});

test('windShelter lee zones reduce exposure and all default lee zones sit inside map bounds', () => {
  for (const id of MAP_IDS) {
    const b = MAP_ENV[id].bounds;
    const zones = DEFAULT_WIND_SHELTER[id] || [];
    for (const z of zones) {
      assert.ok(z.box.x0 >= b.x0 && z.box.x1 <= b.x1 && z.box.z0 >= b.z0 && z.box.z1 <= b.z1,
        `map ${id} lee zone ${z.name} inside bounds`);
      assert.ok(z.factor > 0 && z.factor <= 1);
    }
  }

  // Station relay lee zone shields (-14, -14), open yard (0, 20) is unsheltered
  assert.ok(sampleWindShelter(-14, -14, MAP_ENV[0]) > 0.5);
  assert.equal(sampleWindShelter(0, 20, MAP_ENV[0]), 0);

  // Explicit MAP_ENV.windShelter (including polygon zones) takes priority over defaults
  const customMap = {
    id: 0,
    windShelter: [{ poly: [[0, 0], [10, 0], [10, 10], [0, 10]], factor: 0.85 }],
  };
  assert.equal(getEffectiveWindShelter(customMap), customMap.windShelter);
  assert.equal(sampleWindShelter(5, 5, customMap), 0.85);
  assert.equal(sampleWindShelter(-14, -14, customMap), 0);
});

test('gust camera shake triggers only on strongest unsheltered storm gusts and stays tiny', () => {
  const tod = createDayNight({ search: '' });
  tod.setHour(12);

  // Clear weather -> zero shake
  tod.update(0, WX_CLEAR);
  updateEnv(0.016, 5, { tod, wx: WX_CLEAR, map: 0, room: -1 });
  const shClear = computeGustShake(ENV, 1.0, 0, 5.1, false);
  assert.equal(shClear.intensity, 0);
  assert.equal(shClear.x, 0);

  // Storm with weak gust -> zero shake
  tod.update(0, WX_STORM);
  updateEnv(0.016, 5, { tod, wx: WX_STORM, map: 0, room: -1 });
  const shLowGust = computeGustShake(ENV, 0.35, 0, 5.1, false);
  assert.equal(shLowGust.intensity, 0);

  // Storm with strong gust -> tiny non-zero shake
  const shPeak = computeGustShake(ENV, 0.95, 0, 5.1, false);
  assert.ok(shPeak.intensity > 0.5, `strong gust triggers shake (${shPeak.intensity})`);
  assert.ok(Math.hypot(shPeak.x, shPeak.y) > 0 && Math.hypot(shPeak.x, shPeak.y) <= 0.055, 'shake stays tiny');

  // Calm accessibility mode or indoors -> zero shake
  assert.equal(computeGustShake(ENV, 0.98, 0, 5.1, true).intensity, 0);
  updateEnv(0.016, 5, { tod, wx: WX_STORM, map: 0, room: 0 });
  assert.equal(computeGustShake(ENV, 0.98, 0, 5.1, false).intensity, 0);
});

test('rainbow appears only with low sun opposite thinning/light rain, never at night or in black rain', () => {
  const tod = createDayNight({ search: '' });

  // Low morning sun (~7:45) + drizzle / thinning rain -> rainbow active & opposite sun
  tod.setHour(7.75);
  tod.update(0, WX_DRIZZLE);
  updateEnv(0.016, 10, { tod, wx: WX_DRIZZLE, map: 4, room: -1 });
  const rb = computeRainbowState(ENV, 0.4, null);
  assert.equal(rb.active, true, `rainbow active at low sun + drizzle (elev=${(ENV.sun.elev * 180 / Math.PI).toFixed(1)} deg)`);
  assert.ok(rb.opacity > 0.08 && rb.opacity <= 0.55);
  // Antisolar direction strictly opposite ENV.sun.dir
  const dotAnti = rb.antiSun.x * ENV.sun.dir.x + rb.antiSun.y * ENV.sun.dir.y + rb.antiSun.z * ENV.sun.dir.z;
  assert.ok(Math.abs(dotAnti + 1) < 1e-5, 'rainbow sits directly opposite ENV.sun.dir');

  // Midnight -> no rainbow
  tod.setHour(1.0);
  tod.update(0, WX_DRIZZLE);
  updateEnv(0.016, 10, { tod, wx: WX_DRIZZLE, map: 4, room: -1 });
  assert.equal(computeRainbowState(ENV, 0.5, null).active, false);

  // High noon sun -> no rainbow (sun too high > 42 deg)
  tod.setHour(12.5);
  tod.update(0, WX_DRIZZLE);
  updateEnv(0.016, 10, { tod, wx: WX_DRIZZLE, map: 4, room: -1 });
  assert.equal(computeRainbowState(ENV, 0.5, null).active, false);

  // Black rain -> no rainbow
  tod.setHour(7.75);
  tod.update(0, WX_BLACK);
  updateEnv(0.016, 10, { tod, wx: WX_BLACK, map: 4, room: -1 });
  assert.equal(computeRainbowState(ENV, 0.5, null).active, false);
});

test('valley mist peaks in mist state, drops to 30% sheets on tier 0, and vanishes indoors', () => {
  const tod = createDayNight({ search: '' });
  tod.setHour(7.0);
  tod.update(0, WX_MIST);

  updateEnv(0.016, 10, { tod, wx: WX_MIST, map: 6, room: -1, quality: 2 });
  const mistFull = computeValleyMistState(ENV, MAP_ENV[6], null);
  assert.equal(mistFull.visible, true);
  assert.ok(mistFull.strength >= 0.85, `mist state strong (${mistFull.strength})`);

  updateEnv(0.016, 10, { tod, wx: WX_MIST, map: 6, room: -1, quality: 0 });
  const mistLow = computeValleyMistState(ENV, MAP_ENV[6], null);
  assert.ok(mistLow.sheetCount < mistFull.sheetCount * 0.4, 'tier 0 reduces valley mist sheets');

  // Clear dry air -> valley mist stays off
  tod.update(0, WX_CLEAR);
  updateEnv(0.016, 10, { tod, wx: WX_CLEAR, map: 6, room: -1, quality: 2 });
  assert.equal(computeValleyMistState(ENV, MAP_ENV[6], null).visible, false);

  // Indoors -> valley mist off
  tod.update(0, WX_MIST);
  updateEnv(0.016, 10, { tod, wx: WX_MIST, map: 0, room: 0, quality: 2 });
  assert.equal(computeValleyMistState(ENV, MAP_ENV[0], null).visible, false);
});

test('internal cloud lightning samples ENV.cloud.density and responds to dense vs thin cloud', () => {
  const tod = createDayNight({ search: '' });
  tod.setHour(21);
  tod.update(0, WX_STORM);
  updateEnv(0.016, 20, { tod, wx: WX_STORM, map: 4, room: -1 });

  let calls = 0;
  setCloudDensityFn(() => { calls++; return 0.92; });
  const denseBolt = computeCloudLightning(ENV, 20, 3, null);
  assert.ok(calls >= 5, `sampled ENV.cloud.density (${calls} calls)`);
  assert.equal(denseBolt.active, true);
  assert.ok(Math.abs(denseBolt.cloudDensity - 0.92) < 1e-6);

  setCloudDensityFn(() => 0.08);
  const thinBolt = computeCloudLightning(ENV, 20, 3, null);
  assert.ok(denseBolt.intensity > thinBolt.intensity, 'denser cloud produces stronger internal lightning scatter');

  // Restore default cloud density fn
  setCloudDensityFn(defaultCloudDensity);
});

test('storm module reads ENV.events overrides without hardcoding special sky events', () => {
  clearSkyEvents();
  const tod = createDayNight({ search: '' });
  tod.setDay(3);
  tod.setHour(8.0);
  tod.update(0, WX_DRIZZLE);

  registerSkyEvent({
    id: 'test_crimson_squall',
    start: { day: 3, hour: 7 },
    end: { day: 3, hour: 10 },
    apply(env) {
      env.wx.storm = Math.max(env.wx.storm, 0.8);
      env.events[env.events.length - 1].stormFx = {
        windMul: 1.5,
        debrisDensityMul: 1.25,
        mistMul: 1.4,
        noRainbow: true,
        lightningTint: [0.95, 0.35, 0.25],
      };
    },
  });

  updateEnv(0.016, 10, { tod, wx: WX_DRIZZLE, map: 4, room: -1 });
  const ov = readStormEventOverrides(ENV);
  assert.equal(ov.windMul, 1.5);
  assert.equal(ov.debrisDensityMul, 1.25);
  assert.equal(ov.mistMul, 1.4);
  assert.equal(ov.noRainbow, true);
  assert.equal(ov.hasLightningTint, true);
  assert.ok(Math.abs(ov.lightningTint[0] - 0.95) < 1e-6);

  // Rainbow suppressed by event override
  assert.equal(computeRainbowState(ENV, 0.5, ov).active, false);

  clearSkyEvents();
  updateEnv(0.016, 10, { tod, wx: WX_DRIZZLE, map: 4, room: -1 });
  const ovCleared = readStormEventOverrides(ENV);
  assert.equal(ovCleared.windMul, 1);
  assert.equal(ovCleared.noRainbow, false);
});

test('cloud strikes stay in the forward half of each map’s rotated sky', () => {
  const tod = createDayNight({ search: '' });
  tod.update(0, WX_STORM);
  for (const map of MAP_IDS) {
    updateEnv(0.016, 20, { tod, wx: WX_STORM, map, room: -1 });
    const yaw = MAP_ENV[map].skyYaw;
    for (let i = 0; i < 12; i++) {
      const { boltDir } = computeCloudLightning(ENV, 20, i);
      assert.ok(boltDir.z * Math.cos(yaw) + boltDir.x * Math.sin(yaw) > 0.55, 'strike faces the visible horizon');
      assert.ok(boltDir.y > 0, 'strike above the horizon');
    }
  }
});

test('weather and storm share the actual Three.js pool, wind and motion settings', () => {
  const T = createRequire(import.meta.url)('../lib/three.min.js');
  const sc = new T.Scene(), FXK = { rn: 100, sp: 10, ff: 44, mist: 22 };
  const wx = createWeather({ T, sc, FXK, search: '?weather=storm' });
  const storm = createStormFx({ T, sc, FXK, weather: wx });
  const tod = createDayNight({ search: '' });
  const debris = wx.fxMeshes.find(m => m.material.uniforms.uSprayFrac);
  const rain = wx.fxMeshes.find(m => m.material.uniforms.uFall);
  const u = debris.material.uniforms;
  const cam = new T.PerspectiveCamera(52, 1, .5, 900);
  function frame(map, quality, options = {}) {
    const b = MAP_ENV[map].bounds;
    const P = { x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2 };
    cam.position.set(P.x, 6, P.z + 13);
    const out = options.out ?? true;
    const persp = map >= 3 ? { cam, ppu: 270, ground: true } : null;
    const dt = .016, t = 1500;
    wx.update(dt, t, { cx: P.x, cz: P.z, hw: 24, hh: 15, ppu: 40, out, persp });
    tod.update(dt, WX_STORM);
    updateEnv(dt, t, { tod, wx: WX_STORM, map, player: P, room: out ? -1 : 0, quality });
    storm.update(dt, t, { env: ENV, map, P, cam, persp, out, ...options });
    return P;
  }

  for (const map of MAP_IDS) {
    for (const tier of [0, 1, 2]) {
      const P = frame(map, tier);
      const count = debris.geometry.instanceCount;
      assert.equal(count, storm.debrisBudget.activeCount);
      assert.ok(count > 100 && count <= MAX_DEBRIS_INSTANCES * QUALITY_PARTICLE_SCALE[tier]);
      assert.equal(u.uBase.value, 0, 'debris stays above the ledge, even when rain extends down the cliff');
      assert.equal(u.uGustOrigin.value.x, P.x);
      assert.equal(u.uGustOrigin.value.y, P.z);
      assert.equal(u.uGustOrigin, rain.material.uniforms.uGustOrigin);
      assert.equal(u.uGustPhase.value, windUniforms.uGustPhase.value);
      assert.equal(rain.geometry.instanceCount, tier === 0 ? 30 : 100);
      assert.ok(u.uSprayFrac.value > 0);
      let spray = 0;
      for (let i = 0; i < count; i++) {
        if (debris.geometry.attributes.aSeed.getW(i) <= u.uSprayFrac.value) spray++;
      }
      assert.ok(Math.abs(spray / count - u.uSprayFrac.value) < .02, 'spray ratio holds at each quality tier');
    }
  }
  assert.ok(Math.abs(u.uStormTime.value - MAP_IDS.length * 3 * .016) < 1e-6);
  frame(0, 2, { rain: false });
  assert.equal(u.uSprayFrac.value, 0);
  frame(0, 2, { sway: false });
  assert.equal(windUniforms.uSwayW.value, 0);
  assert.equal(debris.visible, false);
  assert.equal(storm.shake.intensity, 0);
  frame(0, 2, { out: false });
  assert.equal(wx.stormHooks.activeDebris, 0);
  assert.ok(wx.fxMeshes.every(m => !m.visible), 'all outdoor weather layers hidden indoors');
});
