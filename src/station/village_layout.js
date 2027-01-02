// Pure ES layout contract for the Secluded Overgrown Village (Map 10) — extended village.
// Zero Three.js imports so Node tests, env descriptors, terrain, architecture,
// interiors, collision, and story modules share one authoritative coordinate source.

export const VILLAGE_MAP = 10;
export const VILLAGE_ORIGIN = 9000;

// The original hamlet stays at the southern edge. Keep its origin, door and save
// coordinates unchanged; the north and side extensions use this same local space.
// Preserve the 176m core and extend only its east edge for the broad meadow.
export const VILLAGE_LOCAL_BOUNDS = Object.freeze({ x0: -88, x1: 124, z0: -134, z1: 42 });
export const VILLAGE_BOUNDS = Object.freeze(Object.fromEntries(
  Object.entries(VILLAGE_LOCAL_BOUNDS).map(([k, v]) => [k, VILLAGE_ORIGIN + v])
));
// One shared terrain extent covers the playable rectangle plus wooded horizon.
export const VILLAGE_GROUND_REGION = Object.freeze({
  x0: -128, x1: 164, z0: -174, z1: 82, maskSize: 832,
});
// Horizon-only apron eases into a low grassy rise toward the rising sun.
// It is wholly outside playable bounds and never registers a collider.
export const VILLAGE_HORIZON_REGION = Object.freeze({ x0: 164, x1: 304, z0: -174, z1: 82 });
export const VILLAGE_LOCAL_FIELD = Object.freeze({
  x0: -112, x1: 148, z0: -158, z1: 66,
});
// A sheltered hollow just beyond the school, reached by a low, unmarked
// walking trail. It is ordinary scenery for now; no encounter or lore gate.
export const VILLAGE_ROSE_MEADOW = Object.freeze({
  x: 95, z: 25, rx: 27, rz: 16, depth: 1.4,
});
export function isVillageRoseMeadow(x, z, pad = 0) {
  const m = VILLAGE_ROSE_MEADOW;
  return ((x - m.x) / (m.rx + pad)) ** 2 + ((z - m.z) / (m.rz + pad)) ** 2 <= 1;
}
// Analytic C1 bowl: flat village ground meets the hollow at zero height and
// zero slope. Keep the old village, all houses and the spawn at exactly y=0.
export function villageElevationLocal(x, z) {
  // The distant meadow ground now has several physical rolling banks,
  // beyond the walkable east edge only: keep the playable bowl and all
  // building/door/companion coordinates exactly unchanged.
  if (x > VILLAGE_LOCAL_BOUNDS.x1) {
    const d=x-VILLAGE_LOCAL_BOUNDS.x1;
    const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
    const gauss=(v,w)=>Math.exp(-Math.pow(v/w,2));
    const edge=smooth(d/10);
    const ridgeA=4.5*gauss(d-22,13)*(.61+.39*Math.cos((z-8)*.085));
    const ridgeB=6.1*gauss(d-57,18)*(.58+.42*Math.sin((z+14)*.058));
    const ridgeC=7.9*gauss(d-97,25)*(.62+.38*Math.cos((z-22)*.058));
    const undulation=1.45+.78*Math.sin(z*.095+d*.12)+.54*Math.cos(z*.117-d*.084);
    const farLift=smooth((d-65)/106)*(1.3+.64*Math.sin(z*.062+d*.023));
    return edge*Math.max(0,undulation+ridgeA+ridgeB+ridgeC+farLift);
  }
  const m = VILLAGE_ROSE_MEADOW;
  const r2 = ((x - m.x) / m.rx) ** 2 + ((z - m.z) / m.rz) ** 2;
  if (!(r2 < 1)) return 0;
  const t = 1 - r2;
  // A shallow tread between staggered banks. The edge retains zero slope.
  const dx=x-91, dz=z-25;
  const across=dz-.83*Math.sin(dx*.37);
  const smooth=v=>{v=Math.max(0,Math.min(1,v));return v*v*(3-2*v)};
  const tread=smooth((Math.abs(across)-.35)/2.1);
  const ripple=.033*Math.sin(3.8*dx+dz)*Math.sin(3.3*dz-.8*dx)
              +.045*Math.cos(dx*1.9+dz*2.1);
  const hummock=.22*Math.sin(dx*.87+dz*.52)+.15*Math.cos(dz*1.26-dx*.38);
  const close=1-smooth((Math.hypot(dx,dz)-4)/2);
  const banks=tread*(.34+hummock)+.16*Math.sin(dx*.63)*Math.sin(dz*.69);
  const knoll=1.18*Math.exp(-(((dx-12)/5.4)**2+((dz+5)/6)**2));
  const relief=banks+knoll+close*ripple*(.25+.75*tread);
  return (-m.depth+relief)*t*t*(3-2*t);
}
export function villageElevationAt(x, z) {
  return villageElevationLocal(x - VILLAGE_ORIGIN, z - VILLAGE_ORIGIN);
}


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
// flip: false -> front (+z), flip: true + rotY (+pi/2 east, -pi/2 west).
export const VILLAGE_BUILDINGS = Object.freeze([
  Object.freeze({
    id: 'village_hall',
    name: 'Communal Hall',
    style: 'hall',
    enterable: true,
    x: 0,
    z: -14.5,
    rx: 4.9,
    rz: 3.1,
    w: 9.8,
    d: 6.2,
    h: 6.4,
    facing: 'south',
    rotY: 0,
    tint: 0xc2bcae,
    // Porch raised above window lintels (eave height ~4.16m) with crooked roof-ridge bell-cote.
    porch: Object.freeze({ x0: -2.8, x1: 2.8, z0: -11.4, z1: -9.2, h: 3.55, posts: Object.freeze([[-2.55, -9.4], [2.55, -9.4]]) }),
    belfry: true,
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
    tint: 0xbcb5a2,
    // Narrow 2.4m canopy centered strictly over doorway bay (clear of flanking windows).
    porch: Object.freeze({ x0: -15.8, x1: -14.0, z0: 4.3, z1: 6.7, h: 2.72, posts: Object.freeze([[-14.2, 4.48], [-14.2, 6.52]]) }),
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
    tint: 0xaab4a8,
    // Narrow 2.4m canopy with subtle aged sag/tilt centered over doorway bay.
    porch: Object.freeze({ x0: 16.8, x1: 19.2, z0: 0.2, z1: 2.0, h: 2.72, sagTilt: 0.035, posts: Object.freeze([[16.98, 1.8], [19.02, 1.8]]) }),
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
    tint: 0xa4a292,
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
    tint: 0xaeb5a6,
    porch: null,
  }),

  // 16 new district buildings; original five above keep their exact footprints.
  Object.freeze({ id: 'village_w1', name: 'Stone residence', style: 'farmhouse', expanded: true, enterable: false, x: -35, z: -20, rx: 5.0, rz: 3.5, w: 10, d: 7, h: 5.9, facing: 'south', flip: false, rotY: 0, tint: 0xc2baae, porch: null }),
  Object.freeze({ id: 'village_w2', name: 'Tin-roof dwelling', style: 'farmhouse', expanded: true, enterable: false, x: -53, z: -20, rx: 3.5, rz: 4.5, w: 9, d: 7, h: 5.4, facing: 'east', flip: true, rotY: Math.PI * 0.5, tint: 0xb4beb5, porch: null }),
  Object.freeze({ id: 'village_w3', name: 'Timber home', style: 'farmhouse', expanded: true, enterable: false, x: -54, z: 2, rx: 3.0, rz: 4.2, w: 8.4, d: 6, h: 5.0, facing: 'east', flip: true, rotY: Math.PI * 0.5, tint: 0xbaa998, porch: null }),
  Object.freeze({ id: 'village_w4', name: 'Carpenter workshop', style: 'carpenter', expanded: true, enterable: true, x: -34, z: 2, rx: 4.0, rz: 6.0, w: 12, d: 8, h: 5.9, facing: 'west', flip: true, rotY: -Math.PI * 0.5, tint: 0xc0b7aa, porch: null }),
  Object.freeze({ id: 'village_w5', name: 'Hay barn', style: 'barn', expanded: true, enterable: false, x: -35, z: 14, rx: 5.0, rz: 3.5, w: 10, d: 7, h: 6.0, facing: 'south', flip: false, rotY: 0, tint: 0xbaa992, porch: null }),
  Object.freeze({ id: 'village_w6', name: 'Ruined house', style: 'ruin', expanded: true, enterable: false, x: -57, z: -42, rx: 3.0, rz: 4.25, w: 8.5, d: 6, h: 5.1, facing: 'east', flip: true, rotY: Math.PI * 0.5, tint: 0xaeb5a6, porch: null }),
  Object.freeze({ id: 'village_e1', name: 'Stone cottage', style: 'farmhouse', expanded: true, enterable: false, x: 34, z: -5, rx: 4.5, rz: 3.0, w: 9, d: 6, h: 5.2, facing: 'south', flip: false, rotY: 0, tint: 0xc1b7a8, porch: null }),
  Object.freeze({ id: 'village_e2', name: 'Gable cottage', style: 'farmhouse', expanded: true, enterable: false, x: 34, z: 11, rx: 4.25, rz: 3.25, w: 8.5, d: 6.5, h: 5.4, facing: 'north', flip: false, rotY: Math.PI, tint: 0xafb8ac, porch: null }),
  Object.freeze({ id: 'village_e3', name: 'General store', style: 'village_store', expanded: true, enterable: true, x: 54, z: -7, rx: 6.0, rz: 3.5, w: 12, d: 7, h: 5.8, facing: 'south', flip: false, rotY: 0, tint: 0xbac4be, porch: null }),
  Object.freeze({ id: 'village_e4', name: 'School', style: 'schoolhouse', expanded: true, enterable: true, x: 54, z: 15, rx: 8.0, rz: 4.0, w: 16, d: 8, h: 6.5, facing: 'north', flip: false, rotY: Math.PI, tint: 0xc4b7a6, porch: null }),
  Object.freeze({ id: 'village_e5', name: 'Dairy shed', style: 'barn', expanded: true, enterable: false, x: 59, z: -33, rx: 4.5, rz: 6.0, w: 12, d: 9, h: 6.1, facing: 'west', flip: true, rotY: -Math.PI * 0.5, tint: 0xb6b19d, porch: null }),
  Object.freeze({ id: 'village_e6', name: 'Foreman home', style: 'farmhouse', expanded: true, enterable: false, x: 34, z: -34, rx: 3.5, rz: 4.5, w: 9, d: 7, h: 5.5, facing: 'east', flip: true, rotY: Math.PI * 0.5, tint: 0xb1b9a7, porch: null }),
  Object.freeze({ id: 'village_n1', name: 'Farm barn', style: 'barn', expanded: true, enterable: false, x: -13, z: -57, rx: 6.0, rz: 4.5, w: 12, d: 9, h: 6.8, facing: 'south', flip: false, rotY: 0, tint: 0xb9aa94, porch: null }),
  Object.freeze({ id: 'village_n2', name: 'Pump shed', style: 'pump_house', expanded: true, enterable: false, x: 14, z: -57, rx: 4.0, rz: 3.0, w: 8, d: 6, h: 4.4, facing: 'south', flip: false, rotY: 0, tint: 0xb7bbae, porch: null }),
  Object.freeze({ id: 'village_n3', name: 'Grain store', style: 'barn', expanded: true, enterable: false, x: -26, z: -75, rx: 4.0, rz: 5.5, w: 11, d: 8, h: 5.9, facing: 'east', flip: true, rotY: Math.PI * 0.5, tint: 0xb9b39f, porch: null }),
  Object.freeze({ id: 'village_n4', name: 'Farm home', style: 'farmhouse', expanded: true, enterable: false, x: 24, z: -75, rx: 3.5, rz: 4.5, w: 9, d: 7, h: 5.4, facing: 'west', flip: true, rotY: -Math.PI * 0.5, tint: 0xbdb1a0, porch: null }),
]);

