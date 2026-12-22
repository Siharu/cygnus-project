// ===== A DIFFERENT SKY — SHARED ENVIRONMENT HUB (ENV) =====
// Single per-frame read-only environment state derived from TOD (day_night.js),
// WX (weather.js), player state, and MAP_ENV (maps_env.js).
// Contract frozen in docs/ENV_CONTRACT.md (ATMOSPHERE_PLAN.md §3.1 & §10).
// Pure ES module: works in browser and Node.js without Three.js; zero per-frame allocations.

import { CLOUD_TEMPO, cfFbm, octavesForTier } from './cloud_field.js';
import { rotateDomeDir } from '../station/day_night.js';
import { getMapEnv, getInteriorEnv, resolveInteriorId } from './maps_env.js';
import { updateExposure } from './exposure.js';
export { resolveInteriorId };

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = clamp01(t); return t * t * (3 - 2 * t); };
const smoothstep = (e0, e1, x) => smooth((x - e0) / (e1 - e0));

function hexToRgb(hex, out) {
  out[0] = ((hex >> 16) & 255) / 255;
  out[1] = ((hex >> 8) & 255) / 255;
  out[2] = (hex & 255) / 255;
  return out;
}

function mixRgb(a, b, t, out) {
  const k = clamp01(t);
  out[0] = a[0] + (b[0] - a[0]) * k;
  out[1] = a[1] + (b[1] - a[1]) * k;
  out[2] = a[2] + (b[2] - a[2]) * k;
  return out;
}

function setNormalized(x, y, z, out) {
  const len = Math.hypot(x, y, z);
  if (len > 1e-8) {
    out.x = x / len;
    out.y = y / len;
    out.z = z / len;
  } else {
    out.x = 0;
    out.y = 1;
    out.z = 0;
  }
  return out;
}

// Integrate the downwind displacement once per tick. Multiplying absolute time by
// a turning wind vector makes the entire cloud field jump as a session gets longer.
// The ground shader and shaft samples share the same permutation noise and offset.
export const CLOUD_NOISE_SCALE = 2.2;
let cloudTime = 0;

export function defaultCloudDensity(u, v, t = cloudTime) {
  const c = ENV.cloud;
  const cov = clamp01(c.coverage);
  if (cov <= 0.001) return 0;
  const ahead = (t - cloudTime) * c.speed;
  const px = u * CLOUD_NOISE_SCALE - c.offsetX - c.dirx * ahead;
  const pz = v * CLOUD_NOISE_SCALE - c.offsetZ - c.dirz * ahead;
  const fbm = cfFbm(px, pz, octavesForTier(ENV.quality.tier));
  const lo = 0.76 - cov * 0.68;
  const hi = 0.97 - cov * 0.55;
  return smoothstep(lo, hi, fbm + cov * 0.28);
}

let _cloudDensityImpl = defaultCloudDensity;
export function setCloudDensityFn(fn) {
  _cloudDensityImpl = typeof fn === 'function' ? fn : defaultCloudDensity;
}

// Reusable scratch buffers (zero per-frame allocations)
const _rot = [0, 1, 0];
const _nTop = [0, 0, 0], _nHor = [0, 0, 0];
const _tTop = [0.078, 0.118, 0.255], _tHor = [0.43, 0.30, 0.33];
const _bTop = [0.034, 0.064, 0.160], _bHor = [0.22, 0.18, 0.29];
const _gHor = [0.59, 0.54, 0.52];
const _dTop = [0.11, 0.28, 0.54], _dHor = [0.52, 0.65, 0.76];
const _glow0 = [0.66, 0.26, 0.28], _glow1 = [0.82, 0.44, 0.28], _glow2 = [0.86, 0.64, 0.44], _glow3 = [0.84, 0.76, 0.66];
const _nUnder = [0.032, 0.038, 0.068], _tUnder = [0.76, 0.40, 0.26], _dUnder = [0.56, 0.64, 0.72], _oUnder = [0.30, 0.36, 0.43];
const _blkSky = [0.032, 0.026, 0.052];
const _moonLow = [0.92, 0.78, 0.64], _moonHigh = [0.82, 0.87, 0.96];

