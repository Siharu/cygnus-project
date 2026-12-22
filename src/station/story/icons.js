import { hasArt, ART_OPTIONAL, KIND_ICON, kindOf } from './items.js';
import { FORAGE_ART_IDS, forageIcon } from '../forage_art.js';
// ===== PIXEL ICONS — Variable-size bitmaps drawn to small canvases, scaled up with hard edges.
const C = { h:'#fff2c8', a:'#e9b563', l:'#b57341', s:'#663d32', t:'#31505a', f:'#539589', p:'#bed491', v:'#a78966', m:'#a74237', o: '#05060a', w: '#f1e4bd', g: '#d9a441', d: '#8a6a34', b: '#6f9fb5', n: '#7fb86a', r: '#c8604f' };
const BITS = {
  log: [
    '................','....oooooooooo..','..oohhhhhhhhhvo.','.oafffffffffsto.',
    '.ohftttttttttso.','.oafthhhhhhtaso.','.oafthvvvvhtaso.','.oafttttttttaso.',
    '.oafffttttttaso.','.oafttttttttaso.','.oafttttttttaso.','.osooooooooooso.',
    '.ovhhhhhrrhhvo..','..osssssrrsso...','...ooooommro....','........oo......'],
  bag: [
    '......oooo......','.....ohhavo.....','....oos..oo.....','...ohhaaaaaao...',
    '..ohaalaaalalo..','..oaalsaaasllo..','..ollhslllhssl..','.oosohhooohhosoo',
    'ohvoosssssssovao','oavohhaaaaaaoslo','olsoalssssslolso','olsoalaaaaloslso',
    'ossollsaaaalssoo','.oosssllllssso..','...oooooooooo...','................'],
  map: [
    '................','.....oo......oo.','...oohvoo..oohvo','.oohhhvvvoohhhvo',
    'ohhpphvvvnhhrrho','ohppnhvnvnhrrrvo','ohnnnhvnvthhrhvo','ohhhhbvvvtrhhhvo',
    'ohrrhbvvtthhhpvo','ohhrhbvrrthppnvo','ohhhhbttvvhppnvo','ohhppoovvvhnnoo.',
    'ohhoo..oovhoo...','.oo......oo.....','................','................'],
  sneak: ['............', '............', '....oooo....', '..oowwwwoo..', '.owwobbowwo.', 'owwobwobowwo', 'owwobbbbowwo', '.owwobbowwo.', '..oowwwwoo..', '....oooo....', '............', '............'],
  scout: ['............', '....gg.gg...', '....gg.gg...', '.gg.......gg', '.gg.......gg', '............', '....gggg....', '...gggggg...', '..gggggggg..', '..gggggggg..', '...gg..gg...', '............'],
  compass: ['....oooo....', '..oowwwwoo..', '.owwwrrwwwo.', '.owwwrrwwwo.', 'owwwwrrwwwwo', 'owwwwoowwwwo', 'owwwwbbwwwwo', 'owwwwbbwwwwo', '.owwwbbwwwo.', '.owwwwwwwwo.', '..oowwwwoo..', '....oooo....'],
  menu: ['............', '.....oo.....', '..oo.ww.oo..', '..owwwwwwo..', '...wwoowwo..', '.owwo..owwo.', '.owwo..owwo.', '..owwoowwo..', '..owwwwwwo..', '..oo.ww.oo..', '.....oo.....', '............'],
  question: ['............', '...oooooo...', '..oggggggo..', '..ogo..oggo.', '..oo...oggo.', '......oggo..', '.....oggo...', '.....ogo....', '.....ooo....', '.....oo.....', '.....ogo....', '.....ooo....'],
  mark: ['oooooooooooo', 'oggggggggggo', '.oggwwwwggo.', '.oggwwwwggo.', '..oggwwggo..', '..oggggggo..', '...oggggo...', '...oggggo...', '....oggo....', '....oggo....', '.....oo.....', '.....oo.....'],
  food: ['............', '..oooooooo..', '.owwwwwwwwo.', '.oooooooooo.', '.orrrrrrrro.', '.orwwwwwwro.', '.orwwwwwwro.', '.orrrrrrrro.', '.oooooooooo.', '.owwwwwwwwo.', '..oooooooo..', '............'],
  drink: ['............', '....oooo....', '....owwo....', '....oooo....', '...obbbbo...', '..obbwbbbo..', '..obbwbbbo..', '..obbbbbbo..', '..obbbbbbo..', '..obbbbbbo..', '...oooooo...', '............'],
  kit: ['............', '...oooooo...', '..od....do..', '..od....do..', 'oooooooooooo', 'oddddddddddo', 'odggggggggdo', 'oooooggooooo', 'oddddggddddo', 'oddddddddddo', 'oooooooooooo', '............'],
  box: ['............', '.oooooooooo.', 'oddddddddddo', 'owwwwwwwwwwo', 'oooooooooooo', 'oddddddddddo', 'oddddggddddo', 'oddddggddddo', 'oddddddddddo', 'oddddddddddo', '.oooooooooo.', '............'],
  save: [
    '................',
    '.ooooooooooooo..',
    '.obbwwwwwwwwwbo.',
    '.obbtwwwwttwtbo.',
    '.obbtwwwwttwtbo.',
    '.obbtvvvvvvvtbo.',
    '.obbbbbbbbbbbto.',
    '.obtttttttttbto.',
    '.obohhhhhhhotto.',
    '.obowvvvvvwotto.',
    '.obowwwwwwwotto.',
    '.obowrrrrrwotto.',
    '.obowwwwwwwotto.',
    '.otowwwwwwwotto.',
    '..oooooooooooo..',
    '................'],
  audio: [
    '................',
    '.....aaaaaa.....',
    '...aahhhhhhaa...',
    '..ahhssssssaha..',
    '.ahs........sha.',
    '.as..........sa.',
    '.ao..........oa.',
    '.aoft......tfoa.',
    '.ohpft....tfpho.',
    '.ohpft....tfpho.',
    '.ovfft....tffvo.',
    '.ovfft....tffvo.',
    '..stt......tts..',
    '...oo......oo...',
    '................',
    '................'],
  display: [
    '................',
    '.oooooooooooooo.',
    '.ohhhhhhhhhhhho.',
    '.ovoobbbbbbboao.',
    '.ovoobbbbbhboao.',
    '.ovobbtbbbbaoao.',
    '.ovobtfbtbbboao.',
    '.ovotfftftbboao.',
    '.ovottttttttoao.',
    '.ovaooooooooovo.',
    '.ovvvvvvvvvnfvo.',
    '..oooootttoooo..',
    '......ovvo......',
    '....ohhhhhao....',
    '....ooooooo.....',
    '................'],
  controls: [
    '................',
    '................',
    '...oooo..oooo...',
    '..ohhhhoohhhho..',
    '.ohhhhhhhhhhhho.',
    '.ohhtthhhhhrrwo.',
    '.owhtthhhhhhwwwo',
    'ohwttttwhffwwhwo',
    'owwwttwwwffwwhvo',
    'owwwttwwwwwwwwvo',
    'owwwwoooooowwwvo',
    'owwvo......owwvo',
    'ovvo........ovvo',
    '.oo..........oo.',
    '................',
    '................'],
  progress: [
    '................','......oooo......','.....ovwwvo.....','...oooovvoooo...',
    '..ovvvooooovvo..','..owwwwwwwwwvo..','..owtttwwttwvo..','..owtttwwwwwvo..',
    '..owwtwwwttwvo..','..owtttwwwwwvo..','..owwwwwwwwwvo..','..owrrrrrrwwvo..',
    '..owwwwwwwwwvo..','..ovvvvvvvvvvo..','...oooooooooo...','................'],
};
const cache = {};
export function iconUrl(name) {
  if (!cache[name]) {
    const c = document.createElement('canvas'); c.width = c.height = BITS[name].length; const g = c.getContext('2d');
    BITS[name].forEach((row, y) => [...row].forEach((k, x) => { if (C[k]) { g.fillStyle = C[k]; g.fillRect(x, y, 1, 1); } }));
    cache[name] = c.toDataURL();
  }
  return cache[name];
}
export function icon(name) { return `<img class="px" src="${iconUrl(name)}" alt="">`; }

