// ===== DRIFTER PLAYER SPRITES — per-animation cell sizes + optional 1 px dark outline pass =====
// Splits sprite atlas baking out of main.js (T1/T5). Supports per-animation cell sizes and toggling
// a crisp 1 px dark outline without shaders or extra dependencies.
import { createDrifterWind } from './drifter_wind.js';
import { createCrowbarFrame } from './drifter_crowbar.js';
import { disposePoseTextures } from './drifter_poses.js';
import { composeWardrobeAtlas, cellWardrobeSlots, resolveOutfit } from './drifter_wardrobe.js';

const OUTLINE_RGBA = [11, 14, 19, 255]; // crisp dark outline matching the pixel-art brief

// Atlas row 2 faces right, row 6 faces left. Head tops in source pixels.
// The left run cycle lands a pixel lower on three of its four stride poses.
const profiles = {
  idle:    [4,4,4,4,4,4],
  walking: [4,3,5,5,4,3,5,5],
  running: [2,3,9,5,2,3,9,5],
};

function mirrorProfile(g,img,frame,state){
  const run=state==='running', top=profiles[state][frame];
  const dy=run && frame%4 ? 1 : 0;
  const y=1+top+dy;
  // Follow the jaw back up to the nape. Keep the left-facing scarf and straps.
  const chin=run?21:28;
  g.save();
  g.beginPath();
  g.rect(1,1,64,y+28-1);
  g.rect(1,y+28,chin,2);
  g.rect(1,y+30,chin-3,2);
  g.clip();
  g.clearRect(1,1,64,96);
  g.translate(64,1+dy);
  g.scale(-1,1);
  g.drawImage(img,frame*64,2*96,64,96,0,0,64,96);
  g.restore();
}

export function bakeCell(img, sx, sy, fw, fh, outline, grade, profile) {
  const pad = 1, cw = fw + pad * 2, ch = fh + pad * 2;
  const cv = document.createElement('canvas');
  cv.width = cw; cv.height = ch;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingEnabled = false;
  g.drawImage(img, sx, sy, fw, fh, pad, pad, fw, fh);

  if (profile) mirrorProfile(g,img,sx/fw,profile);

  const id = g.getImageData(0, 0, cw, ch), d = id.data;
  const srcA = new Uint8Array(cw * ch);
  for (let i = 0; i < cw * ch; i++) srcA[i] = d[i * 4 + 3];

  const isBorder = new Uint8Array(cw * ch);
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const idx = y * cw + x;
      if (srcA[idx] < 48) continue;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || nx >= cw || ny < 0 || ny >= ch || srcA[ny * cw + nx] < 48) {
            isBorder[idx] = 1;
            dx = 2; break;
          }
        }
      }
    }
  }

  // Pass 1a: strip Blender viewport grey background-bleed fringe on silhouette borders
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const idx = y * cw + x;
      if (!isBorder[idx]) continue;
      const o = idx * 4, r = d[o], gr = d[o + 1], b = d[o + 2];
      const lum = (r + gr + b) / 3, sat = Math.max(r, gr, b) - Math.min(r, gr, b);
      if (sat > 28 || lum < 72) continue;

      let intCount = 0, minLum = 999, maxLum = 0, darkR = 0, darkG = 0, darkB = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || nx >= cw || ny < 0 || ny >= ch) continue;
          const ni = ny * cw + nx;
          if (srcA[ni] >= 128 && !isBorder[ni]) {
            const no = ni * 4, nl = (d[no] + d[no + 1] + d[no + 2]) / 3;
            intCount++;
            if (nl > maxLum) maxLum = nl;
            if (nl < minLum) { minLum = nl; darkR = d[no]; darkG = d[no + 1]; darkB = d[no + 2]; }
          }
        }
      }
      // Look 2px inward when touching a multi-pixel white garment cuff so legitimate cuffs are kept
      let r2MaxLum = maxLum;
      if (intCount === 0) {
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx < 0 || nx >= cw || ny < 0 || ny >= ch) continue;
            const ni = ny * cw + nx;
            if (srcA[ni] >= 128 && !isBorder[ni]) {
              const no = ni * 4, nl = (d[no] + d[no + 1] + d[no + 2]) / 3;
              if (nl > r2MaxLum) r2MaxLum = nl;
            }
          }
        }
      }

      const isFringe = (intCount === 0 && r2MaxLum <= 95) || (intCount > 0 && (lum > minLum + 26 || maxLum <= 90));
      if (isFringe) {
        if (intCount <= 1) {
          srcA[idx] = 0;
          d[o] = d[o + 1] = d[o + 2] = d[o + 3] = 0;
        } else {
          d[o] = Math.round(darkR * 0.55);
          d[o + 1] = Math.round(darkG * 0.55);
          d[o + 2] = Math.round(darkB * 0.55);
        }
      }
    }
  }

  if (grade) grade(id);

  // Pass 1b: soften any remaining bright silhouette seam so no 1px white inner ring remains inside the dark outline
  if (outline) {
    for (let y = 0; y < ch; y++) {
      for (let x = 0; x < cw; x++) {
        const idx = y * cw + x;
        if (!isBorder[idx] || srcA[idx] < 48) continue;
        const o = idx * 4;
        if ((d[o] + d[o + 1] + d[o + 2]) / 3 > 95) {
          d[o] = Math.round(d[o] * 0.55);
          d[o + 1] = Math.round(d[o + 1] * 0.55);
          d[o + 2] = Math.round(d[o + 2] * 0.55);
        }
      }
    }
    // Pass 2: crisp 1px dark silhouette outline on 4-connected transparent neighbours
    for (let y = 0; y < ch; y++) {
      for (let x = 0; x < cw; x++) {
        const idx = y * cw + x;
        if (srcA[idx] >= 48) continue;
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
  }

  g.putImageData(id, 0, 0);
  return cv;
}

export function bakeCleanSheet(img, cols, rows, outline = true) {
  const fw = Math.round(img.width / cols) || 64;
  const fh = Math.round(img.height / rows) || 96;
  const cw = fw + 2, ch = fh + 2;
  const sheet = document.createElement('canvas');
  sheet.width = cols * cw; sheet.height = rows * ch;
  const g = sheet.getContext('2d');
  g.imageSmoothingEnabled = false;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = bakeCell(img, c * fw, r * fh, fw, fh, outline);
      g.drawImage(cell, c * cw, r * ch);
    }
  }
  return sheet;
}