const _interiorState = {
  id: null,
  openness: 0,
  roofKind: 'concrete',
  windowView: 0,
};

// Frozen ENV contract object (docs/ENV_CONTRACT.md)
export const ENV = {
  time: { hour: 18.35, day: 0, phaseName: 'DUSK' },
  sun: {
    dir: { x: 0.45, y: 0.2, z: 0.87 },
    up: true,
    elev: Math.asin(0.2),
    color: [0.96, 0.71, 0.53],
    intensity: 0.72,
  },
  moon: {
    dir: { x: -0.2, y: 0.2, z: 0.96 },
    up: true,
    phase: 0.44,
    illum: 0.93,
    color: [0.82, 0.87, 0.96],
    intensity: 0,
  },
  key: {
    dir: { x: 0.45, y: 0.2, z: 0.87 },
    body: 'sun',
    color: [0.96, 0.71, 0.53],
    intensity: 0.72,
    shadowStrength: 0.5,
  },
  sky: {
    zenith: [0.078, 0.118, 0.255],
    horizon: [0.43, 0.30, 0.33],
    glow: [0.82, 0.44, 0.28],
    yaw: 0,
  },
  cloud: {
    coverage: 0.1,
    density(u, v, t = cloudTime) { return _cloudDensityImpl(u, v, t); },
    speed: 0.022 * CLOUD_TEMPO,
    offsetX: 0, offsetZ: 0,
    dirx: 1,
    dirz: 0,
    underlit: [0.56, 0.42, 0.32],
  },
  wx: {
    name: 'clear',
    rain: 0,
    wet: 0,
    fog: 0,
    mist: 0,
    storm: 0,
    lightning: 0,
    flash: 0,
    flashExterior: 0,
  },
  wind: {
    dirx: 1,
    dirz: 0,
    speed: 1,
    gust: 0,
    gustPhase: 0,
  },
  exposure: {
    outdoors: 1,
    roofed: 0,
    lee: 0,
    wetFall: 0,
    windChill: 0,
    sky: 1,
  },
  interior: null,
  quality: { tier: 1 },
  events: [],
};

// ---- Reserved Sky Event Layer (ATMOSPHERE_PLAN.md §10) ----
const _skyEvents = [];

function toContDay(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'object') {
    const d = Number.isFinite(v.day) ? v.day : 0;
    const h = Number.isFinite(v.hour) ? v.hour : 0;
    return d + h / 24;
  }
  return null;
}

export function registerSkyEvent(ev) {
  if (!ev || typeof ev.id !== 'string' || !ev.id) {
    throw new Error('registerSkyEvent requires an event with a non-empty string id');
  }
  if (typeof ev.apply !== 'function') {
    throw new Error(`registerSkyEvent(${ev.id}) requires an apply(env) function`);
  }
  const entry = {
    id: ev.id,
    start: ev.start ?? null,
    end: ev.end ?? null,
    apply: ev.apply,
  };
  const idx = _skyEvents.findIndex(e => e.id === entry.id);
  if (idx >= 0) _skyEvents[idx] = entry;
  else _skyEvents.push(entry);
  return entry;
}

export function unregisterSkyEvent(id) {
  const idx = _skyEvents.findIndex(e => e.id === id);
  if (idx >= 0) { _skyEvents.splice(idx, 1); return true; }
  return false;
}

export function clearSkyEvents() {
  _skyEvents.length = 0;
  ENV.events.length = 0;
}

function deriveQualityTier(q) {
  if (typeof q === 'number' && Number.isFinite(q)) return clamp(Math.round(q), 0, 2);
  if (q && typeof q === 'object') {
    if (Number.isFinite(q.tier)) return clamp(Math.round(q.tier), 0, 2);
    const qw = q.qWeather ?? 1;
    const qs = q.qShadows !== false;
    const qh = q.qHalos !== false;
    if (!qs || qw <= 0.35) return 0;
    if (qw >= 1 && qs && qh) return 1;
    return 1;
  }
  return 1;
}

/**
 * Updates the shared ENV object in place from the live game state.
 * @param {number} dt Frame delta in seconds
 * @param {number} t Elapsed clock in seconds
 * @param {object} ctx { tod, wx, map, player, room, building, quality }
 */
