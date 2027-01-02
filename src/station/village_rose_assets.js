// Village-only rose sprite bundle. Load on entering the area, not with the
// shared opening, and keep the actual existing foliage palette/filtering.
import {loadImage} from './safe_img.js';
export const VILLAGE_ROSE_KEYS=Object.freeze(['red','yellow','pink'].flatMap(color=>['a','b'].map(shape=>'fol_rose_'+color+'_'+shape)));
export const VILLAGE_MEADOW_FLOWER_KEYS=Object.freeze(['blue','yellow','pink','white','red','lavender','orange','lupine','cream'].flatMap(color=>['a','b'].map(shape=>'fol_meadow_'+color+'_'+shape)));
export async function loadVillageRoses({readImage=loadImage}={}) {
 return Object.fromEntries(await Promise.all([...VILLAGE_ROSE_KEYS,...VILLAGE_MEADOW_FLOWER_KEYS].map(async key=>[key,await readImage(new URL('../../assets/game/village_architecture/roses/'+key+'.png',import.meta.url).href,{label:key,w:128,h:96,required:true})])));
}
