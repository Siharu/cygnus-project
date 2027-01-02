import { highDaylight } from './daylight_sprite.js';
import { naturalDayWeight } from '../env/daylight_balance.js';
// ===== DRIFTER — NATURAL DAY & NIGHT MODEL (EPHEMERIS, MOON PHASES, ATMOSPHERE) =====
// Pure ES module (works with or without Three.js for unit tests).
// Single source of truth for sunDir, moonDir, moonPhase, moonLight, day counter,
// directional shadows, ambient lighting, fog and per-map looks.
// URL options: ?tod=cycle|dawn|day|dusk|night  ?hour=0..24  ?moon=0..1 (0 new, 0.5 full)

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = clamp01(t); return t * t * (3 - 2 * t); };
const smoothstep = (e0, e1, x) => smooth((x - e0) / (e1 - e0));

function mixHex(h0, h1, t) {
  const r0 = (h0 >> 16) & 255, g0 = (h0 >> 8) & 255, b0 = h0 & 255;
  const r1 = (h1 >> 16) & 255, g1 = (h1 >> 8) & 255, b1 = h1 & 255;
  const r = Math.round(r0 + (r1 - r0) * t);
  const g = Math.round(g0 + (g1 - g0) * t);
  const b = Math.round(b0 + (b1 - b0) * t);
  return (r << 16) | (g << 8) | b;
}

export const MOON_CYCLE_DAYS = 16;
export const MOON_LIGHT_FLOOR = 0.22;
const PHASE_START_OFFSET = 0.44; // fresh day 0 starts near waxing gibbous so night 1 has visible moonlight
const CYCLE_SECONDS = 720;       // base 12m; with 0.4x slow dawn/dusk bands a full 24h cycle is ~17.6 min

// Solar & lunar orbital constants (canonical dome space: +Z forward horizon, +Y up).
// Shaped to measured scenic camera frustums (Overlook +17 deg, Title +14.5 deg, City Sea +22 deg, horiz +-40..44 deg)
// so sunrise (~5:51), sunset (~19:09), golden hour (17:30) and full-moon transit (00:30) sit cleanly in frame.
const SOLAR_NOON = 12.5;
const SUN_DECL_BIAS = 0.165;     // sunrise ~5.85, sunset ~19.15 (~13.3h daylight)
const SUN_MAX_SIN = 0.68;        // ~42.8 deg noon elevation
// The sun makes a real east-west arc: it rises far off to one side (behind the scenic cameras' shoulder), climbs through the
// forward-right sky at noon and sets low on the forward-left, so the setting sun still lands inside the Overlook sea gap and the
// Title frame (az -0.33 rad at sunset) while morning and noon light come from the side, and shadows swing across the day.
const SUN_AZ_AMP = 1.05;         // half-sweep of the arc (rad)
const SUN_AZ_BIAS = 0.72;        // the whole arc is turned toward the right: noon az +0.72 (41 deg), sunset az -0.33 (-19 deg), sunrise behind-right

const MOON_DECL_BIAS = 0.08;
const MOON_MAX_SIN = 0.245;      // ~14.2 deg peak so full moon at 00:30 sits in frame on Overlook & Title
const MOON_AZ_AMP = 0.44;
const MOON_AZ_OFFSET = 0.06;     // subtle asymmetry off exact center

const MODE_HOUR = { night: 0.5, dawn: 6.3, day: 12.5, dusk: 18.7 };

// Rotate a canonical sky-space unit vector by dome Y-yaw into world space (zero allocations).
export function rotateDomeDir(src, yaw, dst) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const x = src.x !== undefined ? src.x : src[0];
  const y = src.y !== undefined ? src.y : src[1];
  const z = src.z !== undefined ? src.z : src[2];
  const wx = x * c + z * s;
  const wz = -x * s + z * c;
  if (dst && dst.set) { dst.set(wx, y, wz); return dst; }
  if (dst) { dst[0] = wx; dst[1] = y; dst[2] = wz; return dst; }
  return [wx, y, wz];
}

