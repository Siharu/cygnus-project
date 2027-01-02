import { heardEstimate } from './enemy_individual.js';
import { clearContact } from './enemy_contact.js';
// ===== CYGNUS — SHARED ENEMY SENSES, MEMORY & SAFE-ZONE GEOMETRY (E1) =====
// Pure ES module (no Three.js / DOM) so every rule is unit-testable in Node.
// Reads ENV contract fields when available, falling back to WX / TOD / flat ctx fields.

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);

// Local adapter for the ENV contract (ATMOSPHERE_PLAN section 3.1).
// Works identically before and after src/env/env.js lands on integration/wave2-merge.
export function readEnv(ctx = {}) {
  const e = ctx.env || null;
  const wx = e?.wx || ctx.WX || null;
  const windObj = e?.wind || null;
  const key = e?.key || null;
  const tod = ctx.TOD || null;

  const rain = clamp01(wx?.rain ?? ctx.rain ?? 0);
  const wet = clamp01(wx?.wet ?? ctx.wet ?? rain);
  const black = clamp01(wx?.black ?? ctx.WX?.black ?? ctx.black ?? 0);
  const fogRaw = wx?.fog ?? (ctx.WX ? Math.max(0, (ctx.WX.fogM ?? 1) - 1) : (ctx.fog ?? 0));
  const fog = clamp01(fogRaw);
  const mist = clamp01(wx?.mist ?? (ctx.WX ? Math.max(0, (ctx.WX.mist ?? 1) - 1) : 0));
  const storm = clamp01(wx?.storm ?? (wx?.name === 'storm' ? 1 : Math.max(0, rain - 0.6) * 2.5));
  const flash = clamp01(wx?.flash ?? ctx.WX?.flash ?? ctx.flash ?? 0);
  const lightning = clamp01(wx?.lightning ?? flash);

  const windSpeed = Math.max(0, windObj?.speed ?? ctx.WX?.windNow ?? ctx.WX?.wind ?? ctx.wind ?? 1);
  const gust = clamp01(windObj?.gust ?? Math.max(0, (windSpeed - 1.5) / 2.5));

  const daylight = clamp01(
    ctx.daylight !== undefined ? ctx.daylight
      : tod?.daylight !== undefined ? tod.daylight
      : key?.body === 'sun' ? clamp01(key.intensity ?? 0.8) : 0
  );
  const lampFactor = clamp01(
    ctx.lampFactor !== undefined ? ctx.lampFactor
      : tod?.lampFactor !== undefined ? tod.lampFactor
      : 1 - daylight * 0.85
  );
  const night = daylight < 0.4;
  const dusk = daylight < 0.65;
  const weatherName = wx?.name || (black > 0.3 ? 'black' : storm > 0.6 ? 'storm' : rain > 0.2 ? 'rain' : 'clear');

  return {
    rain, wet, black, fog, mist, storm, flash, lightning,
    windSpeed, gust, daylight, lampFactor, night, dusk, weatherName,
  };
}

// ---------- Light queries ----------
// Is (x, z) inside a working lamp pool? Kept compatible with legacy enemies.js API.
export function litAt(x, z, lights, lampFactor = 1, r = 4.6) {
  if (!lights || lampFactor < 0.25) return false;
  const r2 = r * r;
  for (const l of lights) {
    const effI = (l.I ?? 1) * (l.dyn ? (l.cur ?? 1) : (l.fm ?? 1));
    if (effI < 0.5) continue;
    const dx = l.x - x, dz = l.z - z;
    if (dx * dx + dz * dz < r2 && (!l.occlusion?.visible || l.occlusion.visible(x,z,1.2))) return true;
  }
  return false;
}

