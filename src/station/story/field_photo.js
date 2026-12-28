// ===== A DIFFERENT SKY — LIVE FIELD CAMERA (AUTO-POLAROID & GRAPHITE SKETCH) =====
// Captures the live WebGL canvas (zero HUD clutter) once when the player discovers a place
// or logs a field note, grades it into a worn 1990s Polaroid or graphite-on-vellum sketch,
// and stores a compact JPEG dataURL in story.S.photos[key] for the Logbook.

export const PHOTO_W = 216;
export const PHOTO_H = 135;
export const MAX_SAVED_PHOTOS = 24;

export const MAP_PHOTO_KEY = {
  0: 'station',
  1: 'silvan',
  2: 'city',
  3: 'overlook',
  4: 'meadow',
  5: 'wetroad',
  6: 'embankment',
};

let pending = null; // { key, style, caption, atMs }
let offCv = null, offG = null;

/** Pure pixel filter: worn 1990s overcast field Polaroid grade (mutates RGBA buffer in place). */
export function applyPolaroidFilter(data, w, h, seed = 17) {
  let s = seed | 0 || 17;
  const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) | 0; return ((s >>> 0) / 4294967296) - 0.5; };
  const cx = w * 0.5, cy = h * 0.5;
  for (let y = 0; y < h; y++) {
    const dy = (y - cy) / cy;
    for (let x = 0; x < w; x++) {
      const dx = (x - cx) / cx;
      const i = (y * w + x) * 4;
      let r = data[i], g = data[i + 1], b = data[i + 2];
      // Desaturate ~24% toward cool overcast luminance
      const lum = r * 0.299 + g * 0.587 + b * 0.114;
      r = r * 0.76 + lum * 0.24;
      g = g * 0.76 + lum * 0.24;
      b = b * 0.76 + lum * 0.24;
      // Faded film toe (lifted cool shadows, slightly warm faded highlights)
      r = r * 0.88 + 16;
      g = g * 0.89 + 15;
      b = b * 0.86 + 19;
      // Soft lens vignette
      const v = Math.max(0.58, 1 - (dx * dx + dy * dy) * 0.34);
      // Subtle 35mm film grain
      const gr = rnd() * 6;
      data[i]     = Math.max(0, Math.min(255, r * v + gr));
      data[i + 1] = Math.max(0, Math.min(255, g * v + gr));
      data[i + 2] = Math.max(0, Math.min(255, b * v + gr));
      data[i + 3] = 255;
    }
  }
}

/** Pure pixel filter: graphite field sketch on aged vellum (#e5dcc8) using Sobel edges + wash. */
export function applySketchFilter(data, w, h) {
  const lum = new Float32Array(w * h);
  for (let p = 0; p < w * h; p++) {
    const i = p * 4;
    lum[p] = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      const i = p * 4;
      let gx = 0, gy = 0;
      if (x > 0 && x < w - 1 && y > 0 && y < h - 1) {
        gx = -lum[p - w - 1] + lum[p - w + 1] - 2 * lum[p - 1] + 2 * lum[p + 1] - lum[p + w - 1] + lum[p + w + 1];
        gy = -lum[p - w - 1] - 2 * lum[p - w] - lum[p - w + 1] + lum[p + w - 1] + 2 * lum[p + w] + lum[p + w + 1];
      }
      const edge = Math.min(1, Math.hypot(gx, gy) / 170);
      const tone = lum[p] / 255;
      // Diagonal pencil hatching in darker shadows
      const hatch = (tone < 0.42 && ((x + y) % 4 === 0)) ? 0.22 : (tone < 0.24 && ((x - y + 400) % 5 === 0)) ? 0.18 : 0;
      const ink = Math.min(1, edge * 0.85 + (1 - tone) * 0.32 + hatch);
      // Blend aged vellum (#e5dcc8) toward sepia-graphite ink (#231e18)
      data[i]     = Math.round(229 * (1 - ink) + 35 * ink);
      data[i + 1] = Math.round(220 * (1 - ink) + 30 * ink);
      data[i + 2] = Math.round(200 * (1 - ink) + 24 * ink);
      data[i + 3] = 255;
    }
  }
}

/** Queue a live canvas capture (executed right after ren.render() once delayMs elapses). */
export function queueFieldPhoto(key, { style = 'polaroid', caption = '', delayMs = 1100, force = false } = {}) {
  if (!key) return;
  if (pending && pending.key === key && !force) return;
  pending = { key, style, caption, force, atMs: (typeof performance !== 'undefined' ? performance.now() : Date.now()) + delayMs };
}

