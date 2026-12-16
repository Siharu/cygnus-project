// ===== A DIFFERENT SKY — WIND & STORM FX MODULE =====
// Unified wind & storm atmosphere reading ENV (src/env/env.js) and MAP_ENV (src/env/maps_env.js):
//   1. Travelling gust-front waves (JS + GLSL parity with src/station/wind.js)
//   2. Biome storm debris budgets, tree swirl, puddle spray, windShelter lee zones, quality tier 0 (30%)
//   3. Tiny camera shake only on the strongest storm gusts
//   4. Rainbow (low sun opposite thinning rain), valley mist (mist state), lightning-in-cloud (reads ENV.cloud.density)
//   5. Reads ENV.events instead of hardcoding special sky events
// Pure ES module: all math/state functions work in Node.js without Three.js; zero per-frame allocations.

import { getMapEnv } from './maps_env.js';
import { windSway } from '../station/wind.js';

export const MAX_DEBRIS_INSTANCES = 1200;
export const MAX_MIST_SHEETS = 28;
export const MAX_TREE_SWIRLS = 12;
export const MAX_SHELTER_ZONES = 8;

// Quality tier particle multipliers (tier 0 = 30%, tier 1 = default 72%, tier 2 = full 100%)
export const QUALITY_PARTICLE_SCALE = [0.30, 0.72, 1.0];

export const DEBRIS_KIND_ID = {
  leaf: 0,
  grass: 1,
  petal: 2,
  paper: 3,
  twig: 4,
  spore: 5,
  dust: 6,
  spray: 7,
};

// Sensible default wind-shelter lee zones used when MAP_ENV[id].windShelter is empty.
// If MAP_ENV[id].windShelter has entries, those entries are used directly.
export const DEFAULT_WIND_SHELTER = {
  0: [
    { name: 'relay_lee',   box: { x0: -19, x1: -9, z0: -19, z1: -9 },     factor: 0.62 },
    { name: 'depot_lee',   box: { x0: -36, x1: -26, z0: -12.5, z1: -3.5 }, factor: 0.65 },
    { name: 'shed_lee',    box: { x0: -4.5, x1: 4.5, z0: -20.5, z1: -11.5 }, factor: 0.52 },
    { name: 'cottage_lee', box: { x0: 10, x1: 20.5, z0: -8, z1: 2 },      factor: 0.58 },
    { name: 'booth_lee',   box: { x0: -15.5, x1: -7.5, z0: 6, z1: 13.5 }, factor: 0.48 },
  ],
  1: [
    { name: 'north_stand', box: { x0: 910, x1: 990, z0: -38, z1: -16 },   factor: 0.50 },
    { name: 'south_stand', box: { x0: 1020, x1: 1100, z0: 14, z1: 38 },   factor: 0.48 },
  ],
  2: [
    { name: 'street_lee_w', box: { x0: -90, x1: -30, z0: 820, z1: 960 },  factor: 0.55 },
    { name: 'street_lee_e', box: { x0: 30, x1: 90, z0: 820, z1: 960 },    factor: 0.55 },
  ],
  3: [
    { name: 'rim_pines',   box: { x0: 1992, x1: 1997, z0: 2006, z1: 2014 }, factor: 0.40 },
  ],
  4: [
    { name: 'north_trees', box: { x0: 2975, x1: 3025, z0: 2899, z1: 2914 }, factor: 0.55 },
  ],
  5: [
    { name: 'bank_trees',  box: { x0: 4008, x1: 4039, z0: 3895, z1: 4025 }, factor: 0.45 },
  ],
  6: [
    { name: 'lone_tree',   box: { x0: 5005, x1: 5019, z0: 4984, z1: 4998 }, factor: 0.45 },
  ],
};

// Fixed fallback tree-swirl anchors for perspective maps where trees are merged into static card meshes
const PERSP_TREE_ANCHORS = {
  3: [
    [1985, 2003.5, 8.5, 0.85], [2016.5, 2002.5, 8.5, 0.85],
    [1979, 2009, 9.5, 0.75],   [2022, 2008, 9.5, 0.75],
  ],
  4: [
    [2976, 2975, 11, 0.9], [3024, 2975, 11, 0.9],
    [2972, 2945, 12, 0.95], [3028, 2945, 12, 0.95],
    [2992.5, 2897, 13, 1.0], [3007.5, 2897, 13, 1.0],
    [2978, 3008, 10, 0.85], [3022, 3008, 10, 0.85],
  ],
  5: [
    [4008, 4017, 11, 1.0], [4010, 3995, 10, 0.9],
    [4009, 3970, 10, 0.9], [4007, 3945, 10, 0.85],
    [3991, 3960, 9, 0.75], [3992, 4012, 9, 0.75],
  ],
  6: [
    [5011.5, 4991, 11.5, 1.0],
    [4984, 4970, 8.5, 0.85],
  ],
};

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = clamp01(t); return t * t * (3 - 2 * t); };
const smoothstep = (e0, e1, x) => smooth((x - e0) / (e1 - e0));

function pointInZone(px, pz, zone) {
  if (!zone) return false;
  if (zone.box) {
    const b = zone.box;
    if (Array.isArray(b)) return px >= b[0] && px <= b[2] && pz >= b[1] && pz <= b[3];
    return px >= b.x0 && px <= b.x1 && pz >= b.z0 && pz <= b.z1;
  }
  if (Array.isArray(zone.poly) && zone.poly.length >= 3) {
    let inside = false;
    const p = zone.poly;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const xi = p[i][0], zi = p[i][1], xj = p[j][0], zj = p[j][1];
      const hit = ((zi > pz) !== (zj > pz)) && (px < ((xj - xi) * (pz - zi)) / ((zj - zi) || 1e-9) + xi);
      if (hit) inside = !inside;
    }
    return inside;
  }
  return false;
}

function zoneToBox(zone, out) {
  if (zone.box) {
    const b = zone.box;
    if (Array.isArray(b)) {
      out[0] = b[0]; out[1] = b[1]; out[2] = b[2]; out[3] = b[3];
    } else {
      out[0] = b.x0; out[1] = b.z0; out[2] = b.x1; out[3] = b.z1;
    }
    return true;
  }
  if (Array.isArray(zone.poly) && zone.poly.length >= 3) {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < zone.poly.length; i++) {
      const x = zone.poly[i][0], z = zone.poly[i][1];
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (z < z0) z0 = z;
      if (z > z1) z1 = z;
    }
    out[0] = x0; out[1] = z0; out[2] = x1; out[3] = z1;
    return true;
  }
  return false;
}

export function getEffectiveWindShelter(mapEnv) {
  if (!mapEnv) return [];
  if (Array.isArray(mapEnv.windShelter) && mapEnv.windShelter.length > 0) return mapEnv.windShelter;
  return DEFAULT_WIND_SHELTER[mapEnv.id] || [];
}

/**
 * Returns lee-zone wind shelter factor in [0, 1] at world position (x, z).
 * 0 = fully exposed, 1 = completely sheltered. Zero allocations.
 */
