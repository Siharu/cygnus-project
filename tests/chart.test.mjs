// node --test tests/chart.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  chartModel,
  weatherLook,
  MAJOR_PLACES,
  markTier,
  markPriority,
  layoutChartMarks,
  countOverlaps,
} from '../src/station/story/chart_model.js';
import {
  CHART_MOON_CYCLE_DAYS,
  moonPhaseInfo,
  moonPhaseSvg,
  moonHudIcon,
  moonLogbookLine,
  readChartEnv,
  worldDirToChartDir,
} from '../src/env/chart_env.js';
import { createDayNight } from '../src/station/day_night.js';
import { PLACES } from '../src/station/story/content.js';

// Project world coords the same way map3d.js does for realistic default-zoom layout tests
const REGION = {
  0: [0, 0], 4: [-9, 17], 1: [-16, 40], 5: [-26, 59], 3: [24, 19], 2: [38, 44], 6: [6, 22],
};
const P0 = (x, z) => [(x * 0.866 + z * 0.5) * 0.42, -(x * 0.5 - z * 0.866) * 0.42];
function buildRealisticItems(z, W = 1280, H = 720, vx = 0, vy = 10) {
  const tf = ([x, y]) => [(x - vx) * z + W / 2, (y - vy) * z + H / 2];
  const states = {
    station: 'X', block_w: 'X', block_e: 'R', trail: 'V', road: 'V',
    meadow: 'V', silvan: 'S', overlook: 'V', city: 'X',
  };
  const items = [];
  for (const [id, p] of Object.entries(PLACES)) {
    const pt = p.x !== undefined ? P0(p.x, p.z) : REGION[p.map];
    const [sx, sy] = tf(pt);
    items.push({ id, sx, sy, n: p.n, k: states[id] || 'R', state: 'visited' });
  }
  const [px0, py0] = tf([-12, 12]);
  const [px1, py1] = tf([18, 24]);
  const [mx, my] = tf(P0(-6.5, 13.5));
  items.push({ id: 'pin0', sx: px0, sy: py0, n: 'Pin 1', k: 'pin', state: 'pin' });
  items.push({ id: 'pin1', sx: px1, sy: py1, n: 'Pin 2', k: 'pin', state: 'pin' });
  items.push({ id: 'me', sx: mx, sy: my, n: 'You', k: 'me', state: 'me' });
  return items;
}

test('label collision pass produces 0 overlaps at default, far, and close zooms', () => {
  for (const [label, z, vx, vy] of [
    ['far', 5.2, 4, 20],
    ['default', 9.2, 0, 10],
    ['close', 16.0, -4, 4],
  ]) {
    const items = buildRealisticItems(z, 1280, 720, vx, vy);
    const placed = layoutChartMarks(items, { zoom: z, width: 1280, height: 720 });
    assert.equal(countOverlaps(placed), 0, `${label} zoom should have 0 overlaps`);
    const me = placed.find(p => p.id === 'me');
    assert.ok(me && me.mode === 'full', `${label} zoom keeps You visible as full label`);
  }

  // Also test tightly stacked pins & narrow mobile viewport
  const stacked = [
    { id: 'me', sx: 195, sy: 340, n: 'You', k: 'me', state: 'me' },
    { id: 'pin0', sx: 198, sy: 342, n: 'Pin 1', k: 'pin', state: 'pin' },
    { id: 'pin1', sx: 200, sy: 344, n: 'Pin 2', k: 'pin', state: 'pin' },
    { id: 'pin2', sx: 196, sy: 338, n: 'Pin 3', k: 'pin', state: 'pin' },
    { id: 'station', sx: 190, sy: 330, n: 'Relay station', k: 'X', state: 'verified' },
    { id: 'block_w', sx: 192, sy: 345, n: 'West boulder barrier', k: 'X', state: 'verified' },
  ];
  const mobile = layoutChartMarks(stacked, { zoom: 9.2, width: 390, height: 780 });
  assert.equal(countOverlaps(mobile), 0, 'stacked marks on mobile viewport have 0 overlaps');
});

