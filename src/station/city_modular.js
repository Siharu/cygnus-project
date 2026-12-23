// ===== A DIFFERENT SKY — MODULAR HYBRID 2D/3D CITY ARCHITECTURE =====
// Maps orthographic pixel-art building turnarounds (assets/game/architecture/<id>/{front,back,left,right,roof}.png)
// onto lightweight Three.js r128 3D shells with NearestFilter sampling and shared MeshLambertMaterial sets.
// Preserves exact city_layout.js / city_expand.js footprints, colliders, shadows, and lighting compatibility.

import { loadImage } from './safe_img.js';
import { tagStaticShadow } from '../env/shadow_casters.js';
import { CAT } from './city_catalog.js';
import { HEIGHT } from './city_layout.js';
import {wireClearsLots,serviceWallPoint} from './city_clearance.js';

export const ARCH_TYPES = {
  apartment: { district: 'H', w: 7.4,  d: 4.8, h: 10.2, roof: 'flat' },
  shop:      { district: 'S', w: 8.0,  d: 4.8, h: 6.6,  roof: 'flat' },
  office:    { district: 'T', w: 10.6, d: 7.2, h: 9.6,  roof: 'flat' },
  warehouse: { district: 'I', w: 8.4,  d: 6.2, h: 6.8,  roof: 'gable-z', eaveRatio: 141 / 170 },
  ruin:      { district: 'R', w: 7.4,  d: 5.6, h: 6.6,  roof: 'flat' },
  fuel:      { district: 'M', w: 7.2,  d: 4.4, h: 4.8,  roof: 'flat' },
  cottage:   { district: 'station', w: 7.6, d: 5.4, h: 5.8, roof: 'gable-x', eaveRatio: 0.66 },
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

// Physical footprints shared by renderer and district placement.
export function cityBuildingFootprint(k, flip = false, forceSprite = false) {
  const m = CAT[k], unit = HEIGHT[k] / m.h, mod = !forceSprite && ARCH_TYPES[resolveModularType(k)];
  let a = mod ? mod.w : m.a * m.W * unit, b = mod ? mod.d : m.b * m.W * unit;
  if (flip) [a, b] = [b, a];
  return { a, b, h: mod ? mod.h : m.H * unit };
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

// Normalized [u0, v0, u1, v1, h, matKind] rooftop extrusions matching each flat roof.png
// u: left->right (0..1), v: top->bottom of PNG (0..1), h: height as fraction of building unit height
const ROOF_DETAILS = {
  shop: {
    parapet: { t: 0.045, h: 0.045 },
    boxes: [
      [0.55, 0.39, 0.83, 0.72, 0.13, 'metal'], // main HVAC louver unit
      [0.71, 0.22, 0.79, 0.40, 0.075, 'metal'], // exhaust duct behind HVAC
      [0.86, 0.08, 0.94, 0.19, 0.11, 'metal'], // north cylindrical vent cap
      [0.86, 0.75, 0.94, 0.86, 0.11, 'metal'], // south cylindrical vent cap
      [0.885, 0.18, 0.915, 0.76, 0.055, 'metal'], // connecting roof pipe
    ],
  },
  apartment: {
    parapet: { t: 0.05, h: 0.04 },
    boxes: [
      [0.49, 0.16, 0.80, 0.45, 0.11, 'metal'], // rooftop AC fan housing
      [0.68, 0.72, 0.81, 0.86, 0.085, 'metal'], // electrical junction box
      [0.86, 0.33, 0.92, 0.80, 0.05, 'metal'], // conduit pipe along right parapet
    ],
  },
  fuel: {
    parapet: { t: 0.06, h: 0.055 },
    boxes: [
      [0.59, 0.13, 0.84, 0.39, 0.14, 'metal'],  // rooftop HVAC unit (top-right)
      [0.21, 0.60, 0.36, 0.76, 0.12, 'metal'],  // turbine roof vent (bottom-left)
      [0.35, 0.66, 0.64, 0.70, 0.045, 'metal'], // horizontal vent pipe
      [0.61, 0.38, 0.64, 0.68, 0.045, 'metal'], // vertical pipe leg to HVAC
    ],
  },
  ruin: {
    parapet: { t: 0.06, h: 0.045 },
    boxes: [],
  },
  office: {
    parapet: { t: 0.035, h: 0.035 },
    boxes: [
      [0.05, 0.10, 0.30, 0.38, 0.055, 'concrete'], // stepped roof slab NW
      [0.52, 0.10, 0.84, 0.50, 0.065, 'concrete'], // stepped roof penthouse NE
      [0.14, 0.50, 0.44, 0.82, 0.05, 'concrete'], // stepped roof block SW
    ],
  },
};

/**
 * Build a unit (-0.5..+0.5) flat-roof building BufferGeometry with extruded 3D parapet walls
 * and UV-matched 3D rooftop equipment (HVAC units, vents, ducts, pipes).
 * Material groups: [0:right, 1:left, 2:roof, 3:bottom, 4:front, 5:back, 6:rooftopMetal, 7:rooftopConcrete].
 */
export function buildFlatRoofGeometry(T, detailCfg) {
  const pos = [];
  const norm = [];
  const uv = [];
  const groups = [];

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

  // Base 5 visible faces of the building box
  // 0: right (+x)
  addGroup(0, () => pushQuad([0.5, -0.5, 0.5], [0.5, -0.5, -0.5], [0.5, 0.5, -0.5], [0.5, 0.5, 0.5], [1, 0, 0], [0, 0], [1, 0], [1, 1], [0, 1]));
  // 1: left (-x)
  addGroup(1, () => pushQuad([-0.5, -0.5, -0.5], [-0.5, -0.5, 0.5], [-0.5, 0.5, 0.5], [-0.5, 0.5, -0.5], [-1, 0, 0], [0, 0], [1, 0], [1, 1], [0, 1]));
  // 4: front (+z)
  addGroup(4, () => pushQuad([-0.5, -0.5, 0.5], [0.5, -0.5, 0.5], [0.5, 0.5, 0.5], [-0.5, 0.5, 0.5], [0, 0, 1], [0, 0], [1, 0], [1, 1], [0, 1]));
  // 5: back (-z)
  addGroup(5, () => pushQuad([0.5, -0.5, -0.5], [-0.5, -0.5, -0.5], [-0.5, 0.5, -0.5], [0.5, 0.5, -0.5], [0, 0, -1], [0, 0], [1, 0], [1, 1], [0, 1]));

  // Collect all raised rooftop volumes (parapet edges + rooftop boxes)
  const extras = [];
  if (detailCfg?.parapet) {
    const { t, h } = detailCfg.parapet;
    extras.push([0, 0, 1, t, h, 'concrete']);         // north parapet
    extras.push([0, 1 - t, 1, 1, h, 'concrete']);     // south parapet
    extras.push([0, t, t, 1 - t, h, 'concrete']);     // west parapet
    extras.push([1 - t, t, 1, 1 - t, h, 'concrete']); // east parapet
  }
  for (const b of detailCfg?.boxes || []) extras.push(b);

  // 2: main roof deck + UV-matched top caps of every extruded parapet & rooftop unit
  addGroup(2, () => {
    // Base flat roof surface (y = 0.5)
    pushQuad([-0.5, 0.5, 0.5], [0.5, 0.5, 0.5], [0.5, 0.5, -0.5], [-0.5, 0.5, -0.5], [0, 1, 0], [0, 0], [1, 0], [1, 1], [0, 1]);
    // Raised top faces using exact roof.png UVs so pixel-art louvers/fans/parapet tops align 1:1
    for (const [u0, v0, u1, v1, dh] of extras) {
      const x0 = u0 - 0.5, x1 = u1 - 0.5, z0 = v0 - 0.5, z1 = v1 - 0.5, y = 0.5 + dh;
      pushQuad(
        [x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0],
        [0, 1, 0],
        [u0, 1 - v1], [u1, 1 - v1], [u1, 1 - v0], [u0, 1 - v0]
      );
    }
  });

  // 6 & 7: extruded vertical sides for rooftop metal units (6) and concrete parapets (7)
  function pushBoxSides(matIdx, kind) {
    addGroup(matIdx, () => {
      for (const [u0, v0, u1, v1, dh, k] of extras) {
        if (k !== kind) continue;
        const x0 = u0 - 0.5, x1 = u1 - 0.5, z0 = v0 - 0.5, z1 = v1 - 0.5;
        const y0 = 0.5, y1 = 0.5 + dh;
        // +z side
        pushQuad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], [0, 0], [1, 0], [1, 1], [0, 1]);
        // -z side
        pushQuad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], [0, 0], [1, 0], [1, 1], [0, 1]);
        // +x side
        pushQuad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], [0, 0], [1, 0], [1, 1], [0, 1]);
        // -x side
        pushQuad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], [0, 0], [1, 0], [1, 1], [0, 1]);
      }
    });
  }
  pushBoxSides(6, 'metal');
  pushBoxSides(7, 'concrete');

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new T.Float32BufferAttribute(norm, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  for (const g of groups) geo.addGroup(g.start, g.count, g.materialIndex);
  return geo;
}

