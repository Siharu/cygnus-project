// Pure ES layout contract for the Secluded Overgrown Village (Map 10).
// Zero Three.js imports so Node tests, env descriptors, terrain, architecture,
// interiors, collision, and story modules share one authoritative coordinate source.

export const VILLAGE_MAP = 10;
export const VILLAGE_ORIGIN = 9000;

export const VILLAGE_BOUNDS = Object.freeze({
  x0: VILLAGE_ORIGIN - 42,
  x1: VILLAGE_ORIGIN + 42,
  z0: VILLAGE_ORIGIN - 42,
  z1: VILLAGE_ORIGIN + 42,
});

// Local spawn & south exit (leading back to Wet Road, map 5).
export const VILLAGE_SPAWN_LOCAL = Object.freeze({ x: 0, z: 34.0 });
export const VILLAGE_EXIT_LOCAL = Object.freeze({ x: 0, z: 38.5 });

export const VILLAGE_SPAWN = Object.freeze({
  x: VILLAGE_ORIGIN + VILLAGE_SPAWN_LOCAL.x,
  z: VILLAGE_ORIGIN + VILLAGE_SPAWN_LOCAL.z,
});

export const VILLAGE_EXIT = Object.freeze({
  x: VILLAGE_ORIGIN + VILLAGE_EXIT_LOCAL.x,
  z: VILLAGE_ORIGIN + VILLAGE_EXIT_LOCAL.z,
});

// Building footprints in local meters around (0, 0).
// flip: false -> front (+z), flip: 'east' -> front (+x, rotY +pi/2), flip: 'west' -> front (-x, rotY -pi/2).
export const VILLAGE_BUILDINGS = Object.freeze([
  Object.freeze({
    id: 'village_hall',
    name: 'Communal Hall',
    style: 'hall',
    enterable: true,
    x: 0,
    z: -14.5,
    rx: 5.6,
    rz: 3.4,
    w: 11.2,
    d: 6.8,
    h: 6.6,
    facing: 'south',
    rotY: 0,
    tint: 0xd0c8bc,
    porch: Object.freeze({ x0: -3.2, x1: 3.2, z0: -11.1, z1: -9.1, h: 3.05, posts: Object.freeze([[-2.95, -9.3], [2.95, -9.3]]) }),
  }),
  Object.freeze({
    id: 'village_gardener',
    name: "Gardener's Cottage",
    style: 'cottage',
    enterable: true,
    x: -18.5,
    z: 5.5,
    rx: 2.7,
    rz: 3.7,
    w: 7.4,
    d: 5.4,
    h: 5.5,
    facing: 'east',
    flip: true,
    rotY: Math.PI * 0.5,
    tint: 0xc8c0ae,
    porch: Object.freeze({ x0: -15.8, x1: -14.0, z0: 3.5, z1: 7.5, h: 2.85, posts: Object.freeze([[-14.2, 3.7], [-14.2, 7.3]]) }),
  }),
  Object.freeze({
    id: 'village_east_house',
    name: 'East Cottage',
    style: 'cottage',
    enterable: true,
    x: 18.0,
    z: -2.5,
    rx: 3.7,
    rz: 2.7,
    w: 7.4,
    d: 5.4,
    h: 5.4,
    facing: 'south',
    flip: false,
    rotY: 0,
    tint: 0xb5bfb4,
    porch: Object.freeze({ x0: 15.8, x1: 20.2, z0: 0.2, z1: 2.0, h: 2.85, posts: Object.freeze([[16.0, 1.8], [20.0, 1.8]]) }),
  }),
  Object.freeze({
    id: 'village_se_closed',
    name: 'Closed Cottage',
    style: 'cottage',
    enterable: false,
    x: 19.5,
    z: 21.0,
    rx: 2.6,
    rz: 3.5,
    w: 7.0,
    d: 5.2,
    h: 5.2,
    facing: 'west',
    flip: true,
    rotY: -Math.PI * 0.5,
    tint: 0xaead9e,
    porch: null,
  }),
  Object.freeze({
    id: 'village_nw_ruin',
    name: 'Collapsed Stone Cottage',
    style: 'ruin',
    enterable: false,
    x: -19.5,
    z: -16.5,
    rx: 3.5,
    rz: 2.7,
    w: 7.0,
    d: 5.4,
    h: 5.6,
    facing: 'south',
    flip: false,
    rotY: 0,
    tint: 0xb8beb0,
    porch: null,
  }),
]);

