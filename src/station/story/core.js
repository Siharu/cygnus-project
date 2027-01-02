import {backroomSaveAllowed} from '../backrooms_layout.js';
// ===== STORY CORE — state, rules and saves. No DOM, no Three.js (tested with node).
import { normalizeEquippedWeapon } from '../secret_weapon.js';
import { normalizeSurvival, restoreSurvival } from '../vitals.js';
import { normalizeContacts } from './contact_review.js';
import { REGION_LAYOUT, REGION_IDS, migrateRegionLayout, SHIP_DECK_LAYOUT, shipDeckSpawn } from './region_migration.js';
import { normalizeExploration } from './chart_exploration.js';
import { OBJECTIVES, OPTIONAL, PLACES, MESSAGES, ITEMS, SUBJECTS, FORUM, huskText, visibleThreads, onlineOperators } from './content.js';

export const SAVE_VERSION = 5, BUILD = 'act1-2026.11.30';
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
// Packed rations and sealed drinks do not respawn. A cleared area can still be scouted.
export const BIMO_SCAVENGE_TRIPS = 2;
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
// OPEN (spec 10.5): how long is "a long stretch" of silence is not decided. Conservative placeholders in seconds of play: one in-game hour is
// about 44 s at the default day cycle, so these are many in-game hours. Change only these numbers once decided.
export const SILENCE_NO_LINK_SEC = 900;      // OPEN: outside with no relay link for this long -> Ilyas asks at the next terminal visit
export const SILENCE_SAME_SPOT_SEC = 300;    // OPEN: staying near one spot for this long -> Mara asks at the next terminal visit
export const SAME_SPOT_RADIUS = 6;           // OPEN: world units that still count as "the same spot"
export const SILENCE_EMPTY_SEC = 600;        // OPEN: time on ground the station sheet does not show before Mara asks (spec 10.8D says "an hour" in game time, about 44 s of play each; day/night hours are open)
export const SILENCE_ANSWER_SEC = 120;       // OPEN: how long Mara waits for an answer to the quiet-stretch question
export const BUSY_QUEUE = 3;                 // OPEN: outgoing messages in flight at once before the desk says it is busy (spec 10.7)
export const TALK_MAX = 2;                    // spec 10.6 gives two lines per operator
export const TALK_QUIET_SEC = 30;            // OPEN: how long the line must be quiet before a past-life offer
export const FAR_FROM_SIGHTING = 60;         // OPEN: world units from the last sighting that count as "far" (same map). Different named places are always far.
// The big reporting choices are a few NAMED threads, not a count of skipped Husks (spec 4.1). The Unknown Man (m3) is the first.
export const NAMED_THREADS = ['m3'];
export const REPORT_STYLES = ['open', 'selective', 'silent'];
// device preferences: also kept outside the save (game.js), so they survive new games and slot loads
export const DEFAULT_KEYS = {
  note: 'KeyT',
  up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD',
  run: 'ShiftLeft', swing: 'Space', roll: 'KeyV', act: 'KeyE', focus: 'KeyX',
  rest: 'KeyR', log: 'Tab', bag: 'KeyB', map: 'KeyG',
  sneak: 'KeyC', scout: 'KeyF', quick: 'KeyQ', menu: 'KeyO',
  compass: 'KeyN', mute: 'KeyM', help: 'KeyH',
};
export const DEFAULT_SETTINGS = {
  text: 1, hud: 1, worldZoom: 1, calm: false, vol: 1, mute: false, gfx: 1.5,
  volAmb: 1, volRadio: 1, volSfx: 1, volMusic: .65,
  bright: 1,
  fxRain: true, fxFlash: true, fxGlitch: true, fxSway: true,
  combatCueContrast: false, showCombatStamina: false,
  envTier: -1, qWeather: 1, qShadows: true, qHalos: true,
  outline: true,
  pauseBlur: true,
  cinematicBars: false,
  tod: 'cycle', mood: true, dev: false, devPlacement: false, devOverlap: false, devOversize: false,
  keys: { ...DEFAULT_KEYS },
};
export function cloneSettings(src) {
  const s = src && typeof src === 'object' ? src : {};
  const out = { ...DEFAULT_SETTINGS, ...s };
  // Saves can now move from a different browser origin or an offline archive.
  // Never let a damaged preference send NaN/zero dimensions to WebGL or NaN
  // to an AudioParam. Keep real slider values (including muted bus = zero).
  const ranges = {
    text: [.85, 1.3], hud: [.85, 1.3], worldZoom: [1, 1.5], bright: [.75, 1.35], gfx: [1, 2],
    vol: [0, 1], volAmb: [0, 1], volRadio: [0, 1], volSfx: [0, 1], volMusic: [0, 1],
    qWeather: [0, 1],
  };
  for (const [key, [min, max]] of Object.entries(ranges)) {
    out[key] = Number.isFinite(out[key]) ? Math.max(min, Math.min(max, out[key])) : DEFAULT_SETTINGS[key];
  }
  if (![-1, 0, 1, 2].includes(out.envTier)) out.envTier = DEFAULT_SETTINGS.envTier;
  if (!['cycle', 'dawn', 'day', 'dusk', 'night'].includes(out.tod)) out.tod = DEFAULT_SETTINGS.tod;
  for (const key of Object.keys(DEFAULT_SETTINGS)) {
    if (typeof DEFAULT_SETTINGS[key] === 'boolean' && typeof out[key] !== 'boolean') out[key] = DEFAULT_SETTINGS[key];
  }
  out.keys = { ...DEFAULT_KEYS, ...(s.keys && typeof s.keys === 'object' ? s.keys : {}) };
  for (const key of Object.keys(DEFAULT_KEYS)) {
    const code = out.keys[key];
    if (typeof code !== 'string' || !code || code === 'Escape') out.keys[key] = DEFAULT_KEYS[key];
  }
  // Older settings may already use X for another action. Give the new
  // focus control an unused fallback without rewriting an existing binding.
  if (Object.entries(out.keys).some(([id,code])=>id!=='focus'&&code===out.keys.focus)) {
    const used=new Set(Object.entries(out.keys).filter(([id])=>id!=='focus').map(([,code])=>code));
    out.keys.focus=['KeyX','KeyZ','KeyJ','KeyK','KeyU','BracketRight','Backquote'].find(c=>!used.has(c))||'F8';
  }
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

// ---------- Husk report follow-up (spec 4.3 / 10.4): ONE question, the first match of these four ----------
// 1 marked "heard only" · 2 more than one · 3 far from the last sighting (skipped when there is no last sighting: a location is never invented) · 4 otherwise
export function huskFar(f, last) {
  if (!last) return false;
  const sameMap = f.map != null && last.map != null && f.map === last.map;
  if (sameMap && [f.x, f.z, last.x, last.z].every(Number.isFinite)) return Math.hypot(f.x - last.x, f.z - last.z) > FAR_FROM_SIGHTING;
  if (f.where && last.location) return f.where !== last.location;
  return false;
}
export const huskRule = (f, last) => f.sense === 'heard' ? 'heard' : f.count === 'many' ? 'many' : huskFar(f, last) ? 'far' : 'else';

// ---------- named threads and the reporting style (spec 4.1). Only flags and an accessor: no ending text, no consequences. ----------
// open = the Drifter reported it; selective = something on it was kept private; silent = nothing reported. A note that is merely undecided is not a report.
export function deriveThreads(S) {
  const sent = new Set();
  for (const m of S.msgs) if (m.dir === 'out' && ['Queued', 'Transmitting', 'Sent', 'Acknowledged', 'Replied'].includes(m.state)) for (const a of m.attach || []) sent.add(a);
  const own = n => n.cat !== 'Reports' && n.cat !== 'Transmissions' && !n.encoreOf;
  const out = {};
  for (const t of NAMED_THREADS) {
    const ns = S.notes.filter(n => own(n) && (n.threads || []).includes(t));
    const held = ns.some(n => n.disposition === 'private' && !sent.has(n.id)), told = ns.some(n => n.disposition === 'sent' || sent.has(n.id));
    out[t] = held ? 'selective' : told ? 'open' : 'silent';
  }
  return out;
}
export function reportingStyle(S) {
  const threads = deriveThreads(S), v = Object.values(threads);
  return { style: !v.length ? 'silent' : v.every(x => x === v[0]) ? v[0] : 'selective', threads };
}

// ---------- forum (spec 6): what the board shows right now, and who is on it ----------
export { visibleThreads, onlineOperators };   // defined in content.js (forum.js may only import content.js)

export function fresh() {
  return { saveVersion: SAVE_VERSION, build: BUILD, regionLayout: REGION_LAYOUT, shipDeckLayout:SHIP_DECK_LAYOUT, play: 0, seq: 0, done: {}, flags: { searched: {} }, notes: [], hyps: [], pins: [], exploration: {}, thinkthunk: {}, contacts: [],
    book: { total: BOOK_PAGES, reserved: OWN_PAGES, used: 0 },
    bag: [{ id: 'fieldkit', qty: 1 }], quick: null, equippedWeapon: null, places: { station: { state: 'reported' } }, msgs: [], timers: [], read: {},
    companion: null, companions: cloneCompanions(), bimoExp: null, locked: false, player: { map: 0, x: -6.5, z: 13.5 }, vit: { food: .85, water: .8, warmth: 1, wetness: 0, cold: false }, taken: [], settings: cloneSettings(),
    time: { day: 0, hour: 7.4 },
    // version 3: last Husk sighting, terminal visits, messages held for the next visit, silence watch, forum unlocks, report keys, named-thread states
    husk: { last: null }, term: { visits: 0 }, pending: [], watch: { linkAt: 0, noLinkAsked: false, spot: null, emptyAt: 0, emptyAsked: false }, talk: { mara: 0, ilyas: 0, sen: 0, last: 0 }, forum: { fired: {}, shown: {} }, reported: {}, threads: {} };
}

// version 3 fields on any state (a fresh one, a loaded one, or a hand-built one in a test). Never drops anything it does not understand.
const plain = (v, d) => v && typeof v === 'object' && !Array.isArray(v) ? { ...d, ...v } : d;
export function ensureV3(s) {
  s.husk = plain(s.husk, { last: null });
  s.term = plain(s.term, { visits: 0 }); if (!Number.isFinite(s.term.visits) || s.term.visits < 0) s.term.visits = 0;
  s.pending = (Array.isArray(s.pending) ? s.pending : []).filter(p => p && typeof p.key === 'string' && MESSAGES[p.key]).map(p => ({ key: p.key, visit: Number.isFinite(p.visit) ? p.visit : 0 }));
  s.watch = plain(s.watch, { linkAt: 0, noLinkAsked: false, spot: null, emptyAt: 0, emptyAsked: false });
  s.talk = plain(s.talk, { mara: 0, ilyas: 0, sen: 0, last: 0 }); for (const k of ['mara', 'ilyas', 'sen', 'last']) if (!Number.isFinite(s.talk[k])) s.talk[k] = 0; if (!Number.isFinite(s.watch.linkAt)) s.watch.linkAt = 0;
  s.forum = plain(s.forum, { fired: {}, shown: {} }); s.forum.fired = plain(s.forum.fired, {}); s.forum.shown = plain(s.forum.shown, {});
  s.reported = plain(s.reported, {}); s.threads = plain(s.threads, {});
  s.timers = Array.isArray(s.timers) ? s.timers : [];
  normalizeEquippedWeapon(s);
  return s;
}

// The opening handover is a question thread, not a single-choice message.
export const HQ_INQUIRY_KEYS = Object.freeze(['who','when','what']);
const HQ_INQUIRY_VERSION = 1;
const hqAdvanced = f => !!(f?.barking || f?.bimoOut || f?.bimoScoutDemo || f?.shuMet || f?.wtower || f?.wtch || f?.survey || f?.cityCall);
function normalizeHqHandover(S) {
  const message=S.msgs?.find(m=>m.id==='hq_missing');
  if(!message || !S.flags?.chapterOne || message.inquiryVersion===HQ_INQUIRY_VERSION)return;
  message.inquiryVersion=HQ_INQUIRY_VERSION;
  // Never re-lock a character who already left the original handover.
  // Do not manufacture answers, notes or a new outgoing transmission.
  if(hqAdvanced(S.flags)){message.inquiryGrandfathered=true;return;}
  // A legacy choice is recoverable via its real saved outbox / incoming record.
  // An early "copy" remains in the log, but must be explicitly acknowledged
  // after all inquiries. The already-sent message is never transmitted twice.
  delete message.answered;
  delete message.inquiryAcknowledged;
}
export function hqHandoverState(S) {
  const msgs=S.msgs||[], message=msgs.find(m=>m.id==='hq_missing');
  const row=key=>{
    const outgoing=msgs.find(m=>m.dir==='out'&&m.replyTo==='hq_missing'&&m.replyKey===key);
    const response=msgs.find(m=>m.dir==='in'&&m.id==='hq_missing_'+key);
    const label=message?.replies?.find(r=>r[0]===key)?.[1]||MESSAGES.hq_missing.replies.find(r=>r[0]===key)?.[1];
    const status=outgoing?(response?.read?'read':response?'received':'pending'):'available';
    return {key,label,outgoing,response,status};
  };
  const rows=HQ_INQUIRY_KEYS.map(row), confirmation=row('copy');
  const answeredCount=rows.filter(r=>r.status==='read').length;
  // Legacy progression without a complete thread is intentionally preserved,
  // but never implies that three unasked questions have been answered.
  const grandfathered=!!message?.inquiryGrandfathered || (!!message&&message.inquiryVersion!==HQ_INQUIRY_VERSION&&hqAdvanced(S.flags));
  const acknowledged=!!message?.inquiryAcknowledged;
  const ready=answeredCount===rows.length;
  const complete=grandfathered || (ready&&acknowledged&&confirmation.status==='read');
  const pending=complete?null:(rows.find(r=>r.status==='pending'||r.status==='received')
    || (acknowledged?confirmation:null));
  const asked=rows.filter(r=>r.status==='read').sort((a,b)=>msgs.indexOf(a.outgoing)-msgs.indexOf(b.outgoing)).map(r=>r.key);
  return {message,rows,confirmation,answeredCount,ready,acknowledged,grandfathered,complete,pending,asked};
}

// version 4: exposure vitals (warmth=1, wetness=0, cold=false defaults for v1-v3 saves; strips transient cue timers).
export function ensureV4(s) {
  s.thinkthunk = plain(s.thinkthunk, {});
  s.contacts = normalizeContacts(s.contacts);
  s.exploration = normalizeExploration(s.exploration,s.places,s.flags);
  const v = s.vit && typeof s.vit === 'object' && !Array.isArray(s.vit) ? s.vit : {};
  const c01 = (x, d) => Number.isFinite(x) ? Math.max(0, Math.min(1, x)) : d;
  const warn = v.warn && typeof v.warn === 'object' && !Array.isArray(v.warn) ? { ...v.warn } : undefined;
  s.vit = {
    food: c01(v.food, 0.85),
    water: c01(v.water, 0.8),
    warmth: c01(v.warmth, 1),
    wetness: c01(v.wetness, 0),
    cold: !!v.cold,
    ...(Number.isFinite(v.coldExposure) && v.coldExposure > 0 ? { coldExposure: v.coldExposure } : {}),
    ...(Number.isFinite(v.coldRest) && v.coldRest > 0 ? { coldRest: c01(v.coldRest, 0) } : {}),
    ...(warn ? { warn } : {}),
    // Optional v4 fields: legacy saves begin at zero rather than inheriting an unknown fasting duration.
    ...(v.survival ? { survival: normalizeSurvival(v.survival) } : {}),
    ...(Number.isFinite(v.stamina) ? { stamina: c01(v.stamina, 1) } : {}),
    ...(Number.isFinite(v.hp) ? { hp: Math.max(1, Math.min(100, v.hp)) } : {}),
    ...(Number.isFinite(v.hp) && v.hp < 100 &&
      ['Bruised', 'Sprained', 'Injured arm', 'Bleeding', 'Exhausted'].includes(v.wound)
      ? { wound: v.wound } : {}),
    ...(Number.isFinite(v.safeUntil) && v.safeUntil > s.play
      ? { safeUntil: Math.min(s.play + 9, v.safeUntil) } : {}),
  };
  return s;
}

// Preserve what the report actually attached, not what Drifter learns later.
export function reportEvidence(S, message) {
  if (message?.evidence && ['none','unverified','skyline','visited'].includes(message.evidence.city)) return message.evidence;
  const attached = (message?.attach || []).map(id => S.notes.find(n => n.id === id)).filter(Boolean);
  const city = attached.filter(n => n.location === 'city');
  // A certainty label alone is not a firsthand visit. Only actual game
  // observations with original eyewitness provenance can establish presence.
  // A corroborated, remote, Bimo, HQ or user hypothesis stays provisional.
  const direct = n => n.source==='My own observation' &&
    ['observed','field-verified'].includes(n.status) &&
    /^(city|figure|sight-figure|husk-tree-line|husk-.+|ex-.+)$/.test(n.id) &&
    (!Number.isFinite(message?.created)||!Number.isFinite(n.received)||n.received<=message.created);
  const visits = city.some(direct) || (message?.type==='cityCall' && (message?.callContext || /^Modern city in ruins\./.test(message?.observation||'')));
  return { city: visits ? 'visited' : city.some(n=>n.id==='sighting') ? 'skyline' : city.length ? 'unverified' : !attached.length && message?.location==='city' ? 'unverified' : 'none', base: attached.some(n => n.id === 'army-base-sighting') };
}
const sentReport = m => m.dir === 'out' && ['Sent','Acknowledged','Replied'].includes(m.state);
export function priorReportKnowledge(S, before = Infinity, exclude = null) {
  const out = {city:'none',base:false};
  const rank = {none:0,unverified:1,skyline:2,visited:3};
  for (const m of S.msgs || []) {
    const sentAt=Number.isFinite(m.sentAt)?m.sentAt:S.notes.find(n=>n.id==='tx-'+m.id)?.received;
    if (!sentReport(m) || m.id === exclude || m.type === 'reply' ||
        (Number.isFinite(before) && (!Number.isFinite(sentAt)||sentAt>before))) continue;
    const evidence = reportEvidence(S,m);
    if (rank[evidence.city] > rank[out.city]) out.city = evidence.city;
    out.base ||= evidence.base;
  }
  return out;
}
export function mysteryThreads(id) {
  const key = String(id).replace(/^msg-/,'').split('#')[0];
  if (key==='deepwood-vista') return ['m6'];
  if (/^(hq_three|hq_missing(?:_.*)?|erina(?:_.*)?|survey)$/.test(key)) return ['m1'];
  if (/^(cityCall|wn_city_.*|wn_skyline(?:_known)?|wn_base(?:_known)?|hq_city|hq_region(?:_.*)?)$/.test(key)) return ['m2'];
  return [];
}
// Both road blockades share the prop label, but represent distinct locations.
export function examineRecordId(S,name,location) {
  const base='ex-'+name;
  if(!/blockade/i.test(name)||!['block_w','block_e'].includes(location))return base;
  // Keep the original ID (and any photo/attachment/memo referring to it) on
  // whichever barrier was recorded before the location-specific keys existed.
  return S.notes.some(n=>n.id===base&&n.location===location)?base:base+'-'+location;
}
export function readableEvidence(S,n) {
  if (!n.id.startsWith('msg-')) return true;
  const id = n.id.slice(4);
  return !!(S.msgs.find(m=>m.id===id)?.read || S.read?.['m:'+id]);
}
export function mysteryEvidence(S, mystery) {
  return S.notes.filter(n => readableEvidence(S,n) && [...(n.threads || []), ...mysteryThreads(n.id)].includes(mystery));
}

// Recover an interrupted persisted outbox, without replaying an acknowledged
// message or manufacturing a missing question, answer or observation.
function repairChapterPackets(S) {
  if(!S.flags?.chapterOne)return;
  const delivered=m=>['Sent','Acknowledged','Replied'].includes(m.state);
  const inbound=key=>S.msgs.some(m=>m.dir==='in'&&m.id===key)||S.timers.some(t=>t.kind==='in'&&String(t.arg).split('#')[0]===key);
  const schedule=(kind,arg,delay)=>{if(!S.timers.some(t=>t.kind===kind&&t.arg===arg))S.timers.push({kind,arg,at:S.play+delay});};
  for(const m of S.msgs){
    if(m.dir!=='out')continue;
    const reply=m.type==='reply'&&['hq_missing','erina'].includes(m.replyTo);
    if(!reply&&!['station','survey','cityCall'].includes(m.type))continue;
    if(m.state==='Transmitting')schedule('sent',m.id,2);
    if(!delivered(m))continue;
    if(m.type==='station')S.flags.stationReport=true;
    if(['survey','cityCall'].includes(m.type))S.flags[m.type+'Sent']=true;
    if(reply){
      const key=m.replyTo+'_'+m.replyKey;
      if(MESSAGES[key]&&!inbound(key))schedule('in',key+'#'+m.id,.65);
    }
  }
  if(S.flags.stationReport&&!hqAdvanced(S.flags)&&!inbound('hq_missing'))schedule('in','hq_missing',4);
}

export function createStory(state = fresh(), on = () => {}) {
  let S = ensureV4(ensureV3(state));
  normalizeHqHandover(S);
  repairChapterPackets(S);
  const emit = (name, data) => on(name, data);

  function sync() {
    let changed = true;
    while (changed) {
      changed = false;
      for (const o of OBJECTIVES) if (!(o.id in S.done) && o.needs.every(n => n in S.done) && o.done(S.flags)) { S.done[o.id] = S.play; changed = true; emit('objective', o); }
      for (const o of OPTIONAL) if (!(o.id in S.done) && o.done(S.flags)) { S.done[o.id] = S.play; emit('objective', o); }
    }
    // spec 10.2: the ground check arrives now; the general bulletin waits for the NEXT terminal visit, never with it
    if (!S.flags.chapterOne && 'OP-07' in S.done && !S.flags.sentRegion) { S.flags.sentRegion = 1; receive('hq_region'); hold('net_bulletin'); }
    scheduleForum(); forumCheck();
  }
  // a message that arrives at the next terminal visit (one per visit, so two never arrive together)
  function hold(key) { if (!S.msgs.some(m => m.id === key) && !S.pending.some(p => p.key === key)) S.pending.push({ key, visit: S.term.visits + 1 }); }
  function terminalVisit() {
    S.term.visits++;
    const i = S.pending.findIndex(p => p.visit <= S.term.visits), got = i >= 0 ? S.pending.splice(i, 1)[0].key : null;
    if (got) receive(got);
    for (const id of Object.keys(S.forum.fired)) if (S.forum.shown[id] == null) { S.forum.shown[id] = S.play; emit('forum', id); }   // the board updates once the terminal is used
    return got;
  }
  // ---------- forum posts (spec 6.4): real time while playing, story progress, and what was reported ----------
  function scheduleForum() {
    for (const f of FORUM) if (f.unlock?.after != null && S.forum.fired[f.id] == null && !S.timers.some(t => t.kind === 'post' && t.arg === f.id)) S.timers.push({ at: f.unlock.after, kind: 'post', arg: f.id });
  }
  function forumCheck() {
    for (const f of FORUM) {
      const u = f.unlock; if (!u || S.forum.fired[f.id] != null) continue;
      if (u.after != null && S.play < u.after) continue;
      if (u.flag && !(S.flags[u.flag] || u.flag in S.done)) continue;
      if (u.report && !S.reported[u.report]) continue;
      S.forum.fired[f.id] = S.play;
      if (!u.needsTerminal) S.forum.shown[f.id] = S.play;
    }
  }
  const syncThreads = () => { const r = reportingStyle(S); S.threads = r.threads; S.flags.reportingStyle = r.style; };
  function flag(k, v = true) {
    if (S.flags[k] === v) return; S.flags[k] = v;
    if (!S.flags.chapterOne && k === 'relayChecked' && v && !S.flags.relayDone) { S.flags.relayDone = 1; after(6, 'relay'); }   // spec 10.1: Mara closes the thread after the relay check
    sync();
  }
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
    S.notes.push(n); S.book ||= { total: BOOK_PAGES, reserved: OWN_PAGES, used: 0 }; S.book.used = pagesUsed(S.notes); syncThreads(); emit('note', n); return n;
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
    const n = record({ id, ...sub, location: extra.location ?? sub.location ?? null });
    if (/^husk-/.test(id) && n.location) S.husk.last = { location: n.location, x: null, z: null, map: null, at: S.play };   // the last place a Husk was seen
    return n;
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
    n.disposition = d; syncThreads(); emit('note', n);
    return { note: n, draft: d === 'sent' ? sendNote(n, opt) : null };
  }
  // WNCORE either gives a task or says it is the Drifter's call. Which one is not decided in the spec; for now: the day desk gives a
  // creature note a task, everything else is the Drifter's call, and a person always goes to Sen.
  function sendNote(n, { connected = false, day = true } = {}) {
    const person = n.kind === 'person', creature = n.kind === 'creature';
    const key = n.wnKey || (person ? 'wn_person' : creature && day ? 'wn_task_day' : day ? 'wn_call_day' : 'wn_call_night');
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
    normalizeEquippedWeapon(S);
    emit('bag'); return true;
  }
  function useItem(id) {
    const i = S.bag.find(i => i.id === id), u = i && itemDef(i).use;
    if (!u) return null;
    const d = itemDef(i);
    restoreSurvival(S.vit, u);
    removeItem(id); return d;
  }

  // ---------- companions ----------
  function choose(name, atBase) {
    if (!atBase) return { ok: false, why: 'The choice can only change at the base.' };
    if (name && (S.flags.chapterOne?!S.flags.shuMet:!('OP-06' in S.done))) return { ok: false, why: 'Not yet. There is more to learn here first.' };
    if (name === 'Bimo' && S.bimoExp) return { ok: false, why: 'Bimo is out on an expedition.' };
    S.companion = name; S.locked = false; if (name) flag('chosen'); emit('companion'); return { ok: true };
  }
  function sendBimoExpedition(area, durationSec = 45) {
    if (S.flags.chapterOne?!S.flags.shuMet:!('OP-06' in S.done)) return { ok: false, why: 'Not yet. There is more to learn here first.' };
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
    if (exp.cancelled) return null;
    const area = exp.area, info = PLACES[area] || { n: area };
    const prevState = placeState(area);
    // Updates the map as 'scouted' (approximate) ONLY — player must visit and verify it themselves
    place(area, 'scouted', { source: 'Bimo (expedition — unverified)', dx: (rnd() - 0.5) * 9, dy: (rnd() - 0.5) * 9 });
    const foods = BIMO_SCAVENGE_POOL.filter(x => x.use.food > x.use.water);
    const drinks = BIMO_SCAVENGE_POOL.filter(x => x.use.water >= x.use.food);
    const stockKey = 'bimoScavenge_' + area;
    const used = Math.max(0, Math.floor(Number(S.flags[stockKey]) || 0));
    const exhausted = used >= BIMO_SCAVENGE_TRIPS;
    const picks = exhausted ? [] : [foods[Math.floor(rnd() * foods.length) % foods.length], drinks[Math.floor(rnd() * drinks.length) % drinks.length]];
    const found = [], dropped = [];
    for (const it of picks) {
      if (addItem(it.id, it)) found.push(it);
      else dropped.push(it);
    }
    // Each completed supply sweep clears a small cache. A repeat scout yields no fresh tins.
    if (!exhausted) flag(stockKey, used + 1);
    const itemsText = found.length ? found.map(x => x.n).join(' and ') : exhausted ? 'no supplies left to scavenge' : 'nothing the bag could hold';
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
    return { area, placeName: info.n, found, dropped, prevState, exhausted };
  }
  function depart() { if (!S.companion) return false; S.locked = true; return true; }
  function returnToBase() { S.locked = false; flushQueue(false); }

  // ---------- WNCORE ----------
  // key may be 'key#uid': a repeating exchange (a second Husk report, a second note) gets its own message once the plain key is taken
  function receive(arg) {
    const [base, uid] = String(arg).split('#'), d = MESSAGES[base]; if (!d) return;
    const key = !S.msgs.some(m => m.id === base) ? base : uid ? base + '#' + uid : null;
    if (!key) return;
    const sentStation=base==='hq_missing'&&S.msgs.find(m=>m.dir==='out'&&m.type==='station');
    S.msgs.push({ id: key, dir: 'in', from: d.from, kind: d.kind, title: d.title, body: d.body, replies: d.replies || null, event: null, received: S.play, read: false, ...(S.flags.chapterOne&&base==='hq_missing'?{handoverVersion:2,inquiryVersion:HQ_INQUIRY_VERSION,...(sentStation&&Object.hasOwn(sentStation,'shiftFind')?{shiftFind:sentStation.shiftFind}:{})}:{}) });
    record({ id: 'msg-' + key, cat: 'Reports', title: d.title, text: d.body, source: d.from, status: 'reported', disposition: 'sent', threads: mysteryThreads(key) });
    if (base === 'silence_spot') after(SILENCE_ANSWER_SEC, 'noans', key);   // 10.8D: no answer -> "Noted. Waiting."
    if (d.next) after(6, 'in', d.next + '#' + (uid || key));   // a second desk follows on its own (spec 10.3: Ilyas asks Sen, Sen answers)
    emit('message', key);
  }
  function draft(m) {
    const d = Object.assign({ id: 'out' + (++S.seq), dir: 'out', type: 'discovery', title: 'Field report', location: null, observation: '', source: 'Player observation', status: 'observed', attach: [], request: '', state: 'Draft', created: S.play, replyTo: null }, m);
    if (S.flags.chapterOne && d.type !== 'reply') d.evidence = reportEvidence(S,d);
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
    if (!r) return null;
    if (msgId==='hq_missing'&&S.flags.chapterOne) {
      normalizeHqHandover(S);
      const thread=hqHandoverState(S);
      if(thread.complete||thread.pending||thread.acknowledged)return null;
      if(key==='copy'){
        if(!thread.ready)return null;
        m.answered='copy';m.inquiryAcknowledged=true;
        // Old unprogressed save may already contain an early acknowledgment.
        // Reconfirm it now without duplicating its outgoing/receipt record.
        if(thread.confirmation.outgoing){
          m.read=true;
          const previous=thread.confirmation.outgoing;
          if(['Draft','Failed','Queued'].includes(previous.state))transmit(previous.id,connected);
          emit('outbox',previous);return previous;
        }
      } else if(!thread.rows.some(row=>row.key===key&&row.status==='available'))return null;
      m.read=true;
    }else {
      if(m.answered)return null;
      // The terminal can answer directly, without opening the receiver first.
      if (S.flags.chapterOne) m.read = true;
      m.answered = key;
    }
    const d = draft({ type: 'reply', title: 'Reply: ' + m.title, observation: r[1], replyTo: msgId, replyKey: key });
    transmit(d.id, connected); return d;
  }
  const isCityReport = m => m.type !== 'reply' && m.attach.some(a => S.notes.find(n => n.id === a)?.location === 'city');
  // a city field report with no record attached (spec 10.3): Ilyas will not file it bare
  const isBareCity = m => m.type !== 'reply' && !m.wnKey && !m.husk && m.location === 'city' && !m.attach.length;
  // what this transmission tells the forum (spec 6.4): report keys. 'weird' = something that should not be there (the city, Husks inside it).
  function markReported(m) {
    const ks = [];
    if (m.type === 'station') ks.push('station');
    if (m.husk) { ks.push('husk'); if (m.husk.where) ks.push('husk:' + m.husk.where); if (m.husk.where === 'city') ks.push('weird'); }
    else if (m.wnKey) ks.push('note:' + (S.notes.find(n => n.id === m.noteId)?.kind || 'note'));
    else if (isCityReport(m)) ks.push('city', 'weird');
    if (S.flags.chapterOne && reportEvidence(S,m).base) ks.push('base','weird');
    for (const k of ks) S.reported[k] = true;
    syncThreads(); forumCheck();
  }
  function onSent(m) {
    const past = S.flags.chapterOne ? priorReportKnowledge(S,S.play,m.id) : {};
    if(S.flags.chapterOne && m.type==='cityCall' && !m.callPrior) m.callPrior=past;
    m.state = 'Sent'; m.sentAt = S.play;
    record({ id: 'tx-' + m.id, cat: 'Transmissions', title: m.title, text: m.observation, source: 'My transmission', status: m.status, disposition: 'sent' });
    const busy = S.msgs.filter(o => o.dir === 'out' && o !== m && ['Queued', 'Transmitting'].includes(o.state)).length >= BUSY_QUEUE;   // spec 10.7
    const night = m.husk?.day === false || m.day === false, desk = night ? 'ilyas' : 'mara', lag = busy ? 8 : 0;
    if (busy) after(5, 'in', 'busy_' + desk + '#' + m.id);
    if (m.type === 'station') { flag('stationReport'); after(4, 'in', S.flags.chapterOne ? 'hq_missing' : 'hq_three'); after(3, 'ack', m.id); }
    else if (S.flags.chapterOne && ['survey', 'cityCall'].includes(m.type)) {
      flag(m.type + 'Sent');
      after(2, 'ack', m.id);
    }
    else if (S.flags.chapterOne && m.type !== 'reply' && !m.husk && reportEvidence(S,m).city === 'skyline') {
      after(4,'ack',m.id); after(6+lag,'in',(past.city==='visited'||past.city==='skyline'||S.flags.cityCallSent?'wn_skyline_known#':'wn_skyline#')+m.id);
      if (reportEvidence(S,m).base) after(14+lag,'in',(past.base?'wn_base_known#':'wn_base#')+m.id);
    }
    else if (S.flags.chapterOne && m.type !== 'reply' && !m.husk && reportEvidence(S,m).city === 'unverified' && isCityReport(m)) {
      after(4,'ack',m.id);after(6+lag,'in','wn_city_unverified#'+m.id);
      if(reportEvidence(S,m).base)after(14+lag,'in',(past.base?'wn_base_known#':'wn_base#')+m.id);
    }
    else if (S.flags.chapterOne && m.type !== 'reply' && !m.husk && reportEvidence(S,m).base && reportEvidence(S,m).city === 'none') {
      after(4,'ack',m.id); after(6+lag,'in',(past.base?'wn_base_known#':'wn_base#')+m.id);
    }
    else if (m.wnKey) { after(6, 'ack', m.id); after(8 + lag, 'in', m.wnKey + '#' + m.id); }   // a single note sent on its own is not the city field report
    else if (m.husk) { after(6, 'ack', m.id); after(8 + lag, 'in', (night ? 'husk_night' : 'husk_q_' + m.husk.rule) + '#' + m.id); }   // exactly one follow-up
    else if (m.type !== 'reply' && (isCityReport(m) || isBareCity(m))) {
      // spec 10.3: Ilyas answers the observation line first, then files it (with a record) or will not (bare)
      const bare = !isCityReport(m);
      if (!bare && !S.flags.chapterOne) flag('fieldReport');
      after(4, 'ack', m.id);
      const verified=S.flags.chapterOne && reportEvidence(S,m).city==='visited';
      const already=verified&&(S.flags.cityCallSent||S.flags.cityCall||past.city==='visited');
      const firstConfirmation=verified&&!already&&past.city&&past.city!=='none';
      after(6+lag,'in',(already?'wn_city_known':firstConfirmation?'wn_city_confirm':S.flags.chapterOne&&!verified?'wn_city_unverified':'wn_city_obs'+(m.obsKey>=0&&m.obsKey<=3?m.obsKey:0))+'#'+m.id);
      if(!already)after(14+lag,'in',(bare?'wn_city_bare#':'wn_city_with#')+m.id);
      if(S.flags.chapterOne && reportEvidence(S,m).base) after(18+lag,'in',(past.base?'wn_base_known#':'wn_base#')+m.id);
    }
    else {
      after(6, 'ack', m.id);
      if (m.replyKey === 'ask') { after(8, 'in', 'hq_ask'); if (S.flags.relayDone && m.replyTo === 'hq_three') after(16, 'in', 'wn_sen_station'); }
      const [base, uid] = String(m.replyTo).split('#'), fu = m.replyTo && m.replyKey ? base + '_' + m.replyKey : null;   // a reply may have its own follow-up
      if (fu && MESSAGES[fu]) after(base === 'hq_missing' ? .65 : 8 + lag, 'in', fu + '#' + (uid || m.id));
    }
    markReported(m);
  }
  // ---------- a Husk report from the terminal (spec 4.3): structured fields, one follow-up from the desk, an exit state ----------
  // f: { count: one|many, where: a place id or null, did, sense: seen|heard, away, status, x, z, map }. send:false only saves the draft.
  function huskReport(f, { connected = false, day = true, send = true } = {}) {
    const rule = huskRule(f, S.husk.last);
    const d = draft({ type: 'hazard', title: 'Husk report', location: f.where || null, observation: huskText(f, PLACES[f.where]?.n), status: f.status || 'observed', attach: [], husk: { count: f.count, where: f.where || null, did: f.did, sense: f.sense, away: f.away, rule, day } });
    S.husk.last = { location: f.where || null, x: Number.isFinite(f.x) ? f.x : null, z: Number.isFinite(f.z) ? f.z : null, map: f.map ?? null, at: S.play };   // this is now the last sighting
    if (send) transmit(d.id, connected);
    return d;
  }
  // ---------- silence (spec 10.5): noticed while the Drifter is out, asked about at the NEXT terminal visit, never as a call ----------
  function track({ map = 0, room = -1, x = 0, z = 0, connected = false, bars = null } = {}) {
    const w = S.watch, link = bars == null ? connected : bars > 0;
    if (link) { w.linkAt = S.play; w.noLinkAsked = false; }
    if (!w.spot || w.spot.map !== map || Math.hypot(x - w.spot.x, z - w.spot.z) > SAME_SPOT_RADIUS) w.spot = { map, x, z, at: S.play, asked: false };
    if (map === 0 || !('OP-02' in S.done)) { w.spot.at = S.play; w.emptyAt = S.play; return; }   // at the base the relay is right there; and nothing is asked before the first contact
    if (!w.noLinkAsked && !link && S.play - w.linkAt > SILENCE_NO_LINK_SEC) { w.noLinkAsked = true; hold('silence_nolink'); }   // 10.5: Ilyas, no link
    if (!w.spot.asked && link && S.play - w.spot.at > SILENCE_SAME_SPOT_SEC) { w.spot.asked = true; hold('silence_stay'); }       // 10.5: Mara, same spot WITH signal
    // 10.8D: a long stretch somewhere the station sheet does not show
    const ground = (map === 2 || map === 3) && !Object.values(PLACES).some(p => p.onOldMap && p.map === map);
    if (!ground) { w.emptyAt = S.play; w.emptyAsked = false; }
    else if (!w.emptyAsked && S.play - w.emptyAt > SILENCE_EMPTY_SEC) { w.emptyAsked = true; hold('silence_spot'); }
  }
  // ---------- past-life talk (spec 10.6): offered as "Stay on the line?" after a thread closes, when the line is quiet. Skipping costs nothing. ----------
  function offerTalk(base) {
    const d = MESSAGES[base], op = /Mara/.test(d?.from) ? 'mara' : /Ilyas/.test(d?.from) ? 'ilyas' : /Sen/.test(d?.from) ? 'sen' : null;
    if (!op || d.exit !== 'closed' || /^(talk_|busy_)/.test(base) || S.talk[op] >= TALK_MAX) return;
    const quiet = !S.pending.length && !S.timers.some(t => t.kind === 'in') && !S.msgs.some(o => o.dir === 'out' && ['Queued', 'Transmitting'].includes(o.state));
    if (!quiet || S.play - S.talk.last < TALK_QUIET_SEC) return;
    S.talk[op]++; S.talk.last = S.play; hold('talk_' + op + '_' + S.talk[op]);
  }
  function tick(dt) {
    S.play += dt;
    for (let i = 0; i < S.timers.length; i++) {
      const t = S.timers[i]; if (t.at > S.play) continue;
      S.timers.splice(i--, 1);
      const m = S.msgs.find(m => m.id === t.arg);
      if (t.kind === 'sent' && m && m.state==='Transmitting') onSent(m);
      else if (t.kind === 'ack' && m && m.state === 'Sent') m.state = 'Acknowledged';
      else if (t.kind === 'in') {
        receive(t.arg);
        const [base, uid] = String(t.arg).split('#');
        if (['wn_city_with','wn_city_bare','wn_city_unverified','wn_city_confirm','wn_city_known','wn_skyline','wn_skyline_known','wn_base','wn_base_known'].includes(base)) { const o = S.msgs.find(o => o.id === uid && o.dir === 'out'); if (o) o.state = 'Replied'; }
        offerTalk(base);
      }
      else if (t.kind === 'noans') { const q = S.msgs.find(o => o.id === t.arg); if (q && !q.answered) receive('silence_spot_noanswer'); }
      else if (t.kind === 'relay') { receive('wn_relay_done'); if (S.msgs.some(o => o.dir === 'out' && o.replyTo === 'hq_three' && o.replyKey === 'ask')) after(10, 'in', 'wn_sen_station'); }   // Sen only if "Who spoke to you" was picked
      else if (t.kind === 'post') forumCheck();   // a time trigger came due: the thread is "fired" and shows after the next terminal visit
      emit('outbox');
    }
  }

  scheduleForum();
  return { get S() { return S; }, priorKnowledge:(before,exclude)=>priorReportKnowledge(S,before,exclude), load(s) { S = ensureV4(ensureV3(s)); normalizeHqHandover(S); repairChapterPackets(S); syncThreads(); sync(); }, book: () => bookState(S), noteSubject, encore, decide, flag, search, current, record, hypothesis, place, placeState, addItem, removeItem, useItem, itemDef, choose, sendBimoExpedition, completeBimoExpedition, depart, returnToBase, receive, draft, transmit, flushQueue, reply, tick, sync, huskReport, track, terminalVisit, hold, style: () => reportingStyle(S), threads: () => S.threads };
}

