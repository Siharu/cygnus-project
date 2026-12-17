// ===== A DIFFERENT SKY — MODULAR HYBRID 2D/3D CITY ARCHITECTURE =====
// Maps orthographic pixel-art building turnarounds (assets/game/architecture/<id>/{front,back,left,right,roof}.png)
// onto lightweight Three.js r128 3D shells with NearestFilter sampling and shared MeshLambertMaterial sets.
// Preserves exact city_layout.js / city_expand.js footprints, colliders, shadows, and lighting compatibility.

import { loadImage } from './safe_img.js';

export const ARCH_TYPES = {
  apartment: { district: 'H', hScale: 0.88, roof: 'flat' },
  shop:      { district: 'S', hScale: 0.80, roof: 'flat' },
  office:    { district: 'T', hScale: 0.94, roof: 'flat' },
  warehouse: { district: 'I', hScale: 0.72, roof: 'gable-z', eaveRatio: 70 / 92 },
  ruin:      { district: 'R', hScale: 0.68, roof: 'flat' },
  fuel:      { district: 'M', hScale: 0.62, roof: 'flat' },
  cottage:   { district: 'station', hScale: 0.68, roof: 'gable-x', eaveRatio: 45 / 69 },
};

// Map legacy isometric building sprite keys (city_layout.js / city_expand.js) -> 3D hybrid building types.
// Note: p23 (second relay mast at the head of the square) is intentionally omitted so the mast sprite stays intact.
export const SPRITE_TO_MODULAR = {
  // Residential (H)
  p4: 'apartment', p5: 'apartment', p7: 'apartment', p8: 'apartment',
  p12: 'apartment', p17: 'apartment', p26: 'apartment',
  // Shop row (S)
  p9: 'shop', p10: 'shop', p11: 'shop', p13: 'shop',
  p14: 'shop', p15: 'shop', p16: 'shop',
  // Tall concrete blocks (T)
  p1: 'office', p2: 'office', p3: 'office', p6: 'office', p18: 'office',
  // Industrial yard (I)
  p19: 'warehouse', p20: 'warehouse', p21: 'warehouse', p22: 'warehouse',
  p24: 'warehouse', p37: 'warehouse', p41: 'warehouse', p42: 'warehouse', p45: 'warehouse',
  // Collapsed ruins (R)
  p25: 'ruin', p27: 'ruin',
  // Seafront market & fuel stop (M)
  p40: 'fuel', p43: 'fuel', p44: 'fuel', p54: 'fuel',
};

export const FACE_NAMES = ['front', 'back', 'left', 'right', 'roof'];

export function resolveModularType(spriteKey) {
  return SPRITE_TO_MODULAR[spriteKey] || null;
}

/**
 * Build a unit (-0.5..+0.5) pitched-gable building BufferGeometry with 6 material groups
 * matching BoxGeometry order: [0:right, 1:left, 2:roof, 3:bottom, 4:front, 5:back].
 * - ridgeAxis 'z': gable triangles on front (+z) and back (-z), eaves on left/right (warehouse).
 * - ridgeAxis 'x': gable triangles on left (-x) and right (+x), eaves on front/back (cottage).
 */
