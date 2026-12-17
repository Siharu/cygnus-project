// ===== JOURNAL PICTURES — curated first-person Polaroids + live captures + fallback sketches.
// To replace one: put a PNG in assets/game/journal/ and add  'record-id': 'file.png'  to FILES.
const FILES = {
  station: 'station.png',
  silvan: 'silvan.png',
  city: 'city.png',
  relay: 'relay.png',
  sighting: 'sighting.png',
};
const PICK_FILES = {
  tower: 'station.png',
  racks: 'relay.png',
  city: 'city.png',
};

const W = 76, H = 46;
const INK = ['#241d13', '#4a3d29', '#6e5c3e', '#98825a', '#c3ad7e', '#e6d6ac'];
function sketch(seed, paint) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  let s = seed; const R = () => (s = s * 16807 % 2147483647) / 2147483647;
  const r = (x, y, w, h, k) => { g.fillStyle = typeof k === 'number' ? INK[k] : k; g.fillRect(x | 0, y | 0, w, h); };
  const disc = (cx, cy, rx, ry, k) => { for (let y = -ry; y <= ry; y++) { const w = Math.round(rx * Math.sqrt(1 - (y * y) / (ry * ry + .01))); r(cx - w, cy + y, w * 2 + 1, 1, k); } };
  const line = (x0, y0, x1, y1, k) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 0; i <= n; i++) r(Math.round(x0 + (x1 - x0) * i / (n || 1)), Math.round(y0 + (y1 - y0) * i / (n || 1)), 1, 1, k); };
  r(0, 0, W, H, 1); for (let i = 0; i < 420; i++) r(R() * W, R() * H, 1, 1, R() < .5 ? 0 : 2);
  paint({ r, disc, line, R });
  for (let i = 0; i < 160; i++) r(R() * W, R() * H, 1, 1, R() < .5 ? '#1a140c99' : '#f0e2bc55'); // print grain
  for (let i = 0; i < 4; i++) { const x = R() * W; line(x, R() * H * .4, x + R() * 8 - 4, H * .6 + R() * H * .4, '#efe0b644'); } // scratches
  return c;
}
const desk = ({ r }) => { r(0, 31, W, 15, 0); r(4, 29, 68, 3, 3); r(8, 32, 3, 12, 2); r(65, 32, 3, 12, 2); };
const trees = ({ r, R }, base, k) => { for (let x = -2; x < W; x += 5) { const h = 7 + R() * 9; for (let i = 0; i < h; i++) r(x + 3 - i / 4, base - h + i, 1 + i / 2, 1, k); } };
const ART = {
  headset: p => { desk(p); const { r, disc, line } = p; disc(34, 18, 13, 11, 4); disc(34, 19, 10, 9, 1); r(20, 22, 7, 9, 5); r(42, 22, 7, 9, 5); r(22, 24, 3, 5, 2); r(44, 24, 3, 5, 2); line(24, 31, 31, 35, 4); line(31, 35, 52, 33, 4); line(52, 33, 60, 40, 4); r(55, 19, 11, 10, 3); r(57, 21, 7, 1, 1); r(57, 24, 7, 1, 1); },
  tools: p => { desk(p); const { r } = p; r(10, 19, 54, 14, 3); r(10, 19, 54, 2, 4); r(62, 22, 8, 8, 2); for (let x = 14, i = 0; x < 58; x += 6, i++) { r(x, 22, 4, 10, 1); r(x + 1, 12 + (i % 3) * 2, 2, 14, 5); r(x, 12 + (i % 3) * 2, 4, 2, 4); } },
  chairs: p => { const { r } = p; r(0, 36, W, 10, 0); for (const [x, y] of [[8, 18], [49, 22]]) { r(x, y - 8, 3, 24, 3); r(x, y + 6, 16, 3, 4); r(x + 13, y + 9, 3, 10, 2); r(x, y - 8, 9, 3, 4); } r(29, 8, 1, 4, 5); r(43, 8, 1, 4, 5); for (const x of [25, 39]) { r(x, 12, 10, 12, 4); r(x, 12, 10, 3, 5); r(x + 3, 17, 4, 3, 2); } },
  racks: p => { const { r, R } = p; r(0, 40, W, 6, 0); for (const x of [8, 31, 54]) { r(x, 4, 16, 37, 0); r(x + 1, 5, 14, 35, 2); for (let y = 8; y < 38; y += 5) { r(x + 2, y, 12, 3, 1); r(x + 3, y + 1, 1, 1, R() < .75 ? '#9fd37e' : '#e0a642'); r(x + 6, y + 1, 1, 1, '#9fd37e'); r(x + 10, y + 1, 3, 1, 3); } } },
  cups: p => { desk(p); const { r, line } = p; for (const x of [18, 45]) { r(x, 18, 12, 12, 5); r(x, 18, 12, 2, 4); r(x + 1, 19, 10, 2, 0); r(x + 12, 21, 4, 2, 5); r(x + 14, 23, 2, 3, 5); r(x + 12, 26, 3, 2, 5); line(x + 4, 15, x + 2, 11, 4); line(x + 2, 11, x + 5, 6, 3); line(x + 8, 15, x + 9, 10, 4); line(x + 9, 10, x + 7, 7, 3); } },
  map: p => { const { r, line, R } = p; r(6, 4, 64, 38, 5); r(6, 4, 64, 1, 4); line(28, 4, 25, 42, 4); line(50, 4, 53, 42, 4); for (let i = 0; i < 90; i++) { const x = 9 + R() * 56, y = 8 + R() * 30; if (Math.hypot(x - 24, y - 24) > 8) { r(x, y, 3, 1, 2); r(x + 1, y - 1, 1, 1, 2); } } line(8, 34, 30, 26, 1); line(30, 26, 66, 31, 1); r(22, 22, 5, 5, '#9a3a22'); line(19, 19, 29, 29, '#9a3a22'); },
  tower: p => { const { r, line } = p; r(0, 0, W, 30, 2); trees(p, 40, 0); r(0, 39, W, 7, 0); line(24, 42, 34, 5, 0); line(44, 42, 34, 5, 0); for (let y = 12; y < 40; y += 7) { const k = (y - 5) / 37 * 10; line(34 - k, y, 34 + k, y + 5, 0); line(34 + k, y, 34 - k, y + 5, 0); } r(33, 2, 3, 3, '#d05a3a'); r(50, 28, 18, 14, 1); r(48, 25, 22, 4, 0); r(54, 32, 5, 5, '#e8b457'); },
  dog: p => { const { r, disc } = p; r(0, 0, W, 34, 2); r(0, 34, W, 12, 0); disc(33, 27, 17, 9, 0); r(22, 30, 4, 12, 0); r(30, 31, 4, 11, 0); r(44, 30, 4, 12, 0); disc(52, 17, 8, 8, 0); r(57, 18, 9, 5, 0); r(46, 6, 4, 8, 0); r(54, 6, 4, 7, 0); r(10, 19, 8, 4, 0); r(8, 15, 4, 6, 0); r(54, 15, 2, 2, 5); r(64, 18, 2, 2, 3); r(43, 24, 8, 2, '#9a3a22'); },
  cat: p => { const { r, disc, line } = p; r(0, 0, W, 34, 3); r(0, 34, W, 12, 1); disc(36, 31, 11, 10, 0); disc(36, 17, 8, 7, 0); r(29, 7, 3, 6, 0); r(40, 7, 3, 6, 0); r(32, 16, 2, 2, '#cde08a'); r(39, 16, 2, 2, '#cde08a'); disc(36, 31, 4, 7, 5); r(34, 21, 5, 2, 5); line(47, 38, 55, 34, 0); line(55, 34, 55, 25, 0); line(48, 39, 56, 35, 0); r(32, 40, 3, 3, 5); r(39, 40, 3, 3, 5); },
  city: p => { const { r, R } = p; r(0, 0, W, 30, 2); for (let i = 0; i < 300; i++) r(R() * W, R() * 20, 1, 1, 3); for (let x = 1; x < W - 4; x += 8) { const h = 10 + R() * 22; r(x, 36 - h, 7, h, 0); r(x + R() * 4, 34 - h, 2, 2, 0); for (let y = 39 - h; y < 33; y += 4) if (R() < .28) r(x + 2, y, 2, 2, '#e8b457'); } r(0, 34, W, 12, 0); trees(p, 47, 1); },
  figure: p => { const { r, disc, line } = p; r(0, 0, W, 33, 3); for (const [x, h] of [[0, 30], [12, 22], [56, 26], [66, 33]]) r(x, 33 - h, 11, h, 1); r(0, 33, W, 13, 1); line(26, 45, 36, 33, 2); line(52, 45, 41, 33, 2); disc(39, 17, 3, 3, 0); r(36, 20, 7, 12, 0); r(34, 21, 2, 11, 0); line(43, 21, 46, 26, 0); r(36, 32, 3, 9, 0); r(40, 32, 3, 9, 0); },
  boulders: p => { const { r, disc, R } = p; r(0, 0, W, 24, 3); trees(p, 24, 1); r(0, 36, W, 10, 0); for (const [x, y, a] of [[12, 31, 10], [30, 27, 13], [51, 30, 11], [66, 33, 9], [22, 38, 8], [44, 39, 9]]) { disc(x, y, a, a * .75 | 0, 0); disc(x - 1, y - 1, a - 2, a * .75 - 2 | 0, 2); for (let i = 0; i < 9; i++) r(x - a / 2 + R() * a, y - a / 2 + R() * a / 2, 2, 1, 3); } },
  radio: p => { desk(p); const { r, disc, line } = p; r(18, 14, 40, 17, 2); r(18, 14, 40, 2, 4); disc(29, 22, 6, 6, 0); for (let y = 18; y < 28; y += 2) r(25, y, 9, 1, 3); r(40, 18, 14, 5, 5); r(46, 18, 1, 5, '#9a3a22'); r(41, 25, 3, 3, 4); r(49, 25, 3, 3, 4); line(52, 14, 66, 2, 4); for (const a of [5, 9]) { line(67 - a, 3 + a, 67 - a, 3, 3); } },
  road: p => { const { r, line } = p; r(0, 0, W, 22, 3); trees(p, 24, 1); r(0, 22, W, 24, 2); for (let y = 22; y < 46; y++) { const k = (y - 20) * 1.1; r(38 - k, y, k * 2, 1, 1); } for (let y = 25; y < 46; y += 6) r(37, y, 2, 3, 4); line(60, 36, 60, 22, 4); r(55, 18, 12, 6, 4); },
  unknown: p => { const { r } = p; r(0, 0, W, 46, 1); const q = ['.####.', '##..##', '....##', '...##.', '..##..', '..##..', '......', '..##..']; q.forEach((row, y) => [...row].forEach((k, x) => { if (k === '#') r(26 + x * 4, 7 + y * 4, 4, 4, 4); })); },
};
import { resolveFieldPhoto } from './field_photo.js';
// which picture goes with which record
const PICK = { 'op-control': ['headset', 'headset, still plugged in'], 'op-equipment': ['tools', 'tool roll, untouched'], 'op-briefing': ['chairs', 'two chairs, two kits'], relay: ['racks', 'relay, still passing traffic'], oldmap: ['map', 'station sheet'], bimo: ['dog', 'Bimo'], shu: ['cat', 'Shu'], city: ['city', 'where the map shows forest'], sighting: ['city', 'lights below'], figure: ['figure', 'up the street'] };
export function picture(n, photos = null) {
  const pick = PICK[n.id] || (/cottage/i.test(n.title) ? ['cups', 'two cups'] : /blockade|boulder/i.test(n.title) ? ['boulders', 'sealed road'] : /mast|station/i.test(n.title) ? ['tower', 'the station'] : /^radio-|broadcast/i.test(n.id + n.title) ? ['radio', '88.7'] : /^scout-/.test(n.id) ? ['dog', 'scout report'] : n.location === 'city' ? ['city', 'the ruins'] : n.cat === 'Places' ? ['road', 'sketched on the way'] : null);
  const caption = pick ? pick[1] : (n.title || 'field photograph');
  const file = FILES[n.id] || (n.cat === 'Places' && n.location ? FILES[n.location] : null) || (pick ? PICK_FILES[pick[0]] : null);
  if (file) {
    const img = new Image(); img.alt = caption; img.className = 'field-polaroid';
    img.src = 'assets/game/journal/' + file;
    return { el: img, caption };
  }
  const live = resolveFieldPhoto(n, photos);
  if (live && live.url) {
    const img = new Image();
    img.src = live.url;
    img.alt = live.caption || caption;
    img.className = live.style === 'sketch' ? 'field-sketch' : 'field-polaroid';
    return { el: img, caption: live.caption || caption };
  }
  if (!pick) return null;
  const [name] = pick;
  return { el: sketch([...name].reduce((a, k) => a * 31 + k.charCodeAt(0) | 0, 7) >>> 1 || 7, ART[name]), caption };
}
export const questionPicture = () => ({ el: sketch(11, ART.unknown), caption: 'not yet known' });