// Per-map baseline night/twilight/day tuning so every outdoor map feels cohesive across all 24 hours.
const MAP_LOOK = {
  0: { nightFog: 0x0c1520, dayFog: 0x7a9eb8, twilFog: 0x5c475f, nightFogD: 0.0190, dayFogD: 0.0085, nightAmb: [0.49, 0.57, 0.74], dayAmb: [1.06, 1.05, 1.00], twilAmb: [0.90, 0.73, 0.74] },
  1: { nightFog: 0x0e1c26, dayFog: 0x6a928a, twilFog: 0x4f4b60, nightFogD: 0.0135, dayFogD: 0.0075, nightAmb: [0.54, 0.68, 0.82], dayAmb: [1.02, 1.05, 0.96], twilAmb: [0.86, 0.76, 0.75] },
  2: { nightFog: 0x1d1d2e, dayFog: 0x728ca2, twilFog: 0x5c465c, nightFogD: 0.0128, dayFogD: 0.0072, nightAmb: [0.66, 0.64, 0.80], dayAmb: [1.03, 1.02, 0.98], twilAmb: [0.92, 0.74, 0.76] },
  3: { nightFog: 0x161c30, dayFog: 0x82a6c0, twilFog: 0x6c4e64, nightFogD: 0.0038, dayFogD: 0.0023, nightAmb: [0.50, 0.61, 0.74], dayAmb: [1.05, 1.04, 0.98], twilAmb: [0.90, 0.74, 0.76] },
  4: { nightFog: 0x161c30, dayFog: 0x86acc4, twilFog: 0x6a5062, nightFogD: 0.0044, dayFogD: 0.0025, nightAmb: [0.50, 0.61, 0.74], dayAmb: [1.05, 1.04, 0.98], twilAmb: [0.90, 0.74, 0.75] },
  5: { nightFog: 0x122036, dayFog: 0x7492a8, twilFog: 0x544a60, nightFogD: 0.0102, dayFogD: 0.0058, nightAmb: [0.66, 0.75, 0.94], dayAmb: [1.02, 1.04, 1.00], twilAmb: [0.88, 0.76, 0.78] },
  6: { nightFog: 0x11182a, dayFog: 0x94b8d6, twilFog: 0x725264, nightFogD: 0.0040, dayFogD: 0.0020, nightAmb: [0.60, 0.66, 0.82], dayAmb: [1.58, 1.46, 1.22], twilAmb: [1.20, 0.92, 0.88] },
  // The unmarked compound is sheltered by woodland; neutral wet slate haze, not Station 01's brighter profile.
  7: { nightFog: 0x142127, dayFog: 0x87949b, twilFog: 0x53575b, nightFogD: 0.0165, dayFogD: 0.0105, nightAmb: [0.46,0.54,0.61], dayAmb: [0.98,1.0,1.03], twilAmb: [0.79,0.76,0.75] },
  8: { nightFog: 0x111b25, dayFog: 0x93acb5, twilFog: 0x575364, nightFogD: .011, dayFogD: .0036, nightAmb: [.49,.57,.69], dayAmb:[1.12,1.1,1.04],twilAmb:[.91,.79,.75] },
  12:{nightFog:0x0d1726,dayFog:0x849eaa,twilFog:0x865460,nightFogD:.018,dayFogD:.009,nightAmb:[.52,.64,.75],dayAmb:[1.22,1.18,1.17],twilAmb:[1.11,.88,.87]},
  13:{nightFog:0x101522,dayFog:0x879693,twilFog:0x60536a,nightFogD:.021,dayFogD:.011,nightAmb:[.51,.57,.69],dayAmb:[1.16,1.13,1.02],twilAmb:[1.04,.86,.84]},
  16:{nightFog:0x111923,dayFog:0x909e94,twilFog:0x674855,nightFogD:.016,dayFogD:.008,twilFogD:.011,nightAmb:[.49,.57,.73],dayAmb:[1.19,1.11,1.05],twilAmb:[1.13,.84,.74]},
  17:{nightFog:0x14162d,dayFog:0x799ba5,twilFog:0x5e486d,nightFogD:.017,dayFogD:.009,twilFogD:.012,nightAmb:[.48,.59,.84],dayAmb:[1.06,1.12,1.18],twilAmb:[1.01,.81,1.04]},
  9: { nightFog: 0x182736, dayFog: 0x9bb6ac, twilFog: 0x685766, nightFogD: .012, dayFogD: .005, nightAmb:[.62,.68,.76],dayAmb:[1.12,1.1,1.03],twilAmb:[.96,.84,.82] },
  // Secluded overgrown woodland village: moodier damp slate-moss haze and hushed twilight.
  10: { nightFog: 0x0e181b, dayFog: 0x687c76, twilFog: 0x434852, nightFogD: 0.0168, dayFogD: 0.0102, nightAmb: [0.45, 0.55, 0.61], dayAmb: [0.93, 0.97, 0.92], twilAmb: [0.76, 0.72, 0.72] },
};