// Collapsed masonry uses its actual unequal wall heights. The old rectangular
// roof and intact parapet spanned alpha-cut-out walls and appeared to hover.
// Preserve a genuinely supported rear-left remnant and lay the fallen roof
// fragments on the interior floor. Material group 2 is only the overhead deck
// (the rain/roof atlas consumes this group); group 8 is low fallen debris.
export function buildRuinGeometry(T, faceHeights={right:116,left:173,front:176,back:175}) {
  const pos=[],norm=[],uv=[],groups=[];
  const y0=-.5, maxH=Math.max(...Object.values(faceHeights));
  const wallTop=face=>y0+Math.min(1,faceHeights[face]/maxH);
  function group(materialIndex,fn) { const start=pos.length/3;fn();if(pos.length/3>start)groups.push({start,count:pos.length/3-start,materialIndex}); }
  function tri(a,b,c,n,ua,ub,uc) {pos.push(...a,...b,...c);norm.push(...n,...n,...n);uv.push(...ua,...ub,...uc);}
  function quad(a,b,c,d,n,ua=[0,0],ub=[1,0],uc=[1,1],ud=[0,1]) {tri(a,b,c,n,ua,ub,uc);tri(a,c,d,n,ua,uc,ud);}
  group(0,()=>quad([.5,y0,.5],[.5,y0,-.5],[.5,wallTop('right'),-.5],[.5,wallTop('right'),.5],[1,0,0]));
  group(1,()=>quad([-.5,y0,-.5],[-.5,y0,.5],[-.5,wallTop('left'),.5],[-.5,wallTop('left'),-.5],[-1,0,0]));
  group(4,()=>quad([-.5,y0,.5],[.5,y0,.5],[.5,wallTop('front'),.5],[-.5,wallTop('front'),.5],[0,0,1]));
  group(5,()=>quad([.5,y0,-.5],[-.5,y0,-.5],[-.5,wallTop('back'),-.5],[.5,wallTop('back'),-.5],[0,0,-1]));
  // Only the high west/back walls retain this jagged concrete remnant.
  const rim=[[-.5,-.5],[-.5,.015],[-.38,-.035],[-.33,-.14],[-.23,-.105],[-.25,-.23],[-.10,-.27],[-.15,-.39],[-.04,-.5]];
  const deckY=.443, underside=.405;
  const uvRoof=p=>[p[0]+.5,.5-p[1]];
  const points=rim.map(p=>new T.Vector2(p[0],p[1]));
  const faces=T.ShapeUtils.triangulateShape(points,[]);
  group(2,()=>{
    for(const ids of faces){
      const [a,b,c]=ids.map(i=>rim[i]),area=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);
      const verts=area<0?[a,b,c]:[a,c,b];
      tri(...verts.map(p=>[p[0],deckY,p[1]]),[0,1,0],...verts.map(uvRoof));
    }
  });
  group(7,()=>{
    // Fractured thickness and underside prevent a floating single plane;
    // walls conceal the two supported outer edges.
    for(let i=0;i<rim.length;i++){
      const a=rim[i],b=rim[(i+1)%rim.length],dx=b[0]-a[0],dz=b[1]-a[1],d=Math.hypot(dx,dz)||1;
      quad([a[0],underside,a[1]],[b[0],underside,b[1]],[b[0],deckY,b[1]],[a[0],deckY,a[1]],[-dz/d,0,dx/d]);
    }
    for(const ids of faces){
      const [a,b,c]=ids.map(i=>rim[i]),area=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);
      const verts=area>0?[a,b,c]:[a,c,b];
      tri(...verts.map(p=>[p[0],underside,p[1]]),[0,-1,0],...verts.map(uvRoof));
    }
  });
  group(8,()=>quad([-.49,-.466,.49],[.49,-.466,.49],[.49,-.466,-.49],[-.49,-.466,-.49],[0,1,0]));
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(norm,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  for(const a of groups)g.addGroup(a.start,a.count,a.materialIndex);
  return g;
}