// Clear exterior doorway approaches for the original and new enterable interiors (local & world coords).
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
  // Expanded native interiors share the exact front-door art offsets.
  village_w4: Object.freeze({ id: 'village_w4', x: -39.5, z: -0.16, wx: VILLAGE_ORIGIN - 39.5, wz: VILLAGE_ORIGIN - 0.16, facing: Object.freeze([-1, 0]), label: 'Carpenter workshop' }),
  village_e3: Object.freeze({ id: 'village_e3', x: 51, z: -2.0, wx: VILLAGE_ORIGIN + 51, wz: VILLAGE_ORIGIN - 2.0, facing: Object.freeze([0, 1]), label: 'General store' }),
  village_e4: Object.freeze({ id: 'village_e4', x: 57.2, z: 9.5, wx: VILLAGE_ORIGIN + 57.2, wz: VILLAGE_ORIGIN + 9.5, facing: Object.freeze([0, -1]), label: 'Schoolhouse' }),
});

// Closed buildings still have accessible frontages, without advertising a door
// or introducing a story marker. Keep all actual approaches clear of vegetation.
export const VILLAGE_EXPANSION_APPROACHES = Object.freeze(
  VILLAGE_BUILDINGS.filter(b => b.expanded).map(b => {
    const door = VILLAGE_DOOR_APPROACHES[b.id];
    const sx = Math.round(Math.sin(b.rotY)), sz = Math.round(Math.cos(b.rotY));
    return Object.freeze({
      id: b.id, x: door?.x ?? b.x + sx * (b.rx + 1.7),
      z: door?.z ?? b.z + sz * (b.rz + 1.7),
    });
  })
);

