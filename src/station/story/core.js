// ===== STORY CORE — state, rules and saves. No DOM, no Three.js (tested with node).
import { OBJECTIVES, OPTIONAL, PLACES, MESSAGES, ITEMS } from './content.js';

export const SAVE_VERSION = 1, BUILD = 'act1-2026.11.30';
export const BAG_SLOTS = 12, STACK = 5, SLOTS = ['slot1', 'slot2', 'slot3'];
export const DEFAULT_COMPANIONS = {
  shu: { bond: 0.2, tier: 0, places: [], spots: [], events: [], needs: { curiosity: 0.55, comfort: 0.72, wariness: 0.25, energy: 0.8, trust: 0.35 } },
  bimo: { bond: 0.3, tier: 0, places: [], spots: [], events: [], needs: { curiosity: 0.65, alertness: 0.45, energy: 0.85, trust: 0.5, playfulness: 0.5 } },
};
export function cloneCompanions(src) {
  const out = {};
  for (const k of ['shu', 'bimo']) {
    const b = DEFAULT_COMPANIONS[k], s = src && typeof src === 'object' && src[k] && typeof src[k] === 'object' ? src[k] : {};
    const bond = Number.isFinite(s.bond) ? Math.max(0.05, Math.min(1, s.bond)) : b.bond;
    const tier = bond >= 0.85 ? 3 : bond >= 0.6 ? 2 : bond >= 0.35 ? 1 : 0;
    out[k] = {
      bond, tier,
      places: Array.isArray(s.places) ? s.places.slice(-12) : [],
      spots: Array.isArray(s.spots) ? s.spots.slice(-8) : [],
      events: Array.isArray(s.events) ? s.events.slice(-16) : [],
      needs: { ...b.needs, ...(s.needs && typeof s.needs === 'object' ? s.needs : {}) },
    };
  }
  return out;
}
// device preferences: also kept outside the save (game.js), so they survive new games and slot loads
export const DEFAULT_KEYS = {
  up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD',
  run: 'ShiftLeft', swing: 'Space', roll: 'KeyV', act: 'KeyE',
  rest: 'KeyR', log: 'Tab', bag: 'KeyB', map: 'KeyG',
  sneak: 'KeyC', scout: 'KeyF', quick: 'KeyQ', menu: 'KeyO',
  compass: 'KeyN', mute: 'KeyM', help: 'KeyH',
};
export const DEFAULT_SETTINGS = {
  text: 1, hud: 1, calm: false, vol: 1, mute: false, gfx: 1.5,
  volAmb: 1, volRadio: 1, volSfx: 1,
  bright: 1,
  fxRain: true, fxFlash: true, fxGlitch: true, fxSway: true,
  qWeather: 1, qShadows: true, qHalos: true,
  outline: true,
  pauseBlur: true,
  keys: { ...DEFAULT_KEYS },
};
export function cloneSettings(src) {
  const s = src && typeof src === 'object' ? src : {};
  const out = { ...DEFAULT_SETTINGS, ...s };
  out.keys = { ...DEFAULT_KEYS, ...(s.keys && typeof s.keys === 'object' ? s.keys : {}) };
  return out;
}
export function applyCalmPreset(settings, on) {
  settings.calm = !!on;
  settings.fxRain = !on;
  settings.fxFlash = !on;
  settings.fxGlitch = !on;
  settings.fxSway = !on;
  return settings;
}
const RANK = { unknown: 0, reported: 1, scouted: 2, visited: 3, verified: 4 };

export function fresh() {
  return { saveVersion: SAVE_VERSION, build: BUILD, play: 0, seq: 0, done: {}, flags: { searched: {} }, notes: [], hyps: [], pins: [],
    bag: [{ id: 'fieldkit', qty: 1 }], quick: null, places: { station: { state: 'reported' } }, msgs: [], timers: [], read: {},
    companion: null, companions: cloneCompanions(), locked: false, player: { map: 0, x: -6.5, z: 13.5 }, vit: { food: .85, water: .8 }, taken: [], settings: cloneSettings() };
}

