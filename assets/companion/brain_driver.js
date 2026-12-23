// Shared steering for Shu and Bimo, including their first meeting at the station.
import { nearbyCover } from '../../src/env/companion_site.js';
import { createBrain } from './brain.js';
import { findPath, lineClear, separate, isOffScreen, arrivalSpeed } from './nav.js';

// Scene directions only change intent. The same pathfinding and collision
// rules apply to a scripted approach as to following the Drifter in the field.
function meeting(ctx, pos, elapsed) {
  const player = ctx.drifter;
  const proximity = Math.hypot(player.x - pos.x, player.z - pos.z);
  const watch = (action, lookAt = player, moveTo = null, speed = 0) =>
    ({ action, lookAt, face: lookAt, moveTo, speed });
  switch (ctx.scene) {
    case 'fieldWatch': return watch(ctx.warning,ctx.target);
    case 'searchGround': return ctx.sniff ? watch('sniff_poi',ctx.destination) :
      watch('scout_follow',ctx.destination,ctx.destination,8);
    case 'waitForPet': return watch('sit');
    case 'pet': return watch('pet');
    case 'greet':
      if (elapsed < .7) return watch('alert');
      return proximity > 1.55 ? watch('approach_pet', player, player, 3.5) : watch('sit');
    case 'trail':
      if (ctx.waiting) return watch(elapsed < 1 ? 'alert' : 'check_back');
      if (ctx.sniff) return watch('sniff_poi', ctx.destination);
      return watch('scout_follow', ctx.destination, ctx.destination, 7.8);
    case 'watch':
      return watch('sit', ctx.others[0] || player);
    case 'coax':
      if (elapsed < 1) return watch('look');
      return proximity > 1.65 ? watch('approach_pet', player, player, 2.2) : watch('sit');
    case 'nap':
      return watch('sleep', player, ctx.P, 2.2);
  }
}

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
  let scene = null, sceneT = 0;
  let feedingT=0,feedPending=false;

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
    if(feedPending){b.hear({kind:'feed'},simClock);feedPending=false;}
    const nextScene = ctx.waiting ? 'waiting' : ctx.scene;
    if (ctx.zone !== lastZone || scene !== nextScene) {
      scene = nextScene;
      sceneT = 0;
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
      player: ctx.scene ? ctx.drifter : ctx.P,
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
    if (ctx.scene) {
      sceneT += dt;
      Object.assign(intent, meeting(ctx, pos, sceneT));
    }
    // The existing painted sniff and head-lower poses suggest accepting a
    // ration. Keep the pause local and optional; threats or travel cancel it.
    const person=ctx.drifter||ctx.P;
    if(feedingT>0){
      if(ctx.huskNear||ctx.swing||ctx.playerRun||Math.hypot(pos.x-person.x,pos.z-person.z)>3.5||
          (ctx.scene&&!['pet','waitForPet'].includes(ctx.scene)))feedingT=0;
      else{
        feedingT=Math.max(0,feedingT-dt);
        Object.assign(intent,{action:'feed',lookAt:person,face:person,moveTo:null,speed:0});
      }
    }
    lastIntent = intent;

    // Sync bond & needs back to story save object if provided
    if (ctx.savedBond) Object.assign(ctx.savedBond, b.state);

    // Steering & A* movement if intent wants to move
    let moveDir = null, wantSpeed = 0, teleport = false;
    // A sustained sprint can outrun both normal gaits. Regroup along a
    // navigable path to the player's feet, then resume individual behaviour.
    const gap = Math.hypot(ctx.P.x-pos.x, ctx.P.z-pos.z);
    // A nearby Husk can make Shu freeze and sniff, but the player running
    // out of reach must override that reaction even in a sustained chase.
    const regroup = !ctx.holdWatch && ctx.scene !== "searchGround" && gap > (ctx.playerRun ? 3.8 : 6) && !ctx.pinned;
    if (regroup || intent.moveTo) {
      // Move blocked targets (notably furniture anchors) to the near surface.
      const goal = regroup ? ctx.P : intent.moveTo;
      const target = {x:goal.x, z:goal.z};
      ctx.col?.(target, radius);
      ctx.clamp?.(target);
      const distToTarget = Math.hypot(target.x - pos.x, target.z - pos.z);
      const navOpts = { col: ctx.col, clamp: ctx.clamp, radius, cell: 0.5, range: ['trail','searchGround'].includes(ctx.scene) ? 40 : 22, maxNodes: 2500, cache: ctx.navCache, zone: ctx.zone };

      replanT -= dt;
      const straight = lineClear(pos, target, navOpts);
      if (straight) {
        path = [{ x: target.x, z: target.z }];
        replanT = 0;
      } else if (replanT <= 0) {
        replanT = 0.4;
        path = findPath(pos, target, navOpts);
      }

      // Advance along path waypoints
      while (path && path.length > 1 && Math.hypot(path[0].x - pos.x, path[0].z - pos.z) < 0.55 &&
        lineClear(pos, path[1], navOpts)) {
        path.shift();
      }
      const wp = (path && path.length) ? path[0] : target;
      const dx = wp.x - pos.x, dz = wp.z - pos.z, wd = Math.hypot(dx, dz);
      if (wd > 0.08 && path) {
        moveDir = { x: dx / wd, z: dz / wd };
        const pace = regroup ? Math.max(maxSpeed, ctx.playerRun ? (ctx.mv || 0) + 1.5 : 0) + Math.min(1.2, Math.max(0, gap - 5) * .45)
          : Math.min(maxSpeed, intent.speed || maxSpeed);
        // Never overshoot a corner at low frame rates, or slow to a stop
        // inches from a target on the other side of a wall.
        wantSpeed = path.length > 1 ? Math.min(pace, wd / dt)
          : arrivalSpeed(distToTarget, pace, 2.4, 0.25);
      }

      // Track stuck only for last-resort off-screen teleport
      if (ctx.scene) {
        stuckT = 0;
      } else if (distToTarget > 16 && isOffScreen(pos, ctx.viewRect)) {
        teleport = true;
      } else if (distToTarget > 6 && !path) {
        stuckT += dt;
        if (stuckT > 1.6 && isOffScreen(pos, ctx.viewRect)) { teleport = true; stuckT = 0; }
      } else {
        stuckT = Math.max(0, stuckT - dt);
      }
    } else {
      path = null;
      replanT = 0;
      stuckT = Math.max(0, stuckT - dt);
    }

    // Separation nudge from other visible companions (and never overlapping player)
    const sep = separate(pos, ctx.others, 0.95, dt);
    if (ctx.drifter) {
      const away = separate(pos, [ctx.drifter], radius + .55, dt);
      sep.x += away.x;
      sep.z += away.z;
    }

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
    onFeed(){ feedPending=true;feedingT=2.5; },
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
