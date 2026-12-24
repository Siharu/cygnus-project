import { moisture } from './moisture.js';
import { overhead } from './companion_site.js';
export const ambienceStats = { activeBeds: 0 };
const beds = ['rainHiss','rainBody','rainLow','windBody','windRustle','windMoan','roomTone','river','city','mastHum','surf'].map(k=>k+'Gain');

// ===== A DIFFERENT SKY — ENVIRONMENT AUDIO & ACOUSTIC MODEL =====
// Per-room indoor acoustic model (MAP_ENV.interiors[].roofKind, door/window proximity,
// ENV.interior.openness smooth ~0.8 s crossfade), distance-delayed wall-filtered thunder,
// gap wind moan, structural creaks, post-rain leaks/drips, storm panel rattles,
// outdoor biome & surface beds (muffled under MAP_ENV.roofZones / ENV.exposure.roofed),
// and master ambience ducking for radio / music / story audio.
//
// Pure ES module: works in Node.js (pure acoustic queries & tests) and browser Web Audio.
// All Web Audio nodes are created once at init and reused (zero per-frame allocations).

import { getMapEnv, getInteriorEnv } from './maps_env.js';
import { sampleRoofZones } from './exposure.js';
import { computeDoorwayOpenness } from './interior_mood.js';
import { createMicrolifeAudio } from './microlife_audio.js';
import { createWithdrawalDirector, withdrawalMix } from './ambience_cues.js';
import { sampleSiteBeds, surfEnvelope } from './ambience_sites.js';
import { sampleCaveAcoustics, applyCaveAcoustics, createCaveDropClock } from './cave_acoustics.js';

export const SPEED_OF_SOUND_MPS = 343;
export const OPENNESS_RAMP_SEC = 0.8;
export const DUCK_ATTACK_SEC = 0.18;
export const DUCK_RELEASE_SEC = 0.9;

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = clamp01(t); return t * t * (3 - 2 * t); };
const smoothstep = (e0, e1, x) => smooth((x - e0) / ((e1 - e0) || 1e-6));

function logLerp(a, b, t) {
  const k = clamp01(t);
  const lo = Math.max(20, a);
  const hi = Math.max(20, b);
  return lo * Math.pow(hi / lo, k);
}

// ---- 1. Roof material acoustic profiles (MAP_ENV.interiors[].roofKind) ----
export const ROOF_PROFILES = {
  tin: {
    // Corrugated sheet metal / tank roof (depot, shed, wtower): loud metallic drumming
    rainGain: 0.64,
    hissLP: 1650,
    hissGain: 0.42,
    drumGain: 1.85,
    drumFreq: 1320,
    drumQ: 1.85,
    lowGain: 0.58,
    lowFreq: 260,
    windGain: 0.34,
    windLP: 320,
    thunderLP: 420,
    thunderGain: 0.78,
    moanFactor: 0.85,
    creakFactor: 0.35,
    rattleFactor: 1.0,
    roomTone: 0.048,
  },
  wood: {
    // Timber rafters / cabin (cottage, wtch): soft warm patter, creaks in wind
    rainGain: 0.36,
    hissLP: 1020,
    hissGain: 0.28,
    drumGain: 0.88,
    drumFreq: 660,
    drumQ: 0.90,
    lowGain: 0.44,
    lowFreq: 210,
    windGain: 0.28,
    windLP: 270,
    thunderLP: 340,
    thunderGain: 0.72,
    moanFactor: 0.70,
    creakFactor: 1.0,
    rattleFactor: 0.28,
    roomTone: 0.028,
  },
  concrete: {
    // Poured concrete slab (relay0-2, booth, ruin): dull, heavily damped
    rainGain: 0.16,
    hissLP: 480,
    hissGain: 0.14,
    drumGain: 0.34,
    drumFreq: 410,
    drumQ: 0.70,
    lowGain: 0.36,
    lowFreq: 165,
    windGain: 0.18,
    windLP: 190,
    thunderLP: 220,
    thunderGain: 0.55,
    moanFactor: 0.42,
    creakFactor: 0.15,
    rattleFactor: 0.16,
    roomTone: 0.052,
  },
  glass: {
    // Glazed skylight / greenhouse: bright crisp high-frequency tapping
    rainGain: 0.52,
    hissLP: 2450,
    hissGain: 0.78,
    drumGain: 1.18,
    drumFreq: 2100,
    drumQ: 1.35,
    lowGain: 0.38,
    lowFreq: 240,
    windGain: 0.32,
    windLP: 360,
    thunderLP: 620,
    thunderGain: 0.84,
    moanFactor: 0.60,
    creakFactor: 0.20,
    rattleFactor: 0.58,
    roomTone: 0.036,
  },
};

// ---- 2. Outdoor biome & surface profiles ----
export const BIOME_PROFILES = {
  forest: {
    rainSurface: 'leaves',
    hissGain: 0.55, patterGain: 1.32, roarGain: 0.65,
    hissLP: 4800, hissHP: 2050, patterFreq: 1120, patterQ: 0.65, lowFreq: 240,
    windGain: 0.88, windLP: 430,
    rustleGain: 1.00, rustleFreq: 1950,
    howlGain: 0.08, howlFreq: 310,
    insectRate: 1.15,
  },
  meadow: {
    rainSurface: 'grass',
    hissGain: 0.68, patterGain: 1.38, roarGain: 0.78,
    hissLP: 5400, hissHP: 2300, patterFreq: 960, patterQ: 0.60, lowFreq: 255,
    windGain: 1.18, windLP: 520,
    rustleGain: 0.62, rustleFreq: 2400,
    howlGain: 0.12, howlFreq: 270,
    insectRate: 1.25,
  },
  city: {
    rainSurface: 'road',
    hissGain: 1.32, patterGain: 0.82, roarGain: 1.05,
    hissLP: 6800, hissHP: 2950, patterFreq: 1420, patterQ: 0.75, lowFreq: 280,
    windGain: 0.96, windLP: 380,
    rustleGain: 0.18, rustleFreq: 2600,
    howlGain: 0.95, howlFreq: 420,
    insectRate: 0.25,
  },
  road: {
    rainSurface: 'road',
    hissGain: 1.10, patterGain: 1.25, roarGain: 0.86,
    hissLP: 6000, hissHP: 2650, patterFreq: 1240, patterQ: 0.68, lowFreq: 265,
    windGain: 0.94, windLP: 450,
    rustleGain: 0.48, rustleFreq: 2150,
    howlGain: 0.22, howlFreq: 340,
    insectRate: 0.75,
  },
  station: {
    rainSurface: 'road',
    hissGain: 0.96, patterGain: 1.08, roarGain: 0.95,
    hissLP: 5800, hissHP: 2550, patterFreq: 1080, patterQ: 0.65, lowFreq: 260,
    windGain: 1.06, windLP: 410,
    rustleGain: 0.36, rustleFreq: 2250,
    howlGain: 0.32, howlFreq: 360,
    insectRate: 0.85,
  },
  cliff: {
    rainSurface: 'rock',
    hissGain: 0.82, patterGain: 0.92, roarGain: 0.88,
    hissLP: 5600, hissHP: 2400, patterFreq: 1000, patterQ: 0.62, lowFreq: 275,
    windGain: 1.60, windLP: 580,
    rustleGain: 0.22, rustleFreq: 2500,
    howlGain: 0.58, howlFreq: 390,
    insectRate: 0.45,
  },
  coast: {
    rainSurface: 'water',
    hissGain: 1.24, patterGain: 1.18, roarGain: 1.18,
    hissLP: 6600, hissHP: 2850, patterFreq: 1520, patterQ: 0.60, lowFreq: 290,
    windGain: 1.40, windLP: 540,
    rustleGain: 0.12, rustleFreq: 2700,
    howlGain: 0.35, howlFreq: 350,
    insectRate: 0.30,
  },
};

