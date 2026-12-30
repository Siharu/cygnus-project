// Native-asset 3D architecture & props for the Secluded Overgrown Village (Map 10).
// Reuses shared buildGableGeometry, buildRuinGeometry, tagStaticShadow, and native
// cottage/ruin turnarounds + tile_{pave,soil,grass}0 textures. Zero custom lighting.

import { buildGableGeometry, buildRuinGeometry } from './city_modular.js';
import { tagStaticShadow } from '../env/shadow_casters.js';
import { loadImage } from './safe_img.js';
import {
  VILLAGE_ORIGIN,
  VILLAGE_BUILDINGS,
  VILLAGE_WELL,
  VILLAGE_GARDENS,
  VILLAGE_FENCES,
  VILLAGE_LANDMARKS,
} from './village_layout.js';

const hash = (i) => {
  let x = Math.imul(i ^ 0x45d9f3b, 1664525);
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  return ((x ^ (x >>> 13)) >>> 0) / 4294967296;
};

function urlAsset(relPath) {
  return new URL(`../../assets/game/${relPath}`, import.meta.url).href;
}

function makePixelTex(T, source, { wrap = false, repeatX = 1, repeatY = 1, offsetX = 0, offsetY = 0 } = {}) {
  const tex = new T.Texture(source);
  tex.magFilter = T.NearestFilter;
  tex.minFilter = T.NearestFilter;
  tex.generateMipmaps = false;
  if (wrap) {
    tex.wrapS = T.RepeatWrapping;
    tex.wrapT = T.RepeatWrapping;
  }
  tex.offset.set(offsetX, offsetY);
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

// Rotate cottage/roof.png 90 deg so the native ridge cap runs along U (X-axis ridge).
// Mirrors the clean mossy left shingle half across the ridge so no sideways painted
// chimney disc appears on the slope; a real 3D chimney box sits on top instead.
function buildAlignedCottageRoofCanvas(img) {
  const w = img.naturalWidth || img.width || 168;
  const h = img.naturalHeight || img.height || 118;
  const clean = document.createElement('canvas');
  clean.width = w;
  clean.height = h;
  const cctx = clean.getContext('2d');
  cctx.imageSmoothingEnabled = false;
  const half = Math.floor(w * 0.5);
  cctx.drawImage(img, 0, 0, w, h);
  // Mirror left clean mossy slope onto right half (skipping center ridge strip).
  const ridgeHalf = Math.max(4, Math.round(w * 0.045));
  cctx.save();
  cctx.translate(w, 0);
  cctx.scale(-1, 1);
  cctx.drawImage(img, 0, 0, half - ridgeHalf, h, 0, 0, half - ridgeHalf, h);
  cctx.restore();

  const rot = document.createElement('canvas');
  rot.width = h;
  rot.height = w;
  const rctx = rot.getContext('2d');
  rctx.imageSmoothingEnabled = false;
  rctx.translate(h * 0.5, w * 0.5);
  rctx.rotate(Math.PI * 0.5);
  rctx.drawImage(clean, -w * 0.5, -h * 0.5, w, h);
  return rot;
}

// Extract a tileable mossy shingle patch from the clean left slope of cottage/roof.png
// (excluding the center ridge cap and the chimney on the right slope), rotated 90 deg
// so shingle courses run horizontally for porch canopies, well hood, and lean-to roofs.
function buildShinglePatchCanvas(img) {
  const w = img.naturalWidth || img.width || 168;
  const h = img.naturalHeight || img.height || 118;
  const srcW = Math.max(24, Math.floor(w * 0.41));
  const out = document.createElement('canvas');
  out.width = h;
  out.height = srcW;
  const ctx = out.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.translate(h * 0.5, srcW * 0.5);
  ctx.rotate(Math.PI * 0.5);
  ctx.drawImage(img, 2, 0, srcW, h, -srcW * 0.5, -h * 0.5, srcW, h);
  return out;
}

export async function buildVillageArchitecture({
  T,
  group,
  contact = null,
  shadowCasters = null, // unused for static meshes; static meshes register via tagStaticShadow
  environmentObjects = null,
  solids = [],
}) {
  const O = VILLAGE_ORIGIN;
  const roofMeshes = [];
  const buildings = [];

  const registerSolid = (x, z, rx, rz, name, owner, height, reviewOverlap = true, reviewSize = true) => {
    solids.push({ x, z, rx, rz, name, owner, height, reviewOverlap, reviewSize });
    if (environmentObjects) {
      environmentObjects.push({
        kind: 'solid',
        x: O + x,
        z: O + z,
        rx,
        rz,
        height,
        nativeShadow: true,
      });
    }
    if (contact) {
      const isBuilding = Math.min(rx, rz) >= 1.2;
      const isThinWall = !isBuilding && Math.max(rx, rz) > 2;
      if (isBuilding) {
        contact.stamp(x, z, rx + 1.4, rz + 1.4, 0.65, true);
      } else if (isThinWall) {
        contact.stamp(x, z, rx + 0.16, rz + 0.16, 0.34, false);
      } else if (name === 'village_well') {
        contact.stamp(x, z, rx + 0.22, rz + 0.22, 0.38, false);
      } else {
        contact.stamp(x, z, rx + 0.36, rz + 0.36, 0.48, false);
      }
    }
  };

  // Load native architecture sheets & tile surfaces concurrently.
  const [cottageImgs, ruinImgs, paveImg, soilImg, grassImg] = await Promise.all([
    Promise.all(['right', 'left', 'roof', 'front', 'back'].map((f) =>
      loadImage(urlAsset(`architecture/cottage/${f}.png`), { label: `village_cottage_${f}`, w: 168, h: 142 })
    )),
    Promise.all(['right', 'left', 'roof', 'front', 'back'].map((f) =>
      loadImage(urlAsset(`architecture/ruin/${f}.png`), { label: `village_ruin_${f}`, w: 184, h: 176 })
    )),
    loadImage(urlAsset('tile_pave0.jpg'), { label: 'village_pave', w: 256, h: 256 }),
    loadImage(urlAsset('tile_soil0.jpg'), { label: 'village_soil', w: 256, h: 256 }),
    loadImage(urlAsset('tile_grass0.jpg'), { label: 'village_grass', w: 256, h: 256 }),
  ]);

  // Build aligned cottage roof canvas & tileable shingle patch once.
  const alignedRoofCanvas = buildAlignedCottageRoofCanvas(cottageImgs[2]);
  const shinglePatchCanvas = buildShinglePatchCanvas(cottageImgs[2]);

  // Shared native surface materials (lit strictly by shared hemi/dl).
  const paveTex = makePixelTex(T, paveImg, { wrap: true, repeatX: 1, repeatY: 1 });
  const soilTex = makePixelTex(T, soilImg, { wrap: true, repeatX: 1, repeatY: 1 });
  const mossTex = makePixelTex(T, grassImg, { wrap: true, repeatX: 1, repeatY: 1 });

  const matWoodDark = new T.MeshLambertMaterial({ color: 0x3b2f24 });
  const matWoodMid = new T.MeshLambertMaterial({ color: 0x5c4a38 });
  const matWoodWorn = new T.MeshLambertMaterial({ color: 0x70614f });
  const matIron = new T.MeshLambertMaterial({ color: 0x34383b });
  const matStone = new T.MeshLambertMaterial({ map: paveTex, color: 0xaeb3a6 });
  const matStoneDark = new T.MeshLambertMaterial({ map: paveTex, color: 0x74796f });
  const matMossCap = new T.MeshLambertMaterial({ map: mossTex, color: 0x627350 });
  const matSoil = new T.MeshLambertMaterial({ map: soilTex, color: 0x877a6e });
  const matWaterDark = new T.MeshLambertMaterial({ color: 0x1d2d30 });
  const matPaper = new T.MeshLambertMaterial({ color: 0xc2b99f });
  const matPaperMuted = new T.MeshLambertMaterial({ color: 0xa49c86 });
  const matBottom = new T.MeshLambertMaterial({ color: 0x171412 });

  const makeShingleMat = (spanU = 2.6, spanV = 1.6, tint = 0xcac3b6, rot90 = false) => {
    const tex = makePixelTex(T, shinglePatchCanvas, {
      wrap: true,
      repeatX: Math.max(0.6, spanU / 3.0),
      repeatY: Math.max(0.6, spanV / 1.9),
    });
    if (rot90) {
      tex.center.set(0.5, 0.5);
      tex.rotation = Math.PI * 0.5;
    }
    return new T.MeshLambertMaterial({ map: tex, color: tint, fog: true });
  };

  const makeWallStoneMat = (len, h, tint = 0x969d8e) => new T.MeshLambertMaterial({
    map: makePixelTex(T, paveImg, { wrap: true, repeatX: Math.max(0.5, len / 2.2), repeatY: Math.max(0.35, h / 2.0) }),
    color: tint,
  });

  const addMesh = (geo, mat, x, y, z, { cast = false, receive = true, shadow = false, range = 42, extent = 4, rx = 0, ry = 0, rz = 0 } = {}) => {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (rx || ry || rz) m.rotation.set(rx, ry, rz);
    m.castShadow = cast;
    m.receiveShadow = receive;
    if (shadow) tagStaticShadow(m, { solid: true, range, extent });
    group.add(m);
    return m;
  };

  const addBox = (w, h, d, x, y, z, mat, opts = {}) => addMesh(new T.BoxGeometry(w, h, d), mat, x, y, z, opts);

  // Prebuild unit geometries.
  const gableGeo = buildGableGeometry(T, { eaveRatio: 0.65, ridgeAxis: 'x', overhang: 0.055 });
  const ruinGeo = buildRuinGeometry(T, {
    right: ruinImgs[0].naturalHeight || ruinImgs[0].height || 116,
    left: ruinImgs[1].naturalHeight || ruinImgs[1].height || 173,
    front: ruinImgs[3].naturalHeight || ruinImgs[3].height || 176,
    back: ruinImgs[4].naturalHeight || ruinImgs[4].height || 175,
  });

  // Prebuild cottage material factory with exact elevation UV crops.
  // Order matches BoxGeometry / buildGableGeometry: [0:right, 1:left, 2:roof, 3:bottom, 4:front, 5:back].
  const makeCottageMaterials = (tint) => {
    const [rightImg, leftImg, , frontImg, backImg] = cottageImgs;
    const rightTex = makePixelTex(T, rightImg, { offsetX: 0.07, offsetY: 0, repeatX: 0.86, repeatY: 0.83 });
    const leftTex = makePixelTex(T, leftImg, { offsetX: 0.07, offsetY: 0, repeatX: 0.86, repeatY: 1.0 });
    const roofTex = makePixelTex(T, alignedRoofCanvas);
    const frontTex = makePixelTex(T, frontImg, { offsetX: 0.042, offsetY: 0, repeatX: 0.91, repeatY: 0.54 });
    const backTex = makePixelTex(T, backImg, { offsetX: 0.042, offsetY: 0, repeatX: 0.91, repeatY: 0.54 });
    const fMat = (map, dbl = false) => new T.MeshLambertMaterial({
      map,
      color: tint,
      alphaTest: 0.45,
      side: dbl ? T.DoubleSide : T.FrontSide,
      fog: true,
    });
    return [fMat(rightTex, true), fMat(leftTex, true), fMat(roofTex, true), matBottom, fMat(frontTex), fMat(backTex)];
  };

  // Prebuild ruin materials matching buildRuinGeometry group order (0..8).
  const makeRuinMaterials = (tint) => {
    const [rightImg, leftImg, roofImg, frontImg, backImg] = ruinImgs;
    const mFace = (img) => new T.MeshLambertMaterial({
      map: makePixelTex(T, img),
      color: tint,
      alphaTest: 0.45,
      side: T.DoubleSide,
      fog: true,
    });
    const mRoof = mFace(roofImg);
    return [
      mFace(rightImg),
      mFace(leftImg),
      mRoof,
      matBottom,
      mFace(frontImg),
      mFace(backImg),
      matStoneDark,
      matStoneDark,
      mRoof, // group 8: fallen floor debris (not overhead shelter)
    ];
  };

  // Build timber porch canopy + posts + flagstone threshold pad.
  const buildPorch = (b) => {
    const p = b.porch;
    if (!p) return;
    const pw = p.x1 - p.x0;
    const pd = p.z1 - p.z0;
    const cx = (p.x0 + p.x1) * 0.5;
    const cz = (p.z0 + p.z1) * 0.5;
    const eastFacing = b.facing === 'east';

    // Sloped wooden/shingle canopy roof slightly pitched away from the wall.
    const canopyMat = makeShingleMat(eastFacing ? pd : pw, eastFacing ? pw : pd, b.tint, eastFacing);
    const canopy = addBox(pw + 0.16, 0.14, pd + 0.16, cx, p.h, cz, canopyMat, {
      shadow: true,
      range: 46,
      extent: Math.max(pw, pd) + 1,
      rx: eastFacing ? 0 : 0.11,
      rz: eastFacing ? -0.11 : 0,
    });
    canopy.userData.villagePart = `${b.id}_porch_canopy`;
    // Moss edge lip along outer eave.
    if (eastFacing) {
      addBox(0.18, 0.10, pd + 0.18, p.x1 + 0.04, p.h - 0.09, cz, matWoodDark);
      addBox(0.12, 0.12, pd - 0.12, p.x1 - 0.18, p.h - 0.18, cz, matWoodMid);
    } else {
      addBox(pw + 0.18, 0.10, 0.18, cx, p.h - 0.09, p.z1 + 0.04, matWoodDark);
      addBox(pw - 0.12, 0.12, 0.12, cx, p.h - 0.18, p.z1 - 0.18, matWoodMid);
    }

    // Flat flagstone threshold pad (walkable, non-solid).
    addBox(pw + 0.2, 0.055, pd + 0.2, cx, 0.015, cz, matStoneDark, { receive: true });
    if (b.id === 'village_hall') {
      // Wide welcoming hall front stone step slab flush at outer porch lip.
      addBox(3.4, 0.09, 0.72, cx, 0.035, p.z1 - 0.1, matStone, { receive: true });
      // Subtle timber door surround pediment hint.
      addBox(2.2, 0.18, 0.18, cx, p.h - 0.28, p.z0 + 0.12, matWoodDark);
    }

    // Solid vertical timber posts matching layout coordinates.
    for (let i = 0; i < p.posts.length; i++) {
      const [px, pz] = p.posts[i];
      addBox(0.20, p.h - 0.1, 0.20, px, (p.h - 0.1) * 0.5, pz, matWoodDark, {
        shadow: true,
        range: 42,
        extent: 3.5,
      });
      // Stone footing collar at post base.
      addBox(0.28, 0.18, 0.28, px, 0.09, pz, matStoneDark);
      registerSolid(px, pz, 0.12, 0.12, `${b.id}_porch_post`, `${b.id}:post:${i}`, p.h, true);
    }
  };

  // Add subtle 3D stone chimney rising cleanly through the gable roof slope.
  const addChimney = (b) => {
    const offLocalX = b.w * 0.26;
    const offLocalZ = b.d * 0.18;
    const sin = Math.sin(b.rotY || 0);
    const cos = Math.cos(b.rotY || 0);
    const wx = b.x + offLocalX * cos + offLocalZ * sin;
    const wz = b.z - offLocalX * sin + offLocalZ * cos;
    const baseY = b.h * 0.72;
    const chH = 1.65;
    addBox(0.56, chH, 0.56, wx, baseY + chH * 0.5, wz, matStoneDark, { shadow: true, range: 44, extent: 3 });
    addBox(0.68, 0.14, 0.68, wx, baseY + chH + 0.06, wz, matWoodDark);
    addBox(0.32, 0.24, 0.32, wx, baseY + chH + 0.22, wz, matIron);
  };

  // 1. Place all 5 buildings.
  for (const b of VILLAGE_BUILDINGS) {
    const owner = `village:${b.id}`;
    if (b.style === 'ruin') {
      const mats = makeRuinMaterials(b.tint);
      const mesh = new T.Mesh(ruinGeo, mats);
      mesh.scale.set(b.w, b.h, b.d);
      mesh.position.set(b.x, b.h * 0.5, b.z);
      mesh.rotation.y = b.rotY || 0;
      mesh.receiveShadow = true;
      mesh.userData = { modularType: 'ruin', id: b.id, a: b.w, b: b.d, h: b.h };
      tagStaticShadow(mesh, { solid: true, range: 48, extent: Math.max(b.w, b.d) });
      group.add(mesh);
      roofMeshes.push(mesh);
      buildings.push(mesh);

      // Stone hearth/threshold apron outside south doorway + fallen rubble inside footprint.
      addBox(2.8, 0.08, 1.35, b.x, 0.025, b.z + b.rz + 0.45, matStoneDark, { receive: true });
      addBox(1.4, 0.46, 0.55, b.x - 0.9, 0.23, b.z + 0.5, matStoneDark, { ry: 0.18 });
      addBox(0.68, 0.34, 0.52, b.x + 1.1, 0.17, b.z + 0.2, matStone, { ry: -0.25 });
      registerSolid(b.x, b.z, b.rx, b.rz, b.id, owner, b.h, true);
      continue;
    }

    const mats = makeCottageMaterials(b.tint);
    const mesh = new T.Mesh(gableGeo, mats);
    mesh.scale.set(b.w, b.h, b.d);
    mesh.position.set(b.x, b.h * 0.5, b.z);
    mesh.rotation.y = b.rotY || 0;
    mesh.receiveShadow = true;
    mesh.userData = { modularType: b.style, id: b.id, a: b.w, b: b.d, h: b.h };
    tagStaticShadow(mesh, { solid: true, range: 48, extent: Math.max(b.w, b.d) });
    group.add(mesh);
    roofMeshes.push(mesh);
    buildings.push(mesh);
    addChimney(b);

    // Subtle wooden plank boards across the closed SE cottage's west doorway.
    if (b.id === 'village_se_closed') {
      const dx = b.x - b.rx - 0.05;
      addBox(0.08, 0.18, 1.32, dx, 1.25, b.z, matWoodWorn, { rx: 0.09 });
      addBox(0.08, 0.18, 1.28, dx, 0.85, b.z, matWoodMid, { rx: -0.07 });
      addBox(1.05, 0.07, 1.85, b.x - b.rx - 0.45, 0.02, b.z, matStoneDark, { receive: true });
    }

    // Small rear stepping flagstone on buildings without porch.
    registerSolid(b.x, b.z, b.rx, b.rz, b.id, owner, b.h, true);
    buildPorch(b);
  }

  // 2. Covered stone well / rainwater cistern on the green.
  {
    const { x, z, rx, rz, h } = VILLAGE_WELL;
    // Tight chamfered curb plinth sitting cleanly on the flagstone green (no wide speckled disc).
    addMesh(new T.CylinderGeometry(1.32, 1.38, 0.10, 10), matStoneDark, x, 0.05, z, { receive: true });
    // Mossy stone parapet wall ring with repeating masonry UV scale.
    const wellWallMat = new T.MeshLambertMaterial({
      map: makePixelTex(T, paveImg, { wrap: true, repeatX: 3.0, repeatY: 0.7 }),
      color: 0xb6bbb0,
    });
    addMesh(new T.CylinderGeometry(1.12, 1.18, 0.90, 10), wellWallMat, x, 0.50, z, { shadow: true, range: 42, extent: 3.0 });
    addMesh(new T.CylinderGeometry(1.20, 1.20, 0.12, 10), matStone, x, 0.96, z);
    // Dark recessed cistern water disc inside lip.
    addMesh(new T.CylinderGeometry(0.86, 0.86, 0.06, 10), matWaterDark, x, 0.99, z);
    // Two timber uprights supporting pitched shingle cover.
    for (const dx of [-1.0, 1.0]) {
      addBox(0.16, 1.55, 0.16, x + dx, 1.72, z, matWoodDark, { shadow: true, range: 40, extent: 2.5 });
    }
    // Windlass axle, crank, and hanging rope.
    addMesh(new T.CylinderGeometry(0.08, 0.08, 1.84, 8), matWoodMid, x, 1.62, z, { rz: Math.PI * 0.5 });
    addBox(0.06, 0.34, 0.06, x + 1.12, 1.72, z, matIron);
    addBox(0.18, 0.05, 0.05, x + 1.21, 1.87, z, matWoodWorn);
    addMesh(new T.CylinderGeometry(0.025, 0.025, 0.62, 6), matPaperMuted, x, 1.32, z);
    // Pitched native shingle roof slopes + fascia trim.
    const wellRoofMat = makeShingleMat(2.65, 1.48, 0xcac2b4);
    addBox(2.65, 0.10, 1.48, x, 2.48, z + 0.50, wellRoofMat, { rx: 0.48, shadow: true, range: 42, extent: 3.5 });
    addBox(2.65, 0.10, 1.48, x, 2.48, z - 0.50, wellRoofMat, { rx: -0.48, shadow: true, range: 42, extent: 3.5 });
    addBox(2.70, 0.14, 0.18, x, 2.74, z, matWoodDark);
    registerSolid(x, z, rx, rz, 'village_well', 'village:well', h, true);
  }

  // 3. Entry stone pillars & weathered milepost.
  for (const p of [VILLAGE_LANDMARKS.entryPillarW, VILLAGE_LANDMARKS.entryPillarE]) {
    addBox(1.02, 0.34, 1.02, p.x, 0.17, p.z, matStoneDark, { shadow: true, range: 42, extent: 2.2 });
    addBox(0.84, 1.56, 0.84, p.x, 1.12, p.z, makeWallStoneMat(0.84, 1.56), { shadow: true, range: 42, extent: 2.2 });
    addBox(1.08, 0.22, 1.08, p.x, 1.98, p.z, matStoneDark);
    addBox(0.88, 0.09, 0.88, p.x, 2.13, p.z, matMossCap);
    registerSolid(p.x, p.z, p.rx, p.rz, p.id, `village:${p.id}`, p.h, true);
  }

  {
    const m = VILLAGE_LANDMARKS.milepost;
    addBox(0.18, m.h, 0.18, m.x, m.h * 0.5, m.z, matWoodDark, { shadow: true, range: 38, extent: 2.0, rz: 0.04 });
    addBox(0.86, 0.20, 0.07, m.x + 0.14, 1.38, m.z + 0.08, matWoodWorn, { rz: -0.06, ry: 0.12 });
    addBox(0.76, 0.18, 0.07, m.x - 0.10, 1.12, m.z + 0.09, matWoodMid, { rz: 0.05, ry: -0.18 });
    addBox(0.42, 0.16, 0.42, m.x, 0.08, m.z, matStoneDark);
    registerSolid(m.x, m.z, m.rx, m.rz, 'village_milepost', 'village:milepost', m.h, true);
  }

  // 4. Communal wooden noticeboard.
  {
    const n = VILLAGE_LANDMARKS.noticeboard;
    for (const dx of [-0.72, 0.72]) {
      addBox(0.14, 1.85, 0.14, n.x + dx, 0.925, n.z, matWoodDark, { shadow: true, range: 40, extent: 2.4 });
    }
    addBox(1.54, 0.96, 0.09, n.x, 1.30, n.z, matWoodMid, { shadow: true, range: 40, extent: 2.4 });
    addBox(1.36, 0.78, 0.03, n.x, 1.30, n.z + 0.05, matWoodWorn);
    // Pinned parish/village notices (muted worn paper, slightly tilted).
    addBox(0.32, 0.40, 0.02, n.x - 0.36, 1.34, n.z + 0.075, matPaper, { rz: 0.05 });
    addBox(0.28, 0.34, 0.02, n.x + 0.02, 1.30, n.z + 0.075, matPaperMuted, { rz: -0.04 });
    addBox(0.30, 0.26, 0.02, n.x + 0.38, 1.38, n.z + 0.075, matPaper, { rz: 0.08 });
    // Small pitched native shingle rain hood.
    addBox(1.86, 0.09, 0.56, n.x, 1.94, n.z + 0.02, makeShingleMat(1.86, 0.8), { rx: 0.25, shadow: true, range: 40, extent: 2.6 });
    registerSolid(n.x, n.z, n.rx, n.rz, 'village_noticeboard', 'village:noticeboard', n.h, true);
  }

  // 5. Timber benches.
  const buildBench = (b) => {
    const rot = b.rotY || 0;
    const grp = new T.Group();
    grp.position.set(b.x, 0, b.z);
    grp.rotation.y = rot;
    const plank = (w, h, d, px, py, pz, mat) => {
      const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
      m.position.set(px, py, pz);
      m.receiveShadow = true;
      grp.add(m);
    };
    plank(1.76, 0.08, 0.50, 0, 0.44, 0, matWoodWorn);
    plank(1.72, 0.14, 0.06, 0, 0.68, -0.22, matWoodMid);
    for (const lx of [-0.68, 0.68]) {
      plank(0.10, 0.44, 0.42, lx, 0.22, 0, matWoodDark);
      plank(0.08, 0.34, 0.08, lx, 0.58, -0.20, matWoodDark);
    }
    tagStaticShadow(grp, { solid: true, range: 36, extent: 2.2 });
    group.add(grp);
    registerSolid(b.x, b.z, b.rx, b.rz, b.id, `village:${b.id}`, b.h, true);
  };

  for (const key of ['greenBenchNW', 'greenBenchNE', 'greenBenchSE', 'hgBench', 'boBench']) {
    buildBench(VILLAGE_LANDMARKS[key]);
  }

  // 6. Rainwater barrels & wooden crates.
  const buildBarrel = (b) => {
    const r = 0.34;
    addMesh(new T.CylinderGeometry(r, r * 0.94, b.h, 10), matWoodMid, b.x, b.h * 0.5, b.z, { shadow: true, range: 36, extent: 1.5 });
    for (const hy of [0.16, b.h * 0.52, b.h - 0.12]) {
      addMesh(new T.CylinderGeometry(r + 0.02, r + 0.02, 0.055, 10), matIron, b.x, hy, b.z);
    }
    addMesh(new T.CylinderGeometry(r - 0.04, r - 0.04, 0.04, 10), matWaterDark, b.x, b.h - 0.02, b.z);
    registerSolid(b.x, b.z, b.rx, b.rz, b.id, `village:${b.id}`, b.h, true);
  };

  const buildCrate = (c, stacked = false) => {
    const sz = c.rx * 1.85;
    addBox(sz, c.h, sz, c.x, c.h * 0.5, c.z, matWoodMid, { shadow: true, range: 36, extent: 1.6 });
    addBox(sz + 0.04, 0.06, sz + 0.04, c.x, c.h - 0.05, c.z, matWoodDark);
    addBox(sz + 0.04, 0.06, sz + 0.04, c.x, 0.06, c.z, matWoodDark);
    if (stacked) {
      addBox(sz * 0.68, 0.34, sz * 0.68, c.x - 0.06, c.h + 0.17, c.z + 0.05, matWoodWorn, { ry: 0.28, shadow: true, range: 34, extent: 1.5 });
    }
    registerSolid(c.x, c.z, c.rx, c.rz, c.id, `village:${c.id}`, c.h + (stacked ? 0.34 : 0), true);
  };

  buildBarrel(VILLAGE_LANDMARKS.kgBarrel);
  buildBarrel(VILLAGE_LANDMARKS.boBarrel);
  buildCrate(VILLAGE_LANDMARKS.kgCrate);
  buildCrate(VILLAGE_LANDMARKS.hgCrates, true);
  buildCrate(VILLAGE_LANDMARKS.boCrate);

  // 7. South-east woodpile / lean-to shed behind Closed Cottage.
  {
    const w = VILLAGE_LANDMARKS.seWoodpile;
    const x0 = w.x - 0.52;
    const x1 = w.x + 0.52;
    for (const pz of [w.z - 1.58, w.z + 1.58]) {
      addBox(0.14, 1.55, 0.14, x0, 0.775, pz, matWoodDark, { shadow: true, range: 38, extent: 2.8 });
      addBox(0.14, 1.28, 0.14, x1, 0.64, pz, matWoodDark, { shadow: true, range: 38, extent: 2.8 });
    }
    // Sloped lean-to shingle roof shedding water eastward.
    addBox(1.52, 0.10, 3.62, w.x, 1.46, w.z, makeShingleMat(3.62, 1.52, 0xbab4a4, true), { rz: -0.22, shadow: true, range: 40, extent: 3.8 });
    // Stacked firewood log ends.
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 7; col++) {
        const idx = row * 17 + col * 5;
        const lz = w.z - 1.26 + col * 0.42 + (hash(idx) - 0.5) * 0.06;
        const ly = 0.15 + row * 0.25;
        addMesh(new T.CylinderGeometry(0.12 + hash(idx + 3) * 0.025, 0.12, 0.88, 6),
          (row + col) % 2 ? matWoodMid : matWoodWorn, w.x, ly, lz, { rz: Math.PI * 0.5 });
      }
    }
    registerSolid(w.x, w.z, w.rx, w.rz, 'village_se_woodpile', 'village:se_woodpile', w.h, true);
  }

  // 8. Garden raised soil beds (timber frame + native tile_soil0 loam).
  for (const g of VILLAGE_GARDENS) {
    for (const bed of g.beds) {
      const bw = bed.rx * 2;
      const bd = bed.rz * 2;
      const bh = bed.h;
      const soilM = new T.MeshLambertMaterial({
        map: makePixelTex(T, soilImg, { wrap: true, repeatX: Math.max(0.6, bw / 2.4), repeatY: Math.max(0.6, bd / 2.4) }),
        color: 0x7e7266,
      });
      // Timber retaining sides.
      addBox(bw, bh, 0.10, bed.x, bh * 0.5, bed.z - bed.rz + 0.05, matWoodMid, { shadow: true, range: 36, extent: 2.2 });
      addBox(bw, bh, 0.10, bed.x, bh * 0.5, bed.z + bed.rz - 0.05, matWoodMid, { shadow: true, range: 36, extent: 2.2 });
      addBox(0.10, bh, bd - 0.2, bed.x - bed.rx + 0.05, bh * 0.5, bed.z, matWoodDark);
      addBox(0.10, bh, bd - 0.2, bed.x + bed.rx - 0.05, bh * 0.5, bed.z, matWoodDark);
      // Recessed dark soil bed fill.
      addBox(bw - 0.18, bh - 0.05, bd - 0.18, bed.x, (bh - 0.05) * 0.5, bed.z, soilM, { receive: true });
      // Corner stakes poking slightly above the rim.
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        addBox(0.08, bh + 0.12, 0.08, bed.x + sx * (bed.rx - 0.06), (bh + 0.12) * 0.5, bed.z + sz * (bed.rz - 0.06), matWoodDark);
      }
      registerSolid(bed.x, bed.z, bed.rx, bed.rz, bed.id, `village:${bed.id}`, bh, true);
    }
  }

  // 9. Broken timber/wattle fences & low mossy stone garden walls.
  let seed = 100;
  for (const f of VILLAGE_FENCES) {
    const x0 = Math.min(f.x0, f.x1) - f.halfThick;
    const x1 = Math.max(f.x0, f.x1) + f.halfThick;
    const z0 = Math.min(f.z0, f.z1) - f.halfThick;
    const z1 = Math.max(f.z0, f.z1) + f.halfThick;
    const cx = (x0 + x1) * 0.5;
    const cz = (z0 + z1) * 0.5;
    const rx = (x1 - x0) * 0.5;
    const rz = (z1 - z0) * 0.5;
    const horiz = Math.abs(f.x1 - f.x0) >= Math.abs(f.z1 - f.z0);
    const len = horiz ? Math.abs(f.x1 - f.x0) : Math.abs(f.z1 - f.z0);

    if (f.kind === 'stone_wall') {
      const w = horiz ? len + f.halfThick * 2 : f.halfThick * 2;
      const d = horiz ? f.halfThick * 2 : len + f.halfThick * 2;
      addBox(w, f.h, d, cx, f.h * 0.5, cz, makeWallStoneMat(len, f.h), {
        shadow: true,
        range: 42,
        extent: Math.max(w, d) + 0.6,
      });
      // Coping slab top + mossy patches.
      addBox(w + 0.06, 0.10, d + 0.06, cx, f.h + 0.03, cz, matStoneDark);
      const patchCount = Math.max(1, Math.floor(len / 2.2));
      for (let i = 0; i < patchCount; i++) {
        seed++;
        const t = (i + 0.35 + hash(seed) * 0.3) / patchCount;
        const px = horiz ? f.x0 + (f.x1 - f.x0) * t : f.x0;
        const pz = horiz ? f.z0 : f.z0 + (f.z1 - f.z0) * t;
        const pw = horiz ? 0.55 + hash(seed + 1) * 0.45 : w + 0.04;
        const pd = horiz ? d + 0.04 : 0.55 + hash(seed + 2) * 0.45;
        addBox(pw, 0.06, pd, px, f.h + 0.09, pz, matMossCap);
      }
    } else {
      // Wattle / broken split-rail timber fence.
      const posts = Math.max(2, Math.round(len / 1.45) + 1);
      for (let i = 0; i < posts; i++) {
        seed++;
        const t = i / (posts - 1);
        const px = f.x0 + (f.x1 - f.x0) * t;
        const pz = f.z0 + (f.z1 - f.z0) * t;
        const ph = f.h * (0.90 + hash(seed) * 0.18);
        addBox(0.14, ph, 0.14, px, ph * 0.5, pz, matWoodDark, {
          shadow: true,
          range: 36,
          extent: 1.8,
          rz: (hash(seed + 7) - 0.5) * 0.08,
        });
      }
      // Two weathered horizontal rails spanning the run.
      for (const ry of [0.34, 0.78]) {
        const rw = horiz ? len : 0.08;
        const rd = horiz ? 0.08 : len;
        addBox(rw, 0.09, rd, cx, ry, cz, ry > 0.5 ? matWoodWorn : matWoodMid);
      }
      // Vertical wattle pickets with occasional missing/broken gaps.
      const slats = Math.max(3, Math.floor(len / 0.34));
      for (let i = 1; i < slats; i++) {
        seed++;
        if (hash(seed) < 0.14) continue;
        const t = i / slats;
        const px = f.x0 + (f.x1 - f.x0) * t;
        const pz = f.z0 + (f.z1 - f.z0) * t;
        const sh = f.h * (0.64 + hash(seed + 11) * 0.28);
        addBox(0.06, sh, 0.06, px, sh * 0.5 + 0.04, pz, i % 3 === 0 ? matWoodDark : matWoodMid, {
          rz: (hash(seed + 19) - 0.5) * 0.10,
        });
      }
    }

    // Fence collider matches exact trimmed segment; reviewOverlap/reviewSize: false matches experiment_base.js
    // while segments remain strictly non-overlapping with every building/prop/fence.
    registerSolid(cx, cz, rx, rz, f.id, `village:fence:${f.id}`, f.h, false, false);
  }

  // Visual-only corner joints sealing the trimmed AABB corner gaps seamlessly.
  const stoneCorners = [
    [13.5, 5.5, 0.72], [23.5, 5.5, 0.72], [13.5, 13.0, 0.72], [23.5, 13.0, 0.72],
    [-10.0, -31.0, 0.76], [12.0, -31.0, 0.76],
  ];
  for (const [cx, cz, ch] of stoneCorners) {
    addBox(0.56, ch + 0.12, 0.56, cx, (ch + 0.12) * 0.5, cz, matStoneDark, { shadow: true, range: 38, extent: 1.5 });
    addBox(0.62, 0.10, 0.62, cx, ch + 0.14, cz, matMossCap);
  }
  const wattleCorners = [
    [-13.5, 12.5], [-13.5, 20.0], [-7.0, 20.0],
  ];
  for (const [cx, cz] of wattleCorners) {
    addBox(0.18, 1.18, 0.18, cx, 0.59, cz, matWoodDark);
  }

  return { roofMeshes, buildings };
}
