// ===== DRIFTER — FULL DAY & NIGHT CYCLE (NIGHT / DAWN / DAY / DUSK) =====
// Pure ES module (works with or without Three.js for unit tests).
// Tracks a continuous 24h clock (0..24) or locks to a preset via Settings or URL (?tod=day|dusk|dawn|night|cycle&hour=13).

const clamp01 = v => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = clamp01(t); return t * t * (3 - 2 * t); };
const mixArr = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

function mixHex(h0, h1, t) {
  const r0 = (h0 >> 16) & 255, g0 = (h0 >> 8) & 255, b0 = h0 & 255;
  const r1 = (h1 >> 16) & 255, g1 = (h1 >> 8) & 255, b1 = h1 & 255;
  const r = Math.round(r0 + (r1 - r0) * t);
  const g = Math.round(g0 + (g1 - g0) * t);
  const b = Math.round(b0 + (b1 - b0) * t);
  return (r << 16) | (g << 8) | b;
}

export const KEYFRAMES = [
  { h: 0.0,  daylight: 0.00, twilight: 0.00, lamp: 1.00, skyHex: 0x5a78a0, gndHex: 0x16202b, sunHex: 0x7090c0, hemiI: 0.50, sunI: 0.46, amb: [0.49, 0.57, 0.74], fog: 0x0c1520, fogD: 0.0190, shadowRGB: [5, 8, 18],   shaftHex: 0xaac8e0, moteHex: 0xd8ff90 },
  { h: 4.5,  daylight: 0.00, twilight: 0.00, lamp: 1.00, skyHex: 0x5a78a0, gndHex: 0x16202b, sunHex: 0x7090c0, hemiI: 0.50, sunI: 0.46, amb: [0.49, 0.57, 0.74], fog: 0x0c1520, fogD: 0.0190, shadowRGB: [5, 8, 18],   shaftHex: 0xaac8e0, moteHex: 0xd8ff90 },
  { h: 6.2,  daylight: 0.42, twilight: 1.00, lamp: 0.48, skyHex: 0xe8a888, gndHex: 0x3a384c, sunHex: 0xffb878, hemiI: 0.72, sunI: 0.72, amb: [0.92, 0.78, 0.76], fog: 0x5a4c62, fogD: 0.0135, shadowRGB: [32, 22, 54], shaftHex: 0xffcf96, moteHex: 0xffe4aa },
  { h: 8.5,  daylight: 1.00, twilight: 0.00, lamp: 0.00, skyHex: 0xd8ecff, gndHex: 0x566448, sunHex: 0xfff4d8, hemiI: 0.96, sunI: 0.92, amb: [1.08, 1.06, 1.00], fog: 0x7ca2c4, fogD: 0.0085, shadowRGB: [18, 28, 38], shaftHex: 0xfff4c8, moteHex: 0xf4f0b8 },
  { h: 16.2, daylight: 1.00, twilight: 0.00, lamp: 0.00, skyHex: 0xd8ecff, gndHex: 0x566448, sunHex: 0xfff4d8, hemiI: 0.96, sunI: 0.92, amb: [1.08, 1.06, 1.00], fog: 0x7ca2c4, fogD: 0.0085, shadowRGB: [18, 28, 38], shaftHex: 0xfff4c8, moteHex: 0xf4f0b8 },
  { h: 18.5, daylight: 0.40, twilight: 1.00, lamp: 0.55, skyHex: 0xf0a080, gndHex: 0x3a3258, sunHex: 0xff9e58, hemiI: 0.66, sunI: 0.78, amb: [0.94, 0.72, 0.74], fog: 0x6e4e68, fogD: 0.0125, shadowRGB: [38, 22, 62], shaftHex: 0xffb878, moteHex: 0xffd7a0 },
  { h: 20.8, daylight: 0.00, twilight: 0.00, lamp: 1.00, skyHex: 0x5a78a0, gndHex: 0x16202b, sunHex: 0x7090c0, hemiI: 0.50, sunI: 0.46, amb: [0.49, 0.57, 0.74], fog: 0x0c1520, fogD: 0.0190, shadowRGB: [5, 8, 18],   shaftHex: 0xaac8e0, moteHex: 0xd8ff90 },
  { h: 24.0, daylight: 0.00, twilight: 0.00, lamp: 1.00, skyHex: 0x5a78a0, gndHex: 0x16202b, sunHex: 0x7090c0, hemiI: 0.50, sunI: 0.46, amb: [0.49, 0.57, 0.74], fog: 0x0c1520, fogD: 0.0190, shadowRGB: [5, 8, 18],   shaftHex: 0xaac8e0, moteHex: 0xd8ff90 },
];

