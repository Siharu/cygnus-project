import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickSurface, STEP, SFX } from '../src/station/sfx.js';
import { getMapEnv, getInteriorEnv, VALID_ROOF_KINDS, VALID_BIOMES } from '../src/env/maps_env.js';
import { sampleRoofZones } from '../src/env/exposure.js';
import { computeDoorwayOpenness } from '../src/env/interior_mood.js';
import {
  ROOF_PROFILES,
  BIOME_PROFILES,
  SURFACE_RAIN_PROFILES,
  ROOF_ZONE_PROFILES,
  SPEED_OF_SOUND_MPS,
  OPENNESS_RAMP_SEC,
  computeOpeningProximity,
  computeEffectiveOpenness,
  stepOpennessRamp,
  computeDucking,
  stepDucking,
  computeThunderParams,
  computeAudioMix,
  createAmbience,
} from '../src/env/ambience.js';

// ---- Existing sfx.js tests ----
test('pickSurface: room floors', () => {
  assert.equal(pickSurface({ room: 0, map: 0 }), 'concrete');
  assert.equal(pickSurface({ room: 9, building: 'cottage', map: 0 }), 'wood');
  assert.equal(pickSurface({ room: 9, building: 'wtower', map: 0 }), 'metal');
  assert.equal(pickSurface({ room: 9, building: 'unknown', map: 0 }), 'concrete');
});

test('pickSurface: maps', () => {
  assert.equal(pickSurface({ room: -1, map: 0, zone: [0, .6, 0] }), 'asphalt');
  assert.equal(pickSurface({ room: -1, map: 0, zone: [.6, 0, 0] }), 'earth');
  assert.equal(pickSurface({ room: -1, map: 0, zone: [0, 0, 0] }), 'grass');
  assert.equal(pickSurface({ room: -1, map: 2, cityZ: -260 }), 'earth');
  assert.equal(pickSurface({ room: -1, map: 2, cityZ: 0 }), 'asphalt');
  assert.equal(pickSurface({ room: -1, map: 6 }), 'earth');
});

test('every surface pickSurface can return has a STEP entry', () => {
  for (const s of ['concrete', 'wood', 'board', 'metal', 'paving', 'grass', 'earth', 'asphalt', 'rock', 'wet', 'gravel', 'sand']) assert.ok(STEP[s], s);
});

test('enemy sounds exist', () => {
  for (const k of ['click', 'swell', 'scream', 'impact', 'splash', 'rustle', 'static']) assert.ok(SFX[k], k);
});

// ---- Environment audio & acoustic model tests ----
function stormEnv({ indoors = false, id = null, roofKind = 'concrete', openness = 0.15, roofed = 0, rain = 0.9, wet = 0.85, windSpeed = 2.6, gust = 0.7 } = {}) {
  return {
    wx: { name: 'storm', rain, wet, fog: 0.7, mist: 0.7, storm: 0.85, lightning: 1, flash: 0 },
    wind: { dirx: 1, dirz: 0, speed: windSpeed, gust, gustPhase: 0 },
    exposure: { outdoors: indoors ? 0 : 1, roofed: indoors ? 1 : roofed, wetFall: indoors ? 0 : rain * (1 - roofed), windChill: 0.6, sky: indoors ? 0 : 1 - roofed },
    interior: indoors ? { id, openness, roofKind, windowView: 0.3 } : null,
  };
}

test('ROOF_PROFILES and BIOME_PROFILES cover every MAP_ENV roofKind and biome', () => {
  for (const k of VALID_ROOF_KINDS) assert.ok(ROOF_PROFILES[k], `missing ROOF_PROFILES.${k}`);
  for (const b of VALID_BIOMES) assert.ok(BIOME_PROFILES[b], `missing BIOME_PROFILES.${b}`);
});

