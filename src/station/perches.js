// ===== DRIFTER — PERCHES & FOOTPRINTS =====
// Landing zones for birds (roofs, pipes, dish rims) and collider circles for props,
// both read from the PNG art itself, so no number has to be tuned by hand per asset.
//
// roofPerches({ T, IM, BLD, viewPt, rnd })  ->  [{ x, y, z, gx, gz, sr, g }]   (habitat.perches, see critters.js)
// footCirc(IM, sprite, k, band)             ->  { x, z, r } | null            (collider circle under the art's base)
//
// SPOTS use the same convention as the META glows: [fraction from the left, fraction from the top] of the source image.
// They only have to be roughly right: each one is snapped to the real top edge of the art in that column (alpha scan).

const OPAQ = 110;   // alpha above this counts as art
const INSET = .15;  // feet sink this far (world units) below the edge, so a bird sits on the roof instead of hovering over it

// where a bird can sit, per building (BLD id)
const SPOTS = {
  station: [[.28, .73], [.66, .77], [.71, .27], [.265, .46]],      // the two huts at the foot, the two dish rims
  shed: [[.25, .07], [.47, .20], [.94, .35]],                      // chimney pipe, roof ridge, post on the right
  depot: [[.22, .075], [.60, .045], [.91, .39], [.157, .16]],      // tank top, roof ridge, pipe cap, vent box
  wtower: [[.44, .02], [.18, .35], [.765, .36], [.69, .105]],      // roof finial, platform rim (both ends), side pipe
  wtch: [[.215, .04], [.70, .04], [.49, .05], [.18, .265]],        // two corner posts, roof apex, rail
  cottage: [[.31, .04], [.68, .035], [.18, .45], [.83, .49]],      // chimney, roof ridge, porch roof, lean-to roof
  ruin: [[.36, .085], [.60, .03], [.84, .40], [.11, .48]],         // broken wall tops
};

function pixels(IM, key) {
  try {
    const im = IM[key], W = im.naturalWidth || im.width, H = im.naturalHeight || im.height, cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d'); g.drawImage(im, 0, 0);
    return { W, H, d: g.getImageData(0, 0, W, H).data };
  } catch (e) { console.warn('perches: cannot read', key, e); return null; }
}
const solid = (p, x, y) => { // any opaque pixel in a 3 px wide window (a single hole in the art must not fool the scan)
  for (let dx = -1; dx <= 1; dx++) { const xx = x + dx; if (xx >= 0 && xx < p.W && y >= 0 && y < p.H && p.d[(y * p.W + xx) * 4 + 3] > OPAQ) return true; }
  return false;
};
// nearest top edge of the art in this column: climb out of it if the guess is inside, drop onto it if the guess is in the air
function snapTop(p, fx, fy, reach = .07) {
  const x = Math.round(fx * (p.W - 1)), lim = Math.round(reach * p.H);
  let y = Math.round(fy * (p.H - 1)), n = 0;
  if (solid(p, x, y)) {
    while (n < lim && y > 0 && solid(p, x, y - 1)) { y--; n++; }
    return n < lim ? y / p.H : null;
  }
  for (; n < lim && y < p.H - 1; n++, y++) if (solid(p, x, y + 1)) return (y + 1) / p.H;
  return null;
}

export function roofPerches({ T, IM, BLD, viewPt, rnd, per = 2 }) {
  const out = [];
  for (const id in SPOTS) {
    const b = BLD[id], s = b && b.s; if (!s) continue;
    const u = s.userData, p = pixels(IM, u.key); if (!p) continue;
    const S = new T.Vector3(u.x, 0, u.z), pool = SPOTS[id].slice();
    for (let n = 0; n < per && pool.length; n++) {
      const [fx, fy] = pool.splice(rnd() * pool.length | 0, 1)[0], top = snapTop(p, fx, fy);
      if (top === null) continue;
      // image fraction -> a point on the sprite's own plane, a little in front of it (same maths as the lamp glows)
      const v = viewPt(S, ((u.flip ? 1 - fx : fx) - u.ax) * u.w, (1 - top - u.c) * u.h - INSET, .35);
      out.push({ x: v.x, y: v.y, z: v.z, gx: u.x, gz: u.z, sr: Math.max(b.rx, b.rz) + 3, g: id });
    }
  }
  return out;
}

// collider circle under a sprite's base. band = how much of the image's bottom to read
// (trees: .05 = just the trunk flare; bushes: .12). The widest 92% of the base is used, so stray leaf tips don't inflate it.
const FOOT = {};
export function footCirc(IM, s, k = .8, band = .12) {
  const u = s.userData, id = u.key + '|' + band;
  if (!(id in FOOT)) {
    const p = pixels(IM, u.key); let f = null;
    if (p) {
      let bot = -1;
      for (let y = p.H - 1; y >= 0 && bot < 0; y--) { let n = 0; for (let x = 0; x < p.W; x++) if (p.d[(y * p.W + x) * 4 + 3] > OPAQ) n++; if (n >= 3) bot = y; }
      if (bot >= 0) {
        const top = Math.max(0, bot - Math.round(p.H * band)), col = new Float32Array(p.W); let tot = 0;
        for (let y = top; y <= bot; y++) for (let x = 0; x < p.W; x++) if (p.d[(y * p.W + x) * 4 + 3] > OPAQ) { col[x]++; tot++; }
        let a = 0, b = p.W - 1, acc = 0;
        for (let x = 0; x < p.W; x++) { acc += col[x]; if (acc >= tot * .04) { a = x; break; } }
        acc = 0;
        for (let x = p.W - 1; x >= 0; x--) { acc += col[x]; if (acc >= tot * .04) { b = x; break; } }
        f = { cx: (a + b) / 2 / p.W, hw: (b - a) / 2 / p.W, up: (p.H - 1 - bot + (bot - top) / 2) / p.H };
      }
    }
    FOOT[id] = f;
  }
  const f = FOOT[id]; if (!f) return null;
  const du = ((u.flip ? 1 - f.cx : f.cx) - u.ax) * u.w,         // sideways from the anchor along the screen's right axis
    back = Math.max(0, f.up - u.c) * u.h / .8165, q = Math.SQRT1_2; // the base centre sits a little above the anchor on screen = a little further from the camera
  return { x: u.x + q * du - back, z: u.z - q * du - back, r: f.hw * u.w * k };
}
