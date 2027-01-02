// node --test tests/companion_brain.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const url = s => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
const brain = await import(url(readFileSync(new URL('../assets/companion/brain.js', import.meta.url), 'utf8')));
const contentUrl = url(readFileSync(new URL('../src/station/story/content.js', import.meta.url), 'utf8').replace("'../secret_weapon.js'", JSON.stringify(new URL('../src/station/secret_weapon.js', import.meta.url).href)));
const core = await import(url(readFileSync(new URL('../src/station/story/core.js', import.meta.url), 'utf8').replace("'../backrooms_layout.js'", JSON.stringify(new URL('../src/station/backrooms_layout.js', import.meta.url).href)).replace("'../secret_weapon.js'", JSON.stringify(new URL('../src/station/secret_weapon.js', import.meta.url).href)).replace("'../vitals.js'", JSON.stringify(new URL('../src/station/vitals.js', import.meta.url).href)).replace("'./contact_review.js'", JSON.stringify(new URL('../src/station/story/contact_review.js', import.meta.url).href)).replace("'./region_migration.js'", JSON.stringify(new URL('../src/station/story/region_migration.js', import.meta.url).href)).replace("'./chart_exploration.js'", JSON.stringify(new URL('../src/station/story/chart_exploration.js', import.meta.url).href)).replace("'./content.js'", JSON.stringify(contentUrl))));

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('same seed produces identical action sequence', () => {
  const runOnce = () => {
    let now = 0;
    const b = brain.createBrain({ kind: 'shu', rnd: seeded(12345), clock: () => now });
    const seq = [];
    for (let i = 0; i < 40; i++) {
      now += 0.25;
      const out = b.tick({
        self: { x: 0, z: 0 }, heading: { x: 0, z: 1 },
        player: { x: 1.5, z: 1.0 }, playerMoving: false, rain: 0,
        pois: [{ x: 3, z: 4, n: 'Crate' }],
      });
      seq.push(out.action);
    }
    return seq;
  };
  assert.deepEqual(runOnce(), runOnce());
});

test('perception respects sight cone and range', () => {
  const self = { x: 0, z: 0 }, heading = { x: 0, z: 1 };
  assert.equal(brain.canSee(self, heading, { x: 0, z: 5 }, 10, Math.PI / 3), true);
  assert.equal(brain.canSee(self, heading, { x: 0, z: 15 }, 10, Math.PI / 3), false); // out of range
  assert.equal(brain.canSee(self, heading, { x: 0, z: -5 }, 10, Math.PI / 3), false); // behind
});

test('hysteresis prevents flip-flopping and reaction latency delays switch', () => {
  let now = 0;
  const b = brain.createBrain({ kind: 'shu', rnd: seeded(42), clock: () => now });
  const baseCtx = { self: { x: 0, z: 0 }, heading: { x: 0, z: 1 }, player: { x: 1, z: 1 }, playerMoving: false };
  b.tick(baseCtx);
  const first = b.action;
  // Trigger a swing event; on the exact same frame (t=0) reaction latency holds the current action
  now += 0.01;
  const immediate = b.tick({ ...baseCtx, events: [{ kind: 'swing', pos: { x: 1, z: 1 } }] });
  assert.equal(immediate.action, first, 'must not snap on the exact same frame');
  // After latency (> 150 ms), Shu startles
  now += 0.2;
  const after = b.tick(baseCtx);
  assert.equal(after.action, 'startle');
  // Hysteresis holds startle for its minimum commit duration without flip-flopping
  let flips = 0, last = after.action;
  for (let i = 0; i < 6; i++) {
    now += 0.1;
    const o = b.tick(baseCtx);
    if (o.action !== last) { flips++; last = o.action; }
  }
  assert.equal(flips, 0, 'hysteresis should keep startle committed during its window');
});

test('Shu seeks shelter in rain while Bimo stays alert and investigates POIs', () => {
  let now = 0;
  const shu = brain.createBrain({ kind: 'shu', rnd: seeded(7), clock: () => now });
  const bimo = brain.createBrain({ kind: 'bimo', rnd: seeded(7), clock: () => now });
  const ctx = {
    self: { x: 0, z: 0 }, heading: { x: 0, z: 1 },
    player: { x: 1.4, z: 1.0 }, playerMoving: false,
    rain: 0.9, indoors: false,
    lamps: [{ x: 3, z: 2 }],
    pois: [{ x: 2, z: 4, n: 'Relay crate' }],
  };
  let shuOut, bimoOut;
  for (let i = 0; i < 20; i++) {
    now += 0.25;
    shuOut = shu.tick(ctx);
    bimoOut = bimo.tick(ctx);
  }
  assert.equal(shuOut.action, 'shelter');
  assert.notEqual(bimoOut.action, 'shelter');
});

test('bond and companion memory survive save/load round trip and old save migration', () => {
  const st = core.createStory();
  // Old save without companions key
  const oldRaw = JSON.parse(JSON.stringify(st.S));
  delete oldRaw.companions;
  const migrated = core.migrate(oldRaw);
  assert.ok(migrated.companions && migrated.companions.shu && migrated.companions.bimo);
  assert.equal(migrated.companions.shu.bond, 0.2);

  // Pet increases bond and tier, persists through save/load
  let now = 10;
  const b = brain.createBrain({ kind: 'shu', rnd: seeded(9), clock: () => now, saved: migrated.companions.shu });
  for (let i = 0; i < 5; i++) b.hear({ kind: 'pet', dist: 1 }, now + i);
  assert.ok(b.state.bond > 0.4);
  assert.equal(b.state.tier, 1);
  migrated.companions.shu = b.state;
  const roundTripped = core.migrate(JSON.parse(JSON.stringify(migrated)));
  assert.equal(roundTripped.companions.shu.bond, b.state.bond);
  assert.equal(roundTripped.companions.shu.tier, 1);
  assert.ok(roundTripped.companions.shu.events.length >= 5);
});