// Continuous illumination 0..1 at (x, z) from daylight and working lamps.
export function lightLevelAt(x, z, lights, lampFactor = 1, daylight = 0) {
  let lv = clamp01(daylight * 0.95);
  if (!lights || lampFactor < 0.15) return lv;
  for (const l of lights) {
    const effI = (l.I ?? 1) * (l.dyn ? (l.cur ?? 1) : (l.fm ?? 1)) * lampFactor;
    if (effI < 0.2) continue;
    const R = Math.max(4.5, l.R ?? 14);
    const d = Math.hypot(l.x - x, l.z - z);
    if (d >= R || (l.occlusion?.visible && !l.occlusion.visible(x,z,1.2))) continue;
    const f = 1 - d / R;
    lv = Math.max(lv, clamp01(effI * f * (0.45 + 0.55 * f)));
  }
  return lv;
}

// Query the biggest usable light source near (x, z) (used by Glowbub to anchor & re-anchor).
// Returns { light, x, z, dist, strength } or null when no usable big light exists within maxDist.
export function biggestLightNear(x, z, lights, lampFactor = 1, maxDist = 26, minStrength = 0.35) {
  if (!lights || !lights.length || lampFactor < 0.25) return null;
  let best = null, bestScore = 0;
  for (const l of lights) {
    const effI = (l.I ?? 1) * (l.dyn ? (l.cur ?? 1) : (l.fm ?? 1)) * lampFactor;
    if (effI < 0.45) continue;
    const dist = Math.hypot(l.x - x, l.z - z);
    const reach = Math.min(maxDist, Math.max(10, (l.R ?? 15) * 1.45));
    if (dist > reach || (l.occlusion?.visible && !l.occlusion.visible(x,z,1.2))) continue;
    // Bigger lights (higher I and R) win; proximity breaks ties smoothly.
    const strength = effI * (1 - (dist / (reach * 1.15)));
    if (strength < minStrength) continue;
    const score = effI * (1 + (l.R ?? 14) / 24) / (1 + dist * 0.08);
    if (score > bestScore) {
      bestScore = score;
      best = { light: l, x: l.x, z: l.z, dist, strength, intensity: effI };
    }
  }
  return best;
}

// ---------- Safe-zone polygon geometry ----------
// Standard ray-casting point-in-polygon for XZ polygons: [[x0, z0], [x1, z1], ...]
export function pointInPoly(x, z, poly) {
  if (!poly || poly.length < 3) return false;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], zi = poly[i][1];
    const xj = poly[j][0], zj = poly[j][1];
    // Fence lines and corners belong to the safe side, including east and south edges.
    if ((x - xi) * (zj - zi) === (z - zi) * (xj - xi)
      && (x - xi) * (x - xj) <= 0 && (z - zi) * (z - zj) <= 0) return true;
    const intersect = ((zi > z) !== (zj > z)) && (x < ((xj - xi) * (z - zi)) / (zj - zi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

export function inSafeZones(x, z, safeZones) {
  if (!safeZones || !safeZones.length) return false;
  for (const poly of safeZones) {
    if (pointInPoly(x, z, poly)) return true;
  }
  return false;
}

// Project (x, z) onto the nearest edge outside a polygon, pushed outward by margin.
function nearestEdgePoint(x, z, poly) {
  let bestX = x, bestZ = z, bestD2 = Infinity;
  let outNx = 0, outNz = 1, area = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, az] = poly[j], [bx, bz] = poly[i];
    area += ax * bz - bx * az;
    const dx = bx - ax, dz = bz - az;
    const l2 = dx * dx + dz * dz;
    if (l2 < 1e-8) continue;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
    const px = ax + dx * t, pz = az + dz * t;
    const ex = x - px, ez = z - pz;
    const d2 = ex * ex + ez * ez;
    if (d2 >= bestD2) continue;
    bestD2 = d2;
    bestX = px; bestZ = pz;
    const len = Math.sqrt(l2);
    outNx = dz / len;
    outNz = -dx / len;
    if (t === 0 || t === 1) {
      // At a concave corner, a single edge normal lands ON the other
      // fence. Move along the bisector so the whole margin stays outside.
      const [qx, qz] = poly[t === 0 ? (j + poly.length - 1) % poly.length : (i + 1) % poly.length];
      const scale = (t === 0 ? -1 : 1) / (Math.hypot(qx - px, qz - pz) || 1);
      outNx += (qz - pz) * scale;
      outNz -= (qx - px) * scale;
      const n = Math.hypot(outNx, outNz) || 1;
      outNx /= n; outNz /= n;
    }
  }
  if (area < 0) { outNx *= -1; outNz *= -1; }
  return { x: bestX, z: bestZ, nx: outNx, nz: outNz };
}