test('roofKind filters differentiate tin (loud drumming), glass (bright), wood (soft/creaks), concrete (dull)', () => {
  const mk = roofKind => computeAudioMix({
    env: stormEnv({ indoors: true, roofKind, openness: 0.1 }),
    map: 0,
    opennessOverride: 0.1,
  });
  const tin = mk('tin');
  const wood = mk('wood');
  const concrete = mk('concrete');
  const glass = mk('glass');

  // Tin has loudest roof drumming
  assert.ok(tin.rainBodyGain > glass.rainBodyGain, 'tin drums louder than glass');
  assert.ok(tin.rainBodyGain > wood.rainBodyGain, 'tin drums louder than wood');
  assert.ok(tin.rainBodyGain > concrete.rainBodyGain * 3, 'tin drums much louder than concrete');

  // Glass is brightest, concrete is dullest
  assert.ok(glass.rainHissLP > tin.rainHissLP, 'glass hissLP brighter than tin');
  assert.ok(tin.rainHissLP > wood.rainHissLP, 'tin hissLP brighter than wood');
  assert.ok(wood.rainHissLP > concrete.rainHissLP, 'wood hissLP brighter than concrete');
  assert.ok(glass.rainBodyFreq > tin.rainBodyFreq && tin.rainBodyFreq > wood.rainBodyFreq && wood.rainBodyFreq > concrete.rainBodyFreq);

  // Structural character: wood creaks most, tin rattles most in storms
  assert.ok(wood.creakRate > tin.creakRate && wood.creakRate > concrete.creakRate, 'wood creaks most');
  assert.ok(tin.rattleRate > glass.rattleRate && tin.rattleRate > concrete.rattleRate, 'tin rattles most in storm');

  // Thunder wall low-pass ordering
  assert.ok(concrete.thunderLP < wood.thunderLP && wood.thunderLP < tin.thunderLP && tin.thunderLP < glass.thunderLP);
});

test('door & window proximity raises effective openness and crossfades indoor audio toward outdoor sound', () => {
  const depot = getInteriorEnv(0, 'depot');
  const deepProx = computeOpeningProximity(depot, { x: 4.5, z: 4.5 });
  const doorProx = computeOpeningProximity(depot, { x: depot.door.pos[0], z: depot.door.pos[2] + 0.4 });
  assert.ok(doorProx.doorProx > 0.9, 'standing by depot door has high doorProx');
  assert.equal(deepProx.doorProx, 0, 'deep inside depot has zero doorProx');

  const deepOp = computeEffectiveOpenness(deepProx, depot.baseOpenness);
  const doorOp = computeEffectiveOpenness(doorProx, depot.baseOpenness);
  assert.ok(doorOp > deepOp + 0.35, 'doorway openness is significantly higher than deep inside');

  const concreteRoom = getInteriorEnv(0, 'relay0');
  const closed = computeAudioMix({ env: stormEnv({ indoors: true, id: 'relay0', roofKind: 'concrete', openness: 0.15 }), map: 0, interiorDesc: concreteRoom, localPos: { x: 4, z: 4 } });
  const atDoor = computeAudioMix({ env: stormEnv({ indoors: true, id: 'relay0', roofKind: 'concrete', openness: 0.15 }), map: 0, interiorDesc: concreteRoom, localPos: { x: -6.8, z: 4.6 } });
  const outdoors = computeAudioMix({ env: stormEnv({ indoors: false }), map: 0 });

  assert.ok(closed.rainHissLP < atDoor.rainHissLP && atDoor.rainHissLP < outdoors.rainHissLP, 'doorway lowpass sits between closed room and outdoors');
  assert.ok(closed.rainHissGain < atDoor.rainHissGain && atDoor.rainHissGain < outdoors.rainHissGain, 'doorway hiss gain sits between closed room and outdoors');
  assert.ok(closed.thunderLP < atDoor.thunderLP && atDoor.thunderLP < outdoors.thunderLP, 'doorway thunderLP sits between closed room and outdoors');
});

test('only exterior doors admit weather sound, and live door openness is counted once', () => {
  for (const desc of getMapEnv(0).interiors) {
    const [x, , z] = desc.door.pos;
    const live = computeDoorwayOpenness(desc, x, z).openness;
    const env = stormEnv({ indoors: true, id: desc.id, roofKind: desc.roofKind, openness: live });
    const m = computeAudioMix({ env, map: 0, localPos: { x, z } });
    if (desc.door.exterior === false) {
      assert.equal(m.doorProx, 0, desc.id);
      // The lookout's internal door is close to a real window.
      const noDoor = computeAudioMix({ env, map: 0, localPos: { x, z }, interiorDesc: { ...desc, door: null } });
      assert.equal(m.openness, noDoor.openness, desc.id);
      if (!m.windowProx) assert.equal(m.openness, desc.baseOpenness, desc.id);
    } else {
      assert.equal(m.doorProx, 1, desc.id);
      const standalone = computeAudioMix({ env: { ...env, interior: { ...env.interior, openness: desc.baseOpenness } }, map: 0, localPos: { x, z } });
      assert.equal(m.openness, standalone.openness, desc.id);
      if (m.windowProx === 0) assert.equal(m.openness, live, desc.id);
    }
  }
});

