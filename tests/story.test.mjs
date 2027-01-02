import {completeHqInquiries} from './hq_inquiries_fixture.mjs';
// node --test tests/story.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const url = s => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
const read = f => readFileSync(new URL('../src/station/story/' + f, import.meta.url), 'utf8');
const content = url(read('content.js').replace("'../secret_weapon.js'", JSON.stringify(new URL('../src/station/secret_weapon.js', import.meta.url).href)));
const core = await import(url(read('core.js').replace("'../backrooms_layout.js'", JSON.stringify(new URL('../src/station/backrooms_layout.js', import.meta.url).href)).replace("'../secret_weapon.js'", JSON.stringify(new URL('../src/station/secret_weapon.js', import.meta.url).href)).replace("'../vitals.js'", JSON.stringify(new URL('../src/station/vitals.js', import.meta.url).href)).replace("'./contact_review.js'", JSON.stringify(new URL('../src/station/story/contact_review.js', import.meta.url).href)).replace("'./region_migration.js'", JSON.stringify(new URL('../src/station/story/region_migration.js', import.meta.url).href)).replace("'./chart_exploration.js'", JSON.stringify(new URL('../src/station/story/chart_exploration.js', import.meta.url).href)).replace("'./content.js'", JSON.stringify(content))));
const C = await import(content);
import * as G from '../src/station/story/guide.js';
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

// ---------- items, icons, pickup feed, settings persistence ----------
import { existsSync } from 'node:fs';
const I = await import(url(read('items.js')));
const props = await import(url(readFileSync(new URL('../src/station/props.js', import.meta.url), 'utf8')));
const ALL = props.PROPS.flat().concat(props.CITY_FOOD);