const MODE_HOUR = { night: 0.5, dawn: 6.2, day: 13.0, dusk: 18.5 };
const CYCLE_SECONDS = 720; // 12 real minutes per full 24h cycle

// Per-map baseline night/twilight/day tuning so every outdoor map feels cohesive across all 24 hours
const MAP_LOOK = {
  0: { nightFog: 0x0c1520, dayFog: 0x7ca2c4, twilFog: 0x6a4e68, nightFogD: 0.0190, dayFogD: 0.0085, nightAmb: [0.49, 0.57, 0.74], dayAmb: [1.08, 1.06, 1.00], twilAmb: [0.92, 0.74, 0.75] },
  1: { nightFog: 0x0e1c26, dayFog: 0x6a9688, twilFog: 0x545264, nightFogD: 0.0135, dayFogD: 0.0075, nightAmb: [0.54, 0.68, 0.82], dayAmb: [1.02, 1.06, 0.96], twilAmb: [0.88, 0.78, 0.76] },
  2: { nightFog: 0x1d1d2e, dayFog: 0x748ca4, twilFog: 0x624a62, nightFogD: 0.0128, dayFogD: 0.0072, nightAmb: [0.66, 0.64, 0.80], dayAmb: [1.04, 1.02, 0.98], twilAmb: [0.94, 0.76, 0.78] },
  3: { nightFog: 0x1a1f36, dayFog: 0x86aec8, twilFog: 0x72526a, nightFogD: 0.0040, dayFogD: 0.0024, nightAmb: [0.50, 0.62, 0.74], dayAmb: [1.06, 1.04, 0.98], twilAmb: [0.92, 0.74, 0.78] },
  4: { nightFog: 0x1a1f36, dayFog: 0x8ab4cc, twilFog: 0x705468, nightFogD: 0.0045, dayFogD: 0.0026, nightAmb: [0.50, 0.62, 0.74], dayAmb: [1.06, 1.05, 0.98], twilAmb: [0.92, 0.75, 0.76] },
  5: { nightFog: 0x14223a, dayFog: 0x7898ae, twilFog: 0x5a5064, nightFogD: 0.0105, dayFogD: 0.0060, nightAmb: [0.68, 0.76, 0.95], dayAmb: [1.02, 1.04, 1.00], twilAmb: [0.90, 0.78, 0.80] },
  6: { nightFog: 0x12192c, dayFog: 0x9ec2e0, twilFog: 0x7e5b6f, nightFogD: 0.0042, dayFogD: 0.0020, nightAmb: [0.62, 0.68, 0.84], dayAmb: [1.75, 1.55, 1.20], twilAmb: [1.32, 0.98, 0.92] },
};