test('windows brighten the rain bed away from the external door', () => {
  const desc = getInteriorEnv(0, 'relay1');
  const [x, , z] = desc.windows[0].pos;
  const env = stormEnv({ indoors: true, id: desc.id, openness: desc.baseOpenness });
  const near = computeAudioMix({ env, localPos: { x, z } });
  const deep = computeAudioMix({ env, localPos: { x: 2, z: 2 } });
  assert.ok(near.windowProx > 0.5);
  assert.ok(near.rainHissLP > deep.rainHissLP);
});

test('openness ramp smoothly crossfades over ~0.8 s without overshoot or steps', () => {
  let op = 0.1;
  let prev = op;
  const steps = Math.round(OPENNESS_RAMP_SEC * 60);
  for (let i = 0; i < steps; i++) {
    op = stepOpennessRamp(op, 1.0, 1 / 60, OPENNESS_RAMP_SEC);
    assert.ok(op > prev && op <= 1.0, 'monotonic rise within [0, 1]');
    assert.ok(op - prev < 0.08, 'per-frame step stays smooth (click-free)');
    prev = op;
  }
  // Reaching ~95% of the delta after OPENNESS_RAMP_SEC (~0.8 s)
  assert.ok(op > 0.94 && op < 0.98, `expected ~95% completion at ${OPENNESS_RAMP_SEC}s, got ${op}`);

  // Closing ramp works symmetrically
  let closing = 1.0;
  for (let i = 0; i < steps; i++) closing = stepOpennessRamp(closing, 0.0, 1 / 60, OPENNESS_RAMP_SEC);
  assert.ok(closing < 0.06 && closing > 0.02, `expected ~95% close at ${OPENNESS_RAMP_SEC}s, got ${closing}`);
});

test('indoor leaks/drips follow MAP_ENV.interiors[].leaks and post-rain wetness', () => {
  const wtower = getInteriorEnv(0, 'wtower'); // has leaks
  const cottage = getInteriorEnv(0, 'cottage'); // leaks: []
  const wetTower = computeAudioMix({ env: stormEnv({ indoors: true, id: 'wtower', roofKind: 'tin', rain: 0, wet: 0.75 }), map: 0, interiorDesc: wtower, localPos: { x: -2, z: 2 } });
  const dryTower = computeAudioMix({ env: stormEnv({ indoors: true, id: 'wtower', roofKind: 'tin', rain: 0, wet: 0.1 }), map: 0, interiorDesc: wtower, localPos: { x: -2, z: 2 } });
  const wetCottage = computeAudioMix({ env: stormEnv({ indoors: true, id: 'cottage', roofKind: 'wood', rain: 0, wet: 0.8 }), map: 0, interiorDesc: cottage, localPos: { x: 0, z: 0 } });

  assert.ok(wetTower.dripRate > 0.4, 'wet pump room drips from authored leaks even after rain stops');
  assert.equal(dryTower.dripRate, 0, 'dry pump room does not drip');
  assert.equal(wetCottage.dripRate, 0, 'cottage with no leaks does not drip');
});

test('outdoor beds vary by biome & surface and muffle under MAP_ENV.roofZones (ENV.exposure.roofed)', () => {
  const forest = computeAudioMix({ env: stormEnv({ indoors: false }), map: 1, surface: 'earth', riverDist: 40 });
  const city = computeAudioMix({ env: stormEnv({ indoors: false }), map: 2, surface: 'asphalt', cityUrban: 0.8 });
  const riverWater = computeAudioMix({ env: stormEnv({ indoors: false }), map: 1, surface: 'earth', riverDist: 3 });
  const meadow = computeAudioMix({ env: stormEnv({ indoors: false }), map: 4, surface: 'grass' });
  const metalOutdoor = computeAudioMix({ env: stormEnv({ indoors: false }), map: 0, surface: 'metal' });

  // Rain surface classification & timbre differences
  assert.equal(forest.rainSurface, 'leaves');
  assert.equal(city.rainSurface, 'road');
  assert.equal(riverWater.rainSurface, 'water');
  assert.equal(metalOutdoor.rainSurface, 'metal');
  assert.ok(city.rainHissGain > forest.rainHissGain, 'rain on road hisses brighter than leaves');
  assert.ok(forest.rainBodyGain > city.rainBodyGain, 'rain on leaves patters fuller than asphalt');
  assert.ok(riverWater.rainHissLP > forest.rainHissLP, 'rain on water brighter than leaves');

  // Wind character by biome: forest rustles leaves, city howls in canyons, meadow sweeps open field
  assert.ok(forest.windRustleGain > city.windRustleGain * 3, 'wind rustles strongly in forest trees');
  assert.ok(city.windMoanGain > meadow.windMoanGain * 4, 'wind howls in city canyons');
  assert.ok(meadow.windBodyGain > forest.windBodyGain, 'open meadow wind stronger than sheltered forest');

  // Outdoor roofZones / ENV.exposure.roofed muffles & reduces rain
  const openStation = computeAudioMix({ env: stormEnv({ indoors: false, roofed: 0 }), map: 0, surface: 'paving' });
  const underCanopy = computeAudioMix({ env: stormEnv({ indoors: false, roofed: 0.65 }), map: 0, surface: 'paving', roofZoneKind: 'canopy' });
  const underSolid = computeAudioMix({ env: stormEnv({ indoors: false, roofed: 0.9 }), map: 0, surface: 'paving', roofZoneKind: 'solid' });

  assert.ok(underCanopy.rainHissLP < openStation.rainHissLP, 'canopy muffles rain hiss LP');
  assert.ok(underCanopy.rainHissGain < openStation.rainHissGain, 'canopy reduces direct rain hiss');
  assert.ok(underSolid.rainHissLP < underCanopy.rainHissLP, 'solid overhang muffles more than canopy');
  assert.ok(underSolid.rainLowGain < openStation.rainLowGain, 'solid roof zone reduces low rain roar');
});

