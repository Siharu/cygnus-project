// node --test tests/forum.test.mjs
// Steps 4 and 5: the forum comes alive (unlock by time, flag and report; terminal gating; posters; boss32) and the factions list.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const url = s => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
const read = f => readFileSync(new URL('../src/station/story/' + f, import.meta.url), 'utf8');
const content = url(read('content.js').replace("'../secret_weapon.js'", JSON.stringify(new URL('../src/station/secret_weapon.js', import.meta.url).href)));
const link = f => url(read(f).replace("'../backrooms_layout.js'", JSON.stringify(new URL('../src/station/backrooms_layout.js', import.meta.url).href)).replace("'../secret_weapon.js'", JSON.stringify(new URL('../src/station/secret_weapon.js', import.meta.url).href)).replace("'../vitals.js'", JSON.stringify(new URL('../src/station/vitals.js', import.meta.url).href)).replace("'./contact_review.js'", JSON.stringify(new URL('../src/station/story/contact_review.js', import.meta.url).href)).replace("'./region_migration.js'", JSON.stringify(new URL('../src/station/story/region_migration.js', import.meta.url).href)).replace("'./chart_exploration.js'", JSON.stringify(new URL('../src/station/story/chart_exploration.js', import.meta.url).href)).replace("'./content.js'", JSON.stringify(content)));
const C = await import(content), core = await import(link('core.js')), F = await import(link('forum.js'));
const plain = h => h.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n));
const run = (s, sec) => { for (let i = 0; i < sec * 2; i++) s.tick(.5); };
const ids = st => core.visibleThreads(st.S).map(f => f.id);
const byId = id => C.FORUM.find(f => f.id === id);

test('the four original threads are untouched and there from the start; new ones are unlockable', () => {
  assert.deepEqual(C.FORUM.slice(0, 4).map(f => f.id), ['f-a', 'f-b', 'f-c', 'f-d']);
  assert.ok(C.FORUM.slice(0, 4).every(f => f.unlock === null && f.about === null));
  assert.deepEqual(ids(core.createStory()), ['f-a', 'f-b', 'f-c', 'f-d']);
  const added = C.FORUM.length - 4; assert.ok(added >= 10 && added <= 14, 'about 10-14 new threads, got ' + added);
});

test('unlock by time: the post timer fires on play time, and the thread shows only after the next terminal visit', () => {
  const st = core.createStory(), f = byId('n-tea'); assert.equal(f.unlock.after, 90);
  assert.ok(st.S.timers.some(t => t.kind === 'post' && t.arg === 'n-tea'));
  run(st, 80); assert.ok(!ids(st).includes('n-tea'));
  run(st, 20); assert.ok(st.S.forum.fired['n-tea'] != null); assert.ok(!ids(st).includes('n-tea'));   // fired, not yet seen: needsTerminal
  st.terminalVisit(); assert.ok(ids(st).includes('n-tea'));
  assert.ok(!st.S.timers.some(t => t.kind === 'post' && t.arg === 'n-tea'));
});

test('unlock by play time uses S.play, not the wall clock: a loaded save that is past the mark fires on the next tick', () => {
  const st = core.createStory(); st.S.play = 5000; st.sync(); st.tick(.5);
  assert.ok(st.S.forum.fired['n-tea'] != null && st.S.forum.fired['n-fuse'] != null);
});

test('unlock by flag or objective: story progress', () => {
  const st = core.createStory(); assert.equal(byId('n-stairs').unlock.flag, 'OP-07');
  st.terminalVisit(); assert.ok(!ids(st).includes('n-stairs'));
  st.S.done['OP-07'] = 1; st.sync(); assert.ok(st.S.forum.fired['n-stairs'] != null);
  assert.ok(!ids(st).includes('n-stairs')); st.terminalVisit(); assert.ok(ids(st).includes('n-stairs'));
});

