// Authored rooms for the three enterable buildings in the Secluded Overgrown Village (Map 10).
// Native, already-painted furniture and cutaway walls; quiet, lived-in then left.
// Zero village-specific lighting rules — rooms use the shared interior mood rig and window glazing.
import { VILLAGE_DOOR_APPROACHES, VILLAGE_MAP, VILLAGE_ORIGIN } from './village_layout.js';
import { VILLAGE_INTERIOR_NOTES } from './village_story.js';

export const VILLAGE_INTERIOR_IDS = Object.freeze([
  'village_hall',
  'village_gardener',
  'village_east_house',
  'village_w4', 'village_e3', 'village_e4',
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
  village_w4: ['Carpenter workshop', 'The sliding door has stopped just short of closing.'],
  village_e3: ['Village shop', 'The handle is stiff but the latch has rusted through.'],
  village_e4: ['Schoolhouse', 'The old school door moves slowly on its hinges.'],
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
  village_w4: 'wood', village_e3: 'wood', village_e4: 'wood',
});

// Native classroom assets from the shipped location kit. Ground anchor and
// PPM are from assets/game/locations/sprites/anchors.json, at indoor 1.4x scale.
const native=(w,h,ax,ay,ppm)=>({w,h,ax:ax/w,c:1-ay/h,W:w/ppm*1.4});
export const VILLAGE_LOCATION_DEFS=Object.freeze({
  pupil_desk:native(55,63,28,46,41.840637999059524),
  chair:native(37,57,19,46,42.84492917556687),
  class_board:native(85,109,45,84,39.35895531645849),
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
  // 4×3 abandoned timber gathering hall with twin long mess tables flanking a wide central aisle.
  // Wall clock & lamp sit centered on the solid outer back panels, clear of both windows.
  village_hall: modularRoom(4, 3, {
    name: 'Abandoned communal hall',
    spawn: [0.0, 3.65],
    exit: [0.0, 4.45],
    tint: 0xc2bea9,
    key: [0xc8b997, 0.72, 2.2, 4.4, 1.4],
    acc: [0x8299a8, 0.44, -4.4, 2.4, -3.2],
    items: [
      ...shell(4, 3, 'camp_floor', 'camp', [1, 2], [1]),
      prop('bookcase', -5.15, -4.25, [0.90, 0.44], { W: 1.95, wash: 0xbcb39f }),
      prop('ruin_p_overturned_desk', 4.75, -3.75, [1.05, 0.72], { W: 2.85, wash: 0xb8baac }),
      prop('cabinet_wood_se_closed', -5.95, 2.05, [0.48, 0.90], { W: 2.15, wash: 0xb4b6a4 }),
      prop('crate_wood_closed', -5.45, 4.05, [0.68, 0.68], { W: 2.05, wash: 0xa9a596 }),
      prop('mess_table', -2.95, -0.95, [1.45, 0.65], { wash: 0xb8ad97 }),
      prop('bench_wood_sw', -2.95, 1.15, [1.05, 0.38], { W: 2.35, wash: 0xb3a892 }),
      prop('mess_table', 2.95, -0.95, [1.45, 0.65], { wash: 0xb3aa95 }),
      prop('bench_wood_sw', 2.95, 1.15, [1.05, 0.38], { W: 2.35, wash: 0xb0a590 }),
      prop('barrel_metal_rust', 5.75, 1.35, [0.39, 0.39], { W: 1.05, wash: 0xa6a89a }),
      prop('ruin_p_rubble_pile', 5.55, 3.55, [0.76, 0.62], { W: 2.00, wash: 0xb6b8aa }),
      prop('water_jug', -5.15, 0.45, null, { W: 0.65, wash: 0xb8b8ac }),
      { k: 'rug', x: 0.0, z: 0.55, W: 2.85, layer: 'decal', wash: 0xa2a08c },
      { k: 'papers_loose', x: -0.35, z: -0.25, W: 0.68, layer: 'decal', wash: 0xbcb69f },
      { k: 'paper_stack', x: 3.15, z: -2.45, W: 0.78, layer: 'decal', wash: 0xbab49d },
      { k: 'ledger', x: -3.75, z: -3.35, W: 0.65, layer: 'decal', wash: 0xbcb69f },
      { k: 'wall_clock', x: -5.25, z: -5.17, y: 3.35, W: 0.76, layer: 'wallart', wash: 0xc2bea9 },
      { k: 'lamp_wall_back_off', x: 5.25, z: -5.17, y: 2.85, W: 0.56, layer: 'wallart', wash: 0xbcbba8 },
      { k: 'ruin_p_hanging_vine', x: -6.92, z: -3.50, y: 4.25, W: 1.70, flip: true, layer: 'wallart', wash: 0xb4b8a6 },
    ],
    io: VILLAGE_INTERIOR_NOTES?.village_hall || [],
  }),

  // 2×2 abandoned gardener's cottage using the native cottage plank/wallpaper shell.
  // No lit stove or steaming cups: cracked mossy sink, weathered mess table + bench, left-wall crates.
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
      prop('ruin_p_cracked_sink', -4.65, -3.95, [0.56, 0.70], { W: 1.95, flip: true, wash: 0xb4b8a8 }),
      prop('cottage_p_bed', 3.15, -3.55, [1.02, 1.48], { W: 3.45, wash: 0xb4b8a6 }),
      prop('cottage_p_wardrobe', -4.55, -0.55, [0.55, 0.78], { W: 1.85, flip: true, wash: 0xb6b2a2 }),
      prop('crate_wood_open', -4.30, 1.95, [0.62, 0.62], { W: 1.90, wash: 0xb2ac9c }),
      prop('box_card_open', -4.35, 3.55, [0.42, 0.38], { W: 1.05, wash: 0xb8b2a0 }),
      prop('mess_table', 2.85, 1.55, [1.30, 0.58], { W: 3.15, wash: 0xb6ae9a }),
      prop('bench_wood_sw', 2.85, 3.15, [0.96, 0.36], { W: 2.20, wash: 0xb2a892 }),
      prop('water_jug', -3.45, -4.45, null, { W: 0.62, wash: 0xb7b7ab }),
      { k: 'rug', x: -0.35, z: -0.25, W: 3.40, layer: 'decal', wash: 0xa3a28c },
      { k: 'book_open', x: 0.65, z: 2.85, W: 0.65, layer: 'decal', wash: 0xbab4a0 },
      { k: 'papers_loose', x: -0.65, z: -1.15, W: 0.68, layer: 'decal', wash: 0xbcb69f },
      { k: 'lamp_wall_back_off', x: -2.75, z: -5.46, y: 2.85, W: 0.55, layer: 'wallart', wash: 0xb7b6a4 },
      { k: 'ruin_p_hanging_vine', x: -4.65, z: -5.46, y: 4.35, W: 1.75, layer: 'wallart', wash: 0xb4b8a6 },
    ],
    io: VILLAGE_INTERIOR_NOTES?.village_gardener || [],
  },

  // Workshop: native workbench, separate tools, stock boxes and a clear central aisle.
  village_w4: modularRoom(3, 2, {
    name: 'Abandoned carpenter workshop', spawn:[0,2.05], exit:[0,2.75],
    exitLabel:'Step back onto the west lane', tint:0xb8b0a1,
    key:[0xc7b493,.70,1.2,4.2,-2.6], acc:[0x8999a2,.35,-3,2.4,1],
    items:[
      ...shell(3,2,'camp_floor','camp',[1],[0]),
      prop('shed_p_workbench',-3.6,-1.5,[.78,1.25],{W:3.4,wash:0xb1a795}),
      prop('depot_p_tool_chest',3.4,-2.1,[.80,.76],{W:2.25,wash:0xaab1a0}),
      prop('crate_wood_closed',3.55,1.2,[.60,.60],{W:1.80,wash:0xb0a085}),
      prop('barrel_metal_rust',-4.2,1.7,[.42,.42],{W:1.05,wash:0xa4aa9e}),
      {k:'toolbox_open',x:1.8,z:-2.3,W:.83,wash:0xa9a58f},
      {k:'spare_parts_pile',x:2.15,z:.25,W:.88,wash:0xb9ac8d},
      {k:'papers_loose',x:-.7,z:-2.4,W:.62,layer:'decal',wash:0xb6ac96},
      {k:'lamp_wall_back_off',x:-3.5,z:-3.43,y:2.8,W:.6,layer:'wallart',wash:0xb8b49b},
    ], io:VILLAGE_INTERIOR_NOTES.village_w4,
  }),
  // Provisions shop with back merchandise cabinets and separate service counter.
  village_e3: modularRoom(3,2,{
    name:'Abandoned village provisions shop',spawn:[0,2.05],exit:[0,2.75],
    exitLabel:'Step back onto the east lane',tint:0xc2b9a5,
    key:[0xcbbe9f,.74,1.5,4.2,-2.8],acc:[0x8c9ca7,.38,-3,2.4,1],
    items:[
      ...shell(3,2,'school_floor','camp',[1],[0]),
      prop('cabinet_wood_sw_open',-3.35,-2.55,[.83,.48],{W:2.15,wash:0xb8ad98}),
      prop('shelf_archive',3.35,-2.5,[.86,.48],{W:1.95,wash:0xb6b2a3}),
      prop('booth_p_guard_desk',-4.05,.2,[.65,1.02],{W:2.7,wash:0xb4aa95}),
      prop('crate_stack',3.6,1.4,[.62,.62],{W:1.7,wash:0xb9a58a}),
      prop('box_card_open',1.95,2.15,[.38,.40],{W:1.05,wash:0xb0a797}),
      {k:'paper_stack',x:-2.25,z:-1.75,W:.62,layer:'decal',wash:0xb9b19c},
      {k:'wall_clock',x:-3.5,z:-3.43,y:3.2,W:.72,layer:'wallart',wash:0xb4b1a0},
    ],io:VILLAGE_INTERIOR_NOTES.village_e3,
  }),
  // A modest classroom: 6 desks in two banks, broad central aisle, authentic
  // native board and pupil-desk artwork; no supernatural event or forced choice.
  village_e4:modularRoom(4,3,{
    name:'Abandoned village schoolhouse',spawn:[0,3.65],exit:[0,4.45],
    exitLabel:'Step back onto the east lane',tint:0xc5c1b0,
    key:[0xd1c8aa,.78,2,4.3,-3.1],acc:[0x9aafbc,.36,-4,2.2,1],
    items:[
      ...shell(4,3,'school_floor','school',[0,3],[1]),
      prop('class_board',0,-4.65,[1.30,.30],{W:3.0,wash:0xb3b4a6}),
      prop('bookcase',5.5,-4.0,[.82,.53],{W:1.95,wash:0xb2aa93}),
      prop('cabinet_wood_sw_closed',-5.6,-3.7,[.65,.55],{W:1.85,wash:0xb6af9d}),
      ...[-2.95,2.95].flatMap(x=>[-2.1,.35,2.75].flatMap(z=>[
        prop('pupil_desk',x,z,[.67,.45],{W:1.84,wash:0xb8ac94}),
        prop('chair',x,z+1.03,[.28,.29],{W:1.14,wash:0xb6a990}),
      ])),
      {k:'papers_loose',x:.5,z:-1.35,W:.62,layer:'decal',wash:0xb8b7a3},
      {k:'books_stack',x:4.55,z:1.1,W:.62,wash:0xb9af99},
      {k:'wall_clock',x:-1.75,z:-5.17,y:3.45,W:.72,layer:'wallart',wash:0xb4b1a0},
    ],io:VILLAGE_INTERIOR_NOTES.village_e4,
  }),
  // 3×2 abandoned home pairing weathered stone floor tiles with timber camp walls.
  // Tall furniture sits flush against back/left walls; exit path stays wide open.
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
      prop('cabinet_wood_sw_closed', -3.25, -2.55, [0.82, 0.44], { W: 2.00, wash: 0xb2b6a4 }),
      prop('ruin_p_rusted_bed', 3.35, -1.45, [0.76, 1.38], { W: 3.05, wash: 0xb0b4a2 }),
      prop('shelf_archive', -4.25, 1.85, [0.58, 0.68], { W: 1.75, flip: true, wash: 0xb5b8a8 }),
      prop('mess_table', -1.65, 0.25, [1.02, 0.45], { W: 2.50, wash: 0xb6ac96 }),
      prop('chair_wood_se', -3.35, 0.25, [0.38, 0.36], { W: 1.40, wash: 0xb2a892 }),
      prop('ruin_p_rubble_pile', 3.90, 2.00, [0.72, 0.56], { W: 1.95, wash: 0xb4b8a8 }),
      prop('water_jug', -2.05, -2.55, null, { W: 0.62, wash: 0xb4b6a8 }),
      { k: 'papers_loose', x: 0.55, z: -1.45, W: 0.68, layer: 'decal', wash: 0xbcb69f },
      { k: 'lamp_wall_back_off', x: 3.50, z: -3.42, y: 2.85, W: 0.56, layer: 'wallart', wash: 0xb6b8a8 },
      { k: 'ruin_p_hanging_vine', x: -5.17, z: -0.15, y: 4.15, W: 1.55, flip: true, layer: 'wallart', wash: 0xb4b8a6 },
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
    // Centered cleanly on the right-back cottage panel (x = 2.25), clear of the vertical seam at x = 0.
    windows: [{
      pos: [2.25, 2.45, -5.46],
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
  {id:'village_w4',name:VILLAGE_INTERIORS.village_w4.name,roofKind:'wood',baseOpenness:.27,
    windows:[win(0,-S,'z'),win(-1.5*S,-H,'x')], leaks:[{pos:[-2.2,-2.3],rate:.15}],door:door(0,S,.50)},
  {id:'village_e3',name:VILLAGE_INTERIORS.village_e3.name,roofKind:'wood',baseOpenness:.21,
    windows:[win(0,-S,'z'),win(-1.5*S,-H,'x')],leaks:[{pos:[1.8,-2.3],rate:.12}],door:door(0,S,.48)},
  {id:'village_e4',name:VILLAGE_INTERIORS.village_e4.name,roofKind:'wood',baseOpenness:.26,
    windows:[win(-1.5*S,-1.5*S,'z'),win(1.5*S,-1.5*S,'z'),win(-2*S,0,'x')],leaks:[{pos:[4.3,3.15],rate:.15}],door:door(0,1.5*S,.55)},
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