export function buildGableGeometry(T, { eaveRatio = 0.76, ridgeAxis = 'z', overhang = 0.035 } = {}) {
  const pos = [];
  const norm = [];
  const uv = [];
  const groups = [];

  const y0 = -0.5;
  const yTop = 0.5;
  const yEave = y0 + eaveRatio;
  const rise = yTop - yEave;

  function addGroup(matIndex, fn) {
    const start = pos.length / 3;
    fn();
    const count = pos.length / 3 - start;
    if (count > 0) groups.push({ start, count, materialIndex: matIndex });
  }

  function pushTri(a, b, c, n, ua, ub, uc) {
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    norm.push(n[0], n[1], n[2], n[0], n[1], n[2], n[0], n[1], n[2]);
    uv.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]);
  }

  function pushQuad(bl, br, tr, tl, n, ubl, ubr, utr, utl) {
    pushTri(bl, br, tr, n, ubl, ubr, utr);
    pushTri(bl, tr, tl, n, ubl, utr, utl);
  }

  const ov = overhang;
  const dyOv = (rise / 0.5) * ov;
  const yEaveOv = yEave - dyOv;
  const nLen = Math.hypot(rise, 0.5);
  const nxSlope = rise / nLen;
  const nySlope = 0.5 / nLen;

  if (ridgeAxis === 'z') {
    // 0: right (+x) eave wall
    addGroup(0, () => {
      pushQuad(
        [0.5, y0, 0.5], [0.5, y0, -0.5], [0.5, yEave, -0.5], [0.5, yEave, 0.5],
        [1, 0, 0], [0, 0], [1, 0], [1, 1], [0, 1]
      );
    });
    // 1: left (-x) eave wall
    addGroup(1, () => {
      pushQuad(
        [-0.5, y0, -0.5], [-0.5, y0, 0.5], [-0.5, yEave, 0.5], [-0.5, yEave, -0.5],
        [-1, 0, 0], [0, 0], [1, 0], [1, 1], [0, 1]
      );
    });
    // 2: pitched roof (two slopes meeting at ridge x=0, y=yTop along Z)
    addGroup(2, () => {
      // Right slope (+x, +y)
      pushQuad(
        [0.5 + ov, yEaveOv, 0.5 + ov], [0.5 + ov, yEaveOv, -0.5 - ov],
        [0, yTop, -0.5 - ov], [0, yTop, 0.5 + ov],
        [nxSlope, nySlope, 0],
        [0, 1], [1, 1], [1, 0.5], [0, 0.5]
      );
      // Left slope (-x, +y)
      pushQuad(
        [-0.5 - ov, yEaveOv, -0.5 - ov], [-0.5 - ov, yEaveOv, 0.5 + ov],
        [0, yTop, 0.5 + ov], [0, yTop, -0.5 - ov],
        [-nxSlope, nySlope, 0],
        [1, 0], [0, 0], [0, 0.5], [1, 0.5]
      );
    });
    // 4: front (+z) gabled pentagon
    addGroup(4, () => {
      pushQuad(
        [-0.5, y0, 0.5], [0.5, y0, 0.5], [0.5, yEave, 0.5], [-0.5, yEave, 0.5],
        [0, 0, 1], [0, 0], [1, 0], [1, eaveRatio], [0, eaveRatio]
      );
      pushTri(
        [-0.5, yEave, 0.5], [0.5, yEave, 0.5], [0, yTop, 0.5],
        [0, 0, 1], [0, eaveRatio], [1, eaveRatio], [0.5, 1]
      );
    });
    // 5: back (-z) gabled pentagon
    addGroup(5, () => {
      pushQuad(
        [0.5, y0, -0.5], [-0.5, y0, -0.5], [-0.5, yEave, -0.5], [0.5, yEave, -0.5],
        [0, 0, -1], [0, 0], [1, 0], [1, eaveRatio], [0, eaveRatio]
      );
      pushTri(
        [0.5, yEave, -0.5], [-0.5, yEave, -0.5], [0, yTop, -0.5],
        [0, 0, -1], [0, eaveRatio], [1, eaveRatio], [0.5, 1]
      );
    });
  } else {
    // ridgeAxis === 'x' (gable triangles on left/right, eaves on front/back)
    // 0: right (+x) gabled pentagon
    addGroup(0, () => {
      pushQuad(
        [0.5, y0, 0.5], [0.5, y0, -0.5], [0.5, yEave, -0.5], [0.5, yEave, 0.5],
        [1, 0, 0], [0, 0], [1, 0], [1, eaveRatio], [0, eaveRatio]
      );
      pushTri(
        [0.5, yEave, 0.5], [0.5, yEave, -0.5], [0.5, yTop, 0],
        [1, 0, 0], [0, eaveRatio], [1, eaveRatio], [0.5, 1]
      );
    });
    // 1: left (-x) gabled pentagon
    addGroup(1, () => {
      pushQuad(
        [-0.5, y0, -0.5], [-0.5, y0, 0.5], [-0.5, yEave, 0.5], [-0.5, yEave, -0.5],
        [-1, 0, 0], [0, 0], [1, 0], [1, eaveRatio], [0, eaveRatio]
      );
      pushTri(
        [-0.5, yEave, -0.5], [-0.5, yEave, 0.5], [-0.5, yTop, 0],
        [-1, 0, 0], [0, eaveRatio], [1, eaveRatio], [0.5, 1]
      );
    });
    // 2: pitched roof (two slopes meeting at ridge z=0, y=yTop along X)
    addGroup(2, () => {
      // Front slope (+z, +y)
      pushQuad(
        [-0.5 - ov, yEaveOv, 0.5 + ov], [0.5 + ov, yEaveOv, 0.5 + ov],
        [0.5 + ov, yTop, 0], [-0.5 - ov, yTop, 0],
        [0, nySlope, nxSlope],
        [0, 0], [1, 0], [1, 0.5], [0, 0.5]
      );
      // Back slope (-z, +y)
      pushQuad(
        [0.5 + ov, yEaveOv, -0.5 - ov], [-0.5 - ov, yEaveOv, -0.5 - ov],
        [-0.5 - ov, yTop, 0], [0.5 + ov, yTop, 0],
        [0, nySlope, -nxSlope],
        [1, 1], [0, 1], [0, 0.5], [1, 0.5]
      );
    });
    // 4: front (+z) eave wall
    addGroup(4, () => {
      pushQuad(
        [-0.5, y0, 0.5], [0.5, y0, 0.5], [0.5, yEave, 0.5], [-0.5, yEave, 0.5],
        [0, 0, 1], [0, 0], [1, 0], [1, 1], [0, 1]
      );
    });
    // 5: back (-z) eave wall
    addGroup(5, () => {
      pushQuad(
        [0.5, y0, -0.5], [-0.5, y0, -0.5], [-0.5, yEave, -0.5], [0.5, yEave, -0.5],
        [0, 0, -1], [0, 0], [1, 0], [1, 1], [0, 1]
      );
    });
  }

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new T.Float32BufferAttribute(norm, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  for (const g of groups) geo.addGroup(g.start, g.count, g.materialIndex);
  return geo;
}

