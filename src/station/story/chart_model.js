// ===== CHART MODEL — what the field chart shows, from story state. No DOM, no Three.js (tested with node).
// Input: story state S ({ flags, places }) and PLACES (content.js). Output: plain data the renderer draws.
// Nothing here moves a place or changes the save. Two places the story never sets are derived from places it does:
//   meadow visited   -> the south trail is walked (visited)
//   overlook visited -> the unmarked road is walked (visited)
// Real states from S.places always win when they rank higher; their source, dx, dy and contradicted are kept.

import {CHART_REGION_IDS,regionSurveyed} from "./chart_exploration.js";

export const RANK = { unknown: 0, reported: 1, scouted: 2, visited: 3, verified: 4 };
export const LETTER = { reported: 'R', scouted: 'S', visited: 'V', verified: 'X' };
export const FOG_R = { R: 0, S: 11, V: 17, X: 24 }; // how much ground each state clears (chart units)
export const STATION_FOG = 30;
// From the overlook the observed escarpment and nearby valley are broad,
// not just the little traversable ledge. Scouted/reported evidence is unchanged.
export const OVERLOOK_FOG_R={S:11,V:24,X:28};

export function effectivePlaces(S, PLACES) {
  const out = {}, src = (S && S.places) || {};
  for (const id in src) if (PLACES[id] && src[id] && src[id].state && src[id].state !== 'unknown') out[id] = { ...src[id] };
  const lift = (id, state, source) => {
    if (!PLACES[id]) return;
    const cur = out[id];
    if (!cur || RANK[state] > RANK[cur.state]) out[id] = { ...(cur || {}), state, source: cur?.source || source, derived: !cur };
  };
  for(const [m,id] of Object.entries(CHART_REGION_IDS)) {
    if (!PLACES[id] || !regionSurveyed(S?.exploration,Number(m))) continue;
    const cur=out[id];
    if (!cur || RANK[cur.state]<RANK.visited) out[id]={state:'visited',source:'My own field survey',derived:true};
  }
  if (out.meadow && RANK[out.meadow.state] >= RANK.visited) lift('trail', 'visited', 'My own visit');
  if (out.overlook && RANK[out.overlook.state] >= RANK.visited) lift('road', 'visited', 'My own visit');
  return out;
}

export function chartModel(S, PLACES) {
  const pl = effectivePlaces(S, PLACES), st = {}, src = {}, off = {}, contra = {}, marks = [];
  for (const id in PLACES) {
    const p = pl[id]; if (!p) continue;
    const k = LETTER[p.state]; if (!k) continue;
    st[id] = k; src[id] = p.source || '';
    if ((k === 'R' || k === 'S') && p.dx !== undefined) off[id] = [p.dx, p.dy || 0]; // approximate spots are drawn where they were guessed
    if (p.contradicted) contra[id] = 1;
    marks.push({ id, state: p.state, k, source: p.source || '', off: off[id] || null, contradicted: !!p.contradicted });
  }
  const seen = id => !!st[id], known = id => st[id] === 'V' || st[id] === 'X';
  const fog = [['station', STATION_FOG]];
  for (const id in st) if (id !== 'station' && FOG_R[st[id]]) fog.push([id,id==='overlook'?OVERLOOK_FOG_R[st[id]]:FOG_R[st[id]]]);
  return {
    st, src, off, contra, fog, marks, exploration:S?.exploration||{},
    routes: { // show: drawn at all · known: solid (walked or seen) instead of dashed (hearsay)
      sheetRoad: { show: true, known: true },
      trail: { show: seen('trail'), known: known('trail') },
      ovRoad: { show: seen('overlook'), known: known('overlook') },
      cityRoute: { show: seen('city'), known: known('city') },
    },
    city: !seen('city') ? 'none' : (st.city === 'R' || st.city === 'S') ? 'ring' : 'ruins', // drawn only as precisely as it is known
    river: RANK[pl.silvan?.state || 'unknown'] >= RANK.scouted,
  };
}