// Clear exterior doorway approaches for the 3 enterable interiors (local & world coords).
export const VILLAGE_DOOR_APPROACHES = Object.freeze({
  village_hall: Object.freeze({
    id: 'village_hall',
    x: 0,
    z: -9.5,
    wx: VILLAGE_ORIGIN + 0,
    wz: VILLAGE_ORIGIN - 9.5,
    facing: Object.freeze([0, 1]),
    label: 'Communal hall',
  }),
  village_gardener: Object.freeze({
    id: 'village_gardener',
    x: -14.2,
    z: 5.5,
    wx: VILLAGE_ORIGIN - 14.2,
    wz: VILLAGE_ORIGIN + 5.5,
    facing: Object.freeze([1, 0]),
    label: "Gardener's cottage",
  }),
  village_east_house: Object.freeze({
    id: 'village_east_house',
    x: 18.0,
    z: 1.8,
    wx: VILLAGE_ORIGIN + 18.0,
    wz: VILLAGE_ORIGIN + 1.8,
    facing: Object.freeze([0, 1]),
    label: 'East cottage',
  }),
});

export const VILLAGE_WELL = Object.freeze({
  x: 0.5,
  z: 7.5,
  rx: 1.2,
  rz: 1.2,
  h: 2.75,
  inspectLocal: Object.freeze({ x: 0.5, z: 10.0 }),
});

// Overgrown cultivated gardens and back orchard with raised soil beds & props.
export const VILLAGE_GARDENS = Object.freeze([
  Object.freeze({
    id: 'kitchen_garden',
    name: 'Kitchen Garden',
    x0: -13.5,
    x1: -7.0,
    z0: 12.5,
    z1: 20.0,
    beds: Object.freeze([
      Object.freeze({ id: 'kg_bed_wn', x: -11.8, z: 14.3, rx: 0.9, rz: 0.95, h: 0.30 }),
      Object.freeze({ id: 'kg_bed_ws', x: -11.8, z: 17.7, rx: 0.9, rz: 0.95, h: 0.30 }),
      Object.freeze({ id: 'kg_bed_es', x: -8.6, z: 17.7, rx: 0.95, rz: 0.95, h: 0.30 }),
    ]),
    gates: Object.freeze([
      Object.freeze({ x0: -10.7, x1: -7.2, z0: 12.0, z1: 13.0 }),
      Object.freeze({ x0: -7.5, x1: -6.5, z0: 12.5, z1: 16.0 }),
    ]),
  }),
  Object.freeze({
    id: 'herb_garden',
    name: 'Terraced Herb Garden',
    x0: 13.5,
    x1: 23.5,
    z0: 5.5,
    z1: 13.0,
    beds: Object.freeze([
      Object.freeze({ id: 'hg_bed_ws', x: 15.6, z: 11.2, rx: 1.1, rz: 0.80, h: 0.32 }),
      Object.freeze({ id: 'hg_bed_en', x: 21.4, z: 7.5, rx: 1.1, rz: 0.85, h: 0.32 }),
      Object.freeze({ id: 'hg_bed_es', x: 21.4, z: 11.1, rx: 1.1, rz: 0.80, h: 0.32 }),
    ]),
    gates: Object.freeze([
      Object.freeze({ x0: 13.0, x1: 14.0, z0: 7.6, z1: 10.6 }),
      Object.freeze({ x0: 17.0, x1: 20.2, z0: 5.0, z1: 6.0 }),
    ]),
  }),
  Object.freeze({
    id: 'back_orchard',
    name: 'Communal Orchard & Seed Plot',
    x0: -10.0,
    x1: 12.0,
    z0: -31.0,
    z1: -21.0,
    beds: Object.freeze([
      Object.freeze({ id: 'bo_bed_w', x: -5.5, z: -27.5, rx: 1.6, rz: 0.90, h: 0.30 }),
      Object.freeze({ id: 'bo_bed_e', x: 6.5, z: -27.5, rx: 1.6, rz: 0.90, h: 0.30 }),
    ]),
    gates: Object.freeze([
      Object.freeze({ x0: -10.5, x1: -6.5, z0: -24.2, z1: -20.5 }),
      Object.freeze({ x0: -1.6, x1: 1.6, z0: -21.5, z1: -20.5 }),
      Object.freeze({ x0: 7.5, x1: 12.5, z0: -24.2, z1: -20.5 }),
    ]),
  }),
]);

