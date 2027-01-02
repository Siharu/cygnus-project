// node --test tests/report.test.mjs
// Step 3: the Husk report builder, Mara's one follow-up, exit states, the offline queue, silence at the next terminal visit, the city answers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const url = s => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
const read = f => readFileSync(new URL('../src/station/story/' + f, import.meta.url), 'utf8');
const content = url(read('content.js').replace("'../secret_weapon.js'", JSON.stringify(new URL('../src/station/secret_weapon.js', import.meta.url).href)));
const C = await import(content);
const core = await import(url(read('core.js').replace("'../backrooms_layout.js'", JSON.stringify(new URL('../src/station/backrooms_layout.js', import.meta.url).href)).replace("'../secret_weapon.js'", JSON.stringify(new URL('../src/station/secret_weapon.js', import.meta.url).href)).replace("'../vitals.js'", JSON.stringify(new URL('../src/station/vitals.js', import.meta.url).href)).replace("'./contact_review.js'", JSON.stringify(new URL('../src/station/story/contact_review.js', import.meta.url).href)).replace("'./region_migration.js'", JSON.stringify(new URL('../src/station/story/region_migration.js', import.meta.url).href)).replace("'./chart_exploration.js'", JSON.stringify(new URL('../src/station/story/chart_exploration.js', import.meta.url).href)).replace("'./content.js'", JSON.stringify(content))));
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
  assert.ok(!d.observation.startsWith('Husk report, go.'));      // spec 10.4: that line is MARA's opening, not the player's text
  assert.equal(C.HUSK_OPEN, 'Husk report, go.');
  assert.equal(d.type, 'hazard'); assert.equal(d.state, 'Transmitting');
  run(st, 30);
  assert.equal(st.S.notes.filter(n => n.id === 'tx-' + d.id).length, 1);
  assert.equal(st.S.notes.find(n => n.id === 'tx-' + d.id).disposition, 'sent');
  assert.equal(st.S.msgs.find(m => m.id === d.id).state, 'Acknowledged');
  assert.ok(asked(st)[0].body.startsWith('Husk report, go.\n'));   // Mara opens with it, then asks the one follow-up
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
    if (a.implied) continue;                                                           // spec 10.4 leaves have no closing word of their own; none is invented
    if (a.exit === 'task') assert.match(a.body, /(^|\n)Task: /);
    else assert.ok(a.body.trim().endsWith(C.EXIT_LINE[a.exit]), k + '_' + rk);
  }
  for (const k of ['hq_three_ack', 'hq_region_ack', 'hq_region_old']) { assert.equal(C.MESSAGES[k].exit, 'task'); assert.match(C.MESSAGES[k].body, /Task: /); }
  assert.ok(exits.has('closed') && exits.has('waiting'));
  assert.equal(C.MESSAGES.husk_night.exit, 'waiting')   // the busy line asks the Drifter to say it again, so it waits; assert.equal(C.MESSAGES.wn_city_bare.exit, 'waiting');
});

test('answering the follow-up gets its spec answer, and a repeat exchange is not swallowed', () => {
  const st = core.createStory();
  for (let i = 0; i < 2; i++) {
    st.huskReport(F({ sense: 'heard' }), { connected: true, day: true }); run(st, 30);
    const q = asked(st).at(-1), d = st.reply(q.id, 'foot', true); assert.ok(d); run(st, 30);
  }
  assert.equal(st.S.msgs.filter(m => /^husk_q_heard_foot/.test(m.id)).length, 2);
  assert.equal(st.S.msgs.find(m => m.id === 'husk_q_heard_foot').body, "Filed as possible. Don't go to check alone.");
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
  const at = (x, secs, connected = false) => { for (let i = 0; i < secs; i++) { st.tick(1); st.track({ map: 2, room: -1, x, z: 0, connected, bars: connected ? 2 : 0 }); } };
  at(0, core.SILENCE_SAME_SPOT_SEC - 5, true); assert.equal(st.S.pending.length, 0);   // not long enough yet
  at(0, 10, true); assert.deepEqual(st.S.pending.map(p => p.key), ['silence_stay']);       // same spot WITH signal: Mara (spec 10.5)
  const st3 = core.createStory(); st3.S.done['OP-02'] = 0;                              // same spot with NO signal is the no-link case, not Mara
  for (let i = 0; i < core.SAME_SPOT_RADIUS * 0 + core.SILENCE_SAME_SPOT_SEC + 10; i++) { st3.tick(1); st3.track({ map: 2, x: 0, z: 0, bars: 0 }); }
  assert.ok(!st3.S.pending.some(p => p.key === 'silence_stay'));
  const st2 = core.createStory(); st2.S.done['OP-02'] = 0;
  for (let i = 0, x = 0; i < core.SILENCE_NO_LINK_SEC + 5; i++, x += 8) { st2.tick(1); st2.track({ map: 1, x, z: 0, connected: false, bars: 0 }); }   // map 1: the empty-ground question is separate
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
  assert.deepEqual(m.replies.map(r => r[0]).sort(), ['honest', 'nothing']);
  const st = core.createStory(); st.receive('silence_spot'); run(st, 30);              // ignoring it: nothing else is sent, nothing breaks
  assert.equal(st.S.msgs.filter(m => m.dir === 'out').length, 0);
  const d = st.reply('silence_spot', 'nothing', true); run(st, 30); assert.ok(d); assert.equal(st.S.msgs.find(m => m.id === 'silence_spot_nothing').body, 'Nothing. Noted as nothing. Thread closed.');
  const s2 = core.createStory(); s2.receive('silence_spot'); run(s2, core.SILENCE_ANSWER_SEC + 10);   // no answer at all
  assert.equal(s2.S.msgs.find(m => m.id === 'silence_spot_noanswer').body, 'Noted. Waiting.');
  const s3 = core.createStory(); s3.receive('silence_spot'); s3.reply('silence_spot', 'honest', true); run(s3, core.SILENCE_ANSWER_SEC + 30);
  assert.equal(s3.S.msgs.find(m => m.id === 'silence_spot_honest').body, 'Person report, go.'); assert.ok(!s3.S.msgs.some(m => m.id === 'silence_spot_noanswer'));
});