export function clampOutsideSafeZones(x, z, safeZones, margin = 0.65) {
  if (!safeZones || !safeZones.length) return { x, z, clamped: false };
  let cx = x, cz = z, clamped = false;
  for (let pass = 0; pass < 2; pass++) {
    let hit = false;
    for (const poly of safeZones) {
      if (!pointInPoly(cx, cz, poly)) continue;
      const e = nearestEdgePoint(cx, cz, poly);
      cx = e.x + e.nx * margin;
      cz = e.z + e.nz * margin;
      clamped = true;
      hit = true;
    }
    if (!hit) break;
  }
  return { x: cx, z: cz, clamped };
}

// ---------- Hearing & Sight senses ----------
const SURFACE_NOISE = Object.freeze({grass:.75,earth:.88,gravel:1.25,rock:1.10,wet:1.25,water:1.3,wood:1.12,metal:1.25});
// Hearing radius (story doc section 17):
//   run 10 m, walk 5 m, sneak 2 m; rain halves it; wind gusts and thunder further mask footsteps.
//   Standing still makes 0 footstep noise (but remains visible inside sight cones).
export function hearR(base = { run: 10, walk: 5, sneak: 2 }, opts = {}) {
  const { moving = false, run = false, sneak = false, rain = 0, wind = 0, thunder = 0,
    surface = '', noise = 0, muffled = false } = opts;
  const footsteps = moving ? (sneak ? (base.sneak ?? 2) : run ? (base.run ?? 10) : (base.walk ?? 5)) : 0;
  // Rolling and a swing are audible even if standing in place; deaf species
  // keep all-zero hearing profiles. Soft earth is quieter than gravel/water.
  const action = (base.run ?? 10) * clamp01(noise);
  const floor = SURFACE_NOISE[surface] ?? 1;
  const r = Math.max(footsteps * floor, action);
  if (r <= 0) return 0;
  const rainMul = 1 - 0.5 * clamp01(rain); // doc: rain halves hearing
  const windExtra = Math.max(0, wind - 1);
  const windMul = Math.max(0.55, 1 / (1 + windExtra * 0.22));
  const thunderMul = thunder > 0.25 ? (1 - 0.45 * clamp01(thunder)) : 1;
  return r * rainMul * windMul * thunderMul * (muffled ? .60 : 1);
}

// Effective sight range modulated by daylight, fog, mist, rain, black rain, lamp light and lightning flash.
export function sightRange(baseRange, env = {}, opts = {}) {
  if (!baseRange || baseRange <= 0) return 0;
  const { daylight = 0, fog = 0, mist = 0, rain = 0, black = 0, flash = 0 } = env;
  const { playerLit = false, nightVision = 0.45 } = opts;
  // Night trims sight unless the target is lit by a lamp or creature sees well in the dark.
  const lightVisibility = playerLit
    ? Math.max(0.95, 0.75 + daylight * 0.35)
    : (nightVision + (1 - nightVision) * clamp01(daylight));
  const weatherMul = (1 - 0.28 * clamp01(fog))
    * (1 - 0.16 * clamp01(mist))
    * (1 - 0.22 * clamp01(rain))
    * (1 - 0.30 * clamp01(black));
  const flashBoost = flash > 0.35 ? (1 + 0.35 * clamp01(flash)) : 1;
  return Math.max(0, baseRange * lightVisibility * weatherMul * flashBoost);
}

// Sight cone test: standing still is NOT invisible when inside the cone!
export function inSightCone(ax, az, hx, hz, px, pz, range, halfAngleRad = 1.05, close360 = 2.0) {
  if (range <= 0) return { seen: false, dist: Infinity, cosAngle: -1 };
  const dx = px - ax, dz = pz - az;
  const dist = Math.hypot(dx, dz);
  if (dist > range) return { seen: false, dist, cosAngle: -1 };
  if (dist <= close360 || dist < 1e-4) return { seen: true, dist, cosAngle: 1 };
  const hl = Math.hypot(hx, hz) || 1;
  const cosAngle = (dx * hx + dz * hz) / (dist * hl);
  return { seen: cosAngle >= Math.cos(halfAngleRad), dist, cosAngle };
}

