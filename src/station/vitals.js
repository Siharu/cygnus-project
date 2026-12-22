// ===== SURVIVAL VITALS — food, water, warmth, wetness & mild cold (Agent 6) =====
// Pure, tested functions with all tunable constants grouped at the top.
// Tone: quiet atmospheric nudge — never instant death or harsh punishment.

// ---- Food & water constants ----
export const FOOD_SECONDS = 420;              // full to empty at drain 1
export const WATER_SECONDS = 300;
export const WARN_BELOW = 0.2;
export const CRIT_BELOW = 0.12;               // exhaustion starts here and is full at 0.02

// ---- Exposure & cold constants (tunable) ----
export const WET_GAIN_RATE = 1 / 75;          // +1.0 wetness in ~75 s at wetFall = 1 (heavy storm)
export const WET_CHILL_WEIGHT = 0.25;         // cold, wind-driven rain soaks faster than warm drizzle
export const WET_DRY_INDOOR_RATE = 1 / 70;    // dries indoors in ~70 s (faster while resting)
export const WET_DRY_SHELTER_RATE = 1 / 140;  // dries slowly under overhang/canopy or dry outdoor air
export const WET_DRY_REST_MULT = 1.65;        // drying speed multiplier while resting indoors
export const WET_DRY_SUN_BONUS = 1 / 220;     // extra outdoor drying in dry sunlight

export const WARMTH_COOL_RATE = 1 / 110;      // max cooling rate at full windChill + wetness
export const WARMTH_BASE_CHILL = 0.28;        // windChill below this does not cool a dry drifter
export const WARMTH_WET_WEIGHT = 0.65;        // how strongly wetness accelerates heat loss
export const WARMTH_WIND_WEIGHT = 0.75;       // how strongly windChill drives heat loss
export const WARMTH_RECOVER_INDOOR = 1 / 55;  // warms indoors in ~55 s
export const WARMTH_RECOVER_SHELTER = 1 / 145;// warms gently under solid overhang/lee out of rain
export const WARMTH_RECOVER_REST_MULT = 1.8;  // warming speed multiplier while resting indoors
export const WARMTH_RECOVER_WARM_AIR = 1 / 180; // gentle outdoor recovery in mild dry air
export const SHELTER_ROOF_THRESHOLD = 0.65;   // roofed >= 0.65 counts as overhead shelter (porch/awning)

export const SHELTER_LEE_THRESHOLD = 0.5;     // strong lee behind a building, not just light foliage

// ---- Escalation thresholds ----
export const WARMTH_WARN_BELOW = 0.42;        // fires soft warning once per dip below this
export const WARMTH_WARN_RESET = 0.56;        // resets warning latch once warmed back above this
export const WARMTH_SHIVER_BELOW = 0.38;      // shivering sprite bob + cold-breath cue threshold
export const WARMTH_COLD_BELOW = 0.18;        // prolonged exposure below this leads to a mild cold
export const COLD_ONSET_SECONDS = 24;         // seconds below WARMTH_COLD_BELOW outdoors to catch a cold
export const COLD_CURE_REST_SECONDS = 18;     // seconds resting indoors (warmth >= 0.45) to cure a cold
export const COLD_CURE_PASSIVE_SECONDS = 75;  // seconds indoors (warmth >= 0.75) without resting to recover
export const COLD_SPRINT_PENALTY = 0.16;      // mild 16% sprint penalty when sick with a cold
export const COLD_BREATH_MIN_SEC = 3.2;       // cold-breath puff cadence
export const COLD_BREATH_MAX_SEC = 5.0;
export const COLD_SNEEZE_MIN_SEC = 18;        // occasional sneeze cadence while cold
export const COLD_SNEEZE_MAX_SEC = 34;

// ---- HUD visibility thresholds ----
export const HUD_WET_SHOW = 0.25;             // show damp/wet icon above 25%
export const HUD_WET_HEAVY = 0.65;            // soaked level
export const HUD_WARMTH_SHOW = 0.65;          // show chill icon below 65%

// ---- In-world text (Agent 6 owned) ----
export const COLD_WARNING_TEXT = "It's getting cold. Find shelter or you'll catch a cold.";
export const COLD_CAUGHT_TEXT = "You've caught a cold. Rest indoors to recover.";
export const COLD_CURED_TEXT = 'The chill fades. You feel better.';
export const COLD_SNEEZE_TEXT = 'Achoo. A warm room would help.';

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);

export function defaultVitals() {
  return { food: 0.85, water: 0.8, warmth: 1, wetness: 0, cold: false, warn: {} };
}