/** Store a photo entry in storyState.photos while enforcing MAX_SAVED_PHOTOS cap. */
export function storeFieldPhoto(storyState, key, entry) {
  if (!storyState || !key || !entry?.url) return false;
  if (!storyState.photos || typeof storyState.photos !== 'object') storyState.photos = {};
  storyState.photos[key] = entry;
  const keys = Object.keys(storyState.photos);
  if (keys.length > MAX_SAVED_PHOTOS) {
    keys.sort((a, b) => (storyState.photos[a]?.at || 0) - (storyState.photos[b]?.at || 0));
    while (keys.length > MAX_SAVED_PHOTOS) delete storyState.photos[keys.shift()];
  }
  return true;
}

let fpCam = null, fpRT = null, fpBuf = null;
// Read-only scheduling query: presentation-only avatar outline must never enter a field photo.
export function fieldPhotoDue(nowMs){return !!pending&&nowMs>=pending.atMs;}

/**
 * Call right after ren.render(pS, pC) in main.js loop().
 * Zero cost unless a capture is pending and its settle delay has elapsed.
 * On perspective maps (view > 0), captures the live low-angle vista directly.
 * On isometric maps (view === 0), renders a true eye-level first-person PerspectiveCamera
 * from the Drifter's position into a 216x135 render target (zero screen flicker).
 */