test('every collectible supply has art on disk and a sensible kind', () => {
  for (const p of ALL) {
    assert.ok(I.hasArt(p.id), 'no art id for ' + p.id);
    assert.ok(existsSync(new URL('../assets/game/props/' + p.id + '.png', import.meta.url)), 'missing png ' + p.id);
    assert.ok(I.KINDS.includes(I.kindOf({ use: { food: p.food || 0, water: p.water || 0 } })));
  }
  for (const id of I.ART) assert.ok(existsSync(new URL('../assets/game/props/' + id + '.png', import.meta.url)), id);
});
test('city supplies all resolve to a world prop', () => {
  const ids = [...readFileSync(new URL('../src/station/city_layout.js', import.meta.url), 'utf8').match(/SUPPLIES = \[[\s\S]*?\n\];/)[0].matchAll(/\['(\w+)'/g)].map(m => m[1]);
  assert.ok(ids.length >= 6);
  for (const id of ids) assert.ok(ALL.some(p => p.id === id), id);
});
test('kinds and effect text come from the real item data', () => {
  assert.equal(I.kindOf({ use: { food: .4, water: .1 } }), 'Food');
  assert.equal(I.kindOf({ use: { food: .05, water: .2 } }), 'Drink');
  assert.equal(I.kindOf({ cat: 'Equipment' }), 'Equipment');
  assert.equal(I.kindOf({ cat: 'Supplies' }), 'Other');
  assert.deepEqual(I.effects({ use: { food: .4, water: .1 } }), ['Food +40%', 'Water +10%']);
  assert.deepEqual(I.effects({ cat: 'Equipment' }), []);
});
test('pickup feed merges identical pickups, caps rows and expires them', () => {
  const f = I.createFeed(3, 3.4), d = { n: 'x' };
  const a = f.push('a', d, 0); assert.equal(a.merged, false);
  const a2 = f.push('a', d, 1); assert.equal(a2.merged, true); assert.equal(a2.row.qty, 2); assert.equal(f.rows.length, 1);
  f.push('b', d, 1.1); f.push('c', d, 1.2);
  const r = f.push('d', d, 1.3); assert.equal(f.rows.length, 3); assert.equal(r.dropped[0].id, 'a');
  assert.equal(f.push('a', d, 9).merged, false); // the old row is gone, so this is a new one
  assert.equal(f.prune(20).length, 3); assert.equal(f.rows.length, 0);
});
test('settings: older saves gain the new options, device values survive', () => {
  const s = core.fresh(); delete s.settings; s.settings = { text: 1.15, hud: 1, calm: true }; // a save from before volume existed
  const m = core.migrate(JSON.parse(JSON.stringify(s)));
  assert.equal(m.settings.text, 1.15); assert.equal(m.settings.calm, true);
  assert.equal(m.settings.vol, 1); assert.equal(m.settings.mute, false); assert.equal(m.settings.gfx, 1.5);
  const bare = core.fresh(); delete bare.settings; assert.deepEqual(core.migrate(bare).settings, core.DEFAULT_SETTINGS);
});
test('bag: stacking, using, consuming and save/load agree', () => {
  const s = core.createStory(), snack = { n: 'snack bar', cat: 'Supplies', d: 'x', use: { food: .25, water: 0 } };
  for (let i = 0; i < 7; i++) assert.ok(s.addItem('snack_bar', snack));
  const stacks = s.S.bag.filter(i => i.id === 'snack_bar'); assert.deepEqual(stacks.map(i => i.qty), [5, 2]);
  s.S.vit.food = .2; s.useItem('snack_bar'); assert.ok(Math.abs(s.S.vit.food - .45) < 1e-9);
  const total = () => s.S.bag.filter(i => i.id === 'snack_bar').reduce((n, i) => n + i.qty, 0); assert.equal(total(), 6);
  const store = mem(), saves = core.createSaves(store);
  assert.ok(saves.write('slot1', s.S));
  const back = saves.read('slot1'); assert.equal(back.bag.filter(i => i.id === 'snack_bar').reduce((n, i) => n + i.qty, 0), 6);
  assert.equal(s.itemDef({ id: 'mystery' }).n, 'mystery'); // an item with no definition never crashes the bag
  assert.equal(s.removeItem('fieldkit'), false); // issue equipment cannot be dropped
});

const chapter = await import('../src/station/story/chapter.js');
test('first assignment gates the search and sends four distinct HQ answers', () => {
  for (const [key, expected] of [['copy', /Good luck/], ['who', /44367/], ['when', /twelve minutes/], ['what', /maintenance for food/]]) {
    const s = core.createStory();
    s.flag('chapterOne'); s.flag('arrived');
    assert.match(chapter.chapterDoor(s.S.flags, 'shed'), /tower/);
    s.search('cottage');
    assert.match(chapter.chapterDoor(s.S.flags, 'depot'), /find them/);
    for (const area of ['control','equipment','briefing']) s.search(area);
    s.transmit(s.draft({type:'station'}).id, true);
    run(s, 8);
    assert.equal(s.S.msgs.find(m => m.id === 'hq_missing').replies.length, 4);
    completeHqInquiries(s,key);
    assert.match(s.S.msgs.find(m => m.id === 'hq_missing_' + key).body, expected);
    s.flag('barking');
    assert.equal(chapter.chapterDoor(s.S.flags, 'shed'), undefined);
    assert.ok(chapter.chapterDoor(s.S.flags, 'depot'));
    s.flag('bimoScoutDemo');
    assert.equal(chapter.chapterDoor(s.S.flags, 'depot'), undefined);
    assert.ok(chapter.chapterDoor(s.S.flags, 'wtch'));
  }
});

test('station and city calls persist through interruption and close only on acknowledgement', () => {
  const s = core.createStory();
  let advance;
  const open = () => chapter.chapterTerminal(s, {prompt:(_speaker,_text,_label,action) => {advance = action;}}, () => {});
  for (const k of ['chapterOne','shuMet','wtower','wtch']) s.flag(k);
  for (const key of ['survey','cityCall']) {
    if (key === 'cityCall') s.flag('escaped');
    assert.ok(open()); advance(); run(s, 4);
    assert.ok(s.S.flags[key + 'Sent']);
    assert.ok(open()); advance();
    s.load(JSON.parse(JSON.stringify(s.S)));
    assert.ok(!s.S.flags[key]);
    assert.ok(open());
    for (let i = 0; i < 10 && !s.S.flags[key]; i++) advance();
    assert.ok(s.S.flags[key]);
    assert.equal(s.S.msgs.filter(m => m.type === key).length, 1);
  }
  assert.ok(s.S.flags.fieldReport);
});

test('solo chapter leads through both animal checks to Erina’s local transmission', async () => {
  const { careMenu, erinaReaction, returnCareReady } = await import('../src/station/story/chapter.js');
  const s = core.createStory();
  s.flag('chapterOne');
  toChoice(s);
  for (const k of ['stationReport','barking','bimoOut','bimoOutside','wtower','wtch','survey','mapSeen','beyond','encounter','escaped','cityCall']) s.flag(k);
  s.receive('hq_missing');
  completeHqInquiries(s);
  const objective = () => G.guide(s.S, { map:0, room:0 });
  assert.ok(!s.S.flags.chosen);
  assert.match(objective().text,/check on Bimo and Shu/i);
  assert.equal(returnCareReady(s.S),false);
  for (const name of ['Bimo','Shu']) {
    for (let i=0;i<3;i++) {
      careMenu(s, { sfx(){}, toast(){} }, name, () => {}).actions[0][1]();
      assert.ok(returnCareReady(s.S));
    }
    assert.ok(s.S.flags['checked' + name]);
  }
  s.receive('erina');
  assert.match(objective().text, /Erina/);
  s.reply('erina','where',true);
  run(s,15);
  const reply = s.S.msgs.find(m => m.id === 'erina_where');
  assert.match(reply.body, /waiting for you/);
  reply.read = true;
  assert.equal(erinaReaction(s),'Huh…');
  assert.equal(objective().title, 'Locate the transmission source');
});

test('injury survives a save and clears when the Drifter claims his bunk', async () => {
  const { homeAction } = await import('../src/station/story/chapter.js');
  const s = core.createStory();
  Object.assign(s.S.vit, { hp:32, wound:'Bleeding', safeUntil:s.S.play + 2 });
  const saved = core.createStory(JSON.parse(JSON.stringify(s.S)));
  assert.equal(saved.S.vit.wound, 'Bleeding');
  assert.equal(saved.S.vit.hp, 32);
  assert.equal(saved.S.vit.safeUntil, saved.S.play + 2);
  assert.ok(homeAction(saved, { say(){} }, 'Bed'));
  assert.ok(saved.S.flags.bedClaimed);
  assert.equal(saved.S.vit.hp, 100);
  assert.equal(saved.S.vit.wound, null);
});
