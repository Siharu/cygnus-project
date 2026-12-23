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
      [0.86, 0.08, 0.94, 0.19, 0.11, 'metal', 'round'], // north cylindrical vent cap
      [0.86, 0.75, 0.94, 0.86, 0.11, 'metal', 'round'], // south cylindrical vent cap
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
      [0.21, 0.60, 0.36, 0.76, 0.12, 'metal', 'round'],  // turbine roof vent (bottom-left)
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
    for (const [u0,v0,u1,v1,dh,kind,shape] of extras) {
      const y=.5+dh, mx=(u0+u1)/2-.5,mz=(v0+v1)/2-.5;
      if(shape==='round'){
        // The cap in the native roof sheet is circular, not a square block.
        const rx=(u1-u0)/2,rz=(v1-v0)/2;
        for(let i=0;i<12;i++){
          const a=i/12*Math.PI*2,b=(i+1)/12*Math.PI*2;
          const p=[mx+rx*Math.cos(a),y,mz+rz*Math.sin(a)];
          const q=[mx+rx*Math.cos(b),y,mz+rz*Math.sin(b)];
          pushTri([mx,y,mz],q,p,[0,1,0],[mx+.5,.5-mz],[q[0]+.5,.5-q[2]],[p[0]+.5,.5-p[2]]);
        }
        continue;
      }
      const bevel=kind==='metal'?Math.min(.006,(u1-u0)*.10,(v1-v0)*.10):0;
      const a=u0+bevel,b=u1-bevel,c=v0+bevel,d=v1-bevel;
      pushQuad([a-.5,y,d-.5],[b-.5,y,d-.5],[b-.5,y,c-.5],[a-.5,y,c-.5],
        [0,1,0],[a,1-d],[b,1-d],[b,1-c],[a,1-c]);
    }
  });

  // Native weathered material strips repeat in proportion to physical
  // facade length. Metal roof housings receive a small chamfer rather
  // than an untextured hard rectangular extrusion.
  function sideQuad(a,b,c,d,n,uLen,v0,v1) {
    pushQuad(a,b,c,d,n,[0,v0],[uLen,v0],[uLen,v1],[0,v1]);
  }
  function pushBoxSides(matIdx,kind){
    addGroup(matIdx,()=>{
      for(const [u0,v0,u1,v1,dh,k,shape] of extras){
        if(k!==kind)continue;
        const x0=u0-.5,x1=u1-.5,z0=v0-.5,z1=v1-.5,y0=.5,y1=.5+dh;
        if(shape==='round'){
          const mx=(x0+x1)/2,mz=(z0+z1)/2,rx=(x1-x0)/2,rz=(z1-z0)/2;
          for(let i=0;i<12;i++){
            const a=i/12*Math.PI*2,b=(i+1)/12*Math.PI*2;
            const p=[mx+rx*Math.cos(a),y0,mz+rz*Math.sin(a)],q=[mx+rx*Math.cos(b),y0,mz+rz*Math.sin(b)];
            const theta=(a+b)/2,n=[Math.cos(theta),0,Math.sin(theta)];
            pushQuad(q,p,[p[0],y1,p[2]],[q[0],y1,q[2]],n,[i/12,0],[(i+1)/12,0],[(i+1)/12,dh*7],[i/12,dh*7]);
          }
          continue;
        }
        const bevel=k==='metal'?Math.min(.006,(u1-u0)*.10,(v1-v0)*.10):0,dy=bevel?dh*.10:0;
        const y=y1-dy,ux=Math.max(.2,(u1-u0)*4),uz=Math.max(.2,(v1-v0)*4),vh=Math.max(.22,dh*7);
        const sides=[
          [[x0,y0,z1],[x1,y0,z1],[x1,y,z1],[x0,y,z1],[x1-bevel,y1,z1-bevel],[x0+bevel,y1,z1-bevel],[0,0,1],ux],
          [[x1,y0,z0],[x0,y0,z0],[x0,y,z0],[x1,y,z0],[x0+bevel,y1,z0+bevel],[x1-bevel,y1,z0+bevel],[0,0,-1],ux],
          [[x1,y0,z1],[x1,y0,z0],[x1,y,z0],[x1,y,z1],[x1-bevel,y1,z0+bevel],[x1-bevel,y1,z1-bevel],[1,0,0],uz],
          [[x0,y0,z0],[x0,y0,z1],[x0,y,z1],[x0,y,z0],[x0+bevel,y1,z1-bevel],[x0+bevel,y1,z0+bevel],[-1,0,0],uz]
        ];
        for(const [a,b,c,d,e,f,n,uLen] of sides){
          sideQuad(a,b,c,d,n,uLen,0,bevel?vh*.90:vh);
          if(bevel){
            const nn=new T.Vector3(n[0]*dy,bevel,n[2]*dy).normalize().toArray();
            sideQuad(d,c,e,f,nn,uLen,vh*.90,vh);
          }
        }
      }
    });
  }
  pushBoxSides(6,'metal');pushBoxSides(7,'concrete');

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

// Pull worn metal and concrete directly from each building's native
// orthographic sheets. Same pixel scale and palette as roof/facade art;
// no procedural noise or new generic color block. Texture sheets are
// shared once per type and repeat without stretching across long parapets.
const ROOF_SIDE_CROPS={
  shop:{metal:[105,45,21,25],concrete:[9,4,44,10]},
  apartment:{metal:[67,21,11,23],concrete:[5,3,44,10]},
  fuel:{metal:[131,16,18,19],concrete:[9,25,40,8]},
  office:{metal:[36,13,22,13],concrete:[5,4,52,9]},
};
function roofSideTexture(T,img,rect){
  const cv=document.createElement('canvas');cv.width=rect[2];cv.height=rect[3];
  const cx=cv.getContext('2d',{willReadFrequently:true});cx.imageSmoothingEnabled=false;
  // Missing source is handled by the existing asset loader; avoid holes in
  // a physical solid even when a native crop contains a transparent edge.
  cx.fillStyle='#4c4851';cx.fillRect(0,0,cv.width,cv.height);
  cx.drawImage(img,...rect,0,0,cv.width,cv.height);
  const t=new T.CanvasTexture(cv);t.magFilter=t.minFilter=T.NearestFilter;
  t.generateMipmaps=false;t.wrapS=t.wrapT=T.RepeatWrapping;return t;
}

/** Load six native city building turnaround sets and shared Lambert materials. */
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
        side: typeId==='ruin'||face === 'roof' && isGabled ? T.DoubleSide : T.FrontSide,
        fog: true,
      });
    }));
    const crops=ROOF_SIDE_CROPS[typeId];
    const rooftopMetalMat=new T.MeshLambertMaterial({color:crops?0xffffff:0x454950,
      map:crops?roofSideTexture(T,faceMats.roof.map.image,crops.metal):null,fog:true});
    const rooftopConcreteMat=new T.MeshLambertMaterial({color:crops?0xffffff:0x525156,
      map:crops?roofSideTexture(T,faceMats.front.map.image,crops.concrete):null,fog:true});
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