// Future optional woodland trail; this is only a traversable location.
export const VILLAGE_ORCHARD_TRAIL = Object.freeze({ x: 0, z: -120 });

const prop = (id, style, x, z, w, d, h, rotY = 0) => {
  const swap = Math.abs(Math.sin(rotY)) > 0.5;
  return Object.freeze({ id, style, x, z, w, d, h, rotY, rx: (swap ? d : w) / 2, rz: (swap ? w : d) / 2 });
};

// Approved rural prop models, arranged against district frontages and clear of
// actual doors, building footprints and the walkable lane centerline.
export const VILLAGE_EXPANSION_PROPS = Object.freeze([
  prop('west_postbox', 'mail_drop', -38, -15.7, .65, .42, 1.15),
  prop('west_seat', 'village_bench', -31.5, -15.7, 1.8, .65, .94),
  prop('west_fruit_crate', 'orchard_crate', -48.8, -22.5, .7, .55, .58, Math.PI / 2),
  prop('west_feed_chest', 'feed_chest', -50, -1.1, .9, .62, .65, Math.PI / 2),
  prop('workshop_cabinet', 'field_cabinet', -38.9, 5.6, .7, .5, 1.3, -Math.PI / 2),
  prop('west_barn_cart', 'orchard_handcart', -28.7, 14, 1.5, 2.1, 1.1),
  prop('east_residence_seat', 'village_bench', 31, -1.3, 1.8, .65, .94),
  prop('east_postbox', 'mail_drop', 37, 7, .65, .42, 1.15, Math.PI),
  prop('store_produce', 'orchard_crate', 58.3, -2.6, .7, .55, .58),
  prop('school_seat', 'village_bench', 61.1, 10.1, 1.8, .65, .94, Math.PI),
  prop('dairy_trough', 'water_trough', 53.4, -35.5, 1.8, .75, .65, -Math.PI / 2),
  prop('foreman_postbox', 'mail_drop', 38.45, -31, .65, .42, 1.15, Math.PI / 2),
  prop('farm_handcart', 'orchard_handcart', -17.3, -51.1, 1.5, 2.1, 1.1),
  prop('farm_trough', 'water_trough', -7.5, -51.5, 1.8, .75, .65),
  prop('farm_pump', 'hand_pump', 16.5, -53.3, .8, .75, 1.3),
  prop('farm_pump_cabinet', 'field_cabinet', 11.3, -53.25, .7, .5, 1.3),
  prop('grain_feed_chest', 'feed_chest', -21.2, -72.7, .9, .62, .65, Math.PI / 2),
  prop('farmhouse_crate', 'orchard_crate', 19.8, -77.5, .7, .55, .58, -Math.PI / 2),
  prop('orchard_rest_seat', 'village_bench', 5.3, -107.3, 1.8, .65, .94),
  prop('orchard_fruit_crate', 'orchard_crate', -5.2, -108.4, .7, .55, .58),
  prop('orchard_old_pump', 'hand_pump', 11, -102.6, .8, .75, 1.3),
]);