export function createStory(state = fresh(), on = () => {}) {
  let S = state;
  const emit = (name, data) => on(name, data);

  function sync() {
    let changed = true;
    while (changed) {
      changed = false;
      for (const o of OBJECTIVES) if (!(o.id in S.done) && o.needs.every(n => n in S.done) && o.done(S.flags)) { S.done[o.id] = S.play; changed = true; emit('objective', o); }
      for (const o of OPTIONAL) if (!(o.id in S.done) && o.done(S.flags)) { S.done[o.id] = S.play; emit('objective', o); }
    }
    if ('OP-07' in S.done && !S.flags.sentRegion) { S.flags.sentRegion = 1; receive('hq_region'); receive('net_bulletin'); }
  }
  function flag(k, v = true) { if (S.flags[k] === v) return; S.flags[k] = v; sync(); }
  function search(area) { if (!S.flags.searched[area]) { S.flags.searched[area] = true; sync(); } }
  const current = () => OBJECTIVES.find(o => !(o.id in S.done)) || null;

  // ---------- logbook ----------
  function record(e) {
    const old = S.notes.find(n => n.id === e.id);
    if (old) return old;
    const n = Object.assign({ cat: 'Field notes', source: 'My own observation', status: 'observed', event: null, received: S.play, location: null, threads: [], pinned: false, memo: '' }, e);
    S.notes.push(n); emit('note', n); return n;
  }
  function hypothesis(mystery, text, cites) {
    if (!text.trim() || !cites.length) return null;
    const h = { id: 'h' + (++S.seq), mystery, text: text.trim(), cites: [...cites], kind: 'hypothesis', at: S.play };
    S.hyps.push(h); return h;
  }

  // ---------- places ----------
  function place(id, state, extra = {}) {
    if (!PLACES[id]) return;
    const p = S.places[id] || (S.places[id] = { state: 'unknown' });
    if (state === 'contradicted') p.contradicted = true;
    else if (RANK[state] > RANK[p.state]) { if (state === 'verified' && p.scouted) flag('verifiedScout'); p.state = state; }
    if (state === 'scouted') p.scouted = true;
    Object.assign(p, extra); emit('place', id);
  }
  const placeState = id => S.places[id]?.state || 'unknown';

  // ---------- bag ----------
  function addItem(id, def) {
    const d = def || ITEMS[id] || { n: id, cat: 'Supplies', d: '' };
    const s = S.bag.find(i => i.id === id && i.qty < STACK && !d.locked);
    if (s) s.qty++;
    else { if (S.bag.length >= BAG_SLOTS) return false; S.bag.push({ id, qty: 1, def: d }); }
    if (!S.quick && d.use) S.quick = id;
    emit('bag'); if (id !== 'fieldkit') flag('gotSupply'); return true;
  }
  const itemDef = i => i.def || ITEMS[i.id] || { n: i.id, cat: 'Supplies', d: '' };
  function removeItem(id, force) {
    const k = S.bag.findIndex(i => i.id === id);
    if (k < 0 || (!force && itemDef(S.bag[k]).locked)) return false;
    if (--S.bag[k].qty <= 0) S.bag.splice(k, 1);
    if (!S.bag.some(i => i.id === S.quick)) S.quick = null;
    emit('bag'); return true;
  }
  function useItem(id) {
    const i = S.bag.find(i => i.id === id), u = i && itemDef(i).use;
    if (!u) return null;
    const d = itemDef(i);
    S.vit.food = Math.min(1, S.vit.food + (u.food || 0)); S.vit.water = Math.min(1, S.vit.water + (u.water || 0));
    removeItem(id); return d;
  }

  // ---------- companions ----------
  function choose(name, atBase) {
    if (!atBase) return { ok: false, why: 'The choice can only change at the base.' };
    if (name && !('OP-06' in S.done)) return { ok: false, why: 'Not yet. There is more to learn here first.' };
    S.companion = name; S.locked = false; if (name) flag('chosen'); emit('companion'); return { ok: true };
  }
  function depart() { if (!S.companion) return false; S.locked = true; return true; }
  function returnToBase() { S.locked = false; flushQueue(false); }

  // ---------- WNCORE ----------
  function receive(key) {
    if (S.msgs.some(m => m.id === key)) return;
    const d = MESSAGES[key];
    S.msgs.push({ id: key, dir: 'in', from: d.from, kind: d.kind, title: d.title, body: d.body, replies: d.replies || null, event: null, received: S.play, read: false });
    record({ id: 'msg-' + key, cat: 'Reports', title: d.title, text: d.body, source: d.from, status: 'reported', threads: key === 'hq_three' ? ['m1'] : /city|region/.test(key) ? ['m2'] : [] });
    emit('message', key);
  }
  function draft(m) {
    const d = Object.assign({ id: 'out' + (++S.seq), dir: 'out', type: 'discovery', title: 'Field report', location: null, observation: '', source: 'Player observation', status: 'observed', attach: [], request: '', state: 'Draft', created: S.play, replyTo: null }, m);
    S.msgs.push(d); emit('draft', d); return d;
  }
  function after(sec, kind, arg) { S.timers.push({ at: S.play + sec, kind, arg }); }
  function transmit(id, connected) {
    const m = S.msgs.find(m => m.id === id && m.dir === 'out');
    if (!m || !['Draft', 'Queued', 'Failed'].includes(m.state)) return m?.state || null;
    if (!connected) { m.state = 'Queued'; emit('outbox', m); return m.state; }
    m.state = 'Transmitting'; after(2, 'sent', id); emit('outbox', m); return m.state;
  }
  function flushQueue(connected) { if (connected) for (const m of S.msgs) if (m.state === 'Queued') transmit(m.id, true); }
  function reply(msgId, key, connected) {
    const m = S.msgs.find(m => m.id === msgId), r = m?.replies?.find(r => r[0] === key);
    if (!r || m.answered) return null;
    m.answered = key;
    const d = draft({ type: 'reply', title: 'Reply: ' + m.title, observation: r[1], replyTo: msgId, replyKey: key });
    transmit(d.id, connected); return d;
  }
  const isCityReport = m => m.type !== 'reply' && m.attach.some(a => S.notes.find(n => n.id === a)?.location === 'city');
  function onSent(m) {
    m.state = 'Sent'; m.sentAt = S.play;
    record({ id: 'tx-' + m.id, cat: 'Transmissions', title: m.title, text: m.observation, source: 'My transmission', status: m.status });
    if (m.type === 'station') { flag('stationReport'); after(4, 'in', 'hq_three'); after(3, 'ack', m.id); }
    else if (isCityReport(m)) { flag('fieldReport'); after(4, 'ack', m.id); after(5, 'in', 'hq_ack'); after(18, 'in', 'hq_city'); }
    else { after(6, 'ack', m.id); if (m.replyKey === 'ask') after(8, 'in', 'hq_ask'); }
  }
  function tick(dt) {
    S.play += dt;
    for (let i = 0; i < S.timers.length; i++) {
      const t = S.timers[i]; if (t.at > S.play) continue;
      S.timers.splice(i--, 1);
      const m = S.msgs.find(m => m.id === t.arg);
      if (t.kind === 'sent' && m) onSent(m);
      else if (t.kind === 'ack' && m && m.state === 'Sent') m.state = 'Acknowledged';
      else if (t.kind === 'in') { receive(t.arg); if (t.arg === 'hq_city') for (const o of S.msgs) if (o.dir === 'out' && isCityReport(o)) o.state = 'Replied'; }
      emit('outbox');
    }
  }

  return { get S() { return S; }, load(s) { S = s; sync(); }, flag, search, current, record, hypothesis, place, placeState, addItem, removeItem, useItem, itemDef, choose, depart, returnToBase, receive, draft, transmit, flushQueue, reply, tick, sync };
}

