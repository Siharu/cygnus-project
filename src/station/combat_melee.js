// ===== CYGNUS — MELEE STATE MACHINE (Tap Quick Repel vs Hold Heavy Stagger) =====
// Pure, zero-dependency state machine per docs/PROGRESSION_AND_AI_SPEC.md §2.4.
// Crowbar is strictly a defensive interrupt/repel tool, never an arcade brawler weapon.

export const MELEE_CFG = {
  holdThreshold: 0.35,      // s holding Space before release promotes swing to Heavy Stagger
  rollBufferSec: 0.12,      // s input buffer so hit-stop never eats a defensive roll
  staminaRegenIdle: 0.34,   // /s when not attacking
  staminaRegenRun: 0.14,    // /s while sprinting
  heavyRetreatWindow: 15.0, // s window in which 2 Heavy Staggers force non-Oldbones retreat
  quick: {
    tier: 'quick',
    windup: 0.22,
    active: 0.14,
    recovery: 0.34,
    staminaCost: 0.15,
    hitStop: 0.055,
    shake: 0.16,
    reachCrowbar: 3.0,
    reachBare: 2.15,
    knockbackCrowbar: 5.4,
    knockbackBare: 3.2,
    staggerCrowbar: 1.0,
    staggerBare: 0.7,
    rollCancelFrac: 0.40,   // roll cancels final 40% of recovery
    dmgCrowbar: 1,
    dmgBare: 0,
  },
  heavy: {
    tier: 'heavy',
    windup: 0.38,
    active: 0.18,
    recovery: 0.52,
    staminaCost: 0.35,
    hitStop: 0.095,
    shake: 0.28,
    reachCrowbar: 3.45,
    reachBare: 2.15,
    knockbackCrowbar: 8.6,
    knockbackBare: 3.6,
    staggerCrowbar: 2.4,
    staggerBare: 0.85,
    rollCancelFrac: 0.30,   // roll cancels final 30% of recovery
    dmgCrowbar: 2,
    dmgBare: 0,
  },
};

export function createMeleeState() {
  return {
    phase: 'idle',          // 'idle' | 'charge' | 'windup' | 'active' | 'recovery'
    tier: 'quick',          // 'quick' | 'heavy'
    phaseT: 0,
    chargeT: 0,
    stamina: 1.0,
    rollBufferT: 0,
    hasCrowbar: false,
    hitFired: false,
    hitSet: new Set(),
  };
}

export function canStartSwing(m) {
  return m.phase === 'idle';
}

export function canRollCancel(m) {
  if (m.phase === 'idle' || m.phase === 'charge') return true;
  if (m.phase !== 'recovery') return false;
  const spec = MELEE_CFG[m.tier] || MELEE_CFG.quick;
  const fracLeft = 1 - (m.phaseT / Math.max(0.01, spec.recovery));
  return fracLeft <= spec.rollCancelFrac + 1e-6;
}

export function beginCharge(m, hasCrowbar) {
  if (m.phase !== 'idle') return false;
  m.phase = 'charge';
  m.chargeT = 0;
  m.hasCrowbar = !!hasCrowbar;
  m.hitFired = false;
  m.hitSet.clear();
  return true;
}

export function releaseCharge(m) {
  if (m.phase !== 'charge') return null;
  const wantHeavy = m.hasCrowbar && m.chargeT >= MELEE_CFG.holdThreshold;
  const tier = (wantHeavy && m.stamina >= MELEE_CFG.heavy.staminaCost * 0.5) ? 'heavy' : 'quick';
  const spec = MELEE_CFG[tier];
  m.tier = tier;
  m.phase = 'windup';
  m.phaseT = 0;
  m.hitFired = false;
  m.hitSet.clear();
  m.stamina = Math.max(0, m.stamina - spec.staminaCost);
  return { tier, spec };
}

export function cancelToRoll(m) {
  if (!canRollCancel(m)) {
    m.rollBufferT = MELEE_CFG.rollBufferSec;
    return false;
  }
  m.phase = 'idle';
  m.phaseT = 0;
  m.chargeT = 0;
  m.rollBufferT = 0;
  m.hitSet.clear();
  return true;
}

// Advance melee state machine by dt. Returns events: { released?, enterActive?, bufferedRoll? }
export function stepMelee(m, dt, { running = false, coldPenalty = 1.0 } = {}) {
  const ev = { released: null, enterActive: null, bufferedRoll: false };
  if (m.rollBufferT > 0) m.rollBufferT = Math.max(0, m.rollBufferT - dt);

  if (m.phase === 'idle') {
    const rate = (running ? MELEE_CFG.staminaRegenRun : MELEE_CFG.staminaRegenIdle) * coldPenalty;
    m.stamina = Math.min(1, m.stamina + rate * dt);
    return ev;
  }

  if (m.phase === 'charge') {
    m.chargeT += dt;
    // Auto-release once holdThreshold + 0.18s reached so holding Space feels decisive
    if (m.chargeT >= MELEE_CFG.holdThreshold + 0.18 || !m.hasCrowbar) {
      ev.released = releaseCharge(m);
    }
    return ev;
  }

  const spec = MELEE_CFG[m.tier] || MELEE_CFG.quick;
  m.phaseT += dt;

  if (m.phase === 'windup' && m.phaseT >= spec.windup) {
    m.phase = 'active';
    m.phaseT = 0;
    m.hitFired = true;
    ev.enterActive = { tier: m.tier, spec, hasCrowbar: m.hasCrowbar, hitSet: m.hitSet };
  } else if (m.phase === 'active' && m.phaseT >= spec.active) {
    m.phase = 'recovery';
    m.phaseT = 0;
  } else if (m.phase === 'recovery') {
    if (m.rollBufferT > 0 && canRollCancel(m)) {
      cancelToRoll(m);
      ev.bufferedRoll = true;
      return ev;
    }
    if (m.phaseT >= spec.recovery) {
      m.phase = 'idle';
      m.phaseT = 0;
      m.hitSet.clear();
    }
  }
  return ev;
}

// Track two Heavy Staggers within 15s on an actor -> forces territorial retreat (non-Oldbones).
export function recordHeavyStagger(actor, nowSec, kind) {
  if (kind === 'oldbones') return false;
  if (!actor._heavyHits) actor._heavyHits = [];
  actor._heavyHits.push(nowSec);
  const cutoff = nowSec - MELEE_CFG.heavyRetreatWindow;
  actor._heavyHits = actor._heavyHits.filter(t => t >= cutoff);
  if (actor._heavyHits.length >= 2) {
    actor._heavyHits.length = 0;
    return true;
  }
  return false;
}
