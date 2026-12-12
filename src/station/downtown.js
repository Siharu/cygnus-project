// ===== DRIFTER — DOWNTOWN (map 7): THE ART TEST DISTRICT =====
// A paved district on the isometric camera, reached by the DOWNTOWN gate on the west side of the city. It exists to test
// new Blender-made buildings and props beside the art the game already uses, in the same light and at the same scale.
//
//   Two streets run east-west. On each, the north side holds the GAME's own sprites and the south side holds the matching
//   BLENDER plots, paired by x position, so you walk the street and compare one against the other across the road.
//   Between the streets is a prop yard: the game's street props on the west half, Blender prop plots on the east half.
//   A plot with no art yet is marked on the ground. To fill one: drop the PNG into assets/downtown/blender/ and list it in
//   manifest.json (see the README next to it). Nothing here needs editing to do that.
//
// API like city.js:  const DT = await buildDowntown(ctx, progress)
//   ctx = { T, sc, IM, META, spr, SPR, sol, circ, LT, viewPt, glowTex, ren, toast }
//   DT.objects (objects[0] is the way back)  .spawn  .bounds  .amb  .fog  .fogD  .air  .ground  .setVisible(bool)
//   DT.update(t, dt, P, { tod, rain, cloud, flash })  .view()  .wrong()  .spawnFrom
import { CAT } from './city_catalog.js';
import * as L from './city_layout.js';
import { retouch, straighten, GLARE } from './city_shade.js';
import { loadImage } from './safe_img.js';
import { placeSign } from './downtown_sign.js';

export const OX = 2000, OZ = 1000;                 // far from the station (0,0), Silvan (1000,0) and the city (0,1000)
export const BOUNDS = { x0: -80, x1: 80, z0: -27, z1: 90 };
export const SPAWN = { x: 70, z: 1.5 };
export const GATE = { x: 76.5, z: 0 };              // the way back to the residential side
const STREETS = [0, 60];                           // z of each street's centre line
const PPU = 10, GX0 = -90, GX1 = 90, GZ0 = -38, GZ1 = 98;
const SLOT_X0 = -66, SLOT_DX = 22;

// Each plot: the Blender POI id, its name, and the nearest building the game already has to stand beside it.
export const PAIRS = [
  ['POI-00', 'Clinic', 'p6'], ['POI-01', 'Hospital', 'p18'], ['POI-02', 'Superstore', 'p9'], ['POI-03', 'Police station', 'p20'],
  ['POI-04', 'Fire station', 'p41'], ['POI-05', 'School', 'p1'], ['POI-06', 'Shopping mall', 'p10'],
  ['POI-07', 'Warehouse', 'p19'], ['POI-08', 'Radio tower', 'p23'], ['POI-09', 'Bank', 'p8'],
  ['POI-10', 'Library', 'p3'], ['POI-11', 'Museum', 'p2'], ['POI-12', 'Pharmacy', 'p16'],
];
export const YARD_Z = 30;                          // the prop yard's centre line
const GAME_PROPS = ['p46', 'p47', 'p48', 'p49', 'p50', 'p51', 'p52', 'p53', 'p55', 'p56', 'p57', 'p58', 'p60', 'p61', 'p62', 'p63',
  'p64', 'p65', 'p66', 'p67', 'p68', 'p69', 'p70', 'p71', 'p72', 'p73', 'p74', 'p75'].filter(k => CAT[k]);
const BLENDER_PROP_SLOTS = 12;

function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const poiUrl = k => new URL('../../assets/DRIFTER_POI_Asset_Library_v2/Individual_PNGs/SRC-' + k.slice(1).padStart(3, '0') + '_MasterSheetA_Extract.png', import.meta.url).href;
const bpUrl = f => new URL('../../assets/downtown/blender/' + f, import.meta.url).href;
function dims(k) { const m = CAT[k], unit = L.HEIGHT[k] / m.h; return { m, unit, w: m.W * unit, h: m.H * unit }; }
function warped(k, u, v) { const m = CAT[k], [s, c, kk, e, f] = m.t; return [(s * u * m.w + e) / m.W, (c * u * m.w + kk * v * m.h + f) / m.H]; }

