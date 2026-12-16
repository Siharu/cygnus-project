// Headless Chromium playtest probe for the Enemies system (E1-E4).
// Verifies lazy per-map sheet loading, Map 0 safe-zone boundary, alert-ladder transitions
// (idle -> notice -> chase -> search -> return), Glowbub light-unanchoring, Ghuul Obsedia presence,
// Aquatic seafront sighting & submerge, active cap <= 12, and saves screenshots of creatures in game lighting.
//
// Usage (always serialize Chromium with flock on shared VMs):
//   flock /tmp/chromium.lock node tools/enemy_probe.mjs --shots <out-dir>

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const SHOTS = opt('--shots') || path.join(ROOT, 'tmp_enemy_shots');
const OPTIONAL_HOST = /fonts\.(googleapis|gstatic)\.com/;

async function loadPlaywright() {
  try { return await import('playwright'); } catch {}
  try {
    const g = createRequire(import.meta.url)('child_process').execSync('npm root -g').toString().trim();
    return await import(path.join(g, 'playwright', 'index.mjs'));
  } catch {}
  console.error('Playwright not found.');
  process.exit(2);
}

const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg',
  '.wav': 'audio/wav', '.woff2': 'font/woff2', '.ttf': 'font/ttf',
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

fs.mkdirSync(SHOTS, { recursive: true });
const { chromium } = await loadPlaywright();
const srv = await serve();
const URL0 = `http://127.0.0.1:${srv.address().port}/`;

const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });

const errors = [];
const enemyAssetRequests = new Set();
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => {
  const t = m.text();
  if (OPTIONAL_HOST.test(t) || /ERR_TUNNEL|ERR_NAME_NOT_RESOLVED|GL Driver Message/.test(t)) return;
  if (m.type() === 'error' && !/favicon\.ico/.test(t)) errors.push('console: ' + t);
});
page.on('response', r => {
  const u = r.url();
  if (u.includes('/assets/enemies/spritesheets/')) enemyAssetRequests.add(u.split('/assets/enemies/spritesheets/')[1]);
  if (r.status() >= 400 && !OPTIONAL_HOST.test(u) && !/favicon\.ico/.test(u)) {
    errors.push(`http ${r.status()}: ${u}`);
  }
});

async function waitFrames(ms = 900) {
  await page.waitForTimeout(ms);
}

async function shot(name) {
  const p = path.join(SHOTS, name);
  await page.screenshot({ path: p });
  console.log('  shot:', name);
  return p;
}