// Fence and low mossy stone wall segments (non-overlapping corner-trimmed runs).
// Each entry defines exact axis-aligned collider bounds: [x - rx, x + rx] x [z - rz, z + rz].
export const VILLAGE_FENCES = Object.freeze([
  // Kitchen Garden 1 — broken timber/wattle fencing (wide north + NE gates)
  // Corner trims keep orthogonal AABB colliders strictly separated (< 0.08m gap, sealed to 0.4m player).
  Object.freeze({ id: 'kg_w', kind: 'wattle', x0: -13.5, z0: 12.82, x1: -13.5, z1: 19.68, halfThick: 0.14, h: 1.05 }),
  Object.freeze({ id: 'kg_n', kind: 'wattle', x0: -13.18, z0: 12.5, x1: -10.80, z1: 12.5, halfThick: 0.14, h: 1.05 }),
  Object.freeze({ id: 'kg_e', kind: 'wattle', x0: -7.0, z0: 16.05, x1: -7.0, z1: 19.68, halfThick: 0.14, h: 1.05 }),
  Object.freeze({ id: 'kg_s', kind: 'wattle', x0: -13.18, z0: 20.0, x1: -7.32, z1: 20.0, halfThick: 0.14, h: 1.05 }),

  // Terraced Herb Garden 2 — low mossy stone walls (3.0m west gate, 3.2m north gate)
  Object.freeze({ id: 'hg_wn', kind: 'stone_wall', x0: 13.5, z0: 5.98, x1: 13.5, z1: 7.55, halfThick: 0.22, h: 0.72 }),
  Object.freeze({ id: 'hg_ws', kind: 'stone_wall', x0: 13.5, z0: 10.65, x1: 13.5, z1: 12.52, halfThick: 0.22, h: 0.72 }),
  Object.freeze({ id: 'hg_nw', kind: 'stone_wall', x0: 13.98, z0: 5.5, x1: 16.95, z1: 5.5, halfThick: 0.22, h: 0.72 }),
  Object.freeze({ id: 'hg_ne', kind: 'stone_wall', x0: 20.25, z0: 5.5, x1: 23.02, z1: 5.5, halfThick: 0.22, h: 0.72 }),
  Object.freeze({ id: 'hg_e', kind: 'stone_wall', x0: 23.5, z0: 5.98, x1: 23.5, z1: 12.52, halfThick: 0.22, h: 0.72 }),
  Object.freeze({ id: 'hg_s', kind: 'stone_wall', x0: 13.98, z0: 13.0, x1: 23.02, z1: 13.0, halfThick: 0.22, h: 0.72 }),

  // Back Communal Orchard — low mossy stone wall with wide south/SW/SE openings
  Object.freeze({ id: 'bo_n', kind: 'stone_wall', x0: -9.48, z0: -31.0, x1: 11.48, z1: -31.0, halfThick: 0.24, h: 0.76 }),
  Object.freeze({ id: 'bo_w', kind: 'stone_wall', x0: -10.0, z0: -30.48, x1: -10.0, z1: -24.25, halfThick: 0.24, h: 0.76 }),
  Object.freeze({ id: 'bo_e', kind: 'stone_wall', x0: 12.0, z0: -30.48, x1: 12.0, z1: -24.25, halfThick: 0.24, h: 0.76 }),
  Object.freeze({ id: 'bo_sw', kind: 'stone_wall', x0: -6.45, z0: -21.0, x1: -1.65, z1: -21.0, halfThick: 0.24, h: 0.76 }),
  Object.freeze({ id: 'bo_se', kind: 'stone_wall', x0: 1.65, z0: -21.0, x1: 7.45, z1: -21.0, halfThick: 0.24, h: 0.76 }),
]);