// ---------- item art: the world's own prop sprites, cropped to the object and cached once ----------
const art = {}, listeners = new Set(), warned = new Set();
const riverFish = id => id === 'raw_river_fish' || id === 'cooked_river_fish';
const SRC = id => new URL('../../../assets/game/'+(riverFish(id)?'critters/fish.png':'props/'+id+'.png'), import.meta.url).href;
export const onArt = f => (listeners.add(f), () => listeners.delete(f));
function crop(im,id) {
  const S = 64, pad = 3, a = document.createElement('canvas'); a.width = riverFish(id)?Math.floor(im.naturalWidth/3):im.naturalWidth; a.height = im.naturalHeight;
  const g = a.getContext('2d');
  g.drawImage(im, 0, 0, a.width, a.height, 0, 0, a.width, a.height);
  if(id==='cooked_river_fish'){g.globalCompositeOperation='source-atop';g.fillStyle='rgba(157,112,65,.53)';g.fillRect(0,0,a.width,a.height);g.globalCompositeOperation='source-over';}
  let x0 = a.width, y0 = a.height, x1 = 0, y1 = 0;
  try {
    const d = g.getImageData(0, 0, a.width, a.height).data;
    for (let y = 0; y < a.height; y++) for (let x = 0; x < a.width; x++) if (d[(y * a.width + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  } catch { x0 = 0; y0 = 0; x1 = a.width - 1; y1 = a.height - 1; }
  if (x1 < x0) { x0 = 0; y0 = 0; x1 = a.width - 1; y1 = a.height - 1; }
  const w = x1 - x0 + 1, h = y1 - y0 + 1, k = Math.min((S - pad * 2) / w, (S - pad * 2) / h);
  const o = document.createElement('canvas'); o.width = o.height = S; const t = o.getContext('2d'); t.imageSmoothingEnabled=!riverFish(id); t.imageSmoothingQuality = 'high';
  t.drawImage(a, x0, y0, w, h, (S - w * k) / 2, (S - h * k) / 2, w * k, h * k);
  return o.toDataURL();
}
// resolves to a data URL, or null when this item has no art (the category icon is used instead)
export function loadArt(id) {
  if (!hasArt(id)) { if (!ART_OPTIONAL.includes(id) && !warned.has(id)) { warned.add(id); console.warn('[icons] no art for item "' + id + '"; using the category icon'); } return Promise.resolve(null); }
  if (art[id]) return art[id].p;
  if(FORAGE_ART_IDS.includes(id)){
    const url=forageIcon(id).toDataURL();art[id]={url,p:Promise.resolve(url)};
    return art[id].p;
  }

  const rec = art[id] = { url: null };
  rec.p = new Promise(res => {
    const im = new Image();
    im.onload = () => { try { rec.url = crop(im,id); } catch { rec.url = null; } res(rec.url); if (rec.url) listeners.forEach(f => f(id)); };
    im.onerror = () => { console.warn('[icons] art failed to load for "' + id + '"'); res(null); };
    im.src = SRC(id);
  });
  return rec.p;
}
// one image tag for an item, used everywhere: the art when it is ready, the category icon until then (or when there is none)
export function itemIcon(id, def, cls = '') {
  let url = art[id]?.url; if (!url) { loadArt(id); url=art[id]?.url; }
  return url ? `<img class="ico ${cls}" src="${url}" alt="">` : `<img class="ico px ${cls}" src="${iconUrl(KIND_ICON[kindOf(def)])}" alt="">`;
}