const checks = [];
const record = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`);
};

try {
  // Boot game and skip helicopter arrival intro completely
  await page.goto(URL0, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__W && window.__W.G, null, { timeout: 120000 });
  await page.evaluate(() => {
    window.__W.G.story.S.settings.dev = true;
    window.__W.start();
  });
  // Wait for intro overlay button to mount, then click & Escape until intro is completely gone
  for (let i = 0; i < 25; i++) {
    await waitFrames(500);
    const done = await page.evaluate(() => {
      const btn = [...document.querySelectorAll('button')].find(b => /Skip/i.test(b.textContent || ''));
      if (btn) { btn.click(); return false; }
      return window.__W.started && !window.__W.busy;
    });
    await page.keyboard.press('Escape');
    if (done) {
      await waitFrames(400);
      const stillBtn = await page.evaluate(() => [...document.querySelectorAll('button')].some(b => /Skip/i.test(b.textContent || '')));
      if (!stillBtn) break;
    }
  }

  // Set clear dusk/night lighting so all map 0 outskirts actors are eligible & clearly visible
  await page.evaluate(() => {
    window.__W.TOD.setHour(21.2);
    window.__W.WX.set('clear', true);
  });
  await waitFrames(1800);

  // 1. Map 0 lazy load + safe zone checks
  const m0Info = await page.evaluate(() => {
    const E = window.__W.ENEMIES;
    return {
      map: window.__W.MAP,
      loadedKinds: E.loadedKinds,
      actors: E.actors.map(a => ({ id: a.id, kind: a.kind, x: +a.x.toFixed(1), z: +a.z.toFixed(1), vis: a.mesh.visible, alert: a.alert })),
    };
  });
  record('map0 lazy load', m0Info.loadedKinds.length <= 6 && !m0Info.loadedKinds.includes('oldbones') && !m0Info.loadedKinds.includes('aquatic') && !m0Info.loadedKinds.includes('bloater'),
    `loaded=[${m0Info.loadedKinds.join(',')}]`);
  const m0InSafe = m0Info.actors.filter(a => a.x >= -42.5 && a.x <= 21.5 && a.z >= -36.5 && a.z <= 12.8);
  record('map0 safe zone spawns', m0InSafe.length === 0 && m0Info.actors.length === 6, `count=${m0Info.actors.length}, inSafe=${m0InSafe.length}`);

  // 2. Map 0 Skoth alert ladder: notice (>=1.5s tell) -> chase -> safe-zone stop -> search
  await page.evaluate(() => {
    const sk = window.__W.ENEMIES.actors.find(a => a.id === 'm0_skoth_ruin');
    // Put player south-east of Skoth facing away so Skoth sees player and does not freeze
    window.__W.tp(sk.x + 1.5, sk.z + 5.2);
    window.__W.P.hx = 0; window.__W.P.hz = 1;
  });
  const skTransitions = [];
  for (let step = 0; step < 80; step++) {
    await waitFrames(350);
    const st = await page.evaluate(() => {
      const sk = window.__W.ENEMIES.actors.find(a => a.id === 'm0_skoth_ruin');
      return { alert: sk.alert, x: +sk.x.toFixed(1), z: +sk.z.toFixed(1), vis: sk.mesh.visible };
    });
    if (!skTransitions.length || skTransitions[skTransitions.length - 1] !== st.alert) skTransitions.push(st.alert);
    if (st.alert === 'chase') {
      await waitFrames(500);
      break;
    }
  }
  await shot('m0_skoth_chase.png');

  // Step inside the station compound safe zone: Skoth must stop outside x=21.5 and drop to search
  await page.evaluate(() => {
    const sk = window.__W.ENEMIES.actors.find(a => a.id === 'm0_skoth_ruin');
    window.__W.tp(14.0, sk.z);
  });
  let skAfterSafe = null;
  for (let step = 0; step < 12; step++) {
    await waitFrames(400);
    skAfterSafe = await page.evaluate(() => {
      const sk = window.__W.ENEMIES.actors.find(a => a.id === 'm0_skoth_ruin');
      return { alert: sk.alert, x: +sk.x.toFixed(2), z: +sk.z.toFixed(2) };
    });
    if (skAfterSafe.alert === 'search') break;
  }
  if (skAfterSafe && skTransitions[skTransitions.length - 1] !== skAfterSafe.alert) skTransitions.push(skAfterSafe.alert);
  // Frame Skoth in its search pose while player stays safely behind the east compound fence
  await page.evaluate(() => {
    const sk = window.__W.ENEMIES.actors.find(a => a.id === 'm0_skoth_ruin');
    window.__W.tp(19.5, sk.z + 1.5);
  });
  await waitFrames(700);
  await shot('m0_skoth_search.png');
  record('map0 Skoth chase -> search + safe zone stop',
    skTransitions.includes('notice') && skTransitions.includes('chase') && skAfterSafe?.alert === 'search' && skAfterSafe.x > 21.5,
    `transitions=${skTransitions.join('->')} x=${skAfterSafe?.x}`);

  // 3. Map 0 additional outskirts creature shots (Disabled Blind, White at ??? lamp, Infected See)
  for (const [id, fname, dx, dz] of [
    ['m0_disabled_blind_road', 'm0_disabled_blind.png', 3.2, 3.2],
    ['m0_white_city_lamp', 'm0_white_lamp.png', -3.2, -2.8],
    ['m0_infected_see_east', 'm0_infected_see.png', -3.8, 3.2],
  ]) {
    await page.evaluate(({ id, dx, dz }) => {
      const a = window.__W.ENEMIES.actors.find(x => x.id === id);
      if (a) window.__W.tp(a.x + dx, a.z + dz);
    }, { id, dx, dz });
    await waitFrames(1100);
    await shot(fname);
  }

  // 4. Map 1 (Silvan)
  await page.evaluate(async () => { await window.__W.travel(1); });
  await page.waitForFunction(() => window.__W.MAP === 1, null, { timeout: 120000 });
  await page.evaluate(() => { window.__W.TOD.setHour(19.4); window.__W.WX.set('clear', true); });
  await waitFrames(1800);

  const m1Info = await page.evaluate(() => {
    const E = window.__W.ENEMIES;
    return {
      loadedKinds: E.loadedKinds,
      count: E.actors.length,
      visCount: E.actors.filter(a => a.mesh.visible).length,
    };
  });
  record('map1 Silvan populated & no oldbones',
    m1Info.count === 10 && m1Info.visCount <= 12 && !m1Info.loadedKinds.includes('oldbones'),
    `actors=${m1Info.count}, vis=${m1Info.visCount}`);

  // Shot Disabled Deaf in glade & Infected Think on trail
  for (const [id, fname, dx, dz] of [
    ['m1_disabled_deaf_glade', 'm1_disabled_deaf.png', -4.2, 3.8],
    ['m1_infected_think_trail', 'm1_infected_think.png', -4.2, 3.5],
  ]) {
    await page.evaluate(({ id, dx, dz }) => {
      const a = window.__W.ENEMIES.actors.find(x => x.id === id);
      if (a) window.__W.tp(a.x + dx, a.z + dz);
    }, { id, dx, dz });
    await waitFrames(1100);
    await shot(fname);
  }

  // Ghuul Specimen B in Rain of Obsedia (black rain -> obsedia_idle brown hair, presence only, never chases)
  await page.evaluate(() => {
    window.__W.WX.set('black', true);
    window.__W.WX.black = 1;
    const g = window.__W.ENEMIES.actors.find(x => x.id === 'm1_ghuul_glade');
    // Frame Ghuul cleanly ~15.5m away (outside 13.5m fadeApproachDist so it stands visible in the glade)
    if (g) window.__W.tp(g.x - 10.5, g.z + 11.5);
  });
  await waitFrames(1400);
  const ghInfo = await page.evaluate(() => {
    const g = window.__W.ENEMIES.actors.find(x => x.id === 'm1_ghuul_glade');
    return g ? { alert: g.alert, vis: g.mesh.visible, distMoved: +Math.hypot(g.x - g.homeX, g.z - g.homeZ).toFixed(2) } : null;
  });
  await shot('m1_ghuul_obsedia.png');
  record('map1 Ghuul Obsedia presence-only (never chases)',
    ghInfo && ghInfo.alert === 'idle' && ghInfo.distMoved === 0 && ghInfo.vis,
    JSON.stringify(ghInfo));

  // 5. Map 2 ("???" City)
  await page.evaluate(async () => {
    window.__W.WX.set('clear', true);
    window.__W.WX.black = 0;
    window.__W.TOD.setHour(21.4);
    await window.__W.travel(2);
  });
  await page.waitForFunction(() => window.__W.MAP === 2, null, { timeout: 120000 });
  await waitFrames(2000);

  const m2Info = await page.evaluate(() => {
    const E = window.__W.ENEMIES;
    return {
      count: E.actors.length,
      visCount: E.actors.filter(a => a.mesh.visible).length,
      loadedKinds: E.loadedKinds,
    };
  });
  record('map2 City active cap <=12 & no oldbones',
    m2Info.count >= 14 && m2Info.visCount <= 12 && !m2Info.loadedKinds.includes('oldbones'),
    `total=${m2Info.count}, vis=${m2Info.visCount}`);

  // Jawie pack & Infected Talk screenshots
  for (const [id, fname, dx, dz] of [
    ['city_jawie_0', 'm2_jawie_pack.png', -3.5, 4.0],
    ['city_infected_talk_market', 'm2_infected_talk.png', -4.0, 3.8],
  ]) {
    await page.evaluate(({ id, dx, dz }) => {
      const a = window.__W.ENEMIES.actors.find(x => x.id === id);
      if (a) window.__W.tp(a.x + dx, a.z + dz);
    }, { id, dx, dz });
    await waitFrames(1100);
    await shot(fname);
  }

  // Glowbub light-bound test on a truly unlit outer avenue (104, oz - 16; >32m from any working lamp)
  await page.evaluate(() => {
    const oz = window.__W.CITY.origin.z;
    const gb = window.__W.ENEMIES.actors.find(x => x.id === 'city_glowbub_east');
    gb.x = 104.0; gb.z = oz - 16.0;
    gb.mem.alert = 'chase';
    gb.mem.lastX = 104.0; gb.mem.lastZ = oz - 11.5;
    gb.unanchored = false; gb.unanchorWarned = false;
    window.__W.tp(104.0, oz - 11.5);
  });
  await page.evaluate(() => new Promise(res => {
    let n = 0;
    const tick = () => { if (++n >= 4) res(); else requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }));
  const gbInfo = await page.evaluate(() => {
    const gb = window.__W.ENEMIES.actors.find(x => x.id === 'city_glowbub_east');
    return { alert: gb.alert, unanchored: gb.unanchored, vis: gb.mesh.visible };
  });
  await shot('m2_glowbub_unanchored.png');
  record('map2 Glowbub stuck-without-light (unanchored)',
    gbInfo.unanchored === true && gbInfo.alert === 'chase',
    JSON.stringify(gbInfo));

  // Aquatic sighting at city seafront (view === 1)
  await page.evaluate(() => {
    const oz = window.__W.CITY.origin.z;
    window.__W.TOD.setHour(18.6);
    window.__W.tp(0, oz + 136);
  });
  await page.waitForFunction(() => window.__W.view === 1, null, { timeout: 15000 });
  const aqStates = [];
  let tookAqShot = false;
  for (let i = 0; i < 120; i++) {
    await waitFrames(400);
    const st = await page.evaluate(() => {
      const aq = window.__W.ENEMIES.actors.find(x => x.id === 'city_aquatic_seafront');
      return aq ? { aqState: aq.aqState, vis: aq.mesh.visible, y: +aq.mesh.position.y.toFixed(2) } : null;
    });
    if (st && (!aqStates.length || aqStates[aqStates.length - 1] !== st.aqState)) aqStates.push(st.aqState);
    if (st && st.aqState === 'glimpse' && !tookAqShot) {
      tookAqShot = true;
      await shot('m2_aquatic_seafront.png');
    }
    if (st && (st.aqState === 'submerging' || st.aqState === 'gone')) {
      if (!tookAqShot) { tookAqShot = true; await shot('m2_aquatic_seafront.png'); }
      break;
    }
  }
  record('map2 Aquatic seafront sighting -> submerge (never attacks)',
    aqStates.includes('glimpse') && (aqStates.includes('submerging') || aqStates.includes('gone')),
    `states=${aqStates.join('->')}`);

  console.log(`\nEnemy spritesheets requested across probe: ${enemyAssetRequests.size}`);
  console.log(`Errors: ${errors.length}`);
  if (errors.length) for (const e of errors) console.log('  ERR:', e);
} finally {
  await browser.close();
  srv.close();
}

const failed = checks.filter(c => !c.ok);
console.log(`\nProbe summary: ${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length || errors.length ? 1 : 0);
