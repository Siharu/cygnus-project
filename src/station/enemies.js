import {pursuitLane,trackHeading,checkPerimeter} from './field_response.js';
import {spriteLight} from './enemy_light.js';
import { hostileWindupCue } from './sfx.js';
import {DEVELOPER_ENEMY_KINDS,DEVELOPER_ENEMY_LIMIT,developerEnemyScene,developerEnemyRequest,developerEnemyPositions} from './developer_enemy_spawn.js';
import {intercept} from './companion_field.js';
import { crossJunction, phaseMaterial } from './ghuul.js';
import { huskBlood } from './husk_blood.js';
import { CITY_SEA_Y, stepAquatic, advanceAquaticOffscreen, aquaticMaterial } from './aquatic_motion.js';
import { combatFX } from './combat_fx.js';
import { burst, advanceBurst } from './bone_burst.js';
import { bakeCell } from './player_sprites.js';
import { huskDetails, raggedCoat, gradeHusk } from './husk_details.js';
import { huskMotion, pausePatrol, gaitFrame, walkDirection } from './husk_motion.js';
import { advanceSwing, clearContact } from './enemy_contact.js';
import { POUND, DESPERATION, tickSpecialCooldown, cancelSpecial, playerWatches, noUsableGlowLight, stepPound, stepDesperation, glowGaitFrame, poundPose, glowLashFrame, glowSpriteScale } from './enemy_specials.js';
// ===== CYGNUS — LIVE 8D ENEMY SYSTEM (E1-E4) =====
// Renders Blender-generated 8-direction enemy sprite sheets (N, NE, E, SE, S, SW, W, NW)
// across maps defined in MAP_ENEMIES, with lazy per-map sheet loading, <=12 active cap,
// shared senses & memory (enemy_senses.js), per-creature profiles (enemy_roster.js),
// safe-zone enforcement and scripted sightings.

import {
  readEnv,
  litAt,
  lightLevelAt,
  biggestLightNear,
  inSafeZones,
  clampOutsideSafeZones,
  hearR,
  playerFacingActor,
  evaluateSenses,
  createMemory,
  buildSearchArc,
  rememberEvidence,
  stepAlert,
} from './enemy_senses.js';
import { createTemperament, individualProfile, chaseCadence } from './enemy_individual.js';
import { ENEMY_SHEETS, ENEMY_PROFILES, resolveClip } from './enemy_roster.js';
import { MAP_ENEMIES, MAX_ACTIVE_PER_MAP, buildMapSpawns, isSpawnEligible, isMapEnemiesUnlocked } from './enemy_spawns.js';
import { MELEE_CFG, recordHeavyStagger } from './combat_melee.js';
import { LAMP_CFG } from './lamp_mode.js';
import { streetField, stopPoint, entrance, pursuitAim, pursuitSpeed } from './pursuit.js';
import { stepEcosystem } from './enemy_ecosystem.js';
import { factionPlan, stepFaction, cancelFaction, factionOf, cooperativeApproach } from './creature_faction.js';
import { createAfflictedMind, stepAfflictedMind } from './afflicted_behavior.js';
import {createDailyLife, stepDailyLife, noteDailyDanger, enemyRoute, jawieApproach} from './enemy_daily.js';

// Tunable combat hit-feel constants (Siharu can adjust all swing/impact punch here)
export const COMBAT_FEEL = {
  impactDelay: 0.09,      // s after swing start when contact resolves (matches swing arc sweep)
  hitStopCrowbar: 0.065,  // s brief hit-stop freeze on iron crowbar contact
  hitStopBare: 0.028,     // s subtle freeze on bare-hand shove
  shakeCrowbar: 0.22,     // world-unit micro camera shake on crowbar hit
  shakeBare: 0.08,        // world-unit micro camera shake on bare-hand hit
  recoilCrowbar: 7.4,     // knockback velocity on crowbar hit
  recoilBare: 3.4,        // knockback velocity on bare-hand hit
  flashDur: 0.34,         // s crisp white impact flash on struck enemy
  joltDur: 0.22,          // s squash/recoil wobble on struck enemy
  sparkCount: 4,          // small physical debris burst per hit
};

export { litAt, hearR, ENEMY_SHEETS, ENEMY_PROFILES, MAP_ENEMIES };

export function canCommitHuskSwing(a, scripted = false) {
  return scripted || !!(a.mem.warned && ((a.profile || ENEMY_PROFILES[a.kind])?.soundOnly
    ? a.mem.heardNow : a.mem.seenNow && a.mem.visualWarned));
}

export function screamListener(actors, source, radius, world, env) {
  let best = null, nearest = Infinity;
  for (const a of actors) {
    const p = a.profile || ENEMY_PROFILES[a.kind];
    if (!p || a === source || a.mesh?.visible === false || a.burst || a.stun || a.retreat ||
        a.atkT || a.kind === 'glowbub' || a.kind === 'bloater' || p.presenceOnly || p.sightingOnly ||
        (a.mem?.alert !== 'idle' && a.mem?.alert !== 'return')) continue;
    const distance = Math.hypot(a.x - source.x, a.z - source.z);
    const audible = Math.min(radius, 2.4 * hearR(p.hear, {
      moving:true,run:true,rain:env.rain,wind:env.windSpeed,thunder:env.flash,
    })) * (clearContact(a, source, world) ? 1 : .6);
    if (audible > 0 && distance <= audible && distance < nearest) { best = a; nearest = distance; }
  }
  return best;
}

const assetUrl = rel => new URL('../../assets/enemies/spritesheets/' + rel, import.meta.url).href;

// Same isometric 8-direction index mapping as the Drifter (0=N,1=NE,2=E,3=SE,4=S,5=SW,6=W,7=NW)
export function dir8(hx, hz) {
  return (Math.round(Math.atan2(hx - hz, -(hx + hz) * 0.577) / (Math.PI / 4)) + 8) % 8;
}

function makeShadowTex(T) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 3, 32, 32, 30);
  gr.addColorStop(0, 'rgba(2,4,9,.58)');
  gr.addColorStop(0.55, 'rgba(2,4,9,.28)');
  gr.addColorStop(1, 'rgba(2,4,9,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(c);
}

function makeRippleTex(T) {
  const c=document.createElement('canvas');c.width=c.height=128;
  const g=c.getContext('2d');
  // Broken foam/swell crest, not uninterrupted concentric magic circles.
  let seed=4937;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  for(let x=0;x<128;x++)for(let z=0;z<128;z++){
    const dx=x-63.5,dz=z-63.5,r=Math.hypot(dx,dz),a=Math.atan2(dx,dz);
    const edge=Math.abs(r-(55.5+1.8*Math.sin(a*7)+1.1*Math.sin(a*13+.8)));
    if(edge>4||rand()<.12)continue;
    g.fillStyle='#c3d1d8';
    g.globalAlpha=Math.max(0,1-edge/4)*(.33+.35*Math.sin(a*9+.7)**2)*(.55+.45*rand());
    g.fillRect(x,z,1,1);
  }
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearFilter;tex.generateMipmaps=false;
  return tex;
}

function hideAquaticRipples(a){for(const r of a.ripples||[])r.visible=false;}