export const VILLAGE_WELL = Object.freeze({
  x: 0.5,
  z: 7.5,
  rx: 1.2,
  rz: 1.2,
  h: 2.75,
  inspectLocal: Object.freeze({ x: 0.5, z: 10.0 }),
});

// Overgrown cultivated gardens and root-heaved back orchard with raised soil beds.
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
    name: 'Root Hollow & Communal Orchard',
    x0: -10.0,
    x1: 12.0,
    z0: -31.0,
    z1: -21.0,
    beds: Object.freeze([
      Object.freeze({ id: 'bo_bed_w', x: -6.2, z: -27.5, rx: 1.4, rz: 0.85, h: 0.30 }),
      Object.freeze({ id: 'bo_bed_e', x: 7.2, z: -27.5, rx: 1.4, rz: 0.85, h: 0.30 }),
    ]),
    gates: Object.freeze([
      Object.freeze({ x0: -10.5, x1: -6.5, z0: -24.2, z1: -20.5 }),
      Object.freeze({ x0: -1.6, x1: 1.6, z0: -21.5, z1: -20.5 }),
      Object.freeze({ x0: 7.5, x1: 12.5, z0: -24.2, z1: -20.5 }),
    ]),
  }),
]);

// Fence and low mossy stone wall segments (non-overlapping corner-trimmed runs).
// Back Orchard wall is intentionally broken into root-heaved ruined remnants.
export const VILLAGE_FENCES = Object.freeze([
  // Kitchen Garden 1 — derelict timber/wattle fencing (missing rails, leaning posts)
  Object.freeze({ id: 'kg_w', kind: 'wattle', derelict: true, x0: -13.5, z0: 12.82, x1: -13.5, z1: 19.68, halfThick: 0.14, h: 1.05 }),
  Object.freeze({ id: 'kg_n', kind: 'wattle', derelict: true, x0: -13.18, z0: 12.5, x1: -10.80, z1: 12.5, halfThick: 0.14, h: 1.05 }),
  Object.freeze({ id: 'kg_e', kind: 'wattle', derelict: true, x0: -7.0, z0: 16.05, x1: -7.0, z1: 19.68, halfThick: 0.14, h: 1.05 }),
  Object.freeze({ id: 'kg_s', kind: 'wattle', derelict: true, x0: -13.18, z0: 20.0, x1: -7.32, z1: 20.0, halfThick: 0.14, h: 1.05 }),

  // Terraced Herb Garden 2 — low mossy stone walls (3.0m west gate, 3.2m north gate)
  Object.freeze({ id: 'hg_wn', kind: 'stone_wall', x0: 13.5, z0: 5.98, x1: 13.5, z1: 7.55, halfThick: 0.22, h: 0.72 }),
  Object.freeze({ id: 'hg_ws', kind: 'stone_wall', x0: 13.5, z0: 10.65, x1: 13.5, z1: 12.52, halfThick: 0.22, h: 0.72 }),
  Object.freeze({ id: 'hg_nw', kind: 'stone_wall', x0: 13.98, z0: 5.5, x1: 16.95, z1: 5.5, halfThick: 0.22, h: 0.72 }),
  Object.freeze({ id: 'hg_ne', kind: 'stone_wall', x0: 20.25, z0: 5.5, x1: 23.02, z1: 5.5, halfThick: 0.22, h: 0.72 }),
  Object.freeze({ id: 'hg_e', kind: 'stone_wall', x0: 23.5, z0: 5.98, x1: 23.5, z1: 12.52, halfThick: 0.22, h: 0.72 }),
  Object.freeze({ id: 'hg_s', kind: 'stone_wall', x0: 13.98, z0: 13.0, x1: 23.02, z1: 13.0, halfThick: 0.22, h: 0.72 }),

  // Back Communal Orchard — partially collapsed, root-heaved stone wall remnants
  Object.freeze({ id: 'bo_nw', kind: 'stone_wall', ruined: true, x0: -9.48, z0: -31.0, x1: -3.50, z1: -31.0, halfThick: 0.24, h: 0.74 }),
  Object.freeze({ id: 'bo_ne', kind: 'stone_wall', ruined: true, x0: 4.50, z0: -31.0, x1: 11.48, z1: -31.0, halfThick: 0.24, h: 0.68 }),
  Object.freeze({ id: 'bo_w', kind: 'stone_wall', ruined: true, x0: -10.0, z0: -30.48, x1: -10.0, z1: -26.40, halfThick: 0.24, h: 0.70 }),
  Object.freeze({ id: 'bo_e', kind: 'stone_wall', ruined: true, x0: 12.0, z0: -30.48, x1: 12.0, z1: -26.10, halfThick: 0.24, h: 0.66 }),
  Object.freeze({ id: 'bo_sw', kind: 'stone_wall', ruined: true, x0: -6.20, z0: -21.0, x1: -2.40, z1: -21.0, halfThick: 0.24, h: 0.64 }),
  Object.freeze({ id: 'bo_se', kind: 'stone_wall', ruined: true, x0: 2.80, z0: -21.0, x1: 6.90, z1: -21.0, halfThick: 0.24, h: 0.62 }),
]);

