// ===== CYGNUS — PER-MAP ENEMY DESCRIPTOR & SAFE ZONES (E3) =====
// Pure data + helpers: adding enemies to a new map = filling in one MAP_ENEMIES entry.
// Hard rule (Siharu): Map 0 station compound is a SAFE ZONE (nothing spawns, patrols, chases, or searches inside).
// Hard rule (Siharu): Oldbones is kept ready in enemy_roster.js and is NOT spawned on maps 0-6.
// Regression rule: the original city actors keep their exact ids, kinds, positions, dimensions, lamps, patrols, and packs.

import { ENEMY_PROFILES } from './enemy_roster.js';
import { inSafeZones } from './enemy_senses.js';

export const MAX_ACTIVE_PER_MAP = 12;

// Station compound boundary from src/station/fences.js BASE_FENCE_RUNS
// (x -42.5..21.5, z -36.5..12.8) plus the checkpoint gate apron & spawn pocket (-16..4.5, z 12..16.5).
export const MAP_0_SAFE_ZONES = [
  // Trace the union once. Overlapping rectangles would push a search target
  // back and forth across the internal seam at the checkpoint opening.
  [[-42.5, -36.5], [21.5, -36.5], [21.5, 12.8], [4.5, 12.8],
   [4.5, 16.5], [-16, 16.5], [-16, 12.8], [-42.5, 12.8]],
];

// Original city actors preserved byte-for-byte in local city coordinates (regression-tested).
export const LEGACY_CITY_ACTORS = [
  {
    id: 'city_glowbub_east',
    kind: 'glowbub',
    x: 18.8, z: 12.2,
    w: 2.45, h: 2.45,
    lamp: { x: 20.0, z: 14.6 },
    timeOfDay: 'any',
  },
  {
    id: 'city_skoth_west',
    kind: 'skoth',
    x: -20.5, z: 9.2,
    w: 1.52, h: 2.28,
    patrol: [[-18.5, 9.2], [-29.5, 9.6]],
    timeOfDay: 'any',
  },
  {
    id: 'city_noire_0',
    kind: 'noire',
    x: 51.6, z: -59.4,
    w: 2.3, h: 1.92,
    pack: 'east',
    timeOfDay: 'night',
  },
  {
    id: 'city_noire_1',
    kind: 'noire',
    x: 56.6, z: -64.2,
    w: 2.3, h: 1.92,
    pack: 'east',
    timeOfDay: 'night',
  },
  {
    id: 'city_noire_2',
    kind: 'noire',
    x: 52.4, z: -65.6,
    w: 2.3, h: 1.92,
    pack: 'east',
    timeOfDay: 'night',
  },
  {
    id: 'city_bloater_west',
    kind: 'bloater',
    x: -56, z: -110,
    w: 2.5, h: 2.92,
    patrol: [[-56, -110], [-62, -112], [-55, -116]],
    timeOfDay: 'any',
  },
  {
    id: 'city_skoth_outer_n',
    kind: 'skoth',
    x: -55.5, z: -82,
    w: 1.52, h: 2.28,
    patrol: [[-55.5, -79], [-55, -92]],
    timeOfDay: 'any',
  },
  {
    id: 'city_skoth_outer_w',
    kind: 'skoth',
    x: -72, z: -104.5,
    w: 1.52, h: 2.28,
    patrol: [[-68, -104.5], [-80, -105]],
    timeOfDay: 'any',
  },
];

