// node --test tests/logbook.test.mjs
// The Logbook as one book: 509 pages (9 the Drifter's own, 500 for notes), note dispositions, and old saves loading.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const url = s => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
const read = f => readFileSync(new URL('../src/station/story/' + f, import.meta.url), 'utf8');
const content = url(read('content.js'));
const core = await import(url(read('core.js').replace("'./content.js'", JSON.stringify(content))));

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
  assert.equal(m.saveVersion, core.SAVE_VERSION); assert.equal(core.SAVE_VERSION, 2);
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
