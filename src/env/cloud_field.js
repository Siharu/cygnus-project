// ===== A DIFFERENT SKY — SHARED CLOUD DENSITY FIELD (JS + GLSL) =====
// Single source of truth for spatial, wind-advected, domain-warped smeared clouds.
// Both the JS evaluator (for ENV.cloud.density, light shafts, lightning, tests) and the
// GLSL snippet (for sky_proto.html, sky shader, ground cloud shadows) are built from the
// exact same parameters and equations so CPU and GPU agree.
// Pure ES module, zero dependencies, WebGL 1 (GLSL ES 1.00) compatible.

// Shared tempo for the title's time-based drift and gameplay's integrated wind.
export const CLOUD_TEMPO = 0.18;

export const CLOUD_PARAMS = Object.freeze({
  DRIFT_RATE: 0.045 * CLOUD_TEMPO,
  SHEAR_RATIO: 0.22,
  STRETCH_ALONG: 0.58,
  STRETCH_ACROSS: 1.18,
  WARP_FREQ: 0.65,
  WARP_AMP_X: 1.65,
  WARP_AMP_Y: 1.15,
  VEIL_FREQ_X: 1.45,
  VEIL_FREQ_Y: 2.15,
  VEIL_WEIGHT: 0.38,
  COV_LO_BASE: 0.92,
  COV_LO_SLOPE: 1.14,
  COV_HI_BASE: 1.18,
  COV_HI_SLOPE: 0.56,
  COV_GATE: 0.06,
  SHELL_R: 12.0,
  SHELL_H: 1.0,
  SKY_UV_SCALE: 0.72,
  ROT_A: 1.62,
  ROT_B: 1.22,
  OCT_OFF_X: 13.7,
  OCT_OFF_Y: 7.9,
});

function clamp(x, lo, hi) {
  return x < lo ? lo : x > hi ? hi : x;
}

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

function cfMod289(x) {
  return x - 289.0 * Math.floor(x / 289.0);
}

function cfPerm(x) {
  return cfMod289((34.0 * x + 1.0) * x);
}

// Exact-in-float32 diagonal-free permutation hash (max intermediate < 2^22): zero trig, zero float32/64 wrap flips.
export function cfHash(px, py) {
  const ix = cfMod289(Math.floor(px) + 37.0);
  const iy = cfMod289(Math.floor(py) + 17.0);
  const a = cfPerm(cfMod289(cfPerm(ix) + iy));
  return cfPerm(cfMod289(a + cfPerm(cfMod289(iy * 3.0 + 11.0)) + ix * 7.0)) / 289.0;
}

export function cfNoise(px, py) {
  const ix = Math.floor(px);
  const iy = Math.floor(py);
  let fx = px - ix;
  let fy = py - iy;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  const a = cfHash(ix, iy);
  const b = cfHash(ix + 1, iy);
  const c = cfHash(ix, iy + 1);
  const d = cfHash(ix + 1, iy + 1);
  const ab = a + (b - a) * fx;
  const cd = c + (d - c) * fx;
  return ab + (cd - ab) * fy;
}

export function cfFbm(px, py, octaves = 3) {
  const oct = clamp(Math.floor(octaves), 1, 4);
  let x = px;
  let y = py;
  let amp = 0.5;
  let sum = 0;
  let norm = 0;
  for (let i = 0; i < 4; i++) {
    if (i >= oct) break;
    sum += amp * cfNoise(x, y);
    norm += amp;
    const nx = CLOUD_PARAMS.ROT_A * x + CLOUD_PARAMS.ROT_B * y + CLOUD_PARAMS.OCT_OFF_X;
    const ny = -CLOUD_PARAMS.ROT_B * x + CLOUD_PARAMS.ROT_A * y + CLOUD_PARAMS.OCT_OFF_Y;
    x = nx;
    y = ny;
    amp *= 0.5;
  }
  return sum / norm;
}

