// node --test tests/logbook.test.mjs
// The Logbook as one book: 509 pages (9 the Drifter's own, 500 for notes), note dispositions, and old saves loading.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const url = s => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
const read = f => readFileSync(new URL('../src/station/story/' + f, import.meta.url), 'utf8');
const content = url(read('content.js').replace("'../secret_weapon.js'", JSON.stringify(new URL('../src/station/secret_weapon.js', import.meta.url).href)));
const core = await import(url(read('core.js').replace("'../backrooms_layout.js'", JSON.stringify(new URL('../src/station/backrooms_layout.js', import.meta.url).href)).replace("'../secret_weapon.js'", JSON.stringify(new URL('../src/station/secret_weapon.js', import.meta.url).href)).replace("'../vitals.js'", JSON.stringify(new URL('../src/station/vitals.js', import.meta.url).href)).replace("'./contact_review.js'", JSON.stringify(new URL('../src/station/story/contact_review.js', import.meta.url).href)).replace("'./region_migration.js'", JSON.stringify(new URL('../src/station/story/region_migration.js', import.meta.url).href)).replace("'./chart_exploration.js'", JSON.stringify(new URL('../src/station/story/chart_exploration.js', import.meta.url).href)).replace("'./content.js'", JSON.stringify(content))));

test('a new save carries the page counter: 509 pages, 9 reserved, 500 for notes', () => {
  const s = core.fresh();
  assert.deepEqual(s.book, { total: 509, reserved: 9, used: 0 });
  assert.equal(core.BOOK_PAGES - core.OWN_PAGES, core.NOTE_PAGES);
  assert.equal(core.NOTE_PAGES, 500);
  assert.equal(core.createStory(s).book().left, 500);
});

test('notes are unlimited; several share a page; a sketch or map takes a whole page', () => {
  const st = core.createStory();
  for (let i = 0; i < core.NOTES_PER_PAGE * 4; i++) st.record({ id: 'n' + i, title: 't', text: 'x' });
  assert.equal(st.book().used, 4);                       // 12 text notes on 4 pages
  st.record({ id: 'sk', title: 'sketch', text: '', kind: 'sketch' });
  assert.equal(st.book().used, 5);
  assert.equal(st.S.book.used, 5);                       // the saved counter follows
  assert.equal(st.book().left, 495);
  for (let i = 0; i < 2000; i++) st.record({ id: 'bulk' + i, title: 't', text: 'x' });
  assert.equal(st.S.notes.length, 2013);                 // never dropped, even past 500 pages
  assert.equal(st.book().full, true);
  assert.equal(st.book().left, 0);
});

test('duplicate ids still do not cost a second time', () => {
  const st = core.createStory();
  st.record({ id: 'a', title: 'a', text: 'a' }); const used = st.book().used;
  st.record({ id: 'a', title: 'again', text: 'again' });
  assert.equal(st.book().used, used);
});

test('every note has disposition, kind and pages; WNCORE traffic is written already shared', () => {
  const st = core.createStory();
  const n = st.record({ id: 'plain', title: 'p', text: 'p' });
  assert.equal(n.disposition, null); assert.equal(n.kind, null); assert.ok(n.pages > 0);
  assert.equal(st.record({ id: 'bad', title: 'b', text: 'b', disposition: 'nonsense' }).disposition, null);
  st.receive('hq_three');
  assert.equal(st.S.notes.find(x => x.id === 'msg-hq_three').disposition, 'sent');
  const d = st.draft({ type: 'station', title: 'Station status' }); st.transmit(d.id, true); for (let i = 0; i < 6; i++) st.tick(.5);
  assert.equal(st.S.notes.find(x => x.id === 'tx-' + d.id).disposition, 'sent');
});

test('migrate: a version 1 save loads, nothing is lost, notes gain the new fields', () => {
  const old = core.fresh(); old.saveVersion = 1; delete old.book;
  old.notes = [
    { id: 'msg-hq_three', cat: 'Reports', title: 'Re', text: 't', threads: [] },
    { id: 'tx-out1', cat: 'Transmissions', title: 'Tx', text: 't', threads: [] },
    { id: 'radio-hello', cat: 'Reports', title: 'WNCORE broadcast', text: 't', threads: [] },
    { id: 'husk-skoth', cat: 'Field notes', title: 'Skoth', text: 't', threads: [] },
    { id: 'figure', cat: 'People', title: 'Man', text: 't', threads: ['m3'] },
    { id: 'ex-door', cat: 'Places', title: 'Door', text: 't', threads: [], memo: 'mine', pinned: true },
  ];
  const m = core.migrate(JSON.parse(JSON.stringify(old)));
  assert.ok(m, 'loads');
  assert.equal(m.saveVersion, core.SAVE_VERSION); assert.equal(core.SAVE_VERSION, 5);   // map separation bumped the save to v5; a v1 save still loads
  assert.equal(m.notes.length, 6);
  const by = id => m.notes.find(n => n.id === id);
  assert.equal(by('msg-hq_three').disposition, 'sent'); assert.equal(by('tx-out1').disposition, 'sent'); assert.equal(by('radio-hello').disposition, 'sent');
  assert.equal(by('husk-skoth').disposition, null); assert.equal(by('husk-skoth').kind, 'creature');
  assert.equal(by('figure').kind, 'person');
  assert.equal(by('ex-door').disposition, null); assert.equal(by('ex-door').memo, 'mine'); assert.equal(by('ex-door').pinned, true);
  assert.ok(m.notes.every(n => n.pages > 0));
  assert.equal(m.book.total, 509); assert.equal(m.book.reserved, 9); assert.equal(m.book.used, 2);   // 6 notes / 3 per page
});

