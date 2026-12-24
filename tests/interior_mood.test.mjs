import test from 'node:test';
import assert from 'node:assert/strict';
import { ENV, updateEnv, setCloudDensityFn, defaultCloudDensity } from '../src/env/env.js';
import { MAP_ENV, getInteriorEnv } from '../src/env/maps_env.js';
import { createDayNight } from '../src/station/day_night.js';
import {
  INTERIOR_ART_NOTES,
  computeDoorwayOpenness,
  computeWindowLight,
  sampleInteriorWindowLight,
  floorBeamReach,
  computeLampFlicker,
  computeRoomMood,
  createInteriorMood,
} from '../src/env/interior_mood.js';

const ALL_ROOMS = ['relay0', 'relay1', 'relay2', 'cottage', 'booth', 'wtower', 'shed', 'depot', 'wtch', 'ruin'];

const WX_PRESETS = {
  clear:  { name: 'clear',  cloud: 0.10, rain: 0.00, wet: 0.0, fogW: 0.00, mist: 1.00, sun: 1.00, wind: 1.00, windNow: 1.00, wdx: 0.8, wdz: -0.6, flash: 0, black: 0 },
  cloudy: { name: 'cloudy', cloud: 0.65, rain: 0.00, wet: 0.0, fogW: 0.35, mist: 1.15, sun: 0.45, wind: 1.40, windNow: 1.65, wdx: 0.7, wdz: 0.71, flash: 0, black: 0 },
  rain:   { name: 'rain',   cloud: 0.92, rain: 0.80, wet: 0.9, fogW: 0.60, mist: 1.65, sun: 0.10, wind: 2.10, windNow: 2.40, wdx: -0.5, wdz: 0.866, flash: 0, black: 0 },
  storm:  { name: 'storm',  cloud: 1.00, rain: 1.00, wet: 1.0, fogW: 0.70, mist: 1.80, sun: 0.05, wind: 3.25, windNow: 3.90, wdx: -0.9, wdz: -0.436, flash: 0.0, black: 0 },
  flash:  { name: 'storm',  cloud: 1.00, rain: 1.00, wet: 1.0, fogW: 0.70, mist: 1.80, sun: 0.05, wind: 3.25, windNow: 3.90, wdx: -0.9, wdz: -0.436, flash: 0.95, black: 0 },
};

function makeEnv(hour, wxKey, { room = 0, building = null, quality = 1, t = 12 } = {}) {
  const tod = createDayNight({ search: '' });
  tod.setDay(1);
  tod.setHour(hour);
  const wx = WX_PRESETS[wxKey];
  tod.update(0, wx);
  updateEnv(0.016, t, { tod, wx, map: 0, player: { x: 300, z: 300 }, room, building, quality });
  return ENV;
}

test('all 10 interiors have complete window descriptors and art notes for added window cards', () => {
  assert.equal(MAP_ENV[0].interiors.length, 10);
  for (const id of ALL_ROOMS) {
    const desc = getInteriorEnv(0, id);
    assert.ok(desc, `interior ${id} exists`);
    if(id==='wtower'){
      assert.deepEqual(desc.windows,[], 'sealed pump room has no glass over the pipes');
      assert.equal(desc.door.exterior,true);
      continue;
    }
    assert.ok(Array.isArray(desc.windows) && desc.windows.length >= 1, `${id} has at least 1 window/opening`);
    for (const w of desc.windows) {
      assert.equal(w.pos.length, 3, `${id} window pos has 3 coords`);
      assert.equal(w.size.length, 2, `${id} window size has [w, h]`);
      assert.equal(w.facing.length, 3, `${id} window facing has 3 coords`);
      assert.ok(w.size[0] > 0 && w.size[1] > 0, `${id} window size positive`);
      const fl = Math.hypot(w.facing[0], w.facing[1], w.facing[2]);
      assert.ok(Math.abs(fl - 1) < 1e-6, `${id} window facing is unit vector`);
      if (w.card) {
        assert.ok(typeof w.artNote === 'string' && w.artNote.length > 10, `${id} card has artNote for Siharu`);
      }
    }
  }
  // Rooms lacking window art must be flagged explicitly in INTERIOR_ART_NOTES
  const cardRooms = new Set(INTERIOR_ART_NOTES.map(n => n.roomId));
  assert.ok(!cardRooms.has('wtower'));
  for (const r of ['cottage', 'shed', 'depot']) {
    assert.ok(cardRooms.has(r), `art notes include ${r}`);
  }
  assert.ok(!cardRooms.has('relay0') && !cardRooms.has('booth') && !cardRooms.has('wtch') && !cardRooms.has('ruin'));
});

