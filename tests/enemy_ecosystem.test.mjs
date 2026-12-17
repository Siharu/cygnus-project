import test from 'node:test';
import assert from 'node:assert/strict';
import { stepEcosystem, ECO_CFG } from '../src/station/enemy_ecosystem.js';

test('Oldbones exerts territorial yield push on smaller roaming creatures', () => {
  const oldbones = { kind: 'oldbones', x: 0, z: 0, state: 'idle', mem: { alert: 'idle' } };
  const jawie = { kind: 'jawie', x: 4, z: 0, state: 'idle', mem: { alert: 'idle' } };
  const res = stepEcosystem([oldbones, jawie], 0.016);
  const dJawie = res.get(jawie);
  assert.ok(dJawie.pushX > 0.5, 'Jawie should be pushed away (+x) from Oldbones');
  assert.equal(dJawie.ecoTag, 'yield_oldbones');
});

test('Glowbub bioluminescence repels Noire and triggers recoilFromLight', () => {
  const glow = { kind: 'glowbub', x: 0, z: 0, state: 'idle', mem: { alert: 'idle' } };
  const noire = { kind: 'noire', x: 3, z: 0, state: 'hunt', mem: { alert: 'chase' } };
  const res = stepEcosystem([glow, noire], 0.016);
  const dNoire = res.get(noire);
  assert.equal(dNoire.recoilFromLight, true);
  assert.ok(dNoire.pushX > 0.5);
  assert.equal(dNoire.ecoTag, 'repelled_glowbub');
});

test('Jawie pack rallies nearby packmate and spreads flank angles when 2+ hunt', () => {
  const j1 = { kind: 'jawie', x: 0, z: 0, state: 'chase', mem: { alert: 'chase', lastX: 10, lastZ: 5 } };
  const j2 = { kind: 'jawie', x: 6, z: 0, state: 'idle', mem: { alert: 'idle' } };
  const res1 = stepEcosystem([j1, j2], 0.016);
  assert.deepEqual(res1.get(j2).rallyTarget, { x: 10, z: 5 });

  // Once both hunt, they split flank angles symmetrically
  j2.state = 'chase';
  j2.mem.alert = 'chase';
  const res2 = stepEcosystem([j1, j2], 0.016);
  assert.equal(res2.get(j1).flankAngle, -ECO_CFG.jawieFlankRad);
  assert.equal(res2.get(j2).flankAngle, ECO_CFG.jawieFlankRad);
});

test('Blind Disabled is distracted by nearby loud commotion from hunting Deaf Disabled', () => {
  const blind = { kind: 'disabled_blind', x: 0, z: 0, state: 'idle', mem: { alert: 'idle' } };
  const deaf = { kind: 'disabled_deaf', x: 5, z: 2, state: 'chase', mem: { alert: 'chase' } };
  const res = stepEcosystem([blind, deaf], 0.016);
  assert.deepEqual(res.get(blind).distractPos, { x: 5, z: 2 });
  assert.equal(res.get(blind).ecoTag, 'heard_commotion');
});

test('Menace Pacing Valve forces retreatPatrol after 10s of unseen lingering within 12m', () => {
  const hunter = { kind: 'infected', x: 5, z: 0, state: 'chase', mem: { alert: 'chase', seenNow: false, heardNow: false } };
  const ctx = { player: { x: 0, z: 0 }, playerInSafe: false };
  let triggered = false;
  for (let i = 0; i < 11; i++) {
    const res = stepEcosystem([hunter], 1.0, ctx);
    if (res.get(hunter).retreatPatrol) triggered = true;
  }
  assert.equal(triggered, true, 'Hunter lingering 10s without LOS should trigger menace_retreat');
});

test('Soft pairwise separation prevents active creatures from stacking', () => {
  const a = { kind: 'infected', x: 0, z: 0, state: 'idle', mem: { alert: 'idle' } };
  const b = { kind: 'infected', x: 0.5, z: 0, state: 'idle', mem: { alert: 'idle' } };
  const res = stepEcosystem([a, b], 0.016);
  assert.ok(res.get(a).pushX < 0, 'Actor A pushed -x');
  assert.ok(res.get(b).pushX > 0, 'Actor B pushed +x');
});
