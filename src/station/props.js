// DRIFTER — interactable supplies (assets/game/props/*.png, from DRIFTER_Isometric_Interactables_v2)
// Coordinates are room-local (same space as interior_layout.js items). y = surface height (0 = floor).
// food / water restore 0..1 of the meter. Each supply can be used once (finite, scarcity is the point).
// Street finds share bag rules with tower supplies, but have no tower position.
export const CITY_FOOD = [
  { id:'bean_stew', food:.42, water:.08, n:'bean stew', msg:'Cold beans in a thick broth. Still good.' },
  { id:'salt_fish', food:.35, n:'salted fish', msg:'A pull tab and a whole tin of salt.' },
  { id:'dried_apples', food:.22, n:'dried apples', msg:'Tart little rings. Smells like autumn.' },
  { id:'oat_crackers', food:.28, n:'oat crackers', msg:'Mostly crumbs. The seal held.' },
];
export const PROPS = [
  [ // 0 control room (front edges of desk_radio, crate_blanket, and open floor)
    { id: 'water_bottle',     x: 1.4,  z: -3.95, y: 0.95, water: .45, n: 'water bottle',  msg: 'A half-warm bottle of drinking water. The cap is on.' },
    { id: 'instant_noodles',  x: 3.1,  z: 1.05,  y: .75,  food: .4, water: .1, n: 'instant noodles', msg: 'A cup of dry noodles. The seasoning packet is still sealed.' },
    { id: 'soda_can',         x: 2.6,  z: 1.9,   y: 0,    water: .2, food: .05, n: 'soda can', msg: 'Warm cola. Somebody was saving it.' },
  ],
  [ // 1 equipment room (front edge of workbench and clear floor spots)
    { id: 'energy_drink',     x: 0.5,  z: 2.55,  y: 0.9,  water: .25, food: .1, n: 'energy drink', msg: 'A bright metal can. Still sealed.' },
    { id: 'tinned_food',      x: 2.4,  z: -2.2,  y: 0,    food: .5, n: 'tinned food', msg: 'A sealed tin of peaches in syrup.' },
    { id: 'snack_bar',        x: -2.6, z: 3.4,   y: 0,    food: .25, n: 'snack bar', msg: 'Stale, but it is calories.' },
  ],
  [ // 2 briefing office (front edges of briefing_table, clear of the examine point)
    { id: 'sandwich',         x: -1.6, z: 0.85,  y: 0.95, food: .45, n: 'packaged sandwich', msg: 'Sealed sandwich. The date on the label has faded.' },
    { id: 'juice_carton',     x: 2.2,  z: 0.85,  y: 0.95, water: .4, food: .05, n: 'juice carton', msg: 'Apple. Cold from the cellar air up here.' },
    { id: 'milk_carton',      x: -3.2, z: -4.2,  y: 0,    water: .2, food: .2, n: 'milk carton', msg: 'Shelf-stable milk. The carton is intact.' },
    { id: 'chips_packet',     x: -4.0, z: 3.0,   y: 0,    food: .2, n: 'chips packet', msg: 'An intact packet, mostly crumbs and salt.' },
  ],
];
export const PROP_SIZE = 192 * .0068; // sprite cell in world units (art bottom sits at ~95% of the cell)