// Weather -> chart look. Pass the game's smoothed WX object (src/station/weather.js) and optional TOD (day_night.js) straight in.
// Wind uses windNow (the gusting value), falling back to wind for plain objects.
export function weatherLook(w = {}, tod = null) {
  const n = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
  const rain = n(w.rain, 0), fogW = n(w.fogW, 0), fogM = n(w.fogM, 1), hemi = n(w.hemi, 1), sun = n(w.sun, 1), wind = n(w.windNow, n(w.wind, 1));
  const daylight = tod ? n(tod.daylight, 0) : 0;
  const twilight = tod ? n(tod.twilight, 0) : 0;
  const phase = tod && tod.phase ? tod.phase : '';
  const clockStr = tod && tod.clockStr ? tod.clockStr : '';
  const ft = Array.isArray(w.fogT) && w.fogT.length >= 3 ? w.fogT : null, base = [4, 9, 18];
  const dim = base.map((b, i) => Math.round(ft ? b + (ft[i] * 255 * .35 - b) * Math.min(1, fogW) : b));
  const rawDark = Math.min(.55, Math.max(0, (1 - hemi) * .7 + (1 - sun) * .12));
  const dark = Math.max(0, rawDark * (1 - daylight * .62));
  return {
    cloudA: Math.min(1.7, .55 + fogW * 1.1 + (fogM - 1) * .5), // drifting fog layers
    dark,                                                       // overall dimming
    dim,                                                        // colour of that dimming
    rainN: Math.round(Math.min(1, Math.max(0, rain)) * 220), slant: Math.min(.45, .08 + wind * .09),
    wet: n(w.wet, 0), flash: Math.min(1, Math.max(0, n(w.flash, 0))), label: w.label || 'CLEAR',
    daylight, twilight, phase, clockStr,
  };
}

// ---------- Declutter: visual hierarchy, progressive disclosure by zoom, and zero-overlap label layout ----------
export const MAJOR_PLACES = new Set(['station', 'city', 'silvan', 'meadow', 'overlook','wetroad','embankment','base','deepwood']);

export function markTier(m) {
  if (!m) return 4;
  if (m.k === 'me' || m.id === 'me') return 0;
  if (m.k === 'pin' || m.state === 'pin'||m.k==='track') return 1;
  if (MAJOR_PLACES.has(m.id)) return (m.k === 'X' || m.k === 'V') ? 2 : 3;
  return 4;
}

export function markPriority(m, selectedId = null, hoverId = null) {
  let p = 0;
  if (m.id === selectedId) p += 300;
  else if (m.id === hoverId) p += 220;
  if (m.k === 'me' || m.id === 'me') return p + 100;
  if (m.k==='track') return p+90;
  if (m.k === 'pin' || m.state === 'pin') return p + 85;
  const major = MAJOR_PLACES.has(m.id);
  const stateScore = m.k === 'X' ? 20 : m.k === 'V' ? 14 : m.k === 'S' ? 8 : 4;
  return p + (major ? 58 : 22) + stateScore;
}

function boxesOverlap(a, b, pad = 0) {
  return a[0] < b[0] + b[2] + pad && a[0] + a[2] + pad > b[0] &&
         a[1] < b[1] + b[3] + pad && a[1] + a[3] + pad > b[1];
}

export function countOverlaps(placements, pad = 0) {
  const boxes = placements.filter(p => p && p.mode !== 'hidden' && p.box).map(p => p.box);
  let n = 0;
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      if (boxesOverlap(boxes[i], boxes[j], pad)) n++;
    }
  }
  return n;
}