// Is the player currently facing toward the actor? (Used by Skoth freeze-when-faced: ±38° -> cos 0.788)
export function playerFacingActor(px, pz, phx, phz, ax, az, cosThresh = 0.788) {
  const dx = ax - px, dz = az - pz;
  const distSq = dx * dx + dz * dz;
  if (distSq < 1e-8) return true;
  const plSq = phx * phx + phz * phz;
  if (plSq < 1e-8) return false;
  return ((dx * phx + dz * phz) / Math.sqrt(distSq * plSq)) >= cosThresh;
}

// Combined sense evaluation for one actor against the player.
// Hysteresis: when already chasing, effective sight & hearing expand by `hysteresisMul` (default 1.6x).
export function evaluateSenses({ actor, player, env, lights, profile, world, obsediaNotice = 1, lampMode = 'low' }) {
  const chasing = (actor.mem?.alert ?? actor.alert) === 'chase';
  const hyst = chasing ? (profile.hysteresisMul ?? 1.6) : 1.0;
  const mul = hyst * Math.max(0.5, obsediaNotice);
  const darkness = 1 - clamp01(env.daylight ?? 0);
  const worldLit = litAt(player.x, player.z, lights, env.lampFactor ?? 1)
    || lightLevelAt(player.x, player.z, lights, env.lampFactor ?? 1, env.daylight ?? 0) > 0.55;
  // Turning the field lamp off does not make daylight or an existing street
  // lamp disappear. Its conspicuity is chiefly a consequence of darkness.
  const playerLit = lampMode === 'high' || worldLit;
  const lampDetectMul = lampMode === 'high' ? 1 + .35 * darkness
    : lampMode === 'off' && !worldLit ? 1 - .30 * darkness : 1;
  const stance = player.sneak ? .78 : 1;

  const sBase = profile.sight ?? 0;
  const close = chasing ? 3.5 : (profile.close360 ?? 2.2);
  const sRange = sBase > 0
    ? Math.max(Math.min(sBase, close), sightRange(sBase, env, { playerLit, nightVision: profile.nightVision ?? 0.5 }) * mul * lampDetectMul * stance)
    : 0;
  const cone = inSightCone(
    actor.x, actor.z, actor.hx, actor.hz,
    player.x, player.z, sRange,
    chasing ? Math.min(Math.PI, (profile.fovHalf ?? 1.05) * 1.35) : (profile.fovHalf ?? 1.05),
    close
  );

  const hBase = profile.hear || { run: 10, walk: 5, sneak: 2 };
  const rawHearing = hearR(hBase, {
    moving: !!player.moving,
    run: !!player.run,
    sneak: !!player.sneak,
    rain: env.rain,
    wind: env.windSpeed,
    thunder: env.flash,
    surface: player.surface,
    noise: player.noise,
  }) * mul;
  const dist = Math.hypot(player.x - actor.x, player.z - actor.z);
  // Skip collision geometry when neither a cone nor a noise can reach the
  // Drifter (the large city may have hundreds of footprints).
  const cover = (cone.seen || (rawHearing > 0 && dist <= rawHearing)) && !clearContact(actor, player, world);
  const hRange = rawHearing * (cover ? .60 : 1);
  const heard = hRange > 0 && dist <= hRange;
  const seen = cone.seen && !cover;
  // Weak glimpses and distant noises take longer to confirm than a clear
  // target. Close sight still gives the normal full warning, never shorter.
  const visual = seen ? (dist <= close ? 1 : .50 + .50 * clamp01(1 - dist / sRange)) : 0;
  const audible = heard ? .42 + .58 * clamp01(1 - dist / hRange) : 0;

  return {
    seen,
    heard,
    sensed: seen || heard,
    dist,
    sightRange: sRange,
    hearRange: hRange,
    playerLit,
    confidence: Math.max(visual, audible),
    covered: cover,
  };
}

