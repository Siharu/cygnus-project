import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MELEE_CFG,
  createMeleeState,
  beginCharge,
  releaseCharge,
  stepMelee,
  canRollCancel,
  cancelToRoll,
  recordHeavyStagger,
} from '../src/station/combat_melee.js';
import {
  LAMP_CFG,
  createLampState,
  cycleLampMode,
  stepLamp,
  lampSpec,
} from '../src/station/lamp_mode.js';
import { evaluateSenses, readEnv } from '../src/station/enemy_senses.js';
import { ENEMY_PROFILES } from '../src/station/enemy_roster.js';

test('crowbar Tap (<350ms) -> Quick Repel; Hold (>=350ms) -> Heavy Stagger with distinct stamina & hit-stop', () => {
  const mQuick = createMeleeState();
  assert.equal(beginCharge(mQuick, true), true);
  stepMelee(mQuick, 0.12);
  const qRel = releaseCharge(mQuick);
  assert.equal(qRel.tier, 'quick');
  assert.ok(Math.abs(mQuick.stamina - (1 - MELEE_CFG.quick.staminaCost)) < 1e-6);
  assert.equal(qRel.spec.hitStop, 0.055);

  const mHeavy = createMeleeState();
  assert.equal(beginCharge(mHeavy, true), true);
  stepMelee(mHeavy, 0.38);
  const hRel = releaseCharge(mHeavy);
  assert.equal(hRel.tier, 'heavy');
  assert.ok(Math.abs(mHeavy.stamina - (1 - MELEE_CFG.heavy.staminaCost)) < 1e-6);
  assert.equal(hRel.spec.hitStop, 0.095);
});

test('melee 3-phase runner enters active after windup and honours 120ms roll input buffer in recovery cancel window', () => {
  const m = createMeleeState();
  beginCharge(m, true);
  releaseCharge(m);
  assert.equal(m.phase, 'windup');
  assert.equal(canRollCancel(m), false);

  // Advance through windup -> active
  let ev = stepMelee(m, MELEE_CFG.quick.windup + 0.01);
  assert.equal(m.phase, 'active');
  assert.ok(ev.enterActive && ev.enterActive.tier === 'quick');

  // Advance through active -> recovery
  stepMelee(m, MELEE_CFG.quick.active + 0.01);
  assert.equal(m.phase, 'recovery');
  assert.equal(canRollCancel(m), false, 'early recovery cannot cancel yet');

  // Step close to final 40% cancel window, press Roll (buffers for 120ms)
  stepMelee(m, MELEE_CFG.quick.recovery * 0.55);
  assert.equal(cancelToRoll(m), false, 'buffered until cancel window opens');
  assert.ok(m.rollBufferT > 0);

  // Next tick enters cancel window -> buffered roll fires
  ev = stepMelee(m, 0.06);
  assert.equal(ev.bufferedRoll, true, '120ms roll buffer fires cleanly on entering cancel window');
  assert.equal(m.phase, 'idle');
});

test('recordHeavyStagger: 2 Heavy Staggers within 15s force retreat for non-Oldbones, never for Oldbones', () => {
  const skoth = {};
  assert.equal(recordHeavyStagger(skoth, 10, 'skoth'), false);
  assert.equal(recordHeavyStagger(skoth, 18, 'skoth'), true, '2nd heavy stagger within 15s forces retreat');

  // Outside 15s window does not trigger
  const jawie = {};
  assert.equal(recordHeavyStagger(jawie, 10, 'jawie'), false);
  assert.equal(recordHeavyStagger(jawie, 30, 'jawie'), false, 'expired outside 15s window');

  // Oldbones never retreats from heavy staggers
  const ob = {};
  assert.equal(recordHeavyStagger(ob, 10, 'oldbones'), false);
  assert.equal(recordHeavyStagger(ob, 12, 'oldbones'), false);
});

test('3-state field lamp: cycles low -> high -> off -> low, 1.6x High Beam burn, Station 01 refill, stealth sight scaling', () => {
  const lamp = createLampState();
  assert.equal(lamp.mode, 'low');
  assert.equal(cycleLampMode(lamp), 'high');
  assert.equal(cycleLampMode(lamp), 'off');
  assert.equal(cycleLampMode(lamp), 'low');

  // Burn comparison: High Beam burns 1.6x faster than Low Beam
  const lowLamp = createLampState();
  const highLamp = createLampState();
  cycleLampMode(highLamp); // high
  stepLamp(lowLamp, 10);
  stepLamp(highLamp, 10);
  const lowUsed = 1 - lowLamp.oil;
  const highUsed = 1 - highLamp.oil;
  assert.ok(Math.abs(highUsed / lowUsed - LAMP_CFG.highBurnMul) < 1e-6);

  // Refill indoors at Station 01
  stepLamp(highLamp, 10, { indoors: true, atStation: true });
  assert.equal(highLamp.oil, 1);

  // Lamp Off reduces visual sight range vs Low and High Beam
  const env = readEnv({ daylight: 0, rain: 0, wind: 1 });
  const base = { actor: { x: 0, z: 0, hx: 1, hz: 0, alert: 'idle' }, player: { x: 6, z: 0, moving: false }, env, lights: [], profile: ENEMY_PROFILES.skoth };
  const sOff = evaluateSenses({ ...base, lampMode: 'off' });
  const sLow = evaluateSenses({ ...base, lampMode: 'low' });
  const sHigh = evaluateSenses({ ...base, lampMode: 'high' });
  assert.ok(sOff.sightRange < sLow.sightRange && sLow.sightRange < sHigh.sightRange);
  assert.equal(lampSpec({ mode: 'high', oil: 1 }).skothFreezeCos, 0.616);
  assert.equal(lampSpec({ mode: 'high', oil: 0 }).radius, 0, 'empty oil acts as lamp off');
});
