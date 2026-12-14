// node --test tests/report.test.mjs
// Step 3: the Husk report builder, Mara's one follow-up, exit states, the offline queue, silence at the next terminal visit, the city answers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const url = s => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
const read = f => readFileSync(new URL('../src/station/story/' + f, import.meta.url), 'utf8');
const content = url(read('content.js'));
const C = await import(content);
const core = await import(url(read('core.js').replace("'./content.js'", JSON.stringify(content))));
const run = (s, sec) => { for (let i = 0; i < sec * 2; i++) s.tick(.5); };
const F = (o = {}) => ({ count: 'one', where: 'city', did: 'still', sense: 'seen', away: 'hid', ...o });
const asked = st => st.S.msgs.filter(m => m.dir === 'in' && /^husk_q_[a-z]+(#|$)/.test(m.id));

test('follow-up rule: the FIRST match of heard-only, more than one, far from the last sighting, otherwise', () => {
  const last = { location: 'meadow', x: 0, z: 0, map: 4 };
  assert.equal(core.huskRule(F({ sense: 'heard' }), last), 'heard');
  assert.equal(core.huskRule(F({ count: 'many' }), last), 'many');
  assert.equal(core.huskRule(F(), last), 'far');                                   // the city is not the meadow
  assert.equal(core.huskRule(F(), { location: 'city', x: 0, z: 0, map: 2 }), 'else');
  assert.equal(core.huskRule(F(), null), 'else');                                  // no last sighting: rule 3 is skipped, a place is never invented
});

test('precedence: heard beats many beats far, and all three together give heard', () => {
  const last = { location: 'meadow' };
  assert.equal(core.huskRule(F({ sense: 'heard', count: 'many' }), last), 'heard');
  assert.equal(core.huskRule(F({ count: 'many' }), last), 'many');                 // many and far both match: many wins
  assert.equal(core.huskRule(F({ sense: 'heard' }), last), 'heard');               // heard and far both match: heard wins
});

test('far: coordinates on the same map decide when both are known; otherwise different named places', () => {
  const last = { location: 'city', x: 0, z: 0, map: 2 };
  assert.equal(core.huskFar({ where: 'city', x: core.FAR_FROM_SIGHTING + 1, z: 0, map: 2 }, last), true);
  assert.equal(core.huskFar({ where: 'city', x: core.FAR_FROM_SIGHTING - 1, z: 0, map: 2 }, last), false);
  assert.equal(core.huskFar({ where: 'meadow', map: 4 }, last), true);
  assert.equal(core.huskFar({ where: null }, last), false);                        // unknown place: never guessed
  assert.equal(core.huskFar({ where: 'city' }, { location: null, x: null }), false);
});

test('a Husk report opens with the quoted line, is a transmission, and records one Transmissions note', () => {
  const st = core.createStory(); const d = st.huskReport(F(), { connected: true, day: true });
  assert.ok(d.observation.startsWith('Husk report, go.'));
  assert.equal(C.HUSK_OPEN, 'Husk report, go.');
  assert.equal(d.type, 'hazard'); assert.equal(d.state, 'Transmitting');
  run(st, 30);
  assert.equal(st.S.notes.filter(n => n.id === 'tx-' + d.id).length, 1);
  assert.equal(st.S.notes.find(n => n.id === 'tx-' + d.id).disposition, 'sent');
  assert.equal(st.S.msgs.find(m => m.id === d.id).state, 'Acknowledged');
});

test('offline: the report queues, nothing is answered, and it goes out when the relay is back', () => {
  const st = core.createStory(); const d = st.huskReport(F(), { connected: false, day: true }); run(st, 30);
  assert.equal(d.state, 'Queued'); assert.equal(asked(st).length, 0);
  assert.ok(!st.S.notes.some(n => n.id === 'tx-' + d.id));
  st.flushQueue(true); run(st, 30);
  assert.equal(d.state === 'Sent' || d.state === 'Acknowledged', true);
  assert.equal(asked(st).length, 1);
  assert.equal(st.S.notes.filter(n => n.id === 'tx-' + d.id).length, 1);
});

test('Mara asks exactly ONE follow-up per report, by day; every second report gets its own', () => {
  const st = core.createStory();
  st.huskReport(F({ sense: 'heard' }), { connected: true, day: true }); run(st, 30);
  assert.deepEqual(asked(st).map(m => m.id), ['husk_q_heard']);
  st.huskReport(F({ count: 'many' }), { connected: true, day: true }); run(st, 30);
  assert.equal(asked(st).length, 2);                                               // a repeating exchange is not swallowed
  assert.ok(asked(st).every(m => m.from.includes('Mara')));
});

test('night: the night desk answers with one neutral line instead of a question (open question: spec names only Mara)', () => {
  const st = core.createStory(); st.huskReport(F(), { connected: true, day: false }); run(st, 30);
  assert.equal(asked(st).length, 0);
  assert.ok(st.S.msgs.some(m => m.id === 'husk_night' && m.from.includes('Ilyas')));
});

test('every question has an answer for every reply, and every answer ends in Thread closed, Task or Waiting', () => {
  const qs = Object.entries(C.MESSAGES).filter(([k, m]) => /^(husk_q_[a-z]+|silence_[a-z]+)$/.test(k) && m.replies);
  assert.equal(qs.length >= 6, true);
  const exits = new Set();
  for (const [k, q] of qs) for (const [rk] of q.replies) {
    const a = C.MESSAGES[k + '_' + rk]; assert.ok(a, k + '_' + rk); assert.ok(!a.replies, 'an answer ends the exchange');
    exits.add(a.exit);
    if (a.exit === 'task') assert.match(a.body, /(^|\n)Task: /);
    else assert.ok(a.body.trim().endsWith(C.EXIT_LINE[a.exit]), k + '_' + rk);
  }
  assert.deepEqual([...exits].sort(), ['closed', 'task', 'waiting']);               // all three exit states are used
  assert.equal(C.MESSAGES.husk_night.exit, 'closed'); assert.equal(C.MESSAGES.wn_city_bare.exit, 'waiting');
});

test('answering the follow-up gets an answer, and a repeat exchange is not swallowed', () => {
  const st = core.createStory();
  for (let i = 0; i < 2; i++) {
    st.huskReport(F({ sense: 'heard' }), { connected: true, day: true }); run(st, 30);
    const q = asked(st).at(-1), d = st.reply(q.id, 'near', true); assert.ok(d); run(st, 30);
  }
  assert.equal(st.S.msgs.filter(m => /^husk_q_heard_near/.test(m.id)).length, 2);
  assert.ok(st.S.msgs.some(m => m.id === 'husk_q_heard_near'));
});

test('a report from the city is something weird; a creature note on its own is not', () => {
  const st = core.createStory(); st.noteSubject('husk-skoth'); st.decide('husk-skoth', 'sent', { connected: true, day: true }); run(st, 30);
  assert.ok(!st.S.reported.weird);
  st.huskReport(F({ where: 'meadow' }), { connected: true, day: true }); run(st, 30); assert.ok(!st.S.reported.weird);
  st.huskReport(F(), { connected: true, day: true }); run(st, 30); assert.ok(st.S.reported.weird && st.S.reported['husk:city']);
});

test('the last sighting follows the Husk notes and reports, so the next report can be "far"', () => {
  const st = core.createStory(); assert.equal(st.S.husk.last, null);
  st.noteSubject('husk-glowbub'); assert.equal(st.S.husk.last.location, 'city');
  const d = st.huskReport(F({ where: 'meadow' }), { send: false }); assert.equal(d.husk.rule, 'far'); assert.equal(st.S.husk.last.location, 'meadow');
  assert.equal(st.huskReport(F({ where: 'meadow' }), { send: false }).husk.rule, 'else');
});

// ---------- 10.2 / 10.5: held messages arrive at the NEXT terminal visit, one per visit ----------
test('the general bulletin waits for the next terminal visit and never arrives with the ground check', () => {
  const st = core.createStory();
  for (const id of ['OP-00', 'OP-01', 'OP-02', 'OP-03', 'OP-04', 'OP-05', 'OP-06']) st.S.done[id] = 0;
  st.flag('chosen'); st.sync();
  assert.ok(st.S.msgs.some(m => m.id === 'hq_region')); assert.ok(!st.S.msgs.some(m => m.id === 'net_bulletin'));
  run(st, 60); assert.ok(!st.S.msgs.some(m => m.id === 'net_bulletin'));          // time alone does not bring it
  assert.equal(st.terminalVisit(), 'net_bulletin'); assert.ok(st.S.msgs.some(m => m.id === 'net_bulletin'));
  assert.equal(st.terminalVisit(), null);
});

test('two held messages arrive on two different visits', () => {
  const st = core.createStory(); st.hold('silence_nolink'); st.hold('silence_spot');
  assert.equal(st.terminalVisit(), 'silence_nolink'); assert.equal(st.S.msgs.filter(m => m.dir === 'in').length, 1);
  assert.equal(st.terminalVisit(), 'silence_spot');
});

test('silence: no link for a long stretch (Ilyas) and the same spot for a long stretch (Mara) are asked at the next visit', () => {
  const st = core.createStory(); st.S.done['OP-02'] = 0;
  const at = (x, secs, connected = false) => { for (let i = 0; i < secs; i++) { st.tick(1); st.track({ map: 2, room: -1, x, z: 0, connected }); } };
  at(0, core.SILENCE_SAME_SPOT_SEC - 5); assert.equal(st.S.pending.length, 0);       // not long enough yet
  at(0, 10); assert.deepEqual(st.S.pending.map(p => p.key), ['silence_spot']);
  at(1, 0); at(50, 1); at(100, 1);                                                    // walking on: no repeat
  for (let x = 100; x < 100 + 1200; x += 20) at(x, 1);
  assert.ok(st.S.pending.some(p => p.key === 'silence_nolink') || st.S.play < core.SILENCE_NO_LINK_SEC);
  const st2 = core.createStory(); st2.S.done['OP-02'] = 0;
  for (let i = 0, x = 0; i < core.SILENCE_NO_LINK_SEC + 5; i++, x += 8) { st2.tick(1); st2.track({ map: 2, x, z: 0, connected: false }); }
  assert.deepEqual(st2.S.pending.map(p => p.key), ['silence_nolink']);
  assert.equal(st2.S.msgs.filter(m => m.dir === 'in').length, 0);                    // nothing arrives as a call
  assert.equal(st2.terminalVisit(), 'silence_nolink');
});

test('silence is never asked at the base, before the first contact, or while linked', () => {
  const a = core.createStory(); a.S.done['OP-02'] = 0;
  for (let i = 0; i < 2000; i++) { a.tick(1); a.track({ map: 0, room: 0, x: 0, z: 0, connected: true }); }
  assert.equal(a.S.pending.length, 0);
  const b = core.createStory();
  for (let i = 0; i < 2000; i++) { b.tick(1); b.track({ map: 2, x: 0, z: 0, connected: false }); }
  assert.equal(b.S.pending.length, 0);
});

test('silence_spot: the player can answer honestly, say Nothing, or not answer at all', () => {
  const m = C.MESSAGES.silence_spot; assert.equal(m.body, 'You spent an hour somewhere our sheet calls empty. Anything to report?');
  assert.deepEqual(m.replies.map(r => r[0]), ['honest', 'nothing']);
  const st = core.createStory(); st.receive('silence_spot'); run(st, 30);              // ignoring it: nothing else is sent, nothing breaks
  assert.equal(st.S.msgs.filter(m => m.dir === 'out').length, 0);
  const d = st.reply('silence_spot', 'nothing', true); run(st, 30); assert.ok(d); assert.ok(st.S.msgs.some(m => m.id === 'silence_spot_nothing'));
});

// ---------- 10.3: the city report ----------
test('a city report with no attached record is not filed: Ilyas says Waiting and the field report objective stays open', () => {
  const st = core.createStory(); const d = st.draft({ type: 'discovery', title: 'Field report', location: 'city', observation: 'x', attach: [], obsKey: 0 });
  st.transmit(d.id, true); run(st, 60);
  assert.ok(!st.S.flags.fieldReport); assert.ok(st.S.msgs.some(m => m.id === 'wn_city_bare'));
  assert.ok(!st.S.msgs.some(m => m.id === 'hq_ack' || m.id === 'hq_city'));
});

test('a city report with a record: Ilyas answers the "physically there" line with the quoted words; the other lines keep the existing path', () => {
  const st = core.createStory(); st.noteSubject('husk-skoth');
  const d = st.draft({ type: 'discovery', title: 'Field report', location: 'city', observation: 'x', attach: ['husk-skoth'], obsKey: 0 }); st.transmit(d.id, true); run(st, 60);
  assert.equal(C.MESSAGES.wn_city_with.body, 'Our sheet says forest. I’m not calling either one wrong. Sen is pulling older sheets.');
  assert.ok(st.S.flags.fieldReport); assert.ok(st.S.msgs.some(m => m.id === 'wn_city_with' && m.from.includes('Ilyas'))); assert.ok(st.S.msgs.some(m => m.id === 'hq_city'));
  const s2 = core.createStory(); s2.noteSubject('husk-skoth');
  const d2 = s2.draft({ type: 'discovery', title: 'Field report', location: 'city', observation: 'x', attach: ['husk-skoth'], obsKey: 3 }); s2.transmit(d2.id, true); run(s2, 60);
  assert.ok(!s2.S.msgs.some(m => m.id === 'wn_city_with')); assert.ok(s2.S.msgs.some(m => m.id === 'hq_city'));
});

test('a second note reply is no longer swallowed (the plain key is taken, the repeat gets its own message)', () => {
  const st = core.createStory();
  for (const id of ['animal-bird', 'animal-frog']) { st.noteSubject(id); st.decide(id, 'sent', { connected: true, day: true }); }
  run(st, 30);
  assert.equal(st.S.msgs.filter(m => /^wn_call_day/.test(m.id)).length, 2);
});

test('every new line keeps the lore guardrails: no dates, no veil, sky or perception, no answer to a mystery', () => {
  const text = JSON.stringify(Object.entries(C.MESSAGES).filter(([k]) => /^(husk|silence|wn_city)/.test(k))) + JSON.stringify(C.HUSK_FIELDS);
  assert.doesNotMatch(text, /immune|veil|true world|alternate sky|perceive|\b(19|20)\d\d\b|yesterday|tomorrow|tonight/i);
  assert.ok(C.SPEC_TEXT_NEEDED.includes('husk_q_heard') && C.SPEC_TEXT_NEEDED.includes('wn_city_bare'));
});