// ---------- saves: write to a temp key, validate, then replace. Autosave keeps one backup. ----------
export function migrate(s) {
  if (!s || typeof s !== 'object' || !Number.isInteger(s.saveVersion) || s.saveVersion < 1 || s.saveVersion > SAVE_VERSION) return null;
  if (s.saveVersion>=5&&s.regionLayout!==REGION_LAYOUT)return null;
  if (!Array.isArray(s.notes) || !Array.isArray(s.msgs) || !Array.isArray(s.bag) || !s.player || !s.flags) return null;
  // The restore path intentionally bypasses Chapter 1 travel gates. Validate
  // the saved section and coordinates before it reaches the world loader.
  // Room was optional in earlier saves; known interiors restore in place.
  if(s.saveVersion<5&&s.player?.map>=14)return null;
  s=migrateRegionLayout(s);
  // The unpublished first cutaway used map 15 with a different physical origin.
  // Never interpret its old local coordinates as a new room. Preserve all flags.
  if(s.shipDeckLayout!==SHIP_DECK_LAYOUT){
   if(s.player?.map>=18)return null;
   if(s.player?.map===15&&(s.player?.room??-1)<0){s={...s,player:{...s.player,...shipDeckSpawn(15)},regionRelocated:true,exploration:{...s.exploration}};delete s.exploration[15];}
   s={...s,shipDeckLayout:SHIP_DECK_LAYOUT};
  }
  const q = s.player;
  if (typeof q !== 'object' || !Number.isInteger(q.map) || !REGION_IDS.includes(q.map) ||
      !Number.isFinite(q.x) || !Number.isFinite(q.z) ||
      (q.room !== undefined && (!Number.isInteger(q.room) || q.room < -1)) || ([9,12,13,14,15,16,17,18,19,20,21,22,23,26].includes(q.map) && q.room >= 0)) return null;
  const hasId = n => n && typeof n === 'object' && typeof n.id === 'string' && n.id.length > 0;
  if (!s.notes.every(hasId) || !s.msgs.every(hasId)) return null;
  if (s.taken !== undefined && (!Array.isArray(s.taken) || !s.taken.every(k => typeof k === 'string'))) return null;
  const out = { ...fresh(), ...s };
  // An absent history is a legacy save, not a freshly unexplored chart.
  out.exploration=normalizeExploration(s.exploration,out.places,out.flags);
  out.flags.searched ||= {};
  out.settings = cloneSettings(s.settings); // older saves lack the newer options
  out.companions = cloneCompanions(s.companions);
  out.bimoExp = (s.bimoExp && typeof s.bimoExp === 'object' && BIMO_EXP_AREAS.includes(s.bimoExp.area) && Number.isFinite(s.bimoExp.rem) && s.bimoExp.rem > 0)
    ? { area: s.bimoExp.area, leg: Number.isInteger(s.bimoExp.leg)?Math.max(-1,Math.min(3,s.bimoExp.leg)):0, returning:!!s.bimoExp.returning, cancelled:!!s.bimoExp.cancelled, rem: s.bimoExp.rem, total: Number.isFinite(s.bimoExp.total) ? s.bimoExp.total : s.bimoExp.rem, startedAt: Number.isFinite(s.bimoExp.startedAt) ? s.bimoExp.startedAt : 0 }
    : null;
  out.bag = out.bag.filter(i => i && typeof i.id === 'string').map(i => ({ ...i, qty: Math.max(1, Math.min(STACK, Math.floor(+i.qty) || 1)) }));
  const t = s.time && typeof s.time === 'object' ? s.time : null;
  out.time = {
    day: t && Number.isFinite(+t.day) && +t.day >= 0 ? Math.floor(+t.day) : 0,
    hour: t && Number.isFinite(+t.hour) ? (((+t.hour) % 24) + 24) % 24 : 7.4,
  };
  const uniq = a => [...new Map(a.map(x => [x.id, x])).values()];
  out.notes = uniq(out.notes); out.msgs = uniq(out.msgs);
  normalizeHqHandover(out);
  // version 2: every note gains disposition, kind and pages; the save gains the page counter. Nothing is dropped, and old notes are not
  // asked about retroactively (disposition stays null) except those WNCORE already has.
  out.notes = out.notes.map(n => {
    const id = String(n.id), kind = KEYPRESS_KINDS.includes(n.kind) || n.kind === 'sketch' || n.kind === 'map' ? n.kind : /^husk-/.test(id) ? 'creature' : id === 'figure' ? 'person' : null;
    // Earlier experimental builds exposed exact regrowth days in generated
    // notes. Keep the discovery, but remove that forecast from old saves.
    const legacyForage=/^forage-silvan_(berries|fruit|mushrooms)$/.test(id)&&/^A small harvest here in Silvan\. Leave the rest to regrow; return after \d+ days\./.test(n.text||'');
    const text=legacyForage?'A small harvest here in Silvan. Not much ripe today.'+(id.endsWith('mushrooms')?' These need cooking first.':''):n.text;
    return { ...n, kind, threads:[...new Set([...(n.threads||[]), ...mysteryThreads(id)])], ...(legacyForage?{text}:{}),
      disposition: DISPOSITIONS.includes(n.disposition) ? n.disposition : /^(msg-|tx-|radio-)/.test(id) ? 'sent' : null,
      pages: Number.isFinite(n.pages) && n.pages > 0 ? n.pages : pageCost({ kind }) };
  });
  out.book = { total: BOOK_PAGES, reserved: OWN_PAGES, used: pagesUsed(out.notes) };
  // version 3: Husk sighting, terminal visits, held messages, silence watch, forum unlocks, report keys and the named-thread states. Nothing is dropped.
  ensureV3(out);
  // version 4: exposure vitals (warmth=1, wetness=0, cold=false defaults for v1-v3 saves).
  ensureV4(out);
  if (out.flags.relayChecked && !out.flags.relayDone) out.flags.relayDone = 1;   // old saves do not get the relay-check close-out retroactively
  const r = reportingStyle(out); out.threads = r.threads; out.flags.reportingStyle = r.style;
  out.saveVersion = SAVE_VERSION;
  return out;
}
function saveSnapshot(state) {
  // Omit animation/audio cue timers from both slots and exported files.
  // Normalize a copy, preserving the live timers and persistent warning latch.
  const {regionRelocated,...rest}=state;
  return ensureV4({ ...rest, saveVersion: SAVE_VERSION, regionLayout: REGION_LAYOUT, shipDeckLayout:SHIP_DECK_LAYOUT, savedAt: new Date().toISOString() });
}