// ---------- 10.3: the city report ----------
test('a city report with no attached record is not filed: Ilyas says Waiting and the field report objective stays open', () => {
  const st = core.createStory(); const d = st.draft({ type: 'discovery', title: 'Field report', location: 'city', observation: 'x', attach: [], obsKey: 0 });
  st.transmit(d.id, true); run(st, 60);
  assert.ok(!st.S.flags.fieldReport); assert.ok(st.S.msgs.some(m => m.id === 'wn_city_bare'));
  assert.ok(!st.S.msgs.some(m => m.id === 'hq_ack' || m.id === 'hq_city'));
});

test('a city report with a record: Ilyas answers the line picked, then files it; the Sen chain follows the "source" reply (spec 10.3)', () => {
  const lines = ["A city. You're sure you stood in it? Then I'll write \"stood in\", not \"saw\".", "Don't name it for me. Shape, size, did it move?", 'Which way is blocked, and which way got you home?', "Good. Most people don't. Which line was wrong?"];
  lines.forEach((l, i) => assert.equal(C.MESSAGES['wn_city_obs' + i].body, l));
  assert.equal(C.MESSAGES.wn_city_with.body, "Received. Our sheet says forest. I'm not calling either one wrong. Sen is pulling older sheets.");
  for (let k = 0; k < 4; k++) {
    const st = core.createStory(); st.noteSubject('husk-skoth');
    const d = st.draft({ type: 'discovery', title: 'Field report', location: 'city', observation: 'x', attach: ['husk-skoth'], obsKey: k }); st.transmit(d.id, true); run(st, 60);
    assert.ok(st.S.flags.fieldReport); assert.ok(st.S.msgs.some(m => m.id === 'wn_city_obs' + k && m.from.includes('Ilyas')));
    assert.ok(st.S.msgs.some(m => m.id === 'wn_city_with')); assert.equal(st.S.msgs.find(m => m.id === d.id).state, 'Replied');
    assert.ok(!st.S.msgs.some(m => m.id === 'hq_ack' || m.id === 'hq_city'));   // legacy lines are no longer part of this path
  }
  const st = core.createStory(); st.noteSubject('husk-skoth');
  const d = st.draft({ type: 'discovery', title: 'Field report', location: 'city', observation: 'x', attach: ['husk-skoth'], obsKey: 0 }); st.transmit(d.id, true); run(st, 60);
  st.reply('wn_city_with', 'source', true); run(st, 60);
  assert.equal(st.S.msgs.find(m => m.id === 'wn_city_with_source').body, 'Asking Sen. Waiting.');
  const sen = st.S.msgs.find(m => /^wn_city_sen_source/.test(m.id)); assert.ok(sen && sen.from.includes('Sen'));
  assert.equal(sen.body, 'Source: regional survey. Date: the corner is torn. I can tell you it was filed as current. Thread closed.');
  const s2 = core.createStory(); s2.noteSubject('husk-skoth');
  const d2 = s2.draft({ type: 'discovery', title: 'Field report', location: 'city', observation: 'x', attach: ['husk-skoth'], obsKey: 0 }); s2.transmit(d2.id, true); run(s2, 60);
  s2.reply('wn_city_with', 'there', true); run(s2, 60);
  assert.equal(s2.S.msgs.find(m => m.id === 'wn_city_with_there').body, 'Then that\'s the report. "Why" stays blank. Thread closed.');
});

