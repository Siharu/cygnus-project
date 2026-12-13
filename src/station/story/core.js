// ===== STORY CORE — state, rules and saves. No DOM, no Three.js (tested with node).
import { OBJECTIVES, OPTIONAL, PLACES, MESSAGES, ITEMS, SUBJECTS } from './content.js';

export const SAVE_VERSION = 2, BUILD = 'act1-2026.11.30';
// ---- the Logbook is one book of 509 pages. 9 are strictly the Drifter's own information (so a Drifter who finds the book after a death
// can recover it); the other 500 hold notes. Note count is unlimited, several notes share a page (docs/WNCORE_SPEC section 3.3).
export const BOOK_PAGES = 509, OWN_PAGES = 9, NOTE_PAGES = BOOK_PAGES - OWN_PAGES;
// OPEN (spec section 9, question 3): how many notes fit on a page is not decided. 3 is the spec's suggestion for text notes.
// A sketch or a map takes a whole page. Change only this number once it is decided.
export const NOTES_PER_PAGE = 3;
export const DISPOSITIONS = ['sent', 'private', 'later'];       // a note's disposition is one of these, or null (never asked)
export const KEYPRESS_KINDS = ['creature', 'animal', 'person']; // notes the player writes with a key press
export const pageCost = n => n && (n.kind === 'sketch' || n.kind === 'map') ? 1 : 1 / NOTES_PER_PAGE;
const r6 = x => Math.round(x * 1e6) / 1e6;
export const pagesUsed = notes => r6(notes.reduce((a, n) => a + (Number.isFinite(n.pages) && n.pages > 0 ? n.pages : pageCost(n)), 0));
export const bookState = S => { const used = pagesUsed(S.notes); return { total: BOOK_PAGES, own: OWN_PAGES, notePages: NOTE_PAGES, used, left: Math.max(0, r6(NOTE_PAGES - used)), full: used >= NOTE_PAGES }; };
export const BAG_SLOTS = 12, STACK = 5, SLOTS = ['slot1', 'slot2', 'slot3'];
export const BIMO_EXP_AREAS = ['meadow', 'silvan', 'overlook', 'city'];
export const BIMO_SCAVENGE_POOL = [
  { id: 'tinned_food', n: 'Tinned food', cat: 'Supplies', d: 'Dented tin brought back by Bimo.', use: { food: 0.32, water: 0 } },
  { id: 'snack_bar', n: 'Ration bar', cat: 'Supplies', d: 'Foil-wrapped bar, dry and intact.', use: { food: 0.24, water: 0 } },
  { id: 'instant_noodles', n: 'Dry noodles', cat: 'Supplies', d: 'Sealed pack, light to carry.', use: { food: 0.26, water: 0 } },
  { id: 'water_bottle', n: 'Water bottle', cat: 'Supplies', d: 'Sealed drinking water.', use: { food: 0, water: 0.35 } },
  { id: 'juice_carton', n: 'Juice carton', cat: 'Supplies', d: 'Small boxed drink from a pack.', use: { food: 0.08, water: 0.24 } },
  { id: 'soda_can', n: 'Soda can', cat: 'Supplies', d: 'Cold metal can, still sealed.', use: { food: 0.05, water: 0.22 } },
];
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
// OPEN: the spec says Mara has the day desk and Ilyas the night desk but gives no hours. These are placeholders.
export const DAY_START = 6, DAY_END = 18;
export const isDay = hour => Number.isFinite(hour) ? hour >= DAY_START && hour < DAY_END : true;
// device preferences: also kept outside the save (game.js), so they survive new games and slot loads
export const DEFAULT_KEYS = {
  note: 'KeyT',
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
  tod: 'cycle', mood: true, dev: false,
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
    book: { total: BOOK_PAGES, reserved: OWN_PAGES, used: 0 },
    bag: [{ id: 'fieldkit', qty: 1 }], quick: null, places: { station: { state: 'reported' } }, msgs: [], timers: [], read: {},
    companion: null, companions: cloneCompanions(), bimoExp: null, locked: false, player: { map: 0, x: -6.5, z: 13.5 }, vit: { food: .85, water: .8 }, taken: [], settings: cloneSettings(),
    time: { day: 0, hour: 7.4 } };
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
    const n = Object.assign({ cat: 'Field notes', source: 'My own observation', status: 'observed', event: null, received: S.play, location: null, threads: [], pinned: false, memo: '', kind: null, disposition: null }, e);
    // disposition: 'sent' (WNCORE has it), 'private' (kept by the Drifter), 'later' (waiting), null (never asked). WNCORE messages and
    // our own transmissions are written already shared, so they pass 'sent'.
    if (!DISPOSITIONS.includes(n.disposition)) n.disposition = null;
    if (!Number.isFinite(n.pages) || n.pages <= 0) n.pages = pageCost(n);
    S.notes.push(n); S.book ||= { total: BOOK_PAGES, reserved: OWN_PAGES, used: 0 }; S.book.used = pagesUsed(S.notes); emit('note', n); return n;
  }
  function hypothesis(mystery, text, cites) {
    if (!text.trim() || !cites.length) return null;
    const h = { id: 'h' + (++S.seq), mystery, text: text.trim(), cites: [...cites], kind: 'hypothesis', at: S.play };
    S.hyps.push(h); return h;
  }

  // ---------- noting what the Drifter sees (spec section 3) ----------
  // A creature, animal or person is written when the player presses the note key. The prompt after it (send / keep private / decide later)
  // is decide(). A repeat of something already in the book is an encore and writes itself.
  function noteSubject(id, extra = {}) {
    const sub = SUBJECTS[id]; if (!sub) return null;
    return record({ id, ...sub, location: extra.location ?? sub.location ?? null });
  }
  function encore(id) {
    const orig = S.notes.find(n => n.id === id); if (!orig) return null;
    const old = S.notes.find(n => n.id === 'enc-' + id);
    if (old) { old.seen = (old.seen || 2) + 1; emit('note', old); return old; }   // later repeats count on the same encore note
    // written already shared: it follows the first note (a private first note keeps its encore private, an undecided one waits)
    return record({ id: 'enc-' + id, cat: orig.cat, title: 'Seen again: ' + orig.title, text: 'I saw this again. It is already in the book.', source: orig.source, status: orig.status, location: orig.location,
      threads: [...orig.threads], kind: orig.kind, disposition: orig.disposition === 'sent' ? 'sent' : orig.disposition === 'private' ? 'private' : 'later', encoreOf: id, seen: 2 });
  }
  // d: 'sent' | 'private' | 'later'. Returns { note, draft } (draft only when sent) or null when the choice is not allowed.
  // A sent note is final. OPEN: whether a private note can be shared later is not decided, so for now it cannot.
  function decide(id, d, opt = {}) {
    const n = S.notes.find(x => x.id === id);
    if (!n || !DISPOSITIONS.includes(d) || n.disposition === 'sent' || n.disposition === 'private') return null;
    n.disposition = d; emit('note', n);
    return { note: n, draft: d === 'sent' ? sendNote(n, opt) : null };
  }
  // WNCORE either gives a task or says it is the Drifter's call. Which one is not decided in the spec; for now: the day desk gives a
  // creature note a task, everything else is the Drifter's call, and a person always goes to Sen.
  function sendNote(n, { connected = false, day = true } = {}) {
    const person = n.kind === 'person', creature = n.kind === 'creature';
    const key = person ? 'wn_person' : creature && day ? 'wn_task_day' : day ? 'wn_call_day' : 'wn_call_night';
    const d = draft({ type: person ? 'survivor sighting' : creature ? 'hazard' : 'discovery', title: n.title, location: n.location, observation: n.text, status: n.status, attach: [n.id], noteId: n.id, wnKey: key });
    transmit(d.id, connected); return d;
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
    if (name === 'Bimo' && S.bimoExp) return { ok: false, why: 'Bimo is out on an expedition.' };
    S.companion = name; S.locked = false; if (name) flag('chosen'); emit('companion'); return { ok: true };
  }
  function sendBimoExpedition(area, durationSec = 45) {
    if (!('OP-06' in S.done)) return { ok: false, why: 'Not yet. There is more to learn here first.' };
    if (S.bimoExp) return { ok: false, why: 'Bimo is already out on an expedition.' };
    if (!BIMO_EXP_AREAS.includes(area) || !PLACES[area]) return { ok: false, why: 'Unknown area.' };
    if (S.companion === 'Bimo') S.companion = null;
    const total = Math.max(1, +durationSec || 45);
    S.bimoExp = { area, rem: total, total, startedAt: S.play };
    emit('companion');
    return { ok: true, exp: S.bimoExp };
  }
  function completeBimoExpedition(rnd = Math.random) {
    const exp = S.bimoExp;
    if (!exp) return null;
    S.bimoExp = null;
    const area = exp.area, info = PLACES[area] || { n: area };
    const prevState = placeState(area);
    // Updates the map as 'scouted' (approximate) ONLY — player must visit and verify it themselves
    place(area, 'scouted', { source: 'Bimo (expedition — unverified)', dx: (rnd() - 0.5) * 9, dy: (rnd() - 0.5) * 9 });
    const foods = BIMO_SCAVENGE_POOL.filter(x => x.use.food > x.use.water);
    const drinks = BIMO_SCAVENGE_POOL.filter(x => x.use.water >= x.use.food);
    const picks = [foods[Math.floor(rnd() * foods.length) % foods.length], drinks[Math.floor(rnd() * drinks.length) % drinks.length]];
    const found = [], dropped = [];
    for (const it of picks) {
      if (addItem(it.id, it)) found.push(it);
      else dropped.push(it);
    }
    const itemsText = found.length ? found.map(x => x.n).join(' and ') : 'nothing the bag could hold';
    const mapText = (prevState === 'visited' || prevState === 'verified') ? 'No new ground beyond what I already saw.' : 'Marked an approximate route on the chart — needs verification on foot.';
    record({
      id: 'bimo-exp-' + Math.floor(S.play) + '-' + (++S.seq),
      cat: 'Field notes',
      title: 'Bimo expedition: ' + info.n,
      text: 'Bimo came back from ' + info.n + ' with ' + itemsText + '. ' + mapText,
      source: 'Companion scouting (Bimo)',
      status: 'unverified',
      location: area,
      threads: area === 'city' ? ['m2'] : [],
    });
    emit('companion');
    return { area, placeName: info.n, found, dropped, prevState };
  }
  function depart() { if (!S.companion) return false; S.locked = true; return true; }
  function returnToBase() { S.locked = false; flushQueue(false); }

  // ---------- WNCORE ----------
  function receive(key) {
    if (S.msgs.some(m => m.id === key)) return;
    const d = MESSAGES[key];
    S.msgs.push({ id: key, dir: 'in', from: d.from, kind: d.kind, title: d.title, body: d.body, replies: d.replies || null, event: null, received: S.play, read: false });
    record({ id: 'msg-' + key, cat: 'Reports', title: d.title, text: d.body, source: d.from, status: 'reported', disposition: 'sent', threads: key === 'hq_three' ? ['m1'] : /city|region/.test(key) ? ['m2'] : [] });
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
    record({ id: 'tx-' + m.id, cat: 'Transmissions', title: m.title, text: m.observation, source: 'My transmission', status: m.status, disposition: 'sent' });
    if (m.type === 'station') { flag('stationReport'); after(4, 'in', 'hq_three'); after(3, 'ack', m.id); }
    else if (m.wnKey) { after(6, 'ack', m.id); after(8, 'in', m.wnKey); }   // a single note sent on its own is not the city field report
    else if (isCityReport(m)) { flag('fieldReport'); after(4, 'ack', m.id); after(5, 'in', 'hq_ack'); after(18, 'in', 'hq_city'); }
    else {
      after(6, 'ack', m.id); if (m.replyKey === 'ask') after(8, 'in', 'hq_ask');
      const fu = m.replyTo && m.replyKey ? m.replyTo + '_' + m.replyKey : null;   // a reply may have its own follow-up
      if (fu && MESSAGES[fu]) after(8, 'in', fu);
    }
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

  return { get S() { return S; }, load(s) { S = s; sync(); }, book: () => bookState(S), noteSubject, encore, decide, flag, search, current, record, hypothesis, place, placeState, addItem, removeItem, useItem, itemDef, choose, sendBimoExpedition, completeBimoExpedition, depart, returnToBase, receive, draft, transmit, flushQueue, reply, tick, sync };
}