/**
 * Ensures exposure fields exist and are finite/clamped on any vitals object
 * (fresh, v3-migrated, or hand-built in tests).
 */
export function ensureExposureVitals(vit) {
  if (!vit || typeof vit !== 'object') return defaultVitals();
  vit.food = Number.isFinite(vit.food) ? clamp01(vit.food) : 0.85;
  vit.water = Number.isFinite(vit.water) ? clamp01(vit.water) : 0.8;
  vit.warmth = Number.isFinite(vit.warmth) ? clamp01(vit.warmth) : 1;
  vit.wetness = Number.isFinite(vit.wetness) ? clamp01(vit.wetness) : 0;
  vit.cold = !!vit.cold;
  vit.coldExposure = Number.isFinite(vit.coldExposure) && vit.coldExposure > 0 ? vit.coldExposure : 0;
  vit.coldRest = Number.isFinite(vit.coldRest) && vit.coldRest > 0 ? clamp01(vit.coldRest) : 0;
  vit.warn = (vit.warn && typeof vit.warn === 'object' && !Array.isArray(vit.warn)) ? vit.warn : {};
  return vit;
}

// drains vit in place; returns the stats that just crossed the warning line (each warns once per dip)
export function drainVitals(vit, dt, drain = 1) {
  vit.warn ||= {};
  const bite = dt * drain;
  vit.food = Math.max(0, vit.food - bite / FOOD_SECONDS);
  vit.water = Math.max(0, vit.water - bite / WATER_SECONDS);
  const warn = [];
  for (const k of ['food', 'water']) {
    if (vit[k] >= WARN_BELOW) vit.warn[k] = 0;
    else if (!vit.warn[k]) { vit.warn[k] = 1; warn.push(k); }
  }
  return warn;
}

// In-game hours since the last actual intake, independent of the displayed
// reserves. A small meal still breaks the fasting clock without filling it.
export const FAINT_RETRY_HOURS = 6;
export const SURVIVAL_HOURS = Object.freeze({ food: 7 * 24, water: 3 * 24 });
export function normalizeSurvival(state) {
  const out = {};
  for (const k of ['food', 'water']) {
    const h = state?.[k];
    out[k] = {
      hours: Number.isFinite(h?.hours) ? Math.max(0, Math.min(SURVIVAL_HOURS[k], h.hours)) : 0,
      fainted: !!h?.fainted && h.hours >= SURVIVAL_HOURS[k],
      sinceFaint: Number.isFinite(h?.sinceFaint) ? Math.max(0, Math.min(FAINT_RETRY_HOURS, h.sinceFaint)) : 0,
    };
  }
  return out;
}

export function restoreSurvival(vit, intake) {
  for (const k of ['food', 'water']) {
    if (!(intake?.[k] > 0) || !Number.isFinite(intake[k])) continue;
    vit[k] = clamp01((vit[k] || 0) + intake[k]);
    (vit.survival ||= normalizeSurvival())[k] = { hours: 0, fainted: false, sinceFaint: 0 };
    if (vit.warn) vit.warn[k] = 0;
  }
}

export function stepSurvival(vit, hours, { canFaint = true } = {}) {
  const events = { warn: [], faint: [] };
  if (!(hours > 0) || !Number.isFinite(hours)) return events;
  const survival = vit.survival ||= normalizeSurvival();
  const flags = vit.warn ||= {};
  for (const k of ['food', 'water']) {
    const f = survival[k], limit = SURVIVAL_HOURS[k];
    if (f.fainted) f.sinceFaint = Math.min(FAINT_RETRY_HOURS, (f.sinceFaint || 0) + hours);
    f.hours = Math.min(limit, f.hours + hours);
    vit[k] = clamp01((vit[k] || 0) - hours / limit);
    if (vit[k] >= WARN_BELOW) flags[k] = 0;
    else if (!flags[k]) { flags[k] = 1; events.warn.push(k); }
    // Tolerance only compensates for fractional frame arithmetic.
    if (canFaint && f.hours >= limit - 1e-8 && (!f.fainted || f.sinceFaint >= FAINT_RETRY_HOURS - 1e-8)) {
      f.hours = limit; f.fainted = true; f.sinceFaint = 0; events.faint.push(k);
    }
  }
  return events;
}

// 0 (fine) .. 1 (both empty): half from each stat, so both low is twice as heavy as one
export function exhaustion(vit) {
  const crit = v => Math.max(0, Math.min(1, (CRIT_BELOW - v) / 0.1)) * 0.5;
  return crit(vit.food) + crit(vit.water);
}

