// ===== CHART ENVIRONMENT ADAPTER & 16-DAY MOON PHASE HELPERS =====
// Reads ENV (contract in ATMOSPHERE_PLAN.md 3.1) when available, falling back cleanly
// to the live TOD (day_night.js) and WX (weather.js) objects until foundation lands.
// Pure ES module (no DOM required except optional HTML string helpers; unit-tested in Node).

export const CHART_MOON_CYCLE_DAYS = 16;

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;
const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

function hexToRgb(hex, fallback = [220, 220, 220]) {
  if (Array.isArray(hex) && hex.length >= 3) {
    const scale = hex[0] <= 1 && hex[1] <= 1 && hex[2] <= 1 ? 255 : 1;
    return [Math.round(hex[0] * scale), Math.round(hex[1] * scale), Math.round(hex[2] * scale)];
  }
  if (hex && typeof hex === 'object' && 'r' in hex) {
    const scale = hex.r <= 1 && hex.g <= 1 && hex.b <= 1 ? 255 : 1;
    return [Math.round(hex.r * scale), Math.round(hex.g * scale), Math.round(hex.b * scale)];
  }
  if (typeof hex === 'number' && Number.isFinite(hex)) {
    return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
  }
  return fallback;
}

function vec3Arr(v, fallback) {
  if (!v) return fallback;
  if (Array.isArray(v) && v.length >= 3) return [num(v[0], fallback[0]), num(v[1], fallback[1]), num(v[2], fallback[2])];
  if (typeof v === 'object' && 'x' in v) return [num(v.x, fallback[0]), num(v.y, fallback[1]), num(v.z, fallback[2])];
  return fallback;
}