test('progressive disclosure and visual hierarchy prioritize You > pins > major verified > minor', () => {
  assert.ok(MAJOR_PLACES.has('station') && MAJOR_PLACES.has('city'));
  assert.equal(markTier({ id: 'me', k: 'me' }), 0);
  assert.equal(markTier({ id: 'pin0', k: 'pin' }), 1);
  assert.equal(markTier({ id: 'station', k: 'X' }), 2);
  assert.equal(markTier({ id: 'silvan', k: 'S' }), 3);
  assert.equal(markTier({ id: 'block_w', k: 'X' }), 4);

  assert.ok(markPriority({ id: 'me', k: 'me' }) > markPriority({ id: 'pin0', k: 'pin' }));
  assert.ok(markPriority({ id: 'pin0', k: 'pin' }) > markPriority({ id: 'station', k: 'X' }));
  assert.ok(markPriority({ id: 'station', k: 'X' }) > markPriority({ id: 'block_w', k: 'X' }));
  assert.ok(markPriority({ id: 'block_w', k: 'R' }, 'block_w') > markPriority({ id: 'me', k: 'me' }, 'block_w'));

  // Far zoom hides minor route/barrier markers unless selected
  const farItems = buildRealisticItems(5.0, 1280, 720, 4, 20);
  const far = layoutChartMarks(farItems, { zoom: 5.0, width: 1280, height: 720 });
  assert.equal(far.find(p => p.id === 'block_w').mode, 'hidden');
  assert.equal(far.find(p => p.id === 'station').mode, 'full');

  const farSel = layoutChartMarks(farItems, { zoom: 5.0, width: 1280, height: 720, selectedId: 'block_w' });
  assert.equal(farSel.find(p => p.id === 'block_w').mode, 'full');

  // Default zoom shows major landmarks as full labels and minor barriers as compact pins
  const defItems = buildRealisticItems(9.2, 1280, 720, 0, 10);
  const def = layoutChartMarks(defItems, { zoom: 9.2, width: 1280, height: 720 });
  assert.equal(def.find(p => p.id === 'station').mode, 'full');
  assert.equal(def.find(p => p.id === 'city').mode, 'full');
  assert.equal(def.find(p => p.id === 'block_w').mode, 'compact');

  // Close zoom promotes minor landmarks to full labels
  const closeItems = buildRealisticItems(16.0, 1280, 720, -4, 4);
  const close = layoutChartMarks(closeItems, { zoom: 16.0, width: 1280, height: 720 });
  assert.equal(close.find(p => p.id === 'block_w').mode, 'full');
  assert.equal(countOverlaps(close), 0);
});

test('16-day moon cycle info, SVG, HUD icon, and next-full-moon logbook line', () => {
  assert.equal(CHART_MOON_CYCLE_DAYS, 16);

  const newMoon = moonPhaseInfo(0.0);
  assert.equal(newMoon.name, 'New moon');
  assert.equal(newMoon.roundedDays, 8);
  assert.match(newMoon.logbookText, /Next full moon in 8 days/);

  const firstQ = moonPhaseInfo(0.25);
  assert.equal(firstQ.name, 'First quarter');
  assert.equal(firstQ.roundedDays, 4);
  assert.match(firstQ.logbookText, /Next full moon in 4 days/);

  const fullMoon = moonPhaseInfo(0.5);
  assert.equal(fullMoon.name, 'Full moon');
  assert.equal(fullMoon.isFullNow, true);
  assert.equal(fullMoon.roundedDays, 0);
  assert.match(fullMoon.logbookText, /Full moon.*Next full moon in 16 days/);

  const lastQ = moonPhaseInfo(0.75);
  assert.equal(lastQ.name, 'Last quarter');
  assert.equal(lastQ.roundedDays, 12);
  assert.match(lastQ.logbookText, /Next full moon in 12 days/);

  // SVG & HUD / Logbook HTML helpers
  for (const p of [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875]) {
    const svg = moonPhaseSvg(p);
    assert.ok(svg.startsWith('<svg') && svg.endsWith('</svg>'));
  }
  const hud = moonHudIcon({ moon: { phase: 0.25 } });
  assert.match(hud, /hud-moon/);
  assert.match(hud, /Next full moon in 4 days/);

  const logLine = moonLogbookLine({ moon: { phase: 0.25 } });
  assert.match(logLine, /pgs-moon/);
  assert.match(logLine, /First quarter · Next full moon in 4 days/);
  assert.doesNotMatch(logLine, /immune|veil|true world|alternate sky|yesterday|tomorrow|tonight/i);
});