test('Shu avoids Bimo when he gets close and moves away', () => {
  let now = 0;
  const shu = brain.createBrain({ kind: 'shu', rnd: seeded(11), clock: () => now });
  const ctx = {
    self: { x: 0, z: 0 }, heading: { x: 0, z: 1 },
    player: { x: 1.5, z: 1.0 }, playerMoving: false,
    others: [{ x: 1.8, z: 0, kind: 'bimo' }],
  };
  let out;
  for (let i = 0; i < 6; i++) { now += 0.2; out = shu.tick(ctx); }
  assert.equal(out.action, 'avoid_bimo');
  assert.ok(out.moveTo && out.moveTo.x < 0, 'Shu moves away from Bimo (+x -> -x)');
  assert.equal(out.tailMood, 'tucked');
});

test('Shu detects the Husk early by scent and enters wary scent stance', () => {
  let now = 0;
  const shu = brain.createBrain({ kind: 'shu', rnd: seeded(19), clock: () => now });
  const ctx = {
    self: { x: 0, z: 0 }, heading: { x: 0, z: 1 },
    player: { x: 1.2, z: 1.0 }, playerMoving: false,
    huskNear: { dist: 34 },
  };
  let out;
  for (let i = 0; i < 6; i++) { now += 0.2; out = shu.tick(ctx); }
  assert.equal(out.action, 'scent_husk');
  assert.equal(out.tailMood, 'raised');
});

test('Bimo solo expedition scavenges supplies and updates chart as unverified scouted only', () => {
  const st = core.createStory();
  // Before OP-06, cannot send
  assert.equal(st.sendBimoExpedition('silvan').ok, false);
  st.S.done['OP-06'] = 10;
  assert.equal(st.choose('Bimo', true).ok, true);
  // Sending Bimo releases him from following so Shu can accompany if wanted
  const sent = st.sendBimoExpedition('silvan', 30);
  assert.equal(sent.ok, true);
  assert.equal(st.S.companion, null);
  assert.equal(st.choose('Bimo', true).ok, false); // cannot pick Bimo while he is out
  // Save/load preserves active expedition and old saves without bimoExp still migrate cleanly
  const round = core.migrate(JSON.parse(JSON.stringify(st.S)));
  assert.equal(round.bimoExp.area, 'silvan');
  assert.equal(round.bimoExp.rem, 30);
  const old = JSON.parse(JSON.stringify(st.S)); delete old.bimoExp;
  assert.equal(core.migrate(old).bimoExp, null);
  // Completing expedition adds food + drink and marks chart 'scouted' (NOT 'verified')
  const res = st.completeBimoExpedition(seeded(5));
  assert.equal(res.area, 'silvan');
  assert.equal(res.found.length, 2);
  assert.equal(st.placeState('silvan'), 'scouted');
  assert.notEqual(st.placeState('silvan'), 'verified');
  assert.equal(st.S.bimoExp, null);
  // Already verified places must NEVER be downgraded back to 'scouted'
  st.place('meadow', 'verified', { source: 'My own observation' });
  assert.equal(st.sendBimoExpedition('meadow', 15).ok, true);
  st.completeBimoExpedition(seeded(8));
  assert.equal(st.placeState('meadow'), 'verified');
});

test('Bimo cannot turn repeat expeditions into an unlimited supply cache', () => {
  let st = core.createStory();
  st.S.done['OP-06'] = 10;
  for (let i = 0; i < core.BIMO_SCAVENGE_TRIPS; i++) {
    assert.equal(st.sendBimoExpedition('silvan').ok, true);
    assert.equal(st.completeBimoExpedition(seeded(i + 1)).found.length, 2);
  }
  const saved = JSON.parse(JSON.stringify(st.S));
  st = core.createStory(); st.load(saved);
  const before = st.S.bag.reduce((n, item) => n + item.qty, 0);
  assert.equal(st.sendBimoExpedition('silvan').ok, true);
  const res = st.completeBimoExpedition(seeded(3));
  assert.equal(res.exhausted, true);
  assert.deepEqual(res.found, []);
  assert.equal(st.S.bag.reduce((n, item) => n + item.qty, 0), before);
  assert.equal(st.sendBimoExpedition('meadow').ok, true);
  assert.equal(st.completeBimoExpedition(seeded(4)).found.length, 2);
});

for (const kind of ['shu','bimo']) test(kind+' seeks nearby cover during a storm',()=>{
  let now=0;
  const b=brain.createBrain({kind,rnd:seeded(34),clock:()=>now});
  const ctx={self:{x:0,z:0},player:{x:1,z:0},heading:{x:1,z:0},
    cover:{x:2,z:1},alarm:1,rain:1,playerMoving:false};
  const actions=[];
  for(let i=0;i<20;i++){
    now+=.25;
    actions.push(b.tick(ctx).action);
  }
  assert.ok(actions.includes('shelter'));
});