test('window light responds to noon, sunset, night, rain, cloud shadows, lightning flash, and quality tier 0', () => {
  const win = getInteriorEnv(0, 'relay0').windows[0];

  // Noon clear: bright, neutral-warm, shorter high-sun beam
  const noon = computeWindowLight(makeEnv(12, 'clear'), win, 10, { color: [0, 0, 0], paneTint: [0, 0, 0] });
  // Sunset clear: warmer (r >> b) and longer low-sun beam across floor
  const sunset = computeWindowLight(makeEnv(18.25, 'clear'), win, 10, { color: [0, 0, 0], paneTint: [0, 0, 0] });
  // Night clear: cold blue (b > r)
  const night = computeWindowLight(makeEnv(0, 'clear'), win, 10, { color: [0, 0, 0], paneTint: [0, 0, 0] });
  // Rain noon: flatter grey, shorter diffuse spill, glass rain streaks active at tier 1
  const rainDay = computeWindowLight(makeEnv(12, 'rain', { quality: 1 }), win, 10, { color: [0, 0, 0], paneTint: [0, 0, 0] });
  // Rain at quality tier 0: glass rain streaks strictly disabled
  const rainTier0 = computeWindowLight(makeEnv(12, 'rain', { quality: 0 }), win, 10, { color: [0, 0, 0], paneTint: [0, 0, 0] });
  // Compare the same storm before and during the strike. A boarded window
  // transmits only part of the physical sky flash.
  const stormNight = computeWindowLight(makeEnv(0, 'storm'), win, 10, {color:[0,0,0],paneTint:[0,0,0]});
  const flash = computeWindowLight(makeEnv(0, 'flash'), win, 10, { color: [0, 0, 0], paneTint: [0, 0, 0] });

  assert.ok(sunset.color[0] - sunset.color[2] > noon.color[0] - noon.color[2] + 0.15, 'sunset is markedly warmer than noon');
  assert.ok(sunset.beamLength > noon.beamLength + 1.0, `sunset beam (${sunset.beamLength.toFixed(2)}) longer than noon (${noon.beamLength.toFixed(2)})`);
  assert.ok(night.color[2] > night.color[0] + 0.15, 'night window light is cold blue');
  assert.ok(rainDay.beamLength < noon.beamLength, 'rain shortens directional beam into flat diffuse spill');
  assert.ok(rainDay.beamIntensity < noon.beamIntensity, 'rain dims directional beam vs clear noon');
  assert.ok(rainDay.rainStreaks > 0.5, 'rain streaks active on glass at quality tier 1');
  assert.equal(rainTier0.rainStreaks, 0, 'rain streaks strictly disabled at quality tier 0');
  assert.ok(flash.intensity > stormNight.intensity + 0.4, 'lightning flash surges window light');
  assert.ok(flash.beamIntensity > stormNight.beamIntensity + 0.4, 'lightning flash surges floor beam');

  // Glassless ruin openings never show rain streaks on glass even at tier 2
  const ruinOpen = getInteriorEnv(0, 'ruin').windows[0];
  const ruinRain = computeWindowLight(makeEnv(12, 'rain', { room: 9, building: 'ruin', quality: 2 }), ruinOpen, 10, { color: [0, 0, 0], paneTint: [0, 0, 0] });
  assert.equal(ruinRain.rainStreaks, 0, 'glassless ruin opening has no rain-on-glass streaks');

  // Animated cloud shadows modulate window light when cloud density changes
  setCloudDensityFn(() => 0.05);
  const brightCloud = computeWindowLight(makeEnv(12, 'cloudy'), win, 10, { color: [0, 0, 0], paneTint: [0, 0, 0] });
  setCloudDensityFn(() => 0.95);
  const darkCloud = computeWindowLight(makeEnv(12, 'cloudy'), win, 10, { color: [0, 0, 0], paneTint: [0, 0, 0] });
  setCloudDensityFn(defaultCloudDensity);
  assert.ok(brightCloud.cloudPass > darkCloud.cloudPass + 0.35, 'cloud density modulates window light pass');
  assert.ok(brightCloud.beamIntensity > darkCloud.beamIntensity + 0.15, 'cloud shadow dims floor beam');
});