test('Silvan river clearing uses exposed water audio between canopy zones', () => {
  const sample = (x, riverDist) => {
    const { factor } = sampleRoofZones(getMapEnv(1), x, 0);
    return computeAudioMix({
      env: stormEnv({ roofed: factor }), map: 1, player: { x, z: 0 },
      air: { shelter: 0.72 }, riverDist,
    });
  };
  const river = sample(990, 3);
  const underTree = sample(1094, 40);
  assert.equal(river.roofed, 0);
  assert.equal(river.rainSurface, 'water');
  assert.equal(underTree.roofZoneKind, 'canopy');
  assert.equal(underTree.rainSurface, 'leaves');
  assert.ok(underTree.thunderLP < river.thunderLP);
});

test('master mix ducking attenuates ambience for radio/broadcast/story/music with fast attack and smooth release', () => {
  const idle = computeDucking({});
  const radio = computeDucking({ radio: true });
  const broadcast = computeDucking({ broadcast: true });
  const story = computeDucking({ story: true });
  const music = computeDucking({ music: true });
  const cine = computeDucking({ cine: true });

  assert.equal(idle.gain, 1);
  assert.ok(radio.gain < 0.35 && radio.lp < 2000, 'radio strongly ducks ambience & rolls off highs');
  assert.equal(broadcast.gain, radio.gain);
  assert.ok(story.gain < 0.7 && story.gain > radio.gain, 'story ducks moderately');
  assert.equal(music.gain, story.gain);
  assert.ok(cine.gain < 0.5, 'cinematic ducks ambience');

  // Attack is faster than release
  const afterAttack = stepDucking(1.0, 0.28, 0.1);
  const afterRelease = stepDucking(0.28, 1.0, 0.1);
  assert.ok((1.0 - afterAttack) > (afterRelease - 0.28) * 2, 'ducking attacks much faster than it releases');
});

test('thunder delay scales with lightning distance (343 m/s) and walls low-pass indoors', () => {
  const near = computeThunderParams({ distanceKm: 0.343, outdoors: true });
  const far = computeThunderParams({ distanceKm: 3.43, outdoors: true });
  assert.ok(Math.abs(near.delaySec - 1.0) < 1e-6, '0.343 km -> 1.0 s delay');
  assert.ok(Math.abs(far.delaySec - 10.0) < 1e-6, '3.43 km -> 10.0 s delay');
  assert.ok(near.crackGain > 0 && far.crackGain === 0, 'close lightning has sharp crack; distant does not');
  assert.ok(near.rumbleGain > far.rumbleGain, 'close lightning is louder');

  // Normalized dist matches monotonic delay
  const dNear = computeThunderParams({ dist: 0.1, outdoors: true });
  const dFar = computeThunderParams({ dist: 0.9, outdoors: true });
  assert.ok(dFar.delaySec > dNear.delaySec * 4);

  // Wall low-pass indoors vs outdoors and openness crossfade
  const out = computeThunderParams({ distanceKm: 1.0, outdoors: true });
  const inConcrete = computeThunderParams({ distanceKm: 1.0, outdoors: false, roofKind: 'concrete', openness: 0 });
  const inTin = computeThunderParams({ distanceKm: 1.0, outdoors: false, roofKind: 'tin', openness: 0 });
  const inDoorway = computeThunderParams({ distanceKm: 1.0, outdoors: false, roofKind: 'concrete', openness: 0.8 });
  assert.ok(inConcrete.wallLP < inTin.wallLP && inTin.wallLP < out.wallLP);
  assert.ok(inConcrete.wallGain < out.wallGain);
  assert.ok(inDoorway.wallLP > inConcrete.wallLP && inDoorway.wallLP < out.wallLP);
});