export function sampleDayNight(hour) {
  const h = ((hour % 24) + 24) % 24;
  let a = KEYFRAMES[0], b = KEYFRAMES[KEYFRAMES.length - 1];
  for (let i = 0; i < KEYFRAMES.length - 1; i++) {
    if (h >= KEYFRAMES[i].h && h <= KEYFRAMES[i + 1].h) {
      a = KEYFRAMES[i]; b = KEYFRAMES[i + 1]; break;
    }
  }
  const span = Math.max(0.001, b.h - a.h);
  const k = smooth((h - a.h) / span);
  const daylight = lerp(a.daylight, b.daylight, k);
  const twilight = lerp(a.twilight, b.twilight, k);
  const lampBase = lerp(a.lamp, b.lamp, k);

  const phase = daylight >= 0.72 ? 'DAY'
    : (h >= 4.7 && h < 8.5) ? 'DAWN'
    : (h >= 16.5 && h <= 20.6) ? 'DUSK'
    : 'NIGHT';

  // Sun angle across the day (6 -> 18) and sky-local vector for 3D sky/ocean shaders
  const solarFrac = clamp01((h - 5.2) / 13.8);
  const sunElev = Math.sin(solarFrac * Math.PI) * 0.62 + 0.04;
  const sunX = -Math.cos(solarFrac * Math.PI) * 0.56;
  const sunZ = 0.84;
  const sl = Math.hypot(sunX, sunElev, sunZ) || 1;

  // Ground shadow azimuth & length: morning from upper-right, noon shorter overhead, dusk long from upper-left, night moon at 0.12
  const dayShadowAng = Math.atan2(-sunZ, -sunX); // shadows fall directly away from the drawn sun
  const nightBlend = clamp01(daylight * 1.4 + twilight * 0.85);
  const shadowAng = lerp(-Math.PI / 2, dayShadowAng, nightBlend); // moon is drawn at +z too, so dusk does not swing the shadows round
  const sunAlt = Math.max(0.18, Math.sin(clamp01((h - 5.5) / 13.0) * Math.PI));
  const shadowLenMul = lerp(1.0, lerp(1.8, 0.68, sunAlt), nightBlend);

  return {
    hour: h,
    phase,
    daylight,
    twilight,
    lampBase,
    skyHex: mixHex(a.skyHex, b.skyHex, k),
    gndHex: mixHex(a.gndHex, b.gndHex, k),
    sunHex: mixHex(a.sunHex, b.sunHex, k),
    shaftHex: mixHex(a.shaftHex, b.shaftHex, k),
    moteHex: mixHex(a.moteHex, b.moteHex, k),
    hemiI: lerp(a.hemiI, b.hemiI, k),
    sunI: lerp(a.sunI, b.sunI, k),
    amb: mixArr(a.amb, b.amb, k),
    fogHex: mixHex(a.fog, b.fog, k),
    fogD: lerp(a.fogD, b.fogD, k),
    shadowRGB: mixArr(a.shadowRGB, b.shadowRGB, k).map(Math.round),
    sunLocal: [sunX / sl, sunElev / sl, sunZ / sl],
    shadowAng,
    shadowLenMul,
    sunY: lerp(24, lerp(14, 34, sunAlt), nightBlend),
  };
}

