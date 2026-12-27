// ===== A DIFFERENT SKY — PLAYER EXPOSURE & SHELTER SAMPLER (Agent 6) =====
// Computes ENV.exposure (outdoors, roofed, lee, wetFall, windChill, sky) each frame
// at the player's position from MAP_ENV.roofZones, MAP_ENV.windShelter,
// interior state, and ENV.wx / ENV.wind / ENV.time / ENV.sun.
// Pure math functions work in Node.js with zero Three.js dependency and zero
// per-frame allocations. Visual/audio cue helpers (breath puff, shivering bob,
// soft sneeze) live here so main.js stays at one-line hooks.

import {coverAt,windLee} from './receivers.js';
import { getMapEnv, getInteriorEnv, resolveInteriorId } from './maps_env.js';
import {
  stepExposure,
  coldPenalty,
  COLD_WARNING_TEXT,
  COLD_CAUGHT_TEXT,
  COLD_CURED_TEXT,
  COLD_SNEEZE_TEXT,
  WARMTH_WARN_RESET,
  SHELTER_ROOF_THRESHOLD,
  SHELTER_LEE_THRESHOLD,
} from '../station/vitals.js';

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = t => { t = clamp01(t); return t * t * (3 - 2 * t); };
const smoothstep = (e0, e1, x) => smooth((x - e0) / (e1 - e0));

// Reusable scratch objects (zero per-frame allocations)
const _roofOut = { factor: 0, kind: null };
const _shiverOut = { dx: 0, dy: 0 };

/**
 * Tests whether world point (px, pz) lies inside a box or polygon zone.
 * Supports { box: { x0, x1, z0, z1 } }, { box: [x0, z0, x1, z1] }, or { poly: [[x, z], ...] }.
 */
export function pointInZone(px, pz, zone) {
  if (!zone) return false;
  if (zone.box) {
    const b = zone.box;
    if (Array.isArray(b)) return px >= b[0] && px <= b[2] && pz >= b[1] && pz <= b[3];
    return px >= b.x0 && px <= b.x1 && pz >= b.z0 && pz <= b.z1;
  }
  if (Array.isArray(zone.poly) && zone.poly.length >= 3) {
    let inside = false;
    const p = zone.poly;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const xi = p[i][0], zi = p[i][1], xj = p[j][0], zj = p[j][1];
      const hit = ((zi > pz) !== (zj > pz)) && (px < ((xj - xi) * (pz - zi)) / ((zj - zi) || 1e-9) + xi);
      if (hit) inside = !inside;
    }
    return inside;
  }
  return false;
}

/**
 * Samples MAP_ENV.roofZones at (px, pz); writes strongest matching { factor, kind } into out.
 */
export function sampleRoofZones(mapEnv, px, pz, out = _roofOut) {
  out.factor = 0;
  out.kind = null;
  const zones = mapEnv && mapEnv.roofZones;
  if (!Array.isArray(zones)) return out;
  for (let i = 0; i < zones.length; i++) {
    const z = zones[i];
    if (pointInZone(px, pz, z)) {
      const f = clamp01(z.factor ?? 1);
      if (f > out.factor) {
        out.factor = f;
        out.kind = z.kind || 'solid';
      }
    }
  }
  return out;
}

/**
 * Samples MAP_ENV.windShelter lee zones at (px, pz); returns max shelter factor in [0, 1].
 */
export function sampleWindShelter(mapEnv, px, pz) {
  const zones = mapEnv && mapEnv.windShelter;
  if (!Array.isArray(zones)) return 0;
  let best = 0;
  for (let i = 0; i < zones.length; i++) {
    const z = zones[i];
    if (pointInZone(px, pz, z)) {
      const f = clamp01(z.factor ?? 0.5);
      if (f > best) best = f;
    }
  }
  return best;
}

/**
 * Computes ambient air chill (0 = warm sunny noon .. ~0.64 = overcast cold night)
 * from solar elevation / hour and cloud cover.
 */