test('unlock by report key: operators talk about the Drifter only after something weird is reported', () => {
  const player = C.FORUM.filter(f => f.about === 'player'); assert.ok(player.length >= 2);
  assert.ok(player.every(f => f.unlock.report), 'every about-the-player thread is gated on a report');
  const st = core.createStory(); st.terminalVisit();
  for (const f of player) assert.ok(!ids(st).includes(f.id));
  // ordinary reports and notes do not start those threads
  st.noteSubject('animal-bird'); st.decide('animal-bird', 'sent', { connected: true, day: true });
  st.noteSubject('husk-skoth'); st.decide('husk-skoth', 'sent', { connected: true, day: true });
  st.huskReport({ count: 'one', where: 'meadow', did: 'still', sense: 'seen', away: 'hid' }, { connected: true }); run(st, 40); st.terminalVisit();
  for (const f of player) assert.ok(!ids(st).includes(f.id), f.id);
  // a city report is weird
  st.noteSubject('sight-figure');
  const d = st.draft({ type: 'discovery', location: 'city', attach: ['sight-figure'], observation: 'x', obsKey: 0 }); st.transmit(d.id, true); run(st, 40);
  assert.ok(!ids(st).includes('p-sheet-report')); st.terminalVisit(); assert.ok(ids(st).includes('p-sheet-report'));
  assert.ok(!ids(st).includes('p-husks-inside'));
  st.huskReport({ count: 'one', where: 'city', did: 'still', sense: 'seen', away: 'hid' }, { connected: true }); run(st, 40); st.terminalVisit();
  assert.ok(ids(st).includes('p-husks-inside'));
});

test('needsTerminal gating: nothing appears between terminal visits, and every thread asks for the terminal', () => {
  assert.ok(C.FORUM.filter(f => f.unlock).every(f => f.unlock.needsTerminal === true));
  const st = core.createStory(); run(st, 2000);
  const before = ids(st); run(st, 100); assert.deepEqual(ids(st), before);
  st.terminalVisit(); assert.ok(ids(st).length > before.length);
});

test('a thread that does not need the terminal shows as soon as it fires', () => {
  const orig = byId('n-tea').unlock.needsTerminal; byId('n-tea').unlock.needsTerminal = false;
  try { const st = core.createStory(); run(st, 100); assert.ok(ids(st).includes('n-tea')); } finally { byId('n-tea').unlock.needsTerminal = orig; }
});

test('unlocked state survives save and load (and a v2 save still gets the forum fields)', () => {
  const st = core.createStory(); run(st, 300); st.terminalVisit();
  const back = core.migrate(JSON.parse(JSON.stringify(st.S)));
  assert.deepEqual(core.visibleThreads(back).map(f => f.id), ids(st));
  const fired = Object.keys(back.forum.fired).length;
  const st2 = core.createStory(); st2.load(back); run(st2, 1); assert.equal(Object.keys(st2.S.forum.fired).length >= fired, true);
  assert.deepEqual(ids(st2).filter(i => ids(st).includes(i)), ids(st));
  const old = core.fresh(); old.saveVersion = 2; for (const k of ['husk', 'term', 'pending', 'watch', 'forum', 'reported', 'threads']) delete old[k];
  const m = core.migrate(JSON.parse(JSON.stringify(old)));
  assert.deepEqual(m.forum, { fired: {}, shown: {} }); assert.equal(m.term.visits, 0); assert.deepEqual(m.pending, []);
});

test('wNcoRe_boss32 is the admin: always online, first on the list, and never in any post', () => {
  assert.equal(C.ADMIN, 'wNcoRe_boss32');
  const boss = C.posterOf('wNcoRe_boss32'); assert.ok(boss && boss.online === true);
  assert.equal(C.onlineOperators()[0].name, 'wNcoRe_boss32');
  for (const f of C.FORUM) for (const [who] of f.posts) assert.notEqual(who, 'wNcoRe_boss32', f.id);
  assert.equal(JSON.stringify(C.FORUM).includes('boss32'), false);
  assert.ok(plain(F.forumView({}, {})).includes('wNcoRe_boss32'));
  assert.equal(C.POSTERS.filter(p => p.silent).length, 1);
});