// ---------- saves: write to a temp key, validate, then replace. Autosave keeps one backup. ----------
export function migrate(s) {
  if (!s || typeof s !== 'object' || !Number.isInteger(s.saveVersion) || s.saveVersion > SAVE_VERSION) return null;
  if (!Array.isArray(s.notes) || !Array.isArray(s.msgs) || !Array.isArray(s.bag) || !s.player || !s.flags) return null;
  const base = fresh(), out = Object.assign(base, s);
  out.flags.searched ||= {};
  out.settings = cloneSettings(s.settings); // older saves lack the newer options
  out.companions = cloneCompanions(s.companions);
  out.bimoExp = (s.bimoExp && typeof s.bimoExp === 'object' && BIMO_EXP_AREAS.includes(s.bimoExp.area) && Number.isFinite(s.bimoExp.rem) && s.bimoExp.rem > 0)
    ? { area: s.bimoExp.area, rem: s.bimoExp.rem, total: Number.isFinite(s.bimoExp.total) ? s.bimoExp.total : s.bimoExp.rem, startedAt: Number.isFinite(s.bimoExp.startedAt) ? s.bimoExp.startedAt : 0 }
    : null;
  out.bag = out.bag.filter(i => i && typeof i.id === 'string').map(i => ({ ...i, qty: Math.max(1, Math.min(STACK, Math.floor(+i.qty) || 1)) }));
  const t = s.time && typeof s.time === 'object' ? s.time : null;
  out.time = {
    day: t && Number.isFinite(+t.day) && +t.day >= 0 ? Math.floor(+t.day) : 0,
    hour: t && Number.isFinite(+t.hour) ? (((+t.hour) % 24) + 24) % 24 : 7.4,
  };
  const uniq = a => [...new Map(a.map(x => [x.id, x])).values()];
  out.notes = uniq(out.notes); out.msgs = uniq(out.msgs);
  // version 2: every note gains disposition, kind and pages; the save gains the page counter. Nothing is dropped, and old notes are not
  // asked about retroactively (disposition stays null) except those WNCORE already has.
  out.notes = out.notes.map(n => {
    const id = String(n.id), kind = KEYPRESS_KINDS.includes(n.kind) || n.kind === 'sketch' || n.kind === 'map' ? n.kind : /^husk-/.test(id) ? 'creature' : id === 'figure' ? 'person' : null;
    return { ...n, kind,
      disposition: DISPOSITIONS.includes(n.disposition) ? n.disposition : /^(msg-|tx-|radio-)/.test(id) ? 'sent' : null,
      pages: Number.isFinite(n.pages) && n.pages > 0 ? n.pages : pageCost({ kind }) };
  });
  out.book = { total: BOOK_PAGES, reserved: OWN_PAGES, used: pagesUsed(out.notes) };
  out.saveVersion = SAVE_VERSION;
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