test('lamp storm flicker stays steady in clear weather, fluctuates in storms, and preserves readability floor', () => {
  const clearEnv = makeEnv(22, 'clear');
  let clearMin = 2, clearMax = 0;
  for (let i = 0; i < 120; i++) {
    const f = computeLampFlicker(clearEnv, i * 0.13, 0.7, 'lantern');
    clearMin = Math.min(clearMin, f);
    clearMax = Math.max(clearMax, f);
  }
  assert.ok(clearMin >= 0.72 && clearMax <= 1.05, `clear lantern gentle (${clearMin.toFixed(2)}..${clearMax.toFixed(2)})`);

  const stormEnv = makeEnv(22, 'storm');
  let stormMin = 2, stormMax = 0;
  for (let i = 0; i < 200; i++) {
    const f = computeLampFlicker(stormEnv, i * 0.09, 0.7, 'lantern');
    stormMin = Math.min(stormMin, f);
    stormMax = Math.max(stormMax, f);
  }
  assert.ok(stormMin < clearMin, 'storm induces deeper lamp dips than clear weather');
  assert.ok(stormMin >= 0.48, `storm lamp stays readable above floor (${stormMin.toFixed(2)})`);
  assert.ok((stormMax - stormMin) > (clearMax - clearMin), 'storm flicker has wider variance than calm weather');
});

test('room mood grades cleanly by time and weather, keeps readability, and dust motes appear only in sunbeams', () => {
  const cottage = getInteriorEnv(0, 'cottage');
  const noonMood = computeRoomMood(makeEnv(12, 'clear', { room: 9, building: 'cottage' }), cottage, 0.2, 5, {
    spriteTintMul: [1, 1, 1], hemiColor: [0, 0, 0], dlColor: [0, 0, 0], iLColor: [0, 0, 0], drifterTint: [1, 1, 1], doorSpillColor: [0, 0, 0],
  });
  const rainMood = computeRoomMood(makeEnv(12, 'rain', { room: 9, building: 'cottage' }), cottage, 0.2, 5, {
    spriteTintMul: [1, 1, 1], hemiColor: [0, 0, 0], dlColor: [0, 0, 0], iLColor: [0, 0, 0], drifterTint: [1, 1, 1], doorSpillColor: [0, 0, 0],
  });
  const nightMood = computeRoomMood(makeEnv(0, 'clear', { room: 9, building: 'cottage' }), cottage, 0.2, 5, {
    spriteTintMul: [1, 1, 1], hemiColor: [0, 0, 0], dlColor: [0, 0, 0], iLColor: [0, 0, 0], drifterTint: [1, 1, 1], doorSpillColor: [0, 0, 0],
  });
  const tier0Noon = computeRoomMood(makeEnv(12, 'clear', { room: 9, building: 'cottage', quality: 0 }), cottage, 0.2, 5, {
    spriteTintMul: [1, 1, 1], hemiColor: [0, 0, 0], dlColor: [0, 0, 0], iLColor: [0, 0, 0], drifterTint: [1, 1, 1], doorSpillColor: [0, 0, 0],
  });

  // Damp/dimmer in rain, still clearly readable (>= 0.70)
  assert.ok(rainMood.spriteTintMul[0] < noonMood.spriteTintMul[0], 'rain dims room vs clear noon');
  assert.ok(rainMood.spriteTintMul[0] >= 0.70 && rainMood.spriteTintMul[1] >= 0.72, 'rain room stays clearly readable');
  assert.ok(rainMood.postDark > noonMood.postDark && rainMood.postDark <= 0.15, 'rain adds gentle damp grade');

  // Dust motes present in clear sunbeams, absent in rain, absent at night, absent at tier 0
  assert.ok(noonMood.dustStrength > 0.35, 'dust motes active in daytime sunbeams');
  assert.equal(rainMood.dustStrength, 0, 'dust motes absent in rain');
  assert.equal(nightMood.dustStrength, 0, 'dust motes absent at night');
  assert.equal(tier0Noon.dustStrength, 0, 'dust motes disabled at quality tier 0');
});