export const SURFACE_RAIN_PROFILES = {
  leaves: { hissMul: 0.78, patterMul: 1.32, roarMul: 0.82, hissLP: 4200, patterFreq: 1120 },
  road:   { hissMul: 1.22, patterMul: 0.92, roarMul: 1.08, hissLP: 6600, patterFreq: 1420 },
  water:  { hissMul: 1.32, patterMul: 1.22, roarMul: 1.18, hissLP: 7200, patterFreq: 1620 },
  metal:  { hissMul: 1.15, patterMul: 1.48, roarMul: 0.95, hissLP: 5800, patterFreq: 1520 },
  grass:  { hissMul: 0.85, patterMul: 1.16, roarMul: 0.88, hissLP: 4600, patterFreq: 940 },
  rock:   { hissMul: 0.95, patterMul: 1.04, roarMul: 0.96, hissLP: 5400, patterFreq: 1080 },
};

export const ROOF_ZONE_PROFILES = {
  canopy:   { rainMul: 0.66, hissLP: 2200, patterBoost: 1.28, windMul: 0.74, thunderLP: 1800, thunderMul: 0.94 },
  overhang: { rainMul: 0.44, hissLP: 1350, patterBoost: 1.08, windMul: 0.62, thunderLP: 1100, thunderMul: 0.86 },
  solid:    { rainMul: 0.32, hissLP: 980,  patterBoost: 0.95, windMul: 0.52, thunderLP: 780,  thunderMul: 0.78 },
};

// ---- 3. Pure helpers (Node.js-testable, zero allocations when out is provided) ----

const roofScratch = { factor: 0, kind: null };
const doorScratch = { openness: 0, doorProximity: 0, hasExteriorDoor: false };

export function resolveRoofZoneKind(mapEnv, player, explicitKind = null) {
  if (explicitKind && ROOF_ZONE_PROFILES[explicitKind]) return explicitKind;
  if (player && Number.isFinite(player.x) && Number.isFinite(player.z)) {
    const { kind } = sampleRoofZones(mapEnv, player.x, player.z, roofScratch);
    if (kind && ROOF_ZONE_PROFILES[kind]) return kind;
  }
  const biome = mapEnv?.biome || 'station';
  return (biome === 'forest' || biome === 'road') ? 'canopy' : 'overhang';
}

export function resolveOutdoorRainSurface({ surface, biome, riverDist, roofZoneKind, roofed = 0 } = {}) {
  return rainSurfaceFor(surface, biome, riverDist, roofZoneKind, roofed);
}

function rainSurfaceFor(surface, biome, riverDist, roofZoneKind, roofed) {
  if (roofed > 0.2 && roofZoneKind === 'canopy') return 'leaves';
  if (Number.isFinite(riverDist) && riverDist < 10) return 'water';
  if (biome === 'coast') return 'water';
  if (surface === 'metal' || surface === 'tin') return 'metal';
  if (surface === 'water') return 'water';
  if (surface === 'leaves') return 'leaves';
  if (surface === 'wet' || surface === 'asphalt' || surface === 'paving' || surface === 'gravel' || surface === 'road') return 'road';
  if (biome === 'forest') return 'leaves';
  if (surface === 'grass' || biome === 'meadow') return 'grass';
  if (surface === 'rock' || biome === 'cliff') return 'rock';
  return BIOME_PROFILES[biome]?.rainSurface || 'road';
}

export function computeOpeningProximity(interiorDesc, localPos, out = null) {
  const res = out || {};
  res.doorDist = Infinity;
  res.doorProx = 0;
  res.doorOpenness = 0;
  res.windowDist = Infinity;
  res.windowProx = 0;
  res.leakRate = 0;
  res.leakPan = 0;
  if (!interiorDesc) return res;

  const hasPos = localPos && Number.isFinite(localPos.x) && Number.isFinite(localPos.z);
  const px = hasPos ? localPos.x : 0;
  const pz = hasPos ? localPos.z : 0;

  if (hasPos) {
    const door = computeDoorwayOpenness(interiorDesc, px, pz, doorScratch);
    if (door.hasExteriorDoor) {
      const dp = interiorDesc.door.pos;
      res.doorDist = Math.hypot(px - dp[0], pz - dp[2]);
      res.doorProx = door.doorProximity;
      res.doorOpenness = door.openness;
    }
  }

  if (hasPos && Array.isArray(interiorDesc.windows) && interiorDesc.windows.length > 0) {
    let minD = Infinity;
    let maxProx = 0;
    for (let i = 0; i < interiorDesc.windows.length; i++) {
      const w = interiorDesc.windows[i];
      if (!w || !Array.isArray(w.pos)) continue;
      const d = Math.hypot(px - w.pos[0], pz - w.pos[2]);
      if (d < minD) minD = d;
      const area = Array.isArray(w.size) ? Math.max(0.5, (w.size[0] || 1) * (w.size[1] || 1)) : 2.5;
      const sizeW = clamp(area / 4.0, 0.65, 1.35);
      const prox = clamp01(smoothstep(5.5, 1.0, d) * sizeW);
      if (prox > maxProx) maxProx = prox;
    }
    res.windowDist = minD;
    res.windowProx = maxProx;
  }

  if (Array.isArray(interiorDesc.leaks) && interiorDesc.leaks.length > 0) {
    let total = 0;
    let bestWeight = 0;
    let bestPan = 0;
    for (let i = 0; i < interiorDesc.leaks.length; i++) {
      const lk = interiorDesc.leaks[i];
      const r = Number.isFinite(lk?.rate) ? Math.max(0, lk.rate) : 0;
      total += r;
      if (hasPos && Array.isArray(lk?.pos)) {
        const dx = lk.pos[0] - px;
        const dz = lk.pos[1] - pz;
        const d = Math.hypot(dx, dz);
        const w = r / (1 + d * 0.25);
        if (w > bestWeight) {
          bestWeight = w;
          bestPan = clamp(dx / 5.5, -0.75, 0.75);
        }
      }
    }
    res.leakRate = total;
    res.leakPan = bestPan;
  }

  return res;
}

// ENV already includes the doorway contribution from interior mood. The local
// aperture also works for standalone queries, without counting the door twice.
export function computeEffectiveOpenness(proximity = {}, envOpenness = proximity.envOpenness ?? 0.2) {
  const door = proximity.doorOpenness ?? (envOpenness + (1 - envOpenness) * (proximity.doorProx ?? 0) * 0.68);
  const base = clamp01(Math.max(envOpenness, door));
  return clamp01(base + (1 - base) * (proximity.windowProx ?? 0) * 0.24);
}

// Smooth exponential ramp completing ~95% of a step in `rampSec` (default 0.8 s)
export function stepOpennessRamp(current, target, dt, rampSec = OPENNESS_RAMP_SEC) {
  if (!Number.isFinite(dt) || dt <= 0) return clamp01(current);
  const tau = Math.max(0.01, rampSec / 3);
  const k = 1 - Math.exp(-dt / tau);
  return clamp01(current + (clamp01(target) - current) * k);
}

// Master mix ducking so radio / broadcast / story / music stay clear
export function computeDucking({ radio = false, broadcast = false, story = false, music = false, cine = false, encounter = false } = {}, out = null) {
  const res = out || { gain: 1, lp: 18000 };
  let gain = 1;
  let lp = 18000;
  if (radio || broadcast) {
    gain = Math.min(gain, 0.28);
    lp = Math.min(lp, 1400);
  }
  if (cine) {
    gain = Math.min(gain, 0.35);
    lp = Math.min(lp, 2600);
  }
  // The isolated encounter begins with a deliberate near-silence. No
  // other cinematic is changed; the standard release ramp restores nature.
  if (encounter) {
    gain = Math.min(gain, 0.035);
    lp = Math.min(lp, 1250);
  }
  if (story || music) {
    gain = Math.min(gain, 0.55);
    lp = Math.min(lp, 4200);
  }
  res.gain = gain;
  res.lp = lp;
  return res;
}

