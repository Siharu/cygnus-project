// Approved V2 village turnaround art, fitted as actual horizontal-wall and
// pitched-roof 3D bodies. The six types share the native hybrid architecture
// material-group contract, receiver pass, alpha test and shadow registration.
// No camera-facing cards and no baked full-building roof on an eave wall.

import { buildGableGeometry } from './city_modular.js';
import { tagStaticShadow } from '../env/shadow_casters.js';
import { loadImage } from './safe_img.js';

export const VILLAGE_V2_STYLES = Object.freeze({
  farmhouse: Object.freeze({ ridgeAxis: 'x', eaveRatio: .69, chimney: true }),
  barn: Object.freeze({ ridgeAxis: 'x', eaveRatio: .70 }),
  village_store: Object.freeze({ ridgeAxis: 'z', eaveRatio: .73, canopy: 'awning' }),
  schoolhouse: Object.freeze({ ridgeAxis: 'x', eaveRatio: .65, chimney: true, canopy: 'school' }),
  carpenter: Object.freeze({ ridgeAxis: 'x', eaveRatio: .71 }),
  pump_house: Object.freeze({ ridgeAxis: 'x', eaveRatio: .66, canopy: 'pump', vent: true }),
});
const BODY_FACES = ['right', 'left', 'roof', 'front', 'back', 'fascia'];
const OVERHANG = .025;
export function isV2VillageStyle(style) {
  return Object.prototype.hasOwnProperty.call(VILLAGE_V2_STYLES, style);
}
export function villageV2FacePath(style, face) {
  if (!isV2VillageStyle(style)) return null;
  if (!BODY_FACES.includes(face) && !(face === 'chimney' && VILLAGE_V2_STYLES[style].chimney)) return null;
  return new URL(`../../assets/game/village_architecture/${style}/${face}.png`, import.meta.url).href;
}

