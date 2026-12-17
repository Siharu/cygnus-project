// Run against a local game server. One fixed route per fresh browser context.
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { MAP_ENV } from '../src/env/maps_env.js';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const { values: { url, shots, seed, compare } } = parseArgs({ options: {
  url: { type: 'string', default: 'http://127.0.0.1:3000/' },
  shots: { type: 'string' }, compare: { type: 'string' }, seed: { type: 'string', default: '314' }
} });
if (!shots || !Number.isSafeInteger(Number(seed))) throw Error('Supply --shots DIR and optional integer --seed');
const baseline = compare ? JSON.parse(await readFile(compare, 'utf8')) : null;
const { chromium } = await import('playwright').catch(() => {
  const root = execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim();
  return import(pathToFileURL(join(root,'playwright','index.mjs')));
});
const scenes = [
  ['station', 0, 0, 'rain'], ['cottage', 0, 18.25, 'storm'],
  ['overlook', 3, 18.5, 'cloudy'], ['silvan', 1, 6.5, 'mist'],
  ['meadow', 4, 8, 'storm'], ['clearing', 4, 8, 'clear'],
  ['city', 2, 17, 'storm']
];
await mkdir(shots, { recursive: true });
const viewport = { width: 640, height: 360 };
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => {
    if (m.type() === 'error' && /WebGL|shader|GL_INVALID/i.test(m.text())) errors.push(m.text());
  });
  await page.addInitScript(initial => {
    let s = initial;
    Math.random = () => ((s = (Math.imul(1664525,s)+1013904223) >>> 0) / 4294967296);
  }, Number(seed));
  await page.goto(url);
  await page.waitForFunction(() => window.__W?.G, null, { timeout: 120000 });
  await page.evaluate(() => { __W.G.story.S.settings.dev = true; __W.start(); });
  await page.waitForTimeout(2500);
  for (let i=0; i<3; i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(400); }
  const results = [];
  for (const [id, map, hour, weather] of scenes) {
    if (!MAP_ENV[map]) throw Error('Unknown map ' + map);
    const result = await page.evaluate(async ({ id, map, hour, weather }) => {
      const w = window.__W;
      const { ENV } = await import('/src/env/env.js');
      const { moisture } = await import('/src/env/moisture.js');
      const frame = () => new Promise(requestAnimationFrame);
      async function ready() {
        for (let i=0; i<300; i++) { await frame(); if (!w.busy) return; }
        throw Error('Travel timeout');
      }
      await ready();
      if (w.IN >= 0) { window.__goB(null); await ready(); }
      if (w.MAP !== map) { await w.travel(map); await ready(); }
      const indoor = id === 'cottage';
      if (indoor) { window.__goB(id); await ready(); }
      // Keep the saturated ground while the sky clears. WX.load otherwise
      // overwrites wetness with the dry preset before evaporation can run.
      const wet = id === 'clearing' ? w.WX.wet : undefined;
      if (!w.WX.load({ name: weather, timer: 300, wet })) throw Error('Forced weather');
      w.WX.set(weather,true);
      w.TOD.setHour(hour);
      await frame();
      // Stage the water history only. No wall-clock wait or production hook.
      const moistureSeconds = id === 'clearing' ? 4 : 180;
      moisture.step(moistureSeconds, ENV);
      for (let i=0;i<4;i++) await frame();
      if (w.MAP !== map || ENV.time.hour !== hour || ENV.wx.name !== weather ||
          (indoor ? ENV.interior?.id !== id : w.IN >= 0) || (map === 3 && w.CLIFF.climb))
        throw Error('Scene mismatch ' + id);
      if (id === 'clearing' && !(ENV.wx.wet > .9 && ENV.wx.rain === 0))
        throw Error('Meadow did not retain storm wetness');
      const { x, z } = w.P;
      const profile = moisture.state(map).profile;
      const sample = moisture.sample(map, ENV, x, z, {}, indoor);
      if (indoor && (sample.wetness || sample.saturation)) throw Error('Indoor water leak');
      if (id === 'clearing' && !(sample.wetness > .8 && sample.saturation > .5))
        throw Error('Local moisture lost during clearing');
      return { id, map, hour, weather, x, z, camera: profile.map.camera,
        tier: ENV.quality.tier, rain: ENV.wx.rain, mist: ENV.wx.mist,
        sample, moistureSeconds, globalWet: ENV.wx.wet, memory: w.mem(), perf: w.perf() };
    }, { id, map, hour, weather });
    await page.screenshot({ path: join(shots,id+'.png') });
    if (errors.length) throw Error(errors.join('\n'));
    if (baseline) {
      const ref = baseline.results[results.length];
      if (baseline.seed !== Number(seed) || !ref ||
          ['id','map','hour','weather','x','z','camera','tier','rain','mist'].some(k => result[k] !== ref[k]))
        throw Error('Baseline mismatch in ' + id + ': ' + JSON.stringify(result));
    }
    results.push(result);
    await writeFile(join(shots,'results.json'), JSON.stringify({ seed:Number(seed),viewport,results },null,2));
    console.log(id, result.sample.rain);
  }
} finally { await browser.close(); }