// Solid decorative/functional landmarks & props shared by architecture & collision.
export const VILLAGE_LANDMARKS = Object.freeze({
  entryPillarW: Object.freeze({ id: 'pillar_w', x: -3.6, z: 31.0, rx: 0.52, rz: 0.52, h: 2.15 }),
  entryPillarE: Object.freeze({ id: 'pillar_e', x: 3.6, z: 31.0, rx: 0.52, rz: 0.52, h: 2.15 }),
  milepost: Object.freeze({ id: 'milepost', x: 2.8, z: 25.8, rx: 0.28, rz: 0.28, h: 1.65, inspectLocal: Object.freeze({ x: 1.5, z: 25.8 }) }),
  noticeboard: Object.freeze({ id: 'noticeboard', x: -4.8, z: 11.5, rx: 0.85, rz: 0.24, h: 2.05, inspectLocal: Object.freeze({ x: -4.8, z: 13.0 }) }),
  greenBenchNW: Object.freeze({ id: 'bench_nw', x: -5.8, z: 3.2, rx: 0.92, rz: 0.34, h: 0.56, rotY: 0 }),
  greenBenchNE: Object.freeze({ id: 'bench_ne', x: 5.8, z: 2.2, rx: 0.92, rz: 0.34, h: 0.56, rotY: 0 }),
  greenBenchSE: Object.freeze({ id: 'bench_se', x: 6.4, z: 9.8, rx: 0.34, rz: 0.92, h: 0.56, rotY: Math.PI * 0.5 }),
  kgBarrel: Object.freeze({ id: 'kg_barrel', x: -8.1, z: 14.4, rx: 0.36, rz: 0.36, h: 0.88 }),
  kgCrate: Object.freeze({ id: 'kg_crate', x: -9.3, z: 14.4, rx: 0.38, rz: 0.38, h: 0.58 }),
  hgBench: Object.freeze({ id: 'hg_bench', x: 15.5, z: 6.8, rx: 0.88, rz: 0.34, h: 0.54, rotY: 0, inspectLocal: Object.freeze({ x: 15.5, z: 8.1 }) }),
  hgCrates: Object.freeze({ id: 'hg_crates', x: 18.6, z: 11.4, rx: 0.45, rz: 0.45, h: 0.62 }),
  seWoodpile: Object.freeze({ id: 'se_woodpile', x: 23.35, z: 20.8, rx: 0.72, rz: 1.75, h: 1.65 }),
  seDoorInspect: Object.freeze({ x: 15.5, z: 21.0 }),
  nwRuinInspect: Object.freeze({ x: -19.5, z: -12.0 }),
  boBarrel: Object.freeze({ id: 'bo_barrel', x: 1.6, z: -28.6, rx: 0.40, rz: 0.40, h: 0.92, inspectLocal: Object.freeze({ x: 1.6, z: -26.8 }) }),
  boCrate: Object.freeze({ id: 'bo_crate', x: 2.8, z: -28.6, rx: 0.40, rz: 0.40, h: 0.58 }),
  boBench: Object.freeze({ id: 'bo_bench', x: 0.0, z: -24.5, rx: 0.96, rz: 0.34, h: 0.56, rotY: 0 }),
  kgInspect: Object.freeze({ x: -9.8, z: 15.9 }),
});