export function sampleWindShelter(x, z, mapEnv) {
  const zones = getEffectiveWindShelter(mapEnv);
  let best = 0;
  for (let i = 0; i < zones.length; i++) {
    const zone = zones[i];
    if (pointInZone(x, z, zone)) {
      const f = clamp01(zone.factor ?? 0.5);
      if (f > best) best = f;
    }
  }
  return best;
}

/**
 * Traveling gust-front wave at world position (x, z) — exact JS mirror of GUST_GLSL in wind.js.
 * As gustTravel increases over time, crests strictly propagate downwind along (dirx, dirz),
 * so upwind trees lean before the gust front hits the player.
 */
export function sampleGustWave(x, z, wind, gustTravel = null) {
  const dirx = wind && Number.isFinite(wind.dirx) ? wind.dirx : 1;
  const dirz = wind && Number.isFinite(wind.dirz) ? wind.dirz : 0;
  const gEnv = clamp01(wind && Number.isFinite(wind.gust) ? wind.gust : 0.25);
  const gPhase = Number.isFinite(gustTravel) ? gustTravel : (wind && Number.isFinite(wind.gustPhase) ? wind.gustPhase : 0);

  const along = x * dirx + z * dirz;
  const crossD = -x * dirz + z * dirx;
  const bend = Math.sin(crossD * 0.05 + gPhase * 0.12) * 0.65;
  const p1 = gPhase - along * 0.085 + bend;
  const r1 = 0.5 + 0.5 * Math.sin(p1 - 0.35 * Math.sin(p1));
  const f1 = r1 * r1;
  const p2 = gPhase * 1.73 - along * 0.17 + crossD * 0.04 + 1.4;
  const r2 = 0.5 + 0.5 * Math.sin(p2);
  const f2 = r2 * r2;
  return clamp01(f1 * 0.72 + f2 * 0.28) * (0.45 + 0.55 * gEnv);
}

/**
 * Inspects ENV.events for any active special-event overrides (no hardcoded map or story checks).
 * Mutates and returns `out` (zero allocations).
 */
export function readStormEventOverrides(env, out = null) {
  const o = out || {
    windMul: 1,
    debrisDensityMul: 1,
    mistMul: 1,
    rainbowBoost: 0,
    noRainbow: false,
    hasDebrisTint: false,
    debrisTint: [0, 0, 0],
    hasLightningTint: false,
    lightningTint: [0, 0, 0],
  };
  o.windMul = 1;
  o.debrisDensityMul = 1;
  o.mistMul = 1;
  o.rainbowBoost = 0;
  o.noRainbow = false;
  o.hasDebrisTint = false;
  o.hasLightningTint = false;

  const events = env && Array.isArray(env.events) ? env.events : null;
  if (!events || events.length === 0) return o;
  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    if (!ev) continue;
    const fx = ev.stormFx || ev;
    if (Number.isFinite(fx.windMul)) o.windMul *= Math.max(0, fx.windMul);
    if (Number.isFinite(fx.debrisDensityMul)) o.debrisDensityMul *= Math.max(0, fx.debrisDensityMul);
    if (Number.isFinite(fx.mistMul)) o.mistMul *= Math.max(0, fx.mistMul);
    if (Number.isFinite(fx.rainbowBoost)) o.rainbowBoost = Math.max(o.rainbowBoost, clamp01(fx.rainbowBoost));
    if (fx.noRainbow) o.noRainbow = true;
    if (Array.isArray(fx.debrisTint) && fx.debrisTint.length >= 3) {
      o.hasDebrisTint = true;
      o.debrisTint[0] = clamp01(fx.debrisTint[0]);
      o.debrisTint[1] = clamp01(fx.debrisTint[1]);
      o.debrisTint[2] = clamp01(fx.debrisTint[2]);
    }
    if (Array.isArray(fx.lightningTint) && fx.lightningTint.length >= 3) {
      o.hasLightningTint = true;
      o.lightningTint[0] = clamp01(fx.lightningTint[0]);
      o.lightningTint[1] = clamp01(fx.lightningTint[1]);
      o.lightningTint[2] = clamp01(fx.lightningTint[2]);
    }
  }
  return o;
}

/**
 * Computes active debris particle count, speed multiplier, wind-streak factor, and puddle-spray share.
 * Enforces: absent indoors, quality tier 0 = 30% cap, hard cap <= MAX_DEBRIS_INSTANCES (1200).
 */
export function computeDebrisBudget(env, mapEnv, opts = null, out = null) {
  const o = out || { activeCount: 0, speedMul: 1, streak: 0, sprayFrac: 0, tierScale: 1, visible: false };
  const tier = clamp(Math.round(env && env.quality && Number.isFinite(env.quality.tier) ? env.quality.tier : 1), 0, 2);
  const tierScale = QUALITY_PARTICLE_SCALE[tier];
  o.tierScale = tierScale;

  const indoors = !!(
    (opts && opts.out === false) ||
    (env && env.interior !== null && env.interior !== undefined) ||
    (env && env.exposure && env.exposure.outdoors <= 0.01)
  );
  const swayOff = !!(opts && opts.sway === false);
  const densOpt = opts && Number.isFinite(opts.density) ? clamp01(opts.density) : 1;
  const maxPool = opts && Number.isFinite(opts.maxPool) ? Math.min(MAX_DEBRIS_INSTANCES, Math.max(0, opts.maxPool | 0)) : MAX_DEBRIS_INSTANCES;

  if (indoors || swayOff || densOpt <= 0.01 || maxPool <= 0) {
    o.activeCount = 0;
    o.speedMul = 0;
    o.streak = 0;
    o.sprayFrac = 0;
    o.visible = false;
    return o;
  }

  const evMul = opts && opts.eventOverrides ? opts.eventOverrides.debrisDensityMul : 1;
  const windMul = opts && opts.eventOverrides ? opts.eventOverrides.windMul : 1;
  const storm = clamp01(env && env.wx && Number.isFinite(env.wx.storm) ? env.wx.storm : 0);
  const windS = Math.max(0, (env && env.wind && Number.isFinite(env.wind.speed) ? env.wind.speed : 1) * windMul);
  const wet = clamp01(env && env.wx && Number.isFinite(env.wx.wet) ? env.wx.wet : 0);
  const rain = clamp01(env && env.wx && Number.isFinite(env.wx.rain) ? env.wx.rain : 0);
  const biomeDens = mapEnv && mapEnv.debris && Number.isFinite(mapEnv.debris.density) ? mapEnv.debris.density : 0.8;
  const groundWet = mapEnv && Number.isFinite(mapEnv.groundWet) ? mapEnv.groundWet : 0.25;
  const hasWater = !!(mapEnv && mapEnv.water);

  // Ambient calm: ~6% of tier cap (~50-70 gentle leaves/spores). Scales steeply up to 100% of tier cap in storms.
  const windActivity = smoothstep(0.6, 3.6, windS);
  const activity = clamp01(0.065 + storm * 0.72 + windActivity * 0.28);
  const tierCap = Math.min(maxPool, Math.floor(MAX_DEBRIS_INSTANCES * tierScale));
  const rawCount = Math.round(tierCap * activity * clamp(biomeDens, 0.35, 1.35) * densOpt * evMul);
  o.activeCount = clamp(rawCount, 0, tierCap);
  o.speedMul = 0.55 + windS * 0.92 + storm * 1.45;
  o.streak = clamp01((windS - 1.0) * 0.32 + storm * 0.55);

  // Puddle spray appears when ground is wet and wind whips across standing water/puddles
  const surfaceWet = Math.max(wet * (0.45 + groundWet * 0.75), hasWater ? 0.5 * wet : 0);
  const sprayDrive = smoothstep(0.18, 0.78, surfaceWet) * smoothstep(1.25, 3.1, windS) * (0.45 + 0.55 * Math.max(rain, storm));
  o.sprayFrac = clamp(sprayDrive * 0.24, 0, 0.26);
  o.visible = o.activeCount > 0;
  return o;
}