export function stepDucking(current, target, dt, attackSec = DUCK_ATTACK_SEC, releaseSec = DUCK_RELEASE_SEC) {
  if (!Number.isFinite(dt) || dt <= 0) return current;
  const dur = target < current ? attackSec : releaseSec;
  const tau = Math.max(0.01, dur / 3);
  const k = 1 - Math.exp(-dt / tau);
  return current + (target - current) * k;
}

// Distance-delayed, wall low-passed thunder parameters
export function computeThunderParams({
  dist,
  distanceKm,
  outdoors = true,
  roofKind = 'concrete',
  openness = 0,
  roofed = 0,
  roofZoneKind = 'overhang',
} = {}) {
  let km;
  let normDist;
  if (Number.isFinite(distanceKm)) {
    km = Math.max(0.05, distanceKm);
    normDist = clamp01((km - 0.08) / 1.65);
  } else {
    normDist = clamp01(Number.isFinite(dist) ? dist : 0.5);
    km = 0.08 + normDist * 1.65;
  }
  const delaySec = (km * 1000) / SPEED_OF_SOUND_MPS;
  const near = 1 - normDist;

  let wallLP = 4200;
  let wallGain = 1.0;
  if (!outdoors) {
    const rp = ROOF_PROFILES[roofKind] || ROOF_PROFILES.concrete;
    const op = clamp01(openness);
    wallLP = logLerp(rp.thunderLP, 4200, op);
    wallGain = lerp(rp.thunderGain, 1.0, op);
  } else if (roofed > 0.001) {
    const rz = ROOF_ZONE_PROFILES[roofZoneKind] || ROOF_ZONE_PROFILES.overhang;
    const rf = clamp01(roofed);
    wallLP = logLerp(4200, rz.thunderLP, rf);
    wallGain = lerp(1.0, rz.thunderMul, rf);
  }

  return {
    distanceKm: km,
    dist: normDist,
    delaySec,
    crackGain: normDist < 0.38 ? 0.50 * near : 0,
    crackFreqStart: 3800 * (0.55 + 0.45 * near),
    crackFreqEnd: 460,
    rumbleGain: 0.18 + 0.52 * near,
    rumbleFreqStart: 200 + 820 * near,
    rumbleFreqEnd: 48 + 18 * near,
    durationSec: 2.6 + 2.4 * normDist,
    wallLP,
    wallGain,
  };
}

const _proxScratch = { doorDist: Infinity, doorProx: 0, doorOpenness: 0, windowDist: Infinity, windowProx: 0, leakRate: 0, leakPan: 0 };
const _duckScratch = { gain: 1, lp: 18000 };

export function createMixState() {
  return {
    indoors: false,
    biome: 'station',
    rainSurface: 'road',
    roofKind: null,
    roofZoneKind: null,
    roofed: 0,
    doorDist: Infinity,
    doorProx: 0,
    windowDist: Infinity,
    windowProx: 0,
    targetOpenness: 1,
    openness: 1,
    rainHissGain: 0,
    rainHissLP: 5800,
    rainHissHP: 2550,
    rainBodyGain: 0,
    rainBodyFreq: 1080,
    rainBodyQ: 0.65,
    rainLowGain: 0,
    rainLowLP: 260,
    windBodyGain: 0,
    windBodyLP: 410,
    windRustleGain: 0,
    windRustleFreq: 2250,
    windMoanGain: 0,
    windMoanFreq: 340,
    windMoanQ: 5.5,
    thunderGain: 1,
    thunderLP: 4200,
    roomToneGain: 0,
    riverGain: 0,
    surfGain: 0,
    cityGain: 0,
    mastHumGain: 0,
    dripRate: 0,
    leakPan: 0,
    creakRate: 0,
    rattleRate: 0,
    cricketRate: 0,
    duckGain: 1,
    duckLP: 18000,
  };
}

/**
 * Pure per-frame acoustic mix computation.
 * Reads ENV and MAP_ENV (never mutates them). Pass `out` to avoid allocations.
 */