test('doorway openness scales smoothly near exterior doors and updates ENV.interior.openness in place', () => {
  const booth = getInteriorEnv(0, 'booth'); // door at [2.77, 0, -5.55]
  const far = computeDoorwayOpenness(booth, -3.5, 3.5, {});
  const near = computeDoorwayOpenness(booth, 2.77, -4.6, {});
  assert.equal(far.hasExteriorDoor, true);
  assert.ok(near.openness > far.openness + 0.3, `near doorway (${near.openness.toFixed(2)}) > far (${far.openness.toFixed(2)})`);
  assert.ok(near.openness <= 1 && far.openness >= booth.baseOpenness);

  // Interior stairwell rooms (relay1, relay2) do not spike openness at stairs
  const relay1 = getInteriorEnv(0, 'relay1');
  const atStairs = computeDoorwayOpenness(relay1, 4.6, 4.4, {});
  assert.equal(atStairs.hasExteriorDoor, false);
  assert.equal(atStairs.openness, relay1.baseOpenness);

  // Controller updates ENV.interior.openness in place for Agent 4 compatibility
  const imood = createInteriorMood({ IX: 300, IZ: 300 });
  const env = makeEnv(12, 'clear', { room: 9, building: 'booth' });
  // Far from door
  imood.compute(0.016, 1, env, { x: 300 - 3.5, z: 300 + 3.5 });
  const openFar = env.interior.openness;
  // Walk to doorway over ~1 second
  for (let i = 0; i < 60; i++) {
    imood.compute(0.016, 1 + i * 0.016, env, { x: 300 + 2.77, z: 300 - 4.7 });
  }
  const openNear = env.interior.openness;
  assert.ok(openNear > openFar + 0.3, `controller updates ENV.interior.openness (${openFar.toFixed(2)} -> ${openNear.toFixed(2)})`);

  // Doorway openness increases outdoor light blend in room mood
  const moodFar = computeRoomMood(env, booth, openFar, 2, {
    spriteTintMul: [1, 1, 1], hemiColor: [0, 0, 0], dlColor: [0, 0, 0], iLColor: [0, 0, 0], drifterTint: [1, 1, 1], doorSpillColor: [0, 0, 0],
  });
  const moodNear = computeRoomMood(env, booth, openNear, 2, {
    spriteTintMul: [1, 1, 1], hemiColor: [0, 0, 0], dlColor: [0, 0, 0], iLColor: [0, 0, 0], drifterTint: [1, 1, 1], doorSpillColor: [0, 0, 0],
  });
  assert.ok(moodNear.hemiIntensity > moodFar.hemiIntensity, 'approaching open doorway blends outdoor hemi light in');
  assert.ok(moodNear.doorSpillOpacity > moodFar.doorSpillOpacity, 'approaching open doorway strengthens floor spill');
});

