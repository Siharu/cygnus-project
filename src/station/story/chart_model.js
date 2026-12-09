// ===== CHART MODEL — what the field chart shows, from story state. No DOM, no Three.js (tested with node).
// Input: story state S ({ flags, places }) and PLACES (content.js). Output: plain data the renderer draws.
// Nothing here moves a place or changes the save. Two places the story never sets are derived from places it does:
//   meadow visited   -> the south trail is walked (visited)
//   overlook visited -> the unmarked road is walked (visited)
// Real states from S.places always win when they rank higher; their source, dx, dy and contradicted are kept.

export const RANK = { unknown: 0, reported: 1, scouted: 2, visited: 3, verified: 4 };
export const LETTER = { reported: 'R', scouted: 'S', visited: 'V', verified: 'X' };
export const FOG_R = { R: 0, S: 11, V: 17, X: 24 }; // how much ground each state clears (chart units)
export const STATION_FOG = 30;                       // the compound is always clear

export function effectivePlaces(S, PLACES) {
  const out = {}, src = (S && S.places) || {};
  for (const id in src) if (PLACES[id] && src[id] && src[id].state && src[id].state !== 'unknown') out[id] = { ...src[id] };
  const lift = (id, state, source) => {
    if (!PLACES[id]) return;
    const cur = out[id];
    if (!cur || RANK[state] > RANK[cur.state]) out[id] = { ...(cur || {}), state, source: cur?.source || source, derived: !cur };
  };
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
  for (const id in st) if (id !== 'station' && FOG_R[st[id]]) fog.push([id, FOG_R[st[id]]]);
  return {
    st, src, off, contra, fog, marks,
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