export function ambientAirCold(env) {
  const elev = env && env.sun && Number.isFinite(env.sun.elev)
    ? env.sun.elev
    : (() => {
        const h = env && env.time && Number.isFinite(env.time.hour) ? env.time.hour : 12;
        return Math.sin(((h - 6) / 24) * Math.PI * 2) * 0.85;
      })();
  // High sun (> 0.45 rad) = mild warm air (~0.08); dusk/dawn (0 rad) ~0.34; night (< -0.18) ~0.52
  const dayWarmth = smoothstep(-0.18, 0.48, elev);
  const nightChill = 0.52 - 0.44 * dayWarmth;
  const cloudCov = clamp01(env && env.cloud && Number.isFinite(env.cloud.coverage) ? env.cloud.coverage : 0);
  return clamp01(nightChill + cloudCov * 0.12);
}

/**
 * Computes ENV.exposure (outdoors, roofed, lee, wetFall, windChill, sky) in place.
 * @param {object} env Shared ENV state (docs/ENV_CONTRACT.md)
 * @param {object} ctx { map, player, room, building, mapEnv? }
 * @param {object} [out] Target object (defaults to env.exposure)
 */
export function computeExposure(env, ctx = null, out = null) {
  const target = out || (env && env.exposure) || { outdoors: 1, roofed: 0, wetFall: 0, windChill: 0, sky: 1 };
  const c = ctx || {};
  const mapId = Number.isFinite(c.map) ? c.map : 0;
  const mapEnv = c.mapEnv || getMapEnv(mapId);
  const room = Number.isFinite(c.room) ? c.room : -1;
  const building = c.building || null;
  const indoors = room >= 0;

  const rain = clamp01(env && env.wx && Number.isFinite(env.wx.rain) ? env.wx.rain : 0);
  const storm = clamp01(env && env.wx && Number.isFinite(env.wx.storm) ? env.wx.storm : 0);
  const windSpeed = Math.max(0, env && env.wind && Number.isFinite(env.wind.speed) ? env.wind.speed : 1);
  const gust = clamp01(env && env.wind && Number.isFinite(env.wind.gust) ? env.wind.gust : 0);

  if (indoors) {
    target.lee = 0;
    const intId = resolveInteriorId(room, building);
    const desc = getInteriorEnv(mapId, intId);
    // Enclosed rooms provide complete shelter; collapsed ruin (baseOpenness >= 0.7) is slightly drafty
    const openRoof = desc && Number.isFinite(desc.baseOpenness) && desc.baseOpenness >= 0.7;
    if (openRoof) {
      target.outdoors = 0;
      target.roofed = 0.85;
      target.wetFall = clamp01(rain * 0.12);
      target.windChill = clamp01(0.08 * Math.min(1, windSpeed / 3.4));
      target.sky = 0.15;
    } else {
      target.outdoors = 0;
      target.roofed = 1;
      target.wetFall = 0;
      target.windChill = 0;
      target.sky = 0;
    }
    return target;
  }

  const px = c.player && Number.isFinite(c.player.x) ? c.player.x : 0;
  const pz = c.player && Number.isFinite(c.player.z) ? c.player.z : 0;
  const roof = sampleRoofZones(mapEnv, px, pz, _roofOut);
  const roofFactor = Math.max(coverAt(mapId,px,pz),roof.factor, clamp01(c.localShelter?.roof || 0));
  const lee = Math.max(windLee(mapId,px,pz,env?.wind),sampleWindShelter(mapEnv, px, pz), clamp01(c.localShelter?.lee || 0));

  const airCold = ambientAirCold(env);
  const effWind = windSpeed * (1 - lee) * (1 - roofFactor * 0.30) * (1 + gust * 0.15);
  const windTerm = Math.min(1, effWind / 3.4);
  const wetFall = clamp01(rain * (1 - roofFactor));
  const windChill = clamp01(
    airCold * 0.55 +
    windTerm * 0.45 +
    wetFall * 0.25 +
    storm * (1 - roofFactor * 0.65) * 0.18
  );

  target.outdoors = 1;
  target.roofed = roofFactor;
  target.lee = lee;
  target.wetFall = wetFall;
  target.windChill = windChill;
  target.sky = clamp01(1 - roofFactor);
  return target;
}

/**
 * Shared sampler for updateEnv and standalone map checks.
 */
export function updateExposure(env, ctx) {
  return computeExposure(env, ctx, env.exposure);
}

