// Pure saved-resource definitions for Deepwood. The site IDs, not positions,
// carry the harvest history, so changes to surrounding wild growth never
// respawn fruit after a save/load. Regrowth stays unannounced in the UI.
export const DEEPWOOD_FRUIT_TYPES=Object.freeze({
 apple:{label:'Wild apples',id:'deepwood_apple',days:4,location:'deepwood',def:{n:'Wild apples',cat:'Supplies',d:'Small, tart apples from a tree growing wild under the forest canopy.',use:{food:.16,water:0}}},
 redberry:{label:'Red woodland berries',id:'deepwood_red_berries',days:3,location:'deepwood',def:{n:'Red woodland berries',cat:'Supplies',d:'A handful of red berries the Drifter recognizes as edible.',use:{food:.09,water:0}}},
 blueberry:{label:'Blue woodland berries',id:'deepwood_blue_berries',days:2,location:'deepwood',def:{n:'Blue woodland berries',cat:'Supplies',d:'Dark blue berries with a thin powdery bloom.',use:{food:.09,water:0}}},
});
export const DEEPWOOD_FRUIT_IDS=Object.freeze(Object.values(DEEPWOOD_FRUIT_TYPES).map(q=>q.id));
// An irregular collection of habitats, not a planted row. Close species
// anchors indicate a natural colony near one light gap in the understorey.
export const DEEPWOOD_FRUIT_SITES=Object.freeze([
 {id:'dw-apple-entry',species:'apple',path:'tunnel',x:0,z:9,search:18},
 {id:'dw-red-entry',species:'redberry',path:'tunnel',x:-1,z:-5,search:14},
 {id:'dw-red-grove',species:'redberry',path:'grove',x:3,z:-73,search:17},
 {id:'dw-apple-grove',species:'apple',path:'grove',x:4,z:-76,search:15},
 {id:'dw-blue-ravine',species:'blueberry',path:'ravine',x:-29,z:-98,search:15},
 {id:'dw-red-ravine',species:'redberry',path:'ravine',x:-16,z:-97,search:12},
 {id:'dw-blue-lake',species:'blueberry',path:'lake',x:39,z:-109,search:17},
 {id:'dw-apple-lake',species:'apple',path:'lake',x:48,z:-115,search:15},
 {id:'dw-blue-balance',species:'blueberry',path:'balance',x:-19,z:-156,search:18},
 {id:'dw-red-balance',species:'redberry',path:'balance',x:-20,z:-160,search:15},
 {id:'dw-blue-ridge',species:'blueberry',path:'ridge',x:1,z:-202,search:17},
]);
const siteTypes=new Map(DEEPWOOD_FRUIT_SITES.map(s=>[s.id,s.species]));
export function deepwoodForageType(id){return DEEPWOOD_FRUIT_TYPES[siteTypes.get(id)]||null;}
