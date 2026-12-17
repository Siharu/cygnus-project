// ===== CYGNUS — ENEMY ECOSYSTEM & INTER-SPECIES BEHAVIOUR =====
// Pure ES module (no Three.js / DOM) so every ecological rule is unit-testable in Node.
// Runs once per frame over the active map actors (<=12) and outputs lightweight per-actor
// steering & state directives without mutating Three.js objects directly.

export const ECO_CFG = {
  // Pairwise soft separation so active creatures never stack into one unreadable sprite
  sepRadius: 1.85,
  sepStrength: 2.2,

  // Apex territorial aura: Oldbones pushes smaller roaming creatures out of its path
  oldbonesRadius: 9.5,
  oldbonesPush: 2.8,

  // Jawie pack coordination: howl rally radius + angular flank spread during chase
  jawieRallyRadius: 18.0,
  jawieFlankRad: 0.61, // ~35 deg left/right pincer

  // Glowbub bioluminescent repulsion against shadow-dwellers (Noire / White)
  glowbubRepelNoire: 5.5,
  glowbubRepelWhite: 6.0,

  // Blind Disabled reacts to loud commotion from nearby charging/hunting creatures
  commotionRadius: 10.5,

  // Menace Pacing Valve (anti-camping): hunter lingering <12m without LOS retreats after 10s
  lingerDist: 12.0,
  lingerRetreatSec: 10.0,
  retreatCooldownSec: 8.0,
};

export function familyOf(kind) {
  if (!kind) return 'unknown';
  if (kind === 'oldbones') return 'oldbones';
  if (kind === 'jawie') return 'jawie';
  if (kind === 'glowbub') return 'glowbub';
  if (kind === 'noire') return 'noire';
  if (kind === 'white') return 'white';
  if (kind === 'bloater') return 'bloater';
  if (kind === 'skoth') return 'skoth';
  if (kind.startsWith('disabled')) return 'disabled';
  if (kind.startsWith('infected')) return 'infected';
  return kind;
}

export function isActorActive(a) {
  return !!(a && a.active !== false && !a.presenceOnly && !a.sightingOnly && !a.seaViewOnly);
}

function isHuntingState(a) {
  const st = a.state;
  const al = a.mem?.alert;
  return st === 'chase' || st === 'hunt' || st === 'lunge' || st === 'attack' || al === 'chase';
}

function isLoudCommotion(a) {
  const fam = familyOf(a.kind);
  if (!isHuntingState(a)) return false;
  return fam === 'jawie' || a.kind === 'disabled_deaf' || fam === 'bloater' || fam === 'oldbones';
}

/**
 * Evaluate one tick of the enemy ecosystem across all active actors on the current map.
 * @param {Array<object>} actors - Active enemy actors on the current map (<=12).
 * @param {number} dt - Delta time in seconds.
 * @param {object} [ctx] - Optional context: { player: { x, z }, playerInSafe: boolean }.
 * @returns {Map<object, object>} Directives keyed by actor:
 *   { pushX, pushZ, flankAngle, rallyTarget, distractPos, recoilFromLight, retreatPatrol, ecoTag }
 */
