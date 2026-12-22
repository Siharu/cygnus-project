// ===== CYGNUS — ENEMY ECOSYSTEM & INTER-SPECIES BEHAVIOUR =====
// Pure ES module (no Three.js / DOM) so every ecological rule is unit-testable in Node.
// Runs once per frame over the active map actors (<=12) and outputs lightweight per-actor
// steering & state directives without mutating Three.js objects directly.

// One-hop reactions to other creatures. Only direct perception can start
// a pursuit. Search waypoints are snapshots of the disturbance.
import { ENV } from '../env/env.js';
import { ENEMY_PROFILES } from './enemy_roster.js';
import { MAP_ENEMIES } from './enemy_spawns.js';
import { buildSearchArc, hearR, inSafeZones, inSightCone, readEnv, sightRange } from './enemy_senses.js';
import { clearContact } from './enemy_contact.js';

const listeners = new Set(['skoth','jawie','disabled_blind','disabled_deaf','disabled_crippled']);
export function createEcosystem() {
  const history = new WeakMap();
  let clock = 0;
  return function update(actors, map, dt, environment, directives, world) {
    if (!(dt > 0) || map !== 2) return;
    clock += dt;
    const zones = MAP_ENEMIES[map].safeZones;
    for (const a of actors) {
      const s = history.get(a);
      const q = s?.pending;
      if (!q || clock < q.at) continue;
      s.pending = null;
      // A delayed response is superseded by own evidence, injury, or a safe-zone crossing.
      if (a.mesh?.visible === false || a.mem?.alert !== 'idle' || a.stun || a.atkT || a.retreat ||
          a.mem.seenNow || a.mem.heardNow || inSafeZones(a.x,a.z,zones)) continue;
      const dir = directives?.get(a);
      if (dir) {
        dir[q.rally ? 'rallyTarget' : 'distractPos']={x:q.x,z:q.z};
        dir.ecoTag = q.rally ? 'pack_rally' : 'heard_commotion';
      }
      const sweeps = buildSearchArc(q.x,q.z,q.x-a.x,q.z-a.z,zones,a.trait);
      Object.assign(a.mem,{alert:'search',warned:false,hasLast:true,lastX:q.x,lastZ:q.z,
        searchT:q.impact ? 6 : 4,searchPhase:0,sweeps,sweepIdx:q.flank ? 1 : 0,lingerNoLosT:0});
    }
    let weather;
    for (const source of actors) {
      const profile = ENEMY_PROFILES[source.kind];
      if ((source.mapId ?? map) !== map || source.mesh?.visible === false || !profile || profile.presenceOnly ||
          profile.sightingOnly || source.kind === 'bloater') continue;
      const state = history.get(source) || { ready:0, respond:0 };
      history.set(source,state);
      const struck = source.stun > 0;
      const hunting = isHuntingState(source);
      const impact = struck && !state.struck;
      const signal = impact || (hunting && !state.hunting);
      state.struck = struck;
      state.hunting = hunting;
      if (!signal || clock < state.ready || inSafeZones(source.x,source.z,zones)) continue;
      state.ready = clock + 9;
      weather ??= readEnv({env:environment});
      if (weather.black > .3) continue;
      let best, nearest = Infinity;
      for (const other of actors) {
        if (other === source || (other.mapId ?? map) !== map || other.mesh?.visible === false ||
            !listeners.has(other.kind) || other.mem?.alert !== 'idle' ||
            other.stun || other.atkT || other.retreat || history.get(other)?.respond > clock) continue;
        const p = ENEMY_PROFILES[other.kind];
        const mates = source.kind==='jawie' && other.kind==='jawie';
        if (mates && source.pack !== other.pack) continue;
        const distance = Math.hypot(source.x-other.x,source.z-other.z);
        if (distance >= nearest || Math.hypot(source.x-(other.homeX??other.x),source.z-(other.homeZ??other.z)) > p.softLeash-5) continue;
        const range = mates ? ECO_CFG.jawieRallyRadius :
          other.kind==='disabled_blind' && isLoudCommotion(source) ? ECO_CFG.commotionRadius : Infinity;
        if (distance>range) continue;
        const clear = clearContact(other,source,world);
        const audible = hearR(p.hear,{moving:true,run:true,rain:weather.rain,
          wind:weather.windSpeed,thunder:weather.flash,muffled:!clear}) * (impact ? 1.65 : 1.25);
        const visible = sightRange(p.sight,weather,{nightVision:p.nightVision});
        if (distance > audible && !(clear && visible > 0 && inSightCone(other.x,other.z,other.hx,other.hz,
          source.x,source.z,visible,p.fovHalf).seen)) continue;
        best = other;
        nearest = distance;
      }
      if (!best) continue;
      const receiver = history.get(best) || {ready:0};
      receiver.respond = clock + 14;
      history.set(best,receiver);
      // One responder per disturbance. A wounded packmate draws a wider
      // sweep on the far side of the noise, away from the direct approach.
      const rally = !impact && source.kind==='jawie' && best.kind==='jawie';
      const {x,z} = source;  // It can notice its packmate, not inherit its senses.
      if (inSafeZones(x,z,zones)) continue;
      receiver.pending = {x,z,rally,impact,flank:impact && best.pack && source.pack === best.pack,
        at:clock+.3+(best.trait?.reaction ?? .3)};
    }
  };
}

const respond = createEcosystem();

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
  if (!(dt>0) || !actors || actors.length === 0) return out;

  const active = [];
  for (let i = 0; i < actors.length; i++) {
    const a = actors[i];
    if (!isActorActive(a) || ENEMY_PROFILES[a.kind]?.presenceOnly || ENEMY_PROFILES[a.kind]?.sightingOnly) continue;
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
    // Distance ranking changes each frame. Keep flank sides stable by actor ID.
    huntingJawies.sort((a,b)=>String(a.id).localeCompare(String(b.id)));
    for (let k = 0; k < huntingJawies.length; k++) {
      const dir = out.get(huntingJawies[k]);
      // Spread pack members symmetrically: -35deg, +35deg, 0deg...
      const slot = k % 3;
      dir.flankAngle = slot === 0 ? -ECO_CFG.jawieFlankRad : slot === 1 ? ECO_CFG.jawieFlankRad : 0;
      dir.ecoTag = 'pack_flank';
      const a = huntingJawies[k];
      if (a.mem?.hasLast && !playerInSafe) {
        const dx=a.mem.lastX-a.x, dz=a.mem.lastZ-a.z;
        const distance=Math.hypot(dx,dz);
        const side=Math.sin(dir.flankAngle)*Math.min(1,Math.max(0,(distance-3)/4));
        if (distance>3) {
          dir.pushX -= dz/distance*side*2;
          dir.pushZ += dx/distance*side*2;
        }
      }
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
    }

    // Standard actors already use the sensory ladder's confirmation timer.
    if (!ctx.scripted && P && !playerInSafe && isHuntingState(a) && a.mem?.seenNow != null && !(a._retreatCd>0)) {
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

  if (!ctx.scripted && !playerInSafe) respond(active,active[0]?.mapId ?? 2,dt,ctx.env ?? ENV,out,ctx.world);
  return out;
}