export const MAP_ENEMIES = {
  // Map 0: WNCORE Station 01 — HARD RULE (Siharu, 2026-12-16): zero enemies inside the relay station / first area.
  // Safe zone polygon is retained as an invariant so nothing can ever spawn, patrol, chase, or search inside.
  0: {
    safeZones: MAP_0_SAFE_ZONES,
    requiresCityVisit: true,
    maxActive: MAX_ACTIVE_PER_MAP,
    entries: [],
  },

  // Map 1: Silvan Forest — HARD RULE (Siharu, 2026-12-16): zero enemies in Silvan.
  1: {
    safeZones: [],
    requiresCityVisit: true,
    maxActive: MAX_ACTIVE_PER_MAP,
    entries: [],
  },

  // Map 2: "???" City — local coordinates around origin (0, 1000).
  // Keeps all 8 existing city actors identical, adds Jawie pack, White, second Glowbub, Disabled sense specialists,
  // Infected variants, scripted Ghuul presence in the north avenue, and Aquatic sighting at the southern seafront (view > 0 only).
  2: {
    safeZones: [],
    requiresCityVisit: false,
    maxActive: MAX_ACTIVE_PER_MAP,
    entries: [
      ...LEGACY_CITY_ACTORS,
      {
        id: 'city_jawie_0',
        kind: 'jawie',
        x: 54.0, z: -16.0,
        patrol: [[54.0, -10.0], [54.0, -28.0]],
        pack: 'east_jawie',
        timeOfDay: 'any',
        zone: 'east_avenue',
      },
      {
        id: 'city_jawie_1',
        kind: 'jawie',
        x: 58.0, z: -22.0,
        patrol: [[58.0, -16.0], [58.0, -32.0]],
        pack: 'east_jawie',
        timeOfDay: 'any',
        zone: 'east_avenue',
      },
      {
        id: 'city_white_south',
        kind: 'white',
        x: 10.5, z: 62.0,
        timeOfDay: 'night',
        zone: 'south_crossing',
      },
      {
        id: 'city_glowbub_square',
        kind: 'glowbub',
        x: -12.5, z: -19.2,
        lamp: { x: -12.5, z: -17.0 },
        timeOfDay: 'any',
        zone: 'north_square',
      },
      {
        id: 'city_disabled_blind_alley',
        kind: 'disabled_blind',
        x: -36.0, z: 24.0,
        patrol: [[-36.0, 18.0], [-36.0, 32.0]],
        timeOfDay: 'any',
        zone: 'west_alley',
      },
      {
        id: 'city_disabled_deaf_plaza',
        kind: 'disabled_deaf',
        x: 34.0, z: 28.0,
        patrol: [[30.0, 28.0], [42.0, 28.0]],
        timeOfDay: 'any',
        zone: 'east_plaza',
      },
      {
        id: 'city_disabled_crippled_south',
        kind: 'disabled_crippled',
        x: -18.0, z: 54.0,
        patrol: [[-24.0, 54.0], [-12.0, 54.0]],
        timeOfDay: 'dusk_night',
        zone: 'south_boulevard',
      },
      {
        id: 'city_infected_talk_market',
        kind: 'infected_talk',
        x: 24.0, z: 62.0,
        timeOfDay: 'any',
        zone: 'south_market',
      },
      {
        id: 'city_infected_think_west',
        kind: 'infected_think',
        x: -44.0, z: -28.0,
        timeOfDay: 'any',
        zone: 'west_courtyard',
      },
      {
        id: 'city_infected_build_depot',
        kind: 'infected_build',
        x: 42.0, z: -42.0,
        timeOfDay: 'any',
        zone: 'east_yard',
      },
      {
        id: 'city_infected_see_overpass',
        kind: 'infected_see',
        x: 16.0, z: -84.0,
        timeOfDay: 'night',
        zone: 'north_overpass',
      },
      {
        id: 'city_infected_trick_alley',
        kind: 'infected_trick',
        x: -40.0, z: -72.0,
        timeOfDay: 'dusk_night',
        zone: 'northwest_alley',
      },
      {
        // Actual accessible corner-shop door at (-17.1, -114.6) local.
        // Stand beside the approach, not inside the shop/footprint. The
        // district builder already reserves this pavement and approaches.
        id: 'city_infected_trick_shop_contact',
        kind: 'infected_trick',
        x: -17.7, z: -112.6,
        timeOfDay: 'any',
        zone: 'optional_shop_contact',
      },
      {
        id: 'city_infected_glitch_north',
        kind: 'infected_glitch',
        x: -26.0, z: -62.0,
        timeOfDay: 'dusk_night',
        zone: 'northwest_block',
      },
      {
        id: 'city_ghuul_avenue',
        kind: 'ghuul_specimen_b',
        x: 0.0, z: -150.0,
        timeOfDay: 'any',
        zone: 'north_avenue',
      },
      {
        id: 'city_aquatic_seafront',
        kind: 'aquatic',
        x: 9.5, z: 152.0,
        timeOfDay: 'any',
        seaViewOnly: true,
        zone: 'city_seafront',
      },
    ],
  },

  // Maps 3-6: low-perspective scenic routes (empty today; gated behind cityVisited if populated later)
  3: { safeZones: [], requiresCityVisit: true, maxActive: MAX_ACTIVE_PER_MAP, entries: [] },
  4: { safeZones: [], requiresCityVisit: true, maxActive: MAX_ACTIVE_PER_MAP, entries: [] },
  5: { safeZones: [], requiresCityVisit: true, maxActive: MAX_ACTIVE_PER_MAP, entries: [] },
  6: { safeZones: [], requiresCityVisit: true, maxActive: MAX_ACTIVE_PER_MAP, entries: [] },
  // Map 10: Secluded Overgrown Village — zero enemies.
  10: { safeZones: [], requiresCityVisit: true, maxActive: MAX_ACTIVE_PER_MAP, entries: [] },
};