// ---------- Shared Alert Ladder & Memory ----------
// States: 'idle' -> 'notice' (>= 1.5s tell) -> 'chase' -> 'search' (~8s at last known pos) -> 'return'
export function createMemory(homeX = 0, homeZ = 0, temperament = null) {
  return {
    alert: 'idle',
    temperament,
    seenNow: false,
    heardNow: false,
    visualWarned: false,
    heardOnlyChase: false,
    visualTellT: 0,
    evidence: 'none',
    noiseT: 0,
    noiseSerial: 0,
    noisePoint: {x:homeX,z:homeZ},
    cadence: {clock:0,hold:false,speedMul:1},
    noticeT: 0,
    warned: false,
    loseT: 0,
    searchT: 0,
    searchPhase: 0,
    lingerNoLosT: 0,
    lastX: homeX,
    lastZ: homeZ,
    hasLast: false,
    sweeps: null,
    sweepIdx: 0,
  };
}

// Sight records the actual visible point. Sound alone updates a fallible
// bearing at listening intervals, not the Drifter's exact position every
// tick. Old callsites that only supplied "sensed" remain compatible.
export function rememberEvidence(mem,sense,dt,{
 actorX,actorZ,playerX,playerZ,safeZones=null,forceLost=false,
}={}){
 const eligible=!forceLost&&!inSafeZones(playerX,playerZ,safeZones)&&!!sense?.sensed;
 const wasSeen=!!mem.seenNow,wasHeard=!!mem.heardNow;
 mem.seenNow=eligible&&(!!sense.seen||!!sense.forcedTracking||(sense.seen===undefined&&sense.heard===undefined));
 mem.heardNow=eligible&&!!sense.heard;
 mem.noiseT=Math.max(0,(mem.noiseT||0)-Math.max(0,Number.isFinite(dt)?dt:0));
 if(mem.seenNow){
  const safe=clampOutsideSafeZones(playerX,playerZ,safeZones,.85);
  mem.lastX=safe.x;mem.lastZ=safe.z;mem.hasLast=true;mem.evidence=sense.forcedTracking?'tether':'sight';
  // Hold a previously visible point briefly if the victim ducks behind
  // cover but their footsteps continue. Hearing doesn't snap it elsewhere.
  mem.noiseT=.34;
 }else if(mem.heardNow){
  if(!wasHeard&&!wasSeen)mem.noiseT=0;
  if(mem.noiseT<=0||!mem.hasLast){
   const tr=mem.temperament,seq=mem.noiseSerial=(mem.noiseSerial||0)+1;
   const p=heardEstimate(tr,seq,actorX,actorZ,playerX,playerZ,sense.confidence??.65,!!sense.covered,mem.noisePoint||(mem.noisePoint={}));
   const safe=clampOutsideSafeZones(p.x,p.z,safeZones,.85);
   mem.lastX=safe.x;mem.lastZ=safe.z;mem.hasLast=true;mem.evidence='hearing';
   mem.noiseT=tr?.listenEvery??.88;
  }
 }else{
  // No fresh evidence: retain the last observation, never update it to
  // the actual player position as the victim walks away.
 }
 return mem;
}

// Build a widening 3-point search arc around (lx, lz) respecting safe zones.
export function buildSearchArc(lx, lz, hx, hz, safeZones, temperament=null) {
  const baseAng = Math.atan2(hz || 1, hx || 0)+(temperament?.searchAngle??0);
  const side=temperament?.side??1,spread=temperament?.patience??1;
  const offsets = [
    [0, 0],
    [Math.cos(baseAng + 0.7*side) * 2.6*spread, Math.sin(baseAng + 0.7*side) * 2.6*spread],
    [Math.cos(baseAng - 0.8*side) * 3.8*spread, Math.sin(baseAng - 0.8*side) * 3.8*spread],
    [Math.cos(baseAng + 0.15*side) * 4.6*spread, Math.sin(baseAng + 0.15*side) * 4.6*spread],
  ];
  return offsets.map(([ox, oz]) => {
    const c = clampOutsideSafeZones(lx + ox, lz + oz, safeZones, 0.9);
    return [c.x, c.z];
  });
}