/**
 * Tiny camera shake triggered ONLY on the strongest storm gusts hitting the player.
 * Zero when calm, indoors, or below gust threshold. Zero allocations.
 */
export function computeGustShake(env, gustAtPlayer, shelterAtPlayer, t, calm = false, out = null) {
  const o = out || { x: 0, y: 0, intensity: 0 };
  const indoors = !!(
    (env && env.interior !== null && env.interior !== undefined) ||
    (env && env.exposure && env.exposure.outdoors <= 0.05)
  );
  if (calm || indoors) {
    o.x = 0; o.y = 0; o.intensity = 0;
    return o;
  }
  const storm = clamp01(env && env.wx && Number.isFinite(env.wx.storm) ? env.wx.storm : 0);
  const windS = env && env.wind && Number.isFinite(env.wind.speed) ? env.wind.speed : 0;
  const exposure = 1 - clamp01(shelterAtPlayer || 0);
  const gustGate = smoothstep(0.55, 0.98, gustAtPlayer || 0);
  const stormGate = smoothstep(0.48, 0.95, storm) * smoothstep(2.4, 4.0, windS);
  const intensity = clamp01(gustGate * stormGate * exposure);
  o.intensity = intensity;
  if (intensity <= 0.001) {
    o.x = 0; o.y = 0;
    return o;
  }
  const amp = 0.042 * intensity;
  const nx = Math.sin(t * 19.3) * 0.55 + Math.sin(t * 31.7 + 1.1) * 0.35 + Math.sin(t * 47.1) * 0.10;
  const ny = Math.cos(t * 23.1 + 0.7) * 0.55 + Math.sin(t * 37.9 + 2.4) * 0.35 + Math.cos(t * 53.3) * 0.10;
  o.x = nx * amp;
  o.y = ny * amp * 0.72;
  return o;
}

/**
 * Rainbow visibility & geometry: low sun opposite thinning/light rain.
 * Mutates and returns `out` (zero allocations).
 */
export function computeRainbowState(env, rainThinning = 0, eventOverrides = null, out = null) {
  const o = out || { active: false, opacity: 0, antiSun: { x: 0, y: -0.2, z: -0.98 } };
  const sun = env && env.sun;
  const wx = env && env.wx;
  if (!sun || !wx || !sun.up || wx.name === 'black' || (eventOverrides && eventOverrides.noRainbow)) {
    o.active = false;
    o.opacity = 0;
    return o;
  }

  // Opposite sun direction in world space (already respects MAP_ENV.skyYaw)
  const sx = sun.dir ? sun.dir.x : 0;
  const sy = sun.dir ? sun.dir.y : 0;
  const sz = sun.dir ? sun.dir.z : 1;
  const sl = Math.hypot(sx, sy, sz) || 1;
  o.antiSun.x = -sx / sl;
  o.antiSun.y = -sy / sl;
  o.antiSun.z = -sz / sl;

  // Low sun window: ~2 deg to ~42 deg elevation (sy in 0.03..0.67), peak around 10..28 deg
  const lowSun = smoothstep(0.025, 0.13, sy) * (1 - smoothstep(0.46, 0.68, sy));
  const sunStrength = smoothstep(0.04, 0.28, sun.intensity || 0);

  // Thinning rain or light drizzle/clearing shower: rain between ~0.04 and ~0.72, boosted when rain is actively thinning
  const rain = clamp01(wx.rain || 0);
  const wet = clamp01(wx.wet || 0);
  const thin = clamp01(rainThinning || 0);
  const lightRainBand = smoothstep(0.03, 0.22, rain) * (1 - smoothstep(0.50, 0.82, rain));
  const clearingBand = smoothstep(0.30, 0.75, wet) * smoothstep(0.04, 0.35, thin) * (1 - smoothstep(0.68, 0.92, rain));
  const boost = eventOverrides ? eventOverrides.rainbowBoost : 0;

  // Sun must break through partially (not solid pitch-black storm wall, unless thinning)
  const cov = clamp01(env && env.cloud ? env.cloud.coverage : 0.5);
  const breakThrough = 1 - smoothstep(0.86, 1.0, cov) * (1 - thin * 0.75);

  const raw = Math.max(lightRainBand * 0.85, clearingBand * 1.15, boost) * lowSun * Math.max(sunStrength, boost * 0.8) * Math.max(breakThrough, boost);
  o.opacity = clamp(raw * 0.52, 0, 0.55);
  o.active = o.opacity > 0.008;
  return o;
}

/**
 * Valley mist state: richest in the `mist` weather state, responsive to ENV.wx.mist, ENV.sky, ENV.events, quality tier.
 */