/**
 * Load all 6 city building turnaround face sets (30 PNGs) and build shared 6-face
 * MeshLambertMaterial arrays (1 material set per building type, NearestFilter pixel crispness).
 */
export async function loadModularArchitecture(T, baseUrl) {
  const cityTypes = ['apartment', 'shop', 'office', 'warehouse', 'ruin', 'fuel'];
  const matsByType = {};
  const bottomMat = new T.MeshLambertMaterial({ color: 0x101318, fog: true });
  const rooftopMetalMat = new T.MeshLambertMaterial({ color: 0x454950, fog: true });
  const rooftopConcreteMat = new T.MeshLambertMaterial({ color: 0x525156, fog: true });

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
        side: typeId==='ruin'||face === 'roof' && isGabled ? T.DoubleSide : T.FrontSide,
        fog: true,
      });
    }));
    // Material order: [0:+x(right), 1:-x(left), 2:+y(roof), 3:-y(bottom), 4:+z(front), 5:-z(back), 6:roofMetal, 7:roofConcrete]
    matsByType[typeId] = [
      faceMats.right,
      faceMats.left,
      faceMats.roof,
      bottomMat,
      faceMats.front,
      faceMats.back,
      rooftopMetalMat,
      rooftopConcreteMat,
      faceMats.roof, // group 8 is fallen roof art, never an overhead shelter
    ];
  }));

  const unitBox = new T.BoxGeometry(1, 1, 1);
  const geomByType = {};
  for (const typeId of cityTypes) {
    const cfg = ARCH_TYPES[typeId];
    if (typeId==='ruin') {
      const m=matsByType[typeId];
      geomByType[typeId]=buildRuinGeometry(T,{right:m[0].map.image.height,left:m[1].map.image.height,front:m[4].map.image.height,back:m[5].map.image.height});
    } else if (cfg?.roof === 'gable-z') {
      geomByType[typeId] = buildGableGeometry(T, { eaveRatio: cfg.eaveRatio, ridgeAxis: 'z' });
    } else if (cfg?.roof === 'gable-x') {
      geomByType[typeId] = buildGableGeometry(T, { eaveRatio: cfg.eaveRatio, ridgeAxis: 'x' });
    } else if (ROOF_DETAILS[typeId]) {
      geomByType[typeId] = buildFlatRoofGeometry(T, ROOF_DETAILS[typeId]);
    } else {
      geomByType[typeId] = unitBox;
    }
  }

  function getDimensions(typeId) {
    const cfg = ARCH_TYPES[typeId];
    return cfg ? { w: cfg.w, d: cfg.d, h: cfg.h } : { w: 7.5, d: 5.0, h: 7.0 };
  }

  /**
   * Create a 3D hybrid building mesh occupying footprint (a x b) at world (wx, wz).
   * When flip is true, rotates 90 deg around Y so the front facade faces +x instead of +z.
   */
  function createBuilding(typeId, { wx, wz, a, b, h, flip = false }) {
    const mats = matsByType[typeId];
    if (!mats) return null;
    const nat = getDimensions(typeId);
    const bh = h || nat.h;
    const sx = flip ? b : a;
    const sz = flip ? a : b;

    const mesh = new T.Mesh(geomByType[typeId] || unitBox, mats);
    mesh.scale.set(sx * 0.98, bh, sz * 0.98);
    mesh.position.set(wx, bh * 0.5, wz);
    if (flip) mesh.rotation.y = Math.PI * 0.5;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.userData = { modularType: typeId, wx, wz, a, b, h: bh };
    tagStaticShadow(mesh,{solid:true,range:48,extent:Math.max(a,b)});
    return mesh;
  }

  return { types: cityTypes, getDimensions, createBuilding };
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
  const worldLots=buildings.map(b=>({...b,x:ox+b.x,z:oz+b.z}));
  const safeWire=(a,b,sag,radius,segs,omit=null)=>{
    if(!wireClearsLots(a,b,sag,worldLots,omit))return false;
    addCatenaryTube(a,b,sag,radius,segs);return true;
  };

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
        const links=[
          safeWire(armPoint(a, 0, 0), armPoint(b, 0, 0), sagBase, 0.044),
          safeWire(armPoint(a, 0, 2), armPoint(b, 0, 2), sagBase * 1.06, 0.044),
          safeWire(armPoint(a, 1, 1), armPoint(b, 1, 1), sagBase * 1.28, 0.038)
        ];
        if(links.some(Boolean)){connected.add(i);connected.add(i + 1);}
      }
    }

    // Service drop to nearest nearby building within 18m (connects poles into the streetscape)
    let bestB = null, bestD = 18;
    for (const bld of buildings) {
      const d = Math.hypot(bld.x - a.x, bld.z - a.z);
      if (d > 4 && d < bestD) { bestD = d; bestB = bld; }
    }
    if (bestB) {
      const end=serviceWallPoint(a,bestB);
      if(end)safeWire(armPoint(a,1,2),new T.Vector3(ox+end.x,end.y,oz+end.z),
        Math.min(1.4,bestD*.055),.032,10,worldLots[buildings.indexOf(bestB)]);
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