function paintedTexture(T, image) {
  const texture = new T.Texture(image);
  texture.magFilter = T.NearestFilter;
  texture.minFilter = T.NearestFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

// All six archetypes are cached by the zone builder, each face loaded once.
export async function loadV2VillageBuildingAssets(T, { readImage = loadImage } = {}) {
  const textures = {};
  await Promise.all(Object.entries(VILLAGE_V2_STYLES).map(async ([style, spec]) => {
    const faces = spec.chimney ? [...BODY_FACES, 'chimney'] : BODY_FACES;
    textures[style] = Object.fromEntries(await Promise.all(faces.map(async face => [
      face, paintedTexture(T, await readImage(villageV2FacePath(style, face), {
        label: `village_v2_${style}_${face}`, required: true,
      })),
    ])));
  }));
  return { textures, geometries: new Map(), materials: new Map() };
}

// Assemble the body, thin eaves and actual raised roof details into ONE mesh,
// preserving one draw group per used material. Group 2 is always the real
// downward-rain-blocking roof surface that bakeRoofs already rasterizes.
function geometryAssembler(T) {
  const byMaterial = new Map();
  function append(geometry, { materials = null, uvRect = null } = {}) {
    const p = geometry.attributes.position;
    const n = geometry.attributes.normal;
    const uv = geometry.attributes.uv;
    const index = geometry.index;
    const groups = geometry.groups.length
      ? geometry.groups : [{ start: 0, count: index ? index.count : p.count, materialIndex: 0 }];
    for (const g of groups) {
      const mat = materials ? materials[g.materialIndex] ?? materials[0] : g.materialIndex;
      let bucket = byMaterial.get(mat);
      if (!bucket) { bucket = { p: [], n: [], uv: [] }; byMaterial.set(mat, bucket); }
      for (let k = g.start; k < g.start + g.count; k++) {
        const j = index ? index.getX(k) : k;
        bucket.p.push(p.getX(j), p.getY(j), p.getZ(j));
        bucket.n.push(n.getX(j), n.getY(j), n.getZ(j));
        const u = uv.getX(j), v = uv.getY(j);
        bucket.uv.push(uvRect ? uvRect[0] + u * uvRect[2] : u,
          uvRect ? uvRect[1] + v * uvRect[3] : v);
      }
    }
  }
  function finish() {
    const geom = new T.BufferGeometry();
    const p = [], n = [], uv = [];
    for (const [mat, bucket] of [...byMaterial].sort(([a], [b]) => a - b)) {
      geom.addGroup(p.length / 3, bucket.p.length / 3, mat);
      p.push(...bucket.p); n.push(...bucket.n); uv.push(...bucket.uv);
    }
    geom.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    geom.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
    geom.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geom.computeBoundingBox(); geom.computeBoundingSphere();
    return geom;
  }
  return { append, finish };
}

export function buildV2VillageGeometry(T, style, { w, d, h }) {
  const spec = VILLAGE_V2_STYLES[style];
  if (!spec) throw new Error(`Unknown village architecture: ${style}`);
  if (![w, d, h].every(v => Number.isFinite(v) && v > 0)) throw new Error('Invalid village building dimensions');
  const { append, finish } = geometryAssembler(T);
  const body = buildGableGeometry(T, { ...spec, overhang: OVERHANG });
  body.scale(w, h, d);
  body.translate(0, h * .5, 0);
  append(body);
  body.dispose();

  const rise = h * (1 - spec.eaveRatio), eave = h * spec.eaveRatio;
  const wx = w * (.5 + OVERHANG), dz = d * (.5 + OVERHANG);
  const edgeY = eave - rise * 2 * OVERHANG;
  const fascia = 6, dark = 8;
  // All decorative geometry sits in local building coordinates; a single
  // Y rotation at placement applies to roofs, pipes, porch and chimney.
  const box = (width, height, depth, x, y, z, material) => {
    const g = new T.BoxGeometry(width, height, depth);
    g.translate(x, y, z);
    append(g, { materials: [material] });
    g.dispose();
  };
  const beam = (a, b, height, depth, material = fascia) => {
    const A = new T.Vector3(...a), B = new T.Vector3(...b);
    const delta = B.clone().sub(A);
    const g = new T.BoxGeometry(delta.length(), height, depth);
    const quat = new T.Quaternion().setFromUnitVectors(new T.Vector3(1, 0, 0), delta.clone().normalize());
    g.applyQuaternion(quat);
    g.translate((A.x + B.x) * .5, (A.y + B.y) * .5, (A.z + B.z) * .5);
    append(g, { materials: [material] });
    g.dispose();
  };

  // Continuous physical eave fascia and sloped rake trim; the gable texture
  // eave line is under this edge rather than a pasted second roof plane.
  if (spec.ridgeAxis === 'x') {
    for (const z of [-dz, dz]) {
      beam([-wx, edgeY - .045, z], [wx, edgeY - .045, z], .10, .12);
    }
    for (const x of [-wx, wx]) {
      beam([x, edgeY - .04, -dz], [x, h - .035, 0], .095, .10);
      beam([x, h - .035, 0], [x, edgeY - .04, dz], .095, .10);
    }
  } else {
    for (const x of [-wx, wx]) {
      beam([x, edgeY - .045, -dz], [x, edgeY - .045, dz], .10, .12);
    }
    for (const z of [-dz, dz]) {
      beam([-wx, edgeY - .04, z], [0, h - .035, z], .095, .10);
      beam([0, h - .035, z], [wx, edgeY - .04, z], .095, .10);
    }
  }

  // Real brick chimney. Its paint is sampled from the original elevation;
  // the duplicated projected chimney was excluded from the roof UV texture.
  if (spec.chimney) {
    const X = w * .365, Z = -d * .24;
    const roofY = h - rise * Math.abs(Z) / (d * .5);
    const base = roofY - .16;
    const top = h + Math.min(.87, h * .14);
    const cw = style === 'schoolhouse' ? .62 : .54;
    box(cw, top - base, cw, X, (top + base) * .5, Z, 7);
    for (const s of [-1, 1]) {
      box(cw + .10, .105, .105, X, top + .035, Z + s * cw * .46, 7);
      box(.105, .105, cw - .09, X + s * cw * .46, top + .035, Z, 7);
    }
    box(cw * .72, .025, cw * .72, X, top - .022, Z, dark);
  }
  if (spec.vent) {
    box(.30, .20, .27, 0, h + .055, 0, dark);
    box(.39, .07, .36, 0, h + .18, 0, fascia);
  }

  // Over-door canopy on just the three approved art types that depict one.
  // All supports are cantilevered above 2m, outside the wall but over no
  // new ground obstruction. Ground collision stays exactly w × d.
  if (spec.canopy) {
    const front = d * .5;
    const project = Math.min(.48, d * .075);
    const frontEdge = front + project;
    const rearEdge = front - .025;
    const xCenter = spec.canopy === 'school' ? -w * .132 : spec.canopy === 'pump' ? -w * .16 : w * .04;
    const half = w * (spec.canopy === 'awning' ? .39 : spec.canopy === 'school' ? .155 : .235);
    const high = Math.max(2.34, eave - .08);
    const low = Math.max(2.10, high - (spec.canopy === 'awning' ? .26 : .42));
    const roofQuad = (a, b, c, d0) => {
      // CCW from above. Texture uses a small patch of the same actual roof
      // surface, avoiding another unrelated full-house paint on the porch.
      const positions = [...a, ...b, ...c, ...a, ...c, ...d0];
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute([0,0,1,0,1,1,0,0,1,1,0,1], 2));
      g.computeVertexNormals();
      append(g, { materials: [2], uvRect: [.10, .08, .52, .25] });
      g.dispose();
    };
    if (spec.canopy === 'awning') {
      roofQuad([xCenter-half,low,frontEdge], [xCenter+half,low,frontEdge],
        [xCenter+half,high,rearEdge], [xCenter-half,high,rearEdge]);
      beam([xCenter-half,low-.055,frontEdge], [xCenter+half,low-.055,frontEdge], .10, .09);
      for (const s of [-1,1]) beam([xCenter+s*half*.87, low-.14, rearEdge],
        [xCenter+s*half*.87, low-.055, frontEdge], .08, .09, dark);
    } else {
      roofQuad([xCenter-half,low,frontEdge], [xCenter,high,frontEdge],
        [xCenter,high,rearEdge], [xCenter-half,low,rearEdge]);
      roofQuad([xCenter,high,frontEdge], [xCenter+half,low,frontEdge],
        [xCenter+half,low,rearEdge], [xCenter,high,rearEdge]);
      for (const s of [-1, 1]) {
        beam([xCenter,high-.055,frontEdge], [xCenter+s*half,low-.055,frontEdge], .09, .11);
        beam([xCenter+s*half,low-.055,rearEdge], [xCenter+s*half,low-.055,frontEdge], .09, .09);
      }
    }
  }
  return finish();
}