test('no thread without a valid poster, and every poster has a name, a desk and an online flag', () => {
  for (const p of C.POSTERS) assert.ok(p.name && p.desk && typeof p.online === 'boolean', p.name);
  assert.equal(new Set(C.POSTERS.map(p => p.name)).size, C.POSTERS.length);
  for (const f of C.FORUM) {
    assert.ok(f.posts.length >= 1, f.id);
    for (const [who, body] of f.posts) { const p = C.posterOf(who); assert.ok(p, f.id + ': ' + who); assert.ok(!p.silent); assert.ok(body.length > 0 && body.length < 260, 'short posts: ' + f.id); }
  }
  const fresh = C.POSTERS.filter(p => !['wNcoRe_boss32', 'Registry Desk', 'Field Relay', 'North Watch', 'Personnel Desk', 'Field Support', 'Moderator', 'Field Report', 'Classification Desk', 'Regional Desk', 'Network Watch', 'Mountain Relay'].includes(p.name));
  assert.ok(fresh.length >= 6 && fresh.length <= 10, 'six to ten new posters, got ' + fresh.length);
});

test('the content mix and the lore guardrails: no dates, no veil, sky or perception, no answers', () => {
  const text = JSON.stringify(C.FORUM.slice(4));
  assert.doesNotMatch(text, /immune|veil|true world|alternate sky|perceive|\b(19|20)\d\d\b|yesterday|tomorrow|tonight|today|monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|december/i);
  assert.ok(C.FORUM.some(f => /hiring/i.test(f.title)), 'hiring posts');
  assert.ok(C.FORUM.filter(f => /hiring/i.test(f.title)).length >= 3);
  assert.ok(C.SPEC_TEXT_NEEDED.some(k => k.startsWith('forum:')));
});

test('the Drifter still cannot post: the board is read only and the refusal text is unchanged', () => {
  const html = F.forumView({ id: 'f-a' }, {}, core.createStory().S);
  assert.match(plain(html), /Replying requires an operator’s personal password\./);
  assert.doesNotMatch(html, /<textarea|<form|type="submit"|data-a="post|data-a="reply/);
  assert.match(plain(F.forumView({ tab: 'denied' }, {})), /Access refused\. No operator password is held on this terminal\./);
});

test('the board lists only what is unlocked, keeps the "new" tag, and shows no dates', () => {
  const st = core.createStory(); run(st, 100);
  assert.ok(!F.forumView({}, {}, st.S).includes('read:n-tea'));
  st.terminalVisit();
  const html = F.forumView({}, {}, st.S); assert.ok(html.includes('read:n-tea') && html.includes('class="new"'));
  assert.ok(!F.forumView({}, { 'n-tea': true }, st.S).split('read:n-tea')[1].split('</tr>')[0].includes('class="new"'));
  assert.ok(plain(F.forumView({ id: 'n-tea' }, {}, st.S)).includes('date not shown'));
  assert.ok(!plain(F.forumView({ id: 'n-fuse' }, {}, st.S)).includes('Fuse stock'), 'a locked thread cannot be opened by id');
});

// ---------- step 5: known factions ----------
test('Known factions: three on good terms, the rest "no contact", nothing explained', () => {
  assert.deepEqual(C.FACTIONS.map(f => f.name), ['WNCORE', 'white node', 'Logbook Drifters', 'Blood Pact', 'Remaining Governments', 'Pale Node', 'Rooftop Seers']);
  assert.deepEqual(C.FACTIONS.filter(f => f.contact === 'good').map(f => f.name), ['WNCORE', 'white node', 'Logbook Drifters']);
  assert.ok(C.FACTIONS.filter(f => f.contact !== 'good').every(f => f.contact === 'none'));
  assert.ok(C.FACTIONS.some(f => f.name === 'white node') && C.FACTIONS.some(f => f.name === 'Pale Node'), '"white node" is NOT merged with Pale Node (open question)');
  const page = plain(F.forumView({ tab: 'factions' }, {}));
  for (const f of C.FACTIONS) assert.ok(page.includes(f.name));
  assert.equal((page.match(/no contact/g) || []).length, 4); assert.equal((page.match(/good terms/g) || []).length, 3);
  assert.ok(C.FACTIONS.every(f => f.line === null || f.line.length < 160));
});

test('other Logbook Drifters never write into the player book: the forum only reaches the book when the player saves a thread', () => {
  const st = core.createStory(); run(st, 2000); st.terminalVisit();
  assert.equal(st.S.notes.length, 0);
});