// Project a unit sky direction (vx, vy, vz) onto the curved atmospheric cloud shell -> [u, v].
export function cloudProjectUV(vx, vy, vz, out = null) {
  const y = Math.max(vy, 0.0);
  const R = CLOUD_PARAMS.SHELL_R;
  const H = CLOUD_PARAMS.SHELL_H;
  const s = Math.sqrt(R * R * y * y + 2.0 * R * H + H * H) - R * y;
  const k = s * CLOUD_PARAMS.SKY_UV_SCALE;
  const u = vx * k;
  const v = vz * k;
  if (out) {
    out[0] = u;
    out[1] = v;
    return out;
  }
  return [u, v];
}

// Map quality tier (0, 1, 2) to fbm octave count (1, 3, 4).
export function octavesForTier(tier = 1) {
  if (tier <= 0) return 1;
  if (tier >= 2) return 4;
  return 3;
}

/**
 * Pure deterministic cloud density evaluator in [0, 1].
 * @param {number} u         Cloud-plane U coordinate
 * @param {number} v         Cloud-plane V coordinate
 * @param {number} t         Elapsed time (seconds)
 * @param {number} coverage  Cloud coverage 0..1 (0 = clear, 1 = full overcast deck)
 * @param {number} dirx      Wind direction X (normalized internally; falls back to 1,0)
 * @param {number} dirz      Wind direction Z
 * @param {number} speed     Wind speed scalar (default 1.0)
 * @param {number} octaves   Octave count 1..4 (tier 0 -> 1, tier 1 -> 3, tier 2 -> 4)
 * @returns {number} Density in [0, 1]
 */
export function cloudDensity(
  u,
  v,
  t = 0,
  coverage = 0.5,
  dirx = 1,
  dirz = 0,
  speed = 1,
  octaves = 3
) {
  const c = clamp(coverage, 0, 1);
  if (c <= 0) return 0;

  const wLen = Math.hypot(dirx, dirz);
  const wx = wLen > 1e-5 ? dirx / wLen : 1;
  const wz = wLen > 1e-5 ? dirz / wLen : 0;

  const drift = speed * t * CLOUD_PARAMS.DRIFT_RATE;
  const px = u - wx * drift;
  const pz = v - wz * drift;

  // Align into wind frame so clouds stretch & smear along wind direction.
  const along = px * wx + pz * wz;
  const across = -px * wz + pz * wx;
  const sx = along * CLOUD_PARAMS.STRETCH_ALONG;
  const sy = across * CLOUD_PARAMS.STRETCH_ACROSS;

  const oct = clamp(Math.floor(octaves), 1, 4);
  const wOct = oct > 1 ? 2 : 1;
  const shear = drift * CLOUD_PARAMS.SHEAR_RATIO * CLOUD_PARAMS.STRETCH_ALONG;

  // Domain-warped gassy smear (two orthogonal fbm warps sheared slowly along wind).
  const qx = cfFbm(sx * CLOUD_PARAMS.WARP_FREQ + shear + 1.3, sy * CLOUD_PARAMS.WARP_FREQ + 2.7, wOct);
  const qy = cfFbm(sx * CLOUD_PARAMS.WARP_FREQ + shear + 6.5, sy * CLOUD_PARAMS.WARP_FREQ + 4.1, wOct);

  const wx0 = sx + (qx - 0.5) * CLOUD_PARAMS.WARP_AMP_X;
  const wy0 = sy + (qy - 0.5) * CLOUD_PARAMS.WARP_AMP_Y;

  const base = cfFbm(wx0, wy0, oct);
  const veilOct = oct > 1 ? oct - 1 : 1;
  const veil = cfFbm(
    wx0 * CLOUD_PARAMS.VEIL_FREQ_X + (qy - 0.5) * 0.9 + 11.4,
    wy0 * CLOUD_PARAMS.VEIL_FREQ_Y + (qx - 0.5) * 0.65 + 7.2,
    veilOct
  );

  const raw = base * (1.0 - CLOUD_PARAMS.VEIL_WEIGHT) + veil * CLOUD_PARAMS.VEIL_WEIGHT;

  const lo = CLOUD_PARAMS.COV_LO_BASE - c * CLOUD_PARAMS.COV_LO_SLOPE;
  const hi = CLOUD_PARAMS.COV_HI_BASE - c * CLOUD_PARAMS.COV_HI_SLOPE;
  const td = clamp((raw - lo) / (hi - lo), 0, 1);
  const dens = td * td * (3.0 - 2.0 * td) * smoothstep(0.0, CLOUD_PARAMS.COV_GATE, c);
  return clamp(dens, 0, 1);
}