export function selectCheckpoint(saves,requested){
  if(requested!==null&&requested!==undefined){
    const state=['auto','backup',...SLOTS].includes(requested)?saves.read(requested):null;
    return {state,missing:!state,explicit:true};
  }
  return {state:saves.latest(),missing:false,explicit:false};
}
export function createSaves(storage, prefix = 'drifter.', canWrite=()=>true) {
  const read = k => { try { const raw = storage.getItem(prefix + k); if(!raw)return null; const parsed=JSON.parse(raw); return parsed?.developerSandbox===true?null:migrate(parsed); } catch { return null; } };
  const raw = k => { try { return storage.getItem(prefix + k); } catch { return null; } };
  function write(k, state) {
    if(!canWrite()||!backroomSaveAllowed(state?.player?.map)||state?.developerSandbox===true||state?.settings?.dev===true)return false;
    try {
      const text = JSON.stringify(saveSnapshot(state));
      storage.setItem(prefix + 'tmp', text);
      if (!migrate(JSON.parse(storage.getItem(prefix + 'tmp')))) return false;
      if (k === 'auto' && read('auto')) storage.setItem(prefix + 'backup', raw('auto'));
      storage.setItem(prefix + k, text); return true;
    } catch { return false; }
    finally {
      // A rejected import or exhausted localStorage must not retain an extra
      // full save (including field photographs) in the staging slot.
      try { storage.removeItem(prefix + 'tmp'); } catch { /* storage unavailable */ }
    }
  }
  return {
    write, read,
    corrupt: k => !!raw(k) && !read(k),
    list: () => ['auto', 'backup', ...SLOTS].map(k => ({ key: k, state: read(k), corrupt: !!raw(k) && !read(k) })),
    latest: () => read('auto') || read('backup'),
  };
}
export function exportSaveData(state) {
  if(!backroomSaveAllowed(state?.player?.map))throw Error('This location cannot be saved.');
  return JSON.stringify(saveSnapshot(state), null, 2);
}
export function parseSaveImport(text) {
  if (typeof text !== 'string' || !text.trim()) return { ok: false, state: null, error: 'The file is empty.' };
  try {
    const raw = JSON.parse(text);
    const state = migrate(raw);
    if (!state) return { ok: false, state: null, error: 'That file is not a valid save for this build.' };
    if(raw.developerSandbox===true||state.settings?.dev===true)return {ok:false,state:null,error:'Developer sandbox files cannot be imported into a normal save.'};
    return { ok: true, state, error: null };
  } catch {
    return { ok: false, state: null, error: 'Could not read JSON from that file.' };
  }
}