// Walkable dirt/gravel/flagstone paths & green center (local coordinates).
export const VILLAGE_LANES = Object.freeze({
  green: Object.freeze({ cx: 0, cz: 6.0, r: 8.6 }),
  segments: Object.freeze([
    // South entry lane -> green
    Object.freeze({ x0: 0, z0: 41.0, x1: 0, z1: 12.0, halfW: 2.5 }),
    // Green -> communal hall porch
    Object.freeze({ x0: 0, z0: 1.0, x1: 0, z1: -10.5, halfW: 2.4 }),
    // Green -> Gardener's Cottage (west)
    Object.freeze({ x0: -4.0, z0: 5.5, x1: -14.8, z1: 5.5, halfW: 1.85 }),
    // Green -> East Cottage & Herb Garden north gate
    Object.freeze({ x0: 4.5, z0: 4.2, x1: 18.0, z1: 2.0, halfW: 1.85 }),
    Object.freeze({ x0: 18.0, z0: 5.8, x1: 18.0, z1: 1.4, halfW: 1.75 }),
    // Green -> Herb Garden west gate
    Object.freeze({ x0: 5.0, z0: 8.8, x1: 14.2, z1: 9.1, halfW: 1.75 }),
    // Green -> Kitchen Garden north/east gate
    Object.freeze({ x0: -4.2, z0: 13.8, x1: -9.8, z1: 13.8, halfW: 1.8 }),
    // South-east lane -> Closed Cottage door
    Object.freeze({ x0: 2.0, z0: 21.0, x1: 16.2, z1: 21.0, halfW: 1.85 }),
    // Hall west lane -> NW ruin & back orchard
    Object.freeze({ x0: -5.5, z0: -3.0, x1: -11.0, z1: -12.0, halfW: 1.85 }),
    Object.freeze({ x0: -11.0, z0: -12.0, x1: -11.0, z1: -24.5, halfW: 1.9 }),
    Object.freeze({ x0: -11.0, z0: -12.0, x1: -19.5, z1: -12.0, halfW: 1.75 }),
    // Hall east lane -> East cottage & back orchard
    Object.freeze({ x0: 5.5, z0: -3.0, x1: 11.0, z1: -12.0, halfW: 1.85 }),
    Object.freeze({ x0: 11.0, z0: -12.0, x1: 11.0, z1: -24.5, halfW: 1.9 }),
    Object.freeze({ x0: 11.0, z0: -1.5, x1: 16.5, z1: -1.5, halfW: 1.7 }),
    // Back orchard cross path
    Object.freeze({ x0: -10.8, z0: -23.5, x1: 12.2, z1: -23.5, halfW: 1.85 }),
    Object.freeze({ x0: 0, z0: -21.0, x1: 0, z1: -28.0, halfW: 1.75 }),
    // Kitchen garden interior walkway
    Object.freeze({ x0: -9.8, z0: 13.0, x1: -9.8, z1: 18.8, halfW: 1.3 }),
    // Herb garden interior crossway
    Object.freeze({ x0: 14.0, z0: 9.2, x1: 21.8, z1: 9.2, halfW: 1.4 }),
    Object.freeze({ x0: 18.4, z0: 6.0, x1: 18.4, z1: 11.0, halfW: 1.4 }),
  ]),
});

function distToSegment(px, pz, s) {
  const vx = s.x1 - s.x0;
  const vz = s.z1 - s.z0;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 1e-6) return Math.hypot(px - s.x0, pz - s.z0);
  const t = Math.max(0, Math.min(1, ((px - s.x0) * vx + (pz - s.z0) * vz) / lenSq));
  return Math.hypot(px - (s.x0 + t * vx), pz - (s.z0 + t * vz));
}

export function isVillageLane(x, z, pad = 0) {
  const g = VILLAGE_LANES.green;
  if (Math.hypot(x - g.cx, z - g.cz) <= g.r + pad) return true;
  for (const s of VILLAGE_LANES.segments) {
    if (distToSegment(x, z, s) <= s.halfW + pad) return true;
  }
  return false;
}

function insideBox(x, z, x0, x1, z0, z1, pad = 0) {
  return x >= x0 - pad && x <= x1 + pad && z >= z0 - pad && z <= z1 + pad;
}

export function isVillageKeepClear(x, z, pad = 0) {
  if (isVillageLane(x, z, pad)) return true;
  if (Math.hypot(x - VILLAGE_SPAWN_LOCAL.x, z - VILLAGE_SPAWN_LOCAL.z) <= 2.8 + pad) return true;
  if (Math.hypot(x - VILLAGE_EXIT_LOCAL.x, z - VILLAGE_EXIT_LOCAL.z) <= 2.8 + pad) return true;

  for (const b of VILLAGE_BUILDINGS) {
    if (insideBox(x, z, b.x - b.rx, b.x + b.rx, b.z - b.rz, b.z + b.rz, 1.35 + pad)) return true;
    if (b.porch && insideBox(x, z, b.porch.x0, b.porch.x1, b.porch.z0, b.porch.z1, 1.0 + pad)) return true;
  }
  for (const d of Object.values(VILLAGE_DOOR_APPROACHES)) {
    if (Math.hypot(x - d.x, z - d.z) <= 2.2 + pad) return true;
  }
  for (const g of VILLAGE_GARDENS) {
    if (insideBox(x, z, g.x0, g.x1, g.z0, g.z1, 0.9 + pad)) return true;
  }
  for (const f of VILLAGE_FENCES) {
    const x0 = Math.min(f.x0, f.x1) - f.halfThick;
    const x1 = Math.max(f.x0, f.x1) + f.halfThick;
    const z0 = Math.min(f.z0, f.z1) - f.halfThick;
    const z1 = Math.max(f.z0, f.z1) + f.halfThick;
    if (insideBox(x, z, x0, x1, z0, z1, 0.8 + pad)) return true;
  }
  if (Math.hypot(x - VILLAGE_WELL.x, z - VILLAGE_WELL.z) <= 2.3 + pad) return true;
  for (const key of ['milepost', 'noticeboard', 'seDoorInspect', 'nwRuinInspect', 'kgInspect']) {
    const p = VILLAGE_LANDMARKS[key];
    if (Math.hypot(x - p.x, z - p.z) <= 1.8 + pad) return true;
    if (p.inspectLocal && Math.hypot(x - p.inspectLocal.x, z - p.inspectLocal.z) <= 1.6 + pad) return true;
  }
  return false;
}