export async function buildDowntown(ctx, progress = () => {}) {
  const { T, sc, IM, SPR, sol, circ, LT, viewPt, glowTex, ren } = ctx, toast = ctx.toast || (() => {});
  const R = mulberry(0xD0A17), rr = (a, b) => a + R() * (b - a);
  const frame = () => new Promise(r => requestAnimationFrame(r));
  progress(.03, 'Heading downtown…');

  // ---------- the Blender manifest: what has been dropped into assets/downtown/blender/ ----------
  let manifest = {};
  try { const r = await fetch(bpUrl('manifest.json')); if (r.ok) manifest = await r.json(); } catch { /* none yet: every plot stays empty */ }
  const slotsM = manifest.slots || {}, propsM = manifest.props || {};

  // ---------- game art ----------
  const keys = new Set(['p59', ...GAME_PROPS, ...PAIRS.map(p => p[2])]);
  const img = {}; let done = 0;
  await Promise.all([...keys].map(async k => { img[k] = await loadImage(poiUrl(k), { label: 'downtown', w: CAT[k].w, h: CAT[k].h }); progress(.05 + .4 * ++done / keys.size, 'Reading the streets…'); }));
  for (const k of keys) { img[k] = straighten(retouch(img[k], k), k); if (++done % 8 === 0) await frame(); }
  const blender = {};                              // id -> { img, entry }  (only plots that really have art)
  await Promise.all(Object.entries(slotsM).map(async ([id, e]) => {
    if (!e || !e.file) return;
    const im = await loadImage(bpUrl(e.file), { label: 'blender ' + id, w: 8, h: 8 });
    if (!im.missing) blender[id] = { img: im, e };
  }));
  const bprops = {};
  await Promise.all(Object.entries(propsM).map(async ([id, e]) => {
    if (!e || !e.file) return;
    const im = await loadImage(bpUrl(e.file), { label: 'blender prop ' + id, w: 8, h: 8 });
    if (!im.missing) bprops[id] = { img: im, e };
  }));
  progress(.55, 'Laying the pavement…'); await frame();
  const TX = {};
  const tex = (key, source, flip) => {
    const id = key + (flip ? '~' : ''); if (TX[id]) return TX[id];
    const t = new T.Texture(source); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter;
    if (flip) { t.wrapS = T.RepeatWrapping; t.repeat.x = -1; t.offset.x = 1; }
    t.needsUpdate = true; return TX[id] = t;
  };

  // ---------- registries ----------
  const spr0 = SPR.length, lt0 = LT.length;
  const grp = new T.Group(); grp.visible = false; sc.add(grp);   // ground, light effects, labels
  const flares = [], glows = [], lampsLive = [], shadows = [], lots = [], labels = [];
  const fadeable = s => {                           // tall things dither out when they cover the player (as in city.js)
    const m = s.material; s.userData.f = 1;
    m.onBeforeCompile = sh => {
      sh.uniforms.fade = m.userData.fu = { value: 1 };
      sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'uniform float fade;\nvoid main() {')
        .replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n if (fade < .999 && fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))) > fade) discard;');
    };
  };
  function sprite(key, source, x, z, h, w, ax, c, depth, flip) {
    const mat = new T.SpriteMaterial({ map: tex(key, source, flip), alphaTest: .4, transparent: false, fog: true });
    mat.stencilWrite = true; mat.stencilRef = 1; mat.stencilZPass = T.ReplaceStencilOp;
    const s = new T.Sprite(mat); s.scale.set(w, h, 1); s.center.set(ax, c); s.frustumCulled = false;
    s.position.set(OX + x - depth / 3, -depth / 3, OZ + z - depth / 3);   // slides along the view axis: only the depth order changes
    s.userData = { x: OX + x, z: OZ + z, w, h, c, ax, mat, key: 'dt_' + key };
    sc.add(s); SPR.push(s); return s;
  }
  const lightAt = (x, z, color, I, Rr, y = 2.4) => { const c = new T.Color(color), l = { x: OX + x, z: OZ + z, y, c: color, I, R: Rr, cc: [c.r, c.g, c.b] }; LT.push(l); return l; };
  function flare(pos, size, color, opacity) {
    const s = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color, blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity, fog: false }));
    s.position.copy(pos); s.scale.set(size, size, 1); s.frustumCulled = false; grp.add(s); flares.push(s); return s;
  }
  const poolGeo = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  function pool(x, z, size, color, opacity) {
    const m = new T.Mesh(poolGeo, new T.MeshBasicMaterial({ map: glowTex, color, blending: T.AdditiveBlending, transparent: true, depthWrite: false, depthTest: false, opacity, fog: false }));
    m.scale.set(size, 1, size); m.position.set(OX + x, .04, OZ + z); m.renderOrder = -98; m.frustumCulled = false; grp.add(m); flares.push(m); return m;
  }
  function label(text, x, z, { color = '#d8d0b8', y = .25, size = 7 } = {}) {   // billboard text above a plot: always readable
    const cv = document.createElement('canvas'), g = cv.getContext('2d'); g.font = 'bold 14px monospace';
    cv.width = Math.ceil(g.measureText(text).width) + 12; cv.height = 22;
    g.font = 'bold 14px monospace'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(8,10,14,.78)'; g.fillRect(0, 0, cv.width, cv.height);
    g.fillStyle = color; g.fillText(text, 6, 12);
    const t = new T.CanvasTexture(cv); t.magFilter = t.minFilter = T.NearestFilter; t.generateMipmaps = false;
    const s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, fog: false }));
    const h = size * cv.height / cv.width; s.scale.set(size, h, 1); s.center.set(.5, 0); s.position.set(OX + x, y, OZ + z); s.frustumCulled = false; s.renderOrder = 50;
    grp.add(s); labels.push(s); return s;
  }

  // ---------- plots and buildings ----------
  const objects = [];
  const plotInfo = [];                              // for the ground paint: where each plot is, and whether it holds art
  function gameBuilding(k, x, z, flip) {            // x, z: centre; the sprite is straightened to the street grid like the city's
    const { m, w, h } = dims(k);
    let a = m.a * w, b = m.b * w; if (flip) [a, b] = [b, a];
    const c = (a + b) / 2 * .4082 / h + m.gap;
    const s = sprite(k, img[k], x, z, h, w, flip ? 1 - m.ax : m.ax, c, Math.abs(a - b) / 2, flip);
    fadeable(s);
    sol.push({ x: OX + x, z: OZ + z, rx: a * .47, rz: b * .47 });
    shadows.push({ x, z, rx: a * .5, rz: b * .5, ht: h, rect: 1 });
    lots.push({ x, z, a, b });
    for (const [u0, v0, size, color, o, fl] of GLARE[k] || []) {
      const [u, v] = warped(k, u0, v0), p = viewPt(new T.Vector3(OX + x, 0, OZ + z), ((flip ? 1 - u : u) - s.center.x) * w, (1 - v - c) * h, 12);
      glows.push({ glow: flare(p, size, color, o), base: o, ph: R() * 9, fl });
    }
    return { a, b };
  }
  function blenderBuilding(id, e, source, x, zFront, flip) {   // true-isometric render: no straightening. zFront: the lot line it stands against
    const W = e.W || source.width / 100, h = W * source.height / source.width;
    const foot = e.foot || [W * .6, W * .6], z = zFront + foot[1] / 2 * (e.side || 1);
    const s = sprite(id, source, x, z, h, W, flip ? 1 - (e.ax ?? .5) : (e.ax ?? .5), e.c ?? .1, 0, flip);
    fadeable(s);
    sol.push({ x: OX + x, z: OZ + z, rx: foot[0] * .47, rz: foot[1] * .47 });
    shadows.push({ x, z, rx: foot[0] * .5, rz: foot[1] * .5, ht: h, rect: 1 });
    lots.push({ x, z, a: foot[0], b: foot[1] });
    return { a: foot[0], b: foot[1], z };
  }
  const slotX = i => SLOT_X0 + i * SLOT_DX;
  PAIRS.forEach(([id, name, gk], n) => {
    const street = n < 7 ? 0 : 1, i = n < 7 ? n : n - 7, zc = STREETS[street], x = slotX(i) + (street ? 11 : 0);
    // north side: the game's own building, its south face on the pavement edge
    const { m, w: gw } = dims(gk), gb = m.b * gw;
    const gz = zc - 8 - gb / 2;
    gameBuilding(gk, x, gz, false);
    label(gk + ' · GAME · ' + name, x, gz + gb / 2 + 1.4, { color: '#a9c4d8' });
    // south side: the Blender plot, its north face on the opposite pavement edge
    const bz = zc + 8, entry = blender[id];
    if (entry) {
      const r = blenderBuilding(id, entry.e, entry.img, x, bz, false);
      label(id + ' · BLENDER · ' + name, x, bz - 1.4, { color: '#e3b45a' });
      plotInfo.push({ id, x, z: r.z, a: r.a, b: r.b, filled: 1 });
    } else {
      plotInfo.push({ id, x, z: bz + 6, a: 11, b: 11, filled: 0 });
      label(id + ' · BLENDER · ' + name + ' · empty plot', x, bz - 1.4, { color: '#8f8a7a' });
    }
    const q = { x: OX + x, z: OZ + bz + 1.8, n: 'Inspect plot ' + id, t: 'x', fn() {
      toast(entry ? id + ' ' + name + ': the Blender build. The game\'s ' + gk + ' stands across the street at the same scale.'
        : id + ' ' + name + ': empty plot. Drop its PNG into assets/downtown/blender/ and list it in manifest.json under slots.'); } };
    objects.push(q);
  });
  progress(.68, 'Counting windows…'); await frame();

  // ---------- the prop yard ----------
  const gameYard = GAME_PROPS.filter(k => CAT[k]);
  gameYard.forEach((k, n) => {
    const { w, h } = dims(k), row = n % 2, x = -76 + (n >> 1) * 4.9 + row * 1.2, z = YARD_Z - 2.5 + row * 5;
    const c = Math.min(.2, w * .16 / h), s = sprite(k, img[k], x, z, h, w, .5, c, 0, false);
    if (h >= 3.5) fadeable(s);
    const r = (L.SOLID[k] || 0) * w;
    if (r) { circ.push({ x: OX + x, z: OZ + z, r }); shadows.push({ x, z, rx: r * 1.2, rz: r, ht: h }); }
    for (const [u0, v0, size, color, o, fl] of GLARE[k] || []) {
      const [u, v] = warped(k, u0, v0), p = viewPt(new T.Vector3(OX + x, 0, OZ + z), (u - .5) * w, (1 - v - c) * h, 12);
      glows.push({ glow: flare(p, size, color, o), base: o, ph: R() * 9, fl });
    }
  });
  label('GAME PROPS', -40, YARD_Z - 5.6, { color: '#a9c4d8', size: 5 });
  label('BLENDER PROPS', 40, YARD_Z - 5.6, { color: '#e3b45a', size: 5.6 });
  const propIds = Object.keys(bprops);
  for (let n = 0; n < BLENDER_PROP_SLOTS; n++) {
    const x = 8 + n * 5.4, z = YARD_Z + (n % 2 ? 2.5 : -2.5), id = propIds[n];
    if (id) {
      const { img: source, e } = bprops[id], W = e.W || source.width / 100, h = W * source.height / source.width;
      const s = sprite('bp_' + id, source, x, z, h, W, e.ax ?? .5, e.c ?? .1, 0, false);
      if (h >= 3.5) fadeable(s);
      const r = (e.r ?? .3) * W; if (r) { circ.push({ x: OX + x, z: OZ + z, r }); shadows.push({ x, z, rx: r * 1.2, rz: r, ht: h }); }
      objects.push({ x: OX + x, z: OZ + z + 1.6, n: 'Inspect ' + id, t: 'x', fn() { toast(id + ': a Blender prop, ' + W.toFixed(2) + ' units wide.'); } });
    } else plotInfo.push({ id: 'prop', x, z, a: 3, b: 3, filled: 0, small: 1 });
  }

  // ---------- the way back, and the lamps ----------
  { const s = placeSign({ T, sc, SPR, circ, ox: OX, oz: OZ }, { x: GATE.x, z: GATE.z, text: 'RESIDENTIAL', arrow: 1, width: 7.4, seed: 19 });
    lightAt(GATE.x - 2, GATE.z + 2, 0xffb060, .9, 12); pool(GATE.x - 2, GATE.z + 2, 9, 0xffa050, .2);
    objects.unshift({ x: OX + GATE.x - 2.4, z: OZ + GATE.z + 1.2, n: 'Back to the residential streets', t: 'f', to: 2 }); }
  const roadDir = (x, z) => { const zc = STREETS.reduce((b, s) => Math.abs(s - z) < Math.abs(b - z) ? s : b); return [0, Math.sign(zc - z) || 1]; };
  function lampPost(x, z, dx, dz) {                // an upright plane, its arm along the ground axis (as in city.js)
    const { w, h } = dims('p59'), foot = warped('p59', .76, .96), top = warped('p59', .26, .1);
    const at = (u, v) => [(foot[0] - u) * w / .7071, (foot[1] - v) * h / .8165];
    const pos = [], uv = [];
    for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const [t, y] = at(u, v); pos.push(dx * t, y, dz * t); uv.push(u, 1 - v); }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex([0, 2, 1, 1, 2, 3]);
    const mat = new T.MeshBasicMaterial({ map: tex('p59', img.p59), alphaTest: .4, side: T.DoubleSide, fog: true });
    const s = new T.Mesh(g, mat); s.position.set(OX + x, 0, OZ + z); s.frustumCulled = false;
    const right = dx - dz > 0;
    s.userData = { x: OX + x, z: OZ + z, w, h, c: 1 - foot[1], ax: right ? 1 - foot[0] : foot[0], mat, key: 'dt_p59' };
    sc.add(s); SPR.push(s); fadeable(s);
    const [t, y] = at(...top); return { x: x + dx * t, z: z + dz * t, y };
  }
  const lampList = [];
  for (const zc of STREETS) for (let x = -72, i = 0; x < 74; x += 24, i++) lampList.push([x + 8, zc + (i % 2 ? 5.6 : -5.6)]);
  for (const [x, z] of lampList) {
    const [dx, dz] = roadDir(x, z), hd = lampPost(x, z, dx, dz);
    circ.push({ x: OX + x, z: OZ + z, r: .32 });
    const head = viewPt(new T.Vector3(OX + hd.x, hd.y, OZ + hd.z), 0, 0, 1.2);
    lampsLive.push({ glow: flare(head, 2.6, 0xffc27a, .6), pool: pool(hd.x, hd.z, 11, 0xffae60, .2), light: lightAt(hd.x, hd.z, 0xffbd78, .95, 12), k: 1, ph: R() * 9, x: OX + x, z: OZ + z });
  }
  progress(.78, 'Painting the avenue…'); await frame();

  // ---------- ground: one canvas, painted once ----------
  const CELL = 7, W = GX1 - GX0, D = GZ1 - GZ0, px = v => v * PPU;
  const cv = document.createElement('canvas'); cv.width = W * PPU; cv.height = D * PPU;
  const g = cv.getContext('2d'); g.translate(-GX0 * PPU, -GZ0 * PPU);
  const tiles = (m, x0, z0, x1, z1) => {
    g.save(); g.beginPath(); g.rect(px(x0), px(z0), px(x1 - x0), px(z1 - z0)); g.clip();
    for (let z = Math.floor(z0 / CELL); z * CELL < z1; z++) for (let x = Math.floor(x0 / CELL); x * CELL < x1; x++) {
      const v = (x * 7 + z * 13 + (x * z & 3)) & 3; g.drawImage(IM['tile_' + m + v], px(x * CELL), px(z * CELL), px(CELL) + 1, px(CELL) + 1);
    }
    g.restore();
  };
  const fill = (x0, z0, x1, z1, c) => { g.fillStyle = c; g.fillRect(px(x0), px(z0), px(x1 - x0), px(z1 - z0)); };
  const blot = (x, z, r, c) => { const gr = g.createRadialGradient(px(x), px(z), 0, px(x), px(z), r * PPU); gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(px(x - r), px(z - r), px(2 * r), px(2 * r)); };
  tiles('soil', GX0, GZ0, GX1, GZ1);
  for (const zc of STREETS) { tiles('pave', GX0, zc - 8.6, GX1, zc + 8.6); tiles('asphalt', GX0, zc - 3.8, GX1, zc + 3.8); }
  tiles('pave', GX0, YARD_Z - 7, GX1, YARD_Z + 7);               // the prop yard
  const DASH = 'rgba(205,192,150,.4)';
  for (const zc of STREETS) {
    for (let x = GX0; x < GX1; x += 4.6) fill(x, zc - .11, x + 2.2, zc + .11, DASH);
  }
  // every building stands on a slab laid square to the streets
  for (const { x, z, a, b } of lots) {
    const x0 = x - a / 2 - .45, z0 = z - b / 2 - .45, x1 = x + a / 2 + .45, z1 = z + b / 2 + .45;
    tiles('pave', x0, z0, x1, z1); fill(x0, z0, x1, z1, 'rgba(24,26,38,.22)');
    g.strokeStyle = 'rgba(170,164,150,.32)'; g.lineWidth = .14 * PPU; g.strokeRect(px(x0), px(z0), px(x1 - x0), px(z1 - z0));
  }
  // moss, grime, cracks
  for (let i = 0; i < 1300; i++) blot(rr(GX0, GX1), rr(GZ0, GZ1), rr(1, 4), i % 3 ? 'rgba(10,12,18,.34)' : 'rgba(52,74,42,.3)');
  for (let i = 0; i < 1500; i++) {
    let x = rr(GX0, GX1), z = rr(GZ0, GZ1); g.lineWidth = 1; g.strokeStyle = 'rgba(5,7,10,' + rr(.25, .5).toFixed(2) + ')'; g.beginPath(); g.moveTo(px(x), px(z));
    for (let j = 0; j < 4; j++) { x += rr(-.8, .8); z += rr(-.8, .8); g.lineTo(px(x), px(z)); } g.stroke();
  }
  // empty Blender plots: a marked square on the pavement, with the corners picked out
  for (const p of plotInfo) {
    if (p.filled) continue;
    const x0 = p.x - p.a / 2, z0 = p.z - p.b / 2, x1 = p.x + p.a / 2, z1 = p.z + p.b / 2;
    fill(x0, z0, x1, z1, p.small ? 'rgba(227,180,90,.07)' : 'rgba(227,180,90,.09)');
    g.strokeStyle = 'rgba(227,180,90,.55)'; g.lineWidth = .12 * PPU; g.setLineDash([px(.7), px(.5)]); g.strokeRect(px(x0), px(z0), px(x1 - x0), px(z1 - z0)); g.setLineDash([]);
  }
  fill(GX0, GZ0, GX1, GZ1, 'rgba(14,18,34,.28)');               // cool night wash
  for (const s of shadows) {                                    // cast and contact shadows
    if (s.rect) {
      const len = Math.min(8, s.ht * .34);
      for (let i = 0; i <= 8; i++) { const f = i / 8, k = 1 - .3 * f; fill(s.x + len * f - s.rx * k, s.z + len * .12 * f - s.rz * k, s.x + len * f + s.rx * k, s.z + len * .12 * f + s.rz * k, 'rgba(2,4,8,' + (.085 * (1 - f * .75)).toFixed(3) + ')'); }
      blot(s.x, s.z, Math.max(s.rx, s.rz) * 1.5, 'rgba(2,4,8,.4)');
    } else blot(s.x + Math.min(3, s.ht * .12), s.z, Math.max(.7, s.rx * 1.9), 'rgba(2,4,8,.6)');
  }
  for (const [x0, z0, x1, z1, ax, az, bx, bz] of [[GX0, GZ0, BOUNDS.x0, GZ1, BOUNDS.x0, 0, GX0, 0], [BOUNDS.x1, GZ0, GX1, GZ1, BOUNDS.x1, 0, GX1, 0], [GX0, GZ0, GX1, BOUNDS.z0, 0, BOUNDS.z0, 0, GZ0], [GX0, BOUNDS.z1, GX1, GZ1, 0, BOUNDS.z1, 0, GZ1]]) {
    const gr = g.createLinearGradient(px(ax), px(az), px(bx), px(bz)); gr.addColorStop(0, 'rgba(6,8,14,0)'); gr.addColorStop(1, 'rgba(6,8,14,.78)'); g.fillStyle = gr; g.fillRect(px(x0), px(z0), px(x1 - x0), px(z1 - z0));
  }
  // street names, painted flat on the asphalt
  g.save(); g.font = 'bold ' + px(1.7) + 'px monospace'; g.fillStyle = 'rgba(205,192,150,.5)'; g.textBaseline = 'middle';
  g.fillText('WEST STREET · POI-00 TO 06', px(-62), px(STREETS[0] + 1.9)); g.fillText('EAST STREET · POI-07 TO 12', px(-62), px(STREETS[1] + 1.9)); g.restore();
  const gt = new T.CanvasTexture(cv); gt.anisotropy = Math.min(8, ren.capabilities.getMaxAnisotropy()); gt.minFilter = T.LinearMipmapLinearFilter;
  const gm = new T.MeshBasicMaterial({ map: gt, depthWrite: false, depthTest: false, fog: true });
  const gmesh = new T.Mesh(new T.PlaneGeometry(W, D).rotateX(-Math.PI / 2), gm);
  gmesh.position.set(OX + (GX0 + GX1) / 2, 0, OZ + (GZ0 + GZ1) / 2); gmesh.renderOrder = -100; gmesh.frustumCulled = false; grp.add(gmesh);
  // plain land beyond the painted ground
  { const t = new T.Texture(IM.tile_soil0); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(200, 200); t.needsUpdate = true;
    const o = new T.Mesh(new T.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: t, color: 0x1c2029, depthWrite: false, depthTest: false }));
    o.position.set(OX, -.01, OZ + 30); o.renderOrder = -101; o.frustumCulled = false; grp.add(o); }
  // walls at the edge of the walkable ground, so nothing stands out in the dark beyond it
  for (const side of [-1, 1]) sol.push({ x: OX + side * (BOUNDS.x1 + 40), z: OZ + 30, rx: 40, rz: 80, edge: 1 });
  // each sprite only ever needs the lights that can reach it
  const dtLights = LT.slice(lt0);
  for (const s of SPR.slice(spr0)) { const u = s.userData; u.L = dtLights.filter(l => Math.hypot(u.x - l.x, u.z - l.z) < l.R); u.city = true; }
  progress(1, 'Downtown');

  const near = (a, b, d) => Math.max(0, Math.min(1, 1 - Math.hypot(a.x - b.x, a.z - b.z) / d));
  return {
    objects, labels, plotInfo, exit: { x: OX + GATE.x, z: OZ + GATE.z }, ground: null, origin: { x: OX, z: OZ }, urban: 1,
    view: () => 0, wrong: () => .03,
    spawn: { x: OX + SPAWN.x, z: OZ + SPAWN.z },
    bounds: { x0: OX + BOUNDS.x0, x1: OX + BOUNDS.x1, z0: OZ + BOUNDS.z0, z1: OZ + BOUNDS.z1 },
    amb: [.66, .64, .8], fog: 0x1d1d2e, fogD: .0128,
    air: { shelter: 1, hiss: 1.3, patter: .75, roar: 1, wind: .9 },
    setVisible(v) { grp.visible = v; },
    update(t, dt, P, e) {
      const tod = e.tod, d = tod ? tod.daylight : 0, tw = tod ? tod.twilight : 0, lampK = tod ? tod.lampFactor : 1;
      gm.color.setRGB(1 + .55 * d + .30 * tw, 1 + .50 * d + .16 * tw, 1 + .38 * d + .14 * tw);
      const wxBoost = 1 + .40 * (e.rain || 0) + .18 * (e.cloud || 0);
      for (const l of lampsLive) {                    // the lamps sink low as you walk under them
        const target = 1 - .82 * near(P, l, 7.5), flicker = Math.sin(t * 11 + l.ph * 7) > .985 ? .35 : 1;
        l.k += (target - l.k) * Math.min(1, dt * 2.5);
        const k = l.k * flicker * lampK;
        l.glow.material.opacity = Math.min(.95, .74 * k * wxBoost); l.pool.material.opacity = Math.min(.48, .30 * k * wxBoost); l.light.I = 1.15 * k;
      }
      for (const w of glows) {
        const dip = w.fl && Math.sin(t * 7.3 + w.ph * 5) * Math.sin(t * 2.9 + w.ph) > .72 ? .15 : 1;
        w.glow.material.opacity = Math.min(.95, w.base * (.88 + .12 * Math.sin(t * 2.3 + w.ph)) * dip * (1 + .22 * (e.rain || 0))) * lampK;
      }
    },
  };
}
