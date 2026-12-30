// Authored rooms for the three enterable buildings in the Secluded Overgrown Village (Map 10).
// Native, already-painted furniture and cutaway walls; quiet, lived-in then left.
// Zero village-specific lighting rules — rooms use the shared interior mood rig and window glazing.
import { VILLAGE_DOOR_APPROACHES, VILLAGE_MAP, VILLAGE_ORIGIN } from './village_layout.js';
import { VILLAGE_INTERIOR_NOTES } from './village_story.js';

export const VILLAGE_INTERIOR_IDS = Object.freeze([
  'village_hall',
  'village_gardener',
  'village_east_house',
]);

export function isVillageInterior(id) {
  return typeof id === 'string' && Object.hasOwn(VILLAGE_DOOR_APPROACHES, id);
}

export function villageDoorPosition(id, origin = VILLAGE_ORIGIN) {
  if (!isVillageInterior(id)) return null;
  const d = VILLAGE_DOOR_APPROACHES[id];
  return { x: origin + d.x, z: origin + d.z };
}

const names = {
  village_hall: ['Communal hall', 'The heavy oak door drags softly across the sill, unlatched for years.'],
  village_gardener: ["Gardener's cottage", 'Moss has climbed the frame, though the timber door still gives cleanly.'],
  village_east_house: ['East cottage', 'The hinges groan softly in the damp air; the room inside is still.'],
};

export function villageDoorObjects(origin = VILLAGE_ORIGIN) {
  return VILLAGE_INTERIOR_IDS.map(id => {
    const at = villageDoorPosition(id, origin);
    const [name, note] = names[id];
    return { ...at, n: 'Enter ' + name.toLowerCase(), src: name, note, t: 'b', b: id, returnAt: { ...at } };
  });
}

export const VILLAGE_ROOM_FLOOR = Object.freeze({
  village_hall: 'wood',
  village_gardener: 'wood',
  village_east_house: 'wood',
});

// Modular room builder matching base_interiors_layout.js / city_interiors.js (S = 3.5m at 1.4x indoor scale).
// Back wall sits at z = -d (facing +z); left wall sits at x = -w (mirrored around anchor, facing +x).
const S = 3.5, H = S / 2;
function shell(cols, rows, floor, wall, backWindows = [], leftWindows = []) {
  const out = [], w = cols * S / 2, d = rows * S / 2;
  for (let i = 0; i < cols; i++) {
    const x = (i - (cols - 1) / 2) * S;
    for (let j = 0; j < rows; j++) {
      out.push({ k: floor, x, z: (j - (rows - 1) / 2) * S, layer: 'floor' });
    }
    out.push({ k: wall + (backWindows.includes(i) ? '_window' : '_wall'), x, z: -d, layer: 'wall' });
  }
  for (let j = 0; j < rows; j++) {
    out.push({ k: wall + (leftWindows.includes(j) ? '_window' : '_wall'), x: -w, z: (j - (rows - 1) / 2) * S, layer: 'wall', flip: true });
  }
  return out;
}

const cottageFloor = step => Array.from({ length: 4 }, (_, i) => ({
  k: 'cottage_s_floor',
  x: (i % 2 - 0.5) * step,
  z: (i < 2 ? -0.5 : 0.5) * step,
  layer: 'floor',
}));

const wall = (k, x, z, flip = false) => ({ k, x, z, flip, layer: 'wall' });
const prop = (k, x, z, solid, o = {}) => ({ k, x, z, ...(solid ? { solid } : {}), ...o });

const modularRoom = (cols, rows, config) => ({
  flatFloor: S,
  icx: 2.86,
  icz: 2.86,
  irx: cols * S / 2 - 0.40,
  irz: rows * S / 2 - 0.40,
  zm: cols === 4 ? 0.60 : cols === 3 ? 0.56 : 0.49,
  exitLabel: 'Step back onto the village green',
  glows: [],
  ...config,
});

