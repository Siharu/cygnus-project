// Headless environment consistency checker (ATMOSPHERE_PLAN.md §3.3).
// Runs hours [6, 12, 18, 21, 0, 3] x weathers [clear, cloudy, overcast, mist, drizzle, rain, storm, black] for one map
// or all registered maps, prints sun/moon/key/shadow directions, and fails on disagreement.
//
//   node tools/env_check.mjs          # checks all registered maps
//   node tools/env_check.mjs 3        # checks map 3 only
//   node tools/env_check.mjs 0 --url http://127.0.0.1:3000/
//
// Wrap in `flock /tmp/chromium.lock` on shared VMs.

import { MAP_ENV } from '../src/env/maps_env.js';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const posArgs = [];
for (let i = 0; i < args.length; i++) {
  if (args[i].startsWith('--')) { i++; continue; }
  posArgs.push(args[i]);
}

const ALL_MAPS = Object.values(MAP_ENV).map(map => map.id);
const MAPS = posArgs.length ? posArgs.map(Number).filter(n => ALL_MAPS.includes(n)) : ALL_MAPS;
if (!MAPS.length) {
  console.error('Usage: node tools/env_check.mjs [mapId ...] [--url URL]');
  process.exit(2);
}

const HOURS = [6, 12, 18, 21, 0, 3];
const WEATHERS = ['clear', 'cloudy', 'overcast', 'mist', 'drizzle', 'rain', 'storm', 'black'];

async function loadPlaywright() {
  try { return await import('playwright'); } catch {}
  try {
    const g = createRequire(import.meta.url)('child_process').execSync('npm root -g').toString().trim();
    return await import(path.join(g, 'playwright', 'index.mjs'));
  } catch {}
  console.error('Playwright not found. Install it with: npm i -g playwright && npx playwright install chromium');
  process.exit(2);
}

const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav',
};

function serve() {
  return new Promise(res => {
    const srv = http.createServer((req, rsp) => {
      let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (p.endsWith('/')) p += 'index.html';
      const f = path.join(ROOT, p);
      if (!f.startsWith(ROOT)) { rsp.writeHead(403); return rsp.end(); }
      fs.readFile(f, (e, buf) => {
        if (e) { rsp.writeHead(404); return rsp.end('not found'); }
        rsp.writeHead(200, { 'content-type': TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream' });
        rsp.end(buf);
      });
    });
    srv.listen(0, '127.0.0.1', () => res(srv));
  });
}

const { chromium } = await loadPlaywright();
const srv = opt('--url') ? null : await serve();
const URL0 = opt('--url') || `http://127.0.0.1:${srv.address().port}/`;

const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 240, height: 135 } });

const pageErrors = [];
page.on('pageerror', e => pageErrors.push(e.message));

page.on('console', message => {
  if (message.type() === 'error' && /WebGL|shader|GL_INVALID/i.test(message.text())) pageErrors.push(message.text());
});

await page.goto(URL0, { waitUntil: 'load' });
await page.waitForFunction(() => window.__W && window.__W.G, null, { timeout: 120000 });
await page.evaluate(() => { window.__W.G.story.S.settings.dev = true; window.__W.start(); });
await page.waitForTimeout(1000);
for (let i = 0; i < 6; i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(120); }

const failures = [];
let totalChecks = 0;