export function computeValleyMistState(env, mapEnv, eventOverrides = null, out = null) {
  const o = out || { visible: false, strength: 0, sheetCount: 0, color: [0.6, 0.68, 0.76] };
  const indoors = !!(
    (env && env.interior !== null && env.interior !== undefined) ||
    (env && env.exposure && env.exposure.outdoors <= 0.01)
  );
  const tier = clamp(Math.round(env && env.quality && Number.isFinite(env.quality.tier) ? env.quality.tier : 1), 0, 2);
  const tierScale = QUALITY_PARTICLE_SCALE[tier];
  if (indoors) {
    o.visible = false;
    o.strength = 0;
    o.sheetCount = 0;
    return o;
  }

  const wx = env && env.wx;
  const mist = clamp01(wx && Number.isFinite(wx.mist) ? wx.mist : 0);
  const fog = clamp01(wx && Number.isFinite(wx.fog) ? wx.fog : 0);
  const isMistState = wx && wx.name === 'mist';
  const isBlack = wx && wx.name === 'black';
  const mistMul = eventOverrides ? eventOverrides.mistMul : 1;

  // Strongly prominent in `mist` state; gentle low hollow haze in rain/overcast; absent in dry clear air
  const base = isMistState
    ? 0.72 + 0.28 * mist
    : smoothstep(0.28, 1.0, mist) * 0.48 + smoothstep(0.55, 0.9, fog) * 0.14;
  const strength = clamp01(base * mistMul);

  o.strength = strength;
  o.sheetCount = strength > 0.04 ? Math.max(4, Math.round(MAX_MIST_SHEETS * tierScale)) : 0;
  o.visible = o.sheetCount > 0;

  // Tint from sky horizon + key light + lightning flash
  const hor = env && env.sky && env.sky.horizon ? env.sky.horizon : [0.45, 0.55, 0.65];
  const keyC = env && env.key && env.key.color ? env.key.color : [0.8, 0.85, 0.92];
  const flash = clamp01(wx && Number.isFinite(wx.flash) ? wx.flash : 0);
  const keyI = clamp01(env && env.key && Number.isFinite(env.key.intensity) ? env.key.intensity : 0.35);

  if (isBlack) {
    o.color[0] = 0.12 + flash * 0.25;
    o.color[1] = 0.10 + flash * 0.25;
    o.color[2] = 0.18 + flash * 0.35;
  } else {
    o.color[0] = clamp01(lerp(hor[0] * 0.85 + 0.14, keyC[0] * 0.7 + 0.28, keyI * 0.38) + flash * 0.32);
    o.color[1] = clamp01(lerp(hor[1] * 0.88 + 0.16, keyC[1] * 0.72 + 0.28, keyI * 0.38) + flash * 0.36);
    o.color[2] = clamp01(lerp(hor[2] * 0.92 + 0.20, keyC[2] * 0.74 + 0.30, keyI * 0.35) + flash * 0.48);
  }
  return o;
}

/**
 * Lightning illuminating storm clouds from the inside: samples ENV.cloud.density(u, v, t)
 * so thick storm clouds scatter internal glow while cloud seams light up brightly.
 */
export function computeCloudLightning(env, t, strikeSeed = 0, eventOverrides = null, out = null) {
  const o = out || {
    active: false,
    intensity: 0,
    cloudDensity: 0,
    seamGlow: 0,
    boltDir: { x: 0.2, y: 0.35, z: -0.91 },
    color: [0.76, 0.84, 1.0],
  };

  const flash = clamp01(env && env.wx && Number.isFinite(env.wx.flash) ? env.wx.flash : 0);
  const indoors = !!(
    (env && env.interior !== null && env.interior !== undefined) ||
    (env && env.exposure && env.exposure.outdoors <= 0.01)
  );
  if (flash <= 0.004 || indoors) {
    o.active = false;
    o.intensity = 0;
    o.cloudDensity = 0;
    o.seamGlow = 0;
    return o;
  }

  // Deterministic strike sky direction from strikeSeed in the upper hemisphere
  const s1 = Math.sin(strikeSeed * 12.9898 + 1.7) * 43758.5453;
  const r1 = s1 - Math.floor(s1);
  const s2 = Math.sin(strikeSeed * 78.233 + 4.3) * 24634.6345;
  const r2 = s2 - Math.floor(s2);
  const yaw = (env && env.sky && Number.isFinite(env.sky.yaw) ? env.sky.yaw : 0);
  // Place strike in forward upper sky dome arc (visible from perspective camera facing -Z when yaw=PI)
  const az = yaw + Math.PI + (r1 - 0.5) * 1.45;
  const elev = 0.24 + r2 * 0.42;
  const ce = Math.cos(elev);
  o.boltDir.x = Math.sin(az) * ce;
  o.boltDir.y = Math.sin(elev);
  o.boltDir.z = Math.cos(az) * ce;

  // Sample ENV.cloud.density around strike sky UV (works with default FBM and Agent 1's cloud_field.js)
  const densityFn = env && env.cloud && typeof env.cloud.density === 'function' ? env.cloud.density : null;
  const u0 = o.boltDir.x / (o.boltDir.y + 0.35);
  const v0 = o.boltDir.z / (o.boltDir.y + 0.35);
  let cCenter = 0.7;
  let cSpread = 0.2;
  if (densityFn) {
    cCenter = clamp01(densityFn(u0, v0, t));
    const c1 = clamp01(densityFn(u0 + 0.28, v0, t));
    const c2 = clamp01(densityFn(u0 - 0.28, v0, t));
    const c3 = clamp01(densityFn(u0, v0 + 0.28, t));
    const c4 = clamp01(densityFn(u0, v0 - 0.28, t));
    const avg = (c1 + c2 + c3 + c4) * 0.25;
    cSpread = clamp01(Math.abs(cCenter - avg) * 3.5 + (1 - Math.abs(cCenter - 0.55) * 2) * 0.45);
  }

  o.cloudDensity = cCenter;
  o.seamGlow = cSpread;
  // Dense cloud deck amplifies internal scatter glow; clear sky would have minimal cloud glow
  const scatterGain = 0.22 + 0.78 * clamp01(Math.max(cCenter, (env && env.cloud ? env.cloud.coverage : 0) * 0.65));
  o.intensity = clamp01(flash * scatterGain);
  o.active = o.intensity > 0.005;

  if (eventOverrides && eventOverrides.hasLightningTint) {
    o.color[0] = eventOverrides.lightningTint[0];
    o.color[1] = eventOverrides.lightningTint[1];
    o.color[2] = eventOverrides.lightningTint[2];
  } else {
    // Cool silver-violet electric core inside dark storm clouds
    o.color[0] = lerp(0.68, 0.90, cSpread);
    o.color[1] = lerp(0.76, 0.94, cSpread);
    o.color[2] = 1.0;
  }
  return o;
}

// ---- Shaders for Sky FX (Rainbow + Internal Cloud Lightning) and Valley Mist ----

const SKY_FX_V = `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const SKY_FX_F = `
uniform float uT, uRainbowOp, uFlash, uCloudDens, uSeamGlow;
uniform vec3 uAntiSun, uBoltDir, uBoltCol;
varying vec3 vDir;

float sh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float sn(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(sh(i), sh(i + vec2(1.0, 0.0)), f.x), mix(sh(i + vec2(0.0, 1.0)), sh(i + vec2(1.0, 1.0)), f.x), f.y);
}
float sfbm(vec2 p){
  float s = 0.0, a = 0.5;
  for(int i = 0; i < 3; i++){ s += a * sn(p); p = p * 2.07 + 5.1; a *= 0.5; }
  return s;
}

vec3 rainbowSpectrum(float u) {
  // Muted, atmospheric HD-2D rainbow spectrum: 0 = violet inner -> 1 = red outer
  vec3 c = vec3(0.0);
  c += vec3(0.46, 0.28, 0.72) * smoothstep(0.0, 0.14, u) * (1.0 - smoothstep(0.14, 0.34, u));
  c += vec3(0.24, 0.52, 0.84) * smoothstep(0.12, 0.30, u) * (1.0 - smoothstep(0.32, 0.52, u));
  c += vec3(0.28, 0.76, 0.58) * smoothstep(0.28, 0.48, u) * (1.0 - smoothstep(0.52, 0.70, u));
  c += vec3(0.86, 0.80, 0.32) * smoothstep(0.48, 0.66, u) * (1.0 - smoothstep(0.68, 0.84, u));
  c += vec3(0.92, 0.50, 0.24) * smoothstep(0.64, 0.80, u) * (1.0 - smoothstep(0.84, 0.98, u));
  c += vec3(0.84, 0.26, 0.26) * smoothstep(0.76, 0.90, u) * (1.0 - smoothstep(0.92, 1.0, u));
  return c;
}