test('migrate: a version 2 save round-trips unchanged; a newer save is refused; bad pages are repaired', () => {
  const st = core.createStory(); st.record({ id: 'a', title: 'a', text: 'a', disposition: 'private', kind: 'animal' });
  const once = core.migrate(JSON.parse(JSON.stringify(st.S)));
  assert.deepEqual(core.migrate(JSON.parse(JSON.stringify(once))), once);
  assert.equal(once.notes[0].disposition, 'private'); assert.equal(once.notes[0].kind, 'animal');
  const future = JSON.parse(JSON.stringify(st.S)); future.saveVersion = core.SAVE_VERSION + 1;
  assert.equal(core.migrate(future), null);
  const bad = JSON.parse(JSON.stringify(st.S)); bad.notes[0].pages = -4; bad.notes[0].disposition = 'x';
  const fixed = core.migrate(bad); assert.ok(fixed.notes[0].pages > 0); assert.equal(fixed.notes[0].disposition, null);
});

test('saves store and read back the page counter', () => {
  const mem = new Map(), store = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: k => mem.delete(k) };
  const saves = core.createSaves(store), st = core.createStory();
  st.record({ id: 'a', title: 'a', text: 'a' }); st.record({ id: 'b', title: 'b', text: 'b', kind: 'map' });
  assert.ok(saves.write('slot1', st.S));
  const back = saves.read('slot1');
  assert.equal(back.book.used, st.book().used); assert.equal(back.book.reserved, 9);
});

// ---------- step 2: key-press notes, send / keep private / decide later, encores ----------
const C = await import(content);
const run = (s, sec) => { for (let i = 0; i < sec * 2; i++) s.tick(.5); };

test('noting a creature, animal or person writes a note of that kind, undecided, with its page cost', () => {
  const st = core.createStory();
  const c = st.noteSubject('husk-skoth'), a = st.noteSubject('animal-bird', { location: 'silvan' }), p = st.noteSubject('sight-figure');
  assert.deepEqual([c.kind, a.kind, p.kind], ['creature', 'animal', 'person']);
  assert.ok([c, a, p].every(n => n.disposition === null && n.pages > 0));
  assert.equal(a.location, 'silvan'); assert.equal(c.location, 'city');
  assert.equal(st.noteSubject('no-such-thing'), null);
  assert.equal(st.book().used, 1);   // three notes, one page
});

test('an unmapped examine option is picked, not written for the player: SUBJECT text never answers the mysteries', () => {
  const all = JSON.stringify(C.SUBJECTS) + JSON.stringify(Object.entries(C.MESSAGES).filter(([k]) => k.startsWith('wn_')));
  assert.doesNotMatch(all, /immune|veil|true world|alternate sky|perceive|\b(19|20)\d\d\b/i);
  for (const [id, s] of Object.entries(C.SUBJECTS)) assert.ok(core.KEYPRESS_KINDS.includes(s.kind) && s.title && s.text, id);
});

test('a repeat of something already in the book writes itself, once, and later repeats only count', () => {
  const st = core.createStory();
  assert.equal(st.encore('husk-skoth'), null);                       // nothing to repeat yet
  st.noteSubject('husk-skoth'); st.decide('husk-skoth', 'sent');
  const e = st.encore('husk-skoth');
  assert.equal(e.id, 'enc-husk-skoth'); assert.equal(e.disposition, 'sent'); assert.equal(e.encoreOf, 'husk-skoth'); assert.equal(e.kind, 'creature');
  const n = st.S.notes.length; st.encore('husk-skoth'); st.encore('husk-skoth');
  assert.equal(st.S.notes.length, n); assert.equal(st.S.notes.find(x => x.id === 'enc-husk-skoth').seen, 4);
  st.noteSubject('animal-frog'); st.decide('animal-frog', 'private');
  assert.equal(st.encore('animal-frog').disposition, 'private');     // a private note does not leak through its encore
  st.noteSubject('animal-bird');
  assert.equal(st.encore('animal-bird').disposition, 'later');       // an undecided one waits
});