test('readChartEnv prefers ENV contract, falls back to TOD/WX, and quality tier 0 drops bloom & grain', () => {
  // ENV contract direct read
  const customDensity = (u, v) => 0.42;
  const fromEnv = readChartEnv({
    env: {
      time: { hour: 0.5, day: 4, phaseName: 'NIGHT' },
      sun: { dir: [0, -0.5, 0.86], up: false, elev: -0.5, color: 0x334466, intensity: 0 },
      moon: { dir: [-0.2, 0.3, 0.93], up: true, phase: 0.5, illum: 1, color: 0x88aadd, intensity: 0.9 },
      key: { dir: [-0.2, 0.3, 0.93], body: 'moon', color: 0x88aadd, intensity: 0.85, shadowStrength: 0.7 },
      cloud: { coverage: 0.6, density: customDensity, speed: 1.4, dirx: 0.8, dirz: 0.6 },
      wx: { name: 'storm', rain: 0.9, wet: 1, fog: 0.5, mist: 0.4, storm: 0.95, lightning: 0.8, flash: 0.2 },
      wind: { dirx: 0.8, dirz: 0.6, speed: 3.1, gust: 0.8 },
      quality: { tier: 0 },
    },
  });
  assert.equal(fromEnv.key.body, 'moon');
  assert.equal(fromEnv.cloud.densityFn, customDensity);
  assert.equal(fromEnv.wx.storm, 0.95);
  assert.equal(fromEnv.quality.tier, 0);
  assert.equal(fromEnv.quality.enableBloom, false);
  assert.equal(fromEnv.quality.enableGrain, false);
  assert.equal(fromEnv.grade.grainAlpha, 0);
  assert.equal(fromEnv.quality.cloudLayers, 1);

  // Fallback to TOD & WX across noon vs midnight
  const todDay = createDayNight({ search: '?hour=12.5' });
  const todNight = createDayNight({ search: '?hour=0.5&moon=0.5' });
  const clearWx = { name: 'clear', label: 'CLEAR', cloud: 0.1, rain: 0, wet: 0, fogW: 0, windNow: 1 };

  const envDay = readChartEnv({ tod: todDay, wx: clearWx });
  const envNight = readChartEnv({ tod: todNight, wx: clearWx });
  assert.equal(envDay.key.body, 'sun');
  assert.equal(envNight.key.body, 'moon');
  assert.ok(envDay.weights.daylight > 0.9);
  assert.ok(envNight.weights.night > 0.9);
  assert.ok(envDay.grade.vignetteAlpha < envNight.grade.vignetteAlpha, 'night vignette stronger than day');
  assert.ok(envDay.grade.grainAlpha < envNight.grade.grainAlpha, 'night grain stronger than day');
  assert.ok(envNight.weights.lampGlow > envDay.weights.lampGlow, 'lamps glow at night, not clear noon');
  assert.equal(envDay.quality.enableBloom, true);
  assert.equal(envDay.quality.enableGrain, true);

  // Chart light direction is unit-length
  const cdir = worldDirToChartDir([0.5, 0.4, 0.76]);
  assert.ok(Math.abs(Math.hypot(...cdir) - 1) < 1e-5);
});

test('chartModel knowledge-fog and unlock semantics remain unchanged', () => {
  const fresh = chartModel({ places: { station: { state: 'verified' } } }, PLACES);
  assert.equal(fresh.city, 'none');
  assert.equal(fresh.river, false);
  assert.equal(fresh.routes.cityRoute.show, false);
  assert.deepEqual(fresh.fog, [['station', 30]]);

  const mid = chartModel({
    places: {
      station: { state: 'verified' },
      meadow: { state: 'visited' },
      silvan: { state: 'scouted' },
      city: { state: 'reported' },
    },
  }, PLACES);
  assert.equal(mid.city, 'ring');
  assert.equal(mid.river, true);
  assert.equal(mid.routes.trail.known, true); // derived from meadow visited
  assert.equal(weatherLook({ rain: 0.5 }).rainN, 110);
});
