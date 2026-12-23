import { pine, crag, rose, cityBlock } from './survey_art.js';
// ===== FIELD CHART — painted on its own 2D canvas, drawn only while the map is open.
// Contoured ground lit by ENV.key, drifting cloud shadows, the game's own sprites,
// a knowledge fog, live weather, time-of-day cartographic grade, and 16-day moon phase.
// WHAT is shown comes from chart_model.js (story state); environment comes from src/env/chart_env.js (ENV -> TOD/WX fallback).
// One conversion: chart = REGION[map].at + (world position inside that map) scaled. Nothing else offsets positions.
import { PLACES as STORY_PLACES } from './content.js';
import { chartModel, weatherLook, layoutChartMarks } from './chart_model.js';
import { readChartEnv, fallbackCloudDensity, moonPhaseSvg, moonLogbookLine } from '../../env/chart_env.js';

export const REGION = { // where each playable section sits on the chart (chart units: +x east, -y north on screen)
  0: { at: [0, 0], c: [0, 0], half: [42, 36] },
  4: { at: [-9, 17], c: null, half: [14, 14] },
  1: { at: [-16, 40], c: null, half: [20, 20] },
  5: { at: [-26, 59], c: null, half: [13, 13] },
  3: { at: [24, 19], c: null, half: [8, 8] },
  2: { at: [38, 44], c: null, half: [22, 22] },
  6: { at: [6, 22], c: null, half: [11, 11] },
  7: { at: [12, 34], c: null, half: [8, 8] },
  8: { at: [-35, 42], c: null, half: [14, 19] },
};
const S = .42, R = Math.SQRT1_2;
// world X/Z -> north-up chart axes (the field compass's north is world (.866,-.5))
export function project(map, x, z, bounds) {
  const g = REGION[map];
  if (map === 0) { const e = x * .866 + z * .5, n = x * .5 - z * .866; return [e * S, -n * S]; }
  const b = bounds[map]; if (!b) return [g.at[0], g.at[1]];
  const u = (x - (b.x0 + b.x1) / 2) / ((b.x1 - b.x0) / 2), v = (z - (b.z0 + b.z1) / 2) / ((b.z1 - b.z0) / 2);
  const e = u * .866 + v * .5, n = u * .5 - v * .866;
  return [g.at[0] + e * g.half[0] * R, g.at[1] - n * g.half[1] * R];
}
const P0 = (x, z) => project(0, x, z);

// sprite widths in the chart (px); the game art is shrunk to these once, with light neutral tint so live grade shapes the mood
const SPRITE_W = {
  bld_relay_station: 100, bld_residential_cottage: 150, bld_watchtower: 109, bld_water_tower: 95, bld_ruined_building: 150, bld_utility_shed: 120, bld_maintenance_depot: 150, bld_checkpoint_booth: 110,
  fol_round_canopy_tree: 89, fol_slim_canopy_tree: 59, fol_wide_branching_tree: 104, fol_young_tree: 65, fol_banyan_tree: 120, fol_dense_bush: 60, fol_low_wide_bush: 60, fol_fern_clump: 54,
  fol_tall_wild_grass: 54, fol_white_wildflower_patch: 54, fol_yellow_flower_patch: 54, fol_cattails: 50,
  rok_01: 130, rok_02: 130, rok_03: 129, rok_05: 130, rok_10: 130, rok_22: 110, rok_40: 110, rok_44: 110, rok_08: 120, rok_14: 120,
};
export const COLORS = { reported: '#9aa7ab', scouted: '#86c2d6', visited: '#e4d9b8', verified: '#edb24d' };
const COL = { R: COLORS.reported, S: COLORS.scouted, V: COLORS.visited, X: COLORS.verified };