test('interior mood per-frame CPU budget stays well under 0.3 ms', () => {
  const env = makeEnv(18.2, 'storm', { room: 9, building: 'wtch' });
  const wtch = getInteriorEnv(0, 'wtch'); // 4 windows (worst-case room)
  const imood = createInteriorMood({ IX: 300, IZ: 300 });
  const player = { x: 301, z: 299 };
  // Warm up JIT
  for (let i = 0; i < 200; i++) {
    imood.compute(0.016, i * 0.016, env, player);
    for (const w of wtch.windows) computeWindowLight(env, w, i * 0.016);
    computeLampFlicker(env, i * 0.016, 1.2, 'lantern');
  }
  const N = 2000;
  const t0 = performance.now();
  for (let i = 0; i < N; i++) {
    imood.compute(0.016, i * 0.016, env, player);
    for (const w of wtch.windows) computeWindowLight(env, w, i * 0.016);
    computeLampFlicker(env, i * 0.016, 1.2, 'lantern');
  }
  const avgMs = (performance.now() - t0) / N;
  assert.ok(avgMs < 0.3, `average JS mood frame time ${avgMs.toFixed(4)} ms must be < 0.3 ms`);
});

test('back and side window beams project away from the key and end at the adjacent wall', () => {
  const env = makeEnv(18.25, 'clear');
  const back = getInteriorEnv(0, 'relay0').windows[0];
  const side = getInteriorEnv(0, 'booth').windows[0];
  for (const [win, axis, halfWidth] of [[back, 'x', 7], [side, 'z', 5.45]]) {
    for (const sign of [-1, 1]) {
      const key = { ...env.key, dir: { x: sign * 0.7, y: 0.12, z: sign * 0.7 } };
      const light = computeWindowLight({ ...env, key }, win);
      assert.ok(key.dir[axis] * light.beamShear < 0, 'beam travels away from the light');
      const length = floorBeamReach(win, halfWidth, light);
      assert.ok(length > 0 && length <= light.beamLength);
      const farCenter = win.pos[axis === 'x' ? 0 : 2] + length * light.beamShear;
      assert.ok(Math.abs(farCenter) + win.size[0] * 0.52 * 1.18 <= halfWidth + 1e-8);
    }
    assert.equal(floorBeamReach(win, halfWidth, { beamLength: 6, beamShear: 0 }), 6);
  }
});

test('a new moon gives less doorway light than a half moon', () => {
  const env = makeEnv(0, 'clear');
  const room = getInteriorEnv(0, 'relay0');
  const spill = illum => computeRoomMood({ ...env, moon: { ...env.moon, illum } }, room).doorSpillOpacity;
  assert.ok(spill(0) < spill(0.5));
});

test('cottage shafts follow window exposure and fade in rain', () => {
  // Cottage is station map 0, interior room 9. Map 9 is now an actual outdoor map.
  const win = getInteriorEnv(0, 'cottage').windows[0];
  assert.equal(getInteriorEnv(9, 'cottage'), null);
  const opacity = (hour, weather) => computeWindowLight(makeEnv(hour, weather), win, 10).shaftOpacity;
  const morning = opacity(7, 'clear');
  assert.ok(morning > 0.015);
  assert.equal(opacity(12, 'clear'), 0);
  assert.ok(opacity(7, 'rain') < morning);
});


test('player window light follows the local aperture and beam, stronger in a nearby flash',()=>{
 const desc={windows:[{pos:[0,2.4,-4],size:[1.93,1.64],facing:[0,0,-1],kind:'glass',hasGlass:true}]};
 const env=makeEnv(12,'clear');
 const near=sampleInteriorWindowLight(env,desc,0,-3.5,10);
 const off=sampleInteriorWindowLight(env,desc,4,-3.5,10);
 const behind=sampleInteriorWindowLight(env,desc,0,-4.5,10);
 assert.ok(near.strength>off.strength,'near window lights player more than dark corner');
 assert.equal(behind.strength,0);
 const dark=sampleInteriorWindowLight(makeEnv(0,'storm'),desc,0,-3.5,10);
 const flash=sampleInteriorWindowLight(makeEnv(0,'flash'),desc,0,-3.5,10);
 assert.ok(flash.strength>dark.strength);
 assert.ok(flash.color.every(Number.isFinite));
});
