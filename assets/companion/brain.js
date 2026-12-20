// ===== COMPANION BEHAVIOUR AI — one shared utility brain, two personalities (Shu & Bimo).
// Pure ES module: no DOM, no Three.js (runs deterministically under Node with injected rnd + clock).
// Outputs intents ({ action, moveTo, face, lookAt, speed, tailMood, scores, needs, memory }).

const clamp01 = v => Math.max(0, Math.min(1, v));
const dist2 = (a, b) => Math.hypot((a.x || 0) - (b.x || 0), (a.z || 0) - (b.z || 0));

export const PERSONALITIES = {
  shu: {
    sightRange: 13,
    sightHalfAngle: Math.PI * 0.62,
    hearRange: 14,
    baseFollowGap: 2.2,
    maxSpeed: 10.9,
    walkSpeed: 4.4,
    needsInit: { curiosity: 0.55, comfort: 0.72, wariness: 0.25, energy: 0.8, trust: 0.35 },
    // Per-second natural drift
    drift: { curiosity: 0.012, comfort: -0.004, wariness: -0.018, energy: -0.005, trust: 0 },
    rainComfortRate: -0.065,
    indoorsComfortRate: 0.04,
    startleSensitivity: 1.0,
    minCommit: { sit: 2.4, groom: 3.0, stretch: 1.8, look: 1.6, stalk_pounce: 2.2, shelter: 3.5, sleep: 5.0, startle: 1.2, approach_pet: 2.0, investigate: 2.5, follow: 0.8, wait: 1.5, avoid_bimo: 1.4, scent_husk: 2.4 },
    cooldowns: { groom: 7, stretch: 9, stalk_pounce: 12, look: 4, investigate: 8, approach_pet: 10 },
  },
  bimo: {
    sightRange: 16,
    sightHalfAngle: Math.PI * 0.68,
    hearRange: 18,
    baseFollowGap: 2.0,
    maxSpeed: 11.6,
    walkSpeed: 4.8,
    needsInit: { curiosity: 0.65, alertness: 0.45, energy: 0.85, trust: 0.5, playfulness: 0.5 },
    drift: { curiosity: 0.015, alertness: -0.012, energy: -0.004, trust: 0, playfulness: 0.008 },
    rainComfortRate: -0.015,
    indoorsComfortRate: 0.015,
    startleSensitivity: 0.45,
    minCommit: { look: 1.5, sniff_poi: 2.4, sit: 2.6, trot: 1.4, burst: 1.2, alert: 1.2, bark: 1.0, down: 4.0, guard: 2.5, check_back: 1.6, approach_pet: 2.0, scout_follow: 0.7 },
    cooldowns: { sniff_poi: 5, trot: 7, burst: 11, bark: 9, check_back: 8, approach_pet: 9 },
  },
};

export function defaultCompanionSave(kind) {
  const p = PERSONALITIES[kind] || PERSONALITIES.shu;
  return {
    bond: kind === 'bimo' ? 0.3 : 0.2,
    tier: 0,
    places: [],
    spots: [],
    events: [],
    needs: { ...p.needsInit },
  };
}

export function defaultCompanionsState() {
  return {
    shu: defaultCompanionSave('shu'),
    bimo: defaultCompanionSave('bimo'),
  };
}

export function mergeCompanionsState(raw) {
  const base = defaultCompanionsState();
  if (!raw || typeof raw !== 'object') return base;
  for (const k of ['shu', 'bimo']) {
    const s = raw[k];
    if (!s || typeof s !== 'object') continue;
    base[k].bond = Number.isFinite(s.bond) ? clamp01(s.bond) : base[k].bond;
    base[k].tier = bondTier(base[k].bond);
    base[k].places = Array.isArray(s.places) ? s.places.slice(-12) : [];
    base[k].spots = Array.isArray(s.spots) ? s.spots.slice(-8) : [];
    base[k].events = Array.isArray(s.events) ? s.events.slice(-16) : [];
    if (s.needs && typeof s.needs === 'object') {
      base[k].needs = { ...base[k].needs, ...s.needs };
    }
  }
  return base;
}