// Solid landmarks, eerie village focal points, unlit lanterns & weathered props.
export const VILLAGE_LANDMARKS = Object.freeze({
  entryPillarW: Object.freeze({ id: 'pillar_w', x: -3.6, z: 31.0, rx: 0.52, rz: 0.52, h: 2.15 }),
  entryPillarE: Object.freeze({ id: 'pillar_e', x: 3.6, z: 31.0, rx: 0.52, rz: 0.52, h: 2.15 }),
  milepost: Object.freeze({ id: 'milepost', x: 2.8, z: 25.8, rx: 0.28, rz: 0.28, h: 1.65, inspectLocal: Object.freeze({ x: 1.5, z: 25.8 }) }),
  noticeboard: Object.freeze({ id: 'noticeboard', x: -4.8, z: 11.5, rx: 0.85, rz: 0.24, h: 2.05, inspectLocal: Object.freeze({ x: -4.8, z: 13.0 }) }),

  // Replaced symmetrical park benches with two asymmetrical weathered remnants.
  weatheredBench: Object.freeze({ id: 'weathered_bench', x: -5.6, z: 3.3, rx: 0.92, rz: 0.34, h: 0.56, rotY: 0.14 }),
  brokenBench: Object.freeze({ id: 'broken_bench', x: 6.2, z: 9.6, rx: 0.85, rz: 0.36, h: 0.42, rotY: -0.22 }),

  // Eerie Landmark 1: Moss-Veiled Stone Effigy off the hall west lane.
  stoneEffigy: Object.freeze({
    id: 'stone_effigy',
    x: -8.8,
    z: -5.2,
    rx: 1.05,
    rz: 1.05,
    h: 2.95,
    inspectLocal: Object.freeze({ x: -7.0, z: -3.8 }),
  }),

  // Eerie Landmark 2: Sunken Root-Hollow Seepage Basin inside Back Orchard.
  rootHollow: Object.freeze({
    id: 'root_hollow',
    x: 0.5,
    z: -26.8,
    rx: 2.15,
    rz: 2.15,
    h: 0.65,
    inspectLocal: Object.freeze({ x: 0.5, z: -23.4 }),
  }),

  // 4 Crooked Unlit Village Lantern Posts (zero light emission).
  lanternS: Object.freeze({ id: 'lantern_s', x: -2.7, z: 23.2, rx: 0.28, rz: 0.28, h: 2.55, lean: 0.08 }),
  lanternGreen: Object.freeze({ id: 'lantern_green', x: 4.6, z: 5.8, rx: 0.28, rz: 0.28, h: 2.60, lean: -0.07 }),
  lanternHall: Object.freeze({ id: 'lantern_hall', x: -3.8, z: -8.9, rx: 0.28, rz: 0.28, h: 2.55, lean: 0.09 }),
  lanternEast: Object.freeze({ id: 'lantern_east', x: 15.2, z: 2.2, rx: 0.28, rz: 0.28, h: 2.50, lean: -0.10 }),

  // Overturned/broken wooden handcart near SE lane bend.
  handcart: Object.freeze({
    id: 'handcart',
    x: 9.2,
    z: 14.5,
    rx: 0.90,
    rz: 0.62,
    h: 0.85,
    rotY: 0.42,
    inspectLocal: Object.freeze({ x: 7.4, z: 14.5 }),
  }),

  kgBarrel: Object.freeze({ id: 'kg_barrel', x: -8.1, z: 14.4, rx: 0.36, rz: 0.36, h: 0.88 }),
  kgCrate: Object.freeze({ id: 'kg_crate', x: -9.3, z: 14.4, rx: 0.38, rz: 0.38, h: 0.58 }),
  hgBench: Object.freeze({ id: 'hg_bench', x: 15.5, z: 6.8, rx: 0.88, rz: 0.34, h: 0.54, rotY: 0, inspectLocal: Object.freeze({ x: 15.5, z: 8.1 }) }),
  hgCrates: Object.freeze({ id: 'hg_crates', x: 18.6, z: 11.4, rx: 0.45, rz: 0.45, h: 0.62 }),
  seWoodpile: Object.freeze({ id: 'se_woodpile', x: 23.35, z: 20.8, rx: 0.72, rz: 1.75, h: 1.65 }),
  seDoorInspect: Object.freeze({ x: 15.5, z: 21.0 }),
  nwRuinInspect: Object.freeze({ x: -19.5, z: -12.0 }),
  boBarrel: Object.freeze({ id: 'bo_barrel', x: 6.6, z: -24.0, rx: 0.40, rz: 0.40, h: 0.92, inspectLocal: Object.freeze({ x: 5.0, z: -24.0 }) }),
  boCrate: Object.freeze({ id: 'bo_crate', x: 7.8, z: -24.0, rx: 0.40, rz: 0.40, h: 0.58 }),
  kgInspect: Object.freeze({ x: -9.8, z: 15.9 }),
});