export function computeAudioMix(params = {}, out = null) {
  const m = out || createMixState();
  const env = params.env || {};
  const wx = env.wx || {};
  const wind = env.wind || {};
  const exp = env.exposure || {};
  const mapId = Number.isFinite(params.map) ? params.map : 0;
  const mapEnv = params.mapEnv || getMapEnv(mapId);
  const biome = mapEnv?.biome || 'station';
  const bp = BIOME_PROFILES[biome] || BIOME_PROFILES.station;

  const rain = clamp01(wx.rain ?? 0);
  const wet = clamp01(wx.wet ?? 0);
  const storm = clamp01(wx.storm ?? 0);
  const windSpeed = Math.max(0, wind.speed ?? 1);
  const gust = clamp01(wind.gust ?? 0);
  const windNorm = Math.min(2.6, windSpeed);
  const windEnv = (0.55 + 0.45 * Math.min(2.2, windNorm)) * (0.88 + 0.24 * gust);

  const indoors = Boolean(env.interior);
  const interiorDesc = indoors
    ? (params.interiorDesc || getInteriorEnv(mapId, env.interior?.id))
    : null;
  const roofKind = indoors
    ? (env.interior.roofKind || interiorDesc?.roofKind || 'concrete')
    : null;

  const air = params.air || null;
  const airShelterRoofed = air && Number.isFinite(air.shelter) ? clamp01(1 - air.shelter) : 0;
  // A clearing has zero roof cover even in maps with a sheltered default air mix.
  const roofed = indoors ? 1 : clamp01(exp.roofed ?? airShelterRoofed);
  const roofZoneKind = !indoors && roofed > 0.001
    ? resolveRoofZoneKind(mapEnv, params.player, params.roofZoneKind || null)
    : null;

  const rainSurface = rainSurfaceFor(params.surface, biome, params.riverDist, roofZoneKind, indoors ? 0 : roofed);
  const sp = SURFACE_RAIN_PROFILES[rainSurface] || SURFACE_RAIN_PROFILES.road;

  // Base outdoor targets (unroofed exterior air, used both outdoors and as doorway crossfade target)
  const airHiss = air && Number.isFinite(air.hiss) ? air.hiss : 1;
  const airPatter = air && Number.isFinite(air.patter) ? air.patter : 1;
  const airRoar = air && Number.isFinite(air.roar) ? air.roar : 1;
  const airWind = air && Number.isFinite(air.wind) ? air.wind : 1;

  const outHissGain = 0.045 * rain * bp.hissGain * sp.hissMul * (0.65 + 0.35 * airHiss);
  const outBodyGain = 0.052 * rain * bp.patterGain * sp.patterMul * (0.65 + 0.35 * airPatter);
  const outLowGain = 0.070 * rain * rain * bp.roarGain * sp.roarMul * (0.65 + 0.35 * airRoar);
  const outHissLP = logLerp(bp.hissLP, sp.hissLP, 0.5);
  const outHissHP = bp.hissHP;
  const outBodyFreq = logLerp(bp.patterFreq, sp.patterFreq, 0.5);
  const outBodyQ = bp.patterQ;
  const outLowLP = bp.lowFreq;

  const outWindGain = 0.105 * windEnv * bp.windGain * (0.65 + 0.35 * airWind);
  const outWindLP = bp.windLP * (0.82 + 0.36 * gust + 0.14 * Math.min(2, windSpeed));
  const outRustleGain = (0.012 + 0.048 * Math.min(1.5, windNorm * 0.55) * (0.65 + 0.55 * gust)) * bp.rustleGain * (1 - rain * 0.25);
  const outHowlGain = Math.max(0, windNorm - 0.85) * 0.022 * bp.howlGain * (0.55 + 0.75 * gust);
  const outHowlFreq = bp.howlFreq * (0.85 + 0.40 * gust);

  m.indoors = indoors;
  m.biome = biome;
  m.rainSurface = rainSurface;
  m.roofKind = roofKind;
  m.roofZoneKind = roofZoneKind;
  m.roofed = roofed;

  if (indoors) {
    const prox = params.proximity || computeOpeningProximity(interiorDesc, params.localPos, _proxScratch);
    m.doorDist = prox.doorDist;
    m.doorProx = prox.doorProx;
    m.windowDist = prox.windowDist;
    m.windowProx = prox.windowProx;

    const envOp = Number.isFinite(env.interior.openness)
      ? env.interior.openness
      : (interiorDesc?.baseOpenness ?? 0.2);
    const targetOp = computeEffectiveOpenness(prox, envOp);
    const op = Number.isFinite(params.opennessOverride) ? clamp01(params.opennessOverride) : targetOp;
    m.targetOpenness = targetOp;
    m.openness = op;

    const rp = ROOF_PROFILES[roofKind] || ROOF_PROFILES.concrete;
    const inHissGain = 0.045 * rain * rp.rainGain * rp.hissGain;
    const inBodyGain = 0.055 * rain * rp.rainGain * rp.drumGain;
    const inLowGain = 0.070 * rain * rain * rp.lowGain;
    const inWindGain = 0.105 * windEnv * rp.windGain;

    // Crossfade indoor room acoustics smoothly toward outdoor sound by openness (0..1)
    m.rainHissGain = lerp(inHissGain, outHissGain, op);
    m.rainHissLP = logLerp(rp.hissLP, outHissLP, op);
    m.rainHissHP = logLerp(220, outHissHP, op * op);
    m.rainBodyGain = lerp(inBodyGain, outBodyGain, op);
    m.rainBodyFreq = logLerp(rp.drumFreq, outBodyFreq, op);
    m.rainBodyQ = lerp(rp.drumQ, outBodyQ, op);
    m.rainLowGain = lerp(inLowGain, outLowGain, op);
    m.rainLowLP = logLerp(rp.lowFreq, outLowLP, op);

    m.windBodyGain = lerp(inWindGain, outWindGain, op);
    m.windBodyLP = logLerp(rp.windLP, outWindLP, op);
    m.windRustleGain = outRustleGain * op * 0.85;
    m.windRustleFreq = bp.rustleFreq;

    // Wind moaning through door/window cracks & roof seams
    const gapCurve = 0.35 + 0.65 * Math.sin(op * Math.PI * 0.85 + 0.15);
    const moanDrive = Math.max(0, windNorm - 0.65) * 0.55 + storm * 0.55;
    m.windMoanGain = clamp(0.024 * moanDrive * rp.moanFactor * gapCurve * (0.65 + 0.55 * gust), 0, 0.065);
    m.windMoanFreq = 250 + 220 * gust + 70 * op;
    m.windMoanQ = lerp(6.8, 3.8, op);

    m.thunderLP = logLerp(rp.thunderLP, 4200, op);
    m.thunderGain = lerp(rp.thunderGain, 1.0, op);

    m.roomToneGain = rp.roomTone * (1 - op * 0.72);
    m.dripRate = wet > 0.25 ? prox.leakRate * clamp01((wet - 0.25) / 0.75) * 1.15 : 0;
    m.leakPan = prox.leakPan;
    m.creakRate = windSpeed > 1.05 ? rp.creakFactor * (0.12 + 0.45 * storm + 0.35 * gust) * Math.min(1.6, (windSpeed - 0.9) * 0.6) : 0;
    m.rattleRate = (storm > 0.25 || (windSpeed > 1.8 && gust > 0.45))
      ? rp.rattleFactor * (0.35 * storm + 0.55 * gust) * clamp01((windSpeed - 1.1) / 1.8)
      : 0;
    m.cricketRate = 0;
  } else {
    m.doorDist = Infinity;
    m.doorProx = 0;
    m.windowDist = Infinity;
    m.windowProx = 0;
    m.targetOpenness = 1;
    m.openness = 1;

    if (roofed > 0.001 && roofZoneKind) {
      const rz = ROOF_ZONE_PROFILES[roofZoneKind] || ROOF_ZONE_PROFILES.overhang;
      m.rainHissGain = outHissGain * lerp(1, rz.rainMul * 0.85, roofed);
      m.rainHissLP = logLerp(outHissLP, rz.hissLP, roofed);
      m.rainHissHP = logLerp(outHissHP, 1400, roofed * 0.65);
      m.rainBodyGain = outBodyGain * lerp(1, rz.rainMul * rz.patterBoost, roofed);
      m.rainBodyFreq = outBodyFreq;
      m.rainBodyQ = outBodyQ;
      m.rainLowGain = outLowGain * lerp(1, rz.rainMul, roofed);
      m.rainLowLP = logLerp(outLowLP, 210, roofed * 0.5);

      m.windBodyGain = outWindGain * lerp(1, rz.windMul, roofed);
      m.windBodyLP = logLerp(outWindLP, 320, roofed * 0.45);
      m.windRustleGain = outRustleGain * lerp(1, roofZoneKind === 'canopy' ? 1.15 : rz.windMul, roofed);
      m.windRustleFreq = bp.rustleFreq;
      m.windMoanGain = outHowlGain * lerp(1, rz.windMul, roofed);
      m.windMoanFreq = outHowlFreq;
      m.windMoanQ = 4.2;

      m.thunderLP = logLerp(4200, rz.thunderLP, roofed);
      m.thunderGain = lerp(1.0, rz.thunderMul, roofed);
    } else {
      m.rainHissGain = outHissGain;
      m.rainHissLP = outHissLP;
      m.rainHissHP = outHissHP;
      m.rainBodyGain = outBodyGain;
      m.rainBodyFreq = outBodyFreq;
      m.rainBodyQ = outBodyQ;
      m.rainLowGain = outLowGain;
      m.rainLowLP = outLowLP;

      m.windBodyGain = outWindGain;
      m.windBodyLP = outWindLP;
      m.windRustleGain = outRustleGain;
      m.windRustleFreq = bp.rustleFreq;
      m.windMoanGain = outHowlGain;
      m.windMoanFreq = outHowlFreq;
      m.windMoanQ = 4.2;

      m.thunderLP = 4200;
      m.thunderGain = 1.0;
    }

    m.roomToneGain = 0;
    m.dripRate = 0;
    m.leakPan = 0;
    m.creakRate = 0;
    m.rattleRate = 0;

    const urban = clamp01(params.cityUrban ?? 0);
    const bioRate = biome === 'city' ? (0.1 + 1.8 * (1 - urban)) : bp.insectRate;
    m.cricketRate = bioRate * Math.max(0, 1 - rain * 1.8);
  }

  // These sources describe real locations rather than map-wide generic loops.
  sampleSiteBeds(params,m,mapId,windNorm,storm);

  // Ducking target
  const dk = computeDucking(params.duck || {}, _duckScratch);
  m.duckGain = dk.gain;
  m.duckLP = dk.lp;

  return m;
}

// ---- 4. Live Web Audio Ambience Engine (all nodes created once & reused) ----

function makeNoiseBuffer(AC, secs, brown) {
  const len = Math.max(1, Math.floor(AC.sampleRate * secs));
  const buf = AC.createBuffer(1, len, AC.sampleRate);
  const d = buf.getChannelData(0);
  let l = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (brown) {
      l = (l + 0.02 * w) / 1.02;
      d[i] = l * 3.5;
    } else {
      d[i] = w;
    }
  }
  // Short loop crossfade at edges so looping never clicks
  const fade = Math.min(len >> 2, Math.floor(AC.sampleRate * 0.05));
  for (let i = 0; i < fade; i++) {
    const k = i / fade;
    d[i] *= k;
    d[len - 1 - i] *= k;
  }
  return buf;
}