/**
 * Create an ENV.cloud.density(u, v, t) function bound to a live ENV-like object or state provider.
 * Matches ATMOSPHERE_PLAN.md section 3.1: ENV.cloud.density(u, v, t).
 */
export function createCloudField(getState = null) {
  const read = typeof getState === 'function' ? getState : () => getState || {};
  return function density(u, v, t = 0) {
    const st = read() || {};
    const cov = st.coverage !== undefined ? st.coverage : (st.cloud && st.cloud.coverage !== undefined ? st.cloud.coverage : 0.5);
    const dirx = st.dirx !== undefined ? st.dirx : (st.wind && st.wind.dirx !== undefined ? st.wind.dirx : 1);
    const dirz = st.dirz !== undefined ? st.dirz : (st.wind && st.wind.dirz !== undefined ? st.wind.dirz : 0);
    const speed = st.speed !== undefined ? st.speed : (st.wind && st.wind.speed !== undefined ? st.wind.speed : 1);
    const octaves = st.octaves !== undefined ? st.octaves : octavesForTier(st.tier !== undefined ? st.tier : (st.quality ? st.quality.tier : 1));
    return cloudDensity(u, v, t, cov, dirx, dirz, speed, octaves);
  };
}

// Helper to format JS float constants safely as GLSL float literals (always contains a decimal point).
function f(n) {
  const s = String(n);
  return s.includes('.') ? s : s + '.0';
}

