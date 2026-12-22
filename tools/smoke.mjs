// Multi-map smoke test: loads maps 0–7 and all 10 interiors in headless Chromium and fails on any
// page error, console error, WebGL error, or local asset that failed to load.
//
//   node tools/smoke.mjs                # serves the repo itself on a free port
//   node tools/smoke.mjs --shots out/   # also saves a screenshot per stop
//   node tools/smoke.mjs --url http://localhost:3000/
//   node tools/smoke.mjs --block 'SRC-012_*'   # pretend matching assets are missing: maps must still load
//
// Needs Playwright with Chromium (not a game dependency): npm i -g playwright && npx playwright install chromium
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const SHOTS = opt('--shots');
const BLOCK = opt('--block');   // glob on the file name
const blockRe = BLOCK ? new RegExp('/' + BLOCK.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*') + '(\\?|$)') : null;
const blocked = u => blockRe && blockRe.test(u);
const MAPS = [0, 1, 2, 3, 4, 5, 6, 7];
const RELAY_ROOMS = [0, 1, 2];
const HUB_ROOMS = ['cottage', 'booth', 'wtower', 'shed', 'depot', 'wtch', 'ruin'];
// hosts the game may reach for but does not need (fonts); failures there are not errors
const OPTIONAL_HOST = /fonts\.(googleapis|gstatic)\.com/;

async function loadPlaywright() {
  try { return await import('playwright'); } catch {}
  try {
    const g = createRequire(import.meta.url)('child_process').execSync('npm root -g').toString().trim();
    return await import(path.join(g, 'playwright', 'index.mjs'));
  } catch {}
  console.error('Playwright not found. Install it with: npm i -g playwright && npx playwright install chromium');
  process.exit(2);
}

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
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
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
let stop = 'boot';
const problems = [];
const add = (kind, msg) => problems.push({ stop, kind, msg: String(msg).slice(0, 300) });
page.on('pageerror', e => add('page', e.message));
page.on('console', m => {
  const t = m.text();
  if (OPTIONAL_HOST.test(t) || /ERR_TUNNEL|ERR_NAME_NOT_RESOLVED/.test(t)) return;
  if (/GL Driver Message \(OpenGL, Performance/.test(t)) return;   // driver performance hints (software GL), not errors
  if (blockRe && /ERR_FAILED|Failed to load resource/.test(t)) return;   // the files we blocked on purpose
  if (m.type() === 'error') add('console', t);
  else if (/WebGL|GL_INVALID|GL ERROR/i.test(t)) add('webgl', t);
});
if (blockRe) await page.route(u => blocked(u.href), r => r.abort());
page.on('requestfailed', r => { if (!OPTIONAL_HOST.test(r.url()) && !blocked(r.url())) add('request', r.url() + ' ' + (r.failure()?.errorText || '')); });
page.on('response', r => { if (r.status() >= 400 && !OPTIONAL_HOST.test(r.url())) add('asset', r.status() + ' ' + r.url()); });

const results = [];
async function check(name, fn) {
  stop = name;
  const before = problems.length, t0 = Date.now();
  let ok = true;
  try { await fn(); } catch (e) { ok = false; add('stop', e.message); }
  await page.keyboard.down('w'); await page.waitForTimeout(1500); await page.keyboard.up('w');   // move a little so per-frame code runs
  await page.waitForTimeout(500);
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `smoke_${name}.png`) });
  const n = problems.length - before;
  results.push({ name, ok: ok && n === 0, issues: n, ms: Date.now() - t0 });
  console.log(`${ok && n === 0 ? 'ok  ' : 'FAIL'} ${name.padEnd(14)} ${n ? n + ' issue(s)' : ''}`);
}

await check('boot', async () => {
  await page.goto(URL0, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__W && window.__W.G, null, { timeout: 120000 });
  await page.evaluate(() => { window.__W.G.story.S.settings.dev = true; window.__W.start(); });   // dev mode: every map is open
  await page.waitForTimeout(2500);
  for (let i = 0; i < 3; i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(400); }   // skip the intro
});
for (const m of MAPS) {
  await check('map' + m, async () => {
    await page.evaluate(async m => { await window.__W.travel(m); }, m);
    await page.waitForFunction(m => window.__W.MAP == m, m, { timeout: 120000 });
    await page.waitForTimeout(1200);
  });
}
// interiors are all on the station map
await page.evaluate(async () => { if (window.__W.MAP != 0) await window.__W.travel(0); });
for (const r of RELAY_ROOMS) {
  await check('relay' + r, async () => {
    await page.waitForFunction(() => !window.__W.busy, null, { timeout: 8000 });
    await page.evaluate(r => window.__go(r), r);
    await page.waitForFunction(r => window.__W.room === r && !window.__W.busy, r, { timeout: 8000 });
  });
}
await page.waitForFunction(() => !window.__W.busy, null, { timeout: 8000 });
await page.evaluate(() => window.__go(-1));
await page.waitForFunction(() => window.__W.room === -1 && !window.__W.busy, null, { timeout: 8000 });
for (const id of HUB_ROOMS) {
  if (await page.evaluate(() => window.__W.room === 9)) {
    await page.waitForFunction(() => !window.__W.busy, null, { timeout: 8000 });
    await page.evaluate(async () => { await window.__goB(null); });
  }
  await check(id, async () => {
    await page.waitForFunction(() => !window.__W.busy, null, { timeout: 8000 });
    await page.evaluate(async id => { await window.__goB(id); }, id);
    await page.waitForFunction(() => window.__W.room === 9 && !window.__W.busy, null, { timeout: 8000 });
  });
}

if (blockRe) {
  const miss = await page.evaluate(() => window.__missing || []);
  console.log(`\nblocked '${BLOCK}': ${miss.length} asset(s) replaced by blanks`);
  if (!miss.length) add('block', 'nothing matched --block, or the fallback never ran');
}
await browser.close();
srv?.close();
const bad = results.filter(r => !r.ok);
console.log(`\n${results.length - bad.length}/${results.length} stops clean`);
if (problems.length) {
  console.log('\nIssues:');
  for (const p of problems) console.log(`  [${p.stop}] ${p.kind}: ${p.msg}`);
}
process.exit(bad.length || problems.some(p => p.kind === 'block') ? 1 : 0);
