// node --test tests/companion_brain.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const url = s => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
const brain = await import(url(readFileSync(new URL('../assets/companion/brain.js', import.meta.url), 'utf8')));
const contentUrl = url(readFileSync(new URL('../src/station/story/content.js', import.meta.url), 'utf8'));
const core = await import(url(readFileSync(new URL('../src/station/story/core.js', import.meta.url), 'utf8').replace("'./content.js'", JSON.stringify(contentUrl))));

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