export const VILLAGE_INTERIORS = {
  // 4×3 abandoned timber gathering hall with twin long mess tables flanking a 3.0m central aisle.
  village_hall: modularRoom(4, 3, {
    name: 'Abandoned communal hall',
    spawn: [0.0, 3.65],
    exit: [0.0, 4.45],
    tint: 0xc2bea9,
    key: [0xc8b997, 0.72, 2.2, 4.4, 1.4],
    acc: [0x8299a8, 0.44, -4.4, 2.4, -3.2],
    items: [
      ...shell(4, 3, 'camp_floor', 'camp', [1, 2], [1]),
      prop('bookcase', -5.15, -4.15, [1.02, 0.48], { W: 2.30, wash: 0xbcb39f }),
      prop('filing_cabinet', 5.10, -4.20, [0.60, 0.56], { W: 1.50, wash: 0xbabcb0 }),
      prop('cabinet_wood_se_closed', -5.85, 2.40, [0.48, 0.90], { W: 2.15, wash: 0xb4b6a4 }),
      prop('mess_table', -2.95, -1.15, [1.45, 0.65], { wash: 0xb8ad97 }),
      prop('bench_wood_sw', -2.95, 0.95, [1.05, 0.38], { W: 2.35, wash: 0xb3a892 }),
      prop('mess_table', 2.95, -1.15, [1.45, 0.65], { wash: 0xb3aa95 }),
      prop('bench_wood_sw', 2.95, 0.95, [1.05, 0.38], { W: 2.35, wash: 0xb0a590 }),
      prop('crate_wood_closed', 5.35, 2.65, [0.72, 0.72], { W: 2.15, wash: 0xa9a596 }),
      prop('barrel_metal_rust', 5.65, 0.25, [0.39, 0.39], { W: 1.05, wash: 0xa6a89a }),
      prop('water_jug', -5.35, 3.85, null, { W: 0.65, wash: 0xb8b8ac }),
      { k: 'rug', x: 0.0, z: -2.40, W: 3.60, layer: 'decal', wash: 0xa2a08c },
      { k: 'papers_loose', x: -0.65, z: -2.65, W: 0.68, layer: 'decal', wash: 0xbcb69f },
      { k: 'paper_stack', x: 0.85, z: -3.45, W: 0.78, layer: 'decal', wash: 0xbab49d },
      { k: 'ledger', x: -3.65, z: -3.55, W: 0.65, layer: 'decal', wash: 0xbcb69f },
      { k: 'wall_clock', x: 0.0, z: -5.17, y: 3.10, W: 0.78, layer: 'wallart', wash: 0xc2bea9 },
      { k: 'lamp_wall_back_off', x: 3.40, z: -5.17, y: 2.95, W: 0.56, layer: 'wallart', wash: 0xbcbba8 },
    ],
    io: VILLAGE_INTERIOR_NOTES?.village_hall || [],
  }),

  // 2×2 lived-in gardener's cottage using the native cottage plank/wallpaper shell.
  // Wood-framed window card sits between stove and bed; table uses scaled collisionParts.
  village_gardener: {
    name: "Gardener's cottage",
    flatFloor: 5.54,
    icx: 2.05,
    icz: 2.05,
    irx: 5.14,
    irz: 5.14,
    zm: 0.55,
    spawn: [0.25, 3.65],
    exit: [0.25, 4.55],
    exitLabel: 'Step back outside',
    tint: 0xc8c2b2,
    key: [0xd2be97, 0.72, -1.8, 4.2, -2.4],
    acc: [0x8899a6, 0.34, 2.4, 2.4, -0.8],
    glows: [],
    items: [
      ...cottageFloor(5.54),
      wall('cottage_s_right_wall', -2.77, -5.54),
      wall('cottage_s_right_wall', 2.77, -5.54),
      wall('cottage_s_left_wall', -5.54, -2.77),
      wall('cottage_s_left_wall', -5.54, 2.77),
      prop('cottage_p_stove', -4.15, -4.15, [0.68, 0.68], { W: 1.85, wash: 0xb0ada0 }),
      prop('cottage_p_bed', 2.95, -3.55, [1.02, 1.48], { W: 3.45, wash: 0xb4b8a6 }),
      prop('cottage_p_wardrobe', -4.45, -0.55, [0.55, 0.78], { W: 1.85, flip: true, wash: 0xb6b2a2 }),
      prop('crate_wood_open', -4.15, 2.45, [0.64, 0.64], { W: 1.95, wash: 0xb2ac9c }),
      prop('box_card_open', -2.25, 3.85, [0.42, 0.38], { W: 1.05, wash: 0xb8b2a0 }),
      // Scale collisionParts from interiors_hub_layout.js (W 4.2 -> 3.34) so both chairs block cleanly.
      {
        k: 'cottage_p_table',
        x: 3.15,
        z: 1.85,
        W: 3.34,
        wash: 0xb8b8aa,
        collisionParts: [
          { name: 'tabletop and legs', dx: 0.03, dz: 0.06, solid: [1.18, 1.18] },
          { name: 'front chair', dx: 0.02, dz: 1.63, solid: [0.44, 0.39] },
          { name: 'rear chair', dx: 0.28, dz: -1.42, solid: [0.46, 0.43] },
        ],
      },
      prop('water_jug', -2.45, -4.25, null, { W: 0.62, wash: 0xb7b7ab }),
      { k: 'rug', x: -0.35, z: -0.45, W: 3.50, layer: 'decal', wash: 0xa3a28c },
      { k: 'book_open', x: -0.95, z: -1.35, W: 0.65, layer: 'decal', wash: 0xbab4a0 },
      { k: 'lamp_wall_back_off', x: -2.25, z: -5.46, y: 2.85, W: 0.55, layer: 'wallart', wash: 0xb7b6a4 },
      { k: 'lamp_wall_left_off', x: -5.46, z: 0.85, y: 2.85, W: 0.55, layer: 'wallart', wash: 0xb7b6a4 },
    ],
    io: VILLAGE_INTERIOR_NOTES?.village_gardener || [],
  },

  // 3×2 abandoned home pairing weathered stone floor tiles with timber camp walls.
  village_east_house: modularRoom(3, 2, {
    name: 'East overgrown cottage',
    spawn: [0.0, 2.05],
    exit: [0.0, 2.75],
    exitLabel: 'Step back outside',
    tint: 0xb9bfb0,
    key: [0xbbc4b6, 0.72, 1.8, 4.1, -1.8],
    acc: [0x8294a3, 0.36, -3.2, 2.3, -2.0],
    items: [
      ...shell(3, 2, 'school_floor', 'camp', [1], [0]),
      prop('cabinet_wood_sw_closed', -3.20, -2.45, [0.85, 0.45], { W: 2.05, wash: 0xb2b6a4 }),
      prop('ruin_p_rusted_bed', 3.35, -1.55, [0.76, 1.38], { W: 3.05, wash: 0xb0b4a2 }),
      prop('mess_table', -2.25, 0.25, [1.10, 0.48], { W: 2.70, wash: 0xb6ac96 }),
      prop('chair_wood_nw', -2.25, 1.95, [0.42, 0.40], { W: 1.45, wash: 0xb2a892 }),
      prop('shelf_archive', 3.75, 1.80, [0.64, 0.60], { W: 1.80, wash: 0xb5b8a8 }),
      prop('pot_lidded', -1.85, -2.30, null, { W: 0.68, wash: 0xb2b4a6 }),
      { k: 'crockery_set', x: -0.95, z: -0.55, W: 0.90, layer: 'decal', wash: 0xb8b4a4 },
      { k: 'papers_loose', x: 0.65, z: -1.45, W: 0.68, layer: 'decal', wash: 0xbcb69f },
      { k: 'lamp_wall_back_off', x: 1.80, z: -3.42, y: 2.90, W: 0.56, layer: 'wallart', wash: 0xb6b8a8 },
    ],
    io: VILLAGE_INTERIOR_NOTES?.village_east_house || [],
  }),
};