function makeSparkTex(T) {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(16, 16, 1, 16, 16, 14);
  gr.addColorStop(0, 'rgba(211,201,182,0.92)');
  gr.addColorStop(0.4, 'rgba(163,145,115,0.68)');
  gr.addColorStop(1, 'rgba(220,140,70,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 32, 32);
  return new T.CanvasTexture(c);
}

export function createEnemies({ T, sc, say, sfx, hitSfx }) {
  const loaded = {};
  const attackEffects=combatFX(T,sc);
  const blood=huskBlood(T,sc);
  let reduced=false;
  const details = huskDetails(T,sc);
  const shTex = makeShadowTex(T);
  const shGeo = new T.PlaneGeometry(1.9, 1.15);
  let rippleTex = null;
  let rippleGeo = null;
  let sparkTex = null;
  const sparks = [];

  function spawnHitSparks(x, y, z, nx, nz, hasCrowbar) {
    if (!T || !sc) return;
    if (!sparkTex) {
      sparkTex = makeSparkTex(T);
      for (let i = 0; i < 12; i++) {
        const mat = new T.SpriteMaterial({
          map: sparkTex,
          color: 0xffe4b5,
          blending: T.NormalBlending,
          transparent: true,
          depthWrite: false,
          opacity: 0,
          fog: true,
        });
        const sp = new T.Sprite(mat);
        sp.visible = false;
        sp.frustumCulled = false;
        sp.renderOrder = 6;
        sc.add(sp);
        sparks.push({ sp, mat, life: 0, max: 0.25, vx: 0, vy: 0, vz: 0, sz: 0.25 });
      }
    }
    const count = hasCrowbar ? COMBAT_FEEL.sparkCount : Math.ceil(COMBAT_FEEL.sparkCount * 0.5);
    const colHex = hasCrowbar ? 0xffe6b8 : 0xd6d2c8;
    let spawned = 0;
    for (let i = 0; i < sparks.length && spawned < count; i++) {
      const p = sparks[i];
      if (p.life > 0 && spawned < count) continue;
      const spread = (Math.random() - 0.5) * 1.9;
      const ca = Math.cos(spread), sa = Math.sin(spread);
      const dx = nx * ca - nz * sa, dz = nx * sa + nz * ca;
      const spd = (hasCrowbar ? 3.2 : 1.8) + Math.random() * 2.6;
      p.sp.position.set(x, y, z);
      p.vx = dx * spd;
      p.vy = 1.4 + Math.random() * 2.4;
      p.vz = dz * spd;
      p.max = (hasCrowbar ? 0.24 : 0.16) + Math.random() * 0.08;
      p.life = p.max;
      p.sz = (hasCrowbar ? 0.19 : 0.13) + Math.random() * 0.09;
      p.mat.color.setHex(colHex);
      p.mat.opacity = 1;
      p.sp.scale.set(p.sz, p.sz, 1);
      p.sp.visible = true;
      spawned++;
    }
  }

  function updateSparks(dt) {
    for (let i = 0; i < sparks.length; i++) {
      const p = sparks[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) { p.sp.visible = false; continue; }
      p.sp.position.x += p.vx * dt;
      p.sp.position.y += p.vy * dt;
      p.sp.position.z += p.vz * dt;
      p.vy -= 9.5 * dt;
      p.vx *= Math.max(0, 1 - dt * 4.5);
      p.vz *= Math.max(0, 1 - dt * 4.5);
      const k = p.life / p.max;
      p.mat.opacity = k * 0.68;
      const s = p.sz * (0.45 + 0.55 * k);
      p.sp.scale.set(s, s, 1);
    }
  }

  function loadKind(kind) {
    if (loaded[kind]) return;
    const spec = ENEMY_SHEETS[kind];
    if (!spec) return;
    const pack = loaded[kind] = { ready: false, frames: {} };
    const keys = Object.keys(spec);
    // Missing optional poses fall back to idle regardless of network ordering.
    let left = keys.length;
    const settled = () => { if (--left === 0) pack.ready = !!pack.frames.idle; };
    for (const ak of keys) {
      const s = spec[ak];
      const img = new Image();
      img.onload = () => {
        const fw = Math.round(img.width / s.cols) || s.cw;
        const fh = Math.round(img.height / 8) || s.ch;
        const rows = [];
        for (let r = 0; r < 8; r++) {
          const row = [];
          for (let c = 0; c < s.cols; c++) {
            let frame;
            if (ENEMY_PROFILES[kind].category==='husk' && kind!=='skoth') {
              frame=bakeCell(img,c*fw,r*fh,fw,fh,true,image=>gradeHusk(image,kind));
            } else {
              frame=document.createElement('canvas');
              frame.width=fw; frame.height=fh;
              const g=frame.getContext('2d');
              g.imageSmoothingEnabled=false;
              g.drawImage(img,c*fw,r*fh,fw,fh,0,0,fw,fh);
              if (kind==='skoth') {
                raggedCoat(g,fw,fh,r);
                frame=bakeCell(frame,0,0,fw,fh,true,image=>gradeHusk(image,kind));
              }
            }
            const t = new T.CanvasTexture(frame);
            t.magFilter = t.minFilter = T.NearestFilter;
            t.generateMipmaps = false;
            row.push(t);
          }
          rows.push(row);
        }
        pack.frames[ak] = { rows, fps: s.fps, cols: s.cols, cw:fw, ch:fh };
        settled();
      };
      img.onerror = settled;
      img.src = assetUrl(s.file);
    }
  }

  const byMap = new Map();
  let activeMap = -1;
  const tracks=[];
  function distract(p,dog,ready) {
    return intercept(developerActors.size?list.filter(a=>!a.developerSpawned):list,ENEMY_PROFILES,p,dog,ready);
  }
  const cover = {boxes:null, circles:null};
  let list = [];
  let contactCandidates=[]; // fresh ambient actor evidence; never player-facing taxonomy
  const _elig = []; // reused every frame to enforce MAX_ACTIVE_PER_MAP with zero allocations
  let developerSeq=0,developerMap=null;const developerActors=new Set();

  function mkActor(spec, mapId) {
    const base = ENEMY_PROFILES[spec.kind];
    const trait = base.category === 'husk' && !spec.scripted ? createTemperament(spec.id, spec.kind) : null;
    const prof = trait ? individualProfile(base, trait) : base;
    const mat = new T.MeshLambertMaterial({
      color: 0xd8dce4,
      emissive: 0x161920,
      emissiveIntensity: 0.48,
      alphaTest: 0.45,
      transparent: false,
      depthWrite: true,
      side: T.DoubleSide,
      fog: false,
    });
    const mesh = new T.Mesh(new T.PlaneGeometry(spec.w, spec.h), mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    mesh.visible = false;
    sc.add(mesh);

    const sh = new T.Mesh(shGeo, new T.MeshBasicMaterial({
      map: shTex, transparent: true, opacity: 0.75, depthWrite: false, fog: true,
    }));
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.04;
    sh.renderOrder = 1;
    sh.visible = false;
    sc.add(sh);

    const ripples=[];
    if (spec.kind === 'aquatic') {
      aquaticMaterial(mat);mat.fog=true;
      if (!rippleTex) rippleTex = makeRippleTex(T);
      if (!rippleGeo) rippleGeo = new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
      for(let i=0;i<2;i++){
        const ripple=new T.Mesh(rippleGeo,new T.MeshBasicMaterial({map:rippleTex,transparent:true,opacity:0,depthWrite:false,fog:true}));
        ripple.position.set(spec.x,CITY_SEA_Y+.024,spec.z);ripple.renderOrder=3;ripple.visible=false;sc.add(ripple);ripples.push(ripple);
      }
    }

    const mem = createMemory(spec.x, spec.z, trait);
    return {
      id: spec.id,
      developerSpawned:spec.developerSpawned===true,
      kind: spec.kind,
      mapId,
      trait,
      profile: prof,
      phase: prof.category === "ghuul" ? phaseMaterial(mat) : null,
      homeX: spec.x, homeZ: spec.z,
      x: spec.x, z: spec.z, vx: 0, vz: 0,
      hx: 0, hz: 1,
      h: spec.h, w: spec.w,
      lamp: spec.lamp || null,
      anchor: spec.lamp ? { x: spec.lamp.x, z: spec.lamp.z } : null,
      unanchored: false,
      unanchorWarned: false,
      reanchorT: 0,
      patrol: spec.patrol || null,
      patrolIdx: 0,
      motion: huskMotion(spec.id, spec.kind),
      dailyLife: createDailyLife(spec.id,spec.kind,trait),
      timeOfDay: spec.timeOfDay || 'any',
      weather: spec.weather || null,
      seaViewOnly: !!spec.seaViewOnly,
      zone: spec.zone || null,
      state: spec.kind === 'noire' ? 'fold' : 'idle',
      mem,
      get alert() { return this.mem.alert; },
      set alert(v) { this.mem.alert = v; },
      t: Math.random() * 4,
      atkT: 0,
      atkClip: 'attack_primary',
      atkIdx: 0,
      cool: 0,
      stun: 0,
      flash: 0,
      hp: prof.hp,
      retreat: 0,
      warned: false,
      turned: false,
      pack: spec.pack || null,
      inv: null,          // { x, z, t }: point called to by a Bloater scream
      timer: 0,
      litT: 0,
      scream: 0,
      screamed: false,
      burstT: 0,          // Jawie short-burst pursuit timer
      burstRest: 0,
      departed: false,    // Ghuul fade-out after player approaches
      aqState: 'waiting', // Aquatic sighting sequence: waiting -> surfacing -> glimpse -> submerging -> gone
      aqT: 0,
      mesh, mat, sh, ripples,
    };
  }

  function clearStrayedWarning(a,offscreen=false) {
    if(!a.profile?.friendlyAtRange)return;
    a.contactHostile=a.contactWarning=a.turned=false;
    const m=a.afflictedMind;
    if(m){
      m.warnedFor=null;m.warningTime=0;
      if(offscreen){
        m.socialTime=m.pressure=0;m.mode='idle';m.modeTime=0;
        if(m.player){m.player.last=null;m.player.age=Infinity;m.player.aggression=0;}
        if(m.husk){m.husk.last=null;m.husk.age=Infinity;m.husk.aggression=0;}
      }
    }
    if(offscreen){a.atkT=0;a.humanHitPending=false;}
  }

  function hideMap(mapId) {
    const arr = byMap.get(mapId);
    if (!arr) return;
    for (const a of arr) {
      if (a.bones) for (const part of a.bones) part.visible = false;
      cancelSpecial(a);
      cancelFaction(a);
      clearStrayedWarning(a,true);
      a.factionMoving = a.factionRunning = false;
      a.mesh.visible = false;
      a.sh.visible = false;
      hideAquaticRipples(a);
    }
  }

  function clearDeveloper(){
    const removed=developerActors.size;
    for(const a of developerActors){cancelSpecial(a);cancelFaction(a);
      if(a.jaw){a.mesh.remove(a.jaw);a.jaw.geometry.dispose();a.jaw.material.dispose();}
      for(const part of a.bones||[]){sc.remove(part);part.material.dispose();}
      for(const ripple of a.ripples||[]){sc.remove(ripple);ripple.material.dispose();}
      sc.remove(a.mesh,a.sh);a.mesh.geometry.dispose();a.mat.dispose();a.sh.material.dispose();
    }
    if(removed)list=list.filter(a=>!a.developerSpawned);
    for(let i=_elig.length-1;i>=0;i--)if(_elig[i].a.developerSpawned)_elig.splice(i,1);
    developerActors.clear();developerMap=null;return removed;
  }
  function spawnDeveloper(kind,count,ctx={}){
    const fail=reason=>({ok:false,count:0,total:developerActors.size,reason});
    if(developerActors.size&&developerMap!==ctx.map)return fail('scene');
    const request=developerEnemyRequest(kind,count,ctx,developerActors.size);if(!request.ok)return fail(request.reason);
    const points=developerEnemyPositions(kind,count,ctx,[...(activeMap===ctx.map?list:[]),...developerActors]);
    if(points.length!==count)return fail('space');
    loadKind(kind);const prof=ENEMY_PROFILES[kind];
    for(const p of points){const a=mkActor({id:'developer-enemy-'+(++developerSeq),kind,...p,w:prof.w,h:prof.h,developerSpawned:true,timeOfDay:'any',pack:kind==='jawie'?'developer-jawie-'+ctx.map:null},ctx.map);developerActors.add(a);}
    developerMap=ctx.map;return {ok:true,count,total:developerActors.size,reason:null};
  }
  let blackout=null;
  function hideAll() {
    clearDeveloper();
    blackout=null;contactCandidates=[];
    for (const id of byMap.keys()) hideMap(id);
  }

  // Use a separate pool so this one-time pursuit never replaces the regular city population.
  const pursuitKey = -2;
  let streets, swingGap = 0;
  function ensurePursuit(ctx, origin) {
    if (activeMap === pursuitKey) return list;
    hideAll();
    activeMap = pursuitKey;
    swingGap = 0;
    loadKind('skoth');
    streets = streetField(origin, ctx.boxes, ctx.circles);
    const prof = ENEMY_PROFILES.skoth;
    const pack = byMap.get(pursuitKey) || [];
    const slots = [];
    for (let i = 0; i < 20; i++) {
      const stop = stopPoint(origin, i);
      const p = ctx.treeLine ? stop : entrance(i, origin, ctx.P, ctx.col, slots);
      slots.push(p);
      if (!pack[i]) pack.push(mkActor({ id:'pursuit-' + i, kind:'skoth', w:prof.w, h:prof.h, ...p, scripted:true }, 2));
      // Reuse the pool across retries without carrying over combat state.
      Object.assign(pack[i], p, {
        homeX:p.x, homeZ:p.z, stop, mem:createMemory(p.x,p.z), hp:prof.hp, cool:2,
        atkT:0, retreat:0, stun:0, flash:0, jolt:0, inv:null,
        lane:!i ? 0 : (i%2 ? -1 : 1) * (1.2 + (i*7%5)*.68),
        t:i*.137, stride:i*2.4, motion:huskMotion(pack[i].id, pack[i].kind),
        delay:ctx.treeLine || !i ? 0 : 1.6 + Math.floor(i / 2) * .42 + .15 * (1 + Math.sin(i*2.4)),
        tell:ctx.treeLine ? 0 : i ? .42 : prof.tellSec,
      });
    }
    byMap.set(pursuitKey, pack);
    list = pack;
    return list;
  }

  function ensureMap(mapId, origin) {
    if (activeMap !== mapId) {
      hideMap(activeMap);
      activeMap = mapId;
    }
    let arr = byMap.get(mapId);
    if (!arr) {
      const specs = buildMapSpawns(mapId, origin);
      arr = specs.map(s => mkActor(s, mapId));
      byMap.set(mapId, arr);
      // Lazy-load ONLY the sheets needed by this map (excluding seaViewOnly until view > 0 or map 2 entry)
      for (const s of specs) {
        if (!s.seaViewOnly) loadKind(s.kind);
      }
    }
    list = arr;
    return arr;
  }

  // A scream is a disturbance at the Bloater, not a report of the Drifter.
  // Only the closest eligible listener investigates and must sense the player independently.
  function alert(src, R, ctx, env, safeZones) {
    const a = screamListener(list, src, R, ctx, env);
    if (!a) return;
    const {x,z} = clampOutsideSafeZones(src.x, src.z, safeZones, .9);
    a.screamCue = {x,z,t:.3+(a.trait?.reaction ?? .24)};
  }

  function advanceScreamCue(a, dt, safeZones) {
    const q = a.screamCue;
    if (!q || (q.t -= dt) > 0) return;
    a.screamCue = null;
    if (a.stun || a.retreat || a.atkT || a.mem.seenNow || a.mem.heardNow ||
        (a.mem.alert !== 'idle' && a.mem.alert !== 'return')) return;
    const {x,z} = q;
    const searchT = Math.min(a.profile.searchSec ?? 8, 6);
    if (a.kind === 'noire') {
      a.inv = {x,z,t:searchT};
      a.state = 'lose';
    }
    Object.assign(a.mem, {
      lastX:x, lastZ:z, hasLast:true, alert:'search', warned:false, searchT, searchPhase:0,
      sweeps:buildSearchArc(x,z,x-a.x,z-a.z,safeZones,a.trait), sweepIdx:0,
    });
  }

  // Walk an actor toward a target point; respects safe zones and optional light avoidance (Noire/White).
  // Returns remaining distance, -1 if blocked by light, or -2 if blocked by safe zone.
  function step(a, tx, tz, sp, dt, ctx, opts = {}) {
    const rx = tx - a.x, rz = tz - a.z, rl = Math.hypot(rx, rz);
    if (rl < 0.05) return rl;
    const m = Math.min(rl, sp * dt);
    const nx = a.x + (rx / rl) * m, nz = a.z + (rz / rl) * m;
    a.hx = rx; a.hz = rz;
    if (opts.safeZones && inSafeZones(nx, nz, opts.safeZones)) {
      const c = clampOutsideSafeZones(a.x, a.z, opts.safeZones, 0.7);
      a.x = c.x; a.z = c.z;
      return -2;
    }
    if (opts.avoidLight && litAt(nx, nz, ctx.lights, opts.lampFactor ?? 1)) return -1;
    a.x = nx; a.z = nz;
    if (ctx.col) ctx.col(a, 0.45);
    if (opts.safeZones && inSafeZones(a.x, a.z, opts.safeZones)) {
      const c = clampOutsideSafeZones(a.x, a.z, opts.safeZones, 0.7);
      a.x = c.x; a.z = c.z;
      return -2;
    }
    return rl;
  }

  function sweep(a, tr, prof, dt, ctx, opts) {
    const m = a.mem;
    const before = Math.hypot(tr.targetX-a.x,tr.targetZ-a.z);
    const r = routedPursuit(a,tr.targetX,tr.targetZ,prof.searchSpeed,dt,ctx,opts);
    const progress = before - Math.hypot(tr.targetX-a.x,tr.targetZ-a.z);
    // Footprint collision may prevent progress without flagging "blocked".
    // Wait, look, then try the next waypoint instead of running into the wall.
    m.sweepStall = before > .8 && progress < prof.searchSpeed*dt*.18 ? (m.sweepStall||0)+dt : 0;
    if (m.sweepStall > .5 + (a.trait?.reaction ?? .2) && m.sweeps?.length > 1) {
      m.sweepIdx = (m.sweepIdx+1)%m.sweeps.length;
      m.sweepStall = 0;
      return 0;
    }
    return m.sweepStall > .24 ? 0 : r;
  }

  function pickAttack(a, prof) {
    const listAtk = prof.attacks && prof.attacks.length ? prof.attacks : ['attack_primary'];
    const clip = listAtk[a.atkIdx % listAtk.length];
    a.atkIdx = (a.atkIdx + 1) % listAtk.length;
    return resolveClip(a.kind, clip);
  }

  function doSight(a, prof, ctx, customMsg = null) {
    // Human-shaped actors never unlock a species note by proximity or sight.
    // Their actual speech/actions belong to the neutral contact record.
    if (prof.friendlyAtRange || a.warned || a.developerSpawned) return;
    a.warned = true;
    if (say && (customMsg || prof.sightMsg)) say(customMsg || prof.sightMsg);
    if (ctx.onSight) ctx.onSight(a.kind);
  }

  function playTellSfx(prof, d) {
    if (!sfx || !prof.tellSfx) return;
    const vol = Math.max(0.18, Math.min(0.75, 1 - d / 26));
    sfx(prof.tellSfx, vol);
  }

  // Called when player swings Space (Tap = Quick Repel, Hold = Heavy Stagger).
  // Works on any outdoor map with enemies; ignores scripted sightings (Ghuul / Aquatic).
  function onPlayerSwing({ P, hasCrowbar, injured = false, elev, tier = 'quick', spec = null, hitSet = null, nowSec = 0, weaponId = null }) {
    let hitCount = 0, point;
    const isHeavy = hasCrowbar && tier === 'heavy';
    let heavyHit = isHeavy;
    const seen = hitSet || new Set();
    const cfg = spec || (isHeavy ? MELEE_CFG.heavy : MELEE_CFG.quick);
    const reach = hasCrowbar ? cfg.reachCrowbar : cfg.reachBare;
    const reachSq = reach * reach;
    const push = hasCrowbar ? cfg.knockbackCrowbar : cfg.knockbackBare;
    const stunDur = hasCrowbar ? cfg.staggerCrowbar : cfg.staggerBare;
    const dmg = (hasCrowbar ? cfg.dmgCrowbar : cfg.dmgBare) * (injured ? .7 : 1);
    const phl = Math.hypot(P.hx || 0, P.hz === undefined ? 1 : P.hz) || 1;
    const fx = (P.hx || 0) / phl, fz = (P.hz === undefined ? 1 : P.hz) / phl;
    for (const a of list) {
      if (!a.mesh.visible || seen.has(a.id)) continue;
      const prof = ENEMY_PROFILES[a.kind];
      if (!prof || prof.presenceOnly || prof.sightingOnly) continue;
      const dx = a.x - P.x, dz = a.z - P.z, dSq = dx * dx + dz * dz;
      if (dSq > reachSq || dSq < 1e-6) continue;
      const d = Math.sqrt(dSq);
      const nx = dx / d, nz = dz / d;
      // Forward-facing ±60° cone guard (dot >= 0.50) unless enemy is right on top of player (< 1.1 m)
      if (d > 1.1 && (nx * fx + nz * fz) < 0.50) continue;
      if (!clearContact(a, P, cover)) continue;
      seen.add(a.id);
      a.vx = nx * push;
      a.vz = nz * push;
      a.stun = a.kind === 'oldbones' ? (isHeavy ? 0.6 : 0.25) : stunDur;
      a.flash = COMBAT_FEEL.flashDur;
      a.jolt = COMBAT_FEEL.joltDur;
      a.atkT = 0;
      cancelSpecial(a);
      cancelFaction(a);
      // Heavy Stagger cancels Bloater swell/scream charge before it wakes the street
      if (isHeavy && a.kind === 'bloater' && (a.state === 'notice' || a.state === 'scream')) {
        a.state = 'idle'; a.mem.alert = 'idle'; a.scream = 6; a.timer = 0;
      }
      if (prof.friendlyAtRange) a.humanHitPending = true;
      a.hp = Math.max(0, a.hp - dmg);
      const hitElev = elev ? elev(a.x, a.z) : 0;
      if (dmg>0 && prof.category==='husk') {
        if(!a.developerSpawned){tracks.push({x:a.x,z:a.z,map:activeMap,life:60});if(tracks.length>16)tracks.shift();}
        blood.spray(a,hitElev,nx,nz,a.hp<=0 || isHeavy ? 'wound':'cut',reduced);
      }
      const x=P.x+dx*.65, y=hitElev+a.h*.48, z=P.z+dz*.65;
      point ??= {x,y,z};
      spawnHitSparks(x,y,z,nx,nz,hasCrowbar);
      if (!reduced) attackEffects.contact(x,y,z,nx,nz,hasCrowbar);
      const forcedRetreat = isHeavy && weaponId!=='crown_shard' && recordHeavyStagger(a, nowSec || (a.t || 0), a.kind);
      if (a.hp <= 0 || forcedRetreat) {
        heavyHit = true;
        a.retreat = 9.0; // backs off rather than arcadey death
        a.hp = prof.hp;
        a.mem.alert = 'return';
        a.unanchored = false;
        if (a.kind === 'noire') { a.state = 'lose'; a.inv = null; }
        if (say) say(weaponId==='crown_shard'?'It recoils from the cut and backs away.':prof.retreatMsg || 'Heavy iron stagger. It breaks off and retreats into the dark.');
      } else if (say && !hitCount) {
        say(prof.friendlyAtRange?'They stagger. Step back.':weaponId==='crown_shard'?'The shard cuts, but barely stops it.':isHeavy ? 'Heavy iron stagger! Move while it reels.' : hasCrowbar ? 'Quick iron repel. It staggers back.' : 'Bare hands barely push it back. Need something heavy.');
      }
      hitCount++;
    }
    if (hitCount > 0) {
      if (hitSfx) hitSfx(hasCrowbar, heavyHit);
      else if (sfx) sfx('impact', hasCrowbar ? 0.9 : 0.45);
      return {
        hit: true, point,
        heavy: heavyHit,
        count: hitCount,
        hitStop: hasCrowbar ? cfg.hitStop : COMBAT_FEEL.hitStopBare,
        shake: hasCrowbar ? cfg.shake : COMBAT_FEEL.shakeBare,
      };
    }
    return { hit: false, heavy: false, count: 0, hitStop: 0, shake: 0 };
  }

  // Nearest active enemy/presence to (px, pz) for companion early warning (Shu reacts ~2s early).
  function nearestTo(px, pz, range=20, concealed=false, rear=null) {
    // Keep Shu free to wander in the compound and when the only active
    // enemies are across the map. ~20 m gives about two seconds at a run.
    if (inSafeZones(px, pz, MAP_ENEMIES[activeMap]?.safeZones)) return null;
    let best = null, bd = range;
    for (const entry of concealed ? _elig : list) {
      const a=concealed ? entry.a : entry;
      if (rear && (a.x-px)*rear.hx+(a.z-pz)*rear.hz>=0) continue;
      if (a.developerSpawned||(!concealed && !a.mesh.visible) || a.departed || a.burst || a.state==='spent') continue;
      // Companions react to observed hostile behavior, not the hidden kind
      // of a distant human-shaped caller. Talk never qualifies as danger.
      if(a.profile?.friendlyAtRange && (a.kind==='infected_talk'||!(a.contactWarning||a.contactHostile||a.atkT>0)))continue;
      const d = Math.hypot(a.x - px, a.z - pz);
      if (d < bd && !ENEMY_PROFILES[a.kind].sightingOnly) { bd = d; best = a; }
    }
    if (!best) return null;
    const prof = ENEMY_PROFILES[best.kind];
    return {
      x: best.x, z: best.z, d: bd, dist: bd, kind: best.kind,
      alert: best.mem.alert,
      presenceOnly: !!(prof && (prof.presenceOnly || prof.sightingOnly)),
    };
  }

  function dailyPatrol(a,prof,dt,ctx,stepOpts) {
    if(!a.dailyLife||ctx.pursuit||ctx.treeLine)return null;
    const opts={...stepOpts,avoidLight:!!(prof.avoidLight||prof.edgeOfLight)};
    a.dailyActing=true;
    const plan=stepDailyLife(a,dt,{hour:ctx.TOD?.hour??ctx.env?.time?.hour??12,
      env:ctx.dailyEnv,world:ctx,opts,actors:ctx.dailyActors});
    if(!plan)return null;
    if(plan.goal){
      const goal=enemyRoute(a,plan.goal,ctx,opts,dt);
      if(goal){
        const x=a.x,z=a.z,dx=goal.x-x,dz=goal.z-z,d=Math.hypot(dx,dz)||1,speed=(prof.patrolSpeed||1.35)*plan.speed;
        const m=Math.min(d,speed*dt),nx=x+dx/d*m,nz=z+dz/d*m;
        const crowded=ctx.dailyActors?.some(b=>b!==a&&b.mesh?.visible!==false&&
          Math.hypot(nx-b.x,nz-b.z)<Math.max(1.8,(a.w+b.w)*.48)&&
          Math.hypot(nx-b.x,nz-b.z)<Math.hypot(x-b.x,z-b.z)-.001);
        if(!crowded)step(a,goal.x,goal.z,speed,dt,ctx,opts);
        if(Math.hypot(a.x-x,a.z-z)>.006)return prof.moveAnim||'walk';
      }
    }
    // Existing turn/idle performance library stays authoritative for Husks.
    a.hx=plan.face.x;a.hz=plan.face.z;
    if(pausePatrol(a,dt))a.resting=true;
    return resolveClip(a.kind,plan.anim);
  }

  function routedPursuit(a,tx,tz,sp,dt,ctx,opts) {
    if(ctx.pursuit||ctx.treeLine||!a.dailyLife)return step(a,tx,tz,sp,dt,ctx,opts);
    const goal=enemyRoute(a,{x:tx,z:tz},ctx,opts,dt);
    if(!goal)return -1;
    const remaining=Math.hypot(tx-a.x,tz-a.z);
    const x=a.x,z=a.z;step(a,goal.x,goal.z,sp,dt,ctx,opts);
    return Math.hypot(a.x-x,a.z-z)>.005?remaining:-1;
  }

  function updatePatrol(a, prof, dt, ctx, stepOpts) {
    const daily=dailyPatrol(a,prof,dt,ctx,stepOpts);
    if(daily!==null)return daily;
    if (pausePatrol(a,dt)) { a.resting = true; return 'idle'; }
    if (!a.patrol || !a.patrol.length) return 'idle';
    const tgt = a.patrol[a.patrolIdx];
    const r = step(a, tgt[0], tgt[1], prof.patrolSpeed || 1.35, dt, ctx, stepOpts);
    if (r < 0.6 || r === -2) {
      a.patrolIdx = (a.patrolIdx + 1) % a.patrol.length;
      // Rest at a corner only if we haven't just stopped mid-street.
      if (a.motion && r >= 0 && a.motion.wait < 3) a.motion.wait = 0;
      return 'idle';
    }
    return prof.moveAnim || 'walk';
  }

  function update(dt, ctx) {
    blackout=null;contactCandidates=[];
    _elig.length=0;
    for(let i=tracks.length-1;i>=0;i--) if((tracks[i].life-=dt)<=0) tracks.splice(i,1);
    reduced=!!ctx.reduced;
    blood.update(dt,(ctx.here||ctx.devHere) && (!ctx.view||ctx.devHere) && activeMap===(ctx.pursuit?pursuitKey:ctx.map??2));
    attackEffects.update(dt,(ctx.here||ctx.devHere) && (!ctx.view||ctx.devHere) && !reduced,ctx.here && !!ctx.view && !reduced);
    updateSparks(dt);
    const mapId = ctx.map !== undefined ? ctx.map : 2;
    if(developerActors.size&&(!developerEnemyScene(ctx)||developerMap!==mapId))clearDeveloper();
    const devActive=developerActors.size>0&&developerEnemyScene(ctx);
    const desc = MAP_ENEMIES[mapId];
    const unlocked = isMapEnemiesUnlocked(mapId, !!ctx.cityVisited);
    // Once the coast sighting begins it keeps moving in world time even
    // when the Drifter enters a room, another map or the pursuit view.
    if (mapId!==2 || !ctx.here || !unlocked || ctx.pursuit) {
      const aquatic=byMap.get(2)?.find(a=>a.kind==='aquatic');
      if(aquatic)advanceAquaticOffscreen(aquatic,dt);
    }
    const normalActive=!!(ctx.here&&unlocked&&desc?.entries.length);
    if (!normalActive&&!devActive) {
      hideAll();
      return;
    }
    const origin = ctx.origin || { x: 0, z: 0 };
    cover.boxes = ctx.boxes;
    cover.circles = ctx.circles;
    let native=[];
    if(normalActive)native=ctx.pursuit?ensurePursuit(ctx,origin):ensureMap(mapId,origin);
    else {hideMap(activeMap);activeMap=mapId;}
    const actors=devActive?[...native,...developerActors]:native;list=actors;
    const P = ctx.P;
    const view = devActive&&!normalActive?0:ctx.view||0;
    const env = readEnv(ctx);
    const safeZones = desc?.safeZones || [];
    const maxActive = ctx.pursuit ? actors.length : desc?.maxActive ?? MAX_ACTIVE_PER_MAP;
    const tone = ctx.tone ?? Math.min(1.1, 0.52 + env.daylight * 0.58);
    const obsMood = ctx.obsedia?.mood || (env.black > 0.3 ? 'calm' : 'normal');
    const obsNotice = ctx.obsedia?.notice ?? 1;
    const obsHaste = ctx.obsedia?.haste ?? 1;
    const lampMode = ctx.lampMode || 'low';
    const lampCfg = LAMP_CFG.modes[lampMode] || LAMP_CFG.modes.low;
    const playerState = {
      x: P.x, z: P.z,
      hx: P.hx ?? 0, hz: P.hz ?? 1,
      moving: ctx.moving ?? true,
      run: !!ctx.run,
      sneak: !!ctx.sneak,
      surface: ctx.surface || '',
      noise: ctx.fighting ? 1 : ctx.rolling ? .65 : 0,
    };
    const playerInSafe = inSafeZones(P.x, P.z, safeZones);
    const pLit = litAt(P.x, P.z, ctx.lights, env.lampFactor);
    const pLightLv = lightLevelAt(P.x, P.z, ctx.lights, env.lampFactor, env.daylight);
    const stepOpts = { safeZones, avoidLight: false, lampFactor: env.lampFactor };

    // Warm the small aquatic sheets as the player approaches the coast,
    // before the camera switches; keep sea-only assets lazy elsewhere.
    for (const a of actors) if (a.seaViewOnly && !loaded[a.kind] &&
      (view>0 || (a.kind==='aquatic' && Math.hypot(P.x-a.x,P.z-a.z)<95))) loadKind(a.kind);

    // Rank eligible actors by distance to player and cap active count (~12 max per map)
    for (const a of actors) {
      if (a.burst || a.state === 'spent') {
        a.mesh.visible = a.sh.visible = false;
        if (a.burst) {
          if (!view) advanceBurst(a,dt,ctx);
          details.pieces(a,ctx);
          if (view) for (const part of a.bones) part.visible = false;
        }
        continue;
      }
      if (ctx.pursuit && a.delay > 0) {
        a.delay -= dt;
        a.mesh.visible = a.sh.visible = false;
        continue;
      }
      if (!isSpawnEligible(a, env, view)) {
        // The camera can hide the ocean, but it must not freeze the creature.
        advanceAquaticOffscreen(a,dt);
        cancelSpecial(a);cancelFaction(a);a.factionMoving=a.factionRunning=false;
        clearStrayedWarning(a,true);
        if (a.kind === 'noire' && !env.night) {
          // Dawn cancels even a pending attack. Never resume yesterday's
          // hunt when darkness returns.
          a.x = a.homeX; a.z = a.homeZ;
          a.state = 'fold'; a.mem.alert = 'idle'; a.inv = null;
          a.atkT = a.stun = a.retreat = 0;
        }
        a.mesh.visible = false;
        a.sh.visible = false;
        hideAquaticRipples(a);
        continue;
      }
      const d = Math.hypot(P.x - a.x, P.z - a.z);
      _elig.push({ a, d });
    }
    _elig.sort((u, v) => u.d - v.d);
    for (let i = maxActive; i < _elig.length; i++) {
      const a = _elig[i].a;
      cancelSpecial(a);
      cancelFaction(a);
      clearStrayedWarning(a,true);
      a.factionMoving = a.factionRunning = false;
      a.mesh.visible = false;
      a.sh.visible = false;
      hideAquaticRipples(a);
    }

    if (ctx.pursuit) swingGap = Math.max(0, swingGap - dt);
    const activeCount = Math.min(_elig.length, maxActive);
    const activeActors = [];
    for (let i = 0; i < activeCount; i++) activeActors.push(_elig[i].a);
    ctx.dailyEnv=env;ctx.dailyActors=activeActors;
    // Habits continue beyond the visible actor budget in the current map.
    // No offscreen combat, damage, player targeting or sprite loads. A
    // staggered, bounded coarse movement step uses the same collision rules.
    if(!ctx.pursuit&&!view)for(let i=activeCount;i<_elig.length;i++){
      const {a,d}=_elig[i];
      if(d<24||!a.dailyLife||!a.profile||a.profile.presenceOnly||a.profile.sightingOnly||
        a.kind==='glowbub'||a.mem.alert!=='idle'||a.stun||a.retreat||a.atkT)continue;
      a.dailyCoarse=(a.dailyCoarse??((a.trait?.seed??i*57)%100)/100)+dt;
      if(a.dailyCoarse<1)continue;
      a.dailyCoarse-=1;
      for(let n=0;n<4;n++)dailyPatrol(a,a.profile,.25,ctx,stepOpts);
      a.dailyActing=false;
    }
    const ecoMap = stepEcosystem(activeActors, dt, { player: P, playerInSafe, env:ctx.env, world:ctx, scripted:!!ctx.pursuit });
    const factionActors=activeActors.filter(a=>loaded[a.kind]?.ready);
    const contactEnv={map:mapId,scripted:!!ctx.pursuit||!!ctx.treeLine,
      calm:obsMood==='calm',view,player:playerState,playerInSafe,env,world:ctx,lights:ctx.lights,
      safeZones,obsNotice,lampMode};
    const factionMap=factionPlan(factionActors,dt,contactEnv);
    // No player hit, camera shake, kill credit or narrative clue: a creature
    // fight resolves against that actor only. Like existing melee, depletion
    // triggers a break-off instead of erasing an ambient creature forever.
    const factionHit=(source,target)=>{
      if(target.stun||target.retreat)return;
      const len=Math.hypot(target.x-source.x,target.z-source.z)||1;
      target.vx=(target.x-source.x)/len*2.9;target.vz=(target.z-source.z)/len*2.9;
      target.stun=target.kind==='oldbones'?.2:.38;target.flash=.22;target.jolt=.16;
      target.atkT=0;cancelFaction(target);cancelSpecial(target);
      target.hp=Math.max(1,target.hp-1);
      if(target.hp<=1){
        target.retreat=5;target.hp=target.profile.hp;
        target.mem.alert='return';
      }
      const d=Math.hypot(P.x-target.x,P.z-target.z);
      if(d<14)sfx?.('impact',Math.max(.12,.36*(1-d/14)));
    };

    for (let idx = 0; idx < activeCount; idx++) {
      const a = _elig[idx].a;
      const eco = ecoMap.get(a);
      const prof = a.profile;
      const pack = loaded[a.kind];
      if (!pack || !pack.ready) {
        cancelFaction(a);a.factionMoving=a.factionRunning=false;
        a.mesh.visible = false;
        a.sh.visible = false;
        hideAquaticRipples(a);
        continue;
      }

      // Breaking the perimeter during a wind-up must stop that hit,
      // even if the player is still in range on the far side of the fence.
      if (playerInSafe || (a.kind === 'noire' && pLit) ||
          (prof.friendlyAtRange && (prof.neverAttack||a.kind==='infected_talk'||obsMood==='calm'))) a.atkT = 0;
      // External dialogue control is a local steering directive, not an
      // authority to make an unseen human attackable. Stale/mismatched
      // actor IDs or scripted/non-city contexts have no effect.
      const contactMode=!a.developerSpawned&&mapId===2&&!ctx.pursuit&&!ctx.treeLine&&!view&&obsMood!=='calm'&&
        ctx.strayedContact?.actorId===a.id&&['hold','attack','withdraw','retreat'].includes(ctx.strayedContact.mode)
        ?ctx.strayedContact.mode:null;
      const contactSense=prof.friendlyAtRange?evaluateSenses({world:ctx,actor:a,player:playerState,env,
        lights:ctx.lights,profile:prof,obsediaNotice:obsNotice,lampMode}):null;
      const factionDirective=factionMap.get(a);
      const actualHuskThreat=!!(prof.friendlyAtRange&&factionDirective&&!factionDirective.remembered&&factionOf(factionDirective.target)==='husk');
      const contactWithdraw=contactMode==='withdraw'||contactMode==='retreat';
      if(prof.friendlyAtRange) {
        a.contactHostile=a.contactWarning=false;
        if(a.stun||a.retreat||factionDirective||playerInSafe||obsMood==='calm')clearStrayedWarning(a);
        // A voluntary refusal directs an uncommitted actor away, but cannot
        // erase an already-committed ordinary melee swing.
        if(contactWithdraw&&!a.atkT)a.turned=false;
      }

      // Apply inter-species ecosystem directives (pack rally, light recoil, commotion distraction, anti-camping retreat, separation)
      if (!ctx.treeLine && eco && !prof.presenceOnly && !prof.sightingOnly) {
        if (eco.recoilFromLight && a.kind === 'noire' && a.state !== 'lose') {
          a.state = 'lose';
          a.inv = null;
          a.atkT = 0;
        }
        if (eco.rallyTarget && !a.inv && a.mem.alert !== 'chase') {
          if (a.kind === 'noire') a.inv = { ...eco.rallyTarget, t:4 };
          a.mem.lastX = eco.rallyTarget.x;
          a.mem.lastZ = eco.rallyTarget.z;
          a.mem.alert = 'search';
        }
        if (eco.distractPos && a.mem.alert !== 'chase') {
          if (a.kind === 'noire') a.inv = { ...eco.distractPos, t:4 };
          a.mem.alert = 'search';
        }
        if (eco.retreatPatrol) {
          a.retreat = Math.max(a.retreat || 0, 6.0);
          a.inv = null;
          a.atkT = 0;
          a.mem.alert = 'return';
        }
        if ((eco.pushX || eco.pushZ) && a.stun <= 0 && a.atkT <= 0 && !a.specialMove) {
          const pm = Math.hypot(eco.pushX, eco.pushZ);
          if (pm > 0.01) {
            const cap = Math.min(pm, 2.8) * dt;
            const nx = a.x + (eco.pushX / pm) * cap;
            const nz = a.z + (eco.pushZ / pm) * cap;
            if (!safeZones.length || !inSafeZones(nx, nz, safeZones)) {
              a.x = nx;
              a.z = nz;
              if (ctx.col) ctx.col(a, .45);
            }
          }
        }
      }

      // Hard safe-zone invariant: if an actor ever ended up inside a safe zone, push it out immediately
      if (safeZones.length && inSafeZones(a.x, a.z, safeZones)) {
        const c = clampOutsideSafeZones(a.x, a.z, safeZones, 0.8);
        a.x = c.x; a.z = c.z;
      }

      a.sh.scale.set(1, 1, 1);
      a.sh.rotation.z = 0;
      a.sh.material.opacity = 0.75;
      a.t += dt;
      a.cool = Math.max(0, a.cool - dt);
      tickSpecialCooldown(a,dt);
      if(playerInSafe||a.stun>0||a.retreat>0||obsMood==='calm')cancelSpecial(a);
      a.flash = Math.max(0, a.flash - dt);
      advanceScreamCue(a,dt,safeZones);

      const dx = P.x - a.x, dz = P.z - a.z, d = Math.hypot(dx, dz);
      const fromX = a.x, fromZ = a.z;
      a.resting = false;a.dailyActing=false;
      if(!ctx.pursuit)noteDailyDanger(a.dailyLife,a,dt);
      let watched = false;
      let anim = 'idle';
      let yOffset = 0;
      let vis = true;
      let showShadow = true;

      // ---------- 1. Scripted Aquatic sighting (city seafront, view > 0 only; never attacks) ----------
      if (ctx.pursuit && ctx.treeLine) {
        a.hx = dx; a.hz = dz;
        a.mem.alert = 'idle';
        a.atkT = 0;
        if (Math.hypot(a.stop.x - a.x, a.stop.z - a.z) > .18) {
          const target = a.z > origin.z - 210 ? streets.steer(a, {x:origin.x, z:origin.z-216}) : a.stop;
          step(a, target.x, target.z, 8, dt, ctx, stepOpts);
          anim = 'walk';
        }
      } else if (ctx.pursuit && a.tell > 0 && !a.stun) {
        // Hold the first silhouette in view for a full Skoth warning.
        a.tell -= dt;
        a.hx = dx; a.hz = dz;
      } else if (a.kind === 'aquatic') {
        showShadow=false;
        const aq=stepAquatic(a,dt,{trigger:view>0&&d<58,heading:Math.atan2(dx,dz),reduced});
        vis=aq.visible;
        if(aq.centerY!==undefined){
          a.x=a.homeX+aq.x;a.z=a.homeZ+aq.z;a.hx=aq.hx;a.hz=aq.hz;
          // Use the sea's real world elevation, not the ground under it.
          yOffset=aq.centerY-(ctx.elev?.(a.x,a.z)||0)-a.h*.5;
          // Hidden frames skip the generic billboard update below. Still
          // put the model physically under the water, even after it vanishes.
          a.mesh.position.set(a.x,aq.centerY,a.z);
          anim=aq.anim;
        }
        if(aq.event==='break'||aq.event==='dive'){
          sfx?.('splash',aq.event==='break'?.52:.42);
          if(!reduced)attackEffects.waterBreak(a,CITY_SEA_Y,aq.event==='dive');
        }
        if(aq.event==='surfaced')doSight(a,prof,ctx);
        for(let i=0;i<a.ripples.length;i++){
          const r=a.ripples[i],p=aq.ripples[i];
          r.visible=!!p&&p.opacity>.005;
          if(r.visible){r.position.set(a.homeX+p.x,CITY_SEA_Y+.026,a.homeZ+p.z);
            const edge=p.radius*2*128/111;
            r.scale.set(edge,1,edge);r.material.opacity=p.opacity;}
        }
      }

      // ---------- 2. Scripted Ghuul Specimen B sighting / presence only (NEVER chases) ----------
      else if (prof.presenceOnly) {
        if (a.departed) {
          if (d > 44) { a.departed = false; a.approach=0; } // resets only after the player leaves the area
          vis = false;
          showShadow = false;
        } else {
          a.hx = dx; a.hz = dz;
          const inBlackRain = env.black > 0.3;
          anim = inBlackRain ? 'obsedia_idle' : (d < 26 ? 'special' : 'idle');
          if (a.phase && d >= prof.fadeApproachDist) {
            a.approach=d>42 ? 0 : (a.approach||0)+dt;
            const walking = a.approach>=3 && crossJunction(a,dt,d,(x,z)=>step(a,x,z,prof.patrolSpeed,dt,ctx,stepOpts));
            if (walking) {
              anim = prof.moveAnim;
              blackout = a;
            }
            a.phase(a.t,walking,!ctx.reduced && ctx.glitch!==false);
          }
          if (d < 34) {
            doSight(a, prof, ctx, inBlackRain ? prof.obsediaSightMsg : prof.sightMsg);
            if (!a.timer) { a.timer = 1; playTellSfx(prof, d); }
          }
          if (d < (prof.fadeApproachDist ?? 13.5)) {
            a.departed = true;
            vis = false;
            showShadow = false;
          }
        }
      }

      // ---------- 3. Stun & crowbar retreat (shared) ----------
      else if (a.stun > 0) {
        a.stun = Math.max(0, a.stun - dt);
        a.x += a.vx * dt; a.z += a.vz * dt;
        a.vx *= Math.exp(-6 * dt); a.vz *= Math.exp(-6 * dt);
        if (ctx.col) ctx.col(a, 0.45);
        if (safeZones.length && inSafeZones(a.x, a.z, safeZones)) {
          const c = clampOutsideSafeZones(a.x, a.z, safeZones, 0.8);
          a.x = c.x; a.z = c.z;
        }
        anim = 'idle';
      } else if (a.retreat > 0) {
        a.retreat = Math.max(0, a.retreat - dt);
        const r = step(a, a.homeX, a.homeZ, 2.6, dt, ctx, { ...stepOpts, avoidLight: !!prof.avoidLight });
        anim = r > 0.6 ? (prof.moveAnim || 'walk') : 'idle';
      }

      // ---------- 3b. Ambient city faction interaction (separate from all player attacks) ----------
      else if (factionMap.has(a)) {
        const directive=factionMap.get(a);
        // Contact or retreat during a prior actor's step invalidates stale
        // directives. No target substitution during a swing.
        if(directive.target.retreat>0 && directive.mode!=='swing')cancelFaction(a);
        else anim=stepFaction(a,directive,dt,{world:ctx,safeZones,
          chooseClip:()=>pickAttack(a,prof),
          move:(x,z,speed,elapsed=dt)=>step(a,x,z,speed,elapsed,ctx,stepOpts),
          hit:factionHit,
          notice:()=>playTellSfx(prof,d)});
      }

      // ---------- 4. Glowbub (light-bound; stays stuck to player if pulled where no usable light exists) ----------
      else if (a.kind === 'glowbub') {
        const inDark = env.daylight < .65;
        const bigLight = biggestLightNear(a.x, a.z, ctx.lights, env.lampFactor, prof.anchorRange ?? 24);
        const exposed=clearContact(a,P,ctx),watching=playerWatches(a,playerState,ctx,lampCfg.skothFreezeCos);
        const desperate=noUsableGlowLight(env,bigLight);
        if (a.atkT > 0) {
          if(watching||desperate||obsMood==='calm'){a.atkT=0;a.cool=prof.attackCool;}
          else {anim = a.atkClip;advanceSwing(a, prof, dt, ctx, 0.25);}
        } else {
          const sense = evaluateSenses({ world:ctx, actor: a, player: playerState, env, lights: ctx.lights, profile: prof, obsediaNotice: obsNotice, lampMode });
          a.reanchorT = Math.max(0, a.reanchorT - dt);

          // Re-anchor check: if unanchored and led back to a big usable light (or dawn breaks), re-anchor & let go!
          if (a.unanchored && !inDark) {
            a.unanchored = false;
            a.reanchorT = prof.reanchorSec;
            a.mem.alert = 'return';
          } else if (a.unanchored && bigLight && bigLight.dist < prof.reanchorRange) {
            a.unanchored = false;
            a.reanchorT = prof.reanchorSec;
            a.anchor = { x: bigLight.x, z: bigLight.z };
            a.homeX = bigLight.x - 1.2;
            a.homeZ = bigLight.z - 1.2;
            a.mem.alert = 'return';
            if (say) say(prof.reanchorMsg);
          }

          // While unanchored (no big light nearby), it CANNOT give up and stays stuck following the player
          // Allow the player to walk away instead of immediately triggering another notice.
          if (a.unanchored && !playerInSafe && a.reanchorT <= 0) {
            sense.sensed = true; sense.confidence = 1; sense.forcedTracking = true;
          }

          const tr = stepAlert(a.mem, sense, prof, dt, {
            actorX: a.x, actorZ: a.z,
            homeX: a.homeX, homeZ: a.homeZ,
            playerX: P.x, playerZ: P.z,
            safeZones, forceLost:a.reanchorT > 0,
          });

          if (tr.entered && tr.alert === 'notice') {
            if (d<16 && clearContact(a,P,ctx)) doSight(a, prof, ctx);
            playTellSfx(prof, d);
          }

          // Darkness changes its locomotion immediately. Reserve the actual
          // slice for a separate audibly warned, unwatched commitment.
          const newlyUnanchored=tr.alert==='chase'&&desperate&&!a.unanchored;
          if(newlyUnanchored)a.unanchored=true;
          const sl=stepDesperation(a,dt,{desperate, chasing:tr.alert==='chase'&&!!a.mem.warned,
            watched:watching,exposed,safe:playerInSafe,calm:obsMood==='calm',distance:d,attackRange:prof.attackRange,
            aligned:dx*a.hx+dz*a.hz>=.5*d*Math.hypot(a.hx,a.hz),evading:age=>ctx.isPlayerEvading?.(age,a)});
          if(newlyUnanchored&&!a.unanchorWarned){a.unanchorWarned=true;if(sl!=='tell')say?.(prof.unanchorMsg);}
          if(sl==='tell') {a.hx=dx;a.hz=dz;a.t=0;sfx?.('click',Math.max(.25,1-d/20));say?.('Its dish rattles. It will strike when I look away.');}
          if(sl==='slice') {a.hx=dx;a.hz=dz;a.t=0;sfx?.('rustle',.55);}
          if(sl==='sliceHit'||sl==='evaded'||sl==='miss'){
            if(!reduced)attackEffects.slice(a,ctx.elev?.(a.x,a.z)||0);
            if(sl==='sliceHit')ctx.onPlayerHit?.(a);
            if(sl==='evaded')ctx.onPlayerEvade?.(a);
          }
          if(a.specialMove?.kind==='desperate') {
            const m=a.specialMove;
            if(m.phase==='rush'){
              // Real steering and the same collision/safe-zone solver as all enemies.
              const before=Math.hypot(P.x-a.x,P.z-a.z);
              const speed=DESPERATION.speed*Math.max(.1,obsHaste);
              if(before>prof.attackRange)step(a,P.x,P.z,speed,Math.min(dt,Math.max(0,(before-prof.attackRange)/speed)),ctx,stepOpts);
              anim=pack.frames.run?'run':'walk';
              if(!reduced&&dt>0&&Math.hypot(a.x-fromX,a.z-fromZ)>.06)attackEffects.rush(a,ctx.elev?.(a.x,a.z)||0,dt,env.wet);
            }else if(m.phase==='slice')anim=pack.frames.lash?'lash':'attack_primary';
            else if(m.phase==='recovery')anim=pack.frames.lash?'lash':'idle';
            else anim='special';
          } else if (sl==='cancel') {anim='special';}
          else if (tr.alert === 'notice') {
            if(d<16 && clearContact(a,P,ctx))doSight(a,prof,ctx);
            a.hx = tr.targetX-a.x; a.hz = tr.targetZ-a.z;
            anim = 'special';
          } else if (tr.alert === 'chase') {
            if(d<16 && clearContact(a,P,ctx))doSight(a,prof,ctx);
            a.hx = tr.targetX-a.x; a.hz = tr.targetZ-a.z;
            if (!desperate && !watching && (a.mem.seenNow || sense.forcedTracking) && d < prof.attackRange && a.cool <= 0 && !playerInSafe && exposed) {
              a.hx = dx; a.hz = dz;
              a.atkClip = pickAttack(a, prof);
              a.atkT = prof.attackDur; a.t = 0; anim = a.atkClip;
            } else {
              const standOff=desperate&&watching?DESPERATION.watchDistance:1.7;
              const dist=Math.hypot(tr.targetX-a.x,tr.targetZ-a.z);
              if(dist>standOff){
                const sp=(desperate?DESPERATION.chaseSpeed:prof.chaseSpeed)*(obsMood==='calm'?.55:obsHaste);
                step(a,tr.targetX,tr.targetZ,sp,Math.min(dt,Math.max(0,(dist-standOff)/Math.max(.1,sp))),ctx,stepOpts);
                anim=desperate&&pack.frames.run?'run':'walk';
              } else if(desperate)anim='special';
            }
          } else if (tr.alert === 'search') {
            if (inDark && !bigLight && a.mem.warned && !playerInSafe) {
              // Lost sight in the dark with no light to return to -> stays stuck to player!
              a.unanchored = true;
              a.mem.alert = 'chase';
              if (!a.unanchorWarned) { a.unanchorWarned = true; if (say) say(prof.unanchorMsg); }
            }
            const r = sweep(a,tr,prof,dt,ctx,stepOpts);
            anim = r > 0.6 ? 'walk' : 'special';
          } else {
            // Anchored idle / return: always gravitates to the biggest nearby working light source
            if (bigLight) {
              a.anchor = { x: bigLight.x, z: bigLight.z };
              a.homeX = bigLight.x + (a.homeX >= bigLight.x ? 1.1 : -1.1);
              a.homeZ = bigLight.z + (a.homeZ >= bigLight.z ? 1.1 : -1.1);
            }
            const r = step(a, a.homeX, a.homeZ, prof.returnSpeed, dt, ctx, stepOpts);
            if (r > 0.6) {
              anim = 'walk';
            } else {
              if (a.anchor) { a.hx = a.anchor.x - a.x; a.hz = a.anchor.z - a.z; }
              anim = bigLight ? 'idle' : 'special';
              if(a.dailyLife){a.dailyActing=true;a.dailyLife.mode=bigLight?'anchor':'rest';a.dailyLife.phase=env.night?'night':'day';}
            }
          }
        }
      }

      // ---------- 5. Noire (shadow-bound; night only; wrong-way shadow tell >=1.6s; never enters lamp pools) ----------
      else if (a.kind === 'noire') {
        const sense = evaluateSenses({world:ctx,actor:a,player:playerState,env,lights:ctx.lights,profile:prof,obsediaNotice:obsNotice,lampMode});
        // Noire can sense nearby shadows, but a wall is not a shadow it can
        // see through. It otherwise tracks real sound, not hidden coordinates.
        const shadowNear = d<3.2 && clearContact(a,P,ctx);
        const concealed = !env.night || pLit || playerInSafe;
        rememberEvidence(a.mem, {seen:shadowNear, heard:sense.heard, sensed:shadowNear||sense.heard,
          confidence:shadowNear ? 1 : sense.confidence, covered:sense.covered}, dt, {
          actorX:a.x, actorZ:a.z, playerX:P.x, playerZ:P.z, safeZones, forceLost:concealed,
        });
        const tracked = a.mem.seenNow || a.mem.heardNow;
        if(tracked)a.mem.loseT=0;
        else a.mem.loseT+=dt;
        const lookX=a.mem.lastX-a.x,lookZ=a.mem.lastZ-a.z;
        const nOpts = { ...stepOpts, avoidLight: true };
        if (a.atkT > 0) {
          anim = a.atkClip;
          advanceSwing(a, prof, dt, ctx, 0.22);
        } else if (a.state === 'fold') {
          if(tracked)a.t = 0;
          a.mem.alert = 'idle';
          if (tracked) {
            a.state = 'notice';
            a.mem.alert = 'notice';
            a.timer = prof.tellSec;
            a.shadowTellVisible = shadowNear;
            if(d<16 && clearContact(a,P,ctx))doSight(a, prof, ctx);
            playTellSfx(prof, d);
          }
          anim = tracked?'idle':dailyPatrol(a,prof,dt,ctx,nOpts)??'idle';
        } else if (a.state === 'notice') {
          if (a.mem.seenNow && !a.shadowTellVisible) {
            a.shadowTellVisible = true;
            a.timer = prof.tellSec;
          }
          a.t = 0; if(tracked)a.timer-=dt; a.hx=lookX;a.hz=lookZ;
          const k = Math.min(1, (prof.tellSec - a.timer) / 1.2);
          a.sh.rotation.z = Math.atan2(-lookZ, lookX);
          a.sh.scale.set(1 + 2.2 * k, 0.8, 1);
          a.sh.material.opacity = 0.75 + 0.25 * k;
          if ((!tracked&&a.mem.loseT>.75)||playerInSafe||(pLit&&a.timer>.4)) { a.state = 'fold'; a.mem.alert = 'idle'; }
          else if (a.timer <= 0) { a.state = 'hunt'; a.mem.alert = 'chase'; a.litT = 0; }
          anim = 'idle';
        } else if (a.state === 'hunt') {
          a.litT = pLit ? a.litT + dt : 0;
          a.sh.rotation.z = Math.atan2(-lookZ, lookX);
          a.sh.scale.set(2.4, 0.8, 1);
          a.sh.material.opacity = 1;
          if (a.litT > prof.litGiveUpSec || a.mem.loseT>(prof.loseSightSec??1.8) || d > 18 * prof.hysteresisMul || (!env.night && d > 10) || playerInSafe) {
            a.state = 'lose';
            a.mem.alert = 'search';
            a.inv = { x: a.mem.lastX, z: a.mem.lastZ, t: 5.5 };
            anim = 'walk';
          } else if (a.mem.seenNow && !a.shadowTellVisible) {
            a.state = 'notice'; a.mem.alert = 'notice'; a.timer = prof.tellSec;
            a.shadowTellVisible = true;
            playTellSfx(prof, d);
          } else if (a.mem.seenNow && d < prof.attackRange && a.cool <= 0 && clearContact(a, P, ctx)) {
            a.hx = dx; a.hz = dz;
            a.atkClip = pickAttack(a, prof);
            a.atkT = prof.attackDur; a.t = 0; anim = a.atkClip;
          } else if (Math.hypot(lookX,lookZ)>1.6) {
            const r = routedPursuit(a, a.mem.lastX, a.mem.lastZ, prof.chaseSpeed * obsHaste, dt, ctx, nOpts);
            anim = r < 0 ? 'idle' : 'run';
            if (r < 0) { a.hx=lookX; a.hz=lookZ; }
          }
        } else {
          // 'lose': check scream/last-known point outside lamp pools, then return home and fold
          if (a.inv) {
            a.inv.t -= dt;
            const r = routedPursuit(a, a.inv.x, a.inv.z, prof.searchSpeed, dt, ctx, nOpts);
            anim = r > 0.6 ? 'run' : 'idle';
            if (!checkPerimeter(a,r<0)) a.inv = null;
            if (tracked) {
              a.state = 'notice'; a.mem.alert = 'notice'; a.timer = prof.tellSec; a.inv = null;
              a.shadowTellVisible = shadowNear;
              playTellSfx(prof, d);
            }
          } else {
            a.mem.alert = 'return';
            const r = step(a, a.homeX, a.homeZ, prof.returnSpeed, dt, ctx, nOpts);
            anim = 'walk';
            if (r < 0.6) { a.state = 'fold'; a.mem.alert = 'idle'; a.hx = 0.3; a.hz = 1; anim = 'idle'; }
          }
        }
      }

      // ---------- 6. Bloater (slow, half-blind, huge hearing, 1.8s swell tell -> screams calling Husks) ----------
      else if (a.kind === 'bloater') {
        const sense = evaluateSenses({world:ctx,actor:a,player:playerState,env,lights:ctx.lights,profile:prof,obsediaNotice:obsNotice,lampMode});
        sense.seen ||= d < 3.2 && clearContact(a,P,ctx);
        sense.sensed = sense.seen || sense.heard;
        rememberEvidence(a.mem, sense, dt, {
          actorX:a.x, actorZ:a.z, playerX:P.x, playerZ:P.z, safeZones,
        });
        const tracked = a.mem.seenNow || a.mem.heardNow;
        if(tracked)a.mem.loseT=0;
        else a.mem.loseT+=dt;
        a.scream = Math.max(0, a.scream - dt);
        a.growth = Math.max(0,(a.growth || 0)-dt);
        const pound=stepPound(a,dt,{tracked,safe:playerInSafe,calm:obsMood==='calm',exposed:clearContact(a,P,ctx),distance:d,
          evading:age=>ctx.isPlayerEvading?.(age,a)});
        if(pound==='tell'){
          a.hx=dx;a.hz=dz;a.state='idle';a.mem.alert='chase';a.t=0;
          sfx?.('swell',Math.max(.3,1-d/20));say?.('It braces both legs. Back away from the impact!');
        }
        if(pound==='impact'||pound==='stagger'||pound==='evaded'){
          sfx?.('impact',Math.max(.25,1-d/16));
          if(!reduced)attackEffects.pound(a,ctx.elev?.(a.x,a.z)||0,env.wet);
          if(pound==='stagger')ctx.onPlayerStagger?.(a,{duration:POUND.stagger,kind:'bloater_pound'});
          if(pound==='evaded')ctx.onPlayerEvade?.(a);
        }
        if (a.specialMove?.kind==='pound') {
          anim='attack_primary';
        } else if (pound==='cancel'||pound==='done') {anim='idle';}
        else if (a.atkT > 0) {
          anim = a.atkClip;
          advanceSwing(a, prof, dt, ctx, 0.3, .2);
        } else if (a.state === 'notice') {
          if(tracked)a.timer-=dt; a.hx=a.mem.lastX-a.x;a.hz=a.mem.lastZ-a.z;anim='idle';
          a.mem.alert = 'notice';
          if(playerInSafe||a.mem.loseT>1.1){a.state='idle';a.mem.alert='idle';}
          else if (a.timer <= 0) { a.state = 'scream'; a.mem.alert = 'chase'; a.timer = 2.4; a.t = 0; a.screamed = false; }
        } else if (a.state === 'scream') {
          a.timer -= dt; anim = 'special';
          if (!a.screamed && a.timer < 1.8) {
            a.screamed = true; a.scream = prof.screamCooldown;
            alert(a, prof.screamRadius, ctx, env, safeZones);
            if (sfx) sfx('scream', Math.max(0.25, 1 - d / 40));
            if (say) say('Its ribs are splitting. Get behind something!');
            if (ctx.onScream) ctx.onScream(a);
          }
          if (a.timer <= 0) {
            burst(a);
            blood.spray(a,ctx.elev?.(a.x,a.z)||0,0,0,'burst',reduced);
            ctx.onBlast?.(a);
            if (!reduced) attackEffects.blast(a,ctx.elev?.(a.x,a.z) || 0);
            a.mesh.visible = a.sh.visible = false;
            details.pieces(a,ctx);
            sfx?.('impact',Math.max(.15,1-d/35));
            continue;
          }
        } else if (a.scream > 0 && d < prof.attackRange && a.cool <= 0 && !playerInSafe && clearContact(a, P, ctx)) {
          a.hx = dx; a.hz = dz;
          a.atkClip = pickAttack(a, prof);
          a.atkT = prof.attackDur; a.t = 0; anim = a.atkClip;
        } else if (tracked && a.scream <= 0) {
          a.state = 'notice'; a.mem.alert = 'notice'; a.timer = prof.tellSec;
          a.hx = a.mem.lastX-a.x; a.hz = a.mem.lastZ-a.z; anim = 'idle';
          if(d<16 && clearContact(a,P,ctx))doSight(a, prof, ctx);
          if (sfx) sfx('swell', Math.max(0.25, 1 - d / 30));
        } else if (tracked && d < 8 && a.scream > 0 && Math.hypot(a.x - a.homeX, a.z - a.homeZ) < 12) {
          const r = step(a, a.mem.lastX, a.mem.lastZ, prof.chaseSpeed, dt, ctx, stepOpts);
          anim = r > 0.05 ? 'walk' : 'idle';
        } else {
          anim = updatePatrol(a, prof, dt, ctx, stepOpts);
        }
      }

      // ---------- 7. Human-shaped Strayed; identity remains private ----------
      else if (prof.friendlyAtRange) {
        if (a.atkT > 0 && !prof.neverAttack && a.kind!=='infected_talk') {
          a.contactHostile=a.turned=true;
          anim = a.atkClip;
          advanceSwing(a, prof, dt, ctx, .25);
        } else {
          a.afflictedMind ??= createAfflictedMind(a.kind,{id:a.id});
          const sense=contactSense;
          const mind=stepAfflictedMind(a.afflictedMind,{
            actor:{x:a.x,z:a.z,homeX:a.homeX,homeZ:a.homeZ,health:a.hp,maxHealth:prof.hp,canWithdraw:true},
            player:{seen:sense.seen,heard:sense.heard,x:P.x,z:P.z,safe:playerInSafe,
              attacked:!!a.humanHitPending,threatening:false},
            contactMode, crowdDist:prof.crowdDist,attackRange:prof.attackRange,tellSec:prof.tellSec,
            calm:obsMood==='calm'
          },dt);
          a.humanHitPending=false;
          a.turned=!!(mind.hostile&&mind.target==='player');
          a.contactHostile=a.turned;
          a.contactWarning=mind.mode==='warn'&&mind.target==='player'&&a.kind!=='infected_talk';
          if(mind.face){a.hx=mind.face.x-a.x;a.hz=mind.face.z-a.z;}
          if(a.contactWarning){
            // A readable existing tell, no explanatory creature label.
            if(mind.cue){
              const vocal=hostileWindupCue(a.kind);
              if(vocal===undefined)playTellSfx(prof,d);
              else if(vocal&&d<26)sfx?.(vocal,Math.max(.12,Math.min(.72,1-d/26)));
            }
            anim=prof.noticeAnim||prof.tellAnim||'idle';
          }else if(mind.goal){
            const speed=mind.mode==='withdraw'?Math.max(3.2,prof.returnSpeed):prof.returnSpeed;
            const r=step(a,mind.goal.x,mind.goal.z,speed,dt,ctx,stepOpts);
            anim=r>.24?(prof.moveAnim||'walk'):'idle';
          }else if(a.turned&&sense.seen&&!playerInSafe){
            if(dt>0&&d<prof.attackRange&&a.cool<=0&&clearContact(a,P,ctx)){
              a.hx=dx;a.hz=dz;a.atkClip=pickAttack(a,prof);a.atkT=prof.attackDur;a.t=0;anim=a.atkClip;
            }else if(d>prof.attackRange-.12&&Math.hypot(P.x-a.homeX,P.z-a.homeZ)<prof.softLeash){
              const target=cooperativeApproach(a,factionActors,playerState,contactEnv)||P;
              const r=routedPursuit(a,target.x,target.z,Math.min(3.5,prof.chaseSpeed)*obsHaste,dt,ctx,stepOpts);
              anim=r>.22?(prof.chaseAnim||prof.moveAnim||'walk'):'idle';
            }else anim=prof.noticeAnim||'idle';
          }else{
            a.turned=false;
            const peaceful=!contactMode&&!sense.seen&&!sense.heard&&!a.humanHitPending;
            anim=(peaceful?dailyPatrol(a,prof,dt,ctx,stepOpts):null)??mind.anim??(peaceful?updatePatrol(a,prof,dt,ctx,stepOpts):'idle');
          }
        }
      }

      // ---------- 8. Shared E1 Alert-Ladder Husks (Skoth, Jawie, White, Disabled Blind/Deaf/Crippled, Oldbones) ----------
      else {
        if (a.atkT > 0) {
          anim = a.atkClip;
          if (!reduced && a.kind==='skoth' && a.atkT>.33 && a.atkT-dt<=.33) {
            attackEffects.rake(a,ctx.elev?.(a.x,a.z) || 0);
          }
          if (a.kind==='jawie' && a.atkT>.4 && a.atkT-dt<=.4) {
            if (!reduced) attackEffects.snap(a,ctx.elev?.(a.x,a.z) || 0);
            if (d<14) sfx?.('click',.8*(1-d/14));
          }
          advanceSwing(a, prof, dt, ctx, 0.26);
        } else {
          // Black rain 'calm' mood: Husks slow & pause looking up unless crowded
          const obsCalm = obsMood === 'calm' && d > 3.5;
          const sense = evaluateSenses({ world:ctx,
            actor: a, player: playerState, env, lights: ctx.lights, profile: prof,
            obsediaNotice: obsCalm ? 0.35 : obsNotice, lampMode,
          });
          // White holds back when player stands inside strong light (advances in darkness)
          const heldByLight = !!(prof.edgeOfLight && (pLit || pLightLv > 0.68 || lampMode === 'high') && d > 2.6);

          const tr = stepAlert(a.mem, sense, prof, dt, {
            actorX: a.x, actorZ: a.z, homeX: a.homeX, homeZ: a.homeZ,
            playerX: P.x, playerZ: P.z, safeZones,
            forceLost: false,
          });

          if(tr.alert!=='search') {a.mem.scanBase=null;a.mem.scanTime=0;}
          if (ctx.pursuit) {
            a.mem.alert = tr.alert = 'chase';
            const aim = pursuitAim(streets, a, P, d);
            tr.targetX = aim.x; tr.targetZ = aim.z;
          }
          if (tr.entered && tr.alert === 'notice') {
            // A heard footstep behind a building may turn an unseen Husk,
            // but cannot disclose its identity in the Drifter's logbook.
            if(d<16 && a.mem.seenNow)doSight(a,prof,ctx);
            playTellSfx(prof, d);
          }

          if (tr.alert === 'notice') {
            if(d<16 && a.mem.seenNow)doSight(a,prof,ctx);
            a.hx=tr.targetX-a.x;a.hz=tr.targetZ-a.z;
            anim = resolveClip(a.kind, prof.noticeAnim || 'idle');
          } else if (tr.alert === 'chase') {
            if(d<16 && a.mem.seenNow)doSight(a,prof,ctx);
            a.hx=ctx.pursuit||a.mem.seenNow?dx:tr.targetX-a.x;
            a.hz=ctx.pursuit||a.mem.seenNow?dz:tr.targetZ-a.z;
            let chew = false;
            if (!ctx.pursuit && a.kind === 'jawie' && a.cool <= 0 && a.mem.warned && !playerInSafe) {
              const dist = Math.hypot(a.hx,a.hz);
              if (dist > .05 && dist < prof.attackRange+1.1) {
                const props = [];
                const p = {x:a.x+a.hx/dist*prof.attackRange,z:a.z+a.hz/dist*prof.attackRange};
                // Jawie may bite an obstruction on its own remembered bearing,
                // not acquire the hidden Drifter through it.
                chew = clearContact(a,p,ctx,props) && props.length > 0;
              }
            }
            // Skoth: freezes when watched directly (±38° standard, ±52° High Beam)
            const exposed = d < 14.5 && clearContact(a, P, ctx, a.kind === 'jawie' ? [] : null);
            const frozen = exposed && !!(prof.freezeWhenFaced && d > 2.4 && playerFacingActor(P.x, P.z, playerState.hx, playerState.hz, a.x, a.z, lampCfg.skothFreezeCos));
            if (frozen) {
              watched = true;
              anim = 'idle';
            } else if (heldByLight) {
              // White waits crouched at the light's edge
              anim = resolveClip(a.kind, 'special');
            } else if (chew || (canCommitHuskSwing(a, ctx.pursuit) && exposed && d < prof.attackRange && a.cool <= 0 && !playerInSafe)) {
              // Offset the pack's wind-ups so a single dodge has value.
              if (ctx.pursuit && swingGap > 0) {
                anim = 'idle';
              } else {
                if (ctx.pursuit) swingGap = .55;
                if (ctx.pursuit || a.mem.seenNow) { a.hx = dx; a.hz = dz; }
                a.atkClip = pickAttack(a, prof);
                a.atkT = prof.attackDur; a.t = 0; anim = a.atkClip;
              }
            } else if (Math.hypot(tr.targetX-a.x,tr.targetZ-a.z)>1.65 || (ctx.pursuit && !exposed)) {
              let sp = ctx.pursuit ? pursuitSpeed(d, a.stride + a.t*1.7, P.sprintCapacity) : prof.chaseSpeed * (obsCalm ? 0.4 : obsHaste);
              // Jawie burst cadence: fast short bursts, brief pause to let player break sound
              if (prof.burstDur) {
                if (a.burstRest > 0) {
                  a.burstRest = Math.max(0, a.burstRest - dt);
                  sp *= 0.32;
                } else {
                  a.burstT += dt;
                  if (a.burstT >= prof.burstDur) { a.burstT = 0; a.burstRest = prof.restDur || 1.0; }
                }
              }
              const moveOpts = prof.edgeOfLight ? { ...stepOpts, avoidLight: true } : stepOpts;
              const cadence = a.trait && chaseCadence(a.trait,a.mem,dt,{
                distance:d,visible:a.mem.seenNow,attackRange:prof.attackRange,scripted:ctx.pursuit,calm:obsCalm,
              });
              const wanted = ctx.pursuit?{x:tr.targetX,z:tr.targetZ}:jawieApproach(a,{x:tr.targetX,z:tr.targetZ},activeActors,ctx,moveOpts);
              const aim = ctx.pursuit||obsCalm?wanted:pursuitLane(a,wanted,activeActors,prof.attackRange||1.4,dt);
              const r = cadence?.hold ? -1 : routedPursuit(a, aim.x, aim.z, sp * (cadence?.speedMul ?? 1), dt, ctx, moveOpts);
              anim = r < 0 ? resolveClip(a.kind, 'special') : resolveClip(a.kind, prof.chaseAnim || 'walk');
            }
          } else if (tr.alert === 'search') {
            const r = sweep(a,tr,prof,dt,ctx,stepOpts);
            if (r > 0.7) {
              anim = resolveClip(a.kind, prof.moveAnim || 'walk');
            } else {
              // Sweeping gaze at last known spot
              trackHeading(a,dt);
              anim = resolveClip(a.kind, prof.noticeAnim === 'special' ? 'special' : 'idle');
            }
          } else if (tr.alert === 'return') {
            const r = routedPursuit(a, a.homeX, a.homeZ, prof.returnSpeed, dt, ctx, stepOpts);
            anim = r > 0.6 ? resolveClip(a.kind, prof.moveAnim || 'walk') : 'idle';
          } else {
            anim = resolveClip(a.kind, updatePatrol(a, prof, dt, ctx, stepOpts));
          }
        }
      }

      const factionVelocity=Math.hypot(a.x-fromX,a.z-fromZ)/Math.max(.001,dt);
      a.factionMoving=factionVelocity>.12;a.factionRunning=factionVelocity>2.7;
      if (a.motion && !a.resting) a.motion.beat = null;
      a.mesh.visible = vis;
      a.sh.visible = vis && showShadow;
      if(!a.developerSpawned&&prof.friendlyAtRange&&contactSense&&mapId===2&&!view&&!ctx.pursuit&&!ctx.treeLine) {
        const visible=vis&&clearContact(P,a,ctx);
        const roleEligible=a.kind==='infected_trick'||a.kind==='infected_talk';
        const eligible=roleEligible&&visible&&contactSense.seen&&!playerInSafe&&obsMood!=='calm'&&
          !a.stun&&!a.retreat&&!actualHuskThreat&&!factionDirective&&!a.contactHostile&&!a.contactWarning&&!a.atkT&&a.afflictedMind?.mode!=='withdraw';
        contactCandidates.push({actorId:a.id,kind:a.kind,x:a.x,z:a.z,hx:a.hx,hz:a.hz,
          visible,seenPlayer:contactSense.seen&&visible,heardPlayer:contactSense.heard,
          actualHuskThreat,eligible,contactHostile:!!a.contactHostile,
          contactWarning:!!a.contactWarning,attacking:!!a.atkT,stunned:!!a.stun,
          withdrawing:a.afflictedMind?.mode==='withdraw'||factionDirective?.mode==='withdraw'});
      }
      if (!vis) continue;

      const clipKey = resolveClip(a.kind, anim);
      const clip = pack.frames[clipKey] || pack.frames.idle;
      if (!clip) continue;
      let dIdx = dir8(a.hx, a.hz);
      const walking = clipKey === 'walk' || clipKey === 'run';
      if (a.motion) {
        if (walking) dIdx = walkDirection(a.motion,dIdx,dt);
        else a.motion.row=null;
      }
      const row = clip.rows[dIdx];
      let fi = Math.floor(a.t * clip.fps) % row.length;
      if (a.motion) {
        if (watched) fi = 2;
        else if (clipKey === 'idle' && a.motion.beat) fi = a.motion.pose;
        else if (walking) {
          const distance = Math.hypot(a.x - fromX, a.z - fromZ);
          const stride = a.kind==='bloater' ? .94 : a.kind==='jawie' ? 1.62 : 1.42;
          fi = gaitFrame(a.motion, distance, dt, clip, stride);
          if (!reduced) yOffset += .035 * Math.sin(a.motion.foot * Math.PI * 2)**2;
        }
      }
      if(a.kind==='glowbub'&&walking)fi=glowGaitFrame(a,Math.hypot(a.x-fromX,a.z-fromZ),dt,clip);
      if(a.specialMove?.kind==='pound'&&clipKey==='attack_primary')fi=Math.min(row.length-1,poundPose(a.specialMove,reduced).frame);
      if(a.kind==='glowbub'&&clipKey==='lash')fi=glowLashFrame(a.specialMove,row.length);
      if(a.specialMove?.kind==='desperate'&&clipKey==='attack_primary')fi=Math.min(row.length-1,Math.floor((1-a.specialMove.left/DESPERATION.slice)*row.length));
      if (a.jaw) a.jaw.visible = false;
      if (a.kind === 'jawie' && clipKey.startsWith('attack')) {
        const left=a.factionSwing?.left??a.atkT;
        const elapsed = prof.attackDur - left;
        fi = Math.min(row.length-1,Math.floor(elapsed / prof.attackDur * row.length));
        const extension = Math.max(0,Math.min(1,(elapsed-.32)/.26,left/.21));
        if (extension > 0) details.jaw(a,dIdx,fi,extension);
      }
      const tex = row[fi];
      if (a.mat.map !== tex) {
        if (!a.mat.map) a.mat.needsUpdate = true;
        a.mat.map = a.mat.emissiveMap = tex;
      }

      // Atmospheric tint + thunder flash silhouette lift + crisp white hit-flash on crowbar strike
      const flashLift = env.flash * 0.55;
      if (a.flash > 0) {
        a.mat.color.setRGB(1.4, 1.32, 1.25);
        a.mat.emissive.setHex(0x6a5c52);
        a.mat.emissiveIntensity = 0.85;
      } else if (a.kind === 'noire') {
        a.mat.color.setRGB(tone * 0.62 + flashLift, tone * 0.64 + flashLift, tone * 0.72 + flashLift);
        a.mat.emissive.setHex(0x07080c);
        a.mat.emissiveIntensity = 0.5;
      } else if (a.kind === 'ghuul_specimen_b') {
        a.mat.color.setRGB(tone * 0.88 + flashLift, tone * 0.90 + flashLift, tone * 0.98 + flashLift);
        a.mat.emissive.setHex(0x282d38);
        a.mat.emissiveIntensity = 0.55;
      } else if (a.kind === 'aquatic') {
        a.mat.color.setRGB(tone * 0.72 + flashLift, tone * 0.80 + flashLift, tone * 0.88 + flashLift);
        a.mat.emissive.setHex(0x14202b);
        a.mat.emissiveIntensity = 0.48;
      } else if (prof.category==='husk') {
        a.mat.color.setRGB(tone + flashLift,tone*.98 + flashLift,tone*.96 + flashLift);
        a.mat.emissive.setHex(0x1c1814);
        a.mat.emissiveIntensity = .6;
      } else {
        a.mat.color.setRGB(tone * 0.96 + flashLift, tone * 0.98 + flashLift, tone * 1.02 + flashLift);
        a.mat.emissive.setHex(0x252a32);
        a.mat.emissiveIntensity = 0.62 * Math.max(0.75, tone);
      }

      if (a.variant && !a.flash) {
        a.mat.color.r *= .78; a.mat.color.g *= 1.15; a.mat.color.b *= 1.04;
        a.mat.emissive.setHex(0x234237);
      }
      const elev = ctx.elev ? ctx.elev(a.x, a.z) : 0;
      if (a.jolt > 0) {
        a.jolt = Math.max(0, a.jolt - dt);
        const k = a.jolt / COMBAT_FEEL.joltDur;
        const w = Math.sin(k * Math.PI);
        a.mesh.scale.set(1 + w * 0.22, 1 - w * 0.16, 1);
      } else if (a.mesh.scale.x !== 1 || a.mesh.scale.y !== 1) {
        a.mesh.scale.set(1, 1, 1);
      }
      if (a.kind === 'bloater' && !a.jolt) {
        const swell = a.state === 'scream' ? Math.max(0,1-a.timer/2.4) : 0;
        const growth = a.growth || 0;
        const m=a.specialMove?.kind==='pound'?a.specialMove:null;
        const crouch=m?poundPose(m,reduced).compress:0;
        a.mesh.scale.set((a.variant ? 1.16 : 1) + .38*swell - .38*growth+crouch*.5,
          (a.variant ? .87 : 1) + .12*swell - .65*growth-crouch,1);
        yOffset += (a.mesh.scale.y-1)*a.h*.5;
      }
      if(a.kind==='glowbub'){
        const scale=glowSpriteScale(clip);
        a.mesh.scale.x*=scale.x;a.mesh.scale.y*=scale.y;
      }
      a.mesh.position.set(a.x, elev + a.h * 0.5 + yOffset, a.z);
      if (ctx.quat) a.mesh.quaternion.copy(ctx.quat);
      spriteLight(T,a,ctx,elev,showShadow);

      if (showShadow) {
        const sx = a.sh.scale.x;
        if (sx > 1.01) {
          const l = (sx - 1) * 0.95, an = a.sh.rotation.z;
          a.sh.position.set(a.x + Math.cos(an) * l, elev + 0.04, a.z - Math.sin(an) * l);
        } else {
          a.sh.position.set(a.x, elev + 0.04, a.z);
        }
      }
    }
  }

  function hitMsg(kind, hasCrowbar) {
    if (activeMap === pursuitKey) return 'Keep moving. Head for the trees!';
    const p = ENEMY_PROFILES[kind];
    // Talk is never an attacker; defensive stale state must not describe
    // a hit that cannot occur. Human predator copy only plays on contact.
    if(kind==='infected_talk')return 'Step back and give them room.';
    if (p && p.hitMsg && kind !== 'skoth') return p.hitMsg;
    return hasCrowbar
      ? 'It lunges — press Space to swing the crowbar!'
      : 'It lunges at you! Run, sneak (C), or find a weapon in the utility shed.';
  }

  return {
    update,
    spawnDeveloper,clearDeveloper,get developerKinds(){return DEVELOPER_ENEMY_KINDS;},get developerCount(){return developerActors.size;},get developerCap(){return DEVELOPER_ENEMY_LIMIT;},
    onPlayerSwing,
    contactFX:attackEffects.contact,
    nearestTo, distract,
    get tracks(){return tracks.filter(q=>q.map===activeMap);},
    hideAll,
    alert,
    hitMsg,
    get blackout() { return blackout; },
    get actors() { return list; },
    get contactCandidates(){return contactCandidates;},
    get loadedKinds() { return Object.keys(loaded); },
    get activeMap() { return activeMap; },
  };
}