const mul = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const h2 = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const vn = (x, y, per) => {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const w = per ? (a => ((a % per) + per) % per) : (a => a);
  const a = h2(w(xi), w(yi)), b = h2(w(xi + 1), w(yi)), c = h2(w(xi), w(yi + 1)), d = h2(w(xi + 1), w(yi + 1));
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
const fbm = (x, y) => vn(x, y) * .6 + vn(x * 2.1 + 7, y * 2.1 + 3) * .3 + vn(x * 4.3 + 1, y * 4.3 + 9) * .1;
const RING = { c: [8, 14], r: [68, 58] }, ringR = (x, y) => Math.hypot((x - RING.c[0]) / RING.r[0], (y - RING.c[1]) / RING.r[1]);
const SHEET = { cx: 0, cy: 0, hx: 15, hy: 13 };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
// world extent & cartographic sector grid
const X0 = -96, X1 = 112, Y0 = -70, Y1 = 100, WW = X1 - X0, WH = Y1 - Y0;
function gridRef(x, y) {
  const col = String.fromCharCode(65 + Math.max(0, Math.min(6, Math.floor((x - X0) / 30))));
  const row = String(1 + Math.max(0, Math.min(5, Math.floor((y - Y0) / 28)))).padStart(2, '0');
  return col + '-' + row;
}
// ---------- routes ----------
const ROUTES = {
  sheetRoad: { pts: [P0(-36, 16.5), P0(36, 16.5)], need: null, kind: 'road' },
  trail: { pts: [P0(-21, 18), P0(-21, 36), REGION[4].at, REGION[1].at], need: 'trail', kind: 'dash' },
  ovRoad: { pts: [P0(32, 22), P0(32, 36), REGION[3].at], need: 'road', kind: 'road2' },
  cityRoute: { pts: [REGION[3].at, [30, 32], REGION[2].at], need: 'city', kind: 'city' },
  wetRoute: { pts: [REGION[1].at, [-21, 50], REGION[5].at], need: 'wet', kind: 'dash' },
  embRoute: { pts: [P0(-11, 15), [-1, 16], REGION[6].at], need: 'embank', kind: 'dash' },
};

export function createMap({ images, bounds, weather, tod = null, env = null }) {
  const WXIN = weather || {}, TODIN = tod || null, ENVIN = env || null;
  const el = document.createElement('div'); el.id = 'chart';
  const cv = document.createElement('canvas'); el.appendChild(cv); const ctx = cv.getContext('2d');
  const view = { x: 0, y: 10, z: 8 }, layers = { old: true, field: true }, on = { select: null, pin: null };

  let IM = null, ground = null, reliefC = null, reliefImg = null, reliefNx = null, reliefNy = null, reliefNz = null;
  let fogC = null, sprites = [], marks = [], placed = [], CUR = null, sel = null, hover = null;
  let W = 0, H = 0, dpr = 1, lastT = 0, groundKey = '', reliefKey = '', cloudBakeKey = '', wxCache = '';
  let layerOld = true, layerField = true, storySettings = null, qualityOverride = null;
  let LOOK = weatherLook(WXIN, TODIN);
  let CENV = readChartEnv({ env: ENVIN, tod: TODIN, wx: WXIN });
  let cloudShC = null, mistC = null, grain = null;
  const drops = [], windLines = [], found = { over: false, city: false, wet: false, emb: false, river: false };
  const perfStats = { lastFrameMs: 0, avgFrameMs: 0, reliefBakes: 0, lastReliefMs: 0 };

  const PLACES = {};
  for (const [id, p] of Object.entries(STORY_PLACES)) {
    PLACES[id] = { n: p.n, p: p.x !== undefined ? P0(p.x, p.z) : REGION[p.map].at, onOldMap: p.onOldMap };
  }

  // ---------- art ----------
  function tint(img, w, col) {
    const c = document.createElement('canvas');
    c.width = w; c.height = Math.max(1, Math.round(w * img.height / img.width));
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
    x.drawImage(img, 0, 0, c.width, c.height);
    if (col) { x.globalCompositeOperation = 'source-atop'; x.fillStyle = `rgba(${col})`; x.fillRect(0, 0, c.width, c.height); }
    return c;
  }
  function loadArt() {
    IM = {};
    // Subtle neutral ink softening so day/dusk/night cartographic grades tint sprites cleanly without pre-baking night darkness
    let tree=0;
    for (const k in SPRITE_W) {
      if (k.endsWith('_tree')) { IM[k]=pine(tree++); continue; }
      IM[k] = tint(images[k], SPRITE_W[k], k.startsWith('bld') ? '34,36,42,.08' : k.startsWith('rok') ? '42,50,58,.18' : '28,44,44,.14');
    }
  }

  const blocks = Array.from({length:6},(_,i)=>cityBlock(i));
  const peaks = Array.from({length:6},(_,i)=>crag(i));

  // ---------- static world ----------
  function segDist(p, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
  }
  function nearRoute(p, w) {
    for (const r of Object.values(ROUTES)) for (let i = 0; i < r.pts.length - 1; i++) if (segDist(p, r.pts[i], r.pts[i + 1]) < w) return true;
    return false;
  }
  function regionOf(x, y) { // ground character at a world point; unvisited areas only show once reached
    // Broken forest margins across every biome, stable at every zoom.
    const edge = (vn(x*.21,y*.21)-.5)*.27 + (vn(x*.49,y*.49)-.5)*.09;
    return {
      sheet: 1 - sm(.57, 1.25, Math.hypot((x - SHEET.cx) / SHEET.hx, (y - SHEET.cy) / SHEET.hy) + edge),
      meadow: 1 - sm(.48, 1.18, edge + dist([x, y], REGION[4].at) / 11),
      silvan: 1 - sm(.48, 1.18, edge + dist([x, y], REGION[1].at) / 18),
      wet: found.wet ? 1 - sm(.48, 1.18, edge + dist([x, y], REGION[5].at) / 10) : 0,
      emb: found.emb ? 1 - sm(.48, 1.18, edge + dist([x, y], REGION[6].at) / 9) : 0,
      over: found.over ? 1 - sm(.48, 1.18, edge + dist([x, y], REGION[3].at) / 8) : 0,
      city: found.city ? 1 - sm(.48, 1.18, edge + dist([x, y], REGION[2].at) / 13) : 0,
    };
  }
  function sampleElev(x, y, rg) {
    const r = ringR(x, y);
    let el = fbm(x * .045 + 11, y * .045 + 3) * .55 + Math.exp(-(((r - 1) / .2) ** 2)) * .92 + Math.max(0, r - 1) * .42;
    el *= 1 - .82 * Math.max(rg.sheet, rg.meadow, rg.wet * .6, rg.emb * .65, rg.over * .25, rg.city, rg.silvan * .5);
    if (found.river) {
      const ry = REGION[1].at[1] + Math.sin(((x - (REGION[1].at[0] - 18)) / 36) * 5) * 2.2 + 1.6;
      const rd = Math.hypot((y - ry) * 1.1, Math.max(0, Math.abs(x - REGION[1].at[0]) - 18));
      el -= Math.max(0, (1 - rd / 3.5) * .14);
    }
    if (found.city && x > 28 && y > 52) {
      const seaD = sm(52, 68, y) * sm(26, 44, x);
      el -= seaD * .25;
    }
    return el;
  }

  // Base terrain albedo + crisp contour lines (baked once per discovery change at PPU=6) + compact normal grid (RPPU=2) for live ENV.key relief shading
  const GPPU = 6, RPPU = 2;
  function buildGround() {
    const w = WW * GPPU, h = WH * GPPU;
    ground = document.createElement('canvas'); ground.width = w; ground.height = h;
    const g = ground.getContext('2d'), img = g.createImageData(w, h), d = img.data;
    const band = new Int16Array(w * h);
    const rgCache = new Array(w * h);
    for (let py = 0; py < h; py++) {
      const y = Y0 + py / GPPU;
      for (let px = 0; px < w; px++) {
        const x = X0 + px / GPPU, i = py * w + px;
        const rg = regionOf(x, y);
        rgCache[i] = rg;
        const el = sampleElev(x, y, rg);
        band[i] = Math.floor(el * 15);
      }
    }
    const mix = (c1, c2, t) => [c1[0] + (c2[0] - c1[0]) * t, c1[1] + (c2[1] - c1[1]) * t, c1[2] + (c2[2] - c1[2]) * t];
    for (let py = 0; py < h; py++) {
      const y = Y0 + py / GPPU;
      for (let px = 0; px < w; px++) {
        const i = py * w + px, x = X0 + px / GPPU, b = band[i], rg = rgCache[i];
        // Clean paper-earth base albedo (dynamic key hillshade is composited separately via reliefC)
        let c = mix([42, 94, 88], [145, 171, 133], Math.min(1, Math.max(0, b / 13)));
        const nz = (h2(px,py) - .5) * 10;
        c = [c[0] + nz, c[1] + nz, c[2] + nz * .85];
        c = mix(c, [200, 170, 111], rg.sheet * .72);
        c = mix(c, [177, 184, 102], rg.meadow * .76);
        c = mix(c, [24, 94, 81], rg.silvan * .62);
        c = mix(c, [76, 98, 114], rg.wet * .72);
        c = mix(c, [148, 140, 106], rg.emb * .74);
        c = mix(c, [120, 126, 128], rg.over * .8);
        c = mix(c, [94, 90, 104], rg.city * .76);
        if (found.city) {
          const bay = sm(54, 60, y + Math.sin(x * .12) * 2.4) * sm(26, 34, x);
          if (bay > .02) c = mix(c, [27, 113, 143], bay * .88);
        }
        const e = (px < w - 1 && band[i + 1] !== b) || (py < h - 1 && band[i + w] !== b);
        if (e) { const idx = b % 4 === 0; c = mix(c, idx ? [228, 232, 212] : [182, 194, 178], idx ? .6 : .28); }
        d[i * 4] = Math.max(0, Math.min(255, c[0]));
        d[i * 4 + 1] = Math.max(0, Math.min(255, c[1]));
        d[i * 4 + 2] = Math.max(0, Math.min(255, c[2]));
        d[i * 4 + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    // Station courtyard paved slab outline right onto ground canvas
    const poly = [P0(-22.5, -9.6), P0(-1.5, -9.6), P0(-1.5, 5.4), P0(-22.5, 5.4)].map(([px2, py2]) => [(px2 - X0) * GPPU, (py2 - Y0) * GPPU]);
    g.fillStyle = 'rgba(156,148,124,.34)'; g.beginPath();
    poly.forEach(([qx, qy], k) => k ? g.lineTo(qx, qy) : g.moveTo(qx, qy)); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(225,216,184,.34)'; g.lineWidth = 1.3; g.stroke();

    // Build compact surface normal field (RPPU=2 -> 416x340) for fast live key-light relief shading
    const rw = WW * RPPU, rh = WH * RPPU;
    const relEl = new Float32Array(rw * rh);
    for (let py = 0; py < rh; py++) {
      const y = Y0 + py / RPPU;
      for (let px = 0; px < rw; px++) {
        const x = X0 + px / RPPU;
        relEl[py * rw + px] = sampleElev(x, y, regionOf(x, y));
      }
    }
    reliefNx = new Float32Array(rw * rh);
    reliefNy = new Float32Array(rw * rh);
    reliefNz = new Float32Array(rw * rh);
    for (let py = 0; py < rh; py++) {
      for (let px = 0; px < rw; px++) {
        const i = py * rw + px;
        const gx = (px > 0 && px < rw - 1) ? (relEl[i - 1] - relEl[i + 1]) * 5.2 : 0;
        const gy = (py > 0 && py < rh - 1) ? (relEl[i - rw] - relEl[i + rw]) * 5.2 : 0;
        const len = Math.hypot(gx, gy, 1);
        reliefNx[i] = gx / len;
        reliefNy[i] = gy / len;
        reliefNz[i] = 1 / len;
      }
    }
    if (!reliefC) {
      reliefC = document.createElement('canvas');
      reliefC.width = rw; reliefC.height = rh;
      reliefImg = reliefC.getContext('2d').createImageData(rw, rh);
    }
    reliefKey = '';
  }

  // Re-bakes only when ENV.key direction or lighting weight shifts noticeably (0 ms steady-state cost)
  function updateRelief(E) {
    if (!reliefC || !reliefNx) return;
    const [kx, ky, kz] = E.key.chartDir;
    const rk = `${groundKey}|${E.key.body}|${Math.round(kx * 24)}|${Math.round(ky * 24)}|${Math.round(kz * 24)}|${Math.round(E.key.intensity * 14)}|${Math.round(E.key.shadowStrength * 14)}|${Math.round(E.weights.daylight * 10)}|${Math.round(E.weights.twilight * 10)}|${Math.round(E.moon.illum * 10)}`;
    if (rk === reliefKey) return;
    reliefKey = rk;

    const t0 = performance.now();
    const rw = reliefC.width, rh = reliefC.height, d = reliefImg.data;
    const dl = E.weights.daylight, tw = E.weights.twilight, ng = E.weights.night;
    const kStr = (0.35 + E.key.intensity * 0.85) * (0.45 + E.key.shadowStrength * 0.75);
    // Warm sunlit / amber dusk / cool silver moonlit highlight tint
    const hiR = 250 * dl + 255 * tw * 0.95 + (165 + 55 * E.moon.illum) * ng;
    const hiG = 236 * dl + 186 * tw * 0.95 + (192 + 44 * E.moon.illum) * ng;
    const hiB = 198 * dl + 116 * tw * 0.95 + (232 + 22 * E.moon.illum) * ng;
    const wSum = Math.max(0.001, dl + tw * 0.95 + ng);
    const lR = hiR / wSum, lG = hiG / wSum, lB = hiB / wSum;
    // Shadow tint (cool slate-umber in day, violet-umber at dusk, deep navy at night)
    const shR = (66 * dl + 48 * tw + 18 * ng) / wSum;
    const shG = (74 * dl + 42 * tw + 30 * ng) / wSum;
    const shB = (86 * dl + 64 * tw + 56 * ng) / wSum;

    const n = rw * rh;
    for (let i = 0; i < n; i++) {
      const ndotl = reliefNx[i] * kx + reliefNy[i] * ky + reliefNz[i] * kz;
      const diff = (ndotl - kz) * 2.1 * kStr;
      let r = 128, g = 128, b = 128;
      if (diff >= 0) {
        const t = Math.min(1, diff * 1.15);
        r = 128 + (lR - 128) * t;
        g = 128 + (lG - 128) * t;
        b = 128 + (lB - 128) * t;
      } else {
        const t = Math.min(1, -diff * 1.35);
        r = 128 + (shR - 128) * t;
        g = 128 + (shG - 128) * t;
        b = 128 + (shB - 128) * t;
      }
      const p = i * 4;
      d[p] = r; d[p + 1] = g; d[p + 2] = b; d[p + 3] = 255;
    }
    reliefC.getContext('2d').putImageData(reliefImg, 0, 0);
    perfStats.reliefBakes++;
    perfStats.lastReliefMs = +(performance.now() - t0).toFixed(2);
  }

  function buildSprites() {
    const R = mul(0x51A7), pick = a => a[R() * a.length | 0]; sprites = [];
    const add = (k, x, y, hh, o = {}) => {
      const im = o.ring ? pick(peaks) : o.city && k==='bld_ruined_building' ? pick(blocks) : IM[k];
      sprites.push({ k, im, x, y, h: hh, w: hh * im.width / im.height, ...o });
    };
    // mountain ring (the old sheet's wilderness wall)
    const rocks = ['rok_01', 'rok_02', 'rok_03', 'rok_05', 'rok_10', 'rok_08', 'rok_14'];
    for (let i = 0; i < 85; i++) {
      const a = i / 85 * 6.283 + (R() - .5) * .06, rr = 1 + Math.sin(a*7)*.046 + (R() - .5) * .18;
      add(pick(rocks), RING.c[0] + Math.cos(a) * RING.r[0] * rr, RING.c[1] + Math.sin(a) * RING.r[1] * rr, 6 + R() * 6, { ring: 1, sh: 1 });
    }
    for (let i = 0; i < 46; i++) {
      const a = R() * 6.283, rr = 1.12 + R() * .2;
      add(pick(rocks), RING.c[0] + Math.cos(a) * RING.r[0] * rr, RING.c[1] + Math.sin(a) * RING.r[1] * rr, 4 + R() * 6, { ring: 1, sh: 1 });
    }
    // forest
    const trees = ['fol_round_canopy_tree', 'fol_slim_canopy_tree', 'fol_wide_branching_tree', 'fol_young_tree'];
    let tries = 0, n = 0;
    while (n < 760 && tries < 20000) {
      tries++; const x = X0 + 6 + R() * (WW - 12), y = Y0 + 6 + R() * (WH - 12), r = ringR(x, y); if (r > 1.34) continue;
      const dens = fbm(x * .07 + 30, y * .07 + 9); if (R() > (r > 1.04 ? .12 : .2 + dens * .95)) continue;
      const rg = regionOf(x, y); if (rg.sheet > .05 || rg.over > .05 || rg.city > .04 || rg.meadow > .35 || nearRoute([x, y], 2.6)) continue;
      if (r > .9 && r < 1.06 && R() < .7) continue;
      const sil = rg.silvan > .15;
      add(sil && R() < .15 ? 'fol_banyan_tree' : pick(trees), x, y, sil ? 5.5 + R() * 3.4 : 3.1 + R() * 2.2, { tree: 1, sway: R() * 6.28, sil }); n++;
      if (R() < .3) add(pick(['fol_dense_bush', 'fol_low_wide_bush', 'fol_fern_clump']), x + (R() - .5) * 3, y + (R() - .5) * 3, 1.2 + R() * .8, { small: 1 });
    }
    // meadow
    for (let i = 0; i < 70; i++) {
      const a = R() * 6.283, rr = Math.sqrt(R()) * 11, x = REGION[4].at[0] + Math.cos(a) * rr, y = REGION[4].at[1] + Math.sin(a) * rr;
      if (nearRoute([x, y], 1.2)) continue;
      add(pick(['fol_tall_wild_grass', 'fol_white_wildflower_patch', 'fol_yellow_flower_patch']), x, y, 1 + R() * .8, { small: 1, meadow: 1 });
    }
    for (let i = 0; i < 4; i++) add(pick(trees), REGION[4].at[0] + (R() - .5) * 20, REGION[4].at[1] + (R() - .5) * 20, 3.6 + R() * 2, { tree: 1, sway: R() * 6.28 });
    // overlook: broken ground + a few cliff rocks
    for (let i = 0; i < 9; i++) { const a = R() * 6.283, rr = 5 + R() * 3.5; add(pick(rocks), REGION[3].at[0] + Math.cos(a) * rr, REGION[3].at[1] + Math.sin(a) * rr, 2.4 + R() * 3.2, { sh: 1, over: 1 }); }
    // river reeds in Silvan
    for (let i = 0; i < 16; i++) { const t = i / 15, x = REGION[1].at[0] - 17 + t * 34, y = REGION[1].at[1] + Math.sin(t * 5) * 2.2 + 1.6; add('fol_cattails', x + R() - .5, y + (R() - .5) * 1.2, 1.1, { small: 1, sil: 1, river: 1 }); }
    // THE STATION (exact BLD coordinates matching src/station/main.js)
    const st = P0(-14, -14);
    add('bld_relay_station', st[0], st[1] + 3, 21, { id: 'station', glow: 'red' });
    add('bld_utility_shed', ...P0(0, -16), 6.4);
    add('bld_maintenance_depot', ...P0(-33, -8), 8.6);
    add('bld_water_tower', ...P0(9, -30), 12.5);
    add('bld_watchtower', ...P0(-27, 6), 10.5);
    add('bld_checkpoint_booth', ...P0(-11.5, 9.9), 5.2);
    add('bld_residential_cottage', ...P0(15, -3), 7.4, { id: 'cottage', glow: 'warm' });
    add('bld_ruined_building', ...P0(31, -14), 8.2);
    // barriers
    for (const id of ['block_w', 'block_e']) { const p = PLACES[id].p; for (let i = 0; i < 5; i++) add(pick(rocks), p[0] + (R() - .5) * 3.2, p[1] + (R() - .5) * 3.2, 2.6 + R() * 2.2, { sh: 1, barrier: id }); }
    // city (only revealed at stage 2): ruined blocks
    const cp = REGION[2].at;
    for (let gx = -10; gx <= 10; gx += 5) for (let gy = -8; gy <= 8; gy += 4.6) {
      if (R() < .22) continue;
      add(R() < .8 ? 'bld_ruined_building' : 'bld_utility_shed', cp[0] + gx + (R() - .5) * 2, cp[1] + gy + (R() - .5) * 1.4, 4.4 + R() * 5.8, { city: 1, tall: R() < .2 });
    }
    add('bld_water_tower', cp[0] + 8, cp[1] - 12, 11, { city: 1 });
    // unfound ground still reads as wilderness until discovered
    const V = mul(0x7EE5);
    for (const [key, id, rad, count] of [['hideCity', 2, 14, 90], ['hideOver', 3, 9, 34]]) {
      for (let i = 0; i < count; i++) {
        const a = V() * 6.283, rr = Math.sqrt(V()) * rad, x = REGION[id].at[0] + Math.cos(a) * rr, y = REGION[id].at[1] + Math.sin(a) * rr;
        if (nearRoute([x, y], 1.4)) continue;
        add(trees[V() * trees.length | 0], x, y, 3.1 + V() * 2.2, { tree: 1, sway: V() * 6.28, [key]: 1 });
      }
    }
    sprites.sort((a, b) => a.y - b.y);
  }

  // ---------- fog of knowledge (unchanged logic; low res, upscaled smooth) ----------
  function buildFog() {
    const PPU = 2, w = WW * PPU | 0, h = WH * PPU | 0;
    fogC = document.createElement('canvas'); fogC.width = w; fogC.height = h;
    const g = fogC.getContext('2d'), img = g.createImageData(w, h), d = img.data;
    const holes = CUR.fog.map(([id, r]) => { const o = CUR.off[id] || [0, 0], p = PLACES[id].p; return [[p[0] + o[0], p[1] + o[1]], r]; });
    if (found.wet) holes.push([REGION[5].at, 14]);
    if (found.emb) holes.push([REGION[6].at, 13]);
    for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
      const x = X0 + px / PPU, y = Y0 + py / PPU, r = ringR(x, y);
      let a = .20 + .65 * sm(.92, 1.3, r), hole = 0;
      for (const [p, rr] of holes) hole = Math.max(hole, 1 - sm(rr * .55, rr, Math.hypot(x - p[0], y - p[1])));
      a = a * (1 - hole * .92);
      const i = (py * w + px) * 4; d[i] = 11; d[i + 1] = 33; d[i + 2] = 43; d[i + 3] = a * 255;
    }
    g.putImageData(img, 0, 0);
  }

  // ---------- cloud shadow & grain textures ----------
  function bakeCloudShadow(E) {
    const covQ = Math.round(E.cloud.coverage * 12);
    const oct = E.quality.tier === 0 ? 1 : 3;
    const ck = `${covQ}|${oct}|${E.cloud.densityFn ? 'env' : 'fbm'}`;
    if (ck === cloudBakeKey && cloudShC) return;
    cloudBakeKey = ck;
    if (!cloudShC) { cloudShC = document.createElement('canvas'); cloudShC.width = cloudShC.height = 192; }
    const g = cloudShC.getContext('2d'), im = g.createImageData(192, 192), d = im.data;
    const fn = E.cloud.densityFn;
    for (let y = 0; y < 192; y++) {
      for (let x = 0; x < 192; x++) {
        const u = x / 24, v = y / 24;
        const dens = fn ? Math.max(0, Math.min(1, fn(u, v, 0))) : fallbackCloudDensity(u, v, 0, Math.max(0.28, E.cloud.coverage), oct);
        const i = (y * 192 + x) * 4;
        // Cool dark slate cloud-shadow mask
        d[i] = 14; d[i + 1] = 24; d[i + 2] = 42; d[i + 3] = Math.round(dens * 215);
      }
    }
    g.putImageData(im, 0, 0);
  }

  function makeTex() {
    mistC = document.createElement('canvas'); mistC.width = mistC.height = 192;
    let g = mistC.getContext('2d'), im = g.createImageData(192, 192);
    for (let y = 0; y < 192; y++) for (let x = 0; x < 192; x++) {
      const n = vn(x / 24, y / 24, 8) * .55 + vn(x / 12 + 3, y / 12 + 5, 16) * .3 + vn(x / 6 + 9, y / 6 + 1, 32) * .15;
      const a = sm(.42, .80, n), i = (y * 192 + x) * 4;
      im.data[i] = 188; im.data[i + 1] = 204; im.data[i + 2] = 212; im.data[i + 3] = a * 180;
    }
    g.putImageData(im, 0, 0);

    grain = document.createElement('canvas'); grain.width = grain.height = 256;
    g = grain.getContext('2d'); im = g.createImageData(256, 256);
    for (let i = 0; i < 256 * 256; i++) {
      const v = Math.random() * 255;
      im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255;
    }
    g.putImageData(im, 0, 0);
  }

  // ---------- drawing ----------
  const tf = (x, y) => [(x - view.x) * view.z + W / 2, (y - view.y) * view.z + H / 2];
  function path(pts) { ctx.beginPath(); pts.forEach((p, i) => { const q = tf(p[0], p[1]); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); }
  function smooth(pts) {
    ctx.beginPath(); let q = pts.map(p => tf(p[0], p[1])); ctx.moveTo(q[0][0], q[0][1]);
    for (let i = 1; i < q.length - 1; i++) { const mx = (q[i][0] + q[i + 1][0]) / 2, my = (q[i][1] + q[i + 1][1]) / 2; ctx.quadraticCurveTo(q[i][0], q[i][1], mx, my); }
    ctx.lineTo(q[q.length - 1][0], q[q.length - 1][1]);
  }

  function headerHeight() {
    const hdr = document.querySelector('#sui.s-map header');
    return hdr ? Math.max(44, Math.ceil(hdr.getBoundingClientRect().bottom + 4)) : 52;
  }

  function drawGrid(E, hdrH) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,240,194,.32)';
    ctx.lineWidth = 1; ctx.setLineDash([3, 9]);
    for (let c = 0; c <= 7; c++) { const x = X0 + c * 30, sx = tf(x, Y0)[0]; if (sx < -20 || sx > W + 20) continue; ctx.beginPath(); ctx.moveTo(sx, hdrH); ctx.lineTo(sx, H); ctx.stroke(); }
    for (let r = 0; r <= 6; r++) { const y = Y0 + r * 28, sy = tf(X0, y)[1]; if (sy < hdrH || sy > H + 20) continue; ctx.beginPath(); ctx.moveTo(0, sy); ctx.lineTo(W, sy); ctx.stroke(); }
    ctx.setLineDash([]);
    if (view.z >= 5) {
      ctx.font = '700 9px Silk,monospace';
      ctx.fillStyle = '#ffebbe';
      ctx.textAlign = 'center';
      for (let c = 0; c < 7; c++) { const x = X0 + c * 30 + 15, sx = tf(x, 0)[0]; if (sx > 48 && sx < W - 48) ctx.fillText(String.fromCharCode(65 + c), sx, hdrH + 13); }
      ctx.textAlign = 'left';
      for (let r = 0; r < 6; r++) { const y = Y0 + r * 28 + 14, sy = tf(0, y)[1]; if (sy > hdrH + 26 && sy < H - 70) ctx.fillText(String(r + 1).padStart(2, '0'), 10, sy); }
    }
    ctx.restore();
  }

  function drawRoutes(t, E) {
    const dl = E.weights.daylight;
    for (const [k, r] of Object.entries(ROUTES)) {
      const RT = k === 'wetRoute' ? { show: found.wet, known: found.wet } : k === 'embRoute' ? { show: found.emb, known: found.emb } : CUR.routes[k];
      if (!RT || !RT.show) continue;
      const known = RT.known;
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (r.kind === 'road' || r.kind === 'road2') {
        smooth(r.pts);
        ctx.strokeStyle = dl > .5 ? 'rgba(42,32,20,.58)' : 'rgba(22,20,16,.62)'; ctx.lineWidth = 1.85 * view.z; ctx.stroke();
        ctx.strokeStyle = dl > .5 ? '#cbbd94' : '#9c9272'; ctx.lineWidth = 1.2 * view.z; ctx.stroke();
        ctx.strokeStyle = dl > .5 ? 'rgba(248,238,208,.55)' : 'rgba(224,214,182,.42)'; ctx.lineWidth = .32 * view.z; ctx.setLineDash([2.2 * view.z, 1.6 * view.z]); ctx.stroke(); ctx.setLineDash([]);
      } else {
        smooth(r.pts);
        ctx.strokeStyle='#162c34'; ctx.lineWidth=Math.max(4,.66*view.z); ctx.stroke();
        ctx.strokeStyle = r.kind === 'city' ? (known ? '#e3a84e' : '#8fb3c4') : '#ffce77';
        ctx.lineWidth = Math.max(1.5, .26 * view.z);
        if (!known || r.kind === 'dash') ctx.setLineDash([.9 * view.z, .7 * view.z]);
        if (r.kind === 'city' && known && E.quality.enableBloom) { ctx.shadowColor = '#e3a84e'; ctx.shadowBlur = 8; }
        ctx.stroke(); ctx.setLineDash([]); ctx.shadowBlur = 0;
      }
    }
  }

  function drawSprite(s, t, E) {
    const im = s.im, [sx, sy] = tf(s.x, s.y), hp = s.h * view.z, wp = s.w * view.z;
    if (sx < -wp || sx > W + wp || sy < -20 || sy > H + hp + 20) return;
    let a = 1;
    if (s.city && CUR.city !== 'ruins') return;
    if (s.over && !found.over) return; if (s.hideCity && found.city) return; if (s.hideOver && found.over) return;
    if (s.river && !CUR.river) return;
    if (s.tall) a = .95;

    // Directional ground shadow driven by ENV.key (length & angle follow real sun/moon)
    if (s.tree || s.sh || s.id || s.city) {
      const [kx, ky, kz] = E.key.chartDir;
      const shStr = E.key.shadowStrength * (1 - E.wx.rain * 0.45);
      const lenMul = Math.min(1.85, 0.35 / Math.max(0.18, kz));
      const ox = -kx * wp * 0.24 * lenMul * (0.3 + 0.7 * shStr);
      const oy = -ky * hp * 0.12 * lenMul * (0.3 + 0.7 * shStr);
      const shA = (0.14 + 0.26 * shStr) * (E.key.body === 'moon' ? 0.78 : 1);
      ctx.fillStyle = E.key.body === 'moon' ? `rgba(6,12,24,${shA.toFixed(3)})` : `rgba(12,14,16,${shA.toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(sx + ox, sy + oy * 0.6, wp * (0.34 + 0.08 * shStr), Math.max(2, hp * (0.065 + 0.025 * shStr)), Math.atan2(oy, ox) * 0.25, 0, 6.283);
      ctx.fill();
    }
    ctx.globalAlpha = a;
    let dx = 0;
    if (s.tree) {
      const windPush = Math.min(2.6, 0.5 + E.wind.speed * 0.55);
      dx = Math.sin(t * (.00085 + E.wind.speed * .00025) + s.sway) * wp * .011 * windPush;
    }
    ctx.drawImage(im, sx - wp / 2 + dx, sy - hp, wp, hp);
    ctx.globalAlpha = 1;
  }

  // Cheap bloom-like soft glow on lamps & beacons (dropped cleanly at quality tier 0)
  function drawGlows(t, E) {
    if (!E.quality.enableBloom) return;
    const k = E.weights.lampGlow;
    if (k < 0.06) return;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const pulse = .62 + .38 * Math.sin(t * .0032);
    const radial = (x, y, r, col, a) => {
      if (x < -r || x > W + r || y < -r || y > H + r || a <= 0.005) return;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${col},${a.toFixed(3)})`);
      g.addColorStop(0.35, `rgba(${col},${(a * 0.42).toFixed(3)})`);
      g.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    };

    if (layerOld) {
      // Relay tower crimson beacon (inner hot dot + outer soft bloom)
      const st = P0(-14, -14), [sx, sy] = tf(st[0], st[1] + 3);
      const by = sy - 21 * view.z * .92;
      radial(sx, by, Math.max(10, view.z * 2.1), '255,90,64', 0.72 * pulse * k);
      radial(sx, by, Math.max(24, view.z * 5.6), '255,48,36', 0.34 * pulse * k);

      // Operator's cottage warm window/porch bloom
      const cot = P0(15, -3), [cx, cy] = tf(cot[0], cot[1]);
      radial(cx, cy - view.z * 2.5, Math.max(16, view.z * 5.8), '255,184,84', 0.44 * k);

      // Watchtower, checkpoint booth, utility shed & depot subtle warm compound lamps
      for (const [wx0, wz0, rad, str] of [[-27, 6, 4.2, .30], [-11.5, 9.9, 3.6, .34], [0, -16, 3.4, .22], [-33, -8, 4.0, .24]]) {
        const p = P0(wx0, wz0), [lx, ly] = tf(p[0], p[1]);
        radial(lx, ly - view.z * 1.8, Math.max(10, view.z * rad), '255,176,82', str * k);
      }
    }

    // Distant ruined city sodium/beacon lights when city is revealed
    if (CUR && CUR.city === 'ruins') {
      const cp = REGION[2].at;
      const flicker = 0.85 + 0.15 * Math.sin(t * 0.0055);
      for (const [dx, dy, col, rad, str] of [
        [-4, -2, '255,168,72', 4.6, .32],
        [5, 3, '255,152,64', 4.2, .26],
        [8, -11, '255,78,54', 3.4, .36 * pulse],
        [-7, 5, '168,208,236', 3.6, .18],
      ]) {
        const [lx, ly] = tf(cp[0] + dx, cp[1] + dy);
        radial(lx, ly, Math.max(12, view.z * rad), col, str * k * flicker);
      }
    }
    ctx.restore();
  }

  function drawZones(t, E) {
    const dl = E.weights.daylight;
    ctx.lineWidth = 1.4;
    // reported / scouted regions are only ever ringed, never filled
    for (const m of marks) {
      if (m.id === 'me' || m.k === 'pin') continue;
      if (!['city', 'silvan', 'overlook', 'meadow'].includes(m.id)) continue;
      if (m.k === 'R' || m.k === 'S') {
        const rx = ({ city: 11, silvan: 14, overlook: 6, meadow: 10 })[m.id], [x, y] = tf(m.x, m.y);
        ctx.strokeStyle = COL[m.k]; ctx.setLineDash([6, 5]); ctx.lineDashOffset = -t * .01;
        ctx.beginPath(); ctx.ellipse(x, y, rx * view.z, rx * .82 * view.z, 0, 0, 6.283); ctx.stroke();
        ctx.setLineDash([]); ctx.lineDashOffset = 0;
      }
    }
    // compound perimeter fence & internal footpaths between buildings
    if (layerOld) {
      const fence = [P0(-41.5, -35.5), P0(20.5, -35.5), P0(20.5, 11.8), P0(-41.5, 11.8)];
      path([...fence, fence[0]]);
      ctx.strokeStyle = dl > .5 ? 'rgba(92,78,52,.36)' : 'rgba(205,194,160,.26)';
      ctx.lineWidth = 1.2; ctx.setLineDash([4, 4]); ctx.stroke(); ctx.setLineDash([]);
      const walks = [[P0(-14, -14), P0(0, -16), P0(9, -30)], [P0(-14, -14), P0(-33, -8), P0(-27, 6)], [P0(-11.5, 9.9), P0(-14, -14)], [P0(0, -16), P0(15, -3), P0(31, -14)]];
      ctx.strokeStyle = dl > .5 ? 'rgba(130,114,82,.45)' : 'rgba(176,162,126,.38)';
      ctx.lineWidth = Math.max(1, .2 * view.z);
      for (const w of walks) { path(w); ctx.stroke(); }
      ctx.lineWidth = 1.4;
    }
    // Silvan river + 3 wooden bridges
    if (CUR.river) {
      const rAt = u2 => [REGION[1].at[0] - 18 + u2 * 36, REGION[1].at[1] + Math.sin(u2 * 5) * 2.2 + 1.6];
      const pts = []; for (let i = 0; i <= 16; i++) pts.push(rAt(i / 16));
      smooth(pts); ctx.strokeStyle = dl > .5 ? 'rgba(72,134,166,.86)' : 'rgba(96,148,180,.78)';
      ctx.lineWidth = .95 * view.z; ctx.lineCap = 'round'; ctx.stroke();
      for (const bu of [.24, .50, .76]) {
        const p = rAt(bu), p2 = rAt(bu + .02), dx = p2[0] - p[0], dy = p2[1] - p[1], len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len, ny = dx / len, [bx, by] = tf(p[0], p[1]), bw = 1.55 * view.z, bl = .7 * view.z;
        ctx.save(); ctx.translate(bx, by); ctx.rotate(Math.atan2(ny, nx));
        ctx.fillStyle = '#8c6f4a'; ctx.strokeStyle = '#231810'; ctx.lineWidth = 1;
        ctx.fillRect(-bw, -bl * .5, bw * 2, bl); ctx.strokeRect(-bw, -bl * .5, bw * 2, bl);
        ctx.restore();
      }
    }
    // Overlook cliff escarpment hachures
    if (found.over) {
      const oc = REGION[3].at; ctx.strokeStyle = dl > .5 ? 'rgba(72,62,46,.52)' : 'rgba(216,207,174,.48)'; ctx.lineWidth = 1.2;
      const arc = []; for (let i = 0; i <= 10; i++) { const a = -.4 + i * .17; arc.push([oc[0] + Math.cos(a) * 6.5, oc[1] + Math.sin(a) * 5.5 + 2.5]); }
      path(arc); ctx.stroke();
      for (let i = 1; i < arc.length; i++) { const p = arc[i], dx = p[0] - oc[0], dy = p[1] - (oc[1] + 2), l = Math.hypot(dx, dy) || 1; path([p, [p[0] + dx / l * 1.8, p[1] + dy / l * 1.8]]); ctx.stroke(); }
    }
    // City coastline & coastal pier
    if (CUR.city === 'ruins') {
      const coastPts = [[25, 57], [33, 55], [41, 57.5], [51, 54.5], [62, 56.5]];
      smooth(coastPts); ctx.strokeStyle = 'rgba(148,192,216,.55)'; ctx.lineWidth = Math.max(1.5, .35 * view.z); ctx.stroke();
      for(let row=0;row<7;row++){
        for(let col=0;col<8;col++){
          const [x,y]=tf(34+col*3+h2(row,col)*2,59+row*1.6+Math.sin(col));
          ctx.fillStyle=row%2?'#aee4da99':'#aee4da55';
          ctx.fillRect(x,y,(.3+h2(col,row))*view.z,Math.max(1,view.z*.16));
        }
      }
      const [px0, py0] = tf(41, 57), [px1, py1] = tf(46, 66);
      ctx.strokeStyle = '#9a825c'; ctx.lineWidth = Math.max(2, .5 * view.z); ctx.beginPath(); ctx.moveTo(px0, py0); ctx.lineTo(px1, py1); ctx.stroke();
      ctx.strokeStyle = '#241b12'; ctx.lineWidth = 1; ctx.stroke();
    }
  }

  function drawElevationSpots(E, placedBoxes) {
    if (view.z < 11) return;
    const spots = [[0, -42, '412m Ridge'], [P0(-14, -14)[0] + 9, P0(-14, -14)[1] - 6, '284m']];
    if (CUR.river) spots.push([REGION[1].at[0] - 12, REGION[1].at[1] - 7, '190m River']);
    if (CUR.city === 'ruins') spots.push([47, 62, '14m Coast']);
    ctx.save();
    ctx.font = '700 9px Silk,monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = E.weights.daylight > .5 ? 'rgba(54,44,30,.58)' : 'rgba(214,222,228,.48)';
    for (const [sx0, sy0, lbl] of spots) {
      const [sx, sy] = tf(sx0, sy0);
      const tw = ctx.measureText('▲ ' + lbl).width + 6;
      const hit = placedBoxes.some(b => sx < b[0] + b[2] + 4 && sx + tw > b[0] - 4 && sy - 7 < b[1] + b[3] + 4 && sy + 7 > b[1] - 4);
      if (!hit) ctx.fillText('▲ ' + lbl, sx, sy);
    }
    ctx.restore();
  }

  // ---------- drifting cloud shadows & mist (driven by ENV.cloud & ENV.wind) ----------
  function drawCloudShadows(t, E) {
    bakeCloudShadow(E);
    const cov = E.cloud.coverage;
    const layersN = E.quality.cloudLayers;
    // Project wind direction onto chart axes
    const wxC = E.cloud.dirx * 0.866 + E.cloud.dirz * 0.5;
    const wyC = -(E.cloud.dirx * 0.5 - E.cloud.dirz * 0.866);
    const spBase = E.cloud.speed * 0.018;

    // 1. Real darkened drifting cloud shadows across terrain
    const shStrength = cov * (0.20 + 0.52 * E.key.intensity) * (1 - E.wx.black * 0.35);
    if (shStrength > 0.025 && cloudShC) {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      const specs = layersN === 1
        ? [[0, 1.0, 0.52, 2.6]]
        : [[0, 1.0, 0.44, 2.4], [1, 0.62, 0.30, 3.6]];
      for (const [idx, spMul, alMul, sc] of specs) {
        const w = 192 * sc * Math.max(0.75, Math.min(1.6, view.z / 8));
        const ox = ((-view.x * view.z * (0.55 + idx * 0.2) + t * spBase * spMul * wxC * 28) % w + w) % w;
        const oy = ((-view.y * view.z * (0.55 + idx * 0.2) + t * spBase * spMul * wyC * 28) % w + w) % w;
        ctx.globalAlpha = Math.min(0.68, shStrength * alMul);
        for (let x = -w + ox; x < W + w; x += w) {
          for (let y = -w + oy; y < H + w; y += w) {
            ctx.drawImage(cloudShC, x, y, w, w);
          }
        }
      }
      ctx.restore();
    }

    // 2. Subtle high-altitude mist veil when misty/foggy
    const mistA = Math.min(0.45, E.wx.mist * 0.32 + E.wx.fog * 0.18);
    if (mistA > 0.03 && mistC) {
      ctx.save();
      const w = 440;
      const ox = ((-view.x * view.z * .25 + t * spBase * wxC * 16) % w + w) % w;
      const oy = ((-view.y * view.z * .25 + t * spBase * wyC * 16) % w + w) % w;
      ctx.globalAlpha = mistA * (0.55 + 0.45 * (1 - E.weights.daylight * 0.35));
      for (let x = -w + ox; x < W + w; x += w) {
        for (let y = -w + oy; y < H + w; y += w) {
          ctx.drawImage(mistC, x, y, w, w);
        }
      }
      ctx.restore();
    }
  }

  // ---------- weather over the chart (ENV.wx & ENV.wind) ----------
  function drawWeather(dt, E) {
    const dl = E.weights.daylight, wx = E.wx;
    // Overcast / storm atmospheric dim
    const dimA = Math.min(0.46, E.weights.wxDim * (0.52 + (1 - dl) * 0.42));
    if (dimA > 0.015) {
      const dr = wx.black > 0.3 ? 16 : Math.round(18 + dl * 48);
      const dg = wx.black > 0.3 ? 14 : Math.round(28 + dl * 54);
      const db = wx.black > 0.3 ? 28 : Math.round(46 + dl * 62);
      ctx.fillStyle = `rgba(${dr},${dg},${db},${dimA.toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
    }
    if (wx.wet > 0.02) {
      ctx.fillStyle = `rgba(62,96,124,${(wx.wet * (0.05 + (1 - dl) * 0.04)).toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
    }
    // Rain streaks driven by ENV.wx.rain & ENV.wind
    const cap = E.quality.tier === 0 ? 75 : 240;
    const n = Math.min(cap, Math.round(wx.rain * cap));
    if (n > 0 && drops.length) {
      const slant = Math.min(0.65, 0.09 + E.wind.speed * 0.11 + E.wind.gust * 0.14);
      ctx.strokeStyle = wx.black > 0.3
        ? 'rgba(32,36,54,.55)'
        : dl > 0.5 ? 'rgba(218,232,244,.34)' : 'rgba(176,204,228,.40)';
      ctx.lineWidth = wx.storm > 0.4 ? 1.25 : 1;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const d = drops[i];
        const spd = d.v * (1 + wx.storm * 0.45);
        d.y += spd * dt; d.x += spd * dt * slant;
        if (d.y > H + 24) { d.y = -24; d.x = Math.random() * (W + 260) - 160; }
        if (d.x > W + 120) d.x -= W + 220;
        const len = d.l * (1 + wx.storm * 0.5);
        ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + len * slant, d.y + len);
      }
      ctx.stroke();
    }
    // Storm wind-gust streaks across chart
    if (wx.storm > 0.35 && E.quality.tier > 0 && windLines.length) {
      const wn = Math.round(wx.storm * windLines.length);
      ctx.strokeStyle = dl > 0.5 ? 'rgba(232,238,242,.14)' : 'rgba(170,200,226,.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < wn; i++) {
        const w = windLines[i];
        w.x += w.v * (1 + E.wind.gust * 0.8) * dt;
        w.y += w.v * 0.24 * dt;
        if (w.x > W + 120 || w.y > H + 60) { w.x = -120 - Math.random() * 140; w.y = Math.random() * H; }
        ctx.moveTo(w.x, w.y); ctx.lineTo(w.x + w.l, w.y + w.l * 0.24);
      }
      ctx.stroke();
    }
    // Lightning flash
    if (wx.flash > 0.01) {
      ctx.fillStyle = `rgba(212,228,255,${(wx.flash * 0.42).toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  // ---------- marks & decluttered hierarchy ----------
  function glyph(m, gx, gy, c, sz = 1) {
    ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = 1.8; ctx.setLineDash([]);
    if (m.k === 'R') { ctx.font = `700 ${Math.round(13 * sz)}px Pix,monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', gx, gy + 1); }
    else if (m.k === 'S') { ctx.setLineDash([2, 2]); ctx.beginPath(); ctx.arc(gx, gy, 4.4 * sz, 0, 6.283); ctx.stroke(); ctx.setLineDash([]); }
    else if (m.k === 'V') { ctx.beginPath(); ctx.arc(gx, gy, 4 * sz, 0, 6.283); ctx.fill(); }
    else if (m.k === 'X') { ctx.beginPath(); ctx.moveTo(gx - 4.5 * sz, gy); ctx.lineTo(gx - 1.2 * sz, gy + 3.5 * sz); ctx.lineTo(gx + 4.8 * sz, gy - 4.2 * sz); ctx.stroke(); }
    else if (m.k === 'me') { ctx.beginPath(); ctx.moveTo(gx, gy - 5 * sz); ctx.lineTo(gx + 4.8 * sz, gy + 4 * sz); ctx.lineTo(gx - 4.8 * sz, gy + 4 * sz); ctx.closePath(); ctx.fill(); }
    else { ctx.beginPath(); ctx.moveTo(gx, gy - 4.6 * sz); ctx.lineTo(gx + 4.6 * sz, gy); ctx.lineTo(gx, gy + 4.6 * sz); ctx.lineTo(gx - 4.6 * sz, gy); ctx.closePath(); ctx.fill(); }
  }

  function drawPlacedMark(pl, t, E) {
    const m = pl.m, [bx, by, bw, bh] = pl.box;
    const isSel = sel === m.id, isHov = hover === m.id;
    const dl = E.weights.daylight;
    const c = m.k === 'me' ? '#7be88c' : m.k === 'pin' ? '#df9ef0' : COL[m.k];
    const ax = pl.anchorX, ay = pl.anchorY;

    // Anchor pip & subtle pulsing ring for "You"
    if (m.k === 'me') {
      const pulse = 0.5 + 0.5 * Math.sin(t * 0.0045);
      ctx.strokeStyle = `rgba(123,232,140,${(0.28 + 0.35 * pulse).toFixed(2)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(ax, ay, 7 + pulse * 5, 0, 6.283); ctx.stroke();
    }

    // Leader line from box closest edge to anchor point
    if (pl.stem) {
      const cx = Math.max(bx, Math.min(bx + bw, ax));
      const cy = Math.max(by, Math.min(by + bh, ay));
      ctx.strokeStyle = c; ctx.lineWidth = isSel ? 2 : 1.4;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ax, ay); ctx.stroke();
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.arc(ax, ay, m.k === 'me' ? 3.2 : 2.5, 0, 6.283); ctx.fill();
    }

    // Compact badge mode (subtle dot/square for minor marks at default zoom or fallback)
    if (pl.mode === 'compact') {
      const bg = m.k === 'me' ? 'rgba(8,22,14,.92)' : dl > .55 ? 'rgba(22,20,16,.84)' : 'rgba(10,16,22,.88)';
      const bd = isSel ? '#f2ba54' : isHov ? '#e9dfc2' : c;
      ctx.fillStyle = bg; ctx.strokeStyle = bd; ctx.lineWidth = isSel ? 2.2 : 1.5;
      ctx.fillRect(bx, by, bw, bh); ctx.strokeRect(bx, by, bw, bh);
      glyph(m, bx + bw / 2, by + bh / 2, c, bw <= 15 ? 0.72 : 0.88);
      m.box = pl.box;
      return;
    }

    // Full label pill with clear hierarchy (You > Pins > Verified/Major > Minor)
    const isMajor = pl.tier <= 2;
    const bg = m.k === 'me'
      ? 'rgba(8,24,14,.92)'
      : m.k === 'pin'
        ? 'rgba(26,16,30,.90)'
        : dl > .55
          ? (isMajor ? 'rgba(24,20,15,.88)' : 'rgba(28,24,19,.82)')
          : (isMajor ? 'rgba(9,15,22,.90)' : 'rgba(11,17,24,.84)');
    const bd = isSel ? '#f5be54' : isHov ? '#f0e6cc' : m.k === 'me' ? '#7be88c' : m.k === 'pin' ? '#df9ef0' : m.k === 'X' ? '#d49a3a' : '#4a5a62';
    ctx.fillStyle = bg; ctx.strokeStyle = bd; ctx.lineWidth = isSel ? 2.4 : (pl.tier === 0 ? 2 : 1.4);
    ctx.fillRect(bx, by, bw, bh); ctx.strokeRect(bx, by, bw, bh);

    // Subtle left accent bar on You / Verified / Pin
    if (pl.tier <= 2 || isSel) {
      ctx.fillStyle = c;
      ctx.fillRect(bx + 1, by + 1, 2.5, bh - 2);
    }

    const txt = m.n + (m.contra ? ' ≠' : '');
    const fs = pl.tier === 0 ? 14 : pl.tier <= 2 ? 13 : 12;
    ctx.font = `700 ${fs}px Pix,monospace`; ctx.textBaseline = 'middle';
    glyph(m, bx + 12, by + bh / 2, c, pl.tier <= 2 ? 0.92 : 0.8);
    ctx.fillStyle = m.k === 'me' ? '#d8ffe0' : m.k === 'S' ? '#c8e4ee' : '#efe5ca';
    ctx.textAlign = 'left';
    ctx.fillText(txt, bx + 22, by + bh / 2 + 0.5);
    m.box = pl.box;
  }

  // ---------- moon phase dial on chart canvas (bottom-right above compass) ----------
  function drawMoonWidget(E) {
    const info = E.moon.info;
    const dl = E.weights.daylight;
    ctx.save();
    ctx.font = '700 8px Silk,monospace';
    const titleStr = info.name.toUpperCase();
    const tw = Math.ceil(ctx.measureText(titleStr).width);
    const w = Math.max(154, tw + 50), h = 42;
    const x = W - w - 12, y = H - 218;
    ctx.fillStyle = dl > 0.55 ? 'rgba(22,19,15,.74)' : 'rgba(8,13,20,.80)';
    ctx.strokeStyle = dl > 0.55 ? 'rgba(154,132,92,.62)' : 'rgba(130,156,184,.50)';
    ctx.lineWidth = 1.2;
    ctx.fillRect(x, y, w, h); ctx.strokeRect(x, y, w, h);

    // Draw exact 16-day lunar phase disc on canvas
    const cx = x + 20, cy = y + h / 2, R = 10.5;
    ctx.fillStyle = '#0e1624';
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.283); ctx.fill();
    // Subtle earthshine
    ctx.fillStyle = 'rgba(130,158,194,.16)';
    ctx.beginPath(); ctx.arc(cx, cy, R - 0.8, 0, 6.283); ctx.fill();

    const p = info.phase;
    if (Math.abs(p - 0.5) < 0.015) {
      ctx.fillStyle = '#efe6cb';
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.283); ctx.fill();
    } else if (p >= 0.015 && p <= 0.985) {
      const waxing = p < 0.5;
      const rx = Math.abs(Math.cos(p * Math.PI * 2)) * R;
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.283); ctx.clip();
      ctx.fillStyle = '#efe6cb';
      ctx.beginPath();
      // Lit outer semicircle
      ctx.arc(cx, cy, R, -Math.PI / 2, Math.PI / 2, !waxing);
      // Terminator ellipse
      const bulgeLit = waxing ? p >= 0.25 : p < 0.75;
      if (bulgeLit) {
        ctx.ellipse(cx, cy, rx, R, 0, Math.PI / 2, -Math.PI / 2, !waxing);
      } else {
        ctx.ellipse(cx, cy, rx, R, 0, Math.PI / 2, -Math.PI / 2, waxing);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.strokeStyle = 'rgba(170,196,226,.78)'; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.283); ctx.stroke();

    // Phase name + next full moon countdown
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.font = '700 8px Silk,monospace';
    ctx.fillStyle = '#efe5ca';
    ctx.fillText(titleStr, x + 38, y + 9);
    ctx.font = '400 11px Pix,monospace';
    ctx.fillStyle = '#a4c0d8';
    ctx.fillText(info.shortNextFull === info.name ? E.wx.label : info.shortNextFull, x + 38, y + 22);
    ctx.restore();
  }

  // ---------- post-processing grade, vignette, grain, compass, scale & moon widget (extending l.274-330) ----------
  function drawFrame(t, E) {
    const dl = E.weights.daylight, tw = E.weights.twilight, ng = E.weights.night;
    const [kx, ky] = E.key.chartDir;

    // 1. Time-of-day cartographic grade:
    //    Day = warm paper-and-ink, Dusk/Dawn = amber, Night = cold moonlit blue
    ctx.save();
    ctx.globalAlpha = .38;
    if (dl > 0.05) {
      // Warm parchment paper-and-ink lift
      ctx.globalCompositeOperation = 'soft-light';
      const [pr, pg, pb] = E.grade.dayPaper;
      ctx.fillStyle = `rgba(${pr},${pg},${pb},${(dl * 0.34 * (1 - E.wx.rain * 0.45)).toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = `rgba(238,220,178,${(dl * 0.11 * (1 - E.wx.rain * 0.5)).toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
    }
    if (tw > 0.05) {
      // Rich amber/ochre dusk-dawn grade + directional sunlit corner glow
      const [ar, ag, ab] = E.grade.duskAmber;
      ctx.globalCompositeOperation = 'soft-light';
      ctx.fillStyle = `rgba(${ar},${ag},${ab},${(tw * 0.42).toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = `rgba(${ar},${ag},${ab},${(tw * 0.16).toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
      // Warm horizon sheen toward the low sun
      const sx = W * (0.5 + kx * 0.45), sy = H * (0.5 + ky * 0.45);
      const sg = ctx.createRadialGradient(sx, sy, 20, sx, sy, Math.max(W, H) * 0.85);
      sg.addColorStop(0, `rgba(255,174,88,${(tw * 0.18 * (1 - E.wx.rain * 0.6)).toFixed(3)})`);
      sg.addColorStop(1, 'rgba(255,174,88,0)');
      ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H);
    }
    if (ng > 0.05) {
      // Cold moonlit blue grade (modulated by moon illumination so full moon feels silver-lit and new moon darker)
      const [nr, ngc, nb] = E.grade.nightBlue;
      ctx.globalCompositeOperation = 'multiply';
      const mulR = Math.round(255 - ng * (205 - E.moon.illum * 38));
      const mulG = Math.round(255 - ng * (186 - E.moon.illum * 36));
      const mulB = Math.round(255 - ng * (132 - E.moon.illum * 26));
      ctx.fillStyle = `rgb(${mulR},${mulG},${mulB})`;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = `rgba(${nr},${ngc},${nb},${(ng * 0.24).toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
      // Silver moonlight directional rim when moon is up & visible
      if (E.moon.up && E.moon.illum > 0.12) {
        const mx = W * (0.5 + kx * 0.45), my = H * (0.5 + ky * 0.45);
        const mg = ctx.createRadialGradient(mx, my, 20, mx, my, Math.max(W, H) * 0.85);
        mg.addColorStop(0, `rgba(168,204,244,${(ng * E.moon.illum * 0.14 * (1 - E.wx.rain * 0.65)).toFixed(3)})`);
        mg.addColorStop(1, 'rgba(168,204,244,0)');
        ctx.fillStyle = mg; ctx.fillRect(0, 0, W, H);
      }
    }
    ctx.restore();

    // 2. Vignette scaled by light (warm sepia edge in day, deep midnight ink at night)
    const vigA = E.grade.vignetteAlpha.toFixed(2);
    const vigCol = dl > 0.55 ? `28,22,14,${vigA}` : tw > 0.3 ? `24,14,12,${vigA}` : `3,7,14,${vigA}`;
    const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .30, W / 2, H / 2, Math.max(W, H) * .82);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(${vigCol})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    // 3. Grain scaled by light (dropped cleanly at quality tier 0)
    if (E.quality.enableGrain && grain && E.grade.grainAlpha > 0.005) {
      ctx.globalAlpha = E.grade.grainAlpha;
      ctx.drawImage(grain, -(Math.random() * 256 | 0), -(Math.random() * 256 | 0), W + 256, H + 256);
      ctx.globalAlpha = 1;
    }

    // 4. Cartographic corner instruments: moon dial + compass rose + scale bar
    if (W>=700 && H>430) drawMoonWidget(E);
    if (H > 430 && W >= 700) rose(ctx,W-68,H-116);
    if (W < 700) return;
    const u = Math.max(36, Math.min(140, 10 * view.z));
    const units = Math.round((u / view.z) * 2.4);
    ctx.strokeStyle = 'rgba(233,223,194,.66)'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(W - 18 - u, H - 50); ctx.lineTo(W - 18, H - 50);
    ctx.moveTo(W - 18 - u, H - 54); ctx.lineTo(W - 18 - u, H - 46);
    ctx.moveTo(W - 18, H - 54); ctx.lineTo(W - 18, H - 46); ctx.stroke();
    ctx.fillStyle = 'rgba(233,223,194,.78)'; ctx.font = '700 11px Pix,monospace'; ctx.textAlign = 'right';
    ctx.fillText(`~${units}m`, W - 18, H - 59);
  }

  function buildMarks(story, player) {
    marks = [];
    for (const m of CUR.marks) {
      const P = PLACES[m.id]; let [x, y] = P.p; if (m.off) { x += m.off[0]; y += m.off[1]; }
      marks.push({ id: m.id, x, y, n: P.n, name: P.n, k: m.k, state: m.state, source: m.source, contra: m.contradicted, contradicted: m.contradicted, sheet: !!P.onOldMap });
    }
    story.S.pins.forEach((q, i) => marks.push({ id: 'pin' + i, pinIndex: i, x: q.x, y: q.y, n: 'Pin ' + (i + 1), name: 'My pin ' + (i + 1), k: 'pin', state: 'pin' }));
    if (player) {
      let [x, y] = project(player.map, player.x, player.z, bounds);
      if (player.indoors) { x += 7; y += 3.4; } // inside the tower: stand beside its mark, not under it
      marks.push({ id: 'me', x, y, n: 'You', name: 'You', k: 'me', state: 'me' });
    }
  }

  function rebuild(story, player) {
    storySettings = story?.S?.settings || storySettings;
    if (!IM) {
      loadArt(); makeTex(); buildSprites();
      for (let i = 0; i < 240; i++) drops.push({ x: Math.random() * (innerWidth + 240) - 120, y: Math.random() * innerHeight, v: 680 + Math.random() * 520, l: 10 + Math.random() * 11 });
      for (let i = 0; i < 36; i++) windLines.push({ x: Math.random() * innerWidth, y: Math.random() * innerHeight, v: 520 + Math.random() * 440, l: 42 + Math.random() * 68 });
    }
    CUR = chartModel(story.S, STORY_PLACES);
    found.over = !!CUR.st.overlook; found.city = CUR.city === 'ruins'; found.wet = !!bounds[5]; found.emb = !!bounds[6]; found.river = !!CUR.river;
    const key = [found.over, found.city, found.wet, found.emb, found.river].join(',');
    if (key !== groundKey) { groundKey = key; buildGround(); }
    buildMarks(story, player); buildFog();
  }

  function resize() {
    const d = Math.min(2, devicePixelRatio || 1);
    if (W === innerWidth && H === innerHeight && d === dpr) return;
    dpr = d; W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr;
  }

  function render(t = performance.now() / 1000) {
    if (!CUR) return;
    const ft0 = performance.now();
    resize();
    const dt = Math.min(.1, Math.max(0, t - lastT)); lastT = t; t *= 1000;
    LOOK = weatherLook(WXIN, TODIN);
    CENV = readChartEnv({ env: ENVIN, tod: TODIN, wx: WXIN, settings: storySettings, qualityOverride });

    // Update header weather + moon phase strip only when string changes
    const wxEl = document.getElementById('chart-wx');
    if (wxEl) {
      const info = CENV.moon.info;
      const wxKey = `${CENV.time.clockStr}|${CENV.time.phaseName}|${CENV.wx.label}|${Math.round(info.phase * 32)}`;
      if (!wxEl.firstChild || wxKey !== wxCache) {
        wxCache = wxKey;
        const mSvg = moonPhaseSvg(info.phase, { size: 14, lit: '#ece1c4', dark: '#0c1320', rim: '#8fb3c4', cls: 'chart-moon-ico' });
        wxEl.innerHTML = `${mSvg}<span>${CENV.time.clockStr} ${CENV.time.phaseName} · ${CENV.wx.label}</span>`;
        wxEl.title = info.logbookText;
      }
    }

    const hdrH = headerHeight();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Background fill follows time-of-day (warm earth-slate day, deep dusk, cold night navy)
    const dl = CENV.weights.daylight, tw = CENV.weights.twilight;
    const bgR = Math.round(9 + dl * 38 + tw * 22), bgG = Math.round(14 + dl * 42 + tw * 14), bgB = Math.round(22 + dl * 30 + tw * 12);
    ctx.fillStyle = `rgb(${bgR},${bgG},${bgB})`;
    ctx.fillRect(0, 0, W, H);

    // Terrain base + dynamic ENV.key relief shading
    const a = tf(X0, Y0), b = tf(X1, Y1);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(ground, a[0], a[1], b[0] - a[0], b[1] - a[1]);
    updateRelief(CENV);
    if (reliefC) {
      ctx.save();
      ctx.globalCompositeOperation = 'hard-light';
      ctx.globalAlpha = 0.78;
      ctx.drawImage(reliefC, a[0], a[1], b[0] - a[0], b[1] - a[1]);
      ctx.restore();
    }


    ctx.imageSmoothingEnabled = false;
    drawZones(t, CENV);
    drawRoutes(t, CENV);
    for (const s of sprites) {
      if (!layerOld && (s.ring || s.tree || s.small || s.id || s.barrier || (!s.city && !s.river))) continue;
      drawSprite(s, t, CENV);
    }

    ctx.imageSmoothingEnabled = true;
    // Knowledge fog (unchanged meaning; softens into atmospheric tint)
    ctx.globalAlpha = 1;
    ctx.drawImage(fogC, a[0], a[1], b[0] - a[0], b[1] - a[1]);

    // Fade into the uncharted margin on wide screens and at minimum zoom.
    for(const [x,y,dx,dy] of [[a[0],0,1,0],[b[0],0,-1,0],[0,a[1],0,1],[0,b[1],0,-1]]) {
      const span=10*view.z;
      const edge=ctx.createLinearGradient(x,y,x+dx*span,y+dy*span);
      edge.addColorStop(0,`rgb(${bgR},${bgG},${bgB})`);
      edge.addColorStop(1,`rgba(${bgR},${bgG},${bgB},0)`);
      ctx.fillStyle=edge;
      ctx.fillRect(x,y,dx*span || W,dy*span || H);
    }

    // Drifting cloud shadows + mist + weather overlay
    drawCloudShadows(t, CENV);
    drawWeather(dt, CENV);

    // Post-processing grade, vignette, grain, moon dial & compass
    drawFrame(t, CENV);
    drawGrid(CENV, hdrH);
    // Registration ticks on the sheet, separate from the moving sector grid.
    ctx.save();
    ctx.fillStyle='#f8dc9b99';
    for(let i=0;i<W;i+=12) ctx.fillRect(i,hdrH,1,i%60 ? 3 : 8);
    for(let i=hdrH;i<H;i+=12) ctx.fillRect(0,i,(i-hdrH)%60 ? 3 : 8,1);
    ctx.restore();

    // Cheap lamp & beacon bloom drawn after grade so night lights genuinely glow through the cold blue grade
    drawGlows(t, CENV);

    // Decluttered marks with progressive disclosure + zero-overlap collision pass (drawn crisp above grade/fog)
    for (const m of marks) m.box = null;
    placed = [];
    if (layerField || layerOld) {
      const visible = [];
      for (const m of marks) {
        if (m.sheet && !layerOld && m.k !== 'me') continue;
        if (!m.sheet && !layerField && m.k !== 'me') continue;
        if (m.k === 'pin' && !layerField) continue;
        const [sx, sy] = tf(m.x, m.y);
        visible.push({ ...m, _ref: m, sx, sy });
      }
      const layout = layoutChartMarks(visible, {
        zoom: view.z,
        width: W,
        height: H,
        headerH: hdrH,
        footerH: 46,
        selectedId: sel,
        hoverId: hover,
        measureWidth: (txt, tier) => {
          const fs = tier === 0 ? 14 : tier <= 2 ? 13 : 12;
          ctx.font = `700 ${fs}px Pix,monospace`;
          return Math.ceil(ctx.measureText(txt).width) + 30;
        },
      });
      // Draw lowest priority first so selected/hovered/You draw cleanly on top
      const drawOrder = layout.filter(p => p.mode !== 'hidden' && p.box).reverse();
      for (const pl of drawOrder) {
        pl.m = pl.m._ref;
        drawPlacedMark(pl, t, CENV);
        placed.push(pl.box);
      }
      drawElevationSpots(CENV, placed);
    }

    const ms = performance.now() - ft0;
    perfStats.lastFrameMs = +ms.toFixed(2);
    perfStats.avgFrameMs = +(perfStats.avgFrameMs ? perfStats.avgFrameMs * 0.85 + ms * 0.15 : ms).toFixed(2);
  }

  // ---------- view + input: drag to pan, wheel or pinch to zoom, tap a mark, double-click to pin ----------
  function zoom(f, px = innerWidth / 2, py = innerHeight / 2) {
    const w = innerWidth, h = innerHeight, bx = view.x + (px - w / 2) / view.z, by = view.y + (py - h / 2) / view.z;
    view.z = Math.min(26, Math.max(3.2, view.z * f));
    view.x = bx - (px - w / 2) / view.z; view.y = by - (py - h / 2) / view.z;
  }
  function reset() { Object.assign(view, { x: 0, y: 7, z: Math.max(3.2, Math.min(10, innerHeight / 87, innerWidth / 112)) }); }
  function centre() { reset(); const m = marks.find(m => m.id === 'me'); if (m && Math.hypot(m.x, m.y) > 20) { view.x = m.x; view.y = m.y; } }
  function centreOnMe() { const m = marks.find(m => m.id === 'me'); if (m) { view.x = m.x; view.y = m.y; } }
  function focus(id) {
    const p = id === 'wetroad' ? REGION[5].at : id === 'embankment' ? REGION[6].at : (PLACES[id]?.p || REGION[0].at);
    view.x = p[0]; view.y = p[1]; view.z = Math.max(view.z, id === 'station' ? 12.5 : 10.5);
    const hitM = marks.find(m => m.id === id);
    if (hitM) { sel = hitM.id; on.select?.(hitM); }
  }
  function toggle(name) { layers[name] = !layers[name]; layerOld = layers.old; layerField = layers.field; return layers[name]; }
  const hit = e => [...marks].reverse().find(m => m.box && e.clientX >= m.box[0] && e.clientX <= m.box[0] + m.box[2] && e.clientY >= m.box[1] && e.clientY <= m.box[1] + m.box[3]);
  const touches = new Map(); let moved = 0, gap = 0;
  cv.addEventListener('pointerdown', e => { if (!touches.size) moved = 0; touches.set(e.pointerId, [e.clientX, e.clientY]); gap = 0; try { cv.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } cv.classList.add('drag'); });
  cv.addEventListener('pointermove', e => {
    const was = touches.get(e.pointerId);
    if (!was) { const h = hit(e); hover = h ? h.id : null; cv.style.cursor = h ? 'pointer' : ''; return; }
    touches.set(e.pointerId, [e.clientX, e.clientY]); const dx = e.clientX - was[0], dy = e.clientY - was[1]; moved += Math.abs(dx) + Math.abs(dy);
    if (touches.size > 1) { const [p, q] = [...touches.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (gap && d) zoom(d / gap, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); gap = d; moved += 9; return; }
    view.x -= dx / view.z; view.y -= dy / view.z;
  });
  const lift = e => {
    if (!touches.delete(e.pointerId)) return;
    gap = 0; if (touches.size) return;
    cv.classList.remove('drag');
    if (e.type === 'pointerup' && moved < 8) { const h = hit(e); sel = h ? h.id : null; on.select?.(h || null); }
  };
  cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);
  cv.addEventListener('wheel', e => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX, e.clientY); }, { passive: false });
  cv.addEventListener('dblclick', e => on.pin?.([view.x + (e.clientX - innerWidth / 2) / view.z, view.y + (e.clientY - innerHeight / 2) / view.z]));

  return {
    el, view, layers, on, rebuild, render, zoom, reset, centre, centreOnMe, focus, toggle, gridRef,
    setQualityTier(t) { qualityOverride = t === null || t === undefined ? null : Math.max(0, Math.min(2, Math.round(+t))); },
    moonLogbookHtml() { return moonLogbookLine(ENVIN, TODIN); },
    get env() { return CENV; },
    get perf() { return { ...perfStats }; },
    get items() { return marks; },
    get model() { return CUR; },
    get look() { return LOOK; },
  };
}
