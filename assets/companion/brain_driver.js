// ===== COMPANION BRAIN DRIVER — bridges brain.js + nav.js into companion.js and bimo.js behind ?brain.
import { nearbyCover } from '../../src/env/companion_site.js';
import { createBrain } from './brain.js';
import { findPath, lineClear, separate, isOffScreen, arrivalSpeed } from './nav.js';

export function createBrainDriver({ kind, radius, maxSpeed, rnd = Math.random }) {
  let simClock = 0;
  let brain = null;
  let path = null;
  let replanT = 0;
  let stuckT = 0;
  let lastZone = null;
  let lastSwing = false;
  let lastThunder = false;
  let lastIntent = null;

  function ensure(saved) {
    if (!brain) {
      brain = createBrain({ kind, rnd, clock: () => simClock, saved });
    }
    return brain;
  }

  function onPet(nowDelta = 0) {
    if (!brain) return;
    brain.hear({ kind: 'pet', dist: 1 }, simClock + nowDelta);
  }

  let cover=null, checkAt=0;
  function stepNav({ pos, heading, dt, ctx }) {
    simClock += dt;
    const b = ensure(ctx.savedBond);
    if (ctx.zone !== lastZone) {
      lastZone = ctx.zone; cover=null; checkAt=0;
      path = null;
      replanT = 0;
      stuckT = 0;
    }

    const events = [];
    if (ctx.swing && !lastSwing) events.push({ kind: 'swing', pos: { x: ctx.P.x, z: ctx.P.z } });
    lastSwing = !!ctx.swing;
    if (ctx.thunder && !lastThunder) events.push({ kind: 'thunder', pos: { x: pos.x, z: pos.z } });
    lastThunder = !!ctx.thunder;

    const alarm=ctx.habitat?.climate.alarm || 0;
    if(!ctx.habitat || ctx.indoors || ctx.mv>.45 || ctx.swing || ctx.resting || alarm<.4){
      cover=null; checkAt=0;
    }else if(simClock>=checkAt){
      cover=nearbyCover(ctx.habitat.profile,ctx.environment,ctx.P,ctx.col,ctx.clamp,radius);
      checkAt=simClock+2.5;
    }
    const intent = b.tick({
      cover, alarm,
      self: pos,
      heading,
      player: ctx.P,
      playerMoving: ctx.mv > 0.45,
      playerRunning: !!ctx.playerRun,
      playerResting: !!ctx.resting,
      playerSneaking: !!ctx.playerSneak,
      rain: ctx.rain || 0,
      night: ctx.night !== false,
      indoors: !!ctx.indoors,
      zone: ctx.zone,
      critters: ctx.critters,
      pois: ctx.pois,
      lamps: ctx.lamps,
      others: ctx.others,
      huskNear: ctx.huskNear,
      events,
    });
    lastIntent = intent;

    // Sync bond & needs back to story save object if provided
    if (ctx.savedBond) Object.assign(ctx.savedBond, b.state);

    // Steering & A* movement if intent wants to move
    let moveDir = null, wantSpeed = 0, teleport = false;
    // A sustained sprint can outrun both normal gaits. Regroup along a
    // navigable path to the player's feet, then resume individual behaviour.
    const gap = Math.hypot(ctx.P.x-pos.x, ctx.P.z-pos.z);
    const regroup = gap > 6 && !ctx.pinned && !ctx.huskNear;
    if (regroup || intent.moveTo) {
      const target = regroup ? ctx.P : intent.moveTo;
      const distToTarget = Math.hypot(target.x - pos.x, target.z - pos.z);
      const navOpts = { col: ctx.col, clamp: ctx.clamp, radius, cell: 0.5, range: 22, maxNodes: 2500, cache: ctx.navCache, zone: ctx.zone };

      replanT -= dt;
      const straight = lineClear(pos, target, navOpts);
      if (straight) {
        path = [{ x: target.x, z: target.z }];
      } else if (replanT <= 0 || !path || !path.length) {
        replanT = 0.4;
        path = findPath(pos, target, navOpts);
      }

      // Advance along path waypoints
      while (path && path.length > 1 && Math.hypot(path[0].x - pos.x, path[0].z - pos.z) < 0.55) {
        path.shift();
      }
      const wp = (path && path.length) ? path[0] : target;
      const dx = wp.x - pos.x, dz = wp.z - pos.z, wd = Math.hypot(dx, dz);
      if (wd > 0.08) {
        moveDir = { x: dx / wd, z: dz / wd };
        const pace = regroup ? Math.min(11.4, maxSpeed + (gap-6)*1.25 + (ctx.mv || 0)*.28)
          : Math.min(maxSpeed, intent.speed || maxSpeed);
        wantSpeed = arrivalSpeed(distToTarget, pace, 2.4, 0.25);
      }

      // Track stuck only for last-resort off-screen teleport
      if (distToTarget > 16 && isOffScreen(pos, ctx.viewRect)) {
        teleport = true;
      } else if (distToTarget > 6 && !path) {
        stuckT += dt;
        if (stuckT > 1.6 && isOffScreen(pos, ctx.viewRect)) { teleport = true; stuckT = 0; }
      } else {
        stuckT = Math.max(0, stuckT - dt);
      }
    } else {
      path = null;
      stuckT = Math.max(0, stuckT - dt);
    }

    // Separation nudge from other visible companions (and never overlapping player)
    const sep = separate(pos, ctx.others, 0.95, dt);

    return {
      intent,
      moveDir,
      wantSpeed,
      sep,
      teleport,
      path: path ? path.slice() : [],
    };
  }

  return {
    stepNav,
    onPet,
    get debug() {
      if (!lastIntent) return null;
      return {
        kind,
        action: lastIntent.action,
        tailMood: lastIntent.tailMood,
        bond: +lastIntent.bond.toFixed(2),
        tier: lastIntent.tier,
        needs: lastIntent.needs,
        scores: lastIntent.scores,
        memory: lastIntent.memory.map(m => m.key),
        path: path ? path.slice() : [],
        lookAt: lastIntent.lookAt,
      };
    },
  };
}
