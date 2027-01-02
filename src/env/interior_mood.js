import { windowView, fitGlass } from './window_view.js';
import {createApertureLighting, directApertureAt, directApertureStrength, solarDirectionInRoom, apertureOpen} from './window_sunlight.js';
// ===== A DIFFERENT SKY — INTERIOR MOOD & WINDOW LIGHT (Agent 5) =====
// Connects all 10 interiors (relay rooms 0-2 + 7 hub buildings) to the shared ENV state:
//   - Per-window light (pane tint + glow, sheared floor beam, volumetric shaft, cloud shadows,
//     lightning flash, rain streaks on glass disabled at quality tier 0)
//   - Simple window-light cards for rooms lacking window art (flagged in INTERIOR_ART_NOTES)
//   - Room mood (lamp storm flicker, dust motes in sun beams, damp/dimmer rain grade, readable)
//   - Doorway openness: updates ENV.interior.openness (0..1) as player approaches open exterior doors
//     and blends outdoor weather light in (shared with Agent 4 audio).
//
// Zero Three.js lights added beyond the existing budget. Zero per-frame allocations.
// Pure math exports run in Node.js without Three.js.

import { MAP_ENV, getInteriorEnv } from './maps_env.js';
import {isCityInterior} from '../station/city_interiors.js';
import { isBaseInterior } from '../station/base_interiors_layout.js';
import { isVillageInterior } from '../station/village_interiors.js';
import { baseGlassRunoff, BASE_GLASS_RAIN_FRAG, GLASS_RIVULET_COUNT, glassGrid } from './base_glass_rain.js';

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = clamp01(t); return t * t * (3 - 2 * t); };
const smoothstep = (e0, e1, x) => smooth((x - e0) / (e1 - e0));

function mixRgb(a, b, t, out) {
  const k = clamp01(t);
  out[0] = a[0] + (b[0] - a[0]) * k;
  out[1] = a[1] + (b[1] - a[1]) * k;
  out[2] = a[2] + (b[2] - a[2]) * k;
  return out;
}

// Explicit inventory of added window-light cards for Siharu to replace with painted wall art later
export const INTERIOR_ART_NOTES = (() => {
  const notes = [];
  const list = [...(MAP_ENV[0]?.interiors||[]), ...(MAP_ENV[7]?.interiors||[])];
  for (let i = 0; i < list.length; i++) {
    const room = list[i];
    const wins = room.windows || [];
    for (let j = 0; j < wins.length; j++) {
      const w = wins[j];
      if (w.card) {
        notes.push({
          roomId: room.id,
          roomName: room.name,
          windowIndex: j,
          pos: w.pos,
          size: w.size,
          facing: w.facing,
          cardStyle: w.cardStyle || 'metal',
          note: w.artNote || 'Simple window-light card added where wall sprite lacks window art.',
        });
      }
    }
  }
  return notes;
})();

// ---------- Pure Math Helpers (Node-safe, zero allocations when `out` supplied) ----------

const _doorOut = { openness: 0.2, doorProximity: 0, hasExteriorDoor: false };

/**
 * Computes doorway openness (0..1) from player position local to the room origin (IX, IZ).
 * Compatible with Agent 4's audio openness model.
 */
export function computeDoorwayOpenness(desc, localX, localZ, out = _doorOut, flags = null) {
  if (!desc) {
    out.openness = 0.2;
    out.doorProximity = 0;
    out.hasExteriorDoor = false;
    return out;
  }
  const base = clamp01(Number.isFinite(desc.baseOpenness) ? desc.baseOpenness : 0.2);
  const door = desc.door;
  const hasExt = !!(door && Array.isArray(door.pos) && door.exterior !== false && !(desc.id==='cottage' && flags?.bolted));
  out.hasExteriorDoor = hasExt;
  if (!hasExt) {
    out.doorProximity = 0;
    out.openness = base;
    return out;
  }
  const dx = (Number.isFinite(localX) ? localX : 0) - door.pos[0];
  const dz = (Number.isFinite(localZ) ? localZ : 0) - door.pos[2];
  const dist = Math.hypot(dx, dz);
  // Smooth ramp as player approaches within 4.2m down to 0.85m of the doorway threshold
  const prox = smoothstep(4.2, 0.85, dist);
  const ajar = clamp01(Number.isFinite(door.ajar) ? door.ajar : 0.72);
  out.doorProximity = prox;
  out.openness = clamp01(base + (1 - base) * prox * ajar);
  return out;
}

// Fixture inventory follows the actual authored sources, not the old
// scene-wide helper point lights. The pump note explicitly leaves only the
// RADIO breaker on; the watchtower wall lamp is off, despite the warm lens
// mentioned in its observation. No base / ruin electrical power is invented.
const NO_PRACTICAL={key:0,accent:0,practical:0,glow:0,emergency:false};
const ROOM_PRACTICALS={
  city_underground:{key:0,accent:.75,practical:.35,glow:0,emergency:false},
  relay0:{key:1,accent:1,practical:1,glow:1,emergency:true},
  relay1:{key:.88,accent:1,practical:.92,glow:1,emergency:true},
  relay2:{key:1,accent:1,practical:1,glow:1,emergency:true},
  cottage:{key:1,accent:1,practical:1,glow:1,emergency:false},
  rain_cabin:{key:.93,accent:1,practical:.96,glow:1,emergency:false},
  booth:{key:1,accent:1,practical:1,glow:1,emergency:true},
  shed:{key:.83,accent:1,practical:.92,glow:1,emergency:true},
  depot:{key:.82,accent:.86,practical:.90,glow:1,emergency:true},
  wtower:{key:0,accent:.28,practical:.12,glow:1,emergency:false},
  wtch:NO_PRACTICAL,ruin:NO_PRACTICAL,
  army_command:NO_PRACTICAL,army_mess:NO_PRACTICAL,army_stores:NO_PRACTICAL,
};
const _powerOut={key:0,accent:0,practical:0,glow:0,backup:false};
export function computeInteriorLighting(desc,flags=null,out=_powerOut){
  const p=ROOM_PRACTICALS[desc?.id]||NO_PRACTICAL;
  const backup=!!flags?.backup&&p.emergency;
  out.key=p.key*(backup?1.14:1);
  out.accent=p.accent*(backup?1.10:1);
  out.practical=clamp01(p.practical*(backup?1.10:1));
  out.glow=p.glow;
  out.backup=backup;
  return out;
}
export function exteriorLightning(env){
  const wx=env?.wx;
  return clamp01(Number.isFinite(wx?.flashExterior)?wx.flashExterior:(wx?.flash||0));
}
export function windowTransmission(win){
  const base=win?.kind==='boarded'?.62:win?.kind==='slit'?.70:
    win?.kind==='opening'||win?.hasGlass===false?1:.86;
  return base*(1-clamp01(win?.curtain??0));
}
const _apertureOut={window:0,door:0,reach:0};
export function roomApertures(desc,openness,flags=null,out=_apertureOut){
  let area=0;
  for(const w of desc?.windows||[]){
    const size=w.size;
    area+=(size?.[0]||0)*(size?.[1]||0)*windowTransmission(w);
  }
  const win=1-Math.exp(-area/9.5);
  const ext=desc?.door&&desc.door.exterior!==false&&!(desc.id==='cottage'&&flags?.bolted);
  const base=clamp01(desc?.baseOpenness??0);
  const prox=clamp01((openness-base)/Math.max(.01,1-base));
  const door=ext?clamp01((desc.door.ajar??.72)*(.09+.68*prox)):0;
  const roof=desc?.openRoof ? .88 : 0;
  out.window=1-(1-win)*(1-roof);
  out.door=door;
  out.reach=1-(1-out.window)*(1-door);
  return out;
}

const _winColorNoon = [0.98, 0.96, 0.90];
const _winColorSunset = [1.0, 0.64, 0.34];
const _winColorNight = [0.46, 0.62, 0.92];
const _winColorRain = [0.56, 0.62, 0.69];
const _winColorBlack = [0.24, 0.20, 0.34];
const _winColorFlash = [0.88, 0.94, 1.0];
const _paneDarkNight = [0.06, 0.11, 0.24];
const _paneDarkRain = [0.22, 0.26, 0.31];
const _paneDarkBlack = [0.07, 0.06, 0.12];
const _tmpRgb = [0, 0, 0];

const _winOut = {
  color: [1, 1, 1],
  paneTint: [0.5, 0.5, 0.6],
  paneTintAlpha: 0.3,
  intensity: 0.5,
  beamIntensity: 0.4,
  beamLength: 3.0,
  beamShear: 0,
  shaftOpacity: 0.08,
  cloudPass: 1,
  flash: 0,
  rainStreaks: 0,
};

/**
 * Computes window light colour, intensity, floor beam geometry, animated cloud shadow factor,
 * lightning flash lift, and rain-on-glass streak factor for one window.
 */