export function buildV2VillageBuilding({ T, group, building, assets }) {
  const { style, id, w, d, h, x, z, rotY = 0, tint = 0xffffff } = building;
  const textures = assets?.textures?.[style];
  if (!textures) throw new Error(`Missing approved village V2 textures for ${style}`);
  const geoKey = [style, w, d, h].join(':');
  let geometry = assets.geometries.get(geoKey);
  if (!geometry) {
    geometry = buildV2VillageGeometry(T, style, { w, d, h });
    assets.geometries.set(geoKey, geometry);
  }
  const matKey = style + ':' + tint;
  let mats = assets.materials.get(matKey);
  if (!mats) {
    const paint = face => new T.MeshLambertMaterial({
      map: textures[face], color: tint, fog: true, side: T.FrontSide, alphaTest: .45,
    });
    mats = [
      paint('right'), paint('left'), paint('roof'),
      new T.MeshLambertMaterial({ color: 0x191610 }),
      paint('front'), paint('back'), paint('fascia'),
      textures.chimney ? paint('chimney') : new T.MeshLambertMaterial({ color: 0x60452d }),
      new T.MeshLambertMaterial({ color: 0x302923 }),
    ];
    assets.materials.set(matKey, mats);
  }
  const mesh = new T.Mesh(geometry, mats);
  mesh.position.set(x, 0, z);
  mesh.rotation.y = rotY;
  mesh.receiveShadow = true;
  mesh.userData = { modularType: style, id, a: w, b: d, h, v2VillageBody: true };
  tagStaticShadow(mesh, { solid: true, range: 48, extent: Math.max(w, d) + 1 });
  group.add(mesh);
  return { mesh, roofMesh: mesh, collision: { x, z, rx: building.rx, rz: building.rz, height: h } };
}