// Hard rule (Siharu, 2026-12-16): no enemies appear on any non-city map until the player has visited the city (map 2).
// Map 0 (station / first area) and Map 1 (Silvan) have zero enemies regardless.
export function isMapEnemiesUnlocked(mapId, cityVisited = false) {
  const desc = MAP_ENEMIES[mapId];
  if (!desc || !desc.entries.length) return false;
  if (desc.requiresCityVisit && !cityVisited) return false;
  return true;
}

// Which creature kinds a map needs so sheets load lazily per map (never loading unused creatures).
export function mapKinds(mapId) {
  const desc = MAP_ENEMIES[mapId];
  if (!desc || !desc.entries.length) return [];
  const seen = new Set();
  for (const e of desc.entries) seen.add(e.kind);
  return [...seen];
}

// Resolve a map's spawn entries into world coordinates, filtering out any entry that violates safeZones.
export function buildMapSpawns(mapId, origin = { x: 0, z: 0 }) {
  const desc = MAP_ENEMIES[mapId];
  if (!desc || !desc.entries.length) return [];
  const ox = origin?.x || 0, oz = origin?.z || 0;
  const safeZones = desc.safeZones || [];
  const out = [];
  for (const e of desc.entries) {
    const prof = ENEMY_PROFILES[e.kind];
    if (!prof) continue;
    const wx = ox + e.x, wz = oz + e.z;
    // Hard safe-zone guard: never instantiate inside a safe zone.
    if (inSafeZones(wx, wz, safeZones)) continue;
    const patrol = e.patrol
      ? e.patrol.map(([px, pz]) => [ox + px, oz + pz]).filter(([px, pz]) => !inSafeZones(px, pz, safeZones))
      : null;
    out.push({
      id: e.id,
      kind: e.kind,
      x: wx,
      z: wz,
      w: e.w ?? prof.w,
      h: e.h ?? prof.h,
      lamp: e.lamp ? { x: ox + e.lamp.x, z: oz + e.lamp.z } : null,
      patrol: patrol && patrol.length ? patrol : null,
      pack: e.pack || null,
      timeOfDay: e.timeOfDay || 'any',
      weather: e.weather || null,
      seaViewOnly: !!(e.seaViewOnly || prof.seaViewOnly),
      zone: e.zone || null,
    });
  }
  return out;
}

// Is an actor eligible to be active under current environment (time of day, weather, sea view)?
export function isSpawnEligible(actor, env, view = 0) {
  if (actor.seaViewOnly) return view > 0;
  if (view > 0) return false; // on map 2 seafront perspective view, land street husks stay hidden behind the seawall
  if (ENEMY_PROFILES[actor.kind]?.nightOnly && !env.night) return false;
  const tod = actor.timeOfDay || 'any';
  if (tod === 'night' && !env.night && !(env.black > 0.3)) return false;
  if (tod === 'dusk_night' && !env.dusk && !(env.rain > 0.5) && !(env.black > 0.3)) return false;
  if (actor.weather && actor.weather.length && !actor.weather.includes(env.weatherName)) return false;
  return true;
}
