// node --test tests/story.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const url = s => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
const read = f => readFileSync(new URL('../src/station/story/' + f, import.meta.url), 'utf8');
const content = url(read('content.js'));
const core = await import(url(read('core.js').replace("'./content.js'", JSON.stringify(content))));
const C = await import(content);
const G = await import(url(read('guide.js')));
const run = (s, sec) => { for (let i = 0; i < sec * 2; i++) s.tick(.5); };
const mem = () => { const m = new Map(); return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }; };

function toChoice(s) {
  s.flag('arrived'); ['control', 'equipment', 'briefing', 'cottage'].forEach(a => s.search(a));
  s.transmit(s.draft({ type: 'station' }).id, true); run(s, 8);
  ['relayChecked', 'bimoScoutDemo', 'logbookReviewed', 'shuMet'].forEach(f => s.flag(f));
}

test('the whole opening objective chain completes in order', () => {
  const s = core.createStory(); toChoice(s);
  assert.ok(s.S.msgs.some(m => m.id === 'hq_three' && /three hours/.test(m.body)));
  assert.equal(s.choose('Bimo', true).ok, true);
  s.flag('mapSeen'); s.flag('beyond'); s.flag('cityRecorded'); s.flag('encounter');
  const e = s.record({ id: 'city', title: 'City', text: 'It is there.', location: 'city' });
  const r = s.draft({ attach: [e.id] });
  assert.equal(s.transmit(r.id, false), 'Queued');
  run(s, 10); assert.equal(r.state, 'Queued'); assert.ok(!('OP-12' in s.S.done));
  s.flushQueue(true); assert.equal(r.state, 'Transmitting'); run(s, 30);
  assert.equal(r.state, 'Replied');
  for (const o of C.OBJECTIVES) assert.ok(o.id in s.S.done, o.id);
});

test('early actions count once prerequisites are met', () => {
  const s = core.createStory(); s.flag('mapSeen'); assert.ok(!('OP-08' in s.S.done));
  toChoice(s); s.choose('Shu', true); assert.ok('OP-08' in s.S.done);
});

test('companion rules', () => {
  const s = core.createStory(); assert.equal(s.choose('Bimo', true).ok, false);
  toChoice(s); assert.equal(s.depart(), false); s.choose('Shu', true); assert.equal(s.depart(), true);
  assert.equal(s.choose('Bimo', false).ok, false); assert.equal(s.S.companion, 'Shu');
  s.returnToBase(); assert.equal(s.choose('Bimo', true).ok, true);
});

test('records never duplicate; scouting never downgrades', () => {
  const s = core.createStory(); s.record({ id: 'a' }); s.record({ id: 'a' }); s.receive('hq_three'); s.receive('hq_three');
  assert.equal(s.S.notes.length, 2); assert.equal(s.S.msgs.length, 1);
  s.place('city', 'scouted'); s.place('city', 'reported'); assert.equal(s.placeState('city'), 'scouted');
  s.place('city', 'verified'); assert.ok(s.S.flags.verifiedScout);
  assert.equal(s.hypothesis('m1', 'guess', []), null);
});

test('bag: stacking, full bag, protected items', () => {
  const s = core.createStory(), d = { n: 'x', use: { water: .5 } };
  for (let i = 0; i < 6; i++) s.addItem('w', d);
  assert.deepEqual(s.S.bag.map(i => i.qty), [1, 5, 1]);
  for (let i = 0; i < 20; i++) s.addItem('u' + i, d);
  assert.equal(s.S.bag.length, core.BAG_SLOTS); assert.equal(s.addItem('more', d), false);
  assert.equal(s.removeItem('fieldkit'), false);
});

test('saves: round trip, backup recovery, corrupt data', () => {
  const st = mem(), sv = core.createSaves(st), s = core.createStory(); toChoice(s);
  assert.ok(sv.write('auto', s.S)); s.flag('mapSeen'); assert.ok(sv.write('auto', s.S));
  st.m.set('drifter.auto', '{broken');
  assert.ok(sv.corrupt('auto')); const back = sv.latest(); assert.ok(back && !back.flags.mapSeen);
  const t = core.createStory(back), n = t.S.notes.length, m = t.S.msgs.length; t.load(back);
  assert.equal(t.S.notes.length, n); assert.equal(t.S.msgs.length, m);
  assert.equal(core.migrate({ saveVersion: 99 }), null);
});

test('player-facing text never states the guarded truths', () => {
  const all = JSON.stringify(C);
  assert.doesNotMatch(all, /immune|veil|true world|alternate sky|animals (have )?(always )?perceive/i);
});

test('nothing is unlocked or revealed at the drop; both open as the story reaches them', () => {
  const s = core.createStory(), at = { map: 0, room: -1 };
  assert.deepEqual(Object.values(G.unlocks(s.S)).filter(Boolean), []);
  assert.deepEqual(G.openQuestions(s.S), []);
  assert.equal(G.guide(s.S, at).title, 'Check the relay station');
  s.flag('arrived'); assert.deepEqual(G.guide(s.S, at).count, [0, 4]);
  ['control', 'equipment', 'briefing', 'cottage'].forEach(a => s.search(a));
  assert.deepEqual(G.openQuestions(s.S), ['m1']); assert.equal(G.unlocks(s.S).log, false);
  toChoice(s); const u = G.unlocks(s.S); assert.ok(u.compass && u.log); assert.ok(!u.map && !u.sneak && !u.scout);
  s.choose('Bimo', true); s.flag('mapSeen'); assert.ok(G.unlocks(s.S).map && G.unlocks(s.S).sneak && G.unlocks(s.S).scout);
  s.record({ id: 'city', location: 'city' }); assert.deepEqual(G.openQuestions(s.S), ['m1', 'm2']);
});

test('there is always one current step through the whole act', () => {
  const s = core.createStory(), seen = [], at = { map: 0, room: -1 };
  const look = () => { const g = G.guide(s.S, at); assert.ok(g.title && g.text); seen.push(g.title); };
  look(); s.flag('arrived'); look(); ['control', 'equipment', 'briefing', 'cottage'].forEach(a => { s.search(a); look(); });
  s.transmit(s.draft({ type: 'station' }).id, true); look(); run(s, 8); look(); s.reply('hq_three', 'ack', true); look();
  for (const f of ['relayChecked', 'bimoScoutDemo', 'logbookReviewed', 'shuMet']) { s.flag(f); look(); }
  s.choose('Shu', true); look(); for (const f of ['mapSeen', 'beyond', 'cityRecorded', 'sighted', 'encounter']) { s.flag(f); look(); }
  const e = s.record({ id: 'city', location: 'city' }); s.transmit(s.draft({ attach: [e.id] }).id, true); look(); run(s, 30); look();
  assert.equal(seen.at(-1), 'Report received');
});