export function stepEcosystem(actors, dt = 0.016, ctx = {}) {
  const out = new Map();
  if (!actors || actors.length === 0) return out;

  const active = [];
  for (let i = 0; i < actors.length; i++) {
    const a = actors[i];
    if (!isActorActive(a)) continue;
    active.push(a);
    out.set(a, {
      pushX: 0,
      pushZ: 0,
      flankAngle: 0,
      rallyTarget: null,
      distractPos: null,
      recoilFromLight: false,
      retreatPatrol: false,
      ecoTag: null,
    });
  }

  const n = active.length;
  const P = ctx.player || null;
  const playerInSafe = !!ctx.playerInSafe;

  // Collect hunting Jawies for pack flank indexing
  const huntingJawies = [];
  for (let i = 0; i < n; i++) {
    const a = active[i];
    if (familyOf(a.kind) === 'jawie' && isHuntingState(a)) huntingJawies.push(a);
  }
  if (huntingJawies.length >= 2) {
    for (let k = 0; k < huntingJawies.length; k++) {
      const dir = out.get(huntingJawies[k]);
      // Spread pack members symmetrically: -35deg, +35deg, 0deg...
      const slot = k % 3;
      dir.flankAngle = slot === 0 ? -ECO_CFG.jawieFlankRad : slot === 1 ? ECO_CFG.jawieFlankRad : 0;
      dir.ecoTag = 'pack_flank';
    }
  }

  // Pairwise inter-species interactions (O(n^2) with n <= 12 -> <= 66 pairs)
  for (let i = 0; i < n; i++) {
    const a = active[i];
    const famA = familyOf(a.kind);
    const dirA = out.get(a);

    for (let j = i + 1; j < n; j++) {
      const b = active[j];
      const famB = familyOf(b.kind);
      const dirB = out.get(b);

      const dx = a.x - b.x;
      const dz = a.z - b.z;
      const d2 = dx * dx + dz * dz;
      const d = Math.sqrt(d2) || 0.001;
      const nx = dx / d;
      const nz = dz / d;

      // 1. Soft anti-stacking separation between all active creatures
      if (d < ECO_CFG.sepRadius) {
        const w = (1 - d / ECO_CFG.sepRadius) * ECO_CFG.sepStrength;
        dirA.pushX += nx * w;
        dirA.pushZ += nz * w;
        dirB.pushX -= nx * w;
        dirB.pushZ -= nz * w;
      }

      // 2. Apex territorial aura: Oldbones pushes smaller roaming creatures away
      if (famA === 'oldbones' && famB !== 'oldbones' && famB !== 'bloater' && famB !== 'skoth' && d < ECO_CFG.oldbonesRadius) {
        const w = (1 - d / ECO_CFG.oldbonesRadius) * ECO_CFG.oldbonesPush;
        dirB.pushX -= nx * w;
        dirB.pushZ -= nz * w;
        if (!dirB.ecoTag) dirB.ecoTag = 'yield_oldbones';
      } else if (famB === 'oldbones' && famA !== 'oldbones' && famA !== 'bloater' && famA !== 'skoth' && d < ECO_CFG.oldbonesRadius) {
        const w = (1 - d / ECO_CFG.oldbonesRadius) * ECO_CFG.oldbonesPush;
        dirA.pushX += nx * w;
        dirA.pushZ += nz * w;
        if (!dirA.ecoTag) dirA.ecoTag = 'yield_oldbones';
      }

      // 3. Glowbub bioluminescence repels shadow-dwellers (Noire & White)
      if (famA === 'glowbub' && famB === 'noire' && d < ECO_CFG.glowbubRepelNoire) {
        const w = (1 - d / ECO_CFG.glowbubRepelNoire) * 3.0;
        dirB.pushX -= nx * w;
        dirB.pushZ -= nz * w;
        dirB.recoilFromLight = true;
        dirB.ecoTag = 'repelled_glowbub';
      } else if (famB === 'glowbub' && famA === 'noire' && d < ECO_CFG.glowbubRepelNoire) {
        const w = (1 - d / ECO_CFG.glowbubRepelNoire) * 3.0;
        dirA.pushX += nx * w;
        dirA.pushZ += nz * w;
        dirA.recoilFromLight = true;
        dirA.ecoTag = 'repelled_glowbub';
      }

      if (famA === 'glowbub' && famB === 'white' && d < ECO_CFG.glowbubRepelWhite) {
        const w = (1 - d / ECO_CFG.glowbubRepelWhite) * 2.2;
        dirB.pushX -= nx * w;
        dirB.pushZ -= nz * w;
        if (!dirB.ecoTag) dirB.ecoTag = 'avoid_glowbub';
      } else if (famB === 'glowbub' && famA === 'white' && d < ECO_CFG.glowbubRepelWhite) {
        const w = (1 - d / ECO_CFG.glowbubRepelWhite) * 2.2;
        dirA.pushX += nx * w;
        dirA.pushZ += nz * w;
        if (!dirA.ecoTag) dirA.ecoTag = 'avoid_glowbub';
      }

      // 4. Jawie pack rally: a hunting Jawie calls nearby idle/searching packmates
      if (famA === 'jawie' && famB === 'jawie' && d < ECO_CFG.jawieRallyRadius) {
        const huntA = isHuntingState(a);
        const huntB = isHuntingState(b);
        if (huntA && !huntB && (a.mem?.lastX != null || P)) {
          dirB.rallyTarget = { x: a.mem?.lastX ?? P.x, z: a.mem?.lastZ ?? P.z };
          dirB.ecoTag = 'pack_rally';
        } else if (huntB && !huntA && (b.mem?.lastX != null || P)) {
          dirA.rallyTarget = { x: b.mem?.lastX ?? P.x, z: b.mem?.lastZ ?? P.z };
          dirA.ecoTag = 'pack_rally';
        }
      }

      // 5. Sensory asymmetry: Blind Disabled is distracted by loud commotion from nearby hunters
      if (a.kind === 'disabled_blind' && isLoudCommotion(b) && d < ECO_CFG.commotionRadius && !isHuntingState(a)) {
        dirA.distractPos = { x: b.x, z: b.z };
        dirA.ecoTag = 'heard_commotion';
      } else if (b.kind === 'disabled_blind' && isLoudCommotion(a) && d < ECO_CFG.commotionRadius && !isHuntingState(b)) {
        dirB.distractPos = { x: a.x, z: a.z };
        dirB.ecoTag = 'heard_commotion';
      }
    }

    // 6. Menace Pacing Valve (anti-camping): if a hunter lingers within 12m of an unseen player for >=10s,
    // force a temporary retreat patrol so tight alleys and doorways never soft-lock.
    if (P && !playerInSafe && isHuntingState(a)) {
      const pd = Math.hypot(P.x - a.x, P.z - a.z);
      const hasLos = !!(a.mem?.seenNow || a.mem?.heardNow);
      if (pd <= ECO_CFG.lingerDist && !hasLos) {
        a._lingerNoLos = (a._lingerNoLos || 0) + dt;
        if (a._lingerNoLos >= ECO_CFG.lingerRetreatSec) {
          dirA.retreatPatrol = true;
          dirA.ecoTag = 'menace_retreat';
          a._lingerNoLos = 0;
          a._retreatCd = ECO_CFG.retreatCooldownSec;
        }
      } else if (hasLos || pd > ECO_CFG.lingerDist + 2) {
        a._lingerNoLos = Math.max(0, (a._lingerNoLos || 0) - dt * 2);
      }
    } else if (a._lingerNoLos) {
      a._lingerNoLos = Math.max(0, a._lingerNoLos - dt * 2);
    }

    if (a._retreatCd > 0) {
      a._retreatCd = Math.max(0, a._retreatCd - dt);
    }
  }

  return out;
}
