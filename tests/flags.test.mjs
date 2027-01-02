// node --test tests/flags.test.mjs
// Step 6: named-thread reporting flags and reportingStyle(S). Flags and an accessor only; no ending text, nothing answers m3.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const url = s => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
const read = f => readFileSync(new URL('../src/station/story/' + f, import.meta.url), 'utf8');
const content = url(read('content.js').replace("'../secret_weapon.js'", JSON.stringify(new URL('../src/station/secret_weapon.js', import.meta.url).href)));
const core = await import(url(read('core.js').replace("'../backrooms_layout.js'", JSON.stringify(new URL('../src/station/backrooms_layout.js', import.meta.url).href)).replace("'../secret_weapon.js'", JSON.stringify(new URL('../src/station/secret_weapon.js', import.meta.url).href)).replace("'../vitals.js'", JSON.stringify(new URL('../src/station/vitals.js', import.meta.url).href)).replace("'./contact_review.js'", JSON.stringify(new URL('../src/station/story/contact_review.js', import.meta.url).href)).replace("'./region_migration.js'", JSON.stringify(new URL('../src/station/story/region_migration.js', import.meta.url).href)).replace("'./chart_exploration.js'", JSON.stringify(new URL('../src/station/story/chart_exploration.js', import.meta.url).href)).replace("'./content.js'", JSON.stringify(content))));
const run = (s, sec) => { for (let i = 0; i < sec * 2; i++) s.tick(.5); };

test('the first named thread is the Unknown Man (m3); the styles are open, selective and silent', () => {
  assert.deepEqual(core.NAMED_THREADS, ['m3']); assert.deepEqual(core.REPORT_STYLES, ['open', 'selective', 'silent']);
});

test('nothing noted, nothing reported: silent. Forgetting to press a key is not a bad ending, just silent', () => {
  const st = core.createStory(); const r = core.reportingStyle(st.S);
  assert.deepEqual(r, { style: 'silent', threads: { m3: 'silent' } });
  st.noteSubject('sight-figure');                                                    // noted but undecided is still not a report
  assert.equal(core.reportingStyle(st.S).threads.m3, 'silent');
});

test('sent: open. kept private: selective. Both are saved as flags', () => {
  const a = core.createStory(); a.noteSubject('sight-figure'); a.decide('sight-figure', 'sent', { connected: true, day: true });
  assert.equal(core.reportingStyle(a.S).style, 'open'); assert.equal(a.S.threads.m3, 'open'); assert.equal(a.S.flags.reportingStyle, 'open'); assert.equal(a.style().style, 'open');
  const b = core.createStory(); b.noteSubject('sight-figure'); b.decide('sight-figure', 'private');
  assert.equal(core.reportingStyle(b.S).style, 'selective'); assert.equal(b.S.threads.m3, 'selective'); assert.equal(b.S.flags.reportingStyle, 'selective');
});

test('a note attached to a sent field report counts as reported even if the note itself was never decided', () => {
  const st = core.createStory();
  st.record({ id: 'figure', cat: 'People', title: 'Unidentified man', text: 'x', location: 'city', threads: ['m3', 'm2'] });
  assert.equal(st.style().style, 'silent');
  const d = st.draft({ type: 'discovery', location: 'city', observation: 'x', attach: ['figure'], obsKey: 0 }); st.transmit(d.id, true); run(st, 40);
  assert.equal(st.style().style, 'open');
});

test('something kept private beats something sent: the Drifter held something back', () => {
  const st = core.createStory(); st.noteSubject('sight-figure'); st.decide('sight-figure', 'sent', { connected: true, day: true });
  st.record({ id: 'figure', cat: 'People', title: 'Unidentified man', text: 'x', location: 'city', threads: ['m3'], disposition: 'private' });
  assert.equal(st.style().threads.m3, 'selective');
});

test('encores, WNCORE traffic and forum quotes never count as the Drifter reporting or hiding a thread', () => {
  const st = core.createStory(); st.noteSubject('sight-figure'); st.decide('sight-figure', 'private'); st.encore('sight-figure');
  st.record({ id: 'src-x', cat: 'Reports', title: 't', text: 't', threads: ['m3'], disposition: 'sent' });
  assert.equal(st.style().threads.m3, 'selective');
  const s2 = core.createStory(); s2.record({ id: 'src-x', cat: 'Reports', title: 't', text: 't', threads: ['m3'], disposition: 'sent' });
  assert.equal(s2.style().threads.m3, 'silent');
});

test('the style follows the threads: mixed states read as selective, equal states as themselves', () => {
  const S = { notes: [], msgs: [] };
  assert.equal(core.reportingStyle(S).style, 'silent');
  assert.equal(core.reportingStyle({ notes: [{ id: 'a', cat: 'People', threads: ['m3'], disposition: 'sent' }], msgs: [] }).style, 'open');
});

test('migrate: a v2 save gets the flags derived from its notes, nothing is dropped, and every older save still loads', () => {
  const old = core.fresh(); old.saveVersion = 2;
  old.notes = [{ id: 'sight-figure', cat: 'Field notes', title: 'A man', text: 'x', threads: ['m3', 'm2'], kind: 'person', disposition: 'private', pages: 1 / 3 },
    { id: 'misc', cat: 'Field notes', title: 'm', text: 'x', threads: [], kind: null, disposition: null, pages: 1 / 3 }];
  for (const k of ['husk', 'term', 'pending', 'watch', 'forum', 'reported', 'threads']) delete old[k];
  const m = core.migrate(JSON.parse(JSON.stringify(old)));
  assert.equal(m.saveVersion, 5); assert.equal(core.SAVE_VERSION, 5);
  assert.deepEqual(m.threads, { m3: 'selective' }); assert.equal(m.flags.reportingStyle, 'selective');
  assert.equal(m.notes.length, 2); assert.equal(m.notes[0].disposition, 'private');
  const v1 = core.fresh(); v1.saveVersion = 1; delete v1.book; delete v1.husk; delete v1.forum;
  const m1 = core.migrate(JSON.parse(JSON.stringify(v1))); assert.ok(m1); assert.equal(m1.saveVersion, 5); assert.deepEqual(m1.threads, { m3: 'silent' });
  const future = JSON.parse(JSON.stringify(core.fresh())); future.saveVersion = core.SAVE_VERSION + 1; assert.equal(core.migrate(future), null);
  assert.deepEqual(core.migrate(JSON.parse(JSON.stringify(m))), m);                  // v4 round-trips unchanged
});

test('bad v3 fields in a save are repaired, not trusted', () => {
  const s = JSON.parse(JSON.stringify(core.fresh())); s.term = 'x'; s.forum = { fired: [1], shown: null }; s.pending = [{ key: 'nonsense' }, { key: 'net_bulletin', visit: 'a' }]; s.husk = null; s.watch = { linkAt: 'q' };
  const m = core.migrate(s);
  assert.equal(m.term.visits, 0); assert.deepEqual(m.forum.shown, {}); assert.deepEqual(m.pending, [{ key: 'net_bulletin', visit: 0 }]); assert.deepEqual(m.husk, { last: null }); assert.equal(m.watch.linkAt, 0);
});

test('step 6 writes no ending text and does not touch the Unknown Man mystery', () => {
  const C = JSON.stringify([...Object.values(core.createStory().S.flags)]);
  assert.doesNotMatch(C, /ending/i);
  assert.match(read('core.js'), /reportingStyle/);
  assert.equal(read('content.js').includes('The Unknown Man') , true);                // the mystery title is unchanged and unanswered
});
