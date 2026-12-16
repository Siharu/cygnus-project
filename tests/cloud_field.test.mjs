import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CLOUD_PARAMS,
  CLOUD_FIELD_GLSL,
  cfHash,
  cfNoise,
  cfFbm,
  cloudProjectUV,
  cloudDensity,
  octavesForTier,
  createCloudField,
} from '../src/env/cloud_field.js';

// Compile the exported GLSL ES 1.00 string into executable JS with vec2/vec3 & float32 semantics
// so we verify the actual GLSL source text against the JS implementation (not a mock).
function compileCloudGlslToJs(glslSrc) {
  let code = glslSrc
    .replace(/\/\/[^\n]*/g, '')
    .replace(/\bvec3\s*\(/g, '__vec3(')
    .replace(/\bvec2\s*\(/g, '__vec2(')
    // Function signatures
    .replace(/\b(?:float|vec2|vec3)\s+(cf\w+)\s*\(([^)]*)\)\s*\{/g, (_, name, params) => {
      const cleanParams = params
        .split(',')
        .map(p => p.trim().split(/\s+/).pop())
        .filter(Boolean)
        .join(', ');
      return `function ${name}(${cleanParams}) {`;
    })
    // Local variable declarations: float/vec2/vec3/int
    .replace(/\b(?:float|vec2|vec3|int)\s+(\w+)\s*=/g, 'let $1 =')
    .replace(/\bfloat\s*\(/g, 'Number(')
    // Vector binary ops for our specific GLSL expressions
    .replace(/(\w+)\s*\+=\s*dot\(([^;]+)\);/g, '$1 = __addS($1, dot($2));')
    .replace(/__vec3\(([^;]+?)\)\s*\*\s*([\d.]+)/g, '__mulS(__vec3($1), $2)')
    .replace(/(\w+)\s*\+\s*__vec2\(([^)]+)\)/g, '__add2($1, __vec2($2))')
    .replace(/v\.xz\s*\*\s*\(([^)]+)\)/g, '__mulS(__vec2(v.x, v.z), ($1))')
    .replace(/uv\s*-\s*w\s*\*\s*drift/g, '__sub2(uv, __mulS(w, drift))')
    .replace(/windDir\s*\/\s*wLen/g, '__divS(windDir, wLen)')
    .replace(/fr\s*=\s*p\s*-\s*i/g, 'fr = __sub2(p, i)')
    .replace(/fr\s*=\s*fr\s*\*\s*fr\s*\*\s*\(3\.0\s*-\s*2\.0\s*\*\s*fr\)/g, 'fr = __smooth2(fr)');

  const runtime = `
    const f32 = Math.fround;
    const __vec2 = (x, y) => ({ x: f32(x), y: f32(y === undefined ? x : y) });
    const __vec3 = (x, y, z) => ({ x: f32(x), y: f32(y === undefined ? x : y), z: f32(z === undefined ? x : z) });
    const __add2 = (a, b) => __vec2(a.x + b.x, a.y + b.y);
    const __sub2 = (a, b) => __vec2(a.x - b.x, a.y - b.y);
    const __mulS = (a, s) => a.z !== undefined ? __vec3(a.x * s, a.y * s, a.z * s) : __vec2(a.x * s, a.y * s);
    const __divS = (a, s) => __vec2(a.x / s, a.y / s);
    const __addS = (a, s) => __vec3(a.x + s, a.y + s, a.z + s);
    const __smooth2 = a => __vec2(a.x * a.x * (3 - 2 * a.x), a.y * a.y * (3 - 2 * a.y));
    const fract = v => typeof v === 'number'
      ? f32(v - Math.floor(v))
      : v.z !== undefined
        ? __vec3(v.x - Math.floor(v.x), v.y - Math.floor(v.y), v.z - Math.floor(v.z))
        : __vec2(v.x - Math.floor(v.x), v.y - Math.floor(v.y));
    const floor = v => typeof v === 'number'
      ? Math.floor(v)
      : __vec2(Math.floor(v.x), Math.floor(v.y));
    const clamp = (x, lo, hi) => f32(x < lo ? lo : x > hi ? hi : x);
    const max = (a, b) => f32(Math.max(a, b));
    const sqrt = x => f32(Math.sqrt(x));
    const dot = (a, b) => f32(a.x * b.x + a.y * b.y + (a.z !== undefined ? a.z * b.z : 0));
    const length = a => f32(Math.hypot(a.x, a.y));
    const mix = (a, b, t) => f32(a + (b - a) * t);
    const smoothstep = (e0, e1, x) => {
      const t = clamp((x - e0) / (e1 - e0), 0, 1);
      return f32(t * t * (3 - 2 * t));
    };
    ${code}
    return { cfHash, cfNoise, cfFbm, cfProjectSkyUV, cfCloudDensity, __vec2, __vec3 };
  `;
  return new Function(runtime)();
}

test('cloud_field: determinism across repeated evaluations', () => {
  const pts = [
    [0, 0, 0, 0.5, 1, 0, 1, 3],
    [-4.3, 7.1, 12.5, 0.65, 0.6, -0.8, 1.8, 4],
    [13.8, -9.2, 42.0, 0.35, -0.3, 0.95, 0.7, 1],
  ];
  for (const args of pts) {
    const a = cloudDensity(...args);
    const b = cloudDensity(...args);
    assert.strictEqual(a, b, `non-deterministic for ${JSON.stringify(args)}`);
  }
});

test('cloud_field: output always finite and within [0, 1] across extreme inputs', () => {
  const coords = [-1e4, -50, -3.7, -0.01, 0, 0.01, 2.4, 50, 1e4];
  const covs = [-0.5, 0, 0.001, 0.06, 0.25, 0.5, 0.75, 1, 1.5];
  const winds = [[0, 0], [1, 0], [0, -1], [0.7, 0.7], [-3, 4]];
  const octs = [0, 1, 2, 3, 4, 8];

  for (const u of coords) {
    for (const cov of covs) {
      const v = -u * 0.37 + 1.1;
      for (const [dx, dz] of winds) {
        for (const oct of octs) {
          const d = cloudDensity(u, v, 17.3, cov, dx, dz, 1.5, oct);
          assert.ok(Number.isFinite(d), `non-finite density ${d}`);
          assert.ok(d >= 0 && d <= 1, `out of [0,1]: ${d}`);
        }
      }
    }
  }
});

test('cloud_field: coverage=0 is clear, coverage is monotonically non-decreasing, overcast is dense', () => {
  const grid = [];
  for (let ix = -5; ix <= 5; ix++) {
    for (let iz = -5; iz <= 5; iz++) {
      grid.push([ix * 0.63, iz * 0.63]);
    }
  }

  for (const [u, v] of grid) {
    assert.strictEqual(cloudDensity(u, v, 5.0, 0, 1, 0, 1, 3), 0);
    let prev = 0;
    for (let step = 1; step <= 10; step++) {
      const cov = step / 10;
      const d = cloudDensity(u, v, 5.0, cov, 0.8, 0.6, 1.2, 3);
      assert.ok(d >= prev - 1e-12, `not monotonic at (${u},${v}) cov=${cov}: ${d} < ${prev}`);
      prev = d;
    }
  }

  const meanAt = cov => grid.reduce((s, [u, v]) => s + cloudDensity(u, v, 3.0, cov, 1, 0, 1, 3), 0) / grid.length;
  const mClear = meanAt(0.0);
  const mPart = meanAt(0.5);
  const mOver = meanAt(1.0);
  assert.strictEqual(mClear, 0);
  assert.ok(mPart > 0.12 && mPart < 0.72, `expected partial cloud mean in (0.12, 0.72), got ${mPart}`);
  assert.ok(mOver > 0.65, `expected overcast mean > 0.65, got ${mOver}`);

  // At partial coverage (0.52), ensure both clear gaps and thick/medium pockets exist
  const samples = grid.map(([u, v]) => cloudDensity(u, v, 0.0, 0.52, 1, 0, 1, 3));
  assert.ok(samples.some(d => d < 0.05), 'expected clear sky gaps at partial coverage');
  assert.ok(samples.some(d => d > 0.55), 'expected medium/thick cloud cores at partial coverage');
});

test('cloud_field: wind advection moves cloud pattern along wind direction and speed=0 freezes time', () => {
  // speed=0 => time invariant
  for (let i = 0; i < 15; i++) {
    const u = i * 0.41 - 2.5;
    const v = i * -0.33 + 1.8;
    const a = cloudDensity(u, v, 0, 0.55, 0.8, 0.6, 0, 3);
    const b = cloudDensity(u, v, 120, 0.55, 0.8, 0.6, 0, 3);
    assert.strictEqual(a, b);
  }

  // With non-zero wind, shifting sample coords by wind*speed*dt*DRIFT_RATE tracks the cloud strongly
  const wx = 0.6, wz = 0.8, speed = 2.0, dt = 8.0;
  const shiftU = wx * speed * dt * CLOUD_PARAMS.DRIFT_RATE;
  const shiftV = wz * speed * dt * CLOUD_PARAMS.DRIFT_RATE;
  let errAdvected = 0;
  let errStatic = 0;
  let n = 0;
  for (let ix = -4; ix <= 4; ix++) {
    for (let iz = -4; iz <= 4; iz++) {
      const u = ix * 0.55, v = iz * 0.55;
      const d0 = cloudDensity(u, v, 0, 0.55, wx, wz, speed, 3);
      const dAdv = cloudDensity(u + shiftU, v + shiftV, dt, 0.55, wx, wz, speed, 3);
      const dStat = cloudDensity(u, v, dt, 0.55, wx, wz, speed, 3);
      errAdvected += Math.abs(d0 - dAdv);
      errStatic += Math.abs(d0 - dStat);
      n++;
    }
  }
  assert.ok(errAdvected / n < 0.08, `advected cloud drifted too much: mae=${errAdvected / n}`);
  assert.ok(errAdvected < errStatic * 0.5, `advected error (${errAdvected}) should be far below static error (${errStatic})`);
});

test('cloud_field: exported GLSL ES 1.00 and JS implementations agree numerically', () => {
  // Sanity checks for WebGL 1 (GLSL ES 1.00) compatibility
  assert.ok(CLOUD_FIELD_GLSL.includes('float cfCloudDensity('));
  assert.ok(CLOUD_FIELD_GLSL.includes('vec2 cfProjectSkyUV('));
  assert.ok(!/\bconst\s+\w+\s+\w+\s*\[/.test(CLOUD_FIELD_GLSL), 'no GLSL ES 3.0 const array syntax');
  assert.ok(!/\btexture\s*\(/.test(CLOUD_FIELD_GLSL), 'no WebGL 2 texture() calls');

  const glsl = compileCloudGlslToJs(CLOUD_FIELD_GLSL);

  // 1. cfHash & cfNoise agreement
  for (let i = -30; i <= 30; i += 3) {
    for (let j = -20; j <= 20; j += 5) {
      const x = i * 0.37, y = j * 0.53;
      assert.ok(Math.abs(cfHash(x, y) - glsl.cfHash(glsl.__vec2(x, y))) < 1e-4);
      assert.ok(Math.abs(cfNoise(x, y) - glsl.cfNoise(glsl.__vec2(x, y))) < 1e-4);
    }
  }

  // 2. cfFbm agreement across octaves 1..4
  for (const oct of [1, 2, 3, 4]) {
    for (let k = 0; k < 25; k++) {
      const x = (k - 12) * 0.47;
      const y = (k * 0.83 - 5.1);
      const jsVal = cfFbm(x, y, oct);
      const glVal = glsl.cfFbm(glsl.__vec2(x, y), oct);
      assert.ok(Math.abs(jsVal - glVal) < 2e-4, `cfFbm mismatch oct=${oct} (${x},${y}): js=${jsVal} glsl=${glVal}`);
    }
  }

  // 3. cfProjectSkyUV agreement
  const rays = [
    [0, 1, 0],
    [0.2, 0.25, 0.947],
    [-0.5, 0.1, 0.86],
    [0.707, 0.0, 0.707],
    [0.3, -0.05, 0.95],
  ];
  for (const [vx, vy, vz] of rays) {
    const [ju, jv] = cloudProjectUV(vx, vy, vz);
    const g = glsl.cfProjectSkyUV(glsl.__vec3(vx, vy, vz));
    assert.ok(Math.abs(ju - g.x) < 1e-4 && Math.abs(jv - g.y) < 1e-4, `projectUV mismatch for ${vx},${vy},${vz}`);
  }

  // 4. Full cfCloudDensity agreement across varied parameters
  let maxDiff = 0;
  for (let k = 0; k < 120; k++) {
    const u = ((k * 1.73) % 14) - 7;
    const v = ((k * 2.31) % 14) - 7;
    const t = (k % 15) * 4.5;
    const cov = (k % 11) / 10;
    const ang = k * 0.57;
    const wx = Math.cos(ang), wz = Math.sin(ang);
    const speed = 0.4 + (k % 5) * 0.6;
    const oct = 1 + (k % 4);
    const jsD = cloudDensity(u, v, t, cov, wx, wz, speed, oct);
    const glD = glsl.cfCloudDensity(glsl.__vec2(u, v), t, cov, glsl.__vec2(wx, wz), speed, oct);
    const diff = Math.abs(jsD - glD);
    if (diff > maxDiff) maxDiff = diff;
    assert.ok(diff < 5e-4, `cloudDensity mismatch k=${k}: js=${jsD} glsl=${glD} diff=${diff}`);
  }
  assert.ok(maxDiff < 5e-4);
});

test('cloud_field: createCloudField reads ENV-shaped state and quality tiers', () => {
  assert.strictEqual(octavesForTier(0), 1);
  assert.strictEqual(octavesForTier(1), 3);
  assert.strictEqual(octavesForTier(2), 4);

  const env = {
    cloud: { coverage: 0.6 },
    wind: { dirx: 0.6, dirz: -0.8, speed: 1.5 },
    quality: { tier: 2 },
  };
  const density = createCloudField(() => env);
  const a = density(1.2, -0.7, 10.0);
  const b = cloudDensity(1.2, -0.7, 10.0, 0.6, 0.6, -0.8, 1.5, 4);
  assert.strictEqual(a, b);

  env.cloud.coverage = 0.0;
  assert.strictEqual(density(1.2, -0.7, 10.0), 0);
});