for (const mapId of MAPS) {
  await page.evaluate(async m => { await window.__W.travel(m); }, mapId);
  await page.waitForFunction(m => window.__W.MAP == m, mapId, { timeout: 120000 });
  await page.waitForTimeout(200);

  console.log(`\n=== MAP ${mapId} ===`);
  console.log('hour  wx      body  sunDir                 moonDir                keyDir                 shDeg  errDeg  ok');

  const rows = await page.evaluate(async ({ hours, weathers, mapId }) => {
    const { ENV } = await import('/src/env/env.js');
    const { MAP_ENV } = await import('/src/env/maps_env.js');
    const { rotateDomeDir } = await import('/src/station/day_night.js');

    const { createSkyUniforms, syncSkyUniforms } = await import('/src/station/city_sea.js');
    const { cloudDensity, octavesForTier } = await import('/src/env/cloud_field.js');
    const { computeKeyLightState, outdoorDarkness } = await import('/src/env/light.js');
    const sky = createSkyUniforms(window.THREE);
    const W = window.__W;
    const mEnv = MAP_ENV[mapId];
    const yaw = mEnv.skyYaw;
    const deg = rad => (rad * 180) / Math.PI;
    const angDiff = (a, b) => {
      let d = (a - b) % (Math.PI * 2);
      if (d > Math.PI) d -= Math.PI * 2;
      if (d < -Math.PI) d += Math.PI * 2;
      return Math.abs(d);
    };

    const out = [];
    for (const h of hours) {
      for (const w of weathers) {
        W.TOD.setHour(h);
        // set() alone relabels a multi-second blend. Snap the physical fields too.
        if (!W.WX.load({name: w, timer: 300})) throw Error('Cannot load weather ' + w);
        W.WX.set(w, true);
        // Wait for one full animation frame so main.js anim() runs WX.update, TOD.update, updateEnv
        await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));

        const expSun = rotateDomeDir(W.TOD.sunDir, yaw);
        const expMoon = rotateDomeDir(W.TOD.moonDir, yaw);
        const expLight = rotateDomeDir(W.TOD.lightDir, yaw);

        const sLen = Math.hypot(ENV.sun.dir.x, ENV.sun.dir.y, ENV.sun.dir.z);
        const mLen = Math.hypot(ENV.moon.dir.x, ENV.moon.dir.y, ENV.moon.dir.z);
        const kLen = Math.hypot(ENV.key.dir.x, ENV.key.dir.y, ENV.key.dir.z);

        const sunErr = Math.acos(Math.max(-1, Math.min(1, ENV.sun.dir.x * expSun[0] + ENV.sun.dir.y * expSun[1] + ENV.sun.dir.z * expSun[2])));
        const moonErr = Math.acos(Math.max(-1, Math.min(1, ENV.moon.dir.x * expMoon[0] + ENV.moon.dir.y * expMoon[1] + ENV.moon.dir.z * expMoon[2])));

        const shKey = Math.atan2(-ENV.key.dir.z, -ENV.key.dir.x);
        const shTod = Math.atan2(-expLight[2], -expLight[0]);
        const shErr = angDiff(shKey, shTod);

        const activeDir = ENV.key.body === 'sun' ? ENV.sun.dir : ENV.moon.dir;
        const keyBodyErr = angDiff(Math.atan2(ENV.key.dir.z, ENV.key.dir.x), Math.atan2(activeDir.z, activeDir.x));

        const maxErrDeg = Math.max(deg(sunErr), deg(moonErr), deg(shErr), deg(keyBodyErr));
        const issues = [];
        syncSkyUniforms(sky, W.TOD, W.WX, 0);
        const { x, y } = sky.uCloudOffset.value;
        for (const [u, v] of [[0, 0], [1.4, -0.8], [-1, 2]]) {
          const density = cloudDensity(u - x, v - y, 0, sky.uCov.value, 1, 0, 0, octavesForTier(ENV.quality.tier));
          if (Math.abs(density - ENV.cloud.density(u, v)) > 1e-6) issues.push('sky/ground cloud mismatch');
        }
        for (const [uniform, body] of [[sky.uSun, ENV.sun], [sky.uMoonDir, ENV.moon]]) {
          const dir = rotateDomeDir(uniform.value, yaw);
          if (Math.hypot(dir[0]-body.dir.x, dir[1]-body.dir.y, dir[2]-body.dir.z) > 1e-6) issues.push('dome direction mismatch');
        }
        if ((w === 'clear' || w === 'overcast') && computeKeyLightState(ENV, {tod: W.TOD, wx: W.WX, outd: true}).shaftBase !== 0) issues.push('shafts without gaps');
        if (Math.abs(sLen - 1) > 1e-3) issues.push(`sunLen=${sLen.toFixed(4)}`);
        if (Math.abs(mLen - 1) > 1e-3) issues.push(`moonLen=${mLen.toFixed(4)}`);
        if (Math.abs(kLen - 1) > 1e-3) issues.push(`keyLen=${kLen.toFixed(4)}`);
        if (Math.abs(ENV.sky.yaw - yaw) > 1e-6) issues.push(`yaw=${ENV.sky.yaw}!=${yaw}`);
        if (ENV.key.body !== W.TOD.activeBody) issues.push(`body=${ENV.key.body}!=${W.TOD.activeBody}`);
        if (maxErrDeg > 0.5) issues.push(`angErr=${maxErrDeg.toFixed(2)}deg`);
        const dark = outdoorDarkness(ENV, W.TOD.daylight);
        if (!(dark >= 0 && dark <= .55)) issues.push('invalid exterior darkness');
        if (w === 'mist' && ENV.wx.mist < .9) issues.push('mist preset did not reach atmosphere');
        if (ENV.wx.name !== w) issues.push(`wx=${ENV.wx.name}!=${w}`);
        if (!Number.isFinite(ENV.key.shadowStrength)) issues.push('shadowStrength NaN');

        out.push({
          h, w,
          body: ENV.key.body,
          sun: [ENV.sun.dir.x, ENV.sun.dir.y, ENV.sun.dir.z],
          moon: [ENV.moon.dir.x, ENV.moon.dir.y, ENV.moon.dir.z],
          key: [ENV.key.dir.x, ENV.key.dir.y, ENV.key.dir.z],
          shDeg: deg(shKey),
          maxErrDeg,
          issues,
        });
      }
    }
    return out;
  }, { hours: HOURS, weathers: WEATHERS, mapId });

  const fmtV = v => `(${v[0].toFixed(2).padStart(5)},${v[1].toFixed(2).padStart(5)},${v[2].toFixed(2).padStart(5)})`;
  for (const res of rows) {
    totalChecks++;
    const ok = res.issues.length === 0;
    console.log(
      `${String(res.h).padStart(2, '0')}:00 ${res.w.padEnd(7)} ${res.body.padEnd(5)} ${fmtV(res.sun)}  ${fmtV(res.moon)}  ${fmtV(res.key)}  ${res.shDeg.toFixed(1).padStart(6)}  ${res.maxErrDeg.toFixed(3).padStart(6)}  ${ok ? 'OK' : 'FAIL: ' + res.issues.join(', ')}`
    );
    if (!ok) failures.push({ mapId, h: res.h, w: res.w, issues: res.issues });
  }
}

await browser.close();
srv?.close();

if (pageErrors.length) {
  console.error('\nPage errors:');
  for (const e of pageErrors) console.error(' ', e);
}
console.log(`\nenv_check: ${totalChecks - failures.length}/${totalChecks} checks passed across ${MAPS.length} map(s)`);
process.exit(failures.length || pageErrors.length ? 1 : 0);