export function computeWindowLight(env, win, t = 0, out = _winOut) {
  const e = env || {};
  const sun = e.sun || { up: true, elev: 0.4, color: _winColorNoon, intensity: 0.7, dir: { x: 0.5, y: 0.5, z: 0.5 } };
  const moon = e.moon || { up: false, illum: 0.5, color: _winColorNight, intensity: 0.2, dir: { x: 0, y: 0.2, z: 0.98 } };
  const key = e.key || { body: 'sun', color: _winColorNoon, intensity: 0.7, dir: { x: 0.5, y: 0.5, z: 0.5 } };
  const sky = e.sky || { zenith: _winColorNight, horizon: _winColorNoon, glow: _winColorSunset };
  const cloud = e.cloud || { coverage: 0.1, density: null, dirx: 1, dirz: 0, speed: 0.02 };
  const wx = e.wx || { name: 'clear', rain: 0, wet: 0, storm: 0, flash: 0 };
  const wind = e.wind || { dirx: 1, dirz: 0, speed: 1, gust: 0 };
  const qualityTier = e.quality && Number.isFinite(e.quality.tier) ? e.quality.tier : 1;

  const rain = clamp01(wx.rain || 0);
  const storm = clamp01(wx.storm || 0);
  // Actual sky strike passes through this aperture once (boarded / slit / glass / open).
  const flash = exteriorLightning(e) * windowTransmission(win);
  const cov = clamp01(cloud.coverage || 0);
  const isBlack = wx.name === 'black';

  // Time-of-day regime weights from solar elevation & active key body
  const se = Number.isFinite(sun.elev) ? sun.elev : Math.asin(clamp(sun.dir ? sun.dir.y : 0.3, -1, 1));
  const dayK = smoothstep(-0.02, 0.32, se);
  const lowSunK = smoothstep(-0.08, 0.03, se) * (1 - smoothstep(0.16, 0.42, se));
  const nightK = 1 - smoothstep(-0.08, 0.06, se);

  // Sample spatial cloud shadow at this window's world-offset UV
  const pos = (win && win.pos) || [0, 2.5, -5];
  const facing = (win && win.facing) || [0, 0, -1];
  const u = pos[0] * 0.11 + facing[0] * 0.35;
  const v = pos[2] * 0.11 + facing[2] * 0.35;
  let cDens = cov * 0.6;
  if (typeof cloud.density === 'function') {
    const sampled = cloud.density(u, v, t);
    if (Number.isFinite(sampled)) cDens = clamp01(sampled);
  }
  // Animated cloud transmittance: moving clouds noticeably dim/brighten beams in cloudy weather
  const cloudMod = clamp01(0.22 + cov * 0.78);
  const cloudPass = clamp(1 - cDens * cloudMod * 0.78, 0.16, 1.0);

  // Overcast/rain flatness factor (flattens directional beams into grey diffuse sky light)
  const overcastFlat = clamp01(Math.max(rain * 0.92, smoothstep(0.68, 0.98, cov) * 0.72));

  // Window facing directional boost (soft enough that cutaway walls both respond gracefully)
  const kdx = key.dir ? key.dir.x : 0.4;
  const kdy = key.dir ? key.dir.y : 0.4;
  const kdz = key.dir ? key.dir.z : 0.4;
  const hLen = Math.hypot(kdx, kdz) || 1;
  const hnx = kdx / hLen;
  const hnz = kdz / hLen;
  const dotFace = facing[0] * hnx + facing[2] * hnz;
  const facingWeight = 0.74 + 0.26 * (0.5 + 0.5 * dotFace);

  // Tangential shear along the wall so floor beams sweep gently across the 24h cycle
  // Rig tangents point along +x on the back wall and +z on the side wall.
  // Project away from the key on either axis, including left-wall windows.
  const tang = Math.abs(facing[2]) > Math.abs(facing[0]) ? -hnx : -hnz;
  const beamShear = clamp(tang * 0.58, -0.52, 0.52) * (1 - overcastFlat * 0.65);

  // Base light colour: noon neutral-warm -> sunset warm amber -> night cold blue -> rain flat grey
  const col = out.color;
  mixRgb(_winColorNight, _winColorNoon, dayK, col);
  // Blend live key/sky tint in clear/partly cloudy day
  if (key.color && dayK > 0.05) {
    mixRgb(col, key.color, 0.45 * dayK, col);
  }
  // Warm low-sun sunset/dawn glow
  if (lowSunK > 0.01) {
    mixRgb(_winColorSunset, sky.glow || _winColorSunset, 0.35, _tmpRgb);
    mixRgb(col, _tmpRgb, clamp01(lowSunK * 0.92 * (1 - overcastFlat * 0.75)), col);
  }
  // Cold silver-blue moonlight at night
  if (nightK > 0.01) {
    mixRgb(_winColorNight, moon.color || _winColorNight, 0.45, _tmpRgb);
    mixRgb(col, _tmpRgb, nightK * 0.85, col);
  }
  // Flat slate-grey overcast in rain/storm
  if (overcastFlat > 0.01) {
    // Slightly darker slate at night in rain, flatter cool grey by day
    _tmpRgb[0] = lerp(0.24, _winColorRain[0], dayK * 0.85 + 0.15);
    _tmpRgb[1] = lerp(0.30, _winColorRain[1], dayK * 0.85 + 0.15);
    _tmpRgb[2] = lerp(0.40, _winColorRain[2], dayK * 0.85 + 0.15);
    mixRgb(col, _tmpRgb, overcastFlat * 0.85, col);
  }
  if (isBlack) {
    mixRgb(col, _winColorBlack, 0.85, col);
  }
  // Lightning flash pours stark cold white-blue through every window
  if (flash > 0.005) {
    mixRgb(col, _winColorFlash, clamp01(flash * 0.92), col);
  }

  // Intensity & beam strength
  const moonIllum = Number.isFinite(moon.illum) ? moon.illum : 0.6;
  const sunStrength = clamp01(Math.max(sun.intensity || 0, dayK * 0.82 + lowSunK * 0.62));
  const moonStrength = (0.30 + 0.44 * moonIllum) * (0.45 + 0.55 * (moon.up ? 1 : 0.35));

  const clearDirect = lerp(moonStrength, sunStrength, 1 - nightK) * facingWeight * cloudPass;
  const rainDiffuse = lerp(0.18, 0.42, dayK) * (1 - storm * 0.25) * (0.7 + 0.3 * cloudPass);
  let intensity = lerp(clearDirect, rainDiffuse, overcastFlat);
  if (isBlack) intensity *= 0.45;
  intensity = clamp01(intensity + flash * 0.95);

  // Floor beam intensity (strongest in clear/partly cloudy sun or bright moonlight; soft in rain; snaps on flash)
  const kindMul = win && win.kind === 'slit' ? 0.72
    : win && win.kind === 'boarded' ? 0.84
    : win && win.kind === 'opening' ? 1.12
    : 1.0;
  let beamIntensity = (clearDirect * (1 - overcastFlat * 0.72) + rainDiffuse * overcastFlat * 0.36) * kindMul;
  if (isBlack) beamIntensity *= 0.4;
  beamIntensity = clamp01(beamIntensity + flash * 0.88);

  // Beam length across the floor: short at high noon, long dramatic beams at sunset/dawn, moderate at night, short diffuse in rain
  const elevAbs = clamp(Math.abs(kdy), 0.08, 0.92);
  const baseLen = lerp(6.2, 2.5, smoothstep(0.10, 0.66, elevAbs));
  const sunsetBoost = lowSunK * 1.15 * (1 - overcastFlat);
  const rainShorten = lerp(1.0, 0.44, overcastFlat);
  const sizeH = (win && win.size && win.size[1]) || 1.5;
  const beamLength = clamp((baseLen + sunsetBoost) * rainShorten * (0.78 + 0.16 * sizeH), 1.6, 7.2);

  // Volumetric shaft opacity (subtle diagonal air rays in clear/sunset sun & bright moon, vanishes in flat rain unless flashing)
  const directShaft = smoothstep(.01,.38,dotFace) * clearDirect * (1 - overcastFlat) * (1 - rain) * (0.65 + 0.75 * lowSunK) * (nightK > 0.5 ? 0.52 : 1.0);
  const shaftOpacity = clamp(directShaft * 0.32 * kindMul + flash * 0.18, 0, 0.28);

  // Normal-blended pane tint (darkens daytime-painted window art at night/rain, warms at sunset)
  const pt = out.paneTint;
  if (isBlack) {
    pt[0] = _paneDarkBlack[0]; pt[1] = _paneDarkBlack[1]; pt[2] = _paneDarkBlack[2];
    out.paneTintAlpha = 0.66 * (1 - flash * 0.85);
  } else if (nightK > 0.45) {
    mixRgb(_paneDarkNight, col, 0.28 + 0.25 * moonIllum, pt);
    out.paneTintAlpha = clamp((0.58 - 0.14 * moonIllum) * nightK * (1 - flash * 0.85), 0.08, 0.64);
  } else if (overcastFlat > 0.35) {
    mixRgb(_paneDarkRain, col, 0.38, pt);
    out.paneTintAlpha = clamp(0.28 + overcastFlat * 0.26, 0.15, 0.54) * (1 - flash * 0.85);
  } else {
    pt[0] = col[0]; pt[1] = col[1]; pt[2] = col[2];
    out.paneTintAlpha = clamp(0.14 + lowSunK * 0.24, 0.10, 0.38);
  }
  if (flash > 0.05) {
    mixRgb(pt, _winColorFlash, flash * 0.9, pt);
  }

  // Rain streaks on glass: strictly disabled at quality tier 0 or on glassless openings
  const hasGlass = !win || win.hasGlass !== false;
  const windBoost = 0.55 + 0.45 * clamp01((wind.speed || 1) / 2.4);
  const rainStreaks = (qualityTier > 0 && hasGlass && rain > 0.02)
    ? clamp01(rain * windBoost)
    : 0;

  out.intensity = intensity;
  out.beamIntensity = beamIntensity;
  out.beamLength = beamLength;
  out.beamShear = beamShear;
  out.shaftOpacity = shaftOpacity;
  out.cloudPass = cloudPass;
  out.flash = flash;
  out.rainStreaks = rainStreaks;
  return out;
}