/**
 * Subtle shivering sprite offset (bursts every ~1.4s so it reads as shivering, not jitter).
 * Respects calm / reduced-motion preference. Zero per-frame allocation.
 */
export function shiverOffset(t, intensity, calm = false, out = _shiverOut) {
  out.dx = 0;
  out.dy = 0;
  if (calm || !intensity || intensity <= 0.01) return out;
  const k = clamp01(intensity);
  const cycle = t % 1.45;
  if (cycle > 0.42) return out;
  const env = Math.sin((cycle / 0.42) * Math.PI);
  out.dx = Math.sin(t * 58) * 0.022 * k * env;
  out.dy = Math.abs(Math.sin(t * 42)) * 0.014 * k * env;
  return out;
}

/**
 * Lightweight pre-allocated cold-breath / sneeze puff sprite pool (4 sprites, no stencil changes).
 */
export function createBreathPuff({ T, sc }) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 32;
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(16, 16, 2, 16, 16, 15);
  gr.addColorStop(0, 'rgba(225,238,248,0.82)');
  gr.addColorStop(0.55, 'rgba(205,222,238,0.34)');
  gr.addColorStop(1, 'rgba(205,222,238,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 32, 32);
  const tex = new T.CanvasTexture(cv);
  tex.magFilter = tex.minFilter = T.LinearFilter;

  const POOL = 4;
  const puffs = [];
  for (let i = 0; i < POOL; i++) {
    const mat = new T.SpriteMaterial({
      map: tex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
    });
    const s = new T.Sprite(mat);
    s.visible = false;
    s.frustumCulled = false;
    s.renderOrder = 4;
    sc.add(s);
    puffs.push({ s, mat, age: 99, life: 1.1, vx: 0, vy: 0, vz: 0, baseScale: 0.24, maxOp: 0.45 });
  }
  let nextIdx = 0;

  return {
    puff(x, y, z, hx = 0, hz = 1, strength = 0.75) {
      const p = puffs[nextIdx];
      nextIdx = (nextIdx + 1) % POOL;
      const len = Math.hypot(hx, hz) || 1;
      const dx = hx / len, dz = hz / len;
      p.s.position.set(x + dx * 0.22, y, z + dz * 0.22);
      p.vx = dx * (0.28 + strength * 0.22);
      p.vy = 0.26 + strength * 0.14;
      p.vz = dz * (0.28 + strength * 0.22);
      p.age = 0;
      p.life = 0.95 + strength * 0.35;
      p.baseScale = 0.20 + strength * 0.14;
      p.maxOp = Math.min(0.62, 0.30 + strength * 0.28);
      p.s.scale.setScalar(p.baseScale);
      p.mat.opacity = 0;
      p.s.visible = true;
    },
    update(dt, wind) {
      const wx = wind ? (wind.dirx || 0) * Math.min(2.5, wind.speed || 0) * 0.18 : 0;
      const wz = wind ? (wind.dirz || 0) * Math.min(2.5, wind.speed || 0) * 0.18 : 0;
      for (let i = 0; i < POOL; i++) {
        const p = puffs[i];
        if (!p.s.visible) continue;
        p.age += dt;
        if (p.age >= p.life) {
          p.s.visible = false;
          p.mat.opacity = 0;
          continue;
        }
        const u = p.age / p.life;
        p.s.position.x += (p.vx + wx) * dt;
        p.s.position.y += p.vy * dt;
        p.s.position.z += (p.vz + wz) * dt;
        p.vx *= Math.max(0, 1 - dt * 2.2);
        p.vz *= Math.max(0, 1 - dt * 2.2);
        const sc0 = p.baseScale * (1 + u * 1.9);
        p.s.scale.setScalar(sc0);
        const fade = u < 0.2 ? u / 0.2 : (1 - u) / 0.8;
        p.mat.opacity = p.maxOp * fade * fade;
      }
    },
  };
}

