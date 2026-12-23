// Prints acoustic gain & filter values for key locations/scenarios under storm/rain conditions.
// Usage: node tools/audio_levels.mjs
// Pure Node.js ES module (no browser or Three.js required).

import { getMapEnv, getInteriorEnv } from '../src/env/maps_env.js';
import {
  computeAudioMix,
  computeThunderParams,
  stepOpennessRamp,
  OPENNESS_RAMP_SEC,
} from '../src/env/ambience.js';

const STORM_WX = { name: 'storm', rain: 0.9, wet: 0.85, fog: 0.7, mist: 0.8, storm: 0.82, lightning: 1, flash: 0 };
const STORM_WIND = { dirx: 1, dirz: 0, speed: 2.6, gust: 0.72, gustPhase: 0 };

function makeEnv({ indoors = false, interiorId = null, roofKind = null, openness = null, roofed = 0 } = {}) {
  return {
    wx: { ...STORM_WX },
    wind: { ...STORM_WIND },
    exposure: {
      outdoors: indoors ? 0 : 1,
      roofed: indoors ? 1 : roofed,
      wetFall: indoors ? 0 : STORM_WX.rain * (1 - roofed),
      windChill: indoors ? 0 : 0.65,
      sky: indoors ? 0 : 1 - roofed,
    },
    interior: indoors
      ? { id: interiorId, openness: openness ?? 0.2, roofKind: roofKind || 'concrete', windowView: 0.35 }
      : null,
  };
}

const depotDesc = getInteriorEnv(0, 'depot');
const relay1Desc = getInteriorEnv(0, 'relay1');
const cottageDesc = getInteriorEnv(0, 'cottage');

const SCENARIOS = [
  {
    label: 'Outdoors (station open)',
    params: {
      env: makeEnv({ indoors: false, roofed: 0 }),
      map: 0,
      surface: 'paving',
      mastDist: 10,
    },
  },
  {
    label: 'Under canopy (Silvan forest)',
    params: {
      env: makeEnv({ indoors: false, roofed: 0.55 }),
      map: 1,
      surface: 'earth',
      roofZoneKind: 'canopy',
      riverDist: 30,
    },
  },
  {
    label: 'Doorway (depot door ajar)',
    params: {
      env: makeEnv({ indoors: true, interiorId: 'depot', roofKind: 'tin', openness: depotDesc.baseOpenness }),
      map: 0,
      interiorDesc: depotDesc,
      localPos: { x: depotDesc.door.pos[0], z: depotDesc.door.pos[2] + 0.4 },
      surface: 'concrete',
      mastDist: 6,
    },
  },
  {
    label: 'Inside tin-roof depot (deep)',
    params: {
      env: makeEnv({ indoors: true, interiorId: 'depot', roofKind: 'tin', openness: depotDesc.baseOpenness }),
      map: 0,
      interiorDesc: depotDesc,
      localPos: { x: 3.5, z: 3.5 }, // deep inside, far from door/window
      surface: 'concrete',
      mastDist: 6,
    },
  },
  {
    label: 'Inside concrete room (relay1)',
    params: {
      env: makeEnv({ indoors: true, interiorId: 'relay1', roofKind: 'concrete', openness: relay1Desc.baseOpenness }),
      map: 0,
      interiorDesc: relay1Desc,
      localPos: { x: -3.5, z: 2.0 }, // deep inside equipment room
      surface: 'concrete',
      mastDist: 6,
    },
  },
  {
    label: 'Inside wood cottage (deep)',
    params: {
      env: makeEnv({ indoors: true, interiorId: 'cottage', roofKind: 'wood', openness: cottageDesc.baseOpenness }),
      map: 0,
      interiorDesc: cottageDesc,
      localPos: { x: 3.2, z: 2.0 },
      surface: 'wood',
      mastDist: 12,
    },
  },
  {
    label: 'Inside glass roof (deep)',
    params: {
      env: makeEnv({ indoors: true, interiorId: null, roofKind: 'glass', openness: 0.15 }),
      map: 0,
      surface: 'concrete',
      mastDist: 10,
    },
  },
  {
    label: 'Outdoors (city canyon + radio)',
    params: {
      env: makeEnv({ indoors: false, roofed: 0 }),
      map: 2,
      surface: 'asphalt',
      cityUrban: 0.9,
      duck: { radio: true },
    },
  },
];

const fmt = (n, d = 3) => Number.isFinite(n) ? n.toFixed(d) : '  -  ';
const hz = n => `${Math.round(n)}Hz`.padStart(6);