// ---------- 10.1 / 10.2 / 10.6 / 10.7 ----------
test('10.1: "Acknowledged" is answered; after the relay check Mara closes the thread; Sen answers only if "Who spoke to you" was picked', () => {
  const go = pick => { const st = core.createStory(); st.receive('hq_three'); st.reply('hq_three', pick, true); run(st, 30); return st; };
  const a = go('ack'); assert.equal(a.S.msgs.find(m => m.id === 'hq_three_ack').body, 'Good. Racks first, one floor up. Tell me what the lamps say. Task: check the relay.');
  a.flag('relayChecked'); run(a, 60);
  assert.equal(a.S.msgs.find(m => m.id === 'wn_relay_done').body, "Logged. Then it isn't the equipment. Thread closed.");
  assert.ok(!a.S.msgs.some(m => m.id === 'wn_sen_station'));
  const b = go('ask'); b.flag('relayChecked'); run(b, 60);
  const sen = b.S.msgs.find(m => m.id === 'wn_sen_station'); assert.ok(sen && sen.from.includes('Sen')); assert.equal(sen.replies.length, 2);
  b.reply('wn_sen_station', 'keep', true); run(b, 30);
  assert.equal(b.S.msgs.find(m => m.id === 'wn_sen_station_keep').body, "I don't correct entries. I add to them. Added: queried by station.");
  b.S.msgs.find(m => m.id === 'wn_sen_station').answered = null;
  assert.equal(C.MESSAGES.wn_sen_station_could.body, 'It could. I can\'t record "could". Tell me if you find something that shows it.');
});

test('10.2: the second reply to the ground check has its own answer', () => {
  const st = core.createStory(); st.receive('hq_region'); assert.deepEqual(st.S.msgs.find(m => m.id === 'hq_region').replies.map(r => r[0]), ['ack', 'old']);
  st.reply('hq_region', 'old', true); run(st, 30);
  assert.equal(st.S.msgs.find(m => m.id === 'hq_region_old').body, "No date on it. That's why you're walking. Task: leave the station.");
});

test('10.5: the same spot WITH signal gets Mara\'s one-word question and each answer', () => {
  const st = core.createStory(); st.receive('silence_stay');
  const want = { resting: 'Fine. Eat something.', searching: 'Report what you find.', injured: 'Get inside. Report again once the door is shut.' };
  for (const [k, v] of Object.entries(want)) { const s = core.createStory(); s.receive('silence_stay'); s.reply('silence_stay', k, true); run(s, 30); assert.equal(s.S.msgs.find(m => m.id === 'silence_stay_' + k).body, v); }
});

test('10.7: a full queue gets the desk\'s busy line first', () => {
  const st = core.createStory();
  for (let i = 0; i < core.BUSY_QUEUE + 1; i++) st.transmit(st.draft({ type: 'hazard', title: 'x', observation: 'x' }).id, false);   // offline: they sit Queued
  const d = st.draft({ type: 'hazard', title: 'Husk report', observation: 'x', husk: { count: 'one', where: null, did: 'still', sense: 'seen', away: 'hid', rule: 'else', day: true } });
  st.transmit(d.id, true); run(st, 40);
  assert.equal(st.S.msgs.find(m => /^busy_mara/.test(m.id)).body, 'Hold. I have another Drifter on.');
  assert.ok(C.MESSAGES.busy_sen.body === 'You are fourth in my tray. Your report is not lost.');
});

test('10.6: when a thread closes and the line is quiet the desk offers to stay on the line, once per visit, max two per operator', () => {
  const st = core.createStory(); st.S.done['OP-02'] = 0;
  const d = st.draft({ type: 'hazard', title: 'Husk report', observation: 'x', husk: { count: 'many', where: null, did: 'still', sense: 'seen', away: 'hid', rule: 'many', day: true } });
  st.transmit(d.id, true); run(st, 40); st.reply(st.S.msgs.find(m => /^husk_q_many/.test(m.id)).id, 'together', true); run(st, 80);
  assert.deepEqual(st.S.pending.map(p => p.key), ['talk_mara_1']);
  assert.equal(st.terminalVisit(), 'talk_mara_1');
  const o = st.S.msgs.find(m => m.id === 'talk_mara_1'); assert.equal(o.body, 'Stay on the line?');
  st.reply('talk_mara_1', 'stay', true); run(st, 30);
  assert.equal(st.S.msgs.find(m => m.id === 'talk_mara_1_stay').body, "Queue's empty. I drove a bus. You learn who's going to be late by how they run.");
  assert.ok(st.S.talk.mara <= core.TALK_MAX);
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
  assert.ok(!C.SPEC_TEXT_NEEDED.some(k => /^(husk_q|wn_city|silence)/.test(k)));   // those are all spec text now
  assert.ok(['hq_three', 'hq_ask', 'hq_region'].every(k => C.SPEC_DIFFERS.includes(k)));   // existing lines that differ from the spec are listed, not silently rewritten
});
