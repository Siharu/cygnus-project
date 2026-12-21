// ===== CYGNUS — COMPANION BOND & TRUST PROGRESSION (Trust 0..3) =====
// Pure module per docs/PROGRESSION_AND_AI_SPEC.md §1.4.
// Shu (black tuxedo cat) & Bimo (dark brown German Shepherd) grow more helpful through
// survived expeditions outside Station 01 + shared rests — never combat pets.

export const TRUST_CFG = {
  thresholds: [0, 2, 4, 6], // survived expeditions needed for Trust 0, 1, 2, 3
  shu: [
    { trust: 0, leadSec: 2.0, warnDist: 20, splitChirp: false, bearingTick: false, restCalmMul: 1.0 },
    { trust: 1, leadSec: 2.4, warnDist: 24, splitChirp: true,  bearingTick: false, restCalmMul: 1.0 },
    { trust: 2, leadSec: 2.8, warnDist: 28, splitChirp: true,  bearingTick: true,  restCalmMul: 1.0 },
    { trust: 3, leadSec: 3.2, warnDist: 32, splitChirp: true,  bearingTick: true,  restCalmMul: 0.75 },
  ],
  bimo: [
    { trust: 0, scoutRadius: 12, autoScoutReported: false, marksAmbush: false, mimicChirp: false },
    { trust: 1, scoutRadius: 18, autoScoutReported: true,  marksAmbush: false, mimicChirp: false },
    { trust: 2, scoutRadius: 24, autoScoutReported: true,  marksAmbush: true,  mimicChirp: false },
    { trust: 3, scoutRadius: 30, autoScoutReported: true,  marksAmbush: true,  mimicChirp: true  },
  ],
};

export function trustLevel(tripsSurvived = 0) {
  const n = Math.max(0, Math.floor(tripsSurvived || 0));
  let lvl = 0;
  for (let i = 1; i < TRUST_CFG.thresholds.length; i++) {
    if (n >= TRUST_CFG.thresholds[i]) lvl = i;
  }
  return lvl;
}

export function shuTrustPerks(tripsSurvived = 0) {
  return TRUST_CFG.shu[trustLevel(tripsSurvived)];
}

export function bimoTrustPerks(tripsSurvived = 0) {
  return TRUST_CFG.bimo[trustLevel(tripsSurvived)];
}

// Increment survived trips on returning safely to Station 01; returns { trips, level, leveledUp }.
export function recordSurvivedTrip(flags) {
  if (!flags) return { trips: 0, level: 0, leveledUp: false };
  const prevLvl = trustLevel(flags.tripsSurvived || 0);
  flags.tripsSurvived = (flags.tripsSurvived || 0) + 1;
  const level = trustLevel(flags.tripsSurvived);
  return { trips: flags.tripsSurvived, level, leveledUp: level > prevLvl };
}

// Legacy saves used a single counter. Preserve that baseline for each animal,
// then advance only the companion who returned with the Drifter.
export function completeTrip(s) {
  if (!s.locked || !s.companion) return null;
  const base=s.flags.tripsSurvived || 0;
  const trips=s.flags.fieldTrips ??= {Bimo:base, Shu:base};
  const counter={tripsSurvived:trips[s.companion] ?? base};
  const result=recordSurvivedTrip(counter);
  trips[s.companion]=result.trips;
  return result;
}