/**
 * Computes lamp glow / light flicker multiplier for an interior light source.
 * Calm warm pulse in clear weather; gust-driven flicker and brief voltage dips in storms.
 * Always keeps a readable floor so rooms never turn pitch black.
 */
export function computeLampFlicker(env, t = 0, phase = 0, kind = 'lantern') {
  const wx = (env && env.wx) || {};
  const wind = (env && env.wind) || {};
  const storm = clamp01(wx.storm || 0);
  const gust = clamp01(wind.gust || 0);
  const flash = exteriorLightning(env);

  if (kind === 'mon') {
    const base = 0.82 + 0.18 * Math.sin(t * 5 + phase) * (Math.sin(t * 23 + phase) > 0.94 ? 0.6 : 1);
    const stormDip = storm > 0.15
      ? (Math.sin(t * 31 + phase * 1.7) > (0.92 - storm * 0.14) ? (0.35 * storm) : 0)
      : 0;
    return clamp(base - stormDip + flash * 0.12, 0.45, 1.15);
  }
  if (kind === 'led') {
    const base = Math.sin(t * 2.3 + phase) > -0.2 ? 1.0 : 0.35;
    const jitter = storm > 0.25 && Math.sin(t * 27 + phase) > 0.85 ? 0.55 : 1.0;
    return clamp(base * jitter, 0.28, 1.05);
  }
  // Lantern / ceiling / wall lamp
  const calmPulse = 0.86 + 0.14 * Math.sin(t * 7.5 + phase) * Math.sin(t * 3.1 + phase);
  // ENV.wind.gust is ~0.41 at steady wind (gustRatio=1.0), so only surges above 0.50 are gusts
  const gustSurge = clamp01((gust - 0.50) / 0.50);
  if (storm <= 0.08 && gustSurge <= 0.02 && flash <= 0.05) {
    return clamp(calmPulse, 0.72, 1.04);
  }
  // Organic multi-frequency storm flicker + brief power dip during lightning/gusts
  const tremor = Math.sin(t * 17.3 + phase) * Math.sin(t * 6.7 + phase * 1.3);
  const dipWave = Math.sin(t * 2.9 + phase * 0.7) * Math.sin(t * 11.4 + phase);
  const brownout = dipWave > (0.84 - storm * 0.18) ? (0.32 * storm + 0.14 * gustSurge) : 0;
  const flashDip = flash > 0.25 ? flash * 0.18 : 0;
  const flick = calmPulse + tremor * (0.14 * storm + 0.07 * gustSurge) - brownout - flashDip;
  return clamp(flick, 0.48, 1.12);
}

const _moodOut = {
  openness: 0.2,
  doorProximity: 0,
  windowView: 0.5,
  spriteTintMul: [1, 1, 1],
  keyLightMul: 1, accentLightMul: 1, glowLightMul: 1, practical: 1, outsideReach: 0,
  hemiColor: [0.35, 0.47, 0.63],
  hemiIntensity: 0.5,
  dlColor: [0.44, 0.56, 0.75],
  dlIntensity: 0.4,
  iLColor: [0.5, 0.66, 1.0],
  iLIntensity: 0.12,
  drifterTint: [1, 1, 1],
  postDark: 0,
  dustStrength: 0,
  doorSpillColor: [0.8, 0.8, 0.8],
  doorSpillOpacity: 0,
  cloudPass: 1,
  flash: 0,
};

const _noonTint = [1.04, 1.03, 1.00];
const _sunsetTint = [1.07, 0.95, 0.84];
const _nightTint = [0.84, 0.89, 1.03];
const _rainTint = [0.80, 0.85, 0.92];
const _blackTint = [0.72, 0.70, 0.82];
const _baseHemi = [0.35, 0.47, 0.63];
const _baseDl = [0.44, 0.56, 0.75];

/**
 * Computes room-level mood grading, lamp/scene light modulation, doorway outdoor blend,
 * and dust-mote strength from ENV + interior descriptor + live openness.
 */