// GLSL ES 1.00 implementation generated from CLOUD_PARAMS so JS and GLSL cannot drift.
export const CLOUD_FIELD_GLSL = `
// ---- Shared Cloud Density Field (from src/env/cloud_field.js) ----
float cfMod289(float x) {
  return x - 289.0 * floor(x / 289.0);
}

float cfPerm(float x) {
  return cfMod289((34.0 * x + 1.0) * x);
}

float cfHash(vec2 p) {
  float ix = cfMod289(floor(p.x) + 37.0);
  float iy = cfMod289(floor(p.y) + 17.0);
  float a = cfPerm(cfMod289(cfPerm(ix) + iy));
  return cfPerm(cfMod289(a + cfPerm(cfMod289(iy * 3.0 + 11.0)) + ix * 7.0)) / 289.0;
}

float cfNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 fr = p - i;
  fr = fr * fr * (3.0 - 2.0 * fr);
  float a = cfHash(i);
  float b = cfHash(i + vec2(1.0, 0.0));
  float c = cfHash(i + vec2(0.0, 1.0));
  float d = cfHash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, fr.x), mix(c, d, fr.x), fr.y);
}

float cfFbm(vec2 p, float octaves) {
  float oct = clamp(floor(octaves), 1.0, 4.0);
  float amp = 0.5;
  float sum = 0.0;
  float norm = 0.0;
  for (int i = 0; i < 4; i++) {
    if (float(i) >= oct) break;
    sum += amp * cfNoise(p);
    norm += amp;
    p = vec2(${f(CLOUD_PARAMS.ROT_A)} * p.x + ${f(CLOUD_PARAMS.ROT_B)} * p.y + ${f(CLOUD_PARAMS.OCT_OFF_X)}, -${f(CLOUD_PARAMS.ROT_B)} * p.x + ${f(CLOUD_PARAMS.ROT_A)} * p.y + ${f(CLOUD_PARAMS.OCT_OFF_Y)});
    amp *= 0.5;
  }
  return sum / norm;
}

vec2 cfProjectSkyUV(vec3 v) {
  float y = max(v.y, 0.0);
  float R = ${f(CLOUD_PARAMS.SHELL_R)};
  float H = ${f(CLOUD_PARAMS.SHELL_H)};
  float s = sqrt(R * R * y * y + 2.0 * R * H + H * H) - R * y;
  return v.xz * (s * ${f(CLOUD_PARAMS.SKY_UV_SCALE)});
}

float cfCloudDensity(vec2 uv, float t, float coverage, vec2 windDir, float windSpeed, float octaves) {
  float c = clamp(coverage, 0.0, 1.0);
  if (c <= 0.0) return 0.0;

  float wLen = length(windDir);
  vec2 w = wLen > 0.00001 ? windDir / wLen : vec2(1.0, 0.0);

  float drift = windSpeed * t * ${f(CLOUD_PARAMS.DRIFT_RATE)};
  vec2 p = uv - w * drift;

  float along = p.x * w.x + p.y * w.y;
  float across = -p.x * w.y + p.y * w.x;
  vec2 s = vec2(along * ${f(CLOUD_PARAMS.STRETCH_ALONG)}, across * ${f(CLOUD_PARAMS.STRETCH_ACROSS)});

  float oct = clamp(floor(octaves), 1.0, 4.0);
  float wOct = oct > 1.0 ? 2.0 : 1.0;
  float shear = drift * ${f(CLOUD_PARAMS.SHEAR_RATIO)} * ${f(CLOUD_PARAMS.STRETCH_ALONG)};

  float qx = cfFbm(vec2(s.x * ${f(CLOUD_PARAMS.WARP_FREQ)} + shear + 1.3, s.y * ${f(CLOUD_PARAMS.WARP_FREQ)} + 2.7), wOct);
  float qy = cfFbm(vec2(s.x * ${f(CLOUD_PARAMS.WARP_FREQ)} + shear + 6.5, s.y * ${f(CLOUD_PARAMS.WARP_FREQ)} + 4.1), wOct);

  vec2 w0 = vec2(s.x + (qx - 0.5) * ${f(CLOUD_PARAMS.WARP_AMP_X)}, s.y + (qy - 0.5) * ${f(CLOUD_PARAMS.WARP_AMP_Y)});

  float base = cfFbm(w0, oct);
  float veilOct = oct > 1.0 ? oct - 1.0 : 1.0;
  float veil = cfFbm(vec2(w0.x * ${f(CLOUD_PARAMS.VEIL_FREQ_X)} + (qy - 0.5) * 0.9 + 11.4, w0.y * ${f(CLOUD_PARAMS.VEIL_FREQ_Y)} + (qx - 0.5) * 0.65 + 7.2), veilOct);

  float raw = base * ${f(1.0 - CLOUD_PARAMS.VEIL_WEIGHT)} + veil * ${f(CLOUD_PARAMS.VEIL_WEIGHT)};

  float lo = ${f(CLOUD_PARAMS.COV_LO_BASE)} - c * ${f(CLOUD_PARAMS.COV_LO_SLOPE)};
  float hi = ${f(CLOUD_PARAMS.COV_HI_BASE)} - c * ${f(CLOUD_PARAMS.COV_HI_SLOPE)};
  float td = clamp((raw - lo) / (hi - lo), 0.0, 1.0);
  float dens = td * td * (3.0 - 2.0 * td) * smoothstep(0.0, ${f(CLOUD_PARAMS.COV_GATE)}, c);
  return clamp(dens, 0.0, 1.0);
}
`;