export function bondTier(bond) {
  if (bond >= 0.85) return 3;
  if (bond >= 0.6) return 2;
  if (bond >= 0.35) return 1;
  return 0;
}

export function adjustBond(rec, delta, eventLabel, now = 0) {
  // Bond never drops to hostile (floor 0.05)
  rec.bond = Math.max(0.05, Math.min(1, (rec.bond ?? 0.2) + delta));
  rec.tier = bondTier(rec.bond);
  if (eventLabel) {
    rec.events = rec.events || [];
    rec.events.push({ kind: eventLabel, at: Math.round(now) });
    if (rec.events.length > 16) rec.events.shift();
  }
  return rec;
}

// Cone + range sight test
export function canSee(selfPos, heading, targetPos, range, halfAngle) {
  const dx = targetPos.x - selfPos.x, dz = targetPos.z - selfPos.z;
  const d = Math.hypot(dx, dz);
  if (d > range) return false;
  if (d < 1.2) return true; // peripheral awareness right beside them
  const hl = Math.hypot(heading.x, heading.z) || 1;
  const dot = (dx / d) * (heading.x / hl) + (dz / d) * (heading.z / hl);
  return Math.acos(Math.max(-1, Math.min(1, dot))) <= halfAngle;
}

export function createBrain({ kind = 'shu', rnd = Math.random, clock = () => 0, saved = null } = {}) {
  const P = PERSONALITIES[kind] || PERSONALITIES.shu;
  const state = saved ? mergeCompanionsState({ [kind]: saved })[kind] : defaultCompanionSave(kind);
  const needs = { ...P.needsInit, ...(state.needs || {}) };

  // Blackboard: sensed items & heard events with TTL decay
  const memory = new Map();
  let lastSenseAt = -99;
  let lastTickAt = clock();
  let curAction = kind === 'shu' ? 'sit' : 'look';
  let curSince = clock();
  let prevAction = null;
  let pendingAction = null;
  let pendingAt = 0;
  let pendingTarget = null;
  const cooldownUntil = Object.create(null);
  let lastScores = {};
  let lastTarget = null;
  let lastLookAt = null;
  let togetherAccum = 0;

  function remember(key, data, ttl = 12, now = clock()) {
    memory.set(key, { key, ...data, at: now, expires: now + ttl });
  }
  function decayMemory(now) {
    for (const [k, v] of memory) if (v.expires <= now) memory.delete(k);
  }

  function hear(ev, now = clock()) {
    if (!ev || !ev.kind) return;
    const d = ev.pos && ev.self ? dist2(ev.pos, ev.self) : (ev.dist ?? 0);
    if (d > P.hearRange) return;
    remember('hear:' + ev.kind, { kind: 'sound', sound: ev.kind, pos: ev.pos, dist: d }, ev.ttl || 8, now);
    if (ev.kind === 'swing' && d < 5.0) {
      if (kind === 'shu') {
        needs.wariness = clamp01(needs.wariness + 0.55 * P.startleSensitivity);
        needs.comfort = clamp01(needs.comfort - 0.25);
        adjustBond(state, -0.02, 'startled', now);
      } else {
        needs.alertness = clamp01(needs.alertness + 0.45);
      }
    } else if (ev.kind === 'thunder') {
      if (kind === 'shu') { needs.wariness = clamp01(needs.wariness + 0.35); needs.comfort = clamp01(needs.comfort - 0.2); }
      else { needs.alertness = clamp01(needs.alertness + 0.35); }
    } else if (ev.kind === 'pet') {
      needs.trust = clamp01((needs.trust ?? 0.4) + 0.12);
      if (kind === 'shu') { needs.comfort = clamp01(needs.comfort + 0.2); needs.wariness = clamp01(needs.wariness - 0.3); }
      else { needs.playfulness = clamp01((needs.playfulness ?? 0.5) + 0.15); }
      adjustBond(state, 0.05, 'pet', now);
      remember('recent_pet', { kind: 'social' }, 25, now);
    } else if (ev.kind === 'feed') {
      needs.trust = clamp01((needs.trust ?? 0.4) + 0.15);
      needs.energy = clamp01(needs.energy + 0.25);
      adjustBond(state, 0.08, 'feed', now);
    }
  }

  function sense(ctx, now) {
    decayMemory(now);
    const self = ctx.self || { x: 0, z: 0 };
    const heading = ctx.heading || { x: 0, z: 1 };
    const player = ctx.player || { x: 0, z: 0 };
    const pDist = dist2(self, player);
    remember('player', { kind: 'player', pos: { x: player.x, z: player.z }, dist: pDist, moving: !!ctx.playerMoving, running: !!ctx.playerRunning, resting: !!ctx.playerResting, sneaking: !!ctx.playerSneaking }, 6, now);

    // Sight check for critters
    let bestCritter = null, bestCd = Infinity;
    for (const cr of ctx.critters || []) {
      if (!cr || cr.gone) continue;
      const d = dist2(self, cr);
      if (d < bestCd && canSee(self, heading, cr, P.sightRange, P.sightHalfAngle)) {
        bestCd = d; bestCritter = { x: cr.x, z: cr.z, kind: cr.kind, dist: d };
      }
    }
    if (bestCritter) remember('critter', bestCritter, 6, now);

    // Sight check for authored POIs (buildings/examine points/notes)
    let bestPoi = null, bestPd = Infinity;
    for (const poi of ctx.pois || []) {
      if (!poi) continue;
      const d = dist2(self, poi);
      if (d < bestPd && d > 0.6 && canSee(self, heading, poi, P.sightRange, P.sightHalfAngle)) {
        bestPd = d; bestPoi = { x: poi.x, z: poi.z, name: poi.n || poi.name || 'spot', dist: d };
      }
    }
    if (bestPoi) remember('poi', bestPoi, 16, now);

    // Sight check for warm lamps / shelter spots
    let bestLamp = null, bestLd = Infinity;
    for (const l of ctx.lamps || []) {
      if (!l) continue;
      const d = dist2(self, l);
      if (d < bestLd && d < P.sightRange) { bestLd = d; bestLamp = { x: l.x, z: l.z, dist: d }; }
    }
    if (bestLamp) remember('lamp', bestLamp, 20, now);

    // Shu dislikes being near Bimo (she keeps her distance at base) and picks up Husk scent early
    if (kind === 'shu') {
      let nearBimo = null, bestBd = Infinity;
      for (const o of ctx.others || []) {
        if (!o || o.kind !== 'bimo') continue;
        const d = dist2(self, o);
        if (d < 4.6 && d < bestBd) { bestBd = d; nearBimo = { x: o.x, z: o.z, dist: d }; }
      }
      if (nearBimo) remember('bimo_near', nearBimo, 3.5, now);
      if (ctx.huskNear) {
        const hd = typeof ctx.huskNear === 'object' ? (ctx.huskNear.dist ?? 30) : 30;
        remember('husk_scent', { dist: hd }, 6, now);
      }
    }

    // Remember visited place
    if (ctx.zone && !state.places.includes(ctx.zone)) {
      state.places.push(ctx.zone);
      if (state.places.length > 12) state.places.shift();
    }

    // Events emitted this frame
    for (const ev of ctx.events || []) hear({ ...ev, self }, now);
  }

  function updateNeeds(ctx, dt, now) {
    for (const k in P.drift) {
      needs[k] = clamp01((needs[k] ?? 0.5) + P.drift[k] * dt);
    }
    const rain = ctx.rain || 0;
    if (kind === 'shu') {
      if (rain > 0.2 && !ctx.indoors) needs.comfort = clamp01(needs.comfort + P.rainComfortRate * rain * dt);
      else if (ctx.indoors) needs.comfort = clamp01(needs.comfort + P.indoorsComfortRate * dt);
      if (ctx.night && !ctx.indoors && !memory.has('lamp')) needs.wariness = clamp01(needs.wariness + 0.008 * dt);
      if (memory.has('bimo_near')) { needs.wariness = clamp01(needs.wariness + 0.08 * dt); needs.comfort = clamp01(needs.comfort - 0.04 * dt); }
      if (memory.has('husk_scent')) needs.wariness = clamp01(needs.wariness + 0.14 * dt);
    } else {
      if (rain > 0.4 && !ctx.indoors) needs.alertness = clamp01(needs.alertness + 0.015 * dt);
      if (ctx.playerRunning) needs.playfulness = clamp01(needs.playfulness + 0.025 * dt);
    }
    if (ctx.playerResting || curAction === 'sleep' || curAction === 'down') {
      needs.energy = clamp01(needs.energy + 0.045 * dt);
    }
    if (ctx.playerMoving) needs.energy = clamp01(needs.energy - 0.006 * dt);

    // Slow bond growth from spending calm time together
    const pDist = dist2(ctx.self || { x: 0, z: 0 }, ctx.player || { x: 0, z: 0 });
    if (pDist < 7 && curAction !== 'startle') {
      togetherAccum += dt * (ctx.playerResting ? 2.2 : 1);
      if (togetherAccum >= 30) {
        togetherAccum -= 30;
        adjustBond(state, 0.015, null, now);
      }
    }
    state.needs = { ...needs };
  }

  function scoreActions(ctx, now) {
    const self = ctx.self || { x: 0, z: 0 };
    const player = ctx.player || { x: 0, z: 0 };
    const pDist = dist2(self, player);
    const rain = ctx.rain || 0;
    const bond = state.bond;
    const critter = memory.get('critter');
    const poi = memory.get('poi');
    const lamp = memory.get('lamp');
    const swingSound = memory.get('hear:swing');
    const thunder = memory.get('hear:thunder');

    const scores = {};
    const targets = {};
    const add = (name, val, target = null) => {
      let s = Math.max(0, val);
      // Cooldown suppression
      if ((cooldownUntil[name] || 0) > now && name !== curAction) s *= 0.15;
      // Avoid immediate repeats (except core idle/follow)
      if (name === prevAction && !['sit', 'look', 'follow', 'scout_follow'].includes(name)) s *= 0.45;
      // Hysteresis bonus for current committed action
      if (name === curAction) {
        const minC = P.minCommit[name] || 1.2;
        s += (now - curSince) < minC ? 0.35 : 0.14;
      }
      // Small seeded noise so identical setups feel organic
      s += (rnd() - 0.5) * 0.06;
      scores[name] = +Math.max(0, s).toFixed(4);
      if (target) targets[name] = target;
    };

    if (kind === 'shu') {
      const bimoNear = memory.get('bimo_near');
      const huskScent = memory.get('husk_scent');
      let awayBimo = null;
      if (bimoNear && bimoNear.dist < 4.2) {
        const dx = self.x - bimoNear.x, dz = self.z - bimoNear.z;
        const d = Math.hypot(dx, dz) || 1;
        awayBimo = { x: self.x + (dx / d) * 3.2, z: self.z + (dz / d) * 3.2 };
      }
      const followGap = P.baseFollowGap - bond * 0.65;
      const farScore = pDist > followGap + 0.8 ? Math.min(1.15, 0.45 + (pDist - followGap) * 0.14 + (ctx.playerMoving ? 0.25 : 0)) : 0.05;
      add('follow', farScore, { x: player.x, z: player.z });
      add('avoid_bimo', awayBimo ? 1.35 : 0, awayBimo);
      add('scent_husk', huskScent ? 1.38 : 0);
      add('startle', swingSound && swingSound.dist < 4.6 && (now - swingSound.at) < 1.2 ? 1.45 - bond * 0.25 : 0);
      add('shelter', ctx.cover ? .94 : !ctx.indoors && rain > 0.35 ? 0.55 + (1 - needs.comfort) * 0.45 : 0, ctx.cover || (lamp ? { x: lamp.x, z: lamp.z } : { x: player.x, z: player.z }));
      add('sleep', (ctx.playerResting ? 0.55 : 0) + (1 - needs.energy) * 0.72 + (ctx.indoors ? 0.12 : 0) - (ctx.playerMoving ? 0.8 : 0));
      add('stalk_pounce', critter && critter.dist < 8 && !ctx.playerMoving ? 0.45 + needs.curiosity * 0.45 - needs.wariness * 0.3 : 0, critter ? { x: critter.x, z: critter.z } : null);
      add('investigate', poi && poi.dist < 8 && !ctx.playerMoving ? 0.32 + needs.curiosity * 0.38 : 0, poi ? { x: poi.x, z: poi.z } : null);
      add('groom', !ctx.playerMoving ? 0.26 + needs.comfort * 0.25 + (rain > 0.2 && ctx.indoors ? 0.15 : 0) : 0);
      add('stretch', !ctx.playerMoving ? 0.22 + needs.energy * 0.18 : 0);
      add('look', !ctx.playerMoving ? 0.28 + needs.wariness * 0.3 + (thunder ? 0.25 : .38*(ctx.alarm||0)) : 0, critter || poi || player);
      add('approach_pet', !ctx.playerMoving && pDist > 1.2 && pDist < 5.5 && bond > 0.35 && !memory.has('recent_pet') ? 0.3 + bond * 0.35 - needs.wariness * 0.3 : 0, { x: player.x, z: player.z });
      add('sit', !ctx.playerMoving ? 0.36 + (1 - needs.curiosity) * 0.15 : 0.08);
    } else {
      // Bimo: loyal, forward-scouting, ground-sniffing, protective
      const scoutGap = P.baseFollowGap + bond * 0.8;
      const moveScore = ctx.playerMoving || pDist > scoutGap + 1.0 ? Math.min(1.15, 0.5 + (pDist - 1.2) * 0.12 + (ctx.playerMoving ? 0.3 : 0)) : 0.05;
      if(ctx.cover) add('shelter',.91,ctx.cover);
      add('scout_follow', moveScore, { x: player.x, z: player.z });
      add('alert', (swingSound && swingSound.dist < 5.2 && (now - swingSound.at) < 1.2) || (thunder && (now - thunder.at) < 1.8) ? 1.25 : needs.alertness > 0.8 ? 0.65 : 0);
      add('bark', (critter && critter.dist < 6 && needs.alertness > 0.6) ? 0.55 + needs.alertness * 0.25 : 0, critter);
      add('down', (ctx.playerResting ? 0.85 : 0) + (1 - needs.energy) * 0.65 - (ctx.playerMoving ? 0.9 : 0));
      add('sniff_poi', poi && poi.dist < 9 && !ctx.playerMoving ? 0.42 + needs.curiosity * 0.45 : (!ctx.playerMoving ? 0.3 + needs.curiosity * 0.25 : 0), poi ? { x: poi.x, z: poi.z } : null);
      add('check_back', !ctx.playerMoving && pDist > 3.2 && pDist < 10 ? 0.35 + bond * 0.35 : 0, { x: player.x, z: player.z });
      add('trot', !ctx.playerMoving && !ctx.indoors ? 0.22 + needs.playfulness * 0.28 : 0);
      add('burst', !ctx.playerMoving && !ctx.indoors && needs.energy > 0.5 ? 0.16 + needs.playfulness * 0.32 : 0);
      add('guard', !ctx.playerMoving && (ctx.night || rain > 0.5) ? 0.34 + needs.alertness * 0.28 : 0);
      add('sit', !ctx.playerMoving ? 0.32 + bond * 0.12 : 0.06);
      add('look', !ctx.playerMoving ? 0.3 + needs.alertness * 0.2 : 0.05, poi || critter || player);
      add('approach_pet', !ctx.playerMoving && pDist > 1.5 && pDist < 6 && bond > 0.3 && !memory.has('recent_pet') ? 0.28 + bond * 0.35 : 0, { x: player.x, z: player.z });
    }
    return { scores, targets };
  }

  function isInterrupt(next, pDist) {
    if (next === 'startle' || next === 'alert' || next === 'scent_husk' || next === 'avoid_bimo') return true;
    if ((next === 'follow' || next === 'scout_follow') && pDist > 6.5) return true;
    return false;
  }

  function tailMood() {
    if (curAction === 'startle' || curAction === 'avoid_bimo') return 'tucked';
    if (curAction === 'scent_husk') return 'raised';
    if (kind === 'shu') {
      if (needs.wariness > 0.6) return 'low';
      if (needs.comfort > 0.65 && state.bond > 0.45) return 'raised';
      return 'neutral';
    }
    if (needs.alertness > 0.65 || curAction === 'alert' || curAction === 'guard') return 'raised';
    if (needs.energy < 0.3) return 'low';
    return 'neutral';
  }

  function tick(ctx = {}) {
    const now = clock();
    const dt = Math.max(0, Math.min(0.25, now - lastTickAt));
    lastTickAt = now;

    // 1. Perception at ~8 Hz (every 0.125 s), or immediately if an event fired
    const hasEv = ctx.events && ctx.events.length > 0;
    if (hasEv || now - lastSenseAt >= 0.125) {
      lastSenseAt = now;
      sense(ctx, now);
    }

    // 2. Slow needs drift
    if (dt > 0) updateNeeds(ctx, dt, now);

    // 3. Utility scoring
    const { scores, targets } = scoreActions(ctx, now);
    lastScores = scores;

    let best = curAction, bestScore = -1;
    for (const k in scores) {
      if (scores[k] > bestScore) { bestScore = scores[k]; best = k; }
    }

    const pDist = dist2(ctx.self || { x: 0, z: 0 }, ctx.player || { x: 0, z: 0 });
    const minC = P.minCommit[curAction] || 1.2;
    const committed = (now - curSince) < minC;

    // 4. Reaction latency (120..360 ms) + interrupt check
    if (best !== curAction) {
      const canCut = !committed || isInterrupt(best, pDist) || (bestScore > (scores[curAction] || 0) + 0.45);
      if (canCut) {
        if (pendingAction !== best) {
          pendingAction = best;
          pendingTarget = targets[best] || null;
          // Shorter latency for startle/alert, organic 150-350 ms head-turn delay otherwise
          const delay = (best === 'startle' || best === 'alert') ? 0.12 : (0.16 + rnd() * 0.18);
          pendingAt = now + delay;
          lastLookAt = pendingTarget || ctx.player || null;
        }
        if (now >= pendingAt) {
          if (P.cooldowns[curAction]) cooldownUntil[curAction] = now + P.cooldowns[curAction];
          prevAction = curAction;
          curAction = pendingAction;
          curSince = now;
          lastTarget = pendingTarget;
          pendingAction = null;
        }
      }
    } else {
      pendingAction = null;
      if (targets[curAction]) lastTarget = targets[curAction];
    }

    // 5. Build intent output for actor/steering
    const movingActs = ['follow', 'scout_follow', 'investigate', 'stalk_pounce', 'shelter', 'approach_pet', 'check_back', 'sniff_poi', 'avoid_bimo'];
    const wantsMove = movingActs.includes(curAction) && lastTarget && dist2(ctx.self || { x: 0, z: 0 }, lastTarget) > (curAction === 'follow' || curAction === 'scout_follow' ? 1.4 : 0.85);
    let wantSpeed = 0;
    if (wantsMove) {
      const d = dist2(ctx.self || { x: 0, z: 0 }, lastTarget);
      const urgent = curAction === 'follow' || curAction === 'scout_follow' || curAction === 'shelter' || curAction === 'avoid_bimo';
      wantSpeed = urgent && (ctx.playerRunning || d > 4.5) ? P.maxSpeed : P.walkSpeed;
      if (ctx.playerSneaking && (curAction === 'follow' || curAction === 'scout_follow')) wantSpeed = Math.min(wantSpeed, 2.5);
    }

    const lookAt = lastLookAt || lastTarget || ctx.player || null;
    return {
      action: curAction,
      moveTo: wantsMove ? lastTarget : null,
      face: lookAt,
      lookAt,
      speed: wantSpeed,
      tailMood: tailMood(),
      scores: lastScores,
      needs: { ...needs },
      bond: state.bond,
      tier: state.tier,
      memory: [...memory.values()],
    };
  }

  return {
    tick,
    hear,
    get state() { return state; },
    get needs() { return { ...needs }; },
    get action() { return curAction; },
    get memory() { return [...memory.values()]; },
  };
}