void main() {
  vec3 v = normalize(vDir);
  if (v.y < -0.01) discard;
  vec3 col = vec3(0.0);
  float horizonMask = smoothstep(0.005, 0.10, v.y);

  // 1. Rainbow opposite the low sun (42 deg primary + 51 deg faint secondary)
  if (uRainbowOp > 0.005 && horizonMask > 0.001) {
    float ang = acos(clamp(dot(v, normalize(uAntiSun)), -1.0, 1.0));
    float u1 = (ang - 0.686) / 0.094;
    if (u1 > 0.0 && u1 < 1.0) {
      float env1 = sin(u1 * 3.14159265);
      env1 = env1 * env1;
      float curtain = 0.86 + 0.14 * sn(vec2(v.x * 16.0 + uT * 0.08, v.y * 5.0));
      col += rainbowSpectrum(u1) * env1 * uRainbowOp * horizonMask * curtain;
    }
    // Faint secondary outer bow with reversed spectrum
    float u2 = 1.0 - (ang - 0.848) / 0.104;
    if (u2 > 0.0 && u2 < 1.0) {
      float env2 = sin(u2 * 3.14159265);
      env2 = env2 * env2;
      col += rainbowSpectrum(u2) * env2 * uRainbowOp * 0.26 * horizonMask;
    }
  }

  // 2. Lightning illuminating storm clouds from inside (modulated by ENV.cloud.density)
  if (uFlash > 0.004 && horizonMask > 0.001) {
    vec3 bDir = normalize(uBoltDir);
    float bDot = max(dot(v, bDir), 0.0);
    vec2 cuv = v.xz / max(0.16, v.y + 0.16);
    float n1 = sfbm(cuv * 2.1 + vec2(uT * 0.03, -uT * 0.02));
    float n2 = sfbm(cuv * 4.8 - vec2(uT * 0.05, uT * 0.03));
    // Thick cloud belly glows softly from within; thinner cloud seams flare bright
    float belly = pow(bDot, 3.6) * (0.35 + 0.65 * uCloudDens) * (0.55 + 0.45 * n1);
    float core = pow(bDot, 15.0) * (0.65 + 0.55 * n2);
    float seam = smoothstep(0.36, 0.64, n1) * (1.0 - smoothstep(0.64, 0.88, n1)) * pow(bDot, 4.8) * (0.55 + 0.85 * uSeamGlow);
    vec3 deepScatter = uBoltCol * vec3(0.62, 0.72, 1.0);
    vec3 brightCore = mix(uBoltCol, vec3(1.0, 0.98, 1.0), 0.55);
    col += (deepScatter * belly * 0.72 + brightCore * (core * 0.95 + seam * 0.85)) * uFlash * horizonMask;
  }

  float lum = max(col.r, max(col.g, col.b));
  if (lum < 0.003) discard;
  gl_FragColor = vec4(col, clamp(lum * 1.45, 0.0, 1.0));
}`;

const VALLEY_MIST_V = `
attribute vec4 aSeed;
uniform float uT, uStrength, uBaseY, uPersp;
uniform vec2 uCenter, uSpan, uDrift;
uniform vec3 uCamR, uCamU;
varying vec2 vUv;
varying float vAlpha, vSeed;
void main() {
  vUv = uv;
  vSeed = aSeed.w;
  float layer = fract(aSeed.w * 7.13);
  vec2 baseXZ = (aSeed.xz - 0.5) * uSpan + uDrift * (0.55 + 0.75 * layer);
  vec2 rel = mod(baseXZ - uCenter + uSpan * 0.5, uSpan) - uSpan * 0.5;
  vec2 xz = uCenter + rel;
  float y = uBaseY + mix(0.65, 3.8, layer * layer) + sin(uT * 0.28 + aSeed.y * 6.283) * 0.28;
  float w = mix(18.0, 42.0, fract(aSeed.w * 13.7)) * (uPersp > 0.5 ? 1.15 : 0.92);
  float h = mix(2.4, 5.8, layer) * (uPersp > 0.5 ? 1.15 : 0.85);
  vec3 centerW = vec3(xz.x, y, xz.y);
  vec3 p = centerW + uCamR * ((uv.x - 0.5) * w) + uCamU * ((uv.y - 0.5) * h);

  // Fade near wrap edges & camera proximity so ribbons never pop
  vec2 edgeD = abs(rel) / max(uSpan * 0.5, vec2(1.0));
  float edgeFade = (1.0 - smoothstep(0.68, 1.0, edgeD.x)) * (1.0 - smoothstep(0.68, 1.0, edgeD.y));
  float camFade = uPersp > 0.5 ? smoothstep(5.0, 16.0, length(centerW - cameraPosition)) : 1.0;
  vAlpha = uStrength * edgeFade * camFade * mix(0.32, 0.18, layer) * (0.85 + 0.15 * sin(uT * 0.35 + aSeed.y * 9.0));
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;

const VALLEY_MIST_F = `
uniform vec3 uMistCol;
uniform float uT;
varying vec2 vUv;
varying float vAlpha, vSeed;

float mh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float mn(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mh(i), mh(i + vec2(1.0, 0.0)), f.x), mix(mh(i + vec2(0.0, 1.0)), mh(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main() {
  vec2 q = (vUv - 0.5) * 2.0;
  float rx = max(0.0, 1.0 - q.x * q.x);
  float ry = max(0.0, 1.0 - q.y * q.y);
  float env = rx * rx * ry * ry;
  if (env < 0.004) discard;
  vec2 nuv = vec2(vUv.x * 3.4 + vSeed * 11.3 + uT * 0.015, vUv.y * 1.9 + vSeed * 7.1);
  float wisp = mn(nuv) * 0.65 + mn(nuv * 2.3 + 4.1) * 0.35;
  float a = env * (0.48 + 0.52 * wisp) * vAlpha;
  if (a < 0.006) discard;
  gl_FragColor = vec4(uMistCol, min(0.52, a));
}`;

const TREE_KEY_RE = /tree|pine|banyan|sapling/;

/**
 * Creates the Storm FX runtime controller (zero per-frame allocations).
 * Drives:
 *  - wind.js traveling gust wave & storm tree/grass bend
 *  - weather.js extended windborne debris pool (<= 1200 instances) & rain squall slant
 *  - sky FX shell (rainbow + internal cloud lightning reading ENV.cloud.density)
 *  - valley mist instanced volume (mist state)
 *  - tiny gust camera shake
 */
export function createStormFx({ T, sc, FXK, weather = null }) {
  const fxEnabled = !FXK || FXK.ff > 0 || FXK.rn > 0 || FXK.mist > 0;

  // Pre-allocated scratch buffers (zero per-frame allocations)
  const _evOv = readStormEventOverrides(null);
  const _budget = { activeCount: 0, speedMul: 1, streak: 0, sprayFrac: 0, tierScale: 1, visible: false };
  const _shake = { x: 0, y: 0, intensity: 0 };
  const _rainbow = { active: false, opacity: 0, antiSun: { x: 0, y: -0.2, z: -0.98 } };
  const _mistState = { visible: false, strength: 0, sheetCount: 0, color: [0.6, 0.68, 0.76] };
  const _boltState = { active: false, intensity: 0, cloudDensity: 0, seamGlow: 0, boltDir: { x: 0.2, y: 0.35, z: -0.91 }, color: [0.76, 0.84, 1.0] };
  const _camR = new T.Vector3(Math.SQRT1_2, 0, -Math.SQRT1_2);
  const _camU = new T.Vector3(0, 1, 0);
  const _camFwd = new T.Vector3(0, 0, -1);
  const _boxTmp = [0, 0, 0, 0];

  // Pre-allocated tree swirl and shelter packing arrays
  const treePacked = Array.from({ length: MAX_TREE_SWIRLS }, () => new T.Vector4(1e5, 1e5, 0, 0));
  const treeDist2 = new Float32Array(MAX_TREE_SWIRLS);
  const shelterBoxes = Array.from({ length: MAX_SHELTER_ZONES }, () => new T.Vector4(1e5, 1e5, 1e5, 1e5));
  const shelterFactors = new Float32Array(MAX_SHELTER_ZONES);
  const kindIds = new T.Vector4(0, 1, 4, 3);
  const tintCols = [new T.Vector3(0.34, 0.28, 0.20), new T.Vector3(0.28, 0.34, 0.22), new T.Vector3(0.58, 0.56, 0.50)];

  let gustTravel = 0;
  let prevRain = 0;
  let rainThinning = 0;
  let prevFlash = 0;
  let strikeSeed = 1;
  let mistDriftX = 0;
  let mistDriftZ = 0;
  let lastShelterMap = -1;
  let lastShelterRef = null;
  let lastShelterLen = -1;
  let lastTimingMs = 0;

  // ---- 1. Sky FX Shell: Rainbow + Internal Cloud Lightning Glow (1 draw call, hidden when idle) ----
  let skyFxMesh = null;
  let skyFxU = null;
  if (fxEnabled) {
    skyFxU = {
      uT: { value: 0 },
      uRainbowOp: { value: 0 },
      uAntiSun: { value: new T.Vector3(0, -0.2, -0.98) },
      uFlash: { value: 0 },
      uCloudDens: { value: 0.7 },
      uSeamGlow: { value: 0.3 },
      uBoltDir: { value: new T.Vector3(0.2, 0.35, -0.91) },
      uBoltCol: { value: new T.Vector3(0.76, 0.84, 1.0) },
    };
    const skyGeo = new T.SphereGeometry(445, 40, 20);
    const skyMat = new T.ShaderMaterial({
      uniforms: skyFxU,
      vertexShader: SKY_FX_V,
      fragmentShader: SKY_FX_F,
      side: T.BackSide,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: T.AdditiveBlending,
    });
    skyFxMesh = new T.Mesh(skyGeo, skyMat);
    skyFxMesh.frustumCulled = false;
    skyFxMesh.visible = false;
    skyFxMesh.renderOrder = 2;
    sc.add(skyFxMesh);
  }

  // ---- 2. Valley Mist Instanced Volume (1 draw call, hidden when clear/indoors) ----
  let valleyMistMesh = null;
  let valleyMistGeo = null;
  let valleyMistU = null;
  if (fxEnabled) {
    const base = new T.PlaneGeometry(1, 1);
    valleyMistGeo = new T.InstancedBufferGeometry();
    valleyMistGeo.index = base.index;
    valleyMistGeo.attributes.position = base.attributes.position;
    valleyMistGeo.attributes.uv = base.attributes.uv;
    valleyMistGeo.instanceCount = MAX_MIST_SHEETS;
    const seeds = new Float32Array(MAX_MIST_SHEETS * 4);
    for (let i = 0; i < MAX_MIST_SHEETS; i++) {
      // Deterministic Halton-like spread so mist sheets distribute evenly across the valley
      seeds[i * 4] = ((i * 0.6180339887) % 1);
      seeds[i * 4 + 1] = ((i * 0.3819660113 + 0.17) % 1);
      seeds[i * 4 + 2] = ((i * 0.7548776662 + 0.31) % 1);
      seeds[i * 4 + 3] = (i + 0.5) / MAX_MIST_SHEETS;
    }
    valleyMistGeo.setAttribute('aSeed', new T.InstancedBufferAttribute(seeds, 4));
    valleyMistU = {
      uT: { value: 0 },
      uStrength: { value: 0 },
      uBaseY: { value: 0 },
      uPersp: { value: 0 },
      uCenter: { value: new T.Vector2(0, 0) },
      uSpan: { value: new T.Vector2(86, 86) },
      uDrift: { value: new T.Vector2(0, 0) },
      uCamR: { value: _camR },
      uCamU: { value: _camU },
      uMistCol: { value: new T.Vector3(0.6, 0.68, 0.76) },
    };
    const mistMat = new T.ShaderMaterial({
      uniforms: valleyMistU,
      vertexShader: VALLEY_MIST_V,
      fragmentShader: VALLEY_MIST_F,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
    });
    valleyMistMesh = new T.Mesh(valleyMistGeo, mistMat);
    valleyMistMesh.frustumCulled = false;
    valleyMistMesh.visible = false;
    valleyMistMesh.renderOrder = 7;
    sc.add(valleyMistMesh);
  }

  const fxMeshes = [skyFxMesh, valleyMistMesh].filter(Boolean);
  if (weather && Array.isArray(weather.fxMeshes)) {
    for (let i = 0; i < fxMeshes.length; i++) weather.fxMeshes.push(fxMeshes[i]);
  }

  function packShelters(mapEnv) {
    const zones = getEffectiveWindShelter(mapEnv);
    if (mapEnv.id === lastShelterMap && zones === lastShelterRef && zones.length === lastShelterLen) return;
    lastShelterMap = mapEnv.id;
    lastShelterRef = zones;
    lastShelterLen = zones.length;
    const count = Math.min(MAX_SHELTER_ZONES, zones.length);
    for (let i = 0; i < MAX_SHELTER_ZONES; i++) {
      if (i < count && zoneToBox(zones[i], _boxTmp)) {
        shelterBoxes[i].set(_boxTmp[0], _boxTmp[1], _boxTmp[2], _boxTmp[3]);
        shelterFactors[i] = clamp01(zones[i].factor ?? 0.5);
      } else {
        shelterBoxes[i].set(1e5, 1e5, 1e5, 1e5);
        shelterFactors[i] = 0;
      }
    }
  }

  function packBiomeDebris(mapEnv, evOv) {
    const deb = mapEnv && mapEnv.debris;
    const kinds = deb && Array.isArray(deb.kinds) && deb.kinds.length ? deb.kinds : ['leaf', 'grass', 'twig', 'paper'];
    const k0 = DEBRIS_KIND_ID[kinds[0]] ?? 0;
    const k1 = DEBRIS_KIND_ID[kinds[1 % kinds.length]] ?? k0;
    const k2 = DEBRIS_KIND_ID[kinds[2 % kinds.length]] ?? k0;
    const k3 = DEBRIS_KIND_ID[kinds[3 % kinds.length]] ?? k1;
    kindIds.set(k0, k1, k2, k3);

    const tints = deb && Array.isArray(deb.tint) && deb.tint.length ? deb.tint : null;
    for (let i = 0; i < 3; i++) {
      if (evOv.hasDebrisTint) {
        tintCols[i].set(evOv.debrisTint[0], evOv.debrisTint[1], evOv.debrisTint[2]);
      } else if (tints) {
        const rgb = tints[i % tints.length];
        tintCols[i].set(rgb[0], rgb[1], rgb[2]);
      }
    }
  }

  function gatherNearestTrees(mapId, cx, cz, spr, zone) {
    for (let i = 0; i < MAX_TREE_SWIRLS; i++) {
      treeDist2[i] = 1e9;
      treePacked[i].set(1e5, 1e5, 0, 0);
    }

    const insert = (tx, tz, rad, str) => {
      const dx = tx - cx, dz = tz - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 > 1400) return;
      // Find worst slot
      let worst = 0, worstD = treeDist2[0];
      for (let i = 1; i < MAX_TREE_SWIRLS; i++) {
        if (treeDist2[i] > worstD) { worstD = treeDist2[i]; worst = i; }
      }
      if (d2 < worstD) {
        treeDist2[worst] = d2;
        treePacked[worst].set(tx, tz, rad, str);
      }
    };

    if (mapId <= 2 && Array.isArray(spr)) {
      for (let i = 0; i < spr.length; i++) {
        const s = spr[i];
        const u = s.userData;
        if (!u || u.hide || !u.key || !TREE_KEY_RE.test(u.key)) continue;
        insert(u.x, u.z, Math.max(4.5, (u.w || 6) * 0.65), 0.9);
      }
    } else {
      const casters = zone && Array.isArray(zone.shadowCasters) ? zone.shadowCasters : null;
      if (casters && casters.length > 0) {
        for (let i = 0; i < casters.length; i++) {
          const c = casters[i];
          const u = c.userData;
          if (!u || !u.key || !TREE_KEY_RE.test(u.key)) continue;
          insert(c.position.x, c.position.z, Math.max(5.5, (c.scale?.x || 7) * 0.65), 0.9);
        }
      }
      const fixed = PERSP_TREE_ANCHORS[mapId];
      if (fixed) {
        for (let i = 0; i < fixed.length; i++) {
          insert(fixed[i][0], fixed[i][1], fixed[i][2], fixed[i][3]);
        }
      }
    }
  }

  const syncPayload = {
    dt: 0,
    t: 0,
    activeCount: 0,
    tierScale: 1,
    speedMul: 1,
    streak: 0,
    sprayFrac: 0,
    windDirX: 1,
    windDirZ: 0,
    windSpeed: 1,
    storm: 0,
    gustEnv: 0,
    gustPhase: 0,
    rain: 0,
    wet: 0,
    flash: 0,
    out: true,
    persp: null,
    cx: 0,
    cz: 0,
    hw: 24,
    hh: 15,
    ppu: 40,
    baseY: 0,
    camR: _camR,
    camU: _camU,
    kinds: kindIds,
    tints: tintCols,
    trees: treePacked,
    shelterBoxes,
    shelterFactors,
    ambR: 1,
    ambG: 1,
    ambB: 1,
  };

  const api = {
    fxMeshes,
    get gustPhase() { return gustTravel; },
    get shake() { return _shake; },
    get rainbow() { return _rainbow; },
    get mist() { return _mistState; },
    get lightning() { return _boltState; },
    get debrisBudget() { return _budget; },
    get lastMs() { return lastTimingMs; },

    update(dt, t, ctx) {
      const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
      const env = ctx.env;
      const mapId = Number.isFinite(ctx.map) ? ctx.map : 0;
      const mapEnv = getMapEnv(mapId);
      const out = ctx.out !== false && env.interior === null && env.exposure.outdoors > 0.01;
      const calm = !!ctx.calm;
      const swayOn = ctx.sway !== false && !calm;
      const flashesOn = ctx.flashes !== false && !calm;
      const densOpt = Number.isFinite(ctx.dens) ? clamp01(ctx.dens) : 1;

      // 1. Read ENV.events overrides (zero hardcoded sky/map locks)
      readStormEventOverrides(env, _evOv);

      // 2. One wind (ENV.wind) + monotonic traveling gust-front phase
      const wdx = env.wind.dirx;
      const wdz = env.wind.dirz;
      const rawSpeed = env.wind.speed * _evOv.windMul;
      const effWind = swayOn ? rawSpeed : 0;
      const storm = env.wx.storm;
      const gustEnv = env.wind.gust;
      const waveRate = 0.72 + 0.58 * Math.min(4.8, rawSpeed) + 0.45 * storm;
      gustTravel += Math.max(0, Math.min(0.1, dt)) * waveRate;

      // Drive wind.js (foliage sprites, grassland, field, embankment share windUniforms)
      windSway(t, effWind, wdx, wdz, gustEnv, gustTravel, storm);

      // 3. Camera basis & center anchor
      const pc = ctx.persp || null;
      if (pc && pc.cam) {
        pc.cam.updateMatrixWorld();
        _camR.setFromMatrixColumn(pc.cam.matrixWorld, 0).normalize();
        _camU.setFromMatrixColumn(pc.cam.matrixWorld, 1).normalize();
        pc.cam.getWorldDirection(_camFwd);
      } else {
        // Isometric camera at AZ0 = PI/4, elev = atan(1/sqrt(2))
        _camR.set(Math.SQRT1_2, 0, -Math.SQRT1_2);
        _camU.set(-0.408248, 0.816497, -0.408248);
        _camFwd.set(-0.57735, -0.57735, -0.57735);
      }

      const px = ctx.P ? ctx.P.x : (ctx.cp ? ctx.cp.x : 0);
      const pz = ctx.P ? ctx.P.z : (ctx.cp ? ctx.cp.z : 0);
      const cx = pc && pc.cam ? pc.cam.position.x + _camFwd.x * 18 : (ctx.cp ? ctx.cp.x : px);
      const cz = pc && pc.cam ? pc.cam.position.z + _camFwd.z * 18 : (ctx.cp ? ctx.cp.z : pz);
      const baseY = ctx.zone && typeof ctx.zone.elev === 'function' ? ctx.zone.elev(px, pz) : (mapEnv.rainFloor || 0);

      // 4. Player gust wave & shelter -> tiny gust camera shake
      const gustAtPlayer = sampleGustWave(px, pz, env.wind, gustTravel);
      const shelterAtPlayer = sampleWindShelter(px, pz, mapEnv);
      computeGustShake(env, gustAtPlayer, shelterAtPlayer, t, calm || !out, _shake);

      // 5. Storm debris budget, biome kinds, lee zones, tree swirl -> sync weather.js extended pool
      packShelters(mapEnv);
      packBiomeDebris(mapEnv, _evOv);
      computeDebrisBudget(env, mapEnv, {
        out: out && !(pc && pc.ground === false),
        sway: swayOn,
        density: densOpt,
        eventOverrides: _evOv,
      }, _budget);

      if (_budget.visible) {
        gatherNearestTrees(mapId, cx, cz, ctx.spr, ctx.zone);
      }

      if (weather && weather.stormHooks) {
        syncPayload.dt = dt;
        syncPayload.t = t;
        syncPayload.activeCount = _budget.activeCount;
        syncPayload.tierScale = _budget.tierScale;
        syncPayload.speedMul = _budget.speedMul;
        syncPayload.streak = _budget.streak;
        syncPayload.sprayFrac = _budget.sprayFrac;
        syncPayload.windDirX = wdx;
        syncPayload.windDirZ = wdz;
        syncPayload.windSpeed = effWind;
        syncPayload.storm = storm;
        syncPayload.gustEnv = gustEnv;
        syncPayload.gustPhase = gustTravel;
        syncPayload.rain = env.wx.rain;
        syncPayload.wet = env.wx.wet;
        syncPayload.flash = flashesOn ? env.wx.flash : 0;
        syncPayload.out = out;
        syncPayload.persp = pc;
        syncPayload.cx = ctx.cp ? ctx.cp.x : px;
        syncPayload.cz = ctx.cp ? ctx.cp.z : pz;
        syncPayload.hw = ctx.hw || 24;
        syncPayload.hh = ctx.hh || 15;
        syncPayload.ppu = ctx.ppu || 40;
        syncPayload.baseY = baseY;
        const skyH = env.sky.horizon;
        const kC = env.key.color;
        const kI = env.key.intensity;
        syncPayload.ambR = clamp01(lerp(0.55, 1.0, kI) * (0.55 + 0.45 * kC[0]) + skyH[0] * 0.25 + syncPayload.flash * 0.45);
        syncPayload.ambG = clamp01(lerp(0.58, 1.0, kI) * (0.55 + 0.45 * kC[1]) + skyH[1] * 0.25 + syncPayload.flash * 0.48);
        syncPayload.ambB = clamp01(lerp(0.64, 1.0, kI) * (0.55 + 0.45 * kC[2]) + skyH[2] * 0.25 + syncPayload.flash * 0.56);
        weather.stormHooks.sync(syncPayload);
      }

      // 6. Track rain thinning for rainbow
      const currRain = env.wx.rain;
      if (dt > 0) {
        const dropRate = Math.max(0, (prevRain - currRain) / Math.max(dt, 0.016));
        if (dropRate > 0.005) {
          rainThinning = clamp01(rainThinning + dropRate * 2.5 * dt);
        } else {
          rainThinning = Math.max(0, rainThinning - dt * 0.035);
        }
      }
      prevRain = currRain;

      // 7. New lightning bolt detection (for sky strike position seed)
      const currFlash = flashesOn ? env.wx.flash : 0;
      if (currFlash > 0.12 && prevFlash <= 0.12) {
        strikeSeed += 1;
      }
      prevFlash = currFlash;

      // 8. Rainbow + Internal Cloud Lightning Sky Shell
      computeRainbowState(env, rainThinning, _evOv, _rainbow);
      computeCloudLightning(env, t, strikeSeed, _evOv, _boltState);
      if (skyFxMesh && skyFxU) {
        const showSkyFx = out && !!pc && (_rainbow.active || (_boltState.active && flashesOn));
        skyFxMesh.visible = showSkyFx;
        if (showSkyFx) {
          if (ctx.cam) skyFxMesh.position.copy(ctx.cam.position);
          skyFxU.uT.value = t % 997;
          skyFxU.uRainbowOp.value = _rainbow.active ? _rainbow.opacity : 0;
          skyFxU.uAntiSun.value.set(_rainbow.antiSun.x, _rainbow.antiSun.y, _rainbow.antiSun.z);
          skyFxU.uFlash.value = flashesOn && _boltState.active ? _boltState.intensity : 0;
          skyFxU.uCloudDens.value = _boltState.cloudDensity;
          skyFxU.uSeamGlow.value = _boltState.seamGlow;
          skyFxU.uBoltDir.value.set(_boltState.boltDir.x, _boltState.boltDir.y, _boltState.boltDir.z);
          skyFxU.uBoltCol.value.set(_boltState.color[0], _boltState.color[1], _boltState.color[2]);
        }
      }

      // 9. Valley Mist Volume (strong in mist state, works on both iso and perspective maps)
      computeValleyMistState(env, mapEnv, _evOv, _mistState);
      if (valleyMistMesh && valleyMistGeo && valleyMistU) {
        const showMist = out && densOpt > 0.1 && _mistState.visible && !(pc && pc.ground === false);
        valleyMistMesh.visible = showMist;
        if (showMist) {
          const driftSp = 0.25 + Math.min(2.4, rawSpeed) * 0.65;
          mistDriftX += wdx * driftSp * dt;
          mistDriftZ += wdz * driftSp * dt;
          valleyMistGeo.instanceCount = _mistState.sheetCount;
          valleyMistU.uT.value = t % 997;
          valleyMistU.uStrength.value = _mistState.strength * densOpt;
          valleyMistU.uBaseY.value = baseY;
          valleyMistU.uPersp.value = pc ? 1 : 0;
          valleyMistU.uCenter.value.set(cx, cz);
          valleyMistU.uSpan.value.set(pc ? 96 : 84, pc ? 96 : 84);
          valleyMistU.uDrift.value.set(mistDriftX, mistDriftZ);
          // On iso maps, slightly lift mist tint on lightning flashes using sampled cloud density
          const isoFlashBoost = !pc && _boltState.active ? _boltState.intensity * 0.22 : 0;
          valleyMistU.uMistCol.value.set(
            clamp01(_mistState.color[0] + isoFlashBoost),
            clamp01(_mistState.color[1] + isoFlashBoost),
            clamp01(_mistState.color[2] + isoFlashBoost * 1.2)
          );
        }
      }

      if (t0 > 0) lastTimingMs = performance.now() - t0;
    },

    applyShake(cam, isPersp = false) {
      if (!cam || _shake.intensity <= 0.001) return;
      const scale = isPersp ? 0.65 : 1.0;
      const sx = _shake.x * scale;
      const sy = _shake.y * scale;
      cam.position.x += _camR.x * sx + _camU.x * sy;
      cam.position.y += _camR.y * sx + _camU.y * sy;
      cam.position.z += _camR.z * sx + _camU.z * sy;
    },
  };

  return api;
}
