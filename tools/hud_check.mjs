// HUD layout check in headless Chromium: at phone and desktop sizes, with every tool unlocked and food low,
//  1. every HUD button can be hit at its centre (elementFromPoint returns the button or a child),
//  2. no HUD button sits in the touch gesture zones (top-right logbook corner),
//  3. HUD text panels let touches through (pointer-events:none), so they never block the touch controls,
//  4. the main HUD groups stay on screen and do not overlap each other.
//
//   node tools/hud_check.mjs            # serves the repo itself on a free port
//   node tools/hud_check.mjs --url http://localhost:3000/
//
// Needs Playwright with Chromium (not a game dependency), like tools/smoke.mjs.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };

async function loadPlaywright() {
  try { return await import('playwright'); } catch {}
  try {
    const g = createRequire(import.meta.url)('child_process').execSync('npm root -g').toString().trim();
    return await import(path.join(g, 'playwright', 'index.mjs'));
  } catch {}
  console.error('Playwright not found. Install it with: npm i -g playwright && npx playwright install chromium');
  process.exit(2);
}
const serve = () => new Promise(res => {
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

const { chromium } = await loadPlaywright();
const srv = opt('--url') ? null : await serve();
const URL0 = opt('--url') || `http://127.0.0.1:${srv.address().port}/`;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const SIZES = [[390, 780, true], [844, 390, true], [1280, 720, false]];
const fails = [];
let checks = 0;

for (const [w, h, touch] of SIZES) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch });
  const page = await ctx.newPage();
  const tag = `${w}x${h}`;
  const bad = m => fails.push(`${tag}: ${m}`);
  page.on('pageerror', e => bad('page error ' + e.message));
  await page.goto(URL0, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__W && window.__W.G, null, { timeout: 120000 });
  await page.evaluate(() => {
    const W = window.__W, S = W.G.story.S;
    S.settings.dev = true;
    for (const k of ['OP-02', 'OP-04', 'OP-07', 'OP-08']) S.done[k] = 1;
    S.flags.gotSupply = 1; S.flags.mapSeen = 1; S.companion = 'Bimo'; S.vit.food = 0.15; S.vit.water = 0.3;
    W.start();
  });
  await page.waitForTimeout(2500);
  for (let i = 0; i < 3; i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(300); }
  await page.evaluate(async () => { await window.__W.travel(6); });
  await page.waitForTimeout(2500);

  const r = await page.evaluate(() => {
    const vis = e => { const c = getComputedStyle(e), b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && c.visibility !== 'hidden' && c.display !== 'none' && +c.opacity > 0; };
    const rect = e => { const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; };
    const out = { buttons: [], panels: [], groups: [], W: innerWidth, H: innerHeight };
    for (const b of document.querySelectorAll('#h-dock button, #help-btn, #h-note button')) {
      if (!vis(b)) continue;
      const q = rect(b), cx = (q.l + q.r) / 2, cy = (q.t + q.b) / 2, hit = document.elementFromPoint(cx, cy);
      out.buttons.push({ id: b.id || b.getAttribute('aria-label') || b.dataset.a || '?', ok: !!hit && (hit === b || b.contains(hit)), w: q.r - q.l, h: q.b - q.t, q });
    }
    for (const id of ['h-status', 'h-obj', 'h-unlock', 'snote', 'h-vit', 'h-mark', 'nav-hud', 'wp-mark']) {
      const e = document.getElementById(id); if (e && vis(e)) out.panels.push({ id, pe: getComputedStyle(e).pointerEvents });
    }
    for (const id of ['h-status', 'h-right', 'h-dock', 'help-btn', 'nav-hud']) {
      const e = document.getElementById(id); if (e && vis(e) && e.getBoundingClientRect().width) out.groups.push({ id, ...rect(e) });
    }
    return out;
  });

  checks++; if (!r.buttons.length) bad('no HUD buttons found');
  for (const b of r.buttons) {
    checks++;
    if (!b.ok) bad(`button ${b.id} is covered at its centre`);
    if (b.w < 40 || b.h < 40) bad(`button ${b.id} is ${Math.round(b.w)}x${Math.round(b.h)}, under 40px`);
    // the invisible logbook gesture (touch.js): right 30% of the width, top 16% of the height
    if (b.q.r > r.W * 0.7 && b.q.t < r.H * 0.16 && b.q.b > 0) bad(`button ${b.id} sits in the top-right touch gesture zone`);
    if (b.q.l < 0 || b.q.t < 0 || b.q.r > r.W || b.q.b > r.H) bad(`button ${b.id} is off screen`);
  }
  for (const p of r.panels) { checks++; if (p.pe !== 'none' && p.id !== 'nav-hud') bad(`panel #${p.id} takes touches (pointer-events:${p.pe})`); }
  const g = r.groups;
  for (let i = 0; i < g.length; i++) {
    checks++;
    if (g[i].l < -1 || g[i].t < -1 || g[i].r > r.W + 1 || g[i].b > r.H + 1) bad(`#${g[i].id} leaves the screen`);
    for (let j = i + 1; j < g.length; j++) {
      const a = g[i], b = g[j];
      if (a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t) bad(`#${a.id} (${[a.l,a.t,a.r,a.b].map(Math.round)}) overlaps #${b.id} (${[b.l,b.t,b.r,b.b].map(Math.round)})`);
    }
  }
  await ctx.close();
}
await browser.close(); srv?.close();
console.log(`${checks} checks`);
if (fails.length) { console.log('FAIL\n' + fails.map(f => ' - ' + f).join('\n')); process.exit(1); }
console.log('HUD layout clean at 390x780, 844x390 and 1280x720');
