// ===== A DIFFERENT SKY — MODULAR HYBRID 2D/3D CITY ARCHITECTURE =====
// Maps orthographic pixel-art building turnarounds (assets/game/architecture/<id>/{front,back,left,right,roof}.png)
// onto lightweight Three.js r128 3D shells with NearestFilter sampling and shared MeshLambertMaterial sets.
// Preserves exact city_layout.js / city_expand.js footprints, colliders, shadows, and lighting compatibility.

import { loadImage } from './safe_img.js';

export const ARCH_TYPES = {
  apartment: { district: 'H', hScale: 0.88 },
  shop:      { district: 'S', hScale: 0.80 },
  office:    { district: 'T', hScale: 0.94 },
  warehouse: { district: 'I', hScale: 0.72 },
  ruin:      { district: 'R', hScale: 0.68 },
  fuel:      { district: 'M', hScale: 0.62 },
  cottage:   { district: 'station', hScale: 0.68 },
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
 * Load all 6 city building turnaround face sets (30 PNGs) and build shared 6-face
 * MeshLambertMaterial arrays (1 material set per building type, NearestFilter pixel crispness).
 */
export async function loadModularArchitecture(T, baseUrl) {
  const cityTypes = ['apartment', 'shop', 'office', 'warehouse', 'ruin', 'fuel'];
  const matsByType = {};
  const bottomMat = new T.MeshLambertMaterial({ color: 0x101318, fog: true });

  await Promise.all(cityTypes.map(async typeId => {
    const faceMats = {};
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

    const mesh = new T.Mesh(unitBox, mats);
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
