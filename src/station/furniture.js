// ===== room dressing: the Blender prop set (assets/game/furniture) =====
// Facing: *_sw / *_back pieces belong on the back wall, *_se / *_left on the left wall; chairs face their table.
// y = height of a wall mount or table top. top:1 = sits on furniture. solid = collision half-extents.
export const FURN_DEFS = {"chair_wood_se":{"w":276,"h":448,"ax":0.5,"c":0.1792,"W":1.725},"chair_wood_sw":{"w":276,"h":448,"ax":0.5,"c":0.1792,"W":1.725},"chair_wood_ne":{"w":276,"h":380,"ax":0.5,"c":0.2112,"W":1.725},"chair_wood_nw":{"w":276,"h":380,"ax":0.5,"c":0.2112,"W":1.725},"office_chair_ne":{"w":278,"h":412,"ax":0.518,"c":0.1851,"W":1.738},"office_chair_nw":{"w":278,"h":404,"ax":0.482,"c":0.169,"W":1.738},"folding_chair_ne":{"w":242,"h":294,"ax":0.5537,"c":0.205,"W":1.512},"folding_chair_nw":{"w":242,"h":294,"ax":0.4463,"c":0.205,"W":1.512},"bench_wood_se":{"w":446,"h":380,"ax":0.5022,"c":0.2797,"W":2.788},"bench_wood_sw":{"w":448,"h":380,"ax":0.5,"c":0.2797,"W":2.8},"crate_wood_closed":{"w":428,"h":378,"ax":0.3902,"c":0.2884,"W":2.675},"crate_wood_open":{"w":428,"h":378,"ax":0.3902,"c":0.2884,"W":2.675},"box_card_closed":{"w":344,"h":296,"ax":0.4971,"c":0.2297,"W":2.15},"box_card_open":{"w":344,"h":296,"ax":0.4971,"c":0.2297,"W":2.15},"barrel_metal_rust":{"w":200,"h":348,"ax":0.5,"c":0.1621,"W":1.25},"barrel_metal_olive":{"w":200,"h":348,"ax":0.5,"c":0.1621,"W":1.25},"pallet":{"w":480,"h":310,"ax":0.5,"c":0.4236,"W":3.0},"crate_stack":{"w":494,"h":454,"ax":0.498,"c":0.3113,"W":3.087},"cup_tin":{"w":60,"h":54,"ax":0.5,"c":0.2135,"W":0.375},"bowl":{"w":92,"h":60,"ax":0.5,"c":0.2139,"W":0.575},"plate":{"w":92,"h":58,"ax":0.5,"c":0.4148,"W":0.575},"plate_stack":{"w":96,"h":78,"ax":0.5,"c":0.2938,"W":0.6},"kettle":{"w":110,"h":108,"ax":0.4364,"c":0.1966,"W":0.688},"pot_lidded":{"w":128,"h":134,"ax":0.5,"c":0.2538,"W":0.8},"water_jug":{"w":98,"h":138,"ax":0.5306,"c":0.1902,"W":0.613},"cutlery_loose":{"w":74,"h":52,"ax":0.4324,"c":0.4878,"W":0.463},"crockery_set":{"w":218,"h":130,"ax":0.5872,"c":0.326,"W":1.363},"lamp_desk_se_off":{"w":110,"h":154,"ax":0.3091,"c":0.1307,"W":0.688},"lamp_desk_se_on":{"w":110,"h":154,"ax":0.3091,"c":0.1307,"W":0.688},"lamp_desk_sw_off":{"w":110,"h":154,"ax":0.6909,"c":0.1307,"W":0.688},"lamp_desk_sw_on":{"w":110,"h":154,"ax":0.6909,"c":0.1307,"W":0.688},"lamp_wall_back_off":{"w":96,"h":132,"ax":0.6458,"c":0.1575,"W":0.6},"lamp_wall_back_on":{"w":96,"h":132,"ax":0.6458,"c":0.1575,"W":0.6},"lamp_wall_left_off":{"w":96,"h":132,"ax":0.3542,"c":0.1575,"W":0.6},"lamp_wall_left_on":{"w":96,"h":132,"ax":0.3542,"c":0.1575,"W":0.6},"lamp_hanging_off":{"w":144,"h":170,"ax":0.5,"c":0.127,"W":0.9},"lamp_hanging_on":{"w":144,"h":170,"ax":0.5,"c":0.127,"W":0.9},"switch_wall_back_off":{"w":52,"h":94,"ax":0.5385,"c":0.1596,"W":0.325},"switch_wall_back_on":{"w":52,"h":94,"ax":0.5385,"c":0.1596,"W":0.325},"switch_wall_left_off":{"w":52,"h":94,"ax":0.4615,"c":0.1596,"W":0.325},"switch_wall_left_on":{"w":52,"h":94,"ax":0.4615,"c":0.1596,"W":0.325},"outlet_wall_back":{"w":50,"h":94,"ax":0.52,"c":0.163,"W":0.312},"outlet_wall_left":{"w":50,"h":94,"ax":0.48,"c":0.163,"W":0.312},"junction_box_back":{"w":92,"h":100,"ax":0.4783,"c":0.2532,"W":0.575},"junction_box_left":{"w":90,"h":100,"ax":0.3556,"c":0.2532,"W":0.562},"conduit_straight_back":{"w":246,"h":154,"ax":0.5447,"c":0.4305,"W":1.538},"conduit_straight_left":{"w":246,"h":154,"ax":0.4553,"c":0.4305,"W":1.538},"extension_cord_coil":{"w":168,"h":148,"ax":0.5,"c":0.3098,"W":1.05},"fuse_box_back_closed":{"w":268,"h":266,"ax":0.7761,"c":0.1767,"W":1.675},"fuse_box_back_open":{"w":268,"h":266,"ax":0.7761,"c":0.1767,"W":1.675},"fuse_box_left_closed":{"w":268,"h":266,"ax":0.2239,"c":0.1767,"W":1.675},"fuse_box_left_open":{"w":268,"h":266,"ax":0.2239,"c":0.1767,"W":1.675},"drawer_unit_se_closed":{"w":336,"h":394,"ax":0.4286,"c":0.1878,"W":2.1},"drawer_unit_se_open":{"w":336,"h":394,"ax":0.4286,"c":0.1878,"W":2.1},"drawer_unit_sw_closed":{"w":336,"h":394,"ax":0.5714,"c":0.1878,"W":2.1},"drawer_unit_sw_open":{"w":336,"h":394,"ax":0.5714,"c":0.1878,"W":2.1},"cabinet_wood_se_closed":{"w":428,"h":574,"ax":0.3832,"c":0.2003,"W":2.675},"cabinet_wood_se_open":{"w":428,"h":574,"ax":0.3832,"c":0.2003,"W":2.675},"cabinet_wood_sw_closed":{"w":428,"h":574,"ax":0.6168,"c":0.2003,"W":2.675},"cabinet_wood_sw_open":{"w":428,"h":574,"ax":0.6168,"c":0.2003,"W":2.675},"wrench":{"w":94,"h":130,"ax":0.4468,"c":0.488,"W":0.588},"hammer":{"w":110,"h":88,"ax":0.2727,"c":0.471,"W":0.688},"screwdriver":{"w":78,"h":90,"ax":0.5128,"c":0.3938,"W":0.487},"pliers":{"w":66,"h":98,"ax":0.6061,"c":0.3209,"W":0.412},"gear_single":{"w":66,"h":66,"ax":0.5152,"c":0.1734,"W":0.412},"toolbox_open":{"w":146,"h":168,"ax":0.5479,"c":0.2336,"W":0.912},"hose_coil":{"w":160,"h":116,"ax":0.35,"c":0.2918,"W":1.0},"spare_parts_pile":{"w":226,"h":138,"ax":0.4779,"c":0.3645,"W":1.413},"valve_wheel_back":{"w":94,"h":134,"ax":0.8511,"c":0.1804,"W":0.588},"valve_wheel_left":{"w":94,"h":134,"ax":0.1489,"c":0.1804,"W":0.588},"papers_loose":{"w":98,"h":64,"ax":0.4286,"c":0.4697,"W":0.613},"clipboard":{"w":84,"h":62,"ax":0.5,"c":0.4526,"W":0.525},"binder_stack":{"w":108,"h":96,"ax":0.4815,"c":0.3365,"W":0.675},"books_stack":{"w":92,"h":78,"ax":0.5,"c":0.3885,"W":0.575},"book_open":{"w":104,"h":72,"ax":0.5,"c":0.409,"W":0.65},"pen_and_pencil_cup":{"w":48,"h":92,"ax":0.5,"c":0.1337,"W":0.3},"stapler":{"w":56,"h":78,"ax":0.5357,"c":0.3686,"W":0.35},"ledger":{"w":100,"h":70,"ax":0.5,"c":0.402,"W":0.625}};
// Derived painted variants share the original sprites' exact canvas and alpha.
// Keeping the Blender source files makes the treatment reversible, and the
// registry limits this visual pass to the reviewed material families.
export const PAINTED_FURNITURE = Object.freeze([
  'crate_wood_closed','crate_wood_open','crate_stack','pallet',
  'barrel_metal_rust','barrel_metal_olive','box_card_closed','box_card_open',
]);
export const furnitureFolder = key => PAINTED_FURNITURE.includes(key) ? 'furniture_restyle/' : 'furniture/';
const P = (k, x, z, o) => Object.assign({ k, x, z }, o);
const S = (k, x, z, r) => P(k, x, z, { solid: [r, r] });           // standing, blocks the way
const W = (k, x, z, y) => P(k, x, z, { y, layer: 'wallart' });     // fixed to a wall
const T = (k, x, z, y) => P(k, x, z, { y, top: 1 });               // on a table, desk or shelf
export const FURN = {
  rain_cabin: [],
  army_command: [], army_mess: [], army_stores: [], // complete authored base layouts
  // The painted cottage table already includes two cups and a plate.
  cottage: [
    W('lamp_wall_back_on', -2.8, -5.4, 3.05),
    W('lamp_wall_back_on', 5.3, -5.4, 3.05),
    P('book_open', 4.3, -1.4), P('books_stack', 4.85, -1.5),
    P('water_jug', -6.2, .7, { flag:'waterStored' }),
    P('bowl', -5.43, -2.8, { flag:'meal' }),
    P('bowl', -4.68, -2.8, { flag:'meal' }),
    P('box_card_open', .38, -1.27, { flag:'bedClaimed' }),
  ],
  booth: [
    S('drawer_unit_sw_closed', 4.35, .75, .7), T('lamp_desk_sw_on', 4.35, .75, 1.65),
    P('box_card_closed', 4.45, 2.35, {solid:[.54,.54]}), P('papers_loose', -1.8, .8, {}),
    W('outlet_wall_left', -5.4, 1.4, .9),
  ],
  wtower: [
    W('valve_wheel_back', 4.3, -4.8, 2.2), W('conduit_straight_back', -2.2, -4.8, 3.9), W('junction_box_left', -4.8, -3.4, 2.5),
    P('hose_coil', .4, 1.8, {}), S('barrel_metal_olive', 3.9, .2, .5), P('wrench', 1.4, 1.2, {}),
  ],
  shed: [
    P('crowbar', -.9, -.8, { prop: 1, id: 'shed_crowbar', W: 1.35 }),
    S('barrel_metal_rust', 4.0, .0, .5), P('extension_cord_coil', 1.7, -2.0, {}),
    P('crate_wood_closed', 3.4, 2.9, { solid: [1.0, 1.0], id: 'shed_crate' }), P('spare_parts_pile', 1.0, 3.6, {solid:[.45,.36]}), W('fuse_box_left_open', -4.7, 1.4, 2.3), W('lamp_wall_left_on', -4.7, -.5, 3.0),
  ],
  depot: [
    P('crate_wood_closed', 4.2, -1.8, { solid: [.85, .85], id: 'depot_crate' }), S('crate_stack', 6.6, 1.6, 1.0), S('barrel_metal_rust', 6.9, -1.4, .45), S('barrel_metal_olive', 6.6, -2.5, .45), P('pallet', 4.8, 4.1, {solid:[1,1],overlapGroup:'depot-stock-pallet'}),
    P('gear_single', 1.1, 2.4, {}), P('spare_parts_pile', .9, -1.50, {solid:[.45,.36]}), P('toolbox_open', -4.4, .6, {solid:[.33,.25]}), W('fuse_box_left_closed', -7.4, .4, 2.4), W('lamp_wall_back_on', -2.6, -5.2, 3.2),
  ],
  wtch: [
    S('crate_wood_open', 3.6, 3.0, 1.0), P('box_card_open', -3.8, .8, {solid:[.54,.54]}), P('binder_stack', -4.4, 1.6, {}), P('cup_tin', 1.3, 1.2, {}), W('lamp_wall_left_off', -5.1, .4, 2.8),
  ],
  ruin: [
    P('chair_wood_ne', -1.1, -3.2, {solid:[.55,.55]}), P('crockery_set', -3.8, 2.4, {}), P('papers_loose', -1.4, -3.8, {}), S('barrel_metal_rust', 4.6, -1.8, .5), P('box_card_open', 1.6, 3.6, {solid:[.54,.54]}),
  ],
  // relay tower rooms 0 control, 1 equipment, 2 briefing
  0: [
    S('cabinet_wood_sw_closed', 2.4, -5.9, .9), P('binder_stack', -3.4, -1.8, {}),
    P('papers_loose', 1.0, 2.6, {}), S('box_card_closed', -3.0, 5.6, .7), W('fuse_box_back_closed', 1.8, -6.9, 3.4), W('switch_wall_left_on', -6.9, 3.0, 2.2),
  ],
  1: [
    P('extension_cord_coil', 1.8, -3.4, {}), T('toolbox_open', -1.8, 1.2, 1.8), T('wrench', .6, 1.4, 1.8), S('barrel_metal_olive', 6.0, -.8, .5),
    S('crate_wood_closed', -2.6, 5.4, 1.0), P('spare_parts_pile', 1.0, 4.8, {}), W('fuse_box_left_open', -6.9, -2.6, 2.4), W('conduit_straight_left', -6.9, -4.4, 3.4), W('junction_box_back', 2.4, -6.9, 3.0),
  ],
  2: [
    T('ledger', .9, -.5, 1.8), T('cup_tin', -1.0, -.8, 1.8), T('books_stack', 1.9, -.9, 1.8), S('drawer_unit_se_open', -6.0, .0, .7),
    S('box_card_open', -5.6, 2.6, .7), P('papers_loose', 2.0, 2.4, {}), W('lamp_wall_back_on', -1.0, -6.9, 3.4),
  ],
};
// warm light thrown by the lit lamps, as extra entries for a room's glow list
export const FURN_GLOWS = id => FURN[id].filter(i => /lamp_.*_on/.test(i.k)).map(i => ['lantern', i.x + .3, i.z + .3, i.y + .4, 2.6, [1, .68, .32], .45]);