// Small untended, ground-level flowerbeds: intentionally not obstacles. Their
// slightly sunken soil patches and mixed native planting distinguish the
// residential frontages from the overgrown rose hollow.
export const VILLAGE_FLOWERBEDS = Object.freeze([
  Object.freeze({ id: 'hall_side_bed', x: 6.25, z: -14.6, rx: .66, rz: 1.45 }),
  Object.freeze({ id: 'gardener_side_bed', x: -22.45, z: 4.8, rx: .55, rz: 1.25 }),
  Object.freeze({ id: 'stone_home_bed', x: -29.05, z: -20, rx: .60, rz: 1.75 }),
  Object.freeze({ id: 'workshop_bed', x: -34, z: -5.35, rx: 1.60, rz: .60 }),
  Object.freeze({ id: 'timber_home_bed', x: -55, z: 7.35, rx: 1.50, rz: .65 }),
  Object.freeze({ id: 'east_home_bed', x: 39.65, z: -4.9, rx: .65, rz: 1.45 }),
  Object.freeze({ id: 'gable_home_bed', x: 30.25, z: 6.55, rx: .75, rz: .60 }),
  Object.freeze({ id: 'store_side_bed', x: 47, z: -7.9, rx: .55, rz: 1.40 }),
  Object.freeze({ id: 'school_front_bed', x: 49, z: 9.45, rx: 1.65, rz: .60 }),
  Object.freeze({ id: 'school_side_bed', x: 63.2, z: 14, rx: .50, rz: 1.80 }),
  Object.freeze({ id: 'farm_home_bed', x: 28.7, z: -75, rx: .50, rz: 1.55 }),
]);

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
    // Hall west lane -> NW ruin & back orchard (swings cleanly around stoneEffigy)
    Object.freeze({ x0: -5.5, z0: -3.0, x1: -11.0, z1: -12.0, halfW: 1.85 }),
    Object.freeze({ x0: -11.0, z0: -12.0, x1: -11.0, z1: -24.5, halfW: 1.9 }),
    Object.freeze({ x0: -11.0, z0: -12.0, x1: -19.5, z1: -12.0, halfW: 1.75 }),
    // Hall east lane -> East cottage & back orchard
    Object.freeze({ x0: 5.5, z0: -3.0, x1: 11.0, z1: -12.0, halfW: 1.85 }),
    Object.freeze({ x0: 11.0, z0: -12.0, x1: 11.0, z1: -24.5, halfW: 1.9 }),
    Object.freeze({ x0: 11.0, z0: -1.5, x1: 16.5, z1: -1.5, halfW: 1.7 }),
    // Back orchard cross path (south of Root Hollow basin)
    Object.freeze({ x0: -10.8, z0: -23.5, x1: 12.2, z1: -23.5, halfW: 1.85 }),
    // Kitchen garden interior walkway
    Object.freeze({ x0: -9.8, z0: 13.0, x1: -9.8, z1: 18.8, halfW: 1.3 }),
    // Herb garden interior crossway
    Object.freeze({ x0: 14.0, z0: 9.2, x1: 21.8, z1: 9.2, halfW: 1.4 }),
    Object.freeze({ x0: 18.4, z0: 6.0, x1: 18.4, z1: 11.0, halfW: 1.4 }),

    // West/East neighborhoods, common farm lane, and orchard paths.
    Object.freeze({ x0: -19.5, z0: -12, x1: -44, z1: -12, halfW: 2.40 }),
    Object.freeze({ x0: -44, z0: -12, x1: -44, z1: 22, halfW: 2.40 }),
    Object.freeze({ x0: -44, z0: 22, x1: -29, z1: 22, halfW: 2.40 }),
    Object.freeze({ x0: -29, z0: 22, x1: -13, z1: 26, halfW: 2.40 }),
    Object.freeze({ x0: -13, z0: 26, x1: -5, z1: 25, halfW: 2.40 }),
    Object.freeze({ x0: -5, z0: 25, x1: 0, z1: 24.5, halfW: 2.40 }),
    Object.freeze({ x0: -44, z0: -45, x1: -44, z1: 22, halfW: 2.40 }),
    Object.freeze({ x0: 18, z0: 1.8, x1: 18, z1: 3.1, halfW: 1.70 }),
    Object.freeze({ x0: 18, z0: 3.1, x1: 44, z1: 3.1, halfW: 1.70 }),
    Object.freeze({ x0: 44, z0: -45, x1: 44, z1: 25, halfW: 2.40 }),
    Object.freeze({ x0: -3.5, z0: -23.5, x1: -3.5, z1: -29.5, halfW: 1.70 }),
    Object.freeze({ x0: -3.5, z0: -29.5, x1: 0, z1: -32, halfW: 1.70 }),
    Object.freeze({ x0: 0, z0: -32, x1: 0, z1: -45, halfW: 1.70 }),
    Object.freeze({ x0: -44, z0: -45, x1: 44, z1: -45, halfW: 2.40 }),
    Object.freeze({ x0: 0, z0: -45, x1: 0, z1: -93, halfW: 2.40 }),
    Object.freeze({ x0: 0, z0: -93, x1: 0, z1: -120, halfW: 1.00 }),
    Object.freeze({ x0: -25, z0: -105, x1: 25, z1: -105, halfW: 0.95 }),
    Object.freeze({ x0: 0, z0: -69, x1: -18, z1: -69, halfW: 1.30 }),
    Object.freeze({ x0: -18, z0: -69, x1: -18, z1: -75, halfW: 1.30 }),
    Object.freeze({ x0: 0, z0: -69, x1: 17, z1: -69, halfW: 1.30 }),
    Object.freeze({ x0: 17, z0: -69, x1: 17, z1: -75, halfW: 1.30 }),
    // Short footways from the district lanes to the three new enterable doors.
    Object.freeze({ x0: -44, z0: -0.16, x1: -39.5, z1: -0.16, halfW: 1.1 }),
    Object.freeze({ x0: 44, z0: 3.1, x1: 51, z1: 3.1, halfW: 1.25 }),
    Object.freeze({ x0: 51, z0: 3.1, x1: 51, z1: -2.0, halfW: 1.15 }),
    Object.freeze({ x0: 51, z0: 3.1, x1: 57.2, z1: 3.1, halfW: 1.05 }),
    Object.freeze({ x0: 57.2, z0: 3.1, x1: 57.2, z1: 9.5, halfW: 1.05 }),
    // Quiet narrow path behind the school to the lower rose hollow. No marker.
    Object.freeze({ x0: 44, z0: 25, x1: 55, z1: 25.5, halfW: 1.65 }),
    Object.freeze({ x0: 55, z0: 25.5, x1: 62, z1: 28, halfW: 1.3 }),
    Object.freeze({ x0: 62, z0: 28, x1: 67, z1: 28, halfW: 1.0 }),
    Object.freeze({ x0: 67, z0: 28, x1: 69, z1: 28, halfW: .8 }),
    Object.freeze({ x0: 69, z0: 28, x1: 77, z1: 27.5, halfW: .72 }),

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
  for (const d of VILLAGE_EXPANSION_APPROACHES) {
    if (Math.hypot(x - d.x, z - d.z) <= 1.55 + pad) return true;
  }
  for (const p of VILLAGE_EXPANSION_PROPS) {
    if (insideBox(x, z, p.x - p.rx, p.x + p.rx, p.z - p.rz, p.z + p.rz, 0.65 + pad)) return true;
  }
  for (const g of VILLAGE_GARDENS) {
    if (insideBox(x, z, g.x0, g.x1, g.z0, g.z1, 0.9 + pad)) return true;
  }
  for (const b of VILLAGE_FLOWERBEDS) {
    if (insideBox(x, z, b.x-b.rx, b.x+b.rx, b.z-b.rz, .6 + pad)) return true;
  }
  for (const f of VILLAGE_FENCES) {
    const x0 = Math.min(f.x0, f.x1) - f.halfThick;
    const x1 = Math.max(f.x0, f.x1) + f.halfThick;
    const z0 = Math.min(f.z0, f.z1) - f.halfThick;
    const z1 = Math.max(f.z0, f.z1) + f.halfThick;
    if (insideBox(x, z, x0, x1, z0, z1, 0.8 + pad)) return true;
  }
  if (Math.hypot(x - VILLAGE_WELL.x, z - VILLAGE_WELL.z) <= 2.3 + pad) return true;
  for (const p of Object.values(VILLAGE_LANDMARKS)) {
    if (Math.hypot(x - p.x, z - p.z) <= 1.8 + pad) return true;
    if (p.rx && p.rz && insideBox(x, z, p.x - p.rx, p.x + p.rx, p.z - p.rz, p.z + p.rz, 0.55 + pad)) return true;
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

// Shelter is authored by the actual building blocks and woodland fringe;
// the old 84m rectangular canopy bands would cover the new streets and houses.
const footprintZone = (b, pad = 0) => wbox(
  Math.max(VILLAGE_LOCAL_BOUNDS.x0, b.x - b.rx - pad),
  Math.min(VILLAGE_LOCAL_BOUNDS.x1, b.x + b.rx + pad),
  Math.max(VILLAGE_LOCAL_BOUNDS.z0, b.z - b.rz - pad),
  Math.min(VILLAGE_LOCAL_BOUNDS.z1, b.z + b.rz + pad)
);
const WOODLAND_FRINGE = Object.freeze([
  wbox(-87, -69, -133, 39),
  // Keep the rose hollow open to rain; no fake canopy across its clearing.
  wbox(69, 87, -133, 4),
  wbox(109, 123, -133, -7),
  wbox(-68, -28, -133, -121),
  wbox(28, 68, -133, -121),
]);

// World-space wind shelter zones strictly inside VILLAGE_BOUNDS.
export const VILLAGE_WIND_SHELTER = Object.freeze([
  ...WOODLAND_FRINGE.map(box => Object.freeze({ box, factor: 0.48 })),
  ...VILLAGE_BUILDINGS.map(b => Object.freeze({ box: footprintZone(b, 0.8), factor: b.style === 'ruin' ? 0.42 : 0.58 })),
]);

// World-space roof/overhang shelter zones strictly inside VILLAGE_BOUNDS.
export const VILLAGE_ROOF_ZONES = Object.freeze([
  ...VILLAGE_BUILDINGS.filter(b => b.style !== 'ruin').map(b =>
    Object.freeze({ box: footprintZone(b), kind: 'solid', factor: 0.95 })),
  // NW ruin partial overhead remnant on rear-left corner; preserve original.
  Object.freeze({ box: wbox(-23.0, -19.5, -19.2, -16.5), kind: 'overhang', factor: 0.65 }),
  // New W6 (east-facing ruin): same local partial rear-left patch, rotated.
  Object.freeze({ box: wbox(-60.0, -57.0, -42.0, -37.75), kind: 'overhang', factor: 0.65 }),
  ...VILLAGE_BUILDINGS.filter(b => b.porch).map(b => Object.freeze({
    box: wbox(b.porch.x0, b.porch.x1, b.porch.z0, b.porch.z1), kind: 'overhang',
    factor: b.style === 'hall' ? 0.88 : 0.84,
  })),
  Object.freeze({ box: wbox(-0.9, 1.9, 6.1, 8.9), kind: 'overhang', factor: 0.72 }),
  ...WOODLAND_FRINGE.map(box => Object.freeze({ box, kind: 'canopy', factor: 0.30 })),
]);