function normalize3(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

// Convert world (x, y, z) light direction to north-up chart axes:
// field compass north is world (.866, -.5), so east = x*.866 + z*.5, south = -(x*.5 - z*.866).
export function worldDirToChartDir(dir) {
  const [x, y, z] = dir;
  const e = x * 0.8660254 + z * 0.5;
  const n = x * 0.5 - z * 0.8660254;
  return normalize3([e, -n, Math.max(0.14, y)]);
}

// ---------- 16-day Moon Phase helpers ----------
export function moonPhaseInfo(phase, cycleDays = CHART_MOON_CYCLE_DAYS) {
  const p = (((num(phase, 0.44)) % 1) + 1) % 1;
  const cyc = Math.max(1, num(cycleDays, CHART_MOON_CYCLE_DAYS));
  const illum = 0.5 * (1 - Math.cos(p * Math.PI * 2));
  let name;
  if (p < 0.0625 || p >= 0.9375) name = 'New moon';
  else if (p < 0.1875) name = 'Waxing crescent';
  else if (p < 0.3125) name = 'First quarter';
  else if (p < 0.4375) name = 'Waxing gibbous';
  else if (p < 0.5625) name = 'Full moon';
  else if (p < 0.6875) name = 'Waning gibbous';
  else if (p < 0.8125) name = 'Last quarter';
  else name = 'Waning crescent';

  const deltaToFull = (0.5 - p + 1) % 1;
  const distToFullDays = Math.min(deltaToFull, 1 - deltaToFull) * cyc;
  const isFullNow = distToFullDays < 0.5;
  const daysToFull = isFullNow ? 0 : deltaToFull * cyc;
  const roundedDays = isFullNow ? 0 : Math.max(1, Math.round(daysToFull));

  const shortNextFull = isFullNow
    ? 'Full moon'
    : `Next full: ${roundedDays}d`;
  const logbookText = isFullNow
    ? `Full moon · Next full moon in ${Math.round(cyc)} days`
    : `${name} · Next full moon in ${roundedDays} ${roundedDays === 1 ? 'day' : 'days'}`;

  return {
    phase: p,
    illum,
    pct: Math.round(illum * 100),
    name,
    cycleDays: cyc,
    isFullNow,
    daysToFull,
    roundedDays,
    shortNextFull,
    logbookText,
  };
}

// Exact geometric phase SVG (0 = new, 0.25 = first quarter right-lit, 0.5 = full, 0.75 = last quarter left-lit)
export function moonPhaseSvg(phase, opts = {}) {
  const p = (((num(phase, 0.44)) % 1) + 1) % 1;
  const size = num(opts.size, 15);
  const lit = opts.lit || '#e9dfc2';
  const dark = opts.dark || '#121a28';
  const rim = opts.rim || '#9ab4d8';
  const cls = opts.cls ? ` class="${opts.cls}"` : '';
  const style = opts.style ? ` style="${opts.style}"` : '';
  const cx = 9, cy = 9, R = 6.5;

  let litShape = '';
  if (Math.abs(p - 0.5) < 0.015) {
    litShape = `<circle cx="${cx}" cy="${cy}" r="${R}" fill="${lit}"/>`;
  } else if (p >= 0.015 && p <= 0.985) {
    const rx = +(Math.abs(Math.cos(p * Math.PI * 2)) * R).toFixed(2);
    const waxing = p < 0.5;
    const sweep1 = waxing ? 1 : 0;
    const sweep2 = waxing ? (p < 0.25 ? 0 : 1) : (p < 0.75 ? 0 : 1);
    const y0 = (cy - R).toFixed(2), y1 = (cy + R).toFixed(2);
    litShape = `<path d="M${cx} ${y0}A${R} ${R} 0 0 ${sweep1} ${cx} ${y1}A${rx} ${R} 0 0 ${sweep2} ${cx} ${y0}Z" fill="${lit}"/>`;
  }

  return `<svg${cls}${style} viewBox="0 0 18 18" width="${size}" height="${size}" aria-hidden="true">` +
    `<circle cx="${cx}" cy="${cy}" r="${R}" fill="${dark}"/>` +
    litShape +
    `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${rim}" stroke-width="1.15" opacity="0.88"/>` +
    `</svg>`;
}

// Small HUD moon-phase icon placed beside the clock in #wx (one-line hook in main.js)
export function moonHudIcon(env = null, tod = null) {
  const e = env || (typeof globalThis !== 'undefined' ? globalThis.__ENV : null);
  const phase = e?.moon?.phase ?? tod?.moonPhase ?? 0.44;
  const cycleDays = e?.moon?.cycleDays ?? CHART_MOON_CYCLE_DAYS;
  const info = moonPhaseInfo(phase, cycleDays);
  return `<span class="hud-moon" title="${info.logbookText}" style="display:inline-flex;align-items:center;pointer-events:none;vertical-align:-2px;margin:0 2px 0 1px">` +
    moonPhaseSvg(phase, {
      size: 14,
      lit: '#ece1c4',
      dark: '#0e1522',
      rim: '#9ab4d8',
      cls: 'moon-ico',
      style: 'width:14px;height:14px;flex:none;pointer-events:none',
    }) +
    `</span>`;
}

// Logbook moon-phase line ("next full moon") shown inside the Field Log header
export function moonLogbookLine(env = null, tod = null) {
  const e = env || (typeof globalThis !== 'undefined' ? globalThis.__ENV : null);
  const phase = e?.moon?.phase ?? tod?.moonPhase ?? 0.44;
  const cycleDays = e?.moon?.cycleDays ?? CHART_MOON_CYCLE_DAYS;
  const info = moonPhaseInfo(phase, cycleDays);
  const svg = moonPhaseSvg(phase, {
    size: 13,
    lit: '#3a241a',
    dark: '#d8c499',
    rim: '#583e30',
    cls: 'moon-log-ico',
    style: 'width:13px;height:13px;flex:none;vertical-align:-2px',
  });
  return `<small class="pgs pgs-moon" aria-label="Lunar phase">${svg}<span>${info.logbookText}</span></small>`;
}

// Deterministic fallback cloud density when ENV.cloud.density is not yet provided by Agent 1
function h2(x, y) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function vn(x, y, per) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const w = per ? (a => ((a % per) + per) % per) : (a => a);
  const a = h2(w(xi), w(yi)), b = h2(w(xi + 1), w(yi));
  const c = h2(w(xi), w(yi + 1)), d = h2(w(xi + 1), w(yi + 1));
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function fallbackCloudDensity(u, v, t = 0, coverage = 0.4, octaves = 3) {
  const tu = u + t * 0.015, tv = v + t * 0.006;
  let n = vn(tu, tv, 8) * 0.58;
  if (octaves >= 2) n += vn(tu * 2 + 3.1, tv * 2 + 5.7, 16) * 0.28;
  if (octaves >= 3) n += vn(tu * 4 + 9.3, tv * 4 + 1.9, 32) * 0.14;
  const thresh = lerp(0.72, 0.22, clamp01(coverage));
  return clamp01((n - thresh) / Math.max(0.18, 0.92 - thresh));
}

// ---------- Main ENV adapter for the chart ----------
export function readChartEnv({ env = null, tod = null, wx = null, settings = null, qualityOverride = null } = {}) {
  const E = env || (typeof globalThis !== 'undefined' ? globalThis.__ENV : null);
  const T = tod || {};
  const W = wx || {};
  const S = settings || {};

  // Time
  const hour = num(E?.time?.hour, num(T.hour, 12));
  const day = num(E?.time?.day, num(T.day, 0));
  const hh = Math.floor(((hour % 24) + 24) % 24);
  const mm = Math.floor((((hour % 24) + 24) % 24 - hh) * 60);
  const clockStr = T.clockStr || `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  const phaseName = E?.time?.phaseName || T.phase || (hour >= 7 && hour < 17 ? 'DAY' : (hour >= 5 && hour < 7) ? 'DAWN' : (hour >= 17 && hour < 20) ? 'DUSK' : 'NIGHT');

  // Sun & Moon
  const sunDir = normalize3(vec3Arr(E?.sun?.dir || T.sunDir, [0.45, 0.55, 0.7]));
  const sunElev = num(E?.sun?.elev, sunDir[1]);
  const sunUp = E?.sun?.up !== undefined ? !!E.sun.up : sunElev > -0.02;
  const sunColor = hexToRgb(E?.sun?.color ?? T.sunHex, [250, 240, 220]);
  const sunIntensity = clamp01(num(E?.sun?.intensity, num(T.sunI, sunUp ? 0.85 : 0)));

  const moonDir = normalize3(vec3Arr(E?.moon?.dir || T.moonDir, [-0.25, 0.22, 0.94]));
  const moonPhase = (((num(E?.moon?.phase, num(T.moonPhase, 0.44))) % 1) + 1) % 1;
  const moonCycleDays = num(E?.moon?.cycleDays, CHART_MOON_CYCLE_DAYS);
  const moonInfo = moonPhaseInfo(moonPhase, moonCycleDays);
  const moonIllum = clamp01(num(E?.moon?.illum, num(T.moonIllum, moonInfo.illum)));
  const moonUp = E?.moon?.up !== undefined ? !!E.moon.up : moonDir[1] > -0.02;
  const moonColor = hexToRgb(E?.moon?.color, [134, 166, 208]);
  const moonIntensity = clamp01(num(E?.moon?.intensity, num(T.moonBounce, moonUp ? moonIllum * 0.7 : 0.15)));

  // Key light (single source: sun by day, moon by night)
  const keyBody = (E?.key?.body === 'sun' || E?.key?.body === 'moon')
    ? E.key.body
    : (T.activeBody === 'moon' || (!sunUp && phaseName === 'NIGHT') ? 'moon' : 'sun');
  const keyDir = normalize3(vec3Arr(E?.key?.dir || T.lightDir, keyBody === 'sun' ? sunDir : moonDir));
  const keyColor = hexToRgb(E?.key?.color, keyBody === 'sun' ? sunColor : moonColor);
  const keyIntensity = clamp01(num(E?.key?.intensity, keyBody === 'sun' ? sunIntensity : lerp(0.24, 0.82, moonIllum)));
  const keyShadowStrength = clamp01(num(E?.key?.shadowStrength, num(T.shadowStrength, keyBody === 'sun' ? 0.8 : 0.45 * moonIllum)));
  const chartDir = worldDirToChartDir(keyDir);

  // Weather & Wind
  const wxName = E?.wx?.name || W.name || 'clear';
  const wxLabel = W.label || String(wxName).toUpperCase();
  const rain = clamp01(num(E?.wx?.rain, num(W.rain, 0)));
  const wet = clamp01(num(E?.wx?.wet, num(W.wet, 0)));
  const fog = clamp01(num(E?.wx?.fog, num(W.fogW, 0)));
  const mist = clamp01(num(E?.wx?.mist, Math.max(0, (num(W.mist, 1) - 1) * 0.9)));
  const storm = clamp01(num(E?.wx?.storm, wxName === 'storm' ? 1 : rain > 0.7 ? (rain - 0.5) * 1.4 : 0));
  const flash = clamp01(num(E?.wx?.flash, num(W.flash, 0)));
  const lightning = clamp01(num(E?.wx?.lightning, storm > 0.4 ? storm : flash));
  const black = clamp01(num(W.black, wxName === 'black' ? 1 : 0));

  const windDirx = num(E?.wind?.dirx, num(W.wdx, 0.82));
  const windDirz = num(E?.wind?.dirz, num(W.wdz, 0.57));
  const windSpeed = Math.max(0, num(E?.wind?.speed, num(W.windNow, num(W.wind, 1))));
  const windGust = clamp01(num(E?.wind?.gust, Math.max(0, (windSpeed - 1.4) / 2.2)));

  // Cloud field
  const cloudCoverage = clamp01(num(E?.cloud?.coverage, num(W.cloud, 0.15)));
  const cloudSpeed = Math.max(0.1, num(E?.cloud?.speed, 0.4 + windSpeed * 0.35));
  const cloudDirx = num(E?.cloud?.dirx, windDirx);
  const cloudDirz = num(E?.cloud?.dirz, windDirz);
  const cloudDensityFn = typeof E?.cloud?.density === 'function' ? E.cloud.density : null;

  // Quality tier: 0 = drops bloom & grain, 1 = default, 2 = full
  let qualityTier;
  if (qualityOverride !== null && qualityOverride !== undefined && Number.isFinite(+qualityOverride)) {
    qualityTier = clamp(Math.round(+qualityOverride), 0, 2);
  } else if (E?.quality && Number.isFinite(E.quality.tier)) {
    qualityTier = clamp(Math.round(E.quality.tier), 0, 2);
  } else if (S.calm || (Number.isFinite(S.qWeather) && S.qWeather <= 0.3)) {
    qualityTier = 0;
  } else if (Number.isFinite(S.gfx) && S.gfx >= 2) {
    qualityTier = 2;
  } else {
    qualityTier = 1;
  }

  // Atmosphere weights (continuous across 24h)
  const daylight = clamp01(num(T.daylight, sunElev > 0.25 ? 1 : sunElev < -0.04 ? 0 : (sunElev + 0.04) / 0.29));
  const twilight = clamp01(num(T.twilight, (phaseName === 'DAWN' || phaseName === 'DUSK') ? 0.85 : 0));
  const night = clamp01(num(T.nightWeight, 1 - Math.min(1, daylight + twilight * 0.65)));
  const isMorning = hour < 12.5;
  const dawn = isMorning ? twilight : 0;
  const dusk = isMorning ? 0 : twilight;
  const lampGlow = clamp01(num(T.lampFactor, Math.max(night, twilight * 0.65, rain * 0.5, storm * 0.75, black * 0.9)));

  // Cartographic grade parameters (day warm paper/ink, dusk amber, night cold blue)
  const wxDim = clamp01(rain * 0.42 + storm * 0.22 + cloudCoverage * 0.16 + black * 0.45);
  const moonNightLift = lerp(0.0, 0.22, moonIllum * (moonUp ? 1 : 0.3));

  // Grade wash RGB + alpha + composite styling
  const dayPaper = [238, 224, 192];
  const duskAmber = isMorning ? [232, 166, 118] : [234, 134, 62];
  const nightBlue = [
    Math.round(lerp(18, 38, moonIllum)),
    Math.round(lerp(34, 62, moonIllum)),
    Math.round(lerp(66, 108, moonIllum)),
  ];

  // Vignette & grain scale with light (lighter in warm day, deeper & grainier at cold night)
  const vignetteAlpha = clamp(
    lerp(0.76 - moonNightLift * 0.55, 0.26, daylight) + dusk * 0.10 + storm * 0.12 - flash * 0.25,
    0.16,
    0.88,
  );
  const grainAlpha = qualityTier === 0
    ? 0
    : clamp(lerp(0.085, 0.042, daylight) + twilight * 0.015 + storm * 0.018, 0.03, 0.11);
  const enableBloom = qualityTier > 0;
  const enableGrain = qualityTier > 0;

  return {
    time: { hour, day, phaseName, clockStr },
    sun: { dir: sunDir, up: sunUp, elev: sunElev, color: sunColor, intensity: sunIntensity },
    moon: { dir: moonDir, up: moonUp, phase: moonPhase, illum: moonIllum, color: moonColor, intensity: moonIntensity, cycleDays: moonCycleDays, info: moonInfo },
    key: { dir: keyDir, chartDir, body: keyBody, color: keyColor, intensity: keyIntensity, shadowStrength: keyShadowStrength },
    cloud: { coverage: cloudCoverage, speed: cloudSpeed, dirx: cloudDirx, dirz: cloudDirz, densityFn: cloudDensityFn },
    wx: { name: wxName, label: wxLabel, rain, wet, fog, mist, storm, lightning, flash, black },
    wind: { dirx: windDirx, dirz: windDirz, speed: windSpeed, gust: windGust },
    quality: { tier: qualityTier, enableBloom, enableGrain, cloudLayers: qualityTier === 0 ? 1 : 2 },
    weights: { daylight, twilight, dawn, dusk, night, lampGlow, wxDim },
    grade: { dayPaper, duskAmber, nightBlue, vignetteAlpha, grainAlpha },
  };
}
