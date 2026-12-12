// ===== DRIFTER — ROAD SIGNS DRAWN IN CODE (placeholder art for the DOWNTOWN gate) =====
// A gantry sign on two posts: dark outline, muted painted metal, wear, an amber lamp on top. It is drawn at pixel size
// and shown with nearest-neighbour filtering so it sits with the rest of the pixel art. A Blender-made sign can replace
// it later: only placeSign() needs to change.

export function signCanvas(text, { sub = '', arrow = 0, w = 120, h = 80, seed = 7 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  let a = seed; const R = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const INK = '#0b0d12', PANEL = '#27423a', EDGE = '#8a9482', POST = '#383e46', POSTHI = '#59616b', TEXT = '#d8d0b8';
  const top = 8, ph = 40;                                         // panel top and height
  for (const px of [10, w - 15]) {                                // two posts, the left edge lit
    g.fillStyle = INK; g.fillRect(px - 1, top + ph - 4, 7, h - (top + ph - 4));
    g.fillStyle = POST; g.fillRect(px, top + ph - 4, 5, h - (top + ph - 4) - 1);
    g.fillStyle = POSTHI; g.fillRect(px, top + ph - 4, 1, h - (top + ph - 4) - 1);
  }
  g.fillStyle = INK; g.fillRect(2, top, w - 4, ph);               // panel: outline, paint, a thin pale border
  g.fillStyle = PANEL; g.fillRect(4, top + 2, w - 8, ph - 4);
  g.fillStyle = EDGE;
  g.fillRect(6, top + 4, w - 12, 1); g.fillRect(6, top + ph - 6, w - 12, 1); g.fillRect(6, top + 4, 1, ph - 9); g.fillRect(w - 7, top + 4, 1, ph - 9);
  for (let i = 0; i < 140; i++) {                                 // chipped paint, grime, rust streaks
    const x = 4 + (R() * (w - 8) | 0), y = top + 2 + (R() * (ph - 4) | 0), k = R();
    g.fillStyle = k < .45 ? 'rgba(8,10,14,.5)' : k < .8 ? 'rgba(120,128,112,.35)' : 'rgba(110,70,44,.55)';
    g.fillRect(x, y, 1 + (R() * 3 | 0), 1);
  }
  for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(92,60,40,.5)'; g.fillRect(8 + R() * (w - 16) | 0, top + 4, 1, 4 + (R() * 12 | 0)); }
  g.fillStyle = TEXT; g.textAlign = 'center'; g.textBaseline = 'middle';
  const shift = arrow ? -arrow * 9 : 0;                           // the text makes room for the arrow
  g.font = 'bold 14px monospace'; g.fillText(text, w / 2 + shift, top + (sub ? 15 : ph / 2));
  if (sub) { g.font = 'bold 9px monospace'; g.fillStyle = '#a9a28a'; g.fillText(sub, w / 2 + shift, top + 29); }
  if (arrow) {                                                    // a stepped arrow
    const cx = arrow < 0 ? 16 : w - 16, cy = top + ph / 2;
    g.fillStyle = TEXT; g.fillRect(cx - 7, cy - 1, 14, 2);
    for (let i = 0; i < 5; i++) g.fillRect(arrow < 0 ? cx - 8 + i : cx + 7 - i, cy - i, 1, 2 * i + 1);
  }
  g.fillStyle = INK; g.fillRect(w / 2 - 6, top - 6, 12, 7);       // lamp on a bracket
  g.fillStyle = '#ffb060'; g.fillRect(w / 2 - 4, top - 5, 8, 4);
  g.fillStyle = '#ffe2a8'; g.fillRect(w / 2 - 2, top - 4, 4, 1);
  return c;
}

// A sign standing on the ground at (x, z) in the map's local coordinates; ox, oz is the map's world offset.
// Returns where its lamp hangs, so the caller can light it.
export function placeSign({ T, sc, SPR, circ, ox = 0, oz = 0 }, { x, z, text, sub = '', arrow = 0, width = 6.4, seed = 7 }) {
  const cv = signCanvas(text, { sub, arrow, seed });
  const t = new T.CanvasTexture(cv); t.magFilter = t.minFilter = T.NearestFilter; t.generateMipmaps = false;
  const mat = new T.SpriteMaterial({ map: t, alphaTest: .4, transparent: false, fog: true });
  mat.stencilWrite = true; mat.stencilRef = 1; mat.stencilZPass = T.ReplaceStencilOp;
  const h = width * cv.height / cv.width, c = .03, s = new T.Sprite(mat);
  s.scale.set(width, h, 1); s.center.set(.5, c); s.position.set(ox + x, 0, oz + z); s.frustumCulled = false;
  s.userData = { x: ox + x, z: oz + z, w: width, h, c, ax: .5, mat, key: 'sign_' + text };
  sc.add(s); SPR.push(s);
  const o = (cv.width / 2 - 12.5) / cv.width * width;             // the posts stand left and right of the middle on screen
  for (const side of [-1, 1]) circ.push({ x: ox + x + side * o * .7071, z: oz + z - side * o * .7071, r: .4 });
  return { sprite: s, lamp: { x: x, z: z, y: h * .9 } };
}

// The DOWNTOWN gate at the west end of the city's cross street. (x, z) are city-local; ox, oz is the city's world offset.
export const CITY_GATE = { x: -146, z: 9.5 };
export function placeCityGate({ T, sc, SPR, circ, LT }, ox, oz) {
  placeSign({ T, sc, SPR, circ, ox, oz }, { x: CITY_GATE.x, z: CITY_GATE.z, text: 'DOWNTOWN', arrow: -1, width: 7.4, seed: 23 });
  const c = new T.Color(0xffb060);
  LT.push({ x: ox + CITY_GATE.x + 2, z: oz + CITY_GATE.z - 2, y: 2.4, c: 0xffb060, I: .9, R: 12, cc: [c.r, c.g, c.b] });
  return {
    object: { x: ox + CITY_GATE.x + 2.4, z: oz + CITY_GATE.z + 1.2, n: 'Head downtown', t: 'f', to: 7 },
    back: { x: ox + CITY_GATE.x + 4.8, z: oz + CITY_GATE.z },   // where you stand when you come back from downtown
  };
}