export function computeRoomMood(env, desc, openness = 0.2, t = 0, out = _moodOut, flags = null) {
  const e = env || {};
  const sun = e.sun || { up: true, elev: 0.4, color: _winColorNoon, intensity: 0.7, dir: { x: 0.5, y: 0.5, z: 0.5 } };
  const moon = e.moon || { up: false, illum: 0.5, color: _winColorNight, intensity: 0.2 };
  const key = e.key || { body: 'sun', color: _winColorNoon, intensity: 0.7 };
  const sky = e.sky || { zenith: _baseHemi, horizon: _winColorNoon, glow: _winColorSunset };
  const cloud = e.cloud || { coverage: 0.1, density: null };
  const wx = e.wx || { name: 'clear', rain: 0, wet: 0, storm: 0, flash: 0 };
  const qualityTier = e.quality && Number.isFinite(e.quality.tier) ? e.quality.tier : 1;

  const rain = clamp01(wx.rain || 0);
  const wet = clamp01(wx.wet || 0);
  const storm = clamp01(wx.storm || 0);
  const skyFlash = exteriorLightning(e);
  const cov = clamp01(cloud.coverage || 0);
  const isBlack = wx.name === 'black';
  const open = clamp01(openness);

  const se = Number.isFinite(sun.elev) ? sun.elev : Math.asin(clamp(sun.dir ? sun.dir.y : 0.3, -1, 1));
  const dayK = smoothstep(-0.02, 0.32, se);
  const lowSunK = smoothstep(-0.08, 0.03, se) * (1 - smoothstep(0.16, 0.42, se));
  const nightK = 1 - smoothstep(-0.08, 0.06, se);

  const wins = (desc && Array.isArray(desc.windows)) ? desc.windows : [];
  const winCount = wins.length;
  const openRoof = !!(desc && desc.openRoof);
  const apertures=roomApertures(desc,open,flags,_apertureOut);
  const windowView=apertures.window, outsideReach=apertures.reach;
  const flash=skyFlash*outsideReach, doorFlash=skyFlash*apertures.door;
  const source=computeInteriorLighting(desc,flags,_powerOut);
  // Diffuse daylight can still illuminate unpowered buildings, but the
  // shadowed room has no persistent phantom lamp. Keep dark art legible.
  const exteriorFill=outsideReach*(.13+.76*dayK*(1-.55*rain)+.08*(moon.illum??.5));
  const roomFill=.55+.45*source.practical+.30*exteriorFill*(1-source.practical);

  // Room-center cloud shadow sample
  let cDens = cov * 0.5;
  if (typeof cloud.density === 'function') {
    const s = cloud.density(0.15, -0.15, t);
    if (Number.isFinite(s)) cDens = clamp01(s);
  }
  const cloudPass = clamp(1 - cDens * clamp01(0.25 + cov * 0.75) * 0.65, 0.28, 1.0);
  const overcastFlat = clamp01(Math.max(rain * 0.9, smoothstep(0.68, 0.98, cov) * 0.7));

  // 1. Room sprite/floor tint multiplier (subtle, readable, weather-responsive)
  const st = out.spriteTintMul;
  mixRgb(_nightTint, _noonTint, dayK, st);
  if (lowSunK > 0.01) {
    mixRgb(st, _sunsetTint, clamp01(lowSunK * 0.85 * (1 - overcastFlat * 0.7)), st);
  }
  const dampFactor = clamp01(rain * 0.75 + wet * 0.25 + storm * 0.2);
  if (dampFactor > 0.01) {
    mixRgb(st, _rainTint, dampFactor * 0.78, st);
  }
  if (isBlack) {
    mixRgb(st, _blackTint, 0.65, st);
  }
  // Scale tint deviation by how much exterior light enters the room (enclosed rooms stay steadier)
  const tintWeight = 0.52 + 0.48 * outsideReach;
  st[0] = lerp(1.0, st[0], tintWeight);
  st[1] = lerp(1.0, st[1], tintWeight);
  st[2] = lerp(1.0, st[2], tintWeight);

  // Subtle cloud-pass breathing on rooms with large openings / collapsed roof
  const cloudDip = (1 - cloudPass) * (0.06 + 0.12 * (openRoof ? 1 : windowView)) * dayK;
  st[0] *= (1 - cloudDip);
  st[1] *= (1 - cloudDip);
  st[2] *= (1 - cloudDip * 0.85);

  // Doorway openness blends outdoor sky light into the room
  const extSky = sky.horizon || _winColorNoon;
  const openBlend = clamp01(apertures.door * 0.34 * (0.4 + 0.6 * dayK));
  if (openBlend > 0.005) {
    st[0] = lerp(st[0], clamp(0.75 + extSky[0] * 0.42, 0.72, 1.16), openBlend);
    st[1] = lerp(st[1], clamp(0.75 + extSky[1] * 0.42, 0.72, 1.14), openBlend);
    st[2] = lerp(st[2], clamp(0.78 + extSky[2] * 0.45, 0.75, 1.18), openBlend);
  }

  // Dark fixtures and walls remain dark; outdoor strikes reveal the room
  // briefly. More responsive when there is no existing artificial light.
  st[0]*=roomFill;st[1]*=roomFill;st[2]*=roomFill;
  const minR=.43+.27*source.practical, minG=.45+.27*source.practical, minB=.48+.27*source.practical;
  const fLift=flash*(.44+.12*(1-source.practical));
  st[0]=clamp(st[0]+fLift*.84,minR,1.48);
  st[1]=clamp(st[1]+fLift*.92,minG,1.52);
  st[2]=clamp(st[2]+fLift*1.05,minB,1.62);

  // 2. Room key PointLight modulation (gentle storm flicker + damp dimming)
  const roomFlick = computeLampFlicker(e, t, 1.7, 'lantern');
  const dampDim = 1 - rain * 0.14 - storm * 0.08;
  const fixtureFlick = clamp(lerp(1.0, roomFlick, 0.25 + 0.65 * storm) * dampDim, 0.62, 1.12);
  const keyLightMul=fixtureFlick*source.key;

  // 3. Existing scene lights indoors (hemi, dl, iL) — zero new lights added
  const hc = out.hemiColor;
  mixRgb(_baseHemi, sky.horizon || _baseHemi, 0.35 + 0.35 * outsideReach, hc);
  if (lowSunK > 0.02) mixRgb(hc, _winColorSunset, lowSunK * 0.45 * (1 - overcastFlat * 0.7), hc);
  if (flash > 0.01) mixRgb(hc, _winColorFlash, flash * 0.85, hc);

  const dc = out.dlColor;
  mixRgb(_baseDl, key.color || _baseDl, 0.38 + 0.35 * outsideReach, dc);
  if (nightK > 0.5) mixRgb(dc, _winColorNight, 0.55, dc);
  if (flash > 0.01) mixRgb(dc, _winColorFlash, flash * 0.9, dc);

  const hemiIntensity = clamp(
    (0.42 + 0.18 * dayK * outsideReach + 0.16 * apertures.door - rain * 0.08)*roomFill + flash * .67,
    0.18, 1.25
  );
  const dlIntensity = clamp(
    (0.32 + 0.22 * dayK * cloudPass * outsideReach + 0.14 * apertures.door - rain * 0.07)*roomFill + flash * .86,
    0.14, 1.35
  );

  // Subtle iL fill light tinted by exterior sky/doorway
  const ic = out.iLColor;
  mixRgb(_baseHemi, hc, 0.65, ic);
  const iLIntensity = clamp((0.11 + 0.10 * apertures.door * (0.35 + 0.65 * dayK))*roomFill
    +(source.backup ? .09 : 0)+flash*.28, .05, .46);

  // 4. Subtle drifter tint indoors (stays balanced so drifter never blows out or goes black)
  const dtc = out.drifterTint;
  dtc[0] = clamp(st[0], 0.80, 1.22);
  dtc[1] = clamp(st[1], 0.82, 1.24);
  dtc[2] = clamp(st[2], 0.85, 1.28);

  // 5. Post-shader indoor damp darkening (gentle in rain/storm, keeps readability high)
  const postDark = clamp(
    (rain * 0.10 + storm * 0.04 + (isBlack ? 0.08 : 0) + .035*(1-source.practical)*(1-.65*dayK*outsideReach)) * (1 - dayK * 0.22) * (1 - flash * 0.9),
    0, 0.15
  );

  // 6. Dust motes in sun beams (clear/partly-cloudy daytime sun, tier > 0, no rain)
  const dustStrength = (qualityTier > 0 && winCount > 0 && !isBlack && rain < 0.15)
    ? clamp01((dayK * 0.72 + lowSunK * 0.95) * (1 - rain * 6.5) * (1 - overcastFlat * 1.25) * smoothstep(0.30, 0.75, cloudPass))
    : 0;

  // 7. Doorway outdoor light spill colour & opacity
  const dsc = out.doorSpillColor;
  mixRgb(_winColorNight, _winColorNoon, dayK, dsc);
  if (lowSunK > 0.01) mixRgb(dsc, _winColorSunset, lowSunK * 0.85 * (1 - overcastFlat * 0.75), dsc);
  if (overcastFlat > 0.01) mixRgb(dsc, _winColorRain, overcastFlat * 0.8, dsc);
  if (isBlack) mixRgb(dsc, _winColorBlack, 0.85, dsc);
  if (doorFlash > 0.005 || openRoof&&flash>0.005) mixRgb(dsc, _winColorFlash, openRoof?flash:doorFlash, dsc);
  const doorBaseVis = lerp(0.22 + 0.22 * (moon.illum ?? 0.5), 0.52, dayK) * (1 - overcastFlat * 0.32);
  const doorSpillOpacity = clamp((doorBaseVis * apertures.door + doorFlash * 0.55) * (0.55 + 0.45 * cloudPass), 0, 0.78);

  out.openness = open;
  out.windowView = windowView;
  out.keyLightMul = keyLightMul;
  out.accentLightMul = fixtureFlick*source.accent;
  out.glowLightMul = source.glow;
  out.practical=source.practical;
  out.outsideReach=outsideReach;
  out.hemiIntensity = hemiIntensity;
  out.dlIntensity = dlIntensity;
  out.iLIntensity = iLIntensity;
  out.postDark = postDark;
  out.dustStrength = dustStrength;
  out.doorSpillOpacity = doorSpillOpacity;
  out.cloudPass = cloudPass;
  out.flash = flash;
  return out;
}

// ---------- Procedural Textures & Shaders (browser / Three.js, created once and shared) ----------

let _shared = null;

function makeWindowCardTex(T, style) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 96;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 128, 96);

  const isWood = style === 'wood';
  // Outer drop shadow on wall
  g.fillStyle = 'rgba(8,10,14,0.58)';
  g.fillRect(6, 8, 118, 84);

  // Dark pixel-art outline
  g.fillStyle = '#141317';
  g.fillRect(4, 4, 120, 86);

  // Outer frame body (weathered timber or riveted steel)
  g.fillStyle = isWood ? '#4e3927' : '#3a424a';
  g.fillRect(7, 7, 114, 80);

  // Subtle top/left highlight bevel
  g.fillStyle = isWood ? '#6c5139' : '#56616c';
  g.fillRect(7, 7, 114, 3);
  g.fillRect(7, 7, 3, 80);

  // Recess interior shadow
  g.fillStyle = '#1b1d24';
  g.fillRect(14, 14, 100, 62);

  // Subtle translucent glass backing (modulated by pane tint + glow layers on top)
  const grad = g.createLinearGradient(0, 16, 0, 74);
  grad.addColorStop(0, 'rgba(138,158,176,0.72)');
  grad.addColorStop(0.55, 'rgba(104,122,140,0.68)');
  grad.addColorStop(1, 'rgba(68,80,96,0.72)');
  g.fillStyle = grad;
  g.fillRect(16, 16, 96, 58);

  // Subtle diagonal glass reflection streak
  g.fillStyle = 'rgba(210,224,236,0.14)';
  g.beginPath();
  g.moveTo(22, 16); g.lineTo(42, 16); g.lineTo(24, 74); g.lineTo(16, 74);
  g.closePath(); g.fill();

  // Mullions (2x2 for wood cottage; 3-bay vertical industrial for metal clerestory)
  g.fillStyle = '#18171c';
  if (isWood) {
    g.fillRect(61, 14, 6, 62);
    g.fillRect(14, 42, 100, 6);
    g.fillStyle = '#533d2b';
    g.fillRect(62, 14, 4, 62);
    g.fillRect(14, 43, 100, 4);
  } else {
    g.fillRect(46, 14, 5, 62);
    g.fillRect(78, 14, 5, 62);
    g.fillStyle = '#48525c';
    g.fillRect(47, 14, 3, 62);
    g.fillRect(79, 14, 3, 62);
    // Corner grime/rust specks
    g.fillStyle = 'rgba(110,64,34,0.45)';
    g.fillRect(8, 72, 12, 6);
    g.fillRect(108, 70, 12, 8);
  }

  // Weathered sill along bottom
  g.fillStyle = '#141317';
  g.fillRect(2, 76, 124, 14);
  g.fillStyle = isWood ? '#664c35' : '#4f5963';
  g.fillRect(4, 78, 120, 6);
  g.fillStyle = isWood ? '#3d2c1e' : '#313840';
  g.fillRect(4, 84, 120, 4);

  const tx = new T.CanvasTexture(c);
  tx.magFilter = T.LinearFilter;
  tx.minFilter = T.LinearMipmapLinearFilter;
  return tx;
}

function makePaneGlowTex(T, kind) {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 64, 64);

  // Soft rectangular feathered light pane
  const rad = g.createRadialGradient(32, 32, 6, 32, 32, 32);
  rad.addColorStop(0, 'rgba(255,255,255,0.95)');
  rad.addColorStop(0.55, 'rgba(255,255,255,0.68)');
  rad.addColorStop(0.85, 'rgba(255,255,255,0.18)');
  rad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rad;
  g.fillRect(0, 0, 64, 64);

  if (kind === 'boarded') {
    // Relay tower windows: lower 45% has horizontal wooden boards with narrow light slits
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = 'rgba(0,0,0,0.84)';
    g.fillRect(0, 34, 64, 8);
    g.fillRect(0, 45, 64, 8);
    g.fillRect(0, 56, 64, 8);
    g.globalCompositeOperation = 'source-over';
  }
  const tx = new T.CanvasTexture(c);
  tx.magFilter = T.LinearFilter;
  tx.minFilter = T.LinearMipmapLinearFilter;
  return tx;
}

