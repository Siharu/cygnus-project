// Run after starting the game server:
// node tools/interior_matrix.mjs --url http://127.0.0.1:3000/ --shots /path/to/screenshots [--room booth]
// For each room capture 3 times × 3 weather presets and a labelled contact sheet.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { MAP_ENV } from '../src/env/maps_env.js';

const { values: { url, shots, room } } = parseArgs({ options: {
  url: { type: 'string', default: 'http://127.0.0.1:3000/' },
  shots: { type: 'string' },
  room: { type: 'string' },
}});
const rooms = MAP_ENV[0].interiors.filter(r => !room || room === r.id);
if (!shots || !rooms.length) throw new Error('Supply --shots <directory> and optionally --room <room id>');
await mkdir(shots, { recursive: true });
const times = [['12:00', 12], ['18:15', 18.25], ['00:00', 0]];
const conditions = ['clear', 'rain', 'storm'];
const { chromium } = await import('playwright').catch(() => {
  const globalModules = execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim();
  return import(pathToFileURL(join(globalModules, 'playwright', 'index.mjs')));
});
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1024, height: 576 } });
const errors = new Set();
page.on('pageerror', e => errors.add(e.message));
page.on('console', m => {
  if (m.type() === 'error' && !/ERR_TUNNEL|ERR_NAME_NOT_RESOLVED/.test(m.text()) && !/fonts\.(googleapis|gstatic)\.com/.test(m.location().url)) errors.add(m.text());
});
page.on('response', r => {
  if (r.status() >= 400 && new URL(r.url()).origin === new URL(url).origin) errors.add(r.url());
});

async function capture(id, hour, weather) {
  await page.evaluate(async ({ id, hour, weather }) => {
    const { ENV } = await import('/src/env/env.js');
    const { TOD, WX } = window.__W;
    // Load snaps physical fields immediately. Set alone would relabel a 5-second blend.
    if (!WX.load({ name: weather, timer: 300 })) throw new Error('Use a plain game URL without a weather override');
    WX.set(weather, true);
    TOD.setHour(hour);
    for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
    if (ENV.interior?.id !== id || ENV.time.hour !== hour || ENV.wx.name !== weather) {
      throw new Error('Scene mismatch for ' + [id, hour, weather].join(' '));
    }
  }, { id, hour, weather });
  const file = [id, hour, weather].join('_') + '.png';
  const image = await page.screenshot({ path: join(shots, file) });
  if (errors.size) throw new Error([...errors].join('\n'));
  return image.toString('base64');
}

async function writeSheet({ id, name }, cells) {
  const data = await page.evaluate(async ({ name, cells }) => {
    const canvas = document.createElement('canvas');
    canvas.width = 3 * 640;
    canvas.height = 3 * 392;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#10161b';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#eed9b3';
    ctx.font = '16px monospace';
    for (const [i, cell] of cells.entries()) {
      const image = new Image();
      image.src = 'data:image/png;base64,' + cell.png;
      await image.decode();
      const x = i % 3 * 640, y = Math.floor(i / 3) * 392;
      ctx.fillText(name + '    ' + cell.time + '    ' + cell.weather, x + 12, y + 22);
      ctx.drawImage(image, x, y + 32, 640, 360);
    }
    return canvas.toDataURL('image/jpeg', 0.93).split(',')[1];
  }, { name, cells });
  await writeFile(join(shots, id + '_sheet.jpg'), Buffer.from(data, 'base64'));
}

try {
  await page.goto(url);
  await page.waitForFunction(() => window.__W?.G, null, { timeout: 120000 });
  await page.evaluate(() => {
    window.__W.G.story.S.settings.dev = true;
    window.__W.start();
  });
  await page.waitForTimeout(2500);
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
  }
  for (const room of rooms) {
    const { id } = room;
    await page.waitForFunction(() => !window.__W.busy);
    await page.evaluate(id => id.startsWith('relay') ? window.__go(Number(id.slice(-1))) : window.__goB(id), id);
    await page.waitForFunction(() => !window.__W.busy);
    await page.waitForTimeout(1800);
    const cells = [];
    for (const [time, hour] of times) {
      for (const weather of conditions) cells.push({ time, weather, png: await capture(id, hour, weather) });
    }
    await writeSheet(room, cells);
    console.log(id, cells.length, 'captures');
    if (id === 'relay2') await page.evaluate(() => window.__go(-1));
    if (!id.startsWith('relay')) await page.evaluate(() => window.__goB(null));
  }
  if (errors.size) throw new Error([...errors].join('\n'));
} finally {
  await browser.close();
}