function resetNotice(mem,tellSec){
 mem.alert='notice';mem.noticeT=tellSec;mem.warned=false;mem.loseT=0;
 mem.visualTellT=0;mem.visualWarned=false;mem.heardOnlyChase=false;
}

// Advance the shared alert ladder for one tick.
// Returns { alert, prevAlert, entered, targetX, targetZ, tellProgress }.
export function stepAlert(mem, sense, profile, dt, {
  actorX, actorZ, homeX, homeZ, playerX, playerZ, safeZones = null, forceLost = false,
} = {}) {
  const prevAlert = mem.alert;
  const tellSec = Math.max(1.5, profile.tellSec ?? 1.6);   // fairness guarantee: >= 1.5s tell before chase/harm
  const loseSightSec = profile.loseSightSec ?? 1.8;
  const searchSec = profile.searchSec ?? 8.0;
  const softLeash = profile.softLeash ?? 38;
  const hardLeash = Number.isFinite(softLeash) ? softLeash * 1.45 : Infinity;

  const playerInSafe = inSafeZones(playerX, playerZ, safeZones);
  const sensed = !forceLost && !playerInSafe && !!sense.sensed;
  rememberEvidence(mem,sense,dt,{actorX,actorZ,playerX,playerZ,safeZones,forceLost});
  // A sighted hunter may investigate audible danger, but hearing-only
  // suspicion cannot grant immediate melee on first rounding a corner.
  // A truly blind species gets the complete audible tell instead.
  const requiresVisual=(profile.sight??0)>0;
  const needsVisualTell=requiresVisual&&mem.seenNow&&!!mem.heardOnlyChase&&!mem.visualWarned;

  // Menace Pacing Valve (anti-camping): if an active hunter lingers within 12 m without visual confirmation
  // for 10.0 s, force a retreat so tight interiors never stalemate at doorways.
  const dPlayerSq = (playerX - actorX) * (playerX - actorX) + (playerZ - actorZ) * (playerZ - actorZ);
  if ((mem.alert === 'chase' || mem.alert === 'search') && !(requiresVisual ? mem.seenNow : mem.heardNow) && dPlayerSq <= 144) {
    mem.lingerNoLosT = (mem.lingerNoLosT || 0) + dt;
    if (mem.lingerNoLosT >= 10.0) {
      mem.lingerNoLosT = 0;
      mem.alert = 'return';
      mem.sweeps = null;
      return { alert: 'return', prevAlert, entered: prevAlert !== 'return', targetX: homeX, targetZ: homeZ, tellProgress: 0 };
    }
  } else {
    mem.lingerNoLosT = 0;
  }


  const homeDist = Math.hypot(actorX - homeX, actorZ - homeZ);

  if (mem.alert === 'idle' || mem.alert === 'return') {
    if (sensed) {
      resetNotice(mem,tellSec);
    } else if (mem.alert === 'return' && homeDist < 0.9) {
      mem.alert = 'idle';
    }
  } else if (mem.alert === 'notice') {
    if (playerInSafe || forceLost) {
      mem.alert = mem.hasLast ? 'search' : 'return';
      mem.searchT = Math.min(3.5, searchSec * 0.45);
      mem.sweeps = buildSearchArc(mem.lastX, mem.lastZ, mem.lastX - actorX, mem.lastZ - actorZ, safeZones, mem.temperament);
      mem.sweepIdx = 0;
    } else if (!sensed) {
      mem.loseT += dt;
      // Evidence does not accumulate while the Drifter is behind cover.
      // Brief breaks decay suspicion; a longer break becomes a local search.
      if(requiresVisual||mem.loseT>.65)mem.noticeT = Math.min(tellSec, mem.noticeT + dt);
      if (mem.loseT > 1.1) {
        // Player slipped away before tell completed -> inspect last known point briefly instead of snapping to chase
        mem.alert = 'search';
        mem.searchT = Math.min(4.5, searchSec * 0.55);
        mem.sweeps = buildSearchArc(mem.lastX, mem.lastZ, mem.lastX - actorX, mem.lastZ - actorZ, safeZones, mem.temperament);
        mem.sweepIdx = 0;
      }
    } else {
      mem.loseT = 0;
      mem.noticeT = Math.max(0, mem.noticeT - dt * Math.max(.35, clamp01(sense.confidence ?? 1)));
      if(mem.seenNow){
        mem.visualTellT=(mem.visualTellT||0)+dt;
        if(mem.visualTellT>=1.5)mem.visualWarned=true;
        else if(requiresVisual)mem.noticeT=Math.max(mem.noticeT,1.5-mem.visualTellT);
      }
      if (mem.noticeT <= 0) {
        mem.alert = 'chase';
        mem.warned = true;
        mem.heardOnlyChase=requiresVisual&&!mem.visualWarned;
        mem.loseT = 0;
      }
    }
  } else if (mem.alert === 'chase') {
    if (playerInSafe || forceLost || homeDist > hardLeash) {
      // Safe zone edge or hard leash reached: search at boundary / last known spot, then go home
      mem.alert = 'search';
      mem.searchT = playerInSafe ? Math.min(3.0, searchSec * 0.4) : searchSec;
      mem.sweeps = buildSearchArc(mem.lastX, mem.lastZ, mem.lastX - actorX, mem.lastZ - actorZ, safeZones, mem.temperament);
      mem.sweepIdx = 0;
      mem.loseT = 0;
    } else if (sensed) {
      if(needsVisualTell)resetNotice(mem,tellSec);
      else mem.loseT = 0;
    } else {
      // Soft leash: if dragged past softLeash and sight breaks, drop to search faster; otherwise wait loseSightSec
      const dropDelay = homeDist > softLeash ? Math.min(0.6, loseSightSec) : loseSightSec;
      mem.loseT += dt;
      if (mem.loseT >= dropDelay) {
        mem.alert = 'search';
        mem.searchT = searchSec;
        mem.sweeps = buildSearchArc(mem.lastX, mem.lastZ, mem.lastX - actorX, mem.lastZ - actorZ, safeZones, mem.temperament);
        mem.sweepIdx = 0;
        mem.loseT = 0;
      }
    }
  } else if (mem.alert === 'search') {
    if (sensed) {
      // Only skip the tell after a chase. A scream may alert an idle actor
      // and a player may have slipped away before the first tell finished.
      if(mem.warned&&!needsVisualTell){mem.alert='chase';mem.loseT=0;}
      else resetNotice(mem,tellSec);
      mem.sweeps = null;
    } else {
      mem.searchT = Math.max(0, mem.searchT - dt);
      mem.searchPhase += dt;
      if (mem.sweeps && mem.sweepIdx < mem.sweeps.length) {
        const wp = mem.sweeps[mem.sweepIdx];
        if (Math.hypot(wp[0] - actorX, wp[1] - actorZ) < 0.85) {
          mem.sweepIdx = (mem.sweepIdx + 1) % mem.sweeps.length;
        }
      }
      if (mem.searchT <= 0) {
        mem.alert = 'return';
        mem.warned = false;
        mem.visualWarned=false;mem.visualTellT=0;mem.heardOnlyChase=false;
        mem.sweeps = null;
      }
    }
  }

  let targetX = homeX, targetZ = homeZ;
  if (mem.alert === 'chase' || mem.alert === 'notice') {
    targetX = mem.lastX;
    targetZ = mem.lastZ;
  } else if (mem.alert === 'search') {
    const wp = mem.sweeps && mem.sweeps[mem.sweepIdx];
    targetX = wp ? wp[0] : mem.lastX;
    targetZ = wp ? wp[1] : mem.lastZ;
  }

  const tellProgress = mem.alert === 'notice' ? clamp01(1 - mem.noticeT / tellSec) : 0;
  return {
    alert: mem.alert,
    prevAlert,
    entered: mem.alert !== prevAlert,
    targetX,
    targetZ,
    tellProgress,
  };
}
