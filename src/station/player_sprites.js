// ===== DRIFTER PLAYER SPRITES — per-animation cell sizes + optional 1 px dark outline pass =====
// Splits sprite atlas baking out of main.js (T1/T5). Supports per-animation cell sizes and toggling
// a crisp 1 px dark outline without shaders or extra dependencies.

const OUTLINE_RGBA = [11, 14, 19, 235]; // muted dark outline matching the pixel-art brief

function bakeCell(img, sx, sy, fw, fh, outline) {
  const pad = 1, cw = fw + pad * 2, ch = fh + pad * 2;
  const cv = document.createElement('canvas');
  cv.width = cw; cv.height = ch;
  const g = cv.getContext('2d', { willReadFrequently: !!outline });
  g.imageSmoothingEnabled = false;
  g.drawImage(img, sx, sy, fw, fh, pad, pad, fw, fh);
  if (outline) {
    const id = g.getImageData(0, 0, cw, ch), d = id.data;
    const srcA = new Uint8Array(cw * ch);
    for (let i = 0; i < cw * ch; i++) srcA[i] = d[i * 4 + 3];
    for (let y = 0; y < ch; y++) {
      for (let x = 0; x < cw; x++) {
        const idx = y * cw + x;
        if (srcA[idx] >= 48) continue;
        // 4-connected opaque neighbour -> crisp 1 px silhouette outline
        const hit =
          (x > 0 && srcA[idx - 1] >= 128) ||
          (x < cw - 1 && srcA[idx + 1] >= 128) ||
          (y > 0 && srcA[idx - cw] >= 128) ||
          (y < ch - 1 && srcA[idx + cw] >= 128);
        if (hit) {
          const o = idx * 4;
          d[o] = OUTLINE_RGBA[0]; d[o + 1] = OUTLINE_RGBA[1];
          d[o + 2] = OUTLINE_RGBA[2]; d[o + 3] = OUTLINE_RGBA[3];
        }
      }
    }
    g.putImageData(id, 0, 0);
  }
  return cv;
}

export function createPlayerSprites(T, IM, { outline = true } = {}) {
  const defaultFw = 64, defaultFh = 96;
  const specs = {
    idle:     { img: IM.player_idle,  cols: 6, outline: true },
    walking:  { img: IM.player,       cols: 8, outline: true },
    running:  { img: IM.player_run,   cols: 8, outline: true },
    swinging: { img: IM.player_swing, cols: 6, outline: true },
    resting:  { img: IM.player_idle,  cols: 6, outline: true },
  };
  if (IM.player_roll && IM.player_roll.width >= 64) {
    specs.rolling = { img: IM.player_roll, cols: 8, outline: true };
  }

  const cache = { raw: null, out: null };
  const aspect = {};
  const FR = {};

  function buildSet(withOutline) {
    const out = {};
    for (const s in specs) {
      const sp = specs[s], img = sp.img;
      if (!img || !img.width) continue;
      const fw = Math.round(img.width / sp.cols) || defaultFw;
      const fh = Math.round(img.height / 8) || defaultFh;
      aspect[s] = (fw + 2) / (fh + 2);
      out[s] = [];
      for (let d = 0; d < 8; d++) {
        const row = [];
        for (let c = 0; c < sp.cols; c++) {
          const cv = bakeCell(img, c * fw, d * fh, fw, fh, withOutline && sp.outline);
          const t = new T.CanvasTexture(cv);
          t.magFilter = t.minFilter = T.NearestFilter;
          t.generateMipmaps = false;
          row.push(t);
        }
        out[s].push(row);
      }
    }
    return out;
  }

  // rope climb / slide: older art kept on purpose, no outline added
  const climbSets = {};
  if (IM.player_climb && IM.player_climb.width >= 64) {
    const fw = Math.round(IM.player_climb.width / 8) || defaultFw;
    const fh = Math.round(IM.player_climb.height / 2) || defaultFh;
    ['climbing', 'sliding'].forEach((s, row) => {
      aspect[s] = fw / fh;
      const set = [];
      for (let c = 0; c < 8; c++) {
        const cv = document.createElement('canvas');
        cv.width = fw; cv.height = fh;
        const g = cv.getContext('2d');
        g.imageSmoothingEnabled = false;
        g.drawImage(IM.player_climb, c * fw, row * fh, fw, fh, 0, 0, fw, fh);
        const t = new T.CanvasTexture(cv);
        t.magFilter = t.minFilter = T.NearestFilter;
        t.generateMipmaps = false;
        set.push(t);
      }
      climbSets[s] = Array(8).fill(set);
    });
  }

  let curOutline = !!outline;
  function apply(on) {
    curOutline = !!on;
    const key = curOutline ? 'out' : 'raw';
    if (!cache[key]) cache[key] = buildSet(curOutline);
    for (const k in cache[key]) FR[k] = cache[key][k];
    for (const k in climbSets) FR[k] = climbSets[k];
  }
  apply(curOutline);

  return {
    FR,
    setOutline(on) { if (!!on !== curOutline) apply(on); },
    get outline() { return curOutline; },
    aspectOf(state) { return aspect[state] || (defaultFw / defaultFh); },
    has(state) { return !!FR[state]; },
  };
}