test('decide: later and private keep the note; sent is final; private cannot be re-sent yet', () => {
  const st = core.createStory(); st.noteSubject('animal-bird');
  assert.equal(st.decide('animal-bird', 'later').note.disposition, 'later');
  assert.equal(st.S.msgs.filter(m => m.dir === 'out').length, 0);     // nothing was transmitted
  assert.equal(st.decide('animal-bird', 'bogus'), null);
  assert.equal(st.decide('nope', 'sent'), null);
  assert.equal(st.decide('animal-bird', 'private').note.disposition, 'private');
  assert.equal(st.decide('animal-bird', 'sent'), null);              // OPEN in the spec; closed for now
  st.noteSubject('animal-frog'); assert.ok(st.decide('animal-frog', 'sent').draft);
  assert.equal(st.decide('animal-frog', 'private'), null);           // sent is final
  assert.equal(st.decide('animal-frog', 'sent'), null);
});

test('send: the desk follows the time of day, a creature gets a task by day, a person goes to Sen', () => {
  const answer = (id, day) => { const st = core.createStory(); st.noteSubject(id); const r = st.decide(id, 'sent', { connected: true, day }); run(st, 20); return { st, r, msg: st.S.msgs.find(m => m.id.startsWith('wn_')) }; };
  let x = answer('husk-noire', true);  assert.equal(x.msg.id, 'wn_task_day');  assert.match(x.msg.from, /Mara/); assert.match(x.msg.body, /Task: use another route/);
  x = answer('husk-noire', false);     assert.equal(x.msg.id, 'wn_call_night'); assert.match(x.msg.from, /Ilyas/);
  x = answer('animal-bird', true);     assert.equal(x.msg.id, 'wn_call_day');
  x = answer('animal-bird', false);    assert.equal(x.msg.id, 'wn_call_night');
  x = answer('sight-figure', false);   assert.equal(x.msg.id, 'wn_person');   assert.match(x.msg.from, /Sen/);
  assert.deepEqual(x.r.draft.attach, ['sight-figure']);
  assert.equal(x.st.S.notes.find(n => n.id === 'sight-figure').disposition, 'sent');
});

test('send without a relay queues, and goes out at the terminal', () => {
  const st = core.createStory(); st.noteSubject('animal-bird');
  const r = st.decide('animal-bird', 'sent', { connected: false, day: true }); run(st, 20);
  assert.equal(r.draft.state, 'Queued'); assert.ok(!st.S.msgs.some(m => m.id.startsWith('wn_')));
  st.flushQueue(true); run(st, 20);
  assert.ok(st.S.msgs.some(m => m.id === 'wn_call_day'));
});

test('a single note sent on its own is not the city field report', () => {
  const st = core.createStory(); st.noteSubject('husk-skoth');           // a note located in the city
  st.decide('husk-skoth', 'sent', { connected: true, day: true }); run(st, 20);
  assert.ok(!st.S.flags.fieldReport && !('OP-12' in st.S.done));
  assert.ok(!st.S.msgs.some(m => m.id === 'hq_city'));
});

test("Sen's follow-up: each reply to a sighting gets its own answer and closes the thread", () => {
  for (const [key, want] of [['none', 'wn_person_none'], ['noapproach', 'wn_person_noapproach']]) {
    const st = core.createStory(); st.noteSubject('sight-figure'); st.decide('sight-figure', 'sent', { connected: true, day: true }); run(st, 20);
    const d = st.reply('wn_person', key); st.transmit(d.id, true); run(st, 20);
    assert.ok(st.S.msgs.some(m => m.id === want), want);
  }
});

test('the note key is bound by default and can be rebound with the others', async () => {
  assert.equal(core.DEFAULT_KEYS.note, 'KeyT');
  const controls = await import(url(read('controls.js').replace("'./core.js'", JSON.stringify(url(read('core.js').replace("'../backrooms_layout.js'", JSON.stringify(new URL('../src/station/backrooms_layout.js', import.meta.url).href)).replace("'../secret_weapon.js'", JSON.stringify(new URL('../src/station/secret_weapon.js', import.meta.url).href)).replace("'../vitals.js'", JSON.stringify(new URL('../src/station/vitals.js', import.meta.url).href)).replace("'./contact_review.js'", JSON.stringify(new URL('../src/station/story/contact_review.js', import.meta.url).href)).replace("'./region_migration.js'", JSON.stringify(new URL('../src/station/story/region_migration.js', import.meta.url).href)).replace("'./chart_exploration.js'", JSON.stringify(new URL('../src/station/story/chart_exploration.js', import.meta.url).href)).replace("'./content.js'", JSON.stringify(content)))))));
  assert.ok(controls.KEY_ACTIONS.some(a => a.id === 'note'));
  assert.ok(controls.buildKeyList().some(r => r[1] === 'note what I see' && r[0] === 'T'));
});