const door = (x, z, ajar) => ({ pos: [x, 0, z], facing: [0, 0, 1], exterior: true, ajar });
const win = (x, z, axis) => ({
  pos: [x, 2.39, z],
  size: [1.93, 1.64],
  facing: axis === 'x' ? [-1, 0, 0] : [0, 0, -1],
  kind: 'glass',
  hasGlass: true,
  nativeGlazing: true,
  card: false,
});

export const VILLAGE_INTERIOR_ENV = [
  {
    id: 'village_hall',
    name: VILLAGE_INTERIORS.village_hall.name,
    roofKind: 'wood',
    baseOpenness: 0.28,
    windows: [win(-H, -1.5 * S, 'z'), win(H, -1.5 * S, 'z'), win(-2 * S, 0, 'x')],
    leaks: [{ pos: [1.4, -2.6], rate: 0.16 }, { pos: [-3.9, 2.4], rate: 0.12 }],
    door: door(0.0, 1.5 * S, 0.72),
  },
  {
    id: 'village_gardener',
    name: VILLAGE_INTERIORS.village_gardener.name,
    roofKind: 'wood',
    baseOpenness: 0.20,
    windows: [{
      pos: [-0.35, 2.18, -5.46],
      size: [1.65, 1.16],
      facing: [0, 0, -1],
      kind: 'glass',
      hasGlass: true,
      nativeGlazing: false,
      card: true,
      cardStyle: 'wood',
    }],
    leaks: [{ pos: [-0.8, 1.8], rate: 0.14 }],
    door: door(0.25, 5.54, 0.65),
  },
  {
    id: 'village_east_house',
    name: VILLAGE_INTERIORS.village_east_house.name,
    roofKind: 'wood',
    baseOpenness: 0.24,
    windows: [win(0, -S, 'z'), win(-1.5 * S, -H, 'x')],
    leaks: [{ pos: [1.8, -1.2], rate: 0.18 }],
    door: door(0.0, S, 0.55),
  },
];

// Resume a recognized Map 10 village room at its valid local coordinates.
// Falls back to room spawn if dimensions change or saved spot hits a solid (including collisionParts).
export function villageRoomRestore(q, ix, iz) {
  if (q?.map !== VILLAGE_MAP || q.room !== 9 || !isVillageInterior(q.building)) return null;
  const id = q.building, r = VILLAGE_INTERIORS[id], x = q.x - ix, z = q.z - iz;
  const hitsSolid = it => {
    const parts = it.collisionParts || (it.solid ? [{ dx: 0, dz: 0, solid: it.solid }] : []);
    return parts.some(p => Math.abs(x - (it.x + (p.dx || 0))) < p.solid[0] + 0.4 && Math.abs(z - (it.z + (p.dz || 0))) < p.solid[1] + 0.4);
  };
  const clear = Number.isFinite(q.x) && Number.isFinite(q.z) && Number.isFinite(x) && Number.isFinite(z) &&
    Math.abs(x) <= r.irx && Math.abs(z) <= r.irz && !r.items.some(hitsSolid);
  return { id, x: ix + (clear ? x : r.spawn[0]), z: iz + (clear ? z : r.spawn[1]) };
}