function makeFloorBeamTex(T, kind) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 128, 128);

  // UV v=1 is near wall (top of canvas y=0), v=0 is far end into room (bottom y=128)
  const grad = g.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0.0, 'rgba(255,255,255,0.0)');
  grad.addColorStop(0.07, 'rgba(255,255,255,0.88)');
  grad.addColorStop(0.38, 'rgba(255,255,255,0.62)');
  grad.addColorStop(0.75, 'rgba(255,255,255,0.22)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  g.fillStyle = grad;
  g.fillRect(10, 0, 108, 128);

  // Soft horizontal edge feather
  g.globalCompositeOperation = 'destination-in';
  const hgrad = g.createLinearGradient(0, 0, 128, 0);
  hgrad.addColorStop(0.0, 'rgba(0,0,0,0)');
  hgrad.addColorStop(0.14, 'rgba(0,0,0,1)');
  hgrad.addColorStop(0.86, 'rgba(0,0,0,1)');
  hgrad.addColorStop(1.0, 'rgba(0,0,0,0)');
  g.fillStyle = hgrad;
  g.fillRect(0, 0, 128, 128);

  // Subtle projected mullion / plank shadow bars
  g.globalCompositeOperation = 'destination-out';
  if (kind === 'boarded') {
    g.fillStyle = 'rgba(0,0,0,0.48)';
    g.fillRect(0, 24, 128, 7);
    g.fillRect(0, 44, 128, 7);
    g.fillRect(0, 64, 128, 6);
  } else if (kind === 'glass') {
    g.fillStyle = 'rgba(0,0,0,0.28)';
    g.fillRect(61, 0, 6, 128);
    g.fillRect(0, 50, 128, 5);
  }
  g.globalCompositeOperation = 'source-over';

  const tx = new T.CanvasTexture(c);
  tx.magFilter = T.LinearFilter;
  tx.minFilter = T.LinearMipmapLinearFilter;
  return tx;
}

function makeShaftTex(T) {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0.0, 'rgba(255,255,255,0.0)');
  grad.addColorStop(0.12, 'rgba(255,255,255,0.75)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.32)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 128);

  g.globalCompositeOperation = 'destination-in';
  const hg = g.createLinearGradient(0, 0, 64, 0);
  hg.addColorStop(0, 'rgba(0,0,0,0)');
  hg.addColorStop(0.22, 'rgba(0,0,0,1)');
  hg.addColorStop(0.78, 'rgba(0,0,0,1)');
  hg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = hg;
  g.fillRect(0, 0, 64, 128);
  g.globalCompositeOperation = 'source-over';

  const tx = new T.CanvasTexture(c);
  tx.magFilter = T.LinearFilter;
  tx.minFilter = T.LinearMipmapLinearFilter;
  return tx;
}

