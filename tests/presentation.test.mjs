// node --test tests/presentation.test.mjs  — the receiver, board and arrival read the story data without changing it
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const url = s => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
const read = f => readFileSync(new URL('../src/station/story/' + f, import.meta.url), 'utf8');
const content = url(read('content.js').replace("'../secret_weapon.js'", JSON.stringify(new URL('../src/station/secret_weapon.js', import.meta.url).href)));
const link = f => url(read(f).replace("'../backrooms_layout.js'", JSON.stringify(new URL('../src/station/backrooms_layout.js', import.meta.url).href)).replace("'../secret_weapon.js'", JSON.stringify(new URL('../src/station/secret_weapon.js', import.meta.url).href)).replace("'../vitals.js'", JSON.stringify(new URL('../src/station/vitals.js', import.meta.url).href)).replace("'./contact_review.js'", JSON.stringify(new URL('../src/station/story/contact_review.js', import.meta.url).href)).replace("'./region_migration.js'", JSON.stringify(new URL('../src/station/story/region_migration.js', import.meta.url).href)).replace("'./chart_exploration.js'", JSON.stringify(new URL('../src/station/story/chart_exploration.js', import.meta.url).href)).replace("'./content.js'", JSON.stringify(content)));
const C = await import(content), core = await import(link('core.js')), F = await import(link('forum.js'));
const R = await import(new URL('../src/station/story/radio.js', import.meta.url));
const stub = url('export const setWash=()=>{},createHelicopter=()=>0,createRotorAudio=()=>0;');
const I = await import(url(read('intro.js').replace(/'(\.\.\/wind|\.\/helicopter|\.\/rotor_audio)\.js'/g, JSON.stringify(stub))));
const plain = h => h.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n));

test('every WNCORE message reaches the receiver with its own words and replies', () => {
  const s = core.createStory();
  for (const key of ['hq_three', 'hq_ask', 'hq_region', 'net_bulletin', 'hq_ack', 'hq_city']) {
    s.receive(key); s.receive(key);
    const d = R.describe(s.S.msgs.find(m => m.id === key), s.S);
    assert.equal(d.text, C.MESSAGES[key].body); assert.deepEqual(d.replies, C.MESSAGES[key].replies || []);
  }
  assert.equal(s.S.msgs.length, 6);
});

test('both hq_three replies send once, and outgoing progress follows the real state', () => {
  for (const key of ['ack', 'ask']) {
    const s = core.createStory(); s.receive('hq_three');
    const d = s.reply('hq_three', key, true);
    assert.equal(s.reply('hq_three', key, true), null);
    assert.equal(R.describe(d, s.S).state, 'Transmitting');
    for (let i = 0; i < 40; i++) s.tick(.5);
    assert.equal(R.describe(d, s.S).progress, 1); assert.match(R.describe(d, s.S).confirm, /confirmed/);
    assert.equal(s.S.msgs.some(m => m.id === 'hq_ask'), key === 'ask');
    assert.deepEqual(R.describe(s.S.msgs[0], s.S).replies, []);
  }
});

test('the board shows all four threads with every post in order', () => {
  const index = F.forumView({}, {});
  const base = C.FORUM.filter(f => !f.unlock);   // the threads that are there from the start; the unlockable ones are tested in forum.test.mjs
  assert.equal(base.length, 4);
  for (const f of base) {
    assert.ok(plain(index).includes(f.title));
    const page = plain(F.forumView({ id: f.id }, {}));
    let at = 0;
    for (const [who, body] of f.posts) { const i = page.indexOf(body, at); assert.ok(i >= at, f.id + ' ' + who); at = i + body.length; }
    assert.equal(F.quoteText(f.id, 1).text, f.posts[1][0] + ': ' + f.posts[1][1]);
  }
  for (const a of C.ARCHIVE) assert.ok(plain(F.forumView({ tab: 'archive', id: a.id }, {})).includes(a.title));
  assert.ok(F.forumView({ tab: 'regional' }, {}).includes('read:f-d') && !F.forumView({ tab: 'regional' }, {}).includes('read:f-a'));
});

test('the flight arrives over the drop point, then leaves and its wash dies away', () => {
  const hover = I.flight(I.T_LAND), gone = I.flight(I.T_END);
  assert.ok(Math.hypot(hover.x, hover.z) < .5);
  assert.ok(I.washAt(hover, I.T_LAND) > .9);
  assert.ok(Math.hypot(gone.x, gone.z) > 30);
  assert.equal(I.washAt(gone, I.T_END), 0);
});

test('touch actions originate on the world canvas and do not synthesize duplicate UI key presses', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('../src/station/touch.js', import.meta.url), 'utf8');
  assert.match(src, /\[surface,'pointerdown',down\]/);
  assert.doesNotMatch(src, /dispatchEvent|touchmove/);
});

test('wide flyby gives way to the empty station before the first line', async () => {
  const { approachPose } = await import(url(read('approach.js')));
  assert.ok(I.T_CUT + 3 < I.LINES[0][0]);
  for (const aspect of [9/16, 16/9, 21/9]) {
    const start = approachPose(0, aspect), end = approachPose(I.T_CUT, aspect);
    assert.ok(start.distance > end.distance && end.distance > 30);
    assert.ok(end.distance * Math.tan(37*Math.PI/360)*aspect > 9);
  }
});

test('arrival cues preserve the station reveal, farewell before takeoff and quiet departure', () => {
  const beats = [I.T_CUT, I.T_DOOR, I.T_ROPE, I.T_LAND, I.LINES.at(-1)[0], I.T_LEAVE, I.T_END];
  assert.ok(beats.every((beat, i) => !i || beat > beats[i-1]));
  assert.ok(I.LINES.at(-1)[0]+3 <= I.T_END);
  assert.ok(I.LINES.every(l=>!l[2].includes('…waiting for you…')));
  for (let t = 0; t < I.T_CUT; t += .25) assert.equal(I.washAt(I.flight(t), t), 0);
});

test('cabin stays sealed through the flyby and opens for the rope drop', () => {
  for (let t = 0; t <= I.T_CUT; t += .25) assert.equal(I.doorAt(t), 0);
  assert.equal(I.doorAt(I.T_DOOR - 1), .5);
  assert.equal(I.doorAt(I.T_DOOR), 1);
  assert.equal(I.doorAt(I.T_ROPE), 1);
  assert.equal(I.doorAt(I.T_LEAVE), 0);
});

test('WNCORE airframe keeps its moving parts, window and insignia on export', () => {
  const glb = readFileSync(new URL('../assets/game/wncore31.glb', import.meta.url));
  assert.equal(glb.toString('ascii', 0, 4), 'glTF');
  assert.equal(glb.readUInt32LE(8), glb.length);
  const model = JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)));
  for (const name of ['Slide_olive', 'Slide_glass', 'Slide_paint', 'Hull_glass', 'Rider_sage']) {
    const node = model.nodes.find(n => n.name === name);
    assert.ok(node, name);
    const part = model.meshes[node.mesh].primitives[0];
    assert.equal(model.materials[part.material].name, name.split('_')[1]);
  }
});