/**
 * Load all 6 city building turnaround face sets (30 PNGs) and build shared 6-face
 * MeshLambertMaterial arrays (1 material set per building type, NearestFilter pixel crispness).
 */
export async function loadModularArchitecture(T, baseUrl) {
  const cityTypes = ['apartment', 'shop', 'office', 'warehouse', 'ruin', 'fuel'];
  const matsByType = {};
  const bottomMat = new T.MeshLambertMaterial({ color: 0x101318, fog: true });

  await Promise.all(cityTypes.map(async typeId => {
    const faceMats = {};
    const isGabled = ARCH_TYPES[typeId]?.roof !== 'flat';
    await Promise.all(FACE_NAMES.map(async face => {
      const src = baseUrl(`game/architecture/${typeId}/${face}.png`);
      const img = await loadImage(src, { label: `arch_${typeId}_${face}`, w: 128, h: 128 });
      const tex = new T.Texture(img);
      tex.magFilter = T.NearestFilter;
      tex.minFilter = T.NearestFilter;
      tex.generateMipmaps = false;
      tex.needsUpdate = true;
      faceMats[face] = new T.MeshLambertMaterial({
        map: tex,
        alphaTest: 0.45,
        transparent: false,
        side: face === 'roof' && isGabled ? T.DoubleSide : T.FrontSide,
        fog: true,
      });
    }));
    // Three.js BoxGeometry material order: [+x (right), -x (left), +y (roof), -y (bottom), +z (front), -z (back)]
    matsByType[typeId] = [
      faceMats.right,
      faceMats.left,
      faceMats.roof,
      bottomMat,
      faceMats.front,
      faceMats.back,
    ];
  }));

  const unitBox = new T.BoxGeometry(1, 1, 1);
  const geomByType = {};
  for (const typeId of cityTypes) {
    const cfg = ARCH_TYPES[typeId];
    if (cfg?.roof === 'gable-z') {
      geomByType[typeId] = buildGableGeometry(T, { eaveRatio: cfg.eaveRatio, ridgeAxis: 'z' });
    } else if (cfg?.roof === 'gable-x') {
      geomByType[typeId] = buildGableGeometry(T, { eaveRatio: cfg.eaveRatio, ridgeAxis: 'x' });
    } else {
      geomByType[typeId] = unitBox;
    }
  }

  /**
   * Create a 3D hybrid building mesh occupying footprint (a x b) at world (wx, wz).
   * When flip is true, rotates 90 deg around Y so the front facade faces +x instead of +z.
   */
  function createBuilding(typeId, { wx, wz, a, b, h, flip = false }) {
    const mats = matsByType[typeId];
    if (!mats) return null;
    const cfg = ARCH_TYPES[typeId] || { hScale: 0.85 };
    const bh = Math.max(3.2, h * cfg.hScale);
    const sx = flip ? b : a;
    const sz = flip ? a : b;

    const mesh = new T.Mesh(geomByType[typeId] || unitBox, mats);
    mesh.scale.set(sx * 0.96, bh, sz * 0.96);
    mesh.position.set(wx, bh * 0.5, wz);
    if (flip) mesh.rotation.y = Math.PI * 0.5;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.userData = { modularType: typeId, wx, wz, a, b, h: bh };
    return mesh;
  }

  return { types: cityTypes, createBuilding };
}

