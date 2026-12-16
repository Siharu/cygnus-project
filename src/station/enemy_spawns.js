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
  // Map 0: WNCORE Station 01 — base compound is SAFE; modest threats strictly OUTSIDE the fence.
  // Daytime stays calm (2 actors on the far road/ruin edges); dusk, night and rain are heavier.
  0: {
    safeZones: MAP_0_SAFE_ZONES,
    maxActive: MAX_ACTIVE_PER_MAP,
    entries: [
      {
        id: 'm0_skoth_ruin',
        kind: 'skoth',
        x: 24.5, z: -4.0,
        patrol: [[24.5, -2.5], [24.5, -22.5]],
        timeOfDay: 'any',
        zone: 'east_ruin_approach',
      },
      {
        id: 'm0_disabled_blind_road',
        kind: 'disabled_blind',
        x: -26.5, z: 18.2,
        patrol: [[-28.5, 18.2], [-18.5, 21.8]],
        timeOfDay: 'any',
        zone: 'west_road_verge',
      },
      {
        id: 'm0_skoth_south_trail',
        kind: 'skoth',
        x: -16.0, z: 26.5,
        patrol: [[-14.5, 26.5], [-26.5, 25.5]],
        timeOfDay: 'dusk_night',
        zone: 'silvan_trailhead',
      },
      {
        id: 'm0_disabled_crippled_east',
        kind: 'disabled_crippled',
        x: 23.5, z: 22.0,
        patrol: [[22.0, 21.5], [30.5, 24.5]],
        timeOfDay: 'dusk_night',
        zone: 'east_road_woods',
      },
      {
        id: 'm0_white_city_lamp',
        kind: 'white',
        x: 27.2, z: 30.8,
        lamp: { x: 30.3, z: 33.1 },
        timeOfDay: 'night',
        zone: 'city_road_lamp',
      },
      {
        id: 'm0_infected_see_east',
        kind: 'infected_see',
        x: 27.5, z: 16.5,
        patrol: [[27.5, 16.5], [24.0, 16.5]],
        timeOfDay: 'night',
        zone: 'east_blockade',
      },
    ],
  },

  // Map 1: Silvan Forest — local coordinates around origin (1000, 0), all verified on dry banks near trail.
  1: {
    safeZones: [],
    maxActive: MAX_ACTIVE_PER_MAP,
    entries: [
      {
        id: 'm1_skoth_west',
        kind: 'skoth',
        x: -76.0, z: -15.5,
        patrol: [[-82.0, -14.0], [-69.0, -17.5]],
        timeOfDay: 'any',
        zone: 'west_trail',
      },
      {
        id: 'm1_disabled_blind_bridge1',
        kind: 'disabled_blind',
        x: -42.0, z: 2.5,
        patrol: [[-46.0, 1.5], [-36.0, 4.0]],
        timeOfDay: 'any',
        zone: 'south_bank_west',
      },
      {
        id: 'm1_infected_think_trail',
        kind: 'infected_think',
        x: -16.0, z: 12.2,
        patrol: [[-18.0, 12.0], [-12.0, 13.5]],
        timeOfDay: 'any',
        zone: 'mid_clearing',
      },
      {
        id: 'm1_white_bridge2',
        kind: 'white',
        x: 6.0, z: 1.5,
        timeOfDay: 'night',
        zone: 'mid_bridge_lantern',
      },
      {
        id: 'm1_disabled_deaf_glade',
        kind: 'disabled_deaf',
        x: 26.0, z: -12.5,
        patrol: [[22.0, -12.0], [32.0, -14.0]],
        timeOfDay: 'any',
        zone: 'north_glade',
      },
      {
        id: 'm1_skoth_east',
        kind: 'skoth',
        x: 49.0, z: -3.5,
        patrol: [[45.0, -4.0], [54.0, -2.5]],
        timeOfDay: 'dusk_night',
        zone: 'east_bend',
      },
      {
        id: 'm1_infected_build_woods',
        kind: 'infected_build',
        x: 64.5, z: 16.0,
        timeOfDay: 'any',
        zone: 'east_bridge_bank',
      },
      {
        id: 'm1_disabled_crippled_east',
        kind: 'disabled_crippled',
        x: 80.0, z: 11.5,
        patrol: [[76.0, 12.5], [86.0, 10.0]],
        timeOfDay: 'dusk_night',
        zone: 'deep_east_trail',
      },
      {
        id: 'm1_infected_trick_east',
        kind: 'infected_trick',
        x: 94.0, z: 5.5,
        timeOfDay: 'dusk_night',
        zone: 'far_east_woods',
      },
      {
        id: 'm1_ghuul_glade',
        kind: 'ghuul_specimen_b',
        x: 99.0, z: -14.0,
        timeOfDay: 'any',
        zone: 'far_north_glade',
      },
    ],
  },

  // Map 2: "???" City — local coordinates around origin (0, 1000).
  // Keeps all 8 existing city actors identical, adds Jawie pack, White, second Glowbub, Infected Talk/Glitch,
  // scripted Ghuul presence in the north avenue, and Aquatic sighting at the southern seafront (view > 0 only).
  2: {
    safeZones: [],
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
        id: 'city_infected_talk_market',
        kind: 'infected_talk',
        x: 24.0, z: 62.0,
        timeOfDay: 'any',
        zone: 'south_market',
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

  // Maps 3-6: low-perspective scenic routes (empty today; ready for future descriptors)
  3: { safeZones: [], maxActive: MAX_ACTIVE_PER_MAP, entries: [] },
  4: { safeZones: [], maxActive: MAX_ACTIVE_PER_MAP, entries: [] },
  5: { safeZones: [], maxActive: MAX_ACTIVE_PER_MAP, entries: [] },
  6: { safeZones: [], maxActive: MAX_ACTIVE_PER_MAP, entries: [] },
};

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