// Kept as a reference export for any external caller inspecting coarse lighting stops
export const KEYFRAMES = [
  { h: 0.5,  label: 'NIGHT' },
  { h: 5.5,  label: 'PREDAWN' },
  { h: 6.5,  label: 'SUNRISE' },
  { h: 12.5, label: 'NOON' },
  { h: 18.8, label: 'SUNSET' },
  { h: 19.8, label: 'BLUEHOUR' },
];

export function computeMoonPhase(day, hour, override = null) {
  if (override !== null && override !== undefined && Number.isFinite(+override)) {
    return (((+override) % 1) + 1) % 1;
  }
  const cont = (Number.isFinite(day) ? day : 0) + (((hour % 24) + 24) % 24) / 24;
  return (((cont / MOON_CYCLE_DAYS + PHASE_START_OFFSET) % 1) + 1) % 1;
}

export function sampleDayNight(hour, opts = null) {
  const h = ((hour % 24) + 24) % 24;
  const day = opts && Number.isFinite(opts.day) ? opts.day : 0;
  const moonOverride = opts && opts.moonPhase !== undefined ? opts.moonPhase : null;
  const out = opts && opts.out ? opts.out : {
    sunDir: [0, 0, 1],
    sunLocal: [0, 0, 1],
    moonDir: [0, 0, 1],
    lightDir: [0, 1, 0],
    amb: [0, 0, 0],
    shadowRGB: [0, 0, 0],
  };

  // ---- 1. Solar ephemeris ----
  const ha = ((h - SOLAR_NOON) / 24) * Math.PI * 2;
  const sunY = ((Math.cos(ha) + SUN_DECL_BIAS) / (1 + SUN_DECL_BIAS)) * SUN_MAX_SIN;
  const sunAz = SUN_AZ_BIAS - SUN_AZ_AMP * Math.sin(ha);
  const sHoriz = Math.sqrt(Math.max(0, 1 - sunY * sunY));
  const sunX = sHoriz * Math.sin(sunAz);
  const sunZ = sHoriz * Math.cos(sunAz);

  // ---- 2. Lunar ephemeris & phase (16-day synodic cycle; full moon rises near sunset) ----
  const moonPhase = computeMoonPhase(day, h, moonOverride);
  const moonHa = ha - moonPhase * Math.PI * 2;
  const moonY = ((Math.cos(moonHa) + MOON_DECL_BIAS) / (1 + MOON_DECL_BIAS)) * MOON_MAX_SIN;
  const moonAz = -MOON_AZ_AMP * Math.sin(moonHa) + MOON_AZ_OFFSET;
  const mHoriz = Math.sqrt(Math.max(0, 1 - moonY * moonY));
  const moonX = mHoriz * Math.sin(moonAz);
  const moonZ = mHoriz * Math.cos(moonAz);

  const moonIllum = 0.5 * (1 - Math.cos(moonPhase * Math.PI * 2));
  const moonUp = smoothstep(-0.02, 0.11, moonY);
  const moonBounce = moonIllum * moonUp;                           // 0..1 directional moonlight
  const moonLight = lerp(MOON_LIGHT_FLOOR, 1.0, moonBounce);       // playable night floor..full moon

  // ---- 3. Continuous sun-elevation-driven atmosphere weights ----
  const daylight = smoothstep(-0.04, 0.28, sunY);
  const morning = h < SOLAR_NOON ? 1 : 0;
  // Twilight bell peaks near horizon (sunY ≈ 0.015), fades out cleanly by -0.14 (night) and +0.26 (day)
  const twilUp = smoothstep(-0.145, 0.015, sunY);
  const twilDn = 1 - smoothstep(0.03, 0.27, sunY);
  const twilight = clamp01(twilUp * twilDn);
  const golden = clamp01(smoothstep(0.02, 0.14, sunY) * (1 - smoothstep(0.20, 0.44, sunY)));
  const blueHour = clamp01(smoothstep(-0.16, -0.05, sunY) * (1 - smoothstep(-0.03, 0.04, sunY)));
  const nightW = 1 - smoothstep(-0.11, 0.05, sunY);

  // Lamps turn on smoothly as natural light drops below golden hour
  const lampBase = clamp01(1 - smoothstep(-0.01, 0.21, sunY));

  const phase = daylight >= 0.72 ? 'DAY'
    : (twilight > 0.18 || blueHour > 0.25) ? (morning ? 'DAWN' : 'DUSK')
    : 'NIGHT';

  // ---- 4. Physical-mood lighting palette driven by sunY & moonLight (no mustard yellow) ----
  const nightSky = mixHex(0x3a5272, 0x6280aa, moonLight);
  const nightGnd = mixHex(0x101822, 0x1a2634, moonLight);
  const nightSun = mixHex(0x4c668c, 0x86a6d0, moonLight);
  const twilSky = morning ? 0xdca094 : 0xe49482;
  const twilGnd = morning ? 0x34364a : 0x382e4c;
  const twilSun = morning ? 0xf6b488 : 0xf49664;
  const daySky = 0xd4e6f8;
  const dayGnd = 0x52604c;
  const daySun = 0xfaf0dc;

  const baseSky = mixHex(mixHex(nightSky, daySky, daylight), 0xe6c8ac, golden * 0.28);
  const skyHex = mixHex(mixHex(baseSky, 0x4c6294, blueHour * 0.45), twilSky, twilight * 0.85);
  const gndHex = mixHex(mixHex(nightGnd, dayGnd, daylight), twilGnd, twilight * 0.85);
  const sunHex = mixHex(mixHex(mixHex(nightSun, daySun, daylight), 0xf6c896, golden * 0.36), twilSun, twilight * 0.90);
  const shaftHex = mixHex(mixHex(0x98b8d8, 0xf6ebd0, daylight), morning ? 0xf8c9a2 : 0xf4b282, clamp01(twilight * 0.88 + golden * 0.32));
  const moteHex = mixHex(mixHex(0xd4f496, 0xefecc0, daylight), 0xf8d8a8, clamp01(twilight * 0.82 + golden * 0.25));

  // Night brightness responds to moon phase while preserving a playable floor
  const nightScale = lerp(0.82, 1.08, moonLight);
  const hemiI = lerp(0.48 * nightScale, 0.95, daylight) + twilight * 0.08 - blueHour * 0.04;
  const sunI = lerp(0.32 + 0.26 * moonBounce, 0.92, daylight) + twilight * 0.14 + golden * 0.05;

  const ambR = lerp(0.46 * nightScale, 1.06, daylight) + twilight * 0.14 + golden * 0.08 - blueHour * 0.05;
  const ambG = lerp(0.54 * nightScale, 1.05, daylight) + twilight * 0.02 + golden * 0.02 - blueHour * 0.02;
  const ambB = lerp(0.71 * nightScale, 0.99, daylight) - twilight * 0.04 - golden * 0.06 + blueHour * 0.06;

  const fogHex = mixHex(mixHex(mixHex(0x0c1520, 0x7a9eb8, daylight), 0xa89284, golden * 0.30), morning ? 0x5c4c64 : 0x684b62, twilight * 0.85);
  const fogD = lerp(0.0190, 0.0085, clamp01(daylight + twilight * 0.35));

  const shR = Math.round(lerp(5, 18, daylight) + twilight * 16);
  const shG = Math.round(lerp(8, 27, daylight) + twilight * 8);
  const shB = Math.round(lerp(18, 38, daylight) + twilight * 18);

  // ---- 5. Active shadow caster & handover fade (shadows fade out & back in; never swing!) ----
  // Sun owns shadows while sunY > 0.015; moon owns shadows when sunY <= 0.015.
  // Both weights hit 0 around sunY = 0.015 so the angle flips only while shadowStrength === 0.
  const sunShadowW = Math.max(smoothstep(0.018, 0.10, sunY), 0.3 * smoothstep(-0.03, 0.018, sunY)); // faint long dusk tail until the moon takes over
  const moonShadowW = smoothstep(0.02, 0.10, moonY) * smoothstep(0.08, 0.30, moonIllum) * (1 - smoothstep(-0.08, -0.03, sunY));
  const activeBody = sunY > -0.03 ? 'sun' : 'moon';
  const shadowStrength = activeBody === 'sun' ? sunShadowW : moonShadowW * lerp(0.45, 0.85, moonIllum);

  const lX = activeBody === 'sun' ? sunX : moonX;
  const lY = activeBody === 'sun' ? sunY : moonY;
  const lZ = activeBody === 'sun' ? sunZ : moonZ;

  // Shadows fall directly away from the active lighting body
  const shadowAng = Math.atan2(-lZ, -lX);
  const effEl = Math.max(0.14, lY);
  const legacyShadowLenMul = clamp(0.44 / effEl, 0.62, 2.25);
  // True ground projection is cot(elevation)*height. The billboard shadow
  // uses a .90-height base, so divide by .90; cap for readable nearby ground.
  // Never stretch moon shadows or the established horizon transition.
  const dayLengthWeight = activeBody === 'sun' ? smoothstep(.065,.17,sunY) : 0;
  const geometricLen = clamp(Math.sqrt(Math.max(0,1-sunY*sunY))/Math.max(.14,sunY)/.90,.75,3.5);
  const shadowLenMul = lerp(legacyShadowLenMul,geometricLen,dayLengthWeight);
  const shadowSoftness = clamp01(1 - smoothstep(0.08, 0.50, lY)); // soft when low, crisper when high
  const sunYHeight = lerp(10, 36, clamp01(lY / SUN_MAX_SIN));

  out.hour = h;
  out.day = day;
  out.phase = phase;
  out.daylight = daylight;
  out.twilight = twilight;
  out.blueHour = blueHour;
  out.nightWeight = nightW;
  out.lampBase = lampBase;
  out.skyHex = skyHex;
  out.gndHex = gndHex;
  out.sunHex = sunHex;
  out.shaftHex = shaftHex;
  out.moteHex = moteHex;
  out.hemiI = hemiI;
  out.sunI = sunI;
  out.amb[0] = ambR; out.amb[1] = ambG; out.amb[2] = ambB;
  out.fogHex = fogHex;
  out.fogD = fogD;
  out.shadowRGB[0] = shR; out.shadowRGB[1] = shG; out.shadowRGB[2] = shB;
  out.sunDir[0] = sunX; out.sunDir[1] = sunY; out.sunDir[2] = sunZ;
  out.sunLocal[0] = sunX; out.sunLocal[1] = sunY; out.sunLocal[2] = sunZ;
  out.moonDir[0] = moonX; out.moonDir[1] = moonY; out.moonDir[2] = moonZ;
  out.lightDir[0] = lX; out.lightDir[1] = Math.max(0.06, lY); out.lightDir[2] = lZ;
  out.moonPhase = moonPhase;
  out.moonIllum = moonIllum;
  out.moonBounce = moonBounce;
  out.moonLight = moonLight;
  out.activeBody = activeBody;
  out.shadowAng = shadowAng;
  out.shadowLenMul = shadowLenMul;
  out.legacyShadowLenMul = legacyShadowLenMul;
  out.shadowStrength = shadowStrength;
  out.shadowSoftness = shadowSoftness;
  out.sunY = sunYHeight;
  return out;
}