/**
 * Build a single merged 3D mesh of sagging catenary power lines connecting utility poles (p61),
 * plus short service drops to nearby buildings and a few snapped/dangling post-collapse ends.
 * Uses thin 4-sided tubes (1 draw call total) so lines stay crisp at any resolution and fog depth.
 */
export function buildUtilityWires(T, poles, { ox = 0, oz = 0, buildings = [] } = {}) {
  if (!poles || poles.length === 0) return null;

  const pos = [];
  const norm = [];
  const indices = [];
  let vOff = 0;

  function addCatenaryTube(p0, p1, sag, radius = 0.042, segs = 14) {
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const x = p0.x + (p1.x - p0.x) * t;
      const z = p0.z + (p1.z - p0.z) * t;
      const y = p0.y + (p1.y - p0.y) * t - 4 * sag * t * (1 - t);
      pts.push(new T.Vector3(x, y, z));
    }
    addPolylineTube(pts, radius);
  }

  function addSnappedWire(p0, dirX, dirZ, dropLen = 3.8, radius = 0.036, segs = 8) {
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const sway = Math.sin(t * Math.PI * 0.85) * 0.45;
      const x = p0.x + dirX * (t * 0.9 + sway * 0.35);
      const z = p0.z + dirZ * (t * 0.9 + sway * 0.35);
      const y = p0.y - dropLen * (t * t * 0.65 + t * 0.35);
      pts.push(new T.Vector3(x, y, z));
    }
    addPolylineTube(pts, radius);
  }

  function addPolylineTube(pts, radius) {
    const sides = 4;
    const up = new T.Vector3(0, 1, 0);
    const alt = new T.Vector3(1, 0, 0);
    const tangent = new T.Vector3();
    const sideA = new T.Vector3();
    const sideB = new T.Vector3();

    for (let i = 0; i < pts.length; i++) {
      if (i === 0) tangent.subVectors(pts[1], pts[0]);
      else if (i === pts.length - 1) tangent.subVectors(pts[i], pts[i - 1]);
      else tangent.subVectors(pts[i + 1], pts[i - 1]);
      tangent.normalize();

      const ref = Math.abs(tangent.y) > 0.92 ? alt : up;
      sideA.crossVectors(tangent, ref).normalize();
      sideB.crossVectors(tangent, sideA).normalize();

      for (let s = 0; s < sides; s++) {
        const ang = (s / sides) * Math.PI * 2;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        const nx = sideA.x * ca + sideB.x * sa;
        const ny = sideA.y * ca + sideB.y * sa;
        const nz = sideA.z * ca + sideB.z * sa;
        pos.push(pts[i].x + nx * radius, pts[i].y + ny * radius, pts[i].z + nz * radius);
        norm.push(nx, ny, nz);
      }
    }

    for (let i = 0; i < pts.length - 1; i++) {
      const a0 = vOff + i * sides;
      const b0 = vOff + (i + 1) * sides;
      for (let s = 0; s < sides; s++) {
        const sn = (s + 1) % sides;
        indices.push(a0 + s, b0 + s, b0 + sn);
        indices.push(a0 + s, b0 + sn, a0 + sn);
      }
    }
    vOff += pts.length * sides;
  }

  // Insulator anchor helper matching p61 sprite crossarms (upper ~8.3m, lower ~6.9m)
  // Crossarm in p61 art extends roughly along (+0.55, -0.35) / (-0.45, +0.25) in world XZ
  function armPoint(pole, tier, side) {
    const y = tier === 0 ? 8.35 : 6.95;
    const off = side === 0 ? [-0.42, 0.24] : side === 1 ? [0.18, -0.10] : [0.72, -0.42];
    return new T.Vector3(ox + pole.x + off[0], y, oz + pole.z + off[1]);
  }

  // Connect poles in chain order by X so cross-street poles link cleanly without crossing back
  const sorted = [...poles].sort((a, b) => a.x - b.x || a.z - b.z);
  const connected = new Set();

  for (let i = 0; i < sorted.length; i++) {
    const a = sorted[i];
    // Connect to next pole along the street if within 42m
    if (i + 1 < sorted.length) {
      const b = sorted[i + 1];
      const dist = Math.hypot(b.x - a.x, b.z - a.z);
      if (dist > 2 && dist <= 42) {
        const sagBase = Math.min(2.6, Math.max(0.85, dist * 0.062));
        // Upper crossarm: 2 parallel lines
        addCatenaryTube(armPoint(a, 0, 0), armPoint(b, 0, 0), sagBase, 0.044);
        addCatenaryTube(armPoint(a, 0, 2), armPoint(b, 0, 2), sagBase * 1.06, 0.044);
        // Lower crossarm: 1 sagging line (slightly looser)
        addCatenaryTube(armPoint(a, 1, 1), armPoint(b, 1, 1), sagBase * 1.28, 0.038);
        connected.add(i);
        connected.add(i + 1);
      }
    }

    // Service drop to nearest nearby building within 18m (connects poles into the streetscape)
    let bestB = null, bestD = 18;
    for (const bld of buildings) {
      const d = Math.hypot(bld.x - a.x, bld.z - a.z);
      if (d > 4 && d < bestD) { bestD = d; bestB = bld; }
    }
    if (bestB) {
      const dx = bestB.x - a.x, dz = bestB.z - a.z;
      const len = Math.hypot(dx, dz) || 1;
      const edgeX = bestB.x - (dx / len) * Math.min(bestB.a * 0.45, len * 0.4);
      const edgeZ = bestB.z - (dz / len) * Math.min(bestB.b * 0.45, len * 0.4);
      const roofY = Math.min(7.2, Math.max(4.4, (bestB.h || 6) * 0.72));
      addCatenaryTube(
        armPoint(a, 1, 2),
        new T.Vector3(ox + edgeX, roofY, oz + edgeZ),
        Math.min(1.4, bestD * 0.055),
        0.032,
        10
      );
    }

    // One snapped/dangling wire on alternate poles for lived-in post-collapse wear
    if (i % 2 === 1) {
      addSnappedWire(armPoint(a, 1, 0), -0.7, 0.55, 4.1, 0.034);
    }
  }

  if (pos.length === 0) return null;
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new T.Float32BufferAttribute(norm, 3));
  geo.setIndex(indices);
  const mat = new T.MeshLambertMaterial({ color: 0x1b2028, fog: true });
  const mesh = new T.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.userData = { utilityWires: true };
  return mesh;
}
