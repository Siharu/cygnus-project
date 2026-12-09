// ===== THE BOOK — Blender-rendered worn leather field journal with procedural fallback.
// spread: two pages side by side (900x580). Otherwise a single page (380x600, narrow screens).
const BOOK_IMG = {
  spread: new URL('../../../assets/game/journal/book_spread.png', import.meta.url).href,
  single: new URL('../../../assets/game/journal/book_single.png', import.meta.url).href,
};
export const PAGE_FLIP_IMG = new URL('../../../assets/game/journal/page_flip.png', import.meta.url).href;
let flipPreloaded = false;

export function createBookCover(mode) {
  if (!flipPreloaded) { flipPreloaded = true; const pf = new Image(); pf.src = PAGE_FLIP_IMG; }
  const spread = mode === 'spread';
  const wrap = document.createElement('div');
  wrap.className = 'cover';
  const img = new Image();
  img.alt = '';
  img.draggable = false;
  img.className = 'cover-img';
  img.onerror = () => {
    const fallback = paintBook(spread ? 450 : 190, spread ? 290 : 300, spread);
    fallback.className = 'cover-fallback';
    img.replaceWith(fallback);
  };
  img.src = BOOK_IMG[spread ? 'spread' : 'single'];
  wrap.append(img);
  return wrap;
}