function makeSoftPoolTex(T) {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  r.addColorStop(0, 'rgba(255,255,255,0.88)');
  r.addColorStop(0.45, 'rgba(255,255,255,0.42)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  const tx = new T.CanvasTexture(c);
  tx.magFilter = T.LinearFilter;
  tx.minFilter = T.LinearMipmapLinearFilter;
  return tx;
}

function makeMoteTex(T) {
  const c = document.createElement('canvas');
  c.width = 32; c.height = 32;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(16, 16, 0, 16, 16, 15);
  r.addColorStop(0, 'rgba(255,248,224,1)');
  r.addColorStop(0.45, 'rgba(255,238,198,0.55)');
  r.addColorStop(1, 'rgba(255,230,180,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 32, 32);
  const tx = new T.CanvasTexture(c);
  tx.magFilter = T.LinearFilter;
  tx.minFilter = T.LinearMipmapLinearFilter;
  return tx;
}

const RAIN_GLASS_VERT = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
function getSharedAssets(T) {
  if (_shared) return _shared;
  _shared = {
    cardWood: makeWindowCardTex(T, 'wood'),
    cardMetal: makeWindowCardTex(T, 'metal'),
    paneGlass: makePaneGlowTex(T, 'glass'),
    paneBoarded: makePaneGlowTex(T, 'boarded'),
    beamGlass: makeFloorBeamTex(T, 'glass'),
    beamBoarded: makeFloorBeamTex(T, 'boarded'),
    beamOpen: makeFloorBeamTex(T, 'opening'),
    shaft: makeShaftTex(T),
    pool: makeSoftPoolTex(T),
    mote: makeMoteTex(T),
  };
  return _shared;
}

// ---------- Room Rig Builder & Updater (zero Three.js lights added) ----------

function makeQuadGeo(T) {
  const geo = new T.BufferGeometry();
  const pos = new Float32Array(12); // 4 vertices * 3
  const uvs = new Float32Array([0, 1, 1, 1, 1, 0, 0, 0]);
  geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new T.BufferAttribute(uvs, 2));
  geo.setIndex([0, 2, 1, 0, 3, 2]);
  return geo;
}

/**
 * Attaches window light cards, glass tint/glow panes, rain streak quads, sheared floor beams,
 * volumetric shafts, doorway spill, optional open-roof sky pool, and shared dust motes to a room group.
 * Zero Three.js lights are created.
 */
// The painted kit and native mesh furniture share the same optical rig.
// Use measured movement footprints as coarse optical proxies, never change
// gameplay collision. Actual model bounding height overrides painted estimates.
const roomSunRigs=new Map();
function receiverHeight(o,name){
  if(name?.includes('partition'))return 4.35;
  if(o?.isMesh&&o.geometry){
    o.geometry.computeBoundingBox?.();
    const h=o.geometry.boundingBox?.max.y;
    if(Number.isFinite(h)&&h>.2)return clamp(h*o.scale.y,.3,5.4);
  }
  if(/bed|bunk/.test(name))return 1.15;
  if(/table|desk|workbench|counter/.test(name))return 1.55;
  if(/chair|seat|bench/.test(name))return 1.48;
  if(/crate|box|pile|basket/.test(name))return 1.02;
  const h=o?.isSprite?o.scale.y*(1-o.center.y)*1.225:2;
  return clamp(h,.35,4.5);
}
function syncRoomOpticalBoxes(rig){
  for(const b of rig.boxes){
    if(b.source)b.active=b.source.visible;
    if(b.actor){b.x=b.actor.x-b.origin[0];b.z=b.actor.z-b.origin[2];}
  }
}
function roomReceiverRig(T,group,desc,halfX,halfZ,yard,colliders){
  const origin=[group.position.x,group.position.y,group.position.z];
  const owners=new Map(),items=new Map();
  for(const o of group.children){
    const owner=o.userData?.collisionOwner??o.userData?.colliders?.[0]?.owner;
    if(owner)items.set(owner,o);
  }
  let ownerN=0;
  const boxes=colliders.filter(b=>b.rx>0&&b.rz>0&&!/stairwell_hole|door|window/.test(b.name||''))
    .map(b=>{
      const key=b.owner||b.name||'anonymous';
      if(!owners.has(key))owners.set(key,++ownerN);
      const o=items.get(key),height=receiverHeight(o,b.name||key);
      return {x:b.x-origin[0],z:b.z-origin[2],rx:b.rx,rz:b.rz,height,owner:owners.get(key),source:o};
    });
  // Prefer partitions first and the optical geometry nearest a real opening.
  const priority=b=>b.height>4?0:1+Math.min(...desc.windows.map(w=>Math.hypot(w.pos[0]-b.x,w.pos[2]-b.z)));
  boxes.sort((a,b)=>priority(a)-priority(b));
  const bounds=[-halfX-.22,halfX+.22,-halfZ-.22,halfZ+.22];
  for(const o of group.children)if(o.renderOrder===-10){
    let rx=0,rz=0;
    if(o.isSprite){rx=rz=o.scale.x*Math.SQRT1_2*.5;}
    else if(o.geometry){o.geometry.computeBoundingBox?.();const b=o.geometry.boundingBox;if(b){rx=Math.max(Math.abs(b.min.x),Math.abs(b.max.x));rz=Math.max(Math.abs(b.min.z),Math.abs(b.max.z));}}
    bounds[0]=Math.min(bounds[0],o.position.x-rx);bounds[1]=Math.max(bounds[1],o.position.x+rx);
    bounds[2]=Math.min(bounds[2],o.position.z-rz);bounds[3]=Math.max(bounds[3],o.position.z+rz);
  }
  // Reserve two optical prisms for Drifter's body and narrower head.
  // Their positions follow the real live actor, not the camera billboard.
  // Only windows casting a ray toward the floor can produce this shadow.
  const actorBoxes=yard?.player?[
    {x:0,z:0,rx:.34,rz:.25,height:1.95,owner:999,actor:yard.player,origin},
    {x:0,z:0,rx:.31,rz:.27,bottom:1.95,height:2.62,owner:999,actor:yard.player,origin},
  ]:[];
  const rig=createApertureLighting(T,{origin,windows:desc.windows,bounds,boxes:[...actorBoxes,...boxes],yaw:yard?.windowSite?.(desc.id)?.rotation??0});
  for(const root of group.children){
    // Existing glazing shader owns wall panel holes. Floors, rugs, furniture
    // and real interior models take the shared direct/diffuse receiver.
    if(root.renderOrder>-8&&root.renderOrder<-.1)continue;
    const owner=owners.get(root.userData?.collisionOwner??root.userData?.colliders?.[0]?.owner)||0;
    const floor=root.renderOrder===-10||root.renderOrder===-9;
    root.traverse(o=>{
      const m=o.material;
      if(!m||Array.isArray(m)||m.transparent||o.renderOrder<-10)return;
      rig.bind(m,{sprite:!!o.isSprite,floor,owner});
    });
  }
  roomSunRigs.set(desc.id,rig);
  return rig;
}

export function buildInteriorMoodRig(T, group, desc, halfX, halfZ, yard, colliders=[]) {
  if (!T || !group || !desc) return null;
  const A = getSharedAssets(T);
  const wins = Array.isArray(desc.windows) ? desc.windows : [];
  const sunRig = wins.length ? roomReceiverRig(T,group,desc,halfX,halfZ,yard,colliders) : null;
  // r187 double-sided transparent materials otherwise draw back and front
  // faces separately. These planar cards need only one pass, like r128.
  // Floor and wall art do not write depth. Keep depth testing on these
  // transparent overlays so opaque furniture and the player still occlude them.
  const winRigs = [];

  for (let i = 0; i < wins.length; i++) {
    const w = wins[i];
    const [wx, wy, wz] = w.pos;
    const [sw, sh] = w.size;
    const [fnx, , fnz] = w.facing;
    // Inward direction into the room from the wall
    const inX = -fnx;
    const inZ = -fnz;
    // Tangent along the wall
    const isBackWall = Math.abs(fnz) > Math.abs(fnx);
    const rotY = isBackWall ? 0 : Math.PI / 2;
    const tx = isBackWall ? 1 : 0;
    const tz = isBackWall ? 0 : 1;
    // Small inward offset so planes sit cleanly on the inside face of the wall
    const offX = wx + inX * 0.08;
    const offZ = wz + inZ * 0.08;

    // 1. Optional window-light card for rooms lacking window art
    let cardMesh = null;
    if (w.card) {
      const cardMat = new T.MeshBasicMaterial({
        map: w.cardStyle === 'wood' ? A.cardWood : A.cardMetal,
        transparent: true,
        depthWrite: false,
        fog: false,
        side: T.DoubleSide,
        forceSinglePass: true,
      });
      cardMesh = new T.Mesh(new T.PlaneGeometry(sw * 1.18, sh * 1.22), cardMat);
      cardMesh.position.set(offX, wy, offZ);
      cardMesh.rotation.y = rotY;
      cardMesh.renderOrder = -6.7;
      cardMesh.frustumCulled = false;
      group.add(cardMesh);
    }

    // 2. Normal-blended pane tint (cools/darkens daytime-painted windows at night/rain, warms at sunset)
    const view = windowView(T, yard, desc.id, w);
    const paneTex = w.kind === 'boarded' ? A.paneBoarded : A.paneGlass;
    const tintMat = new T.MeshBasicMaterial({
      map: view ? view.map : paneTex,
      color: new T.Color(0.5, 0.6, 0.8),
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
      fog: false,
      side: T.DoubleSide,
      forceSinglePass: true,
    });
    const tintMesh = new T.Mesh(new T.PlaneGeometry(sw * 0.94, sh * 0.92), tintMat);
    tintMesh.position.set(offX + inX * 0.02, wy, offZ + inZ * 0.02);
    tintMesh.rotation.y = rotY;
    tintMesh.renderOrder = -6.55;
    // Draw through holes in broken walls before opaque wall sprites and furniture.
    if (view && w.kind === "opening") {
      tintMat.transparent = false;
      tintMesh.renderOrder = -8;
    }
    tintMesh.frustumCulled = false;
    group.add(tintMesh);
    const glazing=!!view&&fitGlass(group,w,view,tintMesh,cardMesh);
    if(w.nativeGlazing&&!glazing)tintMesh.visible=false;

    // 3. Additive pane glow (sun/moon/lightning luminosity through window opening)
    const glowMat = new T.MeshBasicMaterial({
      map: paneTex,
      color: new T.Color(1, 0.9, 0.7),
      blending: T.AdditiveBlending,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
      fog: false,
      side: T.DoubleSide,
      forceSinglePass: true,
    });
    const glowMesh = new T.Mesh(new T.PlaneGeometry(sw * 1.08, sh * 1.06), glowMat);
    glowMesh.position.set(offX + inX * 0.04, wy, offZ + inZ * 0.04);
    glowMesh.rotation.y = rotY;
    glowMesh.renderOrder = -6.48;
    glowMesh.frustumCulled = false;
    group.add(glowMesh);
    if (view||w.nativeGlazing) glowMesh.visible = false;

    // 4. Rain streaks on glass (only when hasGlass !== false; hidden at quality tier 0)
    let rainMesh = null;
    let rainUniforms = null;
    const rainGrid=glassGrid(w,isBaseInterior(desc.id));
    if (!view && w.hasGlass !== false && !w.nativeGlazing) {
      rainUniforms = {
        uDrops: { value: new Float32Array(GLASS_RIVULET_COUNT*4) },
        uGrid: { value: new T.Vector2(...rainGrid) },
        uRain: { value: 0 },
        uFlash: { value: 0 },
        uSeed: { value: i * 1.37 + wx * 0.31 + wz * 0.19 },
        uColor: { value: new T.Color(0.7, 0.8, 0.92) },
      };
      const rainMat = new T.ShaderMaterial({
        uniforms: rainUniforms,
        vertexShader: RAIN_GLASS_VERT,
        fragmentShader: BASE_GLASS_RAIN_FRAG,
        transparent: true,
        blending: T.NormalBlending,
        depthWrite: false,
        side: T.DoubleSide,
        forceSinglePass: true,
      });
      rainMesh = new T.Mesh(new T.PlaneGeometry(sw * (w.card ? .885 : .88), sh * (w.card ? .737 : .86)), rainMat);
      rainMesh.position.set(offX + inX * 0.06, wy + (w.card ? sh*.038125 : 0), offZ + inZ * 0.06);
      rainMesh.rotation.y = rotY;
      rainMesh.renderOrder = -6.4;
      rainMesh.frustumCulled = false;
      rainMesh.visible = false;
      group.add(rainMesh);
    }

    // 5. Dynamic sheared floor light beam (rendered over floor/rugs/contact shadows, under furniture/player)
    const beamGeo = makeQuadGeo(T);
    const beamTex = w.kind === 'boarded' ? A.beamBoarded : w.kind === 'opening' ? A.beamOpen : A.beamGlass;
    const beamMat = new T.MeshBasicMaterial({
      map: beamTex,
      color: new T.Color(1, 0.9, 0.7),
      blending: T.AdditiveBlending,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      fog: false,
      side: T.DoubleSide,
      forceSinglePass: true,
    });
    const beamMesh = new T.Mesh(beamGeo, beamMat);
    beamMesh.renderOrder = -7.5;
    beamMesh.frustumCulled = false;
    group.add(beamMesh);

    // 6. Subtle volumetric air shaft sloping from window down to floor beam
    const shaftGeo = makeQuadGeo(T);
    const shaftMat = new T.MeshBasicMaterial({
      map: A.shaft,
      color: new T.Color(1, 0.9, 0.7),
      blending: T.AdditiveBlending,
      transparent: true,
      opacity: 0.08,
      depthWrite: false,
      fog: false,
      side: T.DoubleSide,
      forceSinglePass: true,
    });
    const shaftMesh = new T.Mesh(shaftGeo, shaftMat);
    shaftMesh.renderOrder = 2;
    shaftMesh.frustumCulled = false;
    group.add(shaftMesh);
    sunRig?.bind(shaftMat,{volume:true});

    winRigs.push({
      def: w,
      wx, wy, wz, sw, sh, inX, inZ, tx, tz,
      maxReach: desc.id === 'cottage' ? 5.6 : Infinity,
      wallHalfWidth: isBackWall ? halfX : halfZ,
      cardMesh,
      tintMesh, tintMat, view,
      glowMesh, glowMat,
      rainMesh, rainUniforms, rainGrid,
      beamMesh, beamGeo, beamMat,
      shaftMesh, shaftGeo, shaftMat,
    });
  }

  // 7. Doorway outdoor spill on floor (for rooms with exterior doors)
  let doorSpill = null;
  if (desc.door && desc.door.exterior !== false && Array.isArray(desc.door.pos)) {
    const [dx, , dz] = desc.door.pos;
    const df = desc.door.facing || [0, 0, -1];
    const inX = -df[0], inZ = -df[2];
    const isBack = Math.abs(df[2]) > Math.abs(df[0]);
    const tx = isBack ? 1 : 0, tz = isBack ? 0 : 1;
    const dGeo = makeQuadGeo(T);
    const dMat = new T.MeshBasicMaterial({
      map: A.beamOpen,
      color: new T.Color(0.85, 0.88, 0.95),
      blending: T.AdditiveBlending,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
      fog: false,
      side: T.DoubleSide,
      forceSinglePass: true,
    });
    const dMesh = new T.Mesh(dGeo, dMat);
    dMesh.renderOrder = -7.4;
    dMesh.frustumCulled = false;
    group.add(dMesh);
    doorSpill = { mesh: dMesh, geo: dGeo, mat: dMat, dx, dz, inX, inZ, tx, tz };
  }

  // 8. Open-roof sky light pool (Collapsed building `ruin`)
  let roofPool = null;
  if (desc.openRoof) {
    const rMat = new T.MeshBasicMaterial({
      map: A.pool,
      color: new T.Color(0.85, 0.9, 1.0),
      blending: T.AdditiveBlending,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      fog: false,
      side: T.DoubleSide,
      forceSinglePass: true,
    });
    const rMesh = new T.Mesh(new T.PlaneGeometry(7.2, 7.2), rMat);
    rMesh.rotation.x = -Math.PI / 2;
    rMesh.position.set(-1.1, 0.035, 0.4);
    rMesh.renderOrder = -7.45;
    rMesh.frustumCulled = false;
    group.add(rMesh);
    roofPool = { mesh: rMesh, mat: rMat };
  }

  // 9. Shared floating dust motes inside sun beams (1 draw call per room)
  let motes = null;
  if (winRigs.length > 0) {
    const count = Math.min(32, winRigs.length * 10);
    const posBuf = new Float32Array(count * 3);
    const meta = new Float32Array(count * 4); // winIdx, uFrac, vFrac, phase
    for (let i = 0; i < count; i++) {
      meta[i * 4 + 0] = i % winRigs.length;
      meta[i * 4 + 1] = ((i * 37) % 100) / 100;       // lateral across window
      meta[i * 4 + 2] = ((i * 53 + 17) % 100) / 100;  // depth along sunbeam
      meta[i * 4 + 3] = i * 1.91;                     // drift phase
    }
    const mGeo = new T.BufferGeometry();
    const posAttr = new T.BufferAttribute(posBuf, 3);
    mGeo.setAttribute('position', posAttr);
    const mMat = new T.PointsMaterial({
      map: A.mote,
      color: new T.Color(1.0, 0.92, 0.74),
      size: 2, // pixel units with sizeAttenuation disabled
      sizeAttenuation: false,
      blending: T.AdditiveBlending,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
    });
    const pts = new T.Points(mGeo, mMat);
    pts.renderOrder = 2.5;
    pts.frustumCulled = false;
    pts.visible = false;
    group.add(pts);
    motes = { pts, posBuf, posAttr, meta, count, mat: mMat };
  }

  return { id: desc.id, desc, winRigs, doorSpill, roofPool, motes, sunRig };
}

// A long, oblique sunset beam from a corner window can extend through the
// adjacent wall. End the trapezoid (and attached dust and shaft) at that wall.
export function floorBeamReach(win, wallHalfWidth, { beamLength, beamShear }) {
  if (!beamShear || !Number.isFinite(wallHalfWidth)) return beamLength;
  const along = Math.abs(win.facing[2]) > Math.abs(win.facing[0]) ? win.pos[0] : win.pos[2];
  const farHalfWidth = win.size[0] * 0.52 * 1.18;
  const clearance = wallHalfWidth - farHalfWidth - along * Math.sign(beamShear);
  return clamp(clearance / Math.abs(beamShear), 0, beamLength);
}

// Player-local sample of precisely the same sheared window footprint used
// by the floor/air rig. Lighting follows the Drifter's position, not a global
// blue tint. Independent of the visual rain-effect toggle.
export function sampleInteriorWindowLight(env,desc,x,z,t,out={strength:0,color:[1,1,1]}){
  let sum=0,r=0,g=0,b=0;
  if(!env){out.strength=0;out.color[0]=out.color[1]=out.color[2]=1;return out;}
  const rig=roomSunRigs.get(desc?.id);
  if(rig){
    syncRoomOpticalBoxes(rig);
    rig.update(env,t);
    const lit=rig.sample(x,1.1,z,999);
    sum=lit.strength;r=lit.color[0]*sum;g=lit.color[1]*sum;b=lit.color[2]*sum;
  }else {
    const dir=solarDirectionInRoom(env);
    for(const w of desc?.windows||[]){
      const wl=computeWindowLight(env,w,t,_winOut),dx=w.pos[0]-x,dz=w.pos[2]-z;
      const depth=dx*w.facing[0]+dz*w.facing[2];
      if(depth<0)continue;
      const bounce=wl.intensity*.30*apertureOpen(w)*Math.exp(-.42*(dx*dx+dz*dz));
      const direct=directApertureStrength(env,w,dir,wl.cloudPass)*directApertureAt(w,dir,[],x,1.1,z);
      const weight=clamp01(direct+bounce);
      sum+=weight;r+=weight*wl.color[0];g+=weight*wl.color[1];b+=weight*wl.color[2];
    }
  }
  // Lightning is diffuse sky transmission rather than a sun-direction ray.
  for(const w of desc?.windows||[]){
    const flash=exteriorLightning(env)*apertureOpen(w);
    const dx=w.pos[0]-x,dz=w.pos[2]-z,depth=dx*w.facing[0]+dz*w.facing[2];
    if(depth<0)continue;
    const weight=flash*.28*Math.exp(-.32*(dx*dx+dz*dz));
    sum+=weight;r+=weight*.88;g+=weight*.94;b+=weight;
  }
  out.strength=clamp01(sum);
  out.color[0]=sum>0?r/sum:1;out.color[1]=sum>0?g/sum:1;out.color[2]=sum>0?b/sum:1;
  return out;
}

/**
 * Updates one active room's window/doorway/roof/mote visuals in place (zero allocations).
 */
export function updateInteriorMoodRig(rig, env, mood, t, rainEffects=true) {
  if (!rig || !env || !mood) return;
  const winRigs = rig.winRigs;
  const wind = env.wind || { dirx: 1, dirz: 0, speed: 1 };
  const sunlight=rig.sunRig;
  if(sunlight){
    syncRoomOpticalBoxes(sunlight);
    sunlight.update(env,t);
  }

  for (let i = 0; i < winRigs.length; i++) {
    const wr = winRigs[i];
    const wl = computeWindowLight(env, wr.def, t, _winOut);
    const [cr, cg, cb] = wl.color;

    // 1. Card tint follows room mood lightly so added window frames match wall lighting
    if (wr.cardMesh) {
      const m = mood.spriteTintMul;
      wr.cardMesh.material.color.setRGB(m[0], m[1], m[2]);
    }

    // 2. Normal-blended pane tint
    wr.tintMat.color.setRGB(wl.paneTint[0], wl.paneTint[1], wl.paneTint[2]);
    wr.tintMat.opacity = wl.paneTintAlpha;
    if (wr.view) {
      try{wr.view.paint(env,t,rainEffects,wl.rainStreaks);}catch(e){if(!wr.view.captureWarned){wr.view.captureWarned=true;console.warn('Window exterior fallback',e.message);}}
      wr.tintMat.color.setRGB(1,1,1);
      wr.tintMat.opacity = 1;
    }

    // 3. Additive pane glow
    wr.glowMat.color.setRGB(cr, cg, cb);
    wr.glowMat.opacity = wl.intensity * .045 + wl.flash * .30;
    if(wr.view?.sunGlare)wr.view.sunGlare.value=sunlight?.strength[i]??0;

    // 4. Rain streaks on glass (disabled when quality tier == 0)
    if (wr.rainMesh && wr.rainUniforms) {
      const showRain = wl.rainStreaks > 0.02 && rainEffects;
      wr.rainMesh.visible = showRain;
      if (showRain) {
        wr.rainUniforms.uRain.value = wl.rainStreaks;
        wr.rainUniforms.uFlash.value = wl.flash;
        wr.rainUniforms.uColor.value.setRGB(cr, cg, cb);
        baseGlassRunoff(t,wl.rainStreaks,wr.rainUniforms.uSeed.value,wr.rainUniforms.uDrops.value,wr.rainGrid);
      }
    }

    // 5. Dynamic sheared floor beam trapezoid
    const halfW = wr.sw * 0.52;
    const farHalfW = halfW * 1.18;
    const len = Math.min(wr.maxReach, floorBeamReach(wr.def, wr.wallHalfWidth, wl));
    const shear = wl.beamShear * len;
    const nOff = 0.22; // start just inside the wall baseboard
    const nx0 = wr.wx + wr.inX * nOff - wr.tx * halfW;
    const nz0 = wr.wz + wr.inZ * nOff - wr.tz * halfW;
    const nx1 = wr.wx + wr.inX * nOff + wr.tx * halfW;
    const nz1 = wr.wz + wr.inZ * nOff + wr.tz * halfW;
    const fx0 = wr.wx + wr.inX * (nOff + len) + wr.tx * (shear - farHalfW);
    const fz0 = wr.wz + wr.inZ * (nOff + len) + wr.tz * (shear - farHalfW);
    const fx1 = wr.wx + wr.inX * (nOff + len) + wr.tx * (shear + farHalfW);
    const fz1 = wr.wz + wr.inZ * (nOff + len) + wr.tz * (shear + farHalfW);

    const bp = wr.beamGeo.attributes.position;
    bp.setXYZ(0, nx0, 0.03, nz0);
    bp.setXYZ(1, nx1, 0.03, nz1);
    bp.setXYZ(2, fx1, 0.03, fz1);
    bp.setXYZ(3, fx0, 0.03, fz0);
    bp.needsUpdate = true;

    wr.beamMat.color.setRGB(cr, cg, cb);
    // Direct sun is now painted onto actual receiver pixels above;
    // retain the old broad footprint only for a brief diffuse sky strike.
    wr.beamMesh.visible=wl.flash>.01;
    wr.beamMat.opacity=wl.flash*.16;

    // 6. Physical aperture-to-floor shaft: a thin illuminated slice of air,
    // alpha-masked by the same window/occluder ray as furniture and floor.
    const strength=sunlight?.strength[i]??0,dir=sunlight?.direction;
    const showShaft=strength>.035&&(env.quality?.tier??1)>0;
    wr.shaftMesh.visible=showShaft;
    wr._sunStrength=strength;
    if(showShaft){
      const shHalf=wr.sw*.48, y=wr.wy+wr.sh*.30;
      const rayLen=y/Math.max(.04,dir.y);
      const x0=wr.wx-dir.x*.08,z0=wr.wz-dir.z*.08;
      const x1=wr.wx-dir.x*rayLen,z1=wr.wz-dir.z*rayLen;
      const sp=wr.shaftGeo.attributes.position;
      sp.setXYZ(0,x0-wr.tx*shHalf,y-dir.y*.08,z0-wr.tz*shHalf);
      sp.setXYZ(1,x0+wr.tx*shHalf,y-dir.y*.08,z0+wr.tz*shHalf);
      sp.setXYZ(2,x1+wr.tx*shHalf,.035,z1+wr.tz*shHalf);
      sp.setXYZ(3,x1-wr.tx*shHalf,.035,z1-wr.tz*shHalf);
      sp.needsUpdate=true;
      wr.shaftMat.color.setRGB(cr,cg,cb);
      wr.shaftMat.opacity=.13;
      wr._len=rayLen;
      wr._shear=0;
    }
    wr._dir=dir;
  }

  // 7. Doorway outdoor floor spill (scales with live openness)
  if (rig.doorSpill) {
    const ds = rig.doorSpill;
    const len = 1.8 + mood.openness * 2.5;
    const wNear = 1.05;
    const wFar = 1.45 + mood.openness * 0.9;
    const p = ds.geo.attributes.position;
    p.setXYZ(0, ds.dx + ds.inX * 0.15 - ds.tx * wNear, 0.032, ds.dz + ds.inZ * 0.15 - ds.tz * wNear);
    p.setXYZ(1, ds.dx + ds.inX * 0.15 + ds.tx * wNear, 0.032, ds.dz + ds.inZ * 0.15 + ds.tz * wNear);
    p.setXYZ(2, ds.dx + ds.inX * (0.15 + len) + ds.tx * wFar, 0.032, ds.dz + ds.inZ * (0.15 + len) + ds.tz * wFar);
    p.setXYZ(3, ds.dx + ds.inX * (0.15 + len) - ds.tx * wFar, 0.032, ds.dz + ds.inZ * (0.15 + len) - ds.tz * wFar);
    p.needsUpdate = true;
    ds.mat.color.setRGB(mood.doorSpillColor[0], mood.doorSpillColor[1], mood.doorSpillColor[2]);
    ds.mat.opacity = mood.doorSpillOpacity * 0.56;
  }

  // 8. Open-roof sky pool (`ruin`)
  if (rig.roofPool) {
    const rp = rig.roofPool;
    rp.mat.color.setRGB(mood.doorSpillColor[0], mood.doorSpillColor[1], mood.doorSpillColor[2]);
    const dayBoost = env.sun && env.sun.up ? 0.34 : 0.20;
    rp.mat.opacity = clamp((dayBoost * mood.cloudPass + mood.flash * 0.58) * (1 - (env.wx ? env.wx.rain : 0) * 0.35), 0.06, 0.65);
  }

  // 9. Dust motes floating lazily inside sun beams
  if (rig.motes) {
    const m = rig.motes;
    const show = mood.dustStrength > 0.04 && winRigs.some(w=>w._sunStrength>.035);
    m.pts.visible = show;
    if (show) {
      const buf = m.posBuf;
      const meta = m.meta;
      for (let i = 0; i < m.count; i++) {
        const wr = winRigs[meta[i * 4 + 0]];
        const uF = meta[i * 4 + 1] - 0.5;
        const vF = meta[i * 4 + 2];
        const ph = meta[i * 4 + 3];
        const driftX = Math.sin(t * 0.42 + ph) * 0.24;
        const driftY = Math.cos(t * 0.31 + ph * 1.3) * 0.18;
        const driftZ = Math.sin(t * 0.37 + ph * 0.7) * 0.24;
        const reach=(wr._len||0)*(.10+vF*.79),d=wr._dir;
        const x=wr.wx-(d?.x??0)*reach+wr.tx*uF*wr.sw*.85+driftX*.32;
        const y=wr.wy-(d?.y??0)*reach+driftY*.32;
        const z=wr.wz-(d?.z??0)*reach+wr.tz*uF*wr.sw*.85+driftZ*.32;
        const lit=wr._sunStrength>.035&&y>.08&&sunlight?.sample(x,y,z).strength>.035;
        buf[i*3]=x;buf[i*3+1]=lit?y:-100;buf[i*3+2]=z;
      }
      m.posAttr.needsUpdate = true;
      m.mat.opacity = clamp(mood.dustStrength * 0.48, 0, 0.52);
    }
  }
}

// ---------- Per-Frame Scene Controller (used by main.js, interior.js, interiors_hub.js) ----------

export function createInteriorMood({ IX = 300, IZ = 300 } = {}) {
  let _lastRoomId = null;
  let _smoothOpenness = 0.2;
  const _state = {
    active: false,
    roomId: null,
    desc: null,
    env: null,
    windowLight:{strength:0,color:[1,1,1]},
    mood: _moodOut,
  };

  return {
    get state() { return _state; },
    get mood() { return _moodOut; },
    get env() { return _state.env; },

    /**
     * Runs right after updateEnv(...) each frame.
     * Computes doorway openness from player position, writes ENV.interior.openness & windowView
     * in place (shared with Agent 4 audio), and updates the room mood state.
     */
    compute(dt, t, env, player, flags=null) {
      _state.env = env;
      if (!env || !env.interior) {
        _state.active = false;
        _state.roomId = null;
        _state.desc = null;
        _lastRoomId = null;
        _state.windowLight.strength=0;
        return _state;
      }

      const id = env.interior.id;
      const desc = getInteriorEnv(isBaseInterior(id)?7:isVillageInterior(id)?10:(id==='city_underground'||isCityInterior(id))?2:id==='rain_cabin'?5:0, id);
      const lx = player && Number.isFinite(player.x) ? player.x - IX : 0;
      const lz = player && Number.isFinite(player.z) ? player.z - IZ : 0;
      const doorRes = computeDoorwayOpenness(desc, lx, lz, _doorOut, flags);

      // Snap cleanly on room entry; smooth ramp while walking near doorway
      if (id !== _lastRoomId) {
        _smoothOpenness = doorRes.openness;
        _lastRoomId = id;
      } else {
        const k = Math.min(1, Math.max(0, dt) * 4.5);
        _smoothOpenness += (doorRes.openness - _smoothOpenness) * k;
      }

      // Publish live openness & windowView back into ENV.interior for Agent 4 & other readers
      env.interior.openness = _smoothOpenness;
      computeRoomMood(env, desc, _smoothOpenness, t, _moodOut, flags);
      sampleInteriorWindowLight(env,desc,lx,lz,t,_state.windowLight);
      _moodOut.doorProximity = doorRes.doorProximity;
      env.interior.windowView = _moodOut.windowView;

      _state.active = true;
      _state.roomId = id;
      _state.desc = desc;
      return _state;
    },

    /**
     * Modulates existing scene lights (hemi, dl, iL), drifter material tint (pmat),
     * and post-shader damp darkening (pu.dark) when indoors. Zero new lights added.
     */
    applyScene(dt, env, refs) {
      if (!_state.active || !refs) return;
      const m = _moodOut;
      if (refs.hemi) {
        refs.hemi.color.setRGB(m.hemiColor[0], m.hemiColor[1], m.hemiColor[2]);
        refs.hemi.intensity = m.hemiIntensity;
      }
      if (refs.dl) {
        refs.dl.color.setRGB(m.dlColor[0], m.dlColor[1], m.dlColor[2]);
        refs.dl.intensity = m.dlIntensity;
      }
      if (refs.iL) {
        refs.iL.color.setRGB(m.iLColor[0], m.iLColor[1], m.iLColor[2]);
        refs.iL.intensity = m.iLIntensity;
      }
      if (refs.pmat && refs.pmat.color) {
        refs.pmat.color.r *= m.drifterTint[0];
        refs.pmat.color.g *= m.drifterTint[1];
        refs.pmat.color.b *= m.drifterTint[2];
      }
      if (refs.pu && refs.pu.dark) {
        const k = Math.min(1, Math.max(0, dt) * 3.0);
        refs.pu.dark.value += (m.postDark - refs.pu.dark.value) * k;
      }
    },
  };
}