export function updateEnv(dt, t, ctx = null) {
  const c = ctx || {};
  const tod = c.tod || null;
  const wx = c.wx || null;
  const mapId = Number.isFinite(c.map) ? c.map : 0;
  const mapEnv = getMapEnv(mapId);
  const skyYaw = Number.isFinite(c.skyYaw) ? c.skyYaw : mapEnv.skyYaw;
  const timeSec = Number.isFinite(t) ? t : 0;

  // ---- Quality ----
  ENV.quality.tier = deriveQualityTier(c.quality);

  // ---- Time ----
  const hour = tod && Number.isFinite(tod.hour) ? tod.hour : ENV.time.hour;
  const day = tod && Number.isFinite(tod.day) ? tod.day : ENV.time.day;
  ENV.time.hour = hour;
  ENV.time.day = day;
  ENV.time.phaseName = (tod && tod.phase) ? tod.phase : ENV.time.phaseName;

  // ---- Weather ----
  const wxName = (wx && wx.name) ? wx.name : 'clear';
  const rain = clamp01(wx && Number.isFinite(wx.rain) ? wx.rain : 0);
  const wet = clamp01(wx && Number.isFinite(wx.wet) ? wx.wet : 0);
  const cloudCov = clamp01(wx && Number.isFinite(wx.cloud) ? wx.cloud : 0.1);
  const black = clamp01(wx && Number.isFinite(wx.black) ? wx.black : 0);
  const fogW = clamp01(wx && Number.isFinite(wx.fogW) ? wx.fogW : 0);
  const wxMistRaw = wx && Number.isFinite(wx.mist) ? wx.mist : 1;
  const mist = clamp01((wxMistRaw - 1) / 0.95);
  const flash = clamp01(wx && Number.isFinite(wx.flash) ? wx.flash : 0);
  const wxSun = clamp01(wx && Number.isFinite(wx.sun) ? wx.sun : 1);
  const windSpeed = Math.max(0, wx && Number.isFinite(wx.windNow) ? wx.windNow : (wx && Number.isFinite(wx.wind) ? wx.wind : 1));
  const windBase = Math.max(0.15, wx && Number.isFinite(wx.wind) ? wx.wind : 1);
  const storm = clamp01(rain * 0.55 + Math.max(0, (windSpeed - 1.4) / 2.2) * 0.45);
  const lightningBase = wxName === 'storm' ? 1 : wxName === 'rain' ? 0.25 : 0;
  const lightning = clamp01(Math.max(flash, lightningBase * smoothstep(0.4, 0.85, rain)));

  ENV.wx.name = wxName;
  ENV.wx.rain = rain;
  ENV.wx.wet = wet;
  ENV.wx.fog = fogW;
  ENV.wx.mist = mist;
  ENV.wx.storm = storm;
  ENV.wx.lightning = lightning;
  ENV.wx.flash = flash;
  ENV.wx.flashExterior = Number.isFinite(wx?.flashExterior) ? clamp01(wx.flashExterior) : flash;

  // ---- Wind ----
  const rawWdx = wx && Number.isFinite(wx.wdx) ? wx.wdx : 1;
  const rawWdz = wx && Number.isFinite(wx.wdz) ? wx.wdz : 0;
  const wLen = Math.hypot(rawWdx, rawWdz);
  const wdx = wLen > 1e-8 ? rawWdx / wLen : 1;
  const wdz = wLen > 1e-8 ? rawWdz / wLen : 0;
  const gustRatio = windSpeed / windBase;
  ENV.wind.dirx = wdx;
  ENV.wind.dirz = wdz;
  ENV.wind.speed = windSpeed;
  ENV.wind.gust = clamp01((gustRatio - 0.65) / 0.85);
  ENV.wind.gustPhase = timeSec * (0.4 + 0.25 * Math.min(4, windSpeed));

  // ---- Sun, Moon, Key (world-space unit vectors, rotated by MAP_ENV.skyYaw) ----
  const sunSrc = (tod && tod.sunDir) ? tod.sunDir : [0.45, 0.2, 0.87];
  rotateDomeDir(sunSrc, skyYaw, _rot);
  setNormalized(_rot[0], _rot[1], _rot[2], ENV.sun.dir);
  ENV.sun.up = ENV.sun.dir.y > 0;
  ENV.sun.elev = Math.asin(clamp(ENV.sun.dir.y, -1, 1));

  const moonSrc = (tod && tod.moonDir) ? tod.moonDir : [-0.2, 0.2, 0.96];
  rotateDomeDir(moonSrc, skyYaw, _rot);
  setNormalized(_rot[0], _rot[1], _rot[2], ENV.moon.dir);
  ENV.moon.up = ENV.moon.dir.y > 0;
  ENV.moon.phase = tod && Number.isFinite(tod.moonPhase) ? tod.moonPhase : ENV.moon.phase;
  ENV.moon.illum = tod && Number.isFinite(tod.moonIllum)
    ? tod.moonIllum
    : 0.5 * (1 - Math.cos(ENV.moon.phase * Math.PI * 2));

  const activeBody = (tod && tod.activeBody === 'moon') ? 'moon' : 'sun';
  const lightSrc = (tod && tod.lightDir)
    ? tod.lightDir
    : (activeBody === 'moon' ? moonSrc : sunSrc);
  rotateDomeDir(lightSrc, skyYaw, _rot);
  setNormalized(_rot[0], _rot[1], _rot[2], ENV.key.dir);
  ENV.key.body = activeBody;

  const sunHex = tod && Number.isFinite(tod.sunHex) ? tod.sunHex : 0xf6b488;
  hexToRgb(sunHex, ENV.key.color);
  hexToRgb(sunHex, ENV.sun.color);
  mixRgb(_moonLow, _moonHigh, smoothstep(0, 0.18, ENV.moon.dir.y), ENV.moon.color);

  const todSunI = tod && Number.isFinite(tod.sunI) ? tod.sunI : 0.72;
  const keyIntensity = Math.max(0, todSunI * wxSun);
  const sunUpWeight = smoothstep(-0.04, 0.04, ENV.sun.dir.y);
  const moonBounce = tod && Number.isFinite(tod.moonBounce)
    ? tod.moonBounce
    : ENV.moon.illum * smoothstep(-0.02, 0.11, ENV.moon.dir.y);
  const wxCover = clamp01(Math.max(rain * 0.95, smoothstep(0.35, 0.95, cloudCov) * 0.92, black));

  ENV.sun.intensity = keyIntensity * sunUpWeight;
  ENV.moon.intensity = Math.max(0, (0.32 + 0.26 * moonBounce) * (1 - wxCover * 0.65) * wxSun * smoothstep(-0.02, 0.08, ENV.moon.dir.y));
  ENV.key.intensity = keyIntensity;
  ENV.key.shadowStrength = clamp01(tod && Number.isFinite(tod.shadowStrength) ? tod.shadowStrength : 0);

  // ---- Sky palette (matches city_sea.js SKY_GLSL elevation weights) ----
  const se = ENV.sun.dir.y;
  const dayK = smoothstep(-0.02, 0.30, se);
  const lowK = smoothstep(-0.10, 0.03, se) * (1 - smoothstep(0.08, 0.34, se));
  const blueK = smoothstep(-0.16, -0.06, se) * (1 - smoothstep(-0.025, 0.05, se));
  const goldK = smoothstep(0.0, 0.11, se) * (1 - smoothstep(0.20, 0.44, se));
  const moonLight = tod && Number.isFinite(tod.moonLight) ? tod.moonLight : 0.6;

  _nTop[0] = lerp(0.012, 0.026, moonLight); _nTop[1] = lerp(0.018, 0.042, moonLight); _nTop[2] = lerp(0.044, 0.088, moonLight);
  _nHor[0] = lerp(0.068, 0.145, moonLight); _nHor[1] = lerp(0.088, 0.160, moonLight); _nHor[2] = lerp(0.142, 0.255, moonLight);

  mixRgb(_nTop, _dTop, dayK, ENV.sky.zenith);
  mixRgb(ENV.sky.zenith, _bTop, blueK * 0.76, ENV.sky.zenith);
  mixRgb(ENV.sky.zenith, _tTop, lowK * 0.80, ENV.sky.zenith);
  mixRgb(ENV.sky.zenith, _blkSky, black * 0.92, ENV.sky.zenith);

  mixRgb(_nHor, _dHor, dayK, ENV.sky.horizon);
  mixRgb(ENV.sky.horizon, _gHor, goldK * 0.68, ENV.sky.horizon);
  mixRgb(ENV.sky.horizon, _bHor, blueK * 0.80, ENV.sky.horizon);
  mixRgb(ENV.sky.horizon, _tHor, lowK * 0.88, ENV.sky.horizon);
  mixRgb(ENV.sky.horizon, _blkSky, black * 0.92, ENV.sky.horizon);

  mixRgb(_glow0, _glow1, smoothstep(-0.09, 0.07, se), ENV.sky.glow);
  mixRgb(ENV.sky.glow, _glow2, smoothstep(0.08, 0.26, se), ENV.sky.glow);
  mixRgb(ENV.sky.glow, _glow3, smoothstep(0.26, 0.44, se), ENV.sky.glow);
  const glowScale = clamp01((lowK * 0.9 + goldK * 0.75 + blueK * 0.55 + dayK * 0.25) * (1 - rain * 0.8) * (1 - black * 0.92));
  ENV.sky.glow[0] *= glowScale;
  ENV.sky.glow[1] *= glowScale;
  ENV.sky.glow[2] *= glowScale;
  ENV.sky.yaw = skyYaw;

  // ---- Cloud ----
  ENV.cloud.coverage = cloudCov;
  ENV.cloud.speed = CLOUD_TEMPO * (0.008 + 0.014 * Math.min(4, windSpeed));
  ENV.cloud.dirx = wdx;
  ENV.cloud.dirz = wdz;
  mixRgb(_nUnder, _dUnder, dayK, ENV.cloud.underlit);
  mixRgb(ENV.cloud.underlit, _tUnder, clamp01(lowK * 0.9 + goldK * 0.55), ENV.cloud.underlit);
  mixRgb(ENV.cloud.underlit, _oUnder, clamp01(Math.max(rain, smoothstep(0.55, 1, cloudCov) * 0.7)), ENV.cloud.underlit);
  mixRgb(ENV.cloud.underlit, _blkSky, black * 0.9, ENV.cloud.underlit);

  // ---- Interior & exposure at the player ----
  const room = Number.isFinite(c.room) ? c.room : -1;
  const building = c.building || null;
  const indoors = room >= 0;
  if (indoors) {
    const intId = resolveInteriorId(room, building);
    const desc = getInteriorEnv(mapId, intId);
    _interiorState.id = intId;
    _interiorState.roofKind = desc ? desc.roofKind : 'concrete';
    _interiorState.openness = desc && Number.isFinite(desc.baseOpenness) ? desc.baseOpenness : 0.2;
    const winCount = desc && Array.isArray(desc.windows) ? desc.windows.length : 0;
    _interiorState.windowView = winCount > 0 ? clamp01(0.35 * winCount) : 0;
    ENV.interior = _interiorState;
  } else {
    ENV.interior = null;
  }
  updateExposure(ENV, c);

  // ---- Sky Event Layer (ATMOSPHERE_PLAN.md §10) ----
  ENV.events.length = 0;
  if (_skyEvents.length > 0) {
    const nowDay = day + hour / 24;
    for (let i = 0; i < _skyEvents.length; i++) {
      const ev = _skyEvents[i];
      const s = toContDay(ev.start);
      const e = toContDay(ev.end);
      const active = (s === null || nowDay >= s) && (e === null || nowDay <= e);
      if (active) {
        ENV.events.push(ev);
        ev.apply(ENV, c);
      }
    }
  }

  cloudTime = timeSec;
  const travel = Math.max(0, dt || 0) * ENV.cloud.speed;
  ENV.cloud.offsetX += ENV.cloud.dirx * travel;
  ENV.cloud.offsetZ += ENV.cloud.dirz * travel;
  return ENV;
}