export function createDayNight({ T } = {}) {
  const qs = typeof location !== 'undefined' ? location.search : '';
  const urlTod = (qs.match(/[?&]tod=(\w+)/) || [])[1];
  const urlHour = (qs.match(/[?&]hour=([\d.]+)/) || [])[1];

  const vec3 = () => (T ? new T.Vector3() : { x: 0, y: 1, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } });
  const col = h => (T ? new T.Color(h) : { setHex() {} });

  let mode = (urlTod && (urlTod === 'cycle' || MODE_HOUR[urlTod] !== undefined)) ? urlTod : 'cycle';
  let hour = urlHour !== undefined && isFinite(+urlHour) ? ((+urlHour % 24) + 24) % 24
    : MODE_HOUR[mode] !== undefined ? MODE_HOUR[mode]
    : 7.4; // start in cool morning light so day -> dusk -> night is naturally experienced

  let lastWX = null;
  const TOD = {
    mode,
    hour,
    clockStr: '07:24',
    phase: 'DAWN',
    daylight: 0.6,
    twilight: 0.4,
    lampFactor: 0.4,
    hemiI: 0.72,
    sunI: 0.72,
    skyHex: 0xe8a888,
    gndHex: 0x3a384c,
    sunHex: 0xffb878,
    shaftHex: 0xffcf96,
    moteHex: 0xffe4aa,
    shaftC: col(0xffcf96),
    moteC: col(0xffe4aa),
    amb: [0.92, 0.78, 0.76],
    fogHex: 0x5a4c62,
    fogD: 0.0135,
    shadowRGB: [18, 24, 42],
    sunLocal: vec3().set(-0.35, 0.45, 0.82),
    shadowAng: 0.12,
    shadowLenMul: 1,
    sunY: 24,

    setMode(m) {
      if (urlTod) return;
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
    update(dt = 0, WX = null) {
      if (WX) lastWX = WX;
      if (mode === 'cycle' && dt > 0) {
        const slow = (hour >= 5 && hour < 8.5) || (hour >= 16.5 && hour < 20.5) ? 0.4 : 1; // dawn and dusk linger
        hour = (hour + dt * slow * (24 / CYCLE_SECONDS)) % 24;
      } else if (MODE_HOUR[mode] !== undefined) {
        hour = MODE_HOUR[mode];
      }
      const s = sampleDayNight(hour);
      TOD.hour = s.hour;
      const hh = Math.floor(s.hour), mm = Math.floor((s.hour - hh) * 60);
      TOD.clockStr = String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
      TOD.phase = s.phase;
      TOD.daylight = s.daylight;
      TOD.twilight = s.twilight;
      const rain = WX ? (WX.rain || 0) : 0;
      const cloud = WX ? (WX.cloud || 0) : 0;
      const black = WX ? (WX.black || 0) : 0;
      // Lamps turn off on bright clear days, warm up in dusk/dawn or heavy rain/black rain
      TOD.lampFactor = clamp01(Math.max(s.lampBase, rain * 0.55 + Math.max(0, cloud - 0.7) * 0.65, black * 0.9));
      TOD.hemiI = s.hemiI;
      TOD.sunI = s.sunI * (TOD.moody ? 0.88 : 1);
      TOD.skyHex = s.skyHex;
      TOD.gndHex = s.gndHex;
      TOD.sunHex = s.sunHex;
      TOD.shaftHex = s.shaftHex;
      TOD.moteHex = s.moteHex;
      TOD.shaftC.setHex(s.shaftHex);
      TOD.moteC.setHex(s.moteHex);
      TOD.amb = s.amb;
      TOD.fogHex = s.fogHex;
      TOD.fogD = s.fogD;
      TOD.shadowRGB = s.shadowRGB;
      TOD.sunLocal.set(s.sunLocal[0], s.sunLocal[1], s.sunLocal[2]);
      TOD.shadowAng = s.shadowAng;
      TOD.shadowLenMul = s.shadowLenMul;
      TOD.sunY = s.sunY;
      return TOD;
    },
    mapLook(mapId, WX = null) {
      const m = MAP_LOOK[mapId] || MAP_LOOK[0];
      const d = TOD.daylight, tw = TOD.twilight, wNight = clamp01(1 - d - tw * 0.55);
      const sum = Math.max(0.001, wNight + d + tw);
      const wn = wNight / sum, wd = d / sum, wt = tw / sum;
      const fogHex = mixHex(mixHex(m.nightFog, m.dayFog, clamp01(wd / Math.max(0.001, wn + wd))), m.twilFog, wt * 0.85);
      const fogD = lerp(m.nightFogD, m.dayFogD, clamp01(wd + wt * 0.45));
      const amb = [
        m.nightAmb[0] * wn + m.dayAmb[0] * wd + m.twilAmb[0] * wt,
        m.nightAmb[1] * wn + m.dayAmb[1] * wd + m.twilAmb[1] * wt,
        m.nightAmb[2] * wn + m.dayAmb[2] * wd + m.twilAmb[2] * wt,
      ];
      // Adjust weather fog target so overcast/rain in daylight stays overcast blue-grey rather than midnight black
      const nFogT = (WX && Array.isArray(WX.fogT)) ? WX.fogT : [0.094, 0.157, 0.212];
      const rain = WX ? (WX.rain || 0) : 0, black = WX ? (WX.black || 0) : 0;
      const dayFogT = [lerp(0.56, 0.34, rain), lerp(0.66, 0.42, rain), lerp(0.76, 0.52, rain)];
      const twilFogT = [lerp(0.42, 0.26, rain), lerp(0.30, 0.22, rain), lerp(0.36, 0.28, rain)];
      const fogT = [0, 1, 2].map(i => {
        const base = nFogT[i] * wn + dayFogT[i] * wd + twilFogT[i] * wt;
        return lerp(base, nFogT[i], black);
      });
      if (!TOD.moody) return { fogHex, fogD, amb, fogT };
      return { fogHex, fogD: fogD * 1.2, amb: [amb[0] * 0.86, amb[1] * 0.89, amb[2] * 0.95], fogT };
    },
  };
  TOD.update(0, null);
  return TOD;
}