// Cached noise buffer for procedural soft sneeze audio cue (avoids modifying sfx.js)
let _sneezeBuf = null;
export function sneezeSfx({ ctx, out, live }) {
  const AC = ctx && ctx();
  if (!AC || (live && !live())) return;
  try {
    if (!_sneezeBuf || _sneezeBuf.sampleRate !== AC.sampleRate) {
      _sneezeBuf = AC.createBuffer(1, Math.floor(AC.sampleRate * 0.45), AC.sampleRate);
      const d = _sneezeBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const dst = out && out();
    if (!dst) return;
    const t = AC.currentTime;
    // Short sharp breath inhale + quiet muffled sneeze burst
    const s1 = AC.createBufferSource(), f1 = AC.createBiquadFilter(), g1 = AC.createGain();
    s1.buffer = _sneezeBuf;
    f1.type = 'bandpass'; f1.frequency.setValueAtTime(1100, t); f1.Q.value = 1.6;
    g1.gain.setValueAtTime(0.0001, t);
    g1.gain.linearRampToValueAtTime(0.012, t + 0.08);
    g1.gain.exponentialRampToValueAtTime(0.0004, t + 0.14);
    s1.connect(f1); f1.connect(g1); g1.connect(dst);
    s1.start(t); s1.stop(t + 0.16);

    const s2 = AC.createBufferSource(), f2 = AC.createBiquadFilter(), g2 = AC.createGain();
    s2.buffer = _sneezeBuf;
    f2.type = 'bandpass'; f2.frequency.setValueAtTime(2400, t + 0.14); f2.frequency.exponentialRampToValueAtTime(950, t + 0.34); f2.Q.value = 1.1;
    g2.gain.setValueAtTime(0.0001, t + 0.14);
    g2.gain.linearRampToValueAtTime(0.032, t + 0.165);
    g2.gain.exponentialRampToValueAtTime(0.0004, t + 0.36);
    s2.connect(f2); f2.connect(g2); g2.connect(dst);
    s2.start(t + 0.14); s2.stop(t + 0.38);
  } catch (e) { /* audio is optional */ }
}

/**
 * One-line runtime hook for main.js vitTick: advances exposure vitals and fires
 * soft HUD warnings, shivering/cold-breath cues, and occasional cold sneezes.
 */
const pendingColdLine=new WeakMap();
export function tickExposureVitals(vit, env, dt, { P, resting, drain, active, calm, elev = 0, PH = 2.215, IS = 1, fx, toast, sneeze, msgEl }) {
  // Menus and transitions can hide toasts. Pause this clock so the one-shot
  // warning and any progression from shivering to illness stay visible.
  if (active === false) return;
  const ev = stepExposure(vit, env && env.exposure, dt, {
    resting: !!resting,
    sunUp: !!(env && env.sun && env.sun.up),
    drain,
  });
  if (P) {
    P.shiver = ev.shiver;
    P.coldPen = coldPenalty(vit);
  }
  if (toast) {
    // Later meaningful state changes replace an obsolete queued chill bark.
    if (ev.warnCold) pendingColdLine.set(vit,COLD_WARNING_TEXT);
    if (ev.caughtCold) pendingColdLine.set(vit,COLD_CAUGHT_TEXT);
    if (ev.curedCold) pendingColdLine.set(vit,COLD_CURED_TEXT);
    const line=pendingColdLine.get(vit),exp=env?.exposure;
    const protectedNow=exp&&(exp.outdoors<.5||exp.roofed>=SHELTER_ROOF_THRESHOLD||exp.lee>=SHELTER_LEE_THRESHOLD);
    if(line===COLD_WARNING_TEXT&&(protectedNow||vit.warmth>=WARMTH_WARN_RESET))pendingColdLine.delete(vit);
    else if(line&&(!msgEl||(+msgEl.style.opacity||0)<.1)){
      toast(line);pendingColdLine.delete(vit);
    }
  }
  if (active && P) {
    const my = elev + PH * IS * 0.76;
    const hx = P.hx || 0;
    const hz = P.hz === undefined ? 1 : P.hz;
    if (ev.sneezeCue) {
      if (sneeze) sneeze();
      if (fx && !calm) fx.puff(P.x, my, P.z, hx, hz, 1.0);
      if (toast && msgEl && (+msgEl.style.opacity || 0) < 0.1) toast(COLD_SNEEZE_TEXT);
    } else if (ev.breathCue && fx && !calm) {
      fx.puff(P.x, my, P.z, hx, hz, 0.65);
    }
  }
  return ev;
}