// ---------- saves: write to a temp key, validate, then replace. Autosave keeps one backup. ----------
export function migrate(s) {
  if (!s || typeof s !== 'object' || !Number.isInteger(s.saveVersion) || s.saveVersion > SAVE_VERSION) return null;
  if (!Array.isArray(s.notes) || !Array.isArray(s.msgs) || !Array.isArray(s.bag) || !s.player || !s.flags) return null;
  const base = fresh(), out = Object.assign(base, s);
  out.flags.searched ||= {};
  out.settings = cloneSettings(s.settings); // older saves lack the newer options
  out.companions = cloneCompanions(s.companions);
  out.bag = out.bag.filter(i => i && typeof i.id === 'string').map(i => ({ ...i, qty: Math.max(1, Math.min(STACK, Math.floor(+i.qty) || 1)) }));
  const uniq = a => [...new Map(a.map(x => [x.id, x])).values()];
  out.notes = uniq(out.notes); out.msgs = uniq(out.msgs); out.saveVersion = SAVE_VERSION;
  return out;
}
export function createSaves(storage, prefix = 'drifter.') {
  const read = k => { try { const raw = storage.getItem(prefix + k); return raw ? migrate(JSON.parse(raw)) : null; } catch { return null; } };
  const raw = k => { try { return storage.getItem(prefix + k); } catch { return null; } };
  function write(k, state) {
    try {
      const text = JSON.stringify(Object.assign({}, state, { savedAt: new Date().toISOString() }));
      storage.setItem(prefix + 'tmp', text);
      if (!migrate(JSON.parse(storage.getItem(prefix + 'tmp')))) return false;
      if (k === 'auto' && read('auto')) storage.setItem(prefix + 'backup', raw('auto'));
      storage.setItem(prefix + k, text); storage.removeItem(prefix + 'tmp'); return true;
    } catch { return false; }
  }
  return {
    write, read,
    corrupt: k => !!raw(k) && !read(k),
    list: () => ['auto', 'backup', ...SLOTS].map(k => ({ key: k, state: read(k), corrupt: !!raw(k) && !read(k) })),
    latest: () => read('auto') || read('backup'),
  };
}
export function exportSaveData(state) {
  return JSON.stringify(Object.assign({}, state, { savedAt: new Date().toISOString() }), null, 2);
}
export function parseSaveImport(text) {
  if (typeof text !== 'string' || !text.trim()) return { ok: false, state: null, error: 'The file is empty.' };
  try {
    const raw = JSON.parse(text);
    const state = migrate(raw);
    if (!state) return { ok: false, state: null, error: 'That file is not a valid save for this build.' };
    return { ok: true, state, error: null };
  } catch {
    return { ok: false, state: null, error: 'Could not read JSON from that file.' };
  }
}