export function flushFieldPhoto(glCanvas, storyState, nowMs = (typeof performance !== 'undefined' ? performance.now() : Date.now()), fpCtx = null) {
  // A companion can leave the room immediately after interaction.
  const req = fpCtx?.portrait || pending;
  if (!req || !glCanvas || !storyState || nowMs < req.atMs) return false;
  if (req === pending) pending = null;
  if (!req.force && storyState.photos && storyState.photos[req.key]) return false;

  try {
    if (!offCv) {
      offCv = document.createElement('canvas');
      offCv.width = PHOTO_W;
      offCv.height = PHOTO_H;
      offG = offCv.getContext('2d', { willReadFrequently: true });
    }
    if (!offG) return false;

    const useFirstPerson = fpCtx && fpCtx.ren && fpCtx.sc && fpCtx.P && !fpCtx.view && typeof THREE !== 'undefined';
    let imgData;

    if (useFirstPerson) {
      const { ren, sc, P, hideMesh } = fpCtx;
      if (!fpCam) fpCam = new THREE.PerspectiveCamera(54, PHOTO_W / PHOTO_H, 0.25, 220);
      if (!fpRT) fpRT = new THREE.WebGLRenderTarget(PHOTO_W, PHOTO_H, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
      if (!fpBuf) fpBuf = new Uint8Array(PHOTO_W * PHOTO_H * 4);

      const { subject, height, eyeY } = fpCtx;
      const pet = subject && (req.key === 'bimo' || req.key === 'shu');
      if (fpCtx.target) {
        fpCam.position.set(P.x, eyeY, P.z);
        fpCam.fov = fpCtx.fov || 62;
        fpCam.lookAt(fpCtx.target);
      } else if (subject) {
        fpCam.position.set(P.x, eyeY, P.z);
        const aim = subject.position.clone();
        if (pet) {
          // A crouching portrait, at a comfortable distance even when the dog crowds the lens.
          if (subject.isGroup) aim.y += height * .55;
          const offset = new THREE.Vector3(P.x - aim.x, 0, P.z - aim.z);
          if (offset.lengthSq() < .01) offset.set(1, 0, 1);
          offset.clampLength(height * 1.9, height * 3.1);
          fpCam.position.copy(aim).add(offset);
          fpCam.position.y += height * .48;
        }
        const distance = fpCam.position.distanceTo(aim);
        fpCam.fov = THREE.MathUtils.clamp(2 * Math.atan((pet ? .59 : .87) * height / distance) * 180 / Math.PI, 16, 85);
        fpCam.lookAt(aim);
      } else {
        fpCam.fov = 54;
        fpCam.position.set(P.x + 1.8, 1.75, P.z + 1.8);
        fpCam.lookAt(P.x - 12, 2.35, P.z - 12);
      }
      fpCam.updateProjectionMatrix();
      fpCam.updateMatrixWorld();

      const prevVis = hideMesh?.visible;
      const prevRT = ren.getRenderTarget();
      const facing = subject?.quaternion.clone();
      const frame = fpCtx.frame;
      const originalMap = frame && subject.material.map;
      const originalScale = frame && subject.scale.clone();
      const flash = pet ? new THREE.PointLight(0xffe1b4, frame ? .85 : 3.6, height * 5, 1) : null;
      const hidden = (fpCtx.glows || []).filter(g => g.s.visible);
      try {
        if (hideMesh) hideMesh.visible = false;
        for (const g of hidden) g.s.visible = false;
        if (pet) {
          const toward = fpCam.position.clone().sub(subject.position);
          if (frame) {
            subject.material.map = frame.tex;
            subject.scale.set(height * frame.w / frame.h, height, 1);
            subject.quaternion.copy(fpCam.quaternion);
          } else subject.rotation.y = Math.atan2(toward.x, toward.z) + .55;
          flash.position.copy(fpCam.position).lerp(subject.position, .54);
          flash.position.y += height * 1.3;
          sc.add(flash);
        } else if (subject?.isMesh) subject.quaternion.copy(fpCam.quaternion);
        ren.setRenderTarget(fpRT);
        ren.clear();
        ren.render(sc, fpCam);
        ren.readRenderTargetPixels(fpRT, 0, 0, PHOTO_W, PHOTO_H, fpBuf);
      } finally {
        ren.setRenderTarget(prevRT);
        if (hideMesh) hideMesh.visible = prevVis;
        if (facing) subject.quaternion.copy(facing);
        if (frame) {
          subject.material.map = originalMap;
          subject.scale.copy(originalScale);
        }
        if (flash) sc.remove(flash);
        for (const g of hidden) g.s.visible = true;
      }

      imgData = offG.createImageData(PHOTO_W, PHOTO_H);
      const dst = imgData.data;
      // Flip Y from WebGL bottom-up pixels to 2D canvas top-down
      for (let y = 0; y < PHOTO_H; y++) {
        const srcRow = (PHOTO_H - 1 - y) * PHOTO_W * 4;
        const dstRow = y * PHOTO_W * 4;
        dst.set(fpBuf.subarray(srcRow, srcRow + PHOTO_W * 4), dstRow);
      }
      // Meter the centre of the frame. Preserve dark corners and roll off flash highlights.
      let luminance = 0, samples = 0;
      for (let y = 35; y < 100; y += 3) {
        for (let x = 55; x < 161; x += 3) {
          const i = (y * PHOTO_W + x) * 4;
          luminance += .3 * dst[i] + .6 * dst[i+1] + .1 * dst[i+2];
          samples++;
        }
      }
      const gain = Math.min(3.6, Math.max(.85, 110 * samples / (luminance + samples)));
      for (let i = 0; i < dst.length; i += 4) {
        for (let c = 0; c < 3; c++) {
          const v = Math.max(0, dst[i+c] - 6) * gain;
          dst[i+c] = v < 160 ? v : 160 + 94 * (1 - Math.exp((160-v)/94));
        }
      }
    } else {
      // Perspective maps (Overlook, Meadow, Wet Road, Embankment): center-crop live vista to 16:10
      const sw = glCanvas.width || 1280, sh = glCanvas.height || 720;
      const targetAsp = PHOTO_W / PHOTO_H, srcAsp = sw / sh;
      let sx = 0, sy = 0, cw = sw, ch = sh;
      if (srcAsp > targetAsp) { cw = sh * targetAsp; sx = (sw - cw) * 0.5; }
      else { ch = sw / targetAsp; sy = (sh - ch) * 0.5; }
      offG.drawImage(glCanvas, sx, sy, cw, ch, 0, 0, PHOTO_W, PHOTO_H);
      imgData = offG.getImageData(0, 0, PHOTO_W, PHOTO_H);
    }

    if (req.style === 'sketch') applySketchFilter(imgData.data, PHOTO_W, PHOTO_H);
    else applyPolaroidFilter(imgData.data, PHOTO_W, PHOTO_H, req.key.length * 97 + 13);
    offG.putImageData(imgData, 0, 0);

    const url = offCv.toDataURL('image/jpeg', 0.91);
    return storeFieldPhoto(storyState, req.key, {
      url,
      style: req.style,
      caption: req.caption || '',
      at: Math.round(nowMs),
    });
  } catch {
    return false;
  }
}

/** Resolve a live-captured photo for a Logbook record (by record id or location). */
export function resolveFieldPhoto(record, photos) {
  if (!record || !photos || typeof photos !== 'object') return null;
  return photos[record.id] || (record.location ? photos[record.location] : null) || null;
}