console.log('=== A Different Sky — Environment Audio Levels (Storm: rain=0.90, wind=2.6, wet=0.85) ===\n');
console.log(
  'Scenario'.padEnd(32) +
  'Open'.padStart(6) +
  '  HissG  HissLP' +
  '   BodyG  BodyF  BodyQ' +
  '   LowG' +
  '  WindG  WindLP' +
  '  MoanG' +
  '  ThndG ThndLP' +
  '  Drip  Crk  Rtl' +
  '  DuckG'
);
console.log('-'.repeat(134));

for (const s of SCENARIOS) {
  const m = computeAudioMix(s.params);
  console.log(
    s.label.padEnd(32) +
    fmt(m.openness, 2).padStart(6) +
    fmt(m.rainHissGain, 4).padStart(7) + ' ' + hz(m.rainHissLP) +
    fmt(m.rainBodyGain, 4).padStart(8) + ' ' + hz(m.rainBodyFreq) + fmt(m.rainBodyQ, 2).padStart(6) +
    fmt(m.rainLowGain, 4).padStart(7) +
    fmt(m.windBodyGain, 4).padStart(7) + ' ' + hz(m.windBodyLP) +
    fmt(m.windMoanGain, 4).padStart(7) +
    fmt(m.thunderGain, 2).padStart(7) + ' ' + hz(m.thunderLP) +
    fmt(m.dripRate, 2).padStart(6) + fmt(m.creakRate, 2).padStart(5) + fmt(m.rattleRate, 2).padStart(5) +
    fmt(m.duckGain, 2).padStart(7)
  );
}

console.log('\n=== Thunder Delay & Wall Low-Pass (speed of sound = 343 m/s) ===');
for (const sample of [
  { label: 'Near strike outdoors (0.25 km)', args: { distanceKm: 0.25, outdoors: true } },
  { label: 'Mid strike outdoors (1.00 km)',  args: { distanceKm: 1.00, outdoors: true } },
  { label: 'Far strike outdoors (2.40 km)',  args: { distanceKm: 2.40, outdoors: true } },
  { label: 'Mid strike in concrete room',    args: { distanceKm: 1.00, outdoors: false, roofKind: 'concrete', openness: 0.12 } },
  { label: 'Mid strike in tin depot',        args: { distanceKm: 1.00, outdoors: false, roofKind: 'tin', openness: 0.38 } },
  { label: 'Mid strike at doorway',          args: { distanceKm: 1.00, outdoors: false, roofKind: 'tin', openness: 0.85 } },
]) {
  const tp = computeThunderParams(sample.args);
  console.log(
    `  ${sample.label.padEnd(34)} dist=${fmt(tp.distanceKm, 2)}km  delay=${fmt(tp.delaySec, 2)}s  wallGain=${fmt(tp.wallGain, 2)}  wallLP=${hz(tp.wallLP)}`
  );
}

console.log(`\n=== Door Ajar Openness Ramp (~${OPENNESS_RAMP_SEC}s target crossfade, 60 fps steps) ===`);
let op = 0.12;
const marks = [];
for (let i = 1; i <= 60; i++) {
  op = stepOpennessRamp(op, 1.0, 1 / 60, OPENNESS_RAMP_SEC);
  if (i === 12 || i === 24 || i === 36 || i === 48 || i === 60) {
    marks.push(`${(i / 60).toFixed(2)}s:${op.toFixed(3)}`);
  }
}
console.log('  0.12 -> 1.00 : ' + marks.join('  '));

// Dry locations expose the source mix that would otherwise disappear under a storm.
console.log('\n=== Dry location bed separation (gain targets, not measured speaker loudness) ===');
const dry={wx:{rain:0,wet:0,storm:0},wind:{speed:1,gust:.1},exposure:{roofed:0}};
const examples=[
 ['Station, near mast',{map:0,mastDist:5}],
 ['Cottage, shut',{map:0,env:{...dry,interior:{id:'cottage',openness:.12}},mastDist:5}],
 ['Relay equipment room',{map:0,env:{...dry,interior:{id:'relay1',openness:.10}}}],
 ['Silvan, away from river',{map:1,riverDist:44}],
 ['Silvan, beside river',{map:1,riverDist:3}],
 ['City avenue',{map:2,player:{x:0,z:1002},cityUrban:1}],
 ['Coast beside the pier',{map:2,player:{x:0,z:1133},cityUrban:.8}],
 ['Deepwood, no source distance',{map:8}],
];
console.log('Location'.padEnd(31)+'   River    Surf    City    Relay');
for(const [label,p] of examples){
 const m=computeAudioMix({env:dry,...p});
 console.log(label.padEnd(31)+[m.riverGain,m.surfGain,m.cityGain,m.mastHumGain].map(v=>fmt(v,4).padStart(8)).join(''));
}