export function layoutChartMarks(items, opts = {}) {
  const zoom = typeof opts.zoom === 'number' ? opts.zoom : 9;
  const W = opts.width || 1280;
  const H = opts.height || 720;
  const headerH = opts.headerH ?? 52;
  const footerH = opts.footerH ?? 42;
  const selectedId = opts.selectedId ?? null;
  const hoverId = opts.hoverId ?? null;
  const pad = opts.pad ?? 5;
  const measureWidth = typeof opts.measureWidth === 'function'
    ? opts.measureWidth
    : (txt => Math.ceil(txt.length * 8.2) + 26);

  // Reserve bottom-right cartographic corner (compass + moon dial + scale)
  const avoidCorners = W >= 560 && H >= 400
    ? [[W - 180, H - 204, 180, 204]]
    : [];

  const inBounds = box =>
    box[0] >= 8 &&
    box[1] >= headerH + 6 &&
    box[0] + box[2] <= W - 8 &&
    box[1] + box[3] <= H - footerH &&
    !avoidCorners.some(c => boxesOverlap(box, c, 2));

  const sorted = items.map(m => ({
    m,
    tier: markTier(m),
    prio: markPriority(m, selectedId, hoverId),
    focused: m.id === selectedId || m.id === hoverId,
  })).sort((a, b) => b.prio - a.prio || a.m.sy - b.m.sy || a.m.sx - b.m.sx);

  const placed = [];
  const anchors = [];
  const results = [];

  const conflicts = (box, skipAnchor) => {
    for (const p of placed) if (boxesOverlap(box, p, pad)) return true;
    for (const a of anchors) {
      if (a.id === skipAnchor) continue;
      if (a.x >= box[0] - 4 && a.x <= box[0] + box[2] + 4 && a.y >= box[1] - 4 && a.y <= box[1] + box[3] + 4) return true;
    }
    return false;
  };

  for (const { m, tier, prio, focused } of sorted) {
    const sx = m.sx, sy = m.sy;
    // Skip far off-screen marks
    if (sx < -40 || sx > W + 40 || sy < -40 || sy > H + 40) {
      results.push({ id: m.id, m, tier, prio, mode: 'hidden', box: null, anchorX: sx, anchorY: sy, stem: false });
      continue;
    }

    // Progressive disclosure by zoom & importance
    let wantMode;
    if (focused) {
      wantMode = 'full';
    } else if (zoom < 6.5) {
      // Far overview: hide minor markers completely; show key landmarks & You/pins
      if (tier >= 4) {
        results.push({ id: m.id, m, tier, prio, mode: 'hidden', box: null, anchorX: sx, anchorY: sy, stem: false });
        continue;
      }
      wantMode = tier <= 2 ? 'full' : 'compact';
    } else if (zoom < 13.5) {
      // Default zoom: You, pins, and major places get readable labels; minor places stay compact dots
      wantMode = tier <= 3 ? 'full' : 'compact';
    } else {
      // Close zoom: all places request full labels
      wantMode = 'full';
    }

    const txt = (m.n || m.name || '') + (m.contra ? ' ≠' : '');
    const lw = Math.max(44, measureWidth(txt, tier));
    const lh = tier === 0 ? 24 : tier <= 2 ? 22 : 20;

    let chosen = null;
    if (wantMode === 'full') {
      const cands = m.k === 'me'
        ? [
            [sx - lw / 2, sy + 13],
            [sx + 13, sy - lh / 2],
            [sx - lw - 13, sy - lh / 2],
            [sx - lw / 2, sy - lh - 12],
            [sx + 10, sy + 11],
            [sx - lw - 10, sy + 11],
            [sx + 10, sy - lh - 10],
            [sx - lw - 10, sy - lh - 10],
            [sx - lw / 2, sy + 38],
            [sx - lw / 2, sy - lh - 36],
          ]
        : [
            [sx - lw / 2, sy - lh - 10],
            [sx + 13, sy - lh / 2],
            [sx - lw - 13, sy - lh / 2],
            [sx - lw / 2, sy + 11],
            [sx + 10, sy - lh - 9],
            [sx - lw - 10, sy - lh - 9],
            [sx + 10, sy + 9],
            [sx - lw - 10, sy + 9],
            [sx - lw / 2, sy - lh - 35],
            [sx - lw / 2, sy + 35],
            [sx + 24, sy - lh - 22],
            [sx - lw - 24, sy - lh - 22],
          ];
      for (const [bx, by] of cands) {
        const box = [Math.round(bx), Math.round(by), Math.round(lw), lh];
        if (inBounds(box) && !conflicts(box, m.id)) {
          chosen = { mode: 'full', box, stem: true };
          break;
        }
      }
      // If focused and no in-bounds free slot, try clamped non-overlapping slot
      if (!chosen && focused) {
        const cx = Math.max(8, Math.min(W - 8 - lw, sx - lw / 2));
        const cy = Math.max(headerH + 6, Math.min(H - footerH - lh, sy - lh - 10));
        const box = [Math.round(cx), Math.round(cy), Math.round(lw), lh];
        if (!placed.some(p => boxesOverlap(box, p, 2))) {
          chosen = { mode: 'full', box, stem: true };
        }
      }
    }

    // Compact badge fallback (or primary mode for minor markers at default zoom)
    if (!chosen) {
      const s = tier === 0 ? 22 : tier <= 2 ? 19 : tier === 3 ? 17 : 14;
      const ccands = [
        [sx - s / 2, sy - s / 2],
        [sx - s / 2, sy - s - 5],
        [sx + 7, sy - s / 2],
        [sx - s - 7, sy - s / 2],
        [sx - s / 2, sy + 7],
        [sx + 11, sy - s - 4],
        [sx - s - 11, sy - s - 4],
        [sx + 11, sy + 6],
        [sx - s - 11, sy + 6],
      ];
      for (const [bx, by] of ccands) {
        const box = [Math.round(bx), Math.round(by), s, s];
        if (inBounds(box) && !placed.some(p => boxesOverlap(box, p, 3))) {
          const distFromAnchor = Math.hypot(box[0] + s / 2 - sx, box[1] + s / 2 - sy);
          chosen = { mode: 'compact', box, stem: distFromAnchor > s * 0.65 };
          break;
        }
      }
    }

    if (chosen) {
      placed.push(chosen.box);
      anchors.push({ id: m.id, x: sx, y: sy });
      results.push({ id: m.id, m, tier, prio, mode: chosen.mode, box: chosen.box, anchorX: sx, anchorY: sy, stem: chosen.stem });
    } else {
      results.push({ id: m.id, m, tier, prio, mode: 'hidden', box: null, anchorX: sx, anchorY: sy, stem: false });
    }
  }

  return results;
}

