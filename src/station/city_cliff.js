// ===== THE FOOT OF THE OVERLOOK — the rock face at the north end of the city map, with the rope hanging down it.
// It stands north of where the Drifter walks, so it is always behind them and never between them and the camera.
export const CLIFF_Z = -295;            // city local z of the face
const H = 48, W = 72;                   // height of the face, half its length

export function cliffFoot({ T, grp, ox, oz, ropeX, IM }) {
  const TX = {}, tex = k => { if (!TX[k]) { TX[k] = new T.Texture(IM[k]); TX[k].magFilter = T.NearestFilter; TX[k].needsUpdate = true; } return TX[k]; };
  let a = 0x0C11F;
  const R = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const rr = (a, b) => a + R() * (b - a), pick = l => l[R() * l.length | 0];
  // broken rock, the same cell pattern as the face on the overlook
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), D = g.createImageData(256, 256), wrap = d => d - Math.round(d / 256) * 256;
  const cells = [...Array(70)].map(() => [R() * 256, R() * 256, rr(-1, 1), rr(.75, 1.2), pick([[56, 60, 72], [64, 64, 76], [50, 56, 68], [68, 66, 72]])]);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    let p = 1e9, q = 1e9, k = null, cx = 0, cy = 0;
    for (const s of cells) { const dx = wrap(x - s[0]), dy = wrap(y - s[1]), d = Math.abs(dx) * .95 + Math.abs(dy) * .55 + Math.hypot(dx, dy) * .35; if (d < p) { q = p; p = d; k = s; cx = dx; cy = dy; } else if (d < q) q = d; }
    let v = k[3] - cy * .006 + cx * .007 * k[2] + (R() - .5) * .16; if (q - p < 1.6) v *= .45; else if (q - p < 5 && cy < -6) v *= 1.2;
    v = Math.round(v * 11) / 11; const i = (y * 256 + x) * 4; D.data[i] = k[4][0] * v; D.data[i + 1] = k[4][1] * v; D.data[i + 2] = k[4][2] * v; D.data[i + 3] = 255;
  }
  g.putImageData(D, 0, 0);
  const rock = new T.CanvasTexture(c); rock.wrapS = rock.wrapT = T.RepeatWrapping; rock.magFilter = T.NearestFilter;

  // the face: crags, gullies and ledges, cut into flat facets. It runs up far past the top of the screen.
  const hash = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, h = y - j, u = f * f * (3 - 2 * f), v = h * h * (3 - 2 * h);
    return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
  const ridge = (x, y) => 1 - Math.abs(noise(x, y) * 2 - 1);
  // how far the rock stands out. Held back low down and beside the rope, so it never swallows the Drifter or the rope.
  const bulge = (x, y) => { const raw = ridge(x / 7, y / 17) ** 2 * 4.2 + ridge(x / 2.6 + 9, y / 4.5) * 1.5 + noise(x / 1.1, y / 1.1) * .7 + (noise(x / 9 + 3, y / 3.2) > .55 ? 1.1 : 0) - 2.2;
    return Math.max(-1.6, Math.min(raw, 1.2 + Math.max(0, y - 8) * .4, 4.5)) * Math.min(1, Math.max(0, Math.abs(x - ropeX) - 1.5) / 2.5); };
  const pos = [], uv = [], col = [], NX = Math.round(W * 2 / 1.1), NY = Math.round(H / 1.2);
  const vert = (i, j) => { const jx = j ? (hash(i, j + 40) - .5) * .8 : 0, jy = j ? (hash(i + 40, j) - .5) * .8 : 0,
    x = -W + i * 2 * W / NX + (Math.abs(-W + i * 2 * W / NX - ropeX) < 2 ? 0 : jx), y = Math.max(0, j * H / NY + jy); return [x, y, CLIFF_Z - .5 + bulge(x, y)]; };
  for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) {
    const a = vert(i, j), b = vert(i + 1, j), c = vert(i + 1, j + 1), d = vert(i, j + 1);
    for (const t of (i + j) % 2 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]) {
      const [p, q, r] = t, ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      // moonlight from the upper left; each facet takes one flat shade, fading into the night higher up
      const s = Math.max(.22, .3 + .85 * Math.max(0, -.55 * nx + .55 * ny + .63 * nz)) * (1 - .6 * Math.min(1, Math.max(0, p[1] - 9) / 26));
      for (const v of t) { pos.push(ox + v[0], v[1], oz + v[2]); uv.push((v[0] + v[2] * .6) / 11, v[1] / 11); col.push(s, s, s * 1.04); } } }
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  grp.add(new T.Mesh(geo, new T.MeshBasicMaterial({ map: rock, vertexColors: true, side: T.DoubleSide, fog: true })));

  // growth in the cracks and boulders jammed into the face and heaped at its foot
  const mats = {};
  const plant = (k, x, y, z, h, shade) => { const id = k + shade; mats[id] = mats[id] || new T.SpriteMaterial({ map: tex(k), color: new T.Color(shade * .85, shade, shade * 1.05), alphaTest: .4, transparent: false, fog: true });
    const s = new T.Sprite(mats[id]); s.scale.set(h * IM[k].width / IM[k].height, h, 1); s.center.set(.5, .08); s.position.set(ox + x, y, oz + z); grp.add(s); };
  const clear = (x, d) => Math.abs(x - ropeX) > d;
  for (let i = 0; i < 230; i++) { const x = rr(-W, W), y = rr(1, 30); if (clear(x, 2.8)) plant(pick(['fol_fern_clump', 'fol_low_wide_bush', 'fol_dense_bush', 'fol_tall_wild_grass']), x, y, CLIFF_Z + bulge(x, y) - .2, rr(.7, 2), y > 14 ? .28 : .45); }
  for (let i = 0; i < 90; i++) { const x = rr(-W, W), y = rr(1, 22); if (clear(x, 3.6)) plant(pick(['rok_01', 'rok_02', 'rok_03', 'rok_04']), x, y, CLIFF_Z + bulge(x, y) - .4, rr(1.2, 3), y > 12 ? .4 : .6); }
  for (let x = -W; x < W; x += rr(1.1, 2.4)) { if (clear(x, 2.6)) plant(pick(['rok_01', 'rok_02', 'rok_03', 'rok_04']), x, 0, CLIFF_Z + bulge(x, 0) + .2, rr(1, 2.8), .65); }

  // the rope: down from the lip to the ground, knotted, with its tail coiled at the foot
  const hemp = new T.MeshBasicMaterial({ color: 0xa08a60, fog: true }), knot = new T.MeshBasicMaterial({ color: 0x7a6844, fog: true });
  const box = (w, h, d, m, x, y, z) => { const b = new T.Mesh(new T.BoxGeometry(w, h, d), m); b.position.set(ox + x, y, oz + z); grp.add(b); };
  const z = CLIFF_Z + .1, top = H;
  box(.16, top, .16, hemp, ropeX, top / 2, z);
  for (let y = .9; y < top; y += 1.4) box(.3, .28, .3, knot, ropeX, y, z);
  for (let i = 0; i < 3; i++) { const t = new T.Mesh(new T.TorusGeometry(.42 - i * .07, .07, 4, 14).rotateX(Math.PI / 2), hemp); t.position.set(ox + ropeX + .5, .08 + i * .08, oz + z + .6); grp.add(t); }
}