export function paintBook(w, h, spread) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  let s = 41; const R = () => (s = s * 16807 % 2147483647) / 2147483647;
  const px = (x, y, a, b, k) => { g.fillStyle = k; g.fillRect(x | 0, y | 0, a, b); };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], dith = (x, y, v) => v * 16 > BAYER[(y & 3) * 4 + (x & 3)] + .5;
  const walk = (n, amp, hold) => { const out = []; let v = 0, k = 0; for (let i = 0; i < n; i++) { if (--k < 0) { k = R() * hold | 0; v = Math.max(0, Math.min(amp, v + (R() * 3 | 0) - 1)); } out.push(v); } return out; };

  // cover: worn corners, scratches, rubbed edges, loose stitching
  const cw = w - 8, ch = h - 8, corner = (x, y) => Math.min(x, cw - 1 - x) + Math.min(y, ch - 1 - y);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) if (corner(x, y) > 3) { px(x + 5, y + 6, 1, 1, '#0006'); }
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { if (corner(x, y) <= 3) continue; const e = Math.min(x, cw - 1 - x, y, ch - 1 - y); px(x, y, 1, 1, e < 2 ? '#150a06' : e < 5 && R() < .35 ? '#7a4a2a' : R() < .12 ? '#57301b' : R() < .1 ? '#321608' : '#442113'); }
  for (let i = 0; i < 70; i++) { let x = 4 + R() * (cw - 8), y = R() < .5 ? 2 + R() * 9 : ch - 11 + R() * 9; if (i % 2) { const t = x; x = R() < .5 ? 2 + R() * 11 : cw - 13 + R() * 11; y = 4 + R() * (ch - 8); void t; } const dx = R() * 2 - 1, dy = R() * 2 - 1; for (let k = 0; k < 3 + R() * 9; k++) px(x + dx * k, y + dy * k, 1, 1, R() < .5 ? '#8d5c35' : '#1f0d06'); }
  for (let x = 8; x < cw - 8; x += 6) for (const y of [6, ch - 7]) if (R() < .86) px(x, y + (R() < .1 ? 1 : 0), 3, 1, '#a8844a');
  for (let y = 8; y < ch - 8; y += 6) for (const x of [6, cw - 7]) if (R() < .86) px(x, y, 1, 3, '#a8844a');
  for (const [x, y, k] of [[2, 2, 0], [cw - 15, 2, 1], [2, ch - 15, 0], [cw - 15, ch - 15, 0]]) { if (k) { px(x + 3, y + 3, 7, 7, '#2a140a'); continue; } px(x + 1, y + 1, 12, 12, '#6d5128'); px(x + 3, y + 3, 8, 8, '#93733b'); px(x + 6, y + 6, 2, 2, '#332310'); for (let i = 0; i < 12; i++) px(x + 1 + R() * 12, y + 1 + R() * 12, 1, 1, '#4f6a4a'); }

  // loose leaves peeking out underneath
  const L = 17, T = 12, PW = cw - L * 2 + 1, PH = ch - T * 2 + 2;
  for (const [dx, dy, k] of [[-3, 5, '#8c7448'], [4, 3, '#b29a68'], [-1, 2, '#cbb480']]) { const a = walk(PW, 3, 9), b = walk(PH, 3, 9); for (let x = 3; x < PW - 3; x++) px(L + dx + x, T + dy + a[x], 1, PH - a[x] * 2, k); for (let y = 0; y < PH; y += 1) if (b[y] > 1) px(L + dx + 3, T + dy + y, b[y], 1, '#2a140a'); }

  // the page(s): ragged edges, torn corners, rips
  const top = walk(PW, 4, 7), bot = walk(PW, 5, 6), lef = walk(PH, 4, 5), rig = walk(PH, 4, 5), mid = PW >> 1;
  const rips = spread ? [[PW - 1, PH * .27, -1, 22], [0, PH * .72, 1, 14], [PW * .31, PH - 1, 0, 17]] : [[PW - 1, PH * .3, -1, 14], [0, PH * .74, 1, 10]];
  const inPage = (x, y) => {
    if (x < lef[y] || x > PW - 1 - rig[y] || y < top[x] || y > PH - 1 - bot[x]) return false;
    if (x + (PH - 1 - y) * 1.3 < 24 + ((x * 7 + y * 3) % 5)) return false;                 // bottom-left corner torn away
    if ((PW - 1 - x) + y < 9 + ((x + y * 5) % 3)) return false;                              // top-right nibbled
    for (const [rx, ry, d, len] of rips) { const t = d ? (x - rx) * d : ry - y, off = d ? y - ry - Math.sin(t * .7) * 2 : x - rx - Math.sin(t * .6) * 2; if (t >= 0 && t < len && Math.abs(off) < 2.4 * (1 - t / len)) return false; }
    return true;
  };
  const stains = Array.from({ length: spread ? 7 : 4 }, () => [R() * PW, R() * PH, 14 + R() * 30]);
  for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
    if (!inPage(x, y)) continue;
    const edge = !inPage(Math.max(0, x - 1), y) || !inPage(Math.min(PW - 1, x + 1), y) || !inPage(x, Math.max(0, y - 1)) || !inPage(x, Math.min(PH - 1, y + 1));
    if (edge) { px(L + x, T + y, 1, 1, R() < .35 ? '#6b4a24' : '#8f6d3c'); continue; }
    let k = '#dfcb99';
    const e = Math.min(x, PW - 1 - x, y, PH - 1 - y), spine = spread ? Math.abs(x - mid) : 999;
    if (dith(x, y, Math.max(0, 1 - e / 30) * .85)) k = '#c6a96f';
    if (dith(x + 1, y + 2, Math.max(0, 1 - e / 9) * .7)) k = '#a88650';
    if (dith(x, y, Math.max(0, 1 - spine / 36))) k = spine < 8 ? '#9c7f50' : '#c4a972';
    for (const [sx, sy, r] of stains) { const d = Math.hypot(x - sx, (y - sy) * 1.25) + Math.sin(x * .31) * 2 + Math.cos(y * .43) * 2; if (d < r) { if (Math.abs(d - r) < 1.3) { if (dith(x, y, .45)) k = '#c3a66d'; } else if (dith(x, y, .16)) k = '#d1b780'; } }
    const n = R(); if (n < .035) k = '#c2a56c'; else if (n < .05) k = '#ecdcb0'; else if (n < .0525) k = '#93703c';
    px(L + x, T + y, 1, 1, k);
  }
  // creases, coffee ring, ink blots
  for (let i = 0; i < (spread ? 6 : 3); i++) { let x = R() * PW, y = R() * PH; const dx = R() * 2 - 1, dy = R() - .5; for (let k = 0; k < 40 + R() * 60; k++) { x += dx + (R() - .5) * .6; y += dy + (R() - .5) * .6; if (x > 2 && y > 2 && x < PW - 3 && y < PH - 3 && inPage(x | 0, y | 0)) { px(L + x, T + y, 1, 1, '#f1e3bb'); px(L + x, T + y + 1, 1, 1, '#b5975f'); } } }
  for (const [cx, cy, r] of spread ? [[PW - 46, PH - 62, 15], [36, PH - 44, 12]] : [[PW - 30, PH - 48, 13]]) for (let a = 0; a < 6.3; a += .03) { if (a > 3.6 && a < 4.4) continue; px(L + cx + Math.cos(a) * r + R() * 2, T + cy + Math.sin(a) * r * .92 + R() * 2, 1, 1, R() < .6 ? '#a67b42' : '#b99055'); }
  for (const [bx, by] of spread ? [[mid - 52, PH - 24], [PW - 24, 22]] : [[PW - 18, PH - 20]]) { for (let i = 0; i < 26; i++) px(L + bx + (R() + R() - 1) * 6, T + by + (R() + R() - 1) * 5, 1 + (R() < .3), 1, '#3a2a1c'); px(L + bx - 2, T + by - 1, 4, 3, '#2c1f14'); }
  // dog-ear
  const E = 16; for (let i = 0; i < E; i++) { px(L + PW - E + i - 2, T + PH - 3 - i, E - i, 1, '#442113'); px(L + PW - E - 2, T + PH - 3 - i, i + 1, 1, i % 5 ? '#c2a468' : '#b39356'); px(L + PW - E + i - 2, T + PH - 3 - i, 1, 1, '#7a5a2e'); }
  if (spread) { // spine thread, tape repair, frayed ribbon
    px(L + mid - 1, T + 2, 2, PH - 4, '#5f4429'); for (let y = 12; y < PH - 12; y += 14) if (y % 56) px(L + mid - 2, T + y, 4, 5, '#d3c090'); else px(L + mid - 4, T + y + 3, 7, 1, '#d3c090');
    for (let i = 0; i < 34; i++) { px(L + 28 + i, T - 3 + (i >> 2), 1, 11, '#e9dcae9c'); if (R() < .3) px(L + 28 + i, T - 3 + (i >> 2) + R() * 11, 1, 1, '#8f7a4a'); }
    px(L + mid + 17, 0, 9, T + 3, '#74190f'); for (let y = T + PH - 6; y < h; y++) { const sway = y > h - 14 ? 2 : 0; px(L + mid + 17 + sway, y, 9, 1, y % 3 ? '#86261c' : '#6a1a12'); } for (let i = 0; i < 9; i += 2) px(L + mid + 19 + i, h - 1 - (i % 4), 1, 4, '#4a2415');
  }
  return c;
}