export function createDayNight({ T, search } = {}) {
  const qs = search !== undefined ? search : (typeof location !== 'undefined' ? location.search : '');
  const urlTod = (qs.match(/[?&]tod=(\w+)/) || [])[1];
  const urlHour = (qs.match(/[?&]hour=([\d.]+)/) || [])[1];
  const urlMoon = (qs.match(/[?&]moon=([\d.]+)/) || [])[1];

  const vec3 = () => (T ? new T.Vector3() : { x: 0, y: 1, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }, copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; } });
  const col = h => (T ? new T.Color(h) : { setHex() {} });

  let mode = (urlTod && (urlTod === 'cycle' || MODE_HOUR[urlTod] !== undefined)) ? urlTod : 'cycle';
  const hasUrlHour = urlHour !== undefined && isFinite(+urlHour);
  if (hasUrlHour && !urlTod) mode = 'manual';
  let hour = hasUrlHour ? ((+urlHour % 24) + 24) % 24
    : MODE_HOUR[mode] !== undefined ? MODE_HOUR[mode]
    : 18.35; // start at atmospheric dusk so sunset -> twilight -> night unfolds naturally
  let day = 0;
  let moonOverride = (urlMoon !== undefined && isFinite(+urlMoon)) ? (((+urlMoon) % 1) + 1) % 1 : null;

  let lastWX = null;
  const _sample = {
    sunDir: [0, 0, 1],
    sunLocal: [0, 0, 1],
    moonDir: [0, 0, 1],
    lightDir: [0, 1, 0],
    amb: [0.92, 0.78, 0.76],
    shadowRGB: [18, 24, 42],
  };
  const _sampleOpts = { day: 0, moonPhase: null, out: _sample };

  const TOD = {
    mode,
    hour,
    day,
    clockStr: '18:21',
    phase: 'DUSK',
    daylight: 0.6,
    twilight: 0.4,
    blueHour: 0,
    nightWeight: 0,
    lampFactor: 0.4,
    hemiI: 0.72,
    sunI: 0.72,
    skyHex: 0xdca094,
    gndHex: 0x34364a,
    sunHex: 0xf6b488,
    shaftHex: 0xf8c9a2,
    moteHex: 0xf8d8a8,
    shaftC: col(0xf8c9a2),
    moteC: col(0xf8d8a8),
    amb: [0.92, 0.78, 0.76],
    fogHex: 0x5c4c64,
    fogD: 0.0135,
    shadowRGB: [18, 24, 42],
    sunDir: vec3().set(0.45, 0.2, 0.87),
    sunLocal: vec3().set(0.45, 0.2, 0.87),
    moonDir: vec3().set(-0.2, 0.2, 0.95),
    lightDir: vec3().set(0.45, 0.2, 0.87),
    moonPhase: PHASE_START_OFFSET,
    moonIllum: 0.9,
    moonBounce: 0,
    moonLight: 1.0,
    activeBody: 'sun',
    shadowAng: 0.12,
    shadowLenMul: 1, legacyShadowLenMul: 1,
    shadowStrength: 1,
    shadowSoftness: 0.5,
    sunY: 24,
    moody: true,

    setMode(m) {
      if (urlTod || hasUrlHour) return;
      if (m === 'cycle' || MODE_HOUR[m] !== undefined) {
        TOD.mode = mode = m;
        if (MODE_HOUR[m] !== undefined) { hour = MODE_HOUR[m]; TOD.hour = hour; }
        TOD.update(0, lastWX);
      }
    },
    setHour(h) {
      if (!Number.isFinite(+h)) return;
      TOD.mode = mode = 'manual';
      hour = ((+h % 24) + 24) % 24;
      TOD.hour = hour;
      TOD.update(0, lastWX);
    },
    setDay(d) {
      if (!Number.isFinite(+d)) return;
      day = Math.max(0, Math.floor(+d));
      TOD.day = day;
      TOD.update(0, lastWX);
    },
    setMoonPhase(p) {
      if (p === null || p === undefined) { moonOverride = null; }
      else if (Number.isFinite(+p)) { moonOverride = (((+p) % 1) + 1) % 1; }
      TOD.update(0, lastWX);
    },
    save() {
      return { day, hour: +hour.toFixed(4) };
    },
    load(st) {
      if (!st || typeof st !== 'object') return;
      if (Number.isFinite(st.day) && st.day >= 0) day = Math.floor(st.day);
      if (!hasUrlHour && !urlTod && Number.isFinite(st.hour)) {
        hour = ((st.hour % 24) + 24) % 24;
      }
      TOD.day = day;
      TOD.hour = hour;
      TOD.update(0, lastWX);
    },
    // Convert canonical sun/moon/light direction for a sky dome rotated around Y by `yaw`
    dirForYaw(src, yaw, dst) {
      return rotateDomeDir(src, yaw, dst);
    },
    update(dt = 0, WX = null) {
      if (WX) lastWX = WX;
      if (mode === 'cycle' && dt > 0) {
        const slow = (hour >= 5 && hour < 8.5) || (hour >= 16.5 && hour < 20.5) ? 0.4 : 1; // dawn and dusk linger (~17.6 min full day)
        const next = hour + dt * slow * (24 / CYCLE_SECONDS);
        if (next >= 24) {
          day += Math.floor(next / 24);
          hour = next % 24;
        } else {
          hour = next;
        }
      } else if (MODE_HOUR[mode] !== undefined) {
        hour = MODE_HOUR[mode];
      }

      _sampleOpts.day = day;
      _sampleOpts.moonPhase = moonOverride;
      const s = sampleDayNight(hour, _sampleOpts);

      TOD.hour = s.hour;
      TOD.day = s.day;
      const hh = Math.floor(s.hour), mm = Math.floor((s.hour - hh) * 60);
      TOD.clockStr = String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
      TOD.phase = s.phase;
      TOD.daylight = s.daylight;
      TOD.twilight = s.twilight;
      TOD.blueHour = s.blueHour;
      TOD.nightWeight = s.nightWeight;

      const rain = WX ? (WX.rain || 0) : 0;
      const cloud = WX ? (WX.cloud || 0) : 0;
      const black = WX ? (WX.black || 0) : 0;
      // Lamps turn off on bright clear days, warm up smoothly as natural light drops or storms roll in
      TOD.lampFactor = clamp01(Math.max(s.lampBase, rain * 0.55 + Math.max(0, cloud - 0.65) * 0.65, black * 0.92));

      // Weather dims direct sun/moon shadows and softens contrast; black rain still overrides
      const wxCover = clamp01(Math.max(rain * 0.95, smoothstep(0.35, 0.95, cloud) * 0.92, black));
      TOD.hemiI = s.hemiI * (1 - black * 0.35);
      const moodDay=naturalDayWeight(s.sunDir[1],{rain,black,storm:WX?.name==='storm'?1:0});
      TOD.sunI = s.sunI * (TOD.moody ? 1-.12*(1-moodDay) : 1) * (1 - wxCover * 0.65);
      TOD.skyHex = s.skyHex;
      TOD.gndHex = s.gndHex;
      TOD.sunHex = s.sunHex;
      TOD.shaftHex = s.shaftHex;
      TOD.moteHex = s.moteHex;
      TOD.shaftC.setHex(s.shaftHex);
      TOD.moteC.setHex(s.moteHex);
      TOD.amb[0] = s.amb[0]; TOD.amb[1] = s.amb[1]; TOD.amb[2] = s.amb[2];
      TOD.fogHex = s.fogHex;
      TOD.fogD = s.fogD;
      TOD.shadowRGB[0] = s.shadowRGB[0]; TOD.shadowRGB[1] = s.shadowRGB[1]; TOD.shadowRGB[2] = s.shadowRGB[2];
      TOD.sunDir.set(s.sunDir[0], s.sunDir[1], s.sunDir[2]);
      TOD.sunLocal.set(s.sunDir[0], s.sunDir[1], s.sunDir[2]);
      TOD.moonDir.set(s.moonDir[0], s.moonDir[1], s.moonDir[2]);
      TOD.lightDir.set(s.lightDir[0], s.lightDir[1], s.lightDir[2]);
      TOD.moonPhase = s.moonPhase;
      TOD.moonIllum = s.moonIllum;
      TOD.moonBounce = s.moonBounce * (1 - wxCover);
      TOD.moonLight = lerp(MOON_LIGHT_FLOOR, 1.0, TOD.moonBounce);
      TOD.activeBody = s.activeBody;
      TOD.shadowAng = s.shadowAng;
      TOD.legacyShadowLenMul = s.legacyShadowLenMul;
      // Dense cloud and rain retain the original soft, shorter silhouette.
      TOD.shadowLenMul = lerp(s.shadowLenMul,s.legacyShadowLenMul,smoothstep(.12,.68,wxCover));
      TOD.shadowStrength = s.shadowStrength * (1 - wxCover * 0.85);
      TOD.shadowSoftness = clamp01(s.shadowSoftness + wxCover * 0.5);
      TOD.sunY = s.sunY;
      return TOD;
    },
    mapLook(mapId, WX = null, out = null) {
      const m = MAP_LOOK[mapId===14||mapId===15||(mapId>=18&&mapId<=23)?12:mapId] || MAP_LOOK[0];
      const d = TOD.daylight, tw = TOD.twilight, wNight = clamp01(1 - d - tw * 0.55);
      const sum = Math.max(0.001, wNight + d + tw);
      const wn = wNight / sum, wd = d / sum, wt = tw / sum;
      const nightScale = lerp(0.84, 1.08, TOD.moonLight);
      const fogHex = mixHex(mixHex(m.nightFog, m.dayFog, clamp01(wd / Math.max(0.001, wn + wd))), m.twilFog, wt * 0.85);
      let fogD = lerp(m.nightFogD, m.dayFogD, clamp01(wd + wt * 0.45));
      let a0 = m.nightAmb[0] * nightScale * wn + m.dayAmb[0] * wd + m.twilAmb[0] * wt;
      let a1 = m.nightAmb[1] * nightScale * wn + m.dayAmb[1] * wd + m.twilAmb[1] * wt;
      let a2 = m.nightAmb[2] * nightScale * wn + m.dayAmb[2] * wd + m.twilAmb[2] * wt;
      const moodDay=naturalDayWeight(TOD.sunDir.y,{rain:WX?.rain,black:WX?.black,storm:WX?.name==='storm'?1:0});
      if (TOD.moody) {
        const mood=1-moodDay;
        fogD *= 1+.20*mood;
        a0 *= 1-.14*mood; a1 *= 1-.11*mood; a2 *= 1-.05*mood;
      }
      // Weather fog target stays overcast blue-grey in daylight and deep indigo at night; black rain overrides
      const nFogT = (WX && Array.isArray(WX.fogT)) ? WX.fogT : [0.094, 0.157, 0.212];
      const rain = WX ? (WX.rain || 0) : 0, black = WX ? (WX.black || 0) : 0;
      // Slightly more distance separation in sunlit outdoor air. Do not pile
      // on extra fog under rain or alter the accepted dusk/night palette.
      if(TOD.moody&&(mapId===6||mapId===7))fogD*=1+.16*highDaylight(TOD.sunDir.y)*(1-.8*rain)*(1-black)*(1-moodDay);
      const dayFogT0 = lerp(0.54, 0.34, rain), dayFogT1 = lerp(0.64, 0.42, rain), dayFogT2 = lerp(0.75, 0.52, rain);
      const twilFogT0 = lerp(0.42, 0.26, rain), twilFogT1 = lerp(0.30, 0.22, rain), twilFogT2 = lerp(0.36, 0.28, rain);
      const f0 = lerp(nFogT[0] * wn + dayFogT0 * wd + twilFogT0 * wt, nFogT[0], black);
      const f1 = lerp(nFogT[1] * wn + dayFogT1 * wd + twilFogT1 * wt, nFogT[1], black);
      const f2 = lerp(nFogT[2] * wn + dayFogT2 * wd + twilFogT2 * wt, nFogT[2], black);
      if (out) {
        out.fogHex = fogHex;
        out.fogD = fogD;
        out.amb[0] = a0; out.amb[1] = a1; out.amb[2] = a2;
        out.fogT[0] = f0; out.fogT[1] = f1; out.fogT[2] = f2;
        return out;
      }
      return { fogHex, fogD, amb: [a0, a1, a2], fogT: [f0, f1, f2] };
    },
  };
  TOD.update(0, null);
  return TOD;
}