export function createPlayerSprites(T, IM, { outline = true, outfit = 'default' } = {}) {
  const defaultFw = 64, defaultFh = 96;
  const specs = {
    idle:     { img: IM.player_idle,  cols: 6, outline: true, wardrobe:'idle' },
    walking:  { img: IM.player,       cols: 8, outline: true, wardrobe:'walk' },
    running:  { img: IM.player_run,   cols: 8, outline: true, wardrobe:'run' },
    swinging: { img: IM.player_swing, cols: 6, outline: true, wardrobe:'swing' },
    resting:  { img: IM.player_idle,  cols: 6, outline: true, wardrobe:'idle' },
  };
  if (IM.player_roll && IM.player_roll.width >= 64) {
    specs.rolling = { img: IM.player_roll, cols: 8, outline: true, wardrobe:'roll' };
  }

  let selected=resolveOutfit(outfit);
  let cache = { raw: null, out: null };
  let composed=new Map(),climbCache=null;
  function dressed(img,animation){
    if(!composed.has(animation))composed.set(animation,composeWardrobeAtlas(img,IM['wardrobe_'+animation+'_mask'],IM['wardrobe_'+animation+'_underlayer'],selected,animation));
    return composed.get(animation);
  }
  function stamp(texture,atlas,sx,sy,fw,fh,pad=1){
    texture.userData.outfit=selected;
    texture.userData.wardrobeSlots=cellWardrobeSlots(atlas.slots,atlas.image.width,sx,sy,fw,fh,pad);
  }
  const aspect = {};
  const FR = {};

  function buildSet(withOutline) {
    const out = {};
    for (const s in specs) {
      const sp = specs[s];
      if (!sp.img || !sp.img.width) continue;
      const atlas=dressed(sp.img,sp.wardrobe),img=atlas.image;
      const fw = Math.round(img.width / sp.cols) || defaultFw;
      const fh = Math.round(img.height / 8) || defaultFh;
      aspect[s] = (fw + 2) / (fh + 2);
      out[s] = [];
      for (let d = 0; d < 8; d++) {
        const row = [];
        for (let c = 0; c < sp.cols; c++) {
          const state = s === 'resting' ? 'idle' : s;
          const profile = d===6 && fw===64 && fh===96 && profiles[state] ? state : null;
          const cv = bakeCell(img, c * fw, d * fh, fw, fh, withOutline && sp.outline, undefined, profile);
          const t = new T.CanvasTexture(cv);
          t.magFilter = t.minFilter = T.NearestFilter;
          t.generateMipmaps = false;
          stamp(t,atlas,c*fw,d*fh,fw,fh);
          row.push(t);
        }
        out[s].push(row);
      }
    }
    Object.assign(out,climbCache??=buildClimb());
    return out;
  }

  // rope climb / slide: older art kept on purpose, no outline added
  function buildClimb(){
  const climbSets = {};
  if (IM.player_climb && IM.player_climb.width >= 64) {
    const atlas=dressed(IM.player_climb,'climb');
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
        g.drawImage(atlas.image, c * fw, row * fh, fw, fh, 0, 0, fw, fh);
        const t = new T.CanvasTexture(cv);
        t.magFilter = t.minFilter = T.NearestFilter;
        t.generateMipmaps = false;
        stamp(t,atlas,c*fw,row*fh,fw,fh,0);
        set.push(t);
      }
      climbSets[s] = Array(8).fill(set);
    });
  }

  return climbSets;
  }

  let curOutline = !!outline;
  function apply(on) {
    curOutline = !!on;
    const key = curOutline ? 'out' : 'raw';
    if (!cache[key]) cache[key] = buildSet(curOutline);
    for (const k in cache[key]) FR[k] = cache[key][k];

  }
  apply(curOutline);

  return {
    FR,
    windFrame: createDrifterWind(T),
    crowbarFrame: createCrowbarFrame(T),
    setOutline(on) { if (!!on !== curOutline) apply(on); },
    get outline() { return curOutline; },
    get outfit() { return selected; },
    setOutfit(next){
      next=resolveOutfit(next);if(next===selected)return;
      const old=cache,oldSelection=selected,oldComposed=composed,oldClimb=climbCache;
      selected=next;cache={raw:null,out:null};composed=new Map();climbCache=null;
      try{
        // Validate and compose all registered atlases before allocating any
        // sprite textures. A malformed custom outfit leaves the live one intact.
        for(const sp of Object.values(specs))if(sp.img?.width)dressed(sp.img,sp.wardrobe);
        if(IM.player_climb?.width>=64)dressed(IM.player_climb,'climb');
        apply(curOutline);
      }catch(error){selected=oldSelection;cache=old;composed=oldComposed;climbCache=oldClimb;throw error;}
      const stale=new Set();for(const set of Object.values(old))if(set)for(const rows of Object.values(set))for(const row of rows)for(const texture of row)stale.add(texture);
      for(const texture of stale){disposePoseTextures(texture);texture.dispose();}
    },
    aspectOf(state) { return aspect[state] || (defaultFw / defaultFh); },
    has(state) { return !!FR[state]; },
  };
}