const wbox = (x0, x1, z0, z1) => Object.freeze({
  x0: VILLAGE_ORIGIN + x0,
  x1: VILLAGE_ORIGIN + x1,
  z0: VILLAGE_ORIGIN + z0,
  z1: VILLAGE_ORIGIN + z1,
});

// World-space wind shelter zones strictly inside VILLAGE_BOUNDS.
// Central green and south entry lane remain open for natural forest breeze.
export const VILLAGE_WIND_SHELTER = Object.freeze([
  Object.freeze({ box: wbox(-41, -24, -40, 38), factor: 0.48 }),
  Object.freeze({ box: wbox(24, 41, -40, 38), factor: 0.48 }),
  Object.freeze({ box: wbox(-24, 24, -41, -29), factor: 0.52 }),
  Object.freeze({ box: wbox(-8.5, 8.5, -18.5, -9.0), factor: 0.62 }),
  Object.freeze({ box: wbox(-22.5, -13.5, 1.0, 10.0), factor: 0.58 }),
  Object.freeze({ box: wbox(13.5, 22.5, -6.0, 2.5), factor: 0.58 }),
  Object.freeze({ box: wbox(15.5, 24.5, 16.5, 25.5), factor: 0.54 }),
  Object.freeze({ box: wbox(-23.5, -15.5, -20.0, -13.0), factor: 0.42 }),
]);

// World-space overhead roof/overhang shelter zones strictly inside VILLAGE_BOUNDS.
export const VILLAGE_ROOF_ZONES = Object.freeze([
  // Building footprints (solid roofs)
  Object.freeze({ box: wbox(-5.6, 5.6, -17.9, -11.1), kind: 'solid', factor: 0.95 }),
  Object.freeze({ box: wbox(-21.2, -15.8, 1.8, 9.2), kind: 'solid', factor: 0.95 }),
  Object.freeze({ box: wbox(14.3, 21.7, -5.2, 0.2), kind: 'solid', factor: 0.95 }),
  Object.freeze({ box: wbox(16.9, 22.1, 17.5, 24.5), kind: 'solid', factor: 0.95 }),
  // NW ruin partial overhead remnant on rear-left corner
  Object.freeze({ box: wbox(-23.0, -19.5, -19.2, -16.5), kind: 'overhang', factor: 0.65 }),
  // Porches & covered stone well
  Object.freeze({ box: wbox(-3.2, 3.2, -11.1, -9.1), kind: 'overhang', factor: 0.88 }),
  Object.freeze({ box: wbox(-15.8, -14.0, 3.5, 7.5), kind: 'overhang', factor: 0.85 }),
  Object.freeze({ box: wbox(15.8, 20.2, 0.2, 2.0), kind: 'overhang', factor: 0.85 }),
  Object.freeze({ box: wbox(-0.9, 1.9, 6.1, 8.9), kind: 'overhang', factor: 0.72 }),
  // Woodland canopy fringe
  Object.freeze({ box: wbox(-41, -26, -40, 38), kind: 'canopy', factor: 0.30 }),
  Object.freeze({ box: wbox(26, 41, -40, 38), kind: 'canopy', factor: 0.30 }),
  Object.freeze({ box: wbox(-26, 26, -41, -32), kind: 'canopy', factor: 0.30 }),
]);