test('createAmbience reuses Web Audio nodes and ramps gain and filter changes', () => {
  let nodeCount = 0;
  let rampCalls = 0;
  const scheduled = [];
  const mkParam = (v = 0) => ({
    value: v,
    setTargetAtTime(target, _t, tau) { rampCalls++; this.value = target; assert.ok(tau > 0, 'tau must be positive'); },
    setValueAtTime(val, at) { scheduled.push({ val, at }); this.value = val; },
    linearRampToValueAtTime(val) { this.value = val; },
    exponentialRampToValueAtTime(val) { assert.ok(val > 0, 'exponentialRamp target must be > 0'); this.value = val; },
    cancelScheduledValues() {},
  });
  const mkNode = extra => {
    nodeCount++;
    return { connect() {}, start() {}, stop() {}, ...extra };
  };
  const fakeAC = {
    sampleRate: 44100,
    currentTime: 10,
    state: 'running',
    createBuffer(_ch, len) { return { duration: len / 44100, getChannelData: () => new Float32Array(len) }; },
    createGain: () => mkNode({ gain: mkParam(1) }),
    createBiquadFilter: () => mkNode({ type: 'lowpass', frequency: mkParam(1000), Q: mkParam(1) }),
    createBufferSource: () => mkNode({ buffer: null, loop: false, playbackRate: mkParam(1) }),
    createOscillator: () => mkNode({ type: 'sine', frequency: mkParam(440) }),
    createStereoPanner: () => mkNode({ pan: mkParam(0) }),
  };

  const ambBus = fakeAC.createGain();
  const radioBus = fakeAC.createGain();
  const engine = createAmbience({ ac: fakeAC, amb: ambBus, radio: radioBus });
  const nodesAfterInit = nodeCount;
  assert.ok(nodesAfterInit > 20, 'created reusable node graph at init');

  engine.setActive(true);
  const envOut = stormEnv({ indoors: false });
  const envIn = stormEnv({ indoors: true, id: 'depot', roofKind: 'tin', openness: 0.38 });

  const cliff = engine.update(1 / 60, fakeAC.currentTime, {
    env: stormEnv({ roofed: 0.25 }), map: 3, player: { x: 2000, z: 2012 },
  });
  assert.equal(cliff.roofZoneKind, 'canopy', 'player position selects the actual roof type');
  assert.equal(cliff.rainSurface, 'leaves');

  // Run 120 frames across outdoors -> indoors -> outdoors transitions + thunder strikes
  for (let i = 0; i < 120; i++) {
    fakeAC.currentTime += 1 / 60;
    const env = (i >= 30 && i < 80) ? envIn : envOut;
    engine.update(1 / 60, fakeAC.currentTime, {
      env,
      map: 0,
      player: { x: 300, z: 300 },
      interiorOrigin: { x: 300, z: 300 },
      surface: 'concrete',
      mastDist: 10,
      duck: { radio: i >= 50 && i < 65 },
    });
    if (i === 40 || i === 95) {
      const strikeAt = fakeAC.currentTime + 0.5;
      const start = scheduled.length;
      engine.triggerThunder(0.5, 0.3);
      const events = scheduled.slice(start);
      assert.ok(events.some(e => e.at === strikeAt && e.val > 1000), 'thunder crack starts at the lightning delay');
      assert.ok(events.every(e => e.at >= strikeAt), 'no sound scheduled before the lightning delay');
    }
  }

  assert.equal(nodeCount, nodesAfterInit, 'ZERO WebAudio nodes allocated during 120 frames, room enter/exit, and thunder');
  assert.ok(rampCalls > 500, 'parameter changes use smooth setTargetAtTime ramps');
});

test('the local receiver echoes both cottage knocks twice with a pause',()=>{
  const hits=key=>SFX[key].filter(hit=>hit.length===4).map(([at])=>Math.round(at*1000));
  const door=hits('cottageKnock'), radio=hits('receiverKnock');
  assert.equal(door.length,2);
  assert.equal(radio.length,4);
  assert.deepEqual(radio.map((t,i)=>t-radio[i<2?0:2]),[...door,...door]);
  assert.ok(radio[2]-radio[1]>500);
});
