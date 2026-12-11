// Food and water: slow drain, one warning per dip, and the exhaustion that low vitals cause.
// Split out of main.js (Wave 3); pure functions, tested in tests/vitals.test.mjs.

export const FOOD_SECONDS = 420;   // full to empty at drain 1
export const WATER_SECONDS = 300;
export const WARN_BELOW = 0.2;
export const CRIT_BELOW = 0.12;    // exhaustion starts here and is full at 0.02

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

// 0 (fine) .. 1 (both empty): half from each stat, so both low is twice as heavy as one
export function exhaustion(vit) {
  const crit = v => Math.max(0, Math.min(1, (CRIT_BELOW - v) / 0.1)) * 0.5;
  return crit(vit.food) + crit(vit.water);
}