/**
 * Steps wetness, warmth, shivering, cold onset, and indoor cold recovery in place.
 * Pure & deterministic (accepts optional rng for breath/sneeze cadences).
 *
 * @param {object} vit Vitals object (mutated in place)
 * @param {object} exposure ENV.exposure ({ outdoors, roofed, lee, wetFall, windChill, sky })
 * @param {number} dt Delta time in seconds
 * @param {object} [opts] { resting, sunUp, drain, rng }
 * @returns {{ warnCold:boolean, caughtCold:boolean, curedCold:boolean, shiver:number, breathCue:boolean, sneezeCue:boolean }}
 */
export function stepExposure(vit, exposure, dt, opts = {}) {
  ensureExposureVitals(vit);
  const d = Math.max(0, Number.isFinite(dt) ? dt : 0);
  const exp = exposure || { outdoors: 1, roofed: 0, wetFall: 0, windChill: 0, sky: 1 };
  const resting = !!opts.resting;
  const sunUp = !!opts.sunUp;
  const drain = Number.isFinite(opts.drain) && opts.drain > 0 ? opts.drain : 1;
  const rng = typeof opts.rng === 'function' ? opts.rng : Math.random;

  const indoors = (exp.outdoors ?? 1) < 0.5;
  const roofed = clamp01(exp.roofed ?? 0);
  const wetFall = clamp01(exp.wetFall ?? 0);
  const windChill = clamp01(exp.windChill ?? 0);
  const lee = clamp01(exp.lee ?? 0);
  const sheltered = !indoors && (roofed >= SHELTER_ROOF_THRESHOLD || lee >= SHELTER_LEE_THRESHOLD);

  // 1. Wetness: rain + roofless raises wetness; indoors / overhang / dry air dries slowly
  if (d > 0) {
    if (!indoors && !sheltered && wetFall > 0.05) {
      const soak = wetFall * (1 - WET_CHILL_WEIGHT * (1 - windChill));
      vit.wetness = clamp01(vit.wetness + soak * WET_GAIN_RATE * d * drain);
    } else if (indoors) {
      const mult = resting ? WET_DRY_REST_MULT : 1;
      const roomDry = 0.7 + 0.3 * roofed;
      vit.wetness = clamp01(vit.wetness - WET_DRY_INDOOR_RATE * mult * roomDry * d);
    } else if (sheltered) {
      const netDry = Math.max(0, WET_DRY_SHELTER_RATE - wetFall * WET_GAIN_RATE * 0.25);
      vit.wetness = clamp01(vit.wetness - netDry * d);
    } else {
      const sunDry = sunUp ? WET_DRY_SUN_BONUS : 0;
      vit.wetness = clamp01(vit.wetness - (WET_DRY_SHELTER_RATE * 0.65 + sunDry) * d);
    }

    // 2. Warmth: wetness + windChill lower warmth; indoors / shelter / mild dry air warm up
    if (indoors) {
      const mult = resting ? WARMTH_RECOVER_REST_MULT : 1;
      const roomWarm = 0.6 + 0.4 * roofed;
      vit.warmth = clamp01(vit.warmth + WARMTH_RECOVER_INDOOR * mult * roomWarm * d);
    } else {
      const chillLoad = clamp01((windChill - WARMTH_BASE_CHILL) / (1 - WARMTH_BASE_CHILL));
      const wetPenalty = vit.wetness * (0.35 + 0.65 * chillLoad) * WARMTH_WET_WEIGHT;
      const windPenalty = chillLoad * WARMTH_WIND_WEIGHT;
      const coolRate = (windPenalty + wetPenalty) * WARMTH_COOL_RATE * drain;

      if (sheltered) {
        const shelterCool = coolRate * 0.22;
        const shelterWarm = WARMTH_RECOVER_SHELTER * (1 - vit.wetness * 0.45) * (resting ? 1.35 : 1);
        vit.warmth = clamp01(vit.warmth + (shelterWarm - shelterCool) * d);
      } else if (coolRate > 1e-4) {
        vit.warmth = clamp01(vit.warmth - coolRate * d);
      } else {
        const warmRate = WARMTH_RECOVER_WARM_AIR * (sunUp ? 1.4 : 0.8);
        vit.warmth = clamp01(vit.warmth + warmRate * d);
      }
    }
  }

  // 3. Soft warning (strictly once per dip below WARMTH_WARN_BELOW, resets above WARMTH_WARN_RESET)
  let warnCold = false;
  if (vit.warmth >= WARMTH_WARN_RESET) {
    vit.warn.cold = 0;
  } else if (!indoors && !sheltered && !vit.cold && vit.warmth < WARMTH_WARN_BELOW && !vit.warn.cold) {
    vit.warn.cold = 1;
    warnCold = true;
  }

  // 4. Shivering intensity (0..1) and cold-breath cue
  const shiver = vit.warmth < WARMTH_SHIVER_BELOW
    ? clamp01((WARMTH_SHIVER_BELOW - vit.warmth) / WARMTH_SHIVER_BELOW)
    : 0;

  let breathCue = false;
  const coldBreathActive = shiver > 0.05 || (!indoors && windChill > 0.55 && vit.warmth < 0.65);
  if (coldBreathActive && d > 0) {
    if (!Number.isFinite(vit._breathT)) {
      vit._breathT = 0.6;
    } else {
      vit._breathT -= d;
    }
    if (vit._breathT <= 0) {
      breathCue = true;
      vit._breathT = COLD_BREATH_MIN_SEC + rng() * (COLD_BREATH_MAX_SEC - COLD_BREATH_MIN_SEC);
    }
  } else {
    vit._breathT = 1.2;
  }

  // 5. Mild cold status onset & indoor recovery (never instant death)
  let caughtCold = false;
  let curedCold = false;
  let sneezeCue = false;

  if (!vit.cold) {
    if (d > 0) {
      if (!indoors && !sheltered && vit.warmth <= WARMTH_COLD_BELOW) {
        vit.coldExposure += d;
        if (vit.coldExposure >= COLD_ONSET_SECONDS) {
          vit.cold = true;
          vit.coldExposure = 0;
          vit.coldRest = 0;
          vit._sneezeT = 4.5;
          caughtCold = true;
        }
      } else {
        vit.coldExposure = Math.max(0, vit.coldExposure - d * (indoors ? 2.5 : 0.75));
      }
    }
  } else if (d > 0) {
    if (indoors && vit.warmth >= 0.45) {
      const rate = resting
        ? (1 / COLD_CURE_REST_SECONDS)
        : (vit.warmth >= 0.75 ? (1 / COLD_CURE_PASSIVE_SECONDS) : 0);
      vit.coldRest = Math.min(1, vit.coldRest + rate * d);
      if (vit.coldRest >= 1) {
        vit.cold = false;
        vit.coldRest = 0;
        vit.coldExposure = 0;
        curedCold = true;
      }
    } else if (!indoors) {
      vit.coldRest = Math.max(0, vit.coldRest - d * 0.015);
    }

    if (vit.cold) {
      if (!Number.isFinite(vit._sneezeT)) {
        vit._sneezeT = COLD_SNEEZE_MIN_SEC * 0.5;
      } else {
        vit._sneezeT -= d;
      }
      if (vit._sneezeT <= 0) {
        sneezeCue = true;
        vit._sneezeT = COLD_SNEEZE_MIN_SEC + rng() * (COLD_SNEEZE_MAX_SEC - COLD_SNEEZE_MIN_SEC);
      }
    }
  }

  return { warnCold, caughtCold, curedCold, shiver, breathCue, sneezeCue };
}

