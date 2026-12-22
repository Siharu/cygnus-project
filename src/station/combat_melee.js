// ===== CYGNUS — MELEE STATE MACHINE (Tap Quick Repel vs Hold Heavy Stagger) =====
// Pure, zero-dependency state machine per docs/PROGRESSION_AND_AI_SPEC.md §2.4.
// Crowbar is strictly a defensive interrupt/repel tool, never an arcade brawler weapon.

export const MELEE_CFG = {
  holdThreshold: 0.35,      // s holding Space before release promotes swing to Heavy Stagger
  rollBufferSec: 0.12,      // s input buffer so hit-stop never eats a defensive roll
  rollCost: 0.22,            // each evasive roll costs real effort
  rollDuration: 0.56,
  rollCooldown: 0.65,       // seconds after landing before rolling again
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

export function isOpenCityCombat({map,indoors=false,cityAllowed=false,pursuit=false}={}) {
  return map===2&&!indoors&&cityAllowed&&!pursuit;
}
export function canRollInScene({map,indoors=false,cityAllowed=false,pursuit=false,rope=false}={}) {
  return !indoors&&!rope&&((map>=3&&map<=6)||isOpenCityCombat({map,indoors,cityAllowed,pursuit}));
}
export function playerCombatPace(phase,cityCombat) {
  return cityCombat?({charge:.69,windup:.48,active:.32,recovery:.72}[phase]??1):1;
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
  if (m.phase !== 'idle' || m.stamina + 1e-6 < MELEE_CFG.quick.staminaCost) return false;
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
  // Every contact is fully paid for. Tired holds become a weaker quick
  // repel; an exhausted Drifter cannot gain an endless stun for free.
  if (m.stamina + 1e-6 < MELEE_CFG.quick.staminaCost) {
    m.phase='idle';m.phaseT=m.chargeT=0;m.hitSet.clear();return null;
  }
  const tier = (wantHeavy && m.stamina + 1e-6 >= MELEE_CFG.heavy.staminaCost) ? 'heavy' : 'quick';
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
  m.hitFired=false;
  m.hitSet.clear();
  return true;
}

// Roll input may buffer against a committed attack, but spends stamina only
// when the actual roll starts. The caller also owns travel/cooldown checks.
export function beginDefensiveRoll(m){
  if (m.stamina + 1e-6 < MELEE_CFG.rollCost) { m.rollBufferT=0; return false; }
  if (!cancelToRoll(m)) return false;
  m.stamina=Math.max(0,m.stamina-MELEE_CFG.rollCost);
  return true;
}

// Advance melee state machine by dt. Returns events: { released?, enterActive?, bufferedRoll? }
export function stepMelee(m, dt, { running = false, rolling = false, coldPenalty = 1.0 } = {}) {
  const ev = { released: null, enterActive: null, bufferedRoll: false };
  let left = Math.max(0, dt);
  const consume = (n) => {
    left = Math.max(0, left-n);
    m.rollBufferT = Math.max(0, m.rollBufferT-n);
  };

  // Carry overshoot through phase boundaries instead of making each state
  // an extra frame long. Only the first active entry can resolve a blow;
  // pause dt=0 advances neither the state nor the defensive input buffer.
  while(left > 1e-9) {
    if (m.phase === 'idle') {
      if (!rolling) {
        const rate = (running ? MELEE_CFG.staminaRegenRun : MELEE_CFG.staminaRegenIdle) * coldPenalty;
        m.stamina = Math.min(1, m.stamina + rate * left);
      }
      consume(left);
      break;
    }

    if (m.phase === 'charge') {
      const releaseAt = m.hasCrowbar ? MELEE_CFG.holdThreshold + 0.18 : 0;
      const until = Math.max(0, releaseAt-m.chargeT);
      const advance = Math.min(left, until);
      m.chargeT += advance;consume(advance);
      if (until > advance + 1e-9) break;
      ev.released = releaseCharge(m);
      continue;
    }

    const spec = MELEE_CFG[m.tier] || MELEE_CFG.quick;
    if (m.phase === 'recovery' && m.rollBufferT > 0) {
      const untilCancel = Math.max(0,spec.recovery*(1-spec.rollCancelFrac)-m.phaseT);
      // Evaluate the exact crossing, not the end of this frame; a valid
      // roll input must survive a longer frame or low frame rate.
      if (untilCancel <= left + 1e-9 && untilCancel < m.rollBufferT + 1e-9) {
        m.phaseT += untilCancel;consume(untilCancel);
        cancelToRoll(m);ev.bufferedRoll = true;return ev;
      }
    }
    const until = Math.max(0, spec[m.phase]-m.phaseT);
    const advance = Math.min(left, until);
    m.phaseT += advance;consume(advance);
    if (until > advance + 1e-9) break;
    m.phaseT = 0;
    if (m.phase === 'windup') {
      m.phase = 'active';m.hitFired = true;
      ev.enterActive = { tier: m.tier, spec, hasCrowbar: m.hasCrowbar, hitSet: m.hitSet };
    } else if (m.phase === 'active') {
      m.phase = 'recovery';
    } else if (m.phase === 'recovery') {
      m.phase = 'idle';m.hitSet.clear();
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