function rampParam(param, value, now, tau) {
  if (!param || !Number.isFinite(value)) return;
  param.setTargetAtTime(value, now, tau);
}

/**
 * Creates the persistent Web Audio environment ambience controller.
 * All audio nodes are created ONCE here and reused for the lifetime of the AudioContext.
 * @param {object} opts { ac: AudioContext, amb: GainNode, radio?: GainNode }
 */
export function createAmbience({ ac: AC, amb, radio = null }) {
  const whiteBuf = makeNoiseBuffer(AC, 4, false);
  const brownBuf = makeNoiseBuffer(AC, 6, true);

  // Ducking master stage for all environmental ambience (leaves radio/music/story clear)
  const duckLP = AC.createBiquadFilter();
  duckLP.type = 'lowpass';
  duckLP.frequency.value = 18000;
  duckLP.Q.value = 0.7;

  const duckGain = AC.createGain();
  duckGain.gain.value = 0; // fades in smoothly once active (stays silent on title screen)
  duckLP.connect(duckGain);
  duckGain.connect(amb);
  // Contextual withdrawal independent of radio ducking. Keep low weather,
  // physical drips, thunder, footsteps and speech outside these stages.
  const withdrawalAirLP=AC.createBiquadFilter();withdrawalAirLP.type='lowpass';withdrawalAirLP.frequency.value=18000;withdrawalAirLP.Q.value=.7;
  const withdrawalAir=AC.createGain(),withdrawalNature=AC.createGain(),withdrawalPresence=AC.createGain();
  withdrawalAir.gain.value=withdrawalNature.gain.value=withdrawalPresence.gain.value=1;
  withdrawalAirLP.connect(withdrawalAir);withdrawalAir.connect(duckLP);withdrawalNature.connect(duckLP);withdrawalPresence.connect(duckLP);
  const director=createWithdrawalDirector(),wdMix=withdrawalMix(0);let wdWeight=0;
  const microlife = createMicrolifeAudio(AC, duckLP, withdrawalNature);

  const mkLoop = (buf, type, freq, Q = 0.7, dest = duckLP) => {
    const src = AC.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const fl = AC.createBiquadFilter();
    fl.type = type;
    fl.frequency.value = freq;
    fl.Q.value = Q;
    const g = AC.createGain();
    g.gain.value = 0;
    src.connect(fl);
    fl.connect(g);
    g.connect(dest);
    src.start(0, Math.random() * buf.duration);
    return { src, fl, g };
  };

  // Rain hiss: HP -> LP -> Gain (allows both high-pass air and wall/roof low-pass muffling)
  const rainHissSrc = AC.createBufferSource();
  rainHissSrc.buffer = whiteBuf;
  rainHissSrc.loop = true;
  const rainHissHP = AC.createBiquadFilter();
  rainHissHP.type = 'highpass';
  rainHissHP.frequency.value = 2550;
  const rainHissLP = AC.createBiquadFilter();
  rainHissLP.type = 'lowpass';
  rainHissLP.frequency.value = 5800;
  const rainHissGain = AC.createGain();
  rainHissGain.gain.value = 0;
  rainHissSrc.connect(rainHissHP);
  rainHissHP.connect(rainHissLP);
  rainHissLP.connect(rainHissGain);
  rainHissGain.connect(withdrawalAirLP);
  rainHissSrc.start(0, Math.random() * whiteBuf.duration);

  const rainBody = mkLoop(whiteBuf, 'bandpass', 1080, 0.65);
  const rainLow = mkLoop(brownBuf, 'lowpass', 260, 0.7);

  // Wind layers: body + foliage rustle + resonant gap moan / canyon howl
  const windBody = mkLoop(brownBuf, 'lowpass', 410, 0.7);
  const windRustle = mkLoop(whiteBuf, 'bandpass', 2250, 0.85, withdrawalAirLP);
  const windMoan = mkLoop(whiteBuf, 'bandpass', 340, 5.5, withdrawalAirLP);

  // Location & room beds
  const roomTone = mkLoop(brownBuf, 'lowpass', 120, 0.7, withdrawalPresence);
  // Filtered white-noise water texture is audible on small speakers, unlike
  // sub-bass alone. Two independently modulated surf layers suggest shore wash.
  const riverBed = mkLoop(whiteBuf, 'bandpass', 1250, .65, withdrawalPresence);
  const cityBed = mkLoop(brownBuf, 'bandpass', 220, .78, withdrawalAirLP);
  const surfBody = mkLoop(brownBuf, 'lowpass', 520, .72, withdrawalPresence);
  const surfFoam = mkLoop(whiteBuf, 'bandpass', 1850, .65, withdrawalPresence);

  // Station relay mast hum (50 / 100 / 150 Hz)
  const mastHum = AC.createGain();
  mastHum.gain.value = 0;
  mastHum.connect(withdrawalPresence);
  [50, 100, 150, 250].forEach((f, i) => {
    const o = AC.createOscillator();
    o.type = i ? 'sine' : 'sawtooth';
    o.frequency.value = f;
    const g = AC.createGain();
    g.gain.value = [0.075, 0.075, 0.045, 0.018][i];
    o.connect(g);
    g.connect(mastHum);
    o.start();
  });

  // Radio static bed (routed to radio bus so it is never ducked by ambience ducking)
  let statGain = null;
  if (radio) {
    const ns = AC.createBufferSource();
    ns.buffer = whiteBuf;
    ns.loop = true;
    const bp = AC.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2400;
    bp.Q.value = 0.7;
    statGain = AC.createGain();
    statGain.gain.value = 0;
    ns.connect(bp);
    bp.connect(statGain);
    statGain.connect(radio);
    ns.start(0, Math.random() * whiteBuf.duration);
  }

  // Persistent wall-filtered thunder bus + 3 reusable thunder noise voices
  const thunderWallLP = AC.createBiquadFilter();
  thunderWallLP.type = 'lowpass';
  thunderWallLP.frequency.value = 4200;
  thunderWallLP.Q.value = 0.7;
  const thunderWallGain = AC.createGain();
  thunderWallGain.gain.value = 1;
  thunderWallLP.connect(thunderWallGain);
  thunderWallGain.connect(duckLP);

  const thunderVoices = [];
  for (let i = 0; i < 3; i++) {
    const src = AC.createBufferSource();
    src.buffer = i === 0 ? whiteBuf : brownBuf;
    src.loop = true;
    src.playbackRate.value = i === 0 ? 0.95 : (0.65 + i * 0.14);
    const lp = AC.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 200;
    const g = AC.createGain();
    g.gain.value = 0;
    let outNode = g;
    let pan = null;
    if (AC.createStereoPanner) {
      pan = AC.createStereoPanner();
      pan.pan.value = 0;
      g.connect(pan);
      outNode = pan;
    }
    src.connect(lp);
    lp.connect(g);
    outNode.connect(thunderWallLP);
    src.start(0, Math.random() * src.buffer.duration);
    thunderVoices.push({ src, lp, g, pan });
  }

  // Reusable indoor leak drip voice (zero per-event allocations)
  const dripOsc = AC.createOscillator();
  dripOsc.type = 'sine';
  dripOsc.frequency.value = 1100;
  const dripGain = AC.createGain();
  dripGain.gain.value = 0;
  let dripPan = null;
  dripOsc.connect(dripGain);
  if (AC.createStereoPanner) {
    dripPan = AC.createStereoPanner();
    dripGain.connect(dripPan);
    dripPan.connect(duckLP);
  } else {
    dripGain.connect(duckLP);
  }
  dripOsc.start();

  // Reusable structural creak voice (zero per-event allocations)
  const creakOsc = AC.createOscillator();
  creakOsc.type = 'sawtooth';
  creakOsc.frequency.value = 240;
  const creakFilter = AC.createBiquadFilter();
  creakFilter.type = 'bandpass';
  creakFilter.frequency.value = 780;
  creakFilter.Q.value = 6.5;
  const creakGain = AC.createGain();
  creakGain.gain.value = 0;
  creakOsc.connect(creakFilter);
  creakFilter.connect(creakGain);
  creakGain.connect(duckLP);
  creakOsc.start();

  // Reusable storm loose-panel rattle voice (zero per-event allocations)
  const rattleSrc = AC.createBufferSource();
  rattleSrc.buffer = whiteBuf;
  rattleSrc.loop = true;
  const rattleFilter = AC.createBiquadFilter();
  rattleFilter.type = 'bandpass';
  rattleFilter.frequency.value = 1750;
  rattleFilter.Q.value = 4.2;
  const rattleGain = AC.createGain();
  rattleGain.gain.value = 0;
  rattleSrc.connect(rattleFilter);
  rattleFilter.connect(rattleGain);
  rattleGain.connect(duckLP);
  rattleSrc.start(0, Math.random() * whiteBuf.duration);

  // Reusable outdoor insect/cricket chirp voice (zero per-event allocations)
  const cricketOsc = AC.createOscillator();
  cricketOsc.type = 'sine';
  cricketOsc.frequency.value = 4500;
  const cricketGain = AC.createGain();
  cricketGain.gain.value = 0;
  cricketOsc.connect(cricketGain);
  cricketGain.connect(withdrawalNature);
  cricketOsc.start();
  // Single persistent cave impact voice with short damped feed-forward stone reflections.
  const caveBus=AC.createGain();caveBus.gain.value=0;caveBus.connect(duckLP);
  const caveHit=AC.createGain();caveHit.gain.value=1;
  const cavePan=AC.createStereoPanner?AC.createStereoPanner():null;
  if(cavePan){caveHit.connect(cavePan);cavePan.connect(caveBus);}else caveHit.connect(caveBus);
  const caveNoise=mkLoop(whiteBuf,'bandpass',1900,1.4,caveHit);
  const cavePlop=AC.createOscillator();cavePlop.type='sine';cavePlop.frequency.value=520;
  const cavePlopGain=AC.createGain();cavePlopGain.gain.value=0;cavePlop.connect(cavePlopGain);cavePlopGain.connect(caveHit);cavePlop.start();
  const caveTaps=[];
  if(typeof AC.createDelay==='function')for(const [seconds,level,cutoff] of [[.063,.24,1280],[.167,.12,920]]){
    const delay=AC.createDelay(.3);delay.delayTime.value=seconds;
    const lp=AC.createBiquadFilter();lp.type='lowpass';lp.frequency.value=cutoff;lp.Q.value=.65;
    const g=AC.createGain();g.gain.value=0;caveHit.connect(delay);delay.connect(lp);lp.connect(g);g.connect(caveBus);caveTaps.push({g,level});
  }
  // A low dragging scrape from a briefly glimpsed body. Separate pan and
  // envelope from ordinary water drips; stays on the cave/ambient bus.
  const slitherPan=AC.createStereoPanner?AC.createStereoPanner():null;
  if(slitherPan)slitherPan.connect(caveBus);
  const slither=mkLoop(whiteBuf,'bandpass',260,.88,slitherPan||caveBus);
  function triggerCaveSlither(a){
    if(!active||AC.state!=='running')return;
    try{const now=AC.currentTime,lv=Math.max(.0001,Math.min(.023,(a?.gain||0)*.033)),g=slither.g.gain;
      if(slitherPan)slitherPan.pan.setValueAtTime(Math.max(-.82,Math.min(.82,a?.pan||0)),now);
      slither.fl.frequency.setValueAtTime(220,now);slither.fl.frequency.exponentialRampToValueAtTime(510,now+.55);slither.fl.frequency.exponentialRampToValueAtTime(180,now+1.6);
      g.cancelScheduledValues(now);g.setValueAtTime(.0001,now);g.linearRampToValueAtTime(lv*.48,now+.28);g.linearRampToValueAtTime(lv,now+.59);g.linearRampToValueAtTime(lv*.42,now+.92);g.linearRampToValueAtTime(lv*.64,now+1.13);g.exponentialRampToValueAtTime(.0001,now+1.85);g.setValueAtTime(0,now+1.86);
    }catch{/* optional audio */}
  }
  const caveAcoustic={};const caveDropClock=createCaveDropClock();
  function triggerCaveDrop(now,a){
    try{
      if(cavePan)cavePan.pan.setValueAtTime(a.pan,now);
      const lv=a.gain*(.82+Math.random()*.32),f=510+Math.random()*250;
      cavePlop.frequency.cancelScheduledValues(now);cavePlop.frequency.setValueAtTime(f,now);cavePlop.frequency.exponentialRampToValueAtTime(f*.47,now+.055);
      const pl=cavePlopGain.gain;pl.cancelScheduledValues(now);pl.setValueAtTime(.0001,now);pl.linearRampToValueAtTime(Math.max(.0002,lv*.68),now+.006);pl.exponentialRampToValueAtTime(.0001,now+.135);pl.setValueAtTime(0,now+.145);
      caveNoise.fl.frequency.setValueAtTime(1600+Math.random()*900,now);
      const ns=caveNoise.g.gain;ns.cancelScheduledValues(now);ns.setValueAtTime(.0001,now);ns.linearRampToValueAtTime(Math.max(.0002,lv*.47),now+.003);ns.exponentialRampToValueAtTime(.0001,now+.048);ns.setValueAtTime(0,now+.055);
      for(const tap of caveTaps)tap.g.gain.setTargetAtTime(a.tail*tap.level,now,.012);
    }catch{/* optional audio */}
  }

  // Mutable controller state (zero per-frame allocations)
  let active = false;
  let smoothOpenness = 1;
  let smoothDuckGain = 1;
  let smoothDuckLP = 18000;
  let lastIndoors = false;
  let lastRoofKind = 'concrete';
  let lastRoofed = 0;
  let lastRoofZoneKind = 'overhang';
  let nextDripAt = 0;
  let nextCreakAt = 0;
  let nextRattleAt = 0;
  let nextCricketAt = 0;
  const mixState = createMixState();
  const localPosScratch = { x: 0, z: 0 };
  const exitInteriorScratch = { id: null, roofKind: 'concrete', openness: 1 };
  const exitEnvScratch = { wx: null, wind: null, exposure: null, interior: exitInteriorScratch };
  const mixParamsScratch = {
    env: null, map: 0, mapEnv: null, player: null, interiorDesc: null, localPos: null, proximity: null,
    surface: null, air: null, riverDist: 999, cityUrban: 0, mastDist: 999,
    opennessOverride: 1, duck: null,
  };

  function triggerDrip(now, pan = 0) {
    try {
      const f = 920 + Math.random() * 680;
      if (dripPan) dripPan.pan.setValueAtTime(clamp(pan + (Math.random() - 0.5) * 0.25, -0.85, 0.85), now);
      dripOsc.frequency.cancelScheduledValues(now);
      dripOsc.frequency.setValueAtTime(f, now);
      dripOsc.frequency.exponentialRampToValueAtTime(f * 1.88, now + 0.055);
      dripGain.gain.cancelScheduledValues(now);
      dripGain.gain.setValueAtTime(0.0001, now);
      dripGain.gain.linearRampToValueAtTime(0.013, now + 0.006);
      dripGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      dripGain.gain.setValueAtTime(0, now + 0.17);
    } catch { /* audio optional */ }
  }

  function triggerCreak(now, intensity = 0.6) {
    try {
      const f0 = 210 + Math.random() * 110;
      const len = 0.34 + Math.random() * 0.28;
      const peak = 0.009 * clamp(intensity, 0.25, 1.2);
      creakOsc.frequency.cancelScheduledValues(now);
      creakOsc.frequency.setValueAtTime(f0, now);
      creakOsc.frequency.linearRampToValueAtTime(f0 * (0.68 + Math.random() * 0.14), now + len);
      creakFilter.frequency.setValueAtTime(640 + Math.random() * 420, now);
      creakGain.gain.cancelScheduledValues(now);
      creakGain.gain.setValueAtTime(0.0001, now);
      creakGain.gain.linearRampToValueAtTime(peak, now + len * 0.28);
      creakGain.gain.exponentialRampToValueAtTime(0.0001, now + len);
      creakGain.gain.setValueAtTime(0, now + len + 0.015);
    } catch { /* audio optional */ }
  }

  function triggerRattle(now, roofKind = 'tin', intensity = 0.7) {
    try {
      const hits = 3 + (Math.random() * 4 | 0);
      const baseFreq = roofKind === 'glass' ? 2400 : roofKind === 'tin' ? 1650 : 950;
      const peak = 0.016 * clamp(intensity, 0.2, 1.2);
      rattleFilter.frequency.setValueAtTime(baseFreq * (0.85 + Math.random() * 0.3), now);
      rattleGain.gain.cancelScheduledValues(now);
      rattleGain.gain.setValueAtTime(0, now);
      let cursor = now;
      for (let i = 0; i < hits; i++) {
        const step = 0.045 + Math.random() * 0.045;
        const amp = peak * (0.55 + Math.random() * 0.45);
        rattleGain.gain.linearRampToValueAtTime(amp, cursor + 0.008);
        rattleGain.gain.exponentialRampToValueAtTime(0.0002, cursor + step);
        cursor += step + 0.01;
      }
      rattleGain.gain.setValueAtTime(0, cursor + 0.01);
    } catch { /* audio optional */ }
  }

  function triggerCricket(now) {
    try {
      const f = 4300 + Math.random() * 700;
      const n = 2 + (Math.random() * 3 | 0);
      cricketOsc.frequency.setValueAtTime(f, now);
      cricketGain.gain.cancelScheduledValues(now);
      cricketGain.gain.setValueAtTime(0, now);
      for (let i = 0; i < n; i++) {
        const t0 = now + i * 0.07;
        cricketGain.gain.linearRampToValueAtTime(0.011, t0 + 0.005);
        cricketGain.gain.setValueAtTime(0.011, t0 + 0.032);
        cricketGain.gain.linearRampToValueAtTime(0, t0 + 0.04);
      }
    } catch { /* audio optional */ }
  }

  function scheduleThunderVoice(voice, at, peak, f0, f1, len, rise, panVal) {
    if (voice.pan) voice.pan.pan.setValueAtTime(panVal, at);
    voice.lp.frequency.cancelScheduledValues(at);
    voice.lp.frequency.setValueAtTime(Math.max(40, f0), at);
    voice.lp.frequency.exponentialRampToValueAtTime(Math.max(35, f1), at + len);
    voice.g.gain.cancelScheduledValues(at);
    voice.g.gain.setValueAtTime(0.0001, at);
    voice.g.gain.linearRampToValueAtTime(Math.max(0.0002, peak), at + Math.max(0.01, rise));
    voice.g.gain.exponentialRampToValueAtTime(0.0002, at + len);
    voice.g.gain.setValueAtTime(0, at + len + 0.04);
  }

  function triggerThunder(delay, dist) {
    if (!active || !AC) return;
    try {
      const tp = computeThunderParams({
        dist,
        outdoors: !lastIndoors,
        roofKind: lastRoofKind,
        openness: smoothOpenness,
        roofed: lastRoofed,
        roofZoneKind: lastRoofZoneKind,
      });
      const wait = Number.isFinite(delay) ? Math.max(0, delay) : tp.delaySec;
      const t0 = AC.currentTime + wait;
      const panVal = (Math.random() * 2 - 1) * (0.35 + 0.4 * tp.dist);

      if (tp.crackGain > 0.001) {
        scheduleThunderVoice(thunderVoices[0], t0, tp.crackGain, tp.crackFreqStart, tp.crackFreqEnd, 0.65, 0.014, panVal);
      }
      scheduleThunderVoice(thunderVoices[1], t0, tp.rumbleGain, tp.rumbleFreqStart, tp.rumbleFreqEnd, tp.durationSec, 0.08 + 0.65 * tp.dist, panVal * 0.7);
      const rollAt = t0 + 0.55 + Math.random() * 0.6;
      const rollPeak = (0.10 + 0.22 * (1 - tp.dist)) * (0.55 + 0.45 * Math.random());
      scheduleThunderVoice(thunderVoices[2], rollAt, rollPeak, 140 + 200 * (1 - tp.dist), 42, 1.8 + Math.random() * 1.6, 0.28, -panVal * 0.5);
    } catch { /* audio optional */ }
  }

  function setRadioStatic(level) {
    if (!statGain || !AC) return;
    rampParam(statGain.gain, Math.max(0, level || 0), AC.currentTime, 0.04);
  }

  function applyWithdrawal(w,now,tau=.10){
    wdWeight=w;withdrawalMix(w,wdMix);
    rampParam(withdrawalNature.gain,wdMix.nature,now,tau);
    rampParam(withdrawalAir.gain,wdMix.air,now,tau);
    rampParam(withdrawalAirLP.frequency,wdMix.airLP,now,tau);
    rampParam(withdrawalPresence.gain,wdMix.presence,now,tau);
  }
  function clearWithdrawal(){director.clear();applyWithdrawal(0,AC.currentTime,.15);}
  function cueWithdrawal(name,at,scope){return active&&director.cue(name,at,scope);}
  function setActive(on) {
    active = !!on;
    if (!AC) return;
    const now = AC.currentTime;
    if (!active) {
      clearWithdrawal();caveDropClock.reset();rampParam(caveBus.gain,0,now,.08);
      rampParam(duckGain.gain, 0, now, 0.08);
    }
  }

  function update(dt, t, ctx = {}) {
    if (!AC) return mixState;
    const now = AC.currentTime;
    const muted = !!ctx.muted;

    const localPos = ctx.interiorOrigin && ctx.player ? localPosScratch : null;
    if (localPos) {
      localPosScratch.x = (ctx.player.x ?? 0) - (ctx.interiorOrigin.x ?? 0);
      localPosScratch.z = (ctx.player.z ?? 0) - (ctx.interiorOrigin.z ?? 0);
    }

    const env = ctx.env || {};
    const caveHere=ctx.cave===true;
    const indoors = Boolean(env.interior)||caveHere;
    const mapId = Number.isFinite(ctx.map) ? ctx.map : 0;
    const mapEnv = getMapEnv(mapId);

    // Compute target openness first, then smoothly ramp over ~0.8 s (no clicks on door ajar / enter / exit)
    const interiorDesc = indoors ? getInteriorEnv(mapId, env.interior?.id) : null;
    let targetOp = 1;
    mixParamsScratch.proximity = null;
    if (indoors) {
      const prox = computeOpeningProximity(interiorDesc, localPos, _proxScratch);
      const envOp = Number.isFinite(env.interior?.openness)
        ? env.interior.openness
        : (interiorDesc?.baseOpenness ?? 0.2);
      mixParamsScratch.proximity = prox;
      targetOp = computeEffectiveOpenness(prox, envOp);
    }
    smoothOpenness = stepOpennessRamp(smoothOpenness, targetOp, dt, OPENNESS_RAMP_SEC);
    const exitingRoom = !indoors && smoothOpenness < 0.985;

    if (exitingRoom) {
      exitInteriorScratch.roofKind = lastRoofKind;
      exitInteriorScratch.openness = smoothOpenness;
      exitEnvScratch.wx = env.wx;
      exitEnvScratch.wind = env.wind;
      exitEnvScratch.exposure = env.exposure;
      mixParamsScratch.env = exitEnvScratch;
    } else {
      mixParamsScratch.env = env;
    }
    mixParamsScratch.map = mapId;
    mixParamsScratch.mapEnv = mapEnv;
    mixParamsScratch.player = ctx.player;
    mixParamsScratch.interiorDesc = exitingRoom ? null : interiorDesc;
    mixParamsScratch.localPos = localPos;
    mixParamsScratch.surface = ctx.surface;
    mixParamsScratch.air = ctx.air;
    mixParamsScratch.riverDist = ctx.riverDist;
    mixParamsScratch.shoreDist = ctx.shoreDist;
    mixParamsScratch.cityUrban = ctx.cityUrban;
    mixParamsScratch.mastDist = ctx.mastDist;
    mixParamsScratch.opennessOverride = (indoors || exitingRoom) ? smoothOpenness : 1;
    mixParamsScratch.duck = ctx.duck;

    computeAudioMix(mixParamsScratch, mixState);
    const history = moisture.state(mapId);
    if (!indoors && history) {
      const cover = ctx.player ? overhead(ctx.player.x, ctx.player.z) * (1-mixState.roofed) : 0;
      mixState.rainHissGain *= 1-.55*cover;
      mixState.rainBodyGain *= (1+.08*history.open[0])*(1-.22*cover);
      mixState.windRustleGain *= 1-.4*cover;
      mixState.cricketRate *= 1-history.disturbance;
    }
    if (exitingRoom) {
      mixState.indoors = false;
      mixState.dripRate = 0;
      mixState.creakRate = 0;
      mixState.rattleRate = 0;
    }

    if(caveHere){sampleCaveAcoustics(localPos?.x,localPos?.z,ctx.caveRightX,ctx.caveRightZ,caveAcoustic);applyCaveAcoustics(mixState,caveAcoustic);}
    lastIndoors = mixState.indoors;
    if (indoors) lastRoofKind = mixState.roofKind || 'concrete';
    lastRoofed = mixState.roofed;
    lastRoofZoneKind = mixState.roofZoneKind || 'overhang';

    // Smooth master ducking (fast attack, gentle release)
    smoothDuckGain = stepDucking(smoothDuckGain, mixState.duckGain, dt, DUCK_ATTACK_SEC, DUCK_RELEASE_SEC);
    smoothDuckLP = stepDucking(smoothDuckLP, mixState.duckLP, dt, DUCK_ATTACK_SEC, DUCK_RELEASE_SEC);

    const effActive = active && !muted;
    rampParam(caveBus.gain,effActive&&caveHere?1:0,now,.08);
    if(caveDropClock.tick(now,caveHere?caveAcoustic.rate:0,effActive&&caveHere&&caveAcoustic.active&&AC.state==='running'&&dt>0&&!ctx.withdrawalBlocked,caveAcoustic.source))triggerCaveDrop(now,caveAcoustic);
    applyWithdrawal(director.weight(t,ctx.withdrawalScope,!!ctx.withdrawalBlocked||!effActive),now);
    ambienceStats.activeBeds = 0;
    if (effActive && AC.state === 'running')
      for (const key of beds) if (mixState[key] > .0001) ambienceStats.activeBeds++;
    const tau = 0.08;
    const filterTau = 0.14;

    // Apply all continuous gains & filter cutoffs with click-free exponential smoothing
    rampParam(duckGain.gain, effActive ? smoothDuckGain : 0, now, 0.06);
    rampParam(duckLP.frequency, smoothDuckLP, now, 0.10);

    rampParam(rainHissGain.gain, effActive ? mixState.rainHissGain : 0, now, tau);
    rampParam(rainHissLP.frequency, mixState.rainHissLP, now, filterTau);
    rampParam(rainHissHP.frequency, mixState.rainHissHP, now, filterTau);

    rampParam(rainBody.g.gain, effActive ? mixState.rainBodyGain : 0, now, tau);
    rampParam(rainBody.fl.frequency, mixState.rainBodyFreq, now, filterTau);
    rampParam(rainBody.fl.Q, mixState.rainBodyQ, now, filterTau);

    rampParam(rainLow.g.gain, effActive ? mixState.rainLowGain : 0, now, tau);
    rampParam(rainLow.fl.frequency, mixState.rainLowLP, now, filterTau);

    const breathe = 1 + 0.18 * Math.sin((t || 0) * 0.3);
    rampParam(windBody.g.gain, effActive ? mixState.windBodyGain * breathe : 0, now, 0.12);
    rampParam(windBody.fl.frequency, mixState.windBodyLP, now, 0.18);

    rampParam(windRustle.g.gain, effActive ? mixState.windRustleGain : 0, now, 0.14);
    rampParam(windRustle.fl.frequency, mixState.windRustleFreq, now, 0.18);

    rampParam(windMoan.g.gain, effActive ? mixState.windMoanGain : 0, now, 0.18);
    rampParam(windMoan.fl.frequency, mixState.windMoanFreq + 22 * Math.sin((t || 0) * 0.7), now, 0.22);
    rampParam(windMoan.fl.Q, mixState.windMoanQ, now, 0.22);

    rampParam(thunderWallLP.frequency, mixState.thunderLP, now, filterTau);
    rampParam(thunderWallGain.gain, mixState.thunderGain, now, tau);

    rampParam(roomTone.g.gain, effActive ? mixState.roomToneGain : 0, now, 0.15);
    rampParam(riverBed.g.gain, effActive ? mixState.riverGain : 0, now, 0.15);
    rampParam(cityBed.g.gain, effActive ? mixState.cityGain : 0, now, 0.15);
    const surf=effActive?mixState.surfGain*surfEnvelope(t,env.wx?.storm):0;
    rampParam(surfBody.g.gain,surf*.62,now,.23);
    rampParam(surfFoam.g.gain,surf*.76,now,.18);
    rampParam(mastHum.gain, effActive ? mixState.mastHumGain : 0, now, 0.15);

    if (statGain) {
      const stLvl = ctx.duck?.broadcast ? 0.05 : (ctx.burst ? 0.06 : 0);
      rampParam(statGain.gain, muted ? 0 : stLvl, now, 0.04);
    }

    // Stochastic environmental events (reusing pre-allocated voices)
    if (effActive && AC.state === 'running' && dt > 0) {
      if (mixState.dripRate > 0 && now >= nextDripAt && Math.random() < dt * mixState.dripRate) {
        triggerDrip(now, mixState.leakPan);
        nextDripAt = now + 0.45 + Math.random() * 0.6;
      }
      if (mixState.creakRate > 0 && now >= nextCreakAt && Math.random() < dt * mixState.creakRate * 0.35) {
        triggerCreak(now, 0.45 + 0.55 * clamp01(env.wx?.storm ?? 0));
        nextCreakAt = now + 2.8 + Math.random() * 4.5;
      }
      if (mixState.rattleRate > 0 && now >= nextRattleAt && Math.random() < dt * mixState.rattleRate * 0.55) {
        triggerRattle(now, mixState.roofKind, 0.4 + 0.6 * clamp01(env.wind?.gust ?? 0));
        nextRattleAt = now + 1.4 + Math.random() * 2.8;
      }
      if (mixState.cricketRate > 0 && now >= nextCricketAt && Math.random() < dt * mixState.cricketRate * wdMix.nature) {
        triggerCricket(now);
        nextCricketAt = now + 0.8 + Math.random() * 1.4;
      }
    }
    microlife.update(dt, now, { map: ctx.map ?? 0, indoors: mixState.indoors, env, history, active: effActive, wildlife: wdMix.nature });

    return mixState;
  }

  return {
    update,
    triggerThunder,
    triggerCaveSlither,
    setRadioStatic,
    setActive,
    cueWithdrawal,clearWithdrawal,getWithdrawal:()=>wdWeight,
    getState: () => mixState,
  };
}