/**
 * Mild sprint speed & stamina recovery penalty when cold (or heavily shivering).
 * Atmospheric nudge only — never traps the player.
 */
export function coldPenalty(vit) {
  if (!vit) return { sprintMul: 1, staminaRecMul: 1 };
  const warmth = Number.isFinite(vit.warmth) ? clamp01(vit.warmth) : 1;
  const shiver = warmth < WARMTH_SHIVER_BELOW
    ? clamp01((WARMTH_SHIVER_BELOW - warmth) / WARMTH_SHIVER_BELOW)
    : 0;
  if (vit.cold) {
    return {
      sprintMul: 1 - COLD_SPRINT_PENALTY,
      staminaRecMul: Math.max(0.55, 1 - COLD_SPRINT_PENALTY * 1.5),
    };
  }
  if (shiver > 0.35) {
    const nudge = 0.05 * shiver;
    return { sprintMul: 1 - nudge, staminaRecMul: 1 - nudge * 1.5 };
  }
  return { sprintMul: 1, staminaRecMul: 1 };
}

/**
 * Computes compact HUD status icon levels for wetness, chill, and cold.
 */
export function exposureHudState(vit) {
  const w = vit && Number.isFinite(vit.wetness) ? clamp01(vit.wetness) : 0;
  const warm = vit && Number.isFinite(vit.warmth) ? clamp01(vit.warmth) : 1;
  const cold = !!(vit && vit.cold);
  const wet = w >= HUD_WET_HEAVY ? 2 : w >= HUD_WET_SHOW ? 1 : 0;
  const chilled = warm < WARMTH_SHIVER_BELOW ? 2 : warm <= HUD_WARMTH_SHOW ? 1 : 0;
  return { wet, chilled, cold, any: wet > 0 || chilled > 0 || cold };
}
