import {buildCanopyHeight} from './meadow_canopy_light.js';
import {surfaceOcclusionUniforms} from '../env/surface_occlusion.js';
import {FIELD_LIGHT,meadowSlopeTexture} from './meadow_light.js';
import {MEADOW_LOOK,meadowNoise,meadowDrift,meadowClearing,MEADOW_AIR_GLSL} from './meadow_look.js';
import {buildMeadowGrass} from './meadow_grass.js';
// Overgrown secluded woodland terrain & layered native flora for Map 10.
// Uses native 4-variant tile atlases (grass, soil, pave), single-plant fol_*/rok_*
// sprites, native ruin_p_dead_tree / ruin_p_rubble_pile landmarks, and shared
// terrain shader contracts matching src/station/experiment_base.js.
// Zero Math.random(), zero external assets, zero village-specific lighting systems.

import {
  VILLAGE_ORIGIN,
  VILLAGE_ROSE_MEADOW,
  VILLAGE_FLOWERBEDS,
  isVillageRoseMeadow,
  villageElevationLocal,
  VILLAGE_LOCAL_BOUNDS,
  VILLAGE_GROUND_REGION,
  VILLAGE_HORIZON_REGION,
  VILLAGE_EXPANSION_APPROACHES,
  VILLAGE_BUILDINGS,
  VILLAGE_DOOR_APPROACHES,
  VILLAGE_WELL,
  VILLAGE_GARDENS,
  VILLAGE_FENCES,
  VILLAGE_LANDMARKS,
  VILLAGE_LANES,
  VILLAGE_SPAWN_LOCAL,
  VILLAGE_EXIT_LOCAL,
  isVillageLane,
  isVillageKeepClear,
} from './village_layout.js';
import { terrainAtlasCanvas, setTerrainFilters } from './terrain_pixels.js';
import { DAY_CONTACT_GLSL, DAY_SURFACE_GLSL } from './wet.js';
import { isCanopyTree, canopyLightState, CANOPY_SHADOW_GLSL } from './day_canopy_shadow.js';
import { loadImage } from './safe_img.js';
import {createNativeGrassBatch,prepareNativeGrassMap} from './native_grass.js';
import {addSway,windUniforms,GUST_GLSL} from './wind.js';
import {buildVillageMeadowLandscape,meadowRidgeGroundAt} from './village_meadow_landscape.js';
import {makeMeadowCoverLocations,makeMeadowUnderstoryLocations} from './meadow_cover.js';
import {sampleMeadowPlantLight,buildMeadowPlantShadows} from './meadow_plant_light.js';
import {MEADOW_VOLUME_LOD_GLSL,isVolumetricFlower,buildMeadowVolumetricFlowers} from './meadow_volumetric_flowers.js';

const GROUND = VILLAGE_GROUND_REGION;
const GROUND_W = GROUND.x1 - GROUND.x0;
const GROUND_D = GROUND.z1 - GROUND.z0;
const GROUND_CX = (GROUND.x0 + GROUND.x1) * 0.5;
const GROUND_CZ = (GROUND.z0 + GROUND.z1) * 0.5;
const MASK_RES = GROUND.maskSize;
const O = VILLAGE_ORIGIN;

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a, b, x) => {
  const k = clamp01((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};

// Deterministic integer hash PRNG (no Math.random()).
const hash = i => {
  let x = Math.imul(i ^ 0x51a7c3, 1664525);
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  return ((x ^ (x >>> 13)) >>> 0) / 4294967296;
};

function distToSegment(px, pz, s) {
  const vx = s.x1 - s.x0;
  const vz = s.z1 - s.z0;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 1e-6) return Math.hypot(px - s.x0, pz - s.z0);
  const t = Math.max(0, Math.min(1, ((px - s.x0) * vx + (pz - s.z0) * vz) / lenSq));
  return Math.hypot(px - (s.x0 + t * vx), pz - (s.z0 + t * vz));
}

function insideBox(x, z, x0, x1, z0, z1, pad = 0) {
  return x >= x0 - pad && x <= x1 + pad && z >= z0 - pad && z <= z1 + pad;
}

function isGardenBed(lx, lz, pad = 0) {
  for (const g of VILLAGE_GARDENS) {
    for (const b of g.beds) {
      if (Math.abs(lx - b.x) <= b.rx + pad && Math.abs(lz - b.z) <= b.rz + pad) return true;
    }
  }
  return false;
}

function isHallApron(lx, lz, pad = 0) {
  return insideBox(lx, lz, -6.2, 6.2, -12.0, -7.8, pad);
}

function isPorchThreshold(lx, lz, pad = 0) {
  for (const b of VILLAGE_BUILDINGS) {
    if (b.porch && insideBox(lx, lz, b.porch.x0, b.porch.x1, b.porch.z0, b.porch.z1, pad)) return true;
  }
  return false;
}

/**
 * Footstep surface lookup matching sfx.js STEP keys ('paving' | 'earth' | 'grass').
 * Takes WORLD coordinates (x, z).
 */
export function villageSurfaceAt(x, z) {
  const lx = x - O;
  const lz = z - O;
  const g = VILLAGE_LANES.green;
  if (Math.hypot(lx - g.cx, lz - g.cz) <= g.r - 0.8) return 'paving';
  if (isHallApron(lx, lz, 0.25) || isPorchThreshold(lx, lz, 0.35)) return 'paving';
  if (isGardenBed(lx, lz, 0.2)) return 'earth';
  for (const b of VILLAGE_FLOWERBEDS) {
    if (Math.abs(lx-b.x)<=b.rx && Math.abs(lz-b.z)<=b.rz) return 'earth';
  }
  if (isVillageLane(lx, lz, 0.0)) return 'earth';
  for (const gd of VILLAGE_GARDENS) {
    if (insideBox(lx, lz, gd.x0, gd.x1, gd.z0, gd.z1, 0)) return 'earth';
  }
  return 'grass';
}

// Rasterize layout-synchronized RGBA surface mask once at map build:
//   R = mossy flagstone paving (green, hall apron, porch thresholds, well ring)
//   G = worn dirt/gravel lane
//   B = rich garden loam / bare soil (raised beds, cottage drip lines, ruin interior)
//   A = cleared/trampled factor (reduces woodland humus & wild moss)
function createSurfaceMaskTexture(T) {
  const data = new Uint8Array(MASK_RES * MASK_RES * 4);
  const g = VILLAGE_LANES.green;
  const ruin = VILLAGE_BUILDINGS.find(b => b.id === 'village_nw_ruin');
  const hollow = VILLAGE_LANDMARKS.rootHollow;
  // Avoid expensive distances for the dozens of off-cell expanded lanes.
  const laneBounds = VILLAGE_LANES.segments.map(s => {
    const r = s.halfW + 1.05;
    return { s, x0: Math.min(s.x0, s.x1) - r, x1: Math.max(s.x0, s.x1) + r,
      z0: Math.min(s.z0, s.z1) - r, z1: Math.max(s.z0, s.z1) + r };
  });

  for (let py = 0; py < MASK_RES; py++) {
    const lz = GROUND.z0 + ((py + 0.5) / MASK_RES) * GROUND_D;
    for (let px = 0; px < MASK_RES; px++) {
      const lx = GROUND.x0 + ((px + 0.5) / MASK_RES) * GROUND_W;

      // 1. Flagstone paving: irregular moss-invaded oval green, well apron, hall apron, cottage porches
      const gdx = (lx - g.cx) * 1.06;
      const gdz = (lz - g.cz) * 0.94;
      const gAng = Math.atan2(gdz, gdx);
      const gR = g.r * 0.86 + Math.sin(gAng * 3 + 0.6) * 1.35 + Math.cos(gAng * 5 - 0.9) * 0.65 + Math.sin(gAng * 2 + 1.4) * 0.8;
      let pave = 1 - smooth(gR - 3.2, gR + 0.4, Math.hypot(gdx, gdz));

      const wellD = Math.hypot(lx - VILLAGE_WELL.x, lz - VILLAGE_WELL.z);
      pave = Math.max(pave, 1 - smooth(1.3, 2.8, wellD));

      const hallDx = Math.max(0, Math.abs(lx) - 4.4);
      const hallDz = Math.max(0, Math.max(-11.8 - lz, lz - -8.2));
      pave = Math.max(pave, 1 - smooth(0.0, 1.35, Math.hypot(hallDx, hallDz)));

      for (const b of VILLAGE_BUILDINGS) {
        if (!b.porch) continue;
        const dx = Math.max(0, Math.max(b.porch.x0 - lx, lx - b.porch.x1));
        const dz = Math.max(0, Math.max(b.porch.z0 - lz, lz - b.porch.z1));
        pave = Math.max(pave, 1 - smooth(0.0, 0.95, Math.hypot(dx, dz)));
      }

      // 2. Dirt/gravel lanes matching VILLAGE_LANES.segments
      let lane = 0;
      for (const b of laneBounds) {
        if (lx < b.x0 || lx > b.x1 || lz < b.z0 || lz > b.z1) continue;
        const s = b.s;
        const d = distToSegment(lx, lz, s);
        const w = 1 - smooth(s.halfW * 0.42, s.halfW + 1.05, d);
        if (w > lane) lane = w;
      }

      // Continue the south entry lane seamlessly beyond the exit into the southern tree tunnel
      if (lz > 38) {
        const bend = Math.sin((lz - 38) * 0.045) * 1.4;
        const tunnel = 1 - smooth(1.3, 3.8, Math.abs(lx - bend));
        lane = Math.max(lane, tunnel * (1 - smooth(64, 88, lz)));
      }

      // 3. Rich garden loam / damp humus around raised beds, Root Hollow seepage, foundations & ruin
      let soil = 0;
      for (const gd of VILLAGE_GARDENS) {
        if (gd.id !== 'back_orchard') {
          const inG =
            smooth(gd.x0 - 0.6, gd.x0 + 0.7, lx) *
            (1 - smooth(gd.x1 - 0.7, gd.x1 + 0.6, lx)) *
            smooth(gd.z0 - 0.6, gd.z0 + 0.7, lz) *
            (1 - smooth(gd.z1 - 0.7, gd.z1 + 0.6, lz));
          soil = Math.max(soil, inG * 0.36);
        }

        for (const bed of gd.beds) {
          const dx = Math.max(0, Math.abs(lx - bed.x) - bed.rx);
          const dz = Math.max(0, Math.abs(lz - bed.z) - bed.rz);
          soil = Math.max(soil, 1 - smooth(0.0, 0.70, Math.hypot(dx, dz)));
        }
      }

      // Low soil beds among the new cottages, not a separate raised mesh.
      for (const b of VILLAGE_FLOWERBEDS) {
        if (Math.abs(lx-b.x)>b.rx+.55 || Math.abs(lz-b.z)>b.rz+.55) continue;
        const q = Math.hypot((lx-b.x)/b.rx, (lz-b.z)/b.rz);
        soil = Math.max(soil, (1-smooth(.70,1.32,q))*.86);
      }

      // Wet dark mossy humus seepage halo radiating around the Root Hollow basin
      if (hollow) {
        const hd = Math.hypot(lx - hollow.x, lz - hollow.z);
        soil = Math.max(soil, (1 - smooth(1.9, 5.4, hd)) * 0.88);
      }

      // Subtle earth/drip line skirting every building
      for (const b of VILLAGE_BUILDINGS) {
        if (Math.abs(lx - b.x) > b.rx + 1.35 || Math.abs(lz - b.z) > b.rz + 1.35) continue;
        const dx = Math.max(0, Math.abs(lx - b.x) - b.rx);
        const dz = Math.max(0, Math.abs(lz - b.z) - b.rz);
        const skirt = 1 - smooth(0.0, 1.35, Math.hypot(dx, dz));
        soil = Math.max(soil, skirt * (b.id === 'village_nw_ruin' ? 0.65 : 0.48));
      }
      if (ruin) {
        const rIn =
          smooth(ruin.x - ruin.rx - 0.3, ruin.x - ruin.rx + 0.8, lx) *
          (1 - smooth(ruin.x + ruin.rx - 0.8, ruin.x + ruin.rx + 0.3, lx)) *
          smooth(ruin.z - ruin.rz - 0.3, ruin.z - ruin.rz + 0.8, lz) *
          (1 - smooth(ruin.z + ruin.rz - 0.8, ruin.z + ruin.rz + 0.3, lz));
        soil = Math.max(soil, rIn * 0.78);
      }

      // Entry pillars worn soil base
      for (const p of [VILLAGE_LANDMARKS.entryPillarW, VILLAGE_LANDMARKS.entryPillarE, VILLAGE_LANDMARKS.milepost]) {
        soil = Math.max(soil, (1 - smooth(0.4, 1.35, Math.hypot(lx - p.x, lz - p.z))) * 0.45);
      }

      // 4. Clearing / foot-traffic warmth
      const worn = clamp01(Math.max(pave * 0.92, lane * 0.85, soil * 0.6));

      const k = (py * MASK_RES + px) * 4;
      data[k] = Math.round(clamp01(pave) * 255);
      data[k + 1] = Math.round(clamp01(lane) * 255);
      data[k + 2] = Math.round(clamp01(soil) * 255);
      data[k + 3] = Math.round(worn * 255);
    }
  }

  const tex = new T.DataTexture(data, MASK_RES, MASK_RES, T.RGBAFormat);
  tex.magFilter = T.LinearFilter;
  tex.minFilter = T.LinearFilter;
  tex.unpackAlignment = 1;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

const CANOPY_POOL = [
  'fol_round_canopy_tree',
  'fol_wide_branching_tree',
  'fol_slim_canopy_tree',
  'fol_banyan_tree',
  'fol_round_canopy_tree',
  'fol_wide_branching_tree',
];

const EDGE_BUSH_POOL = [
  'fol_dense_bush',
  'fol_low_wide_bush',
  'fol_thorny_shrub',
  'fol_flowering_bush',
];

const UNDERSTORY_POOL = [
  'fol_fern_clump',
  'fol_broadleaf_plant',
  'fol_tall_wild_grass',
  'fol_creeping_groundcover',
  'fol_fern_clump',
  'fol_fallen_leafy_branch',
];

const WILDFLOWER_POOL = [
  'fol_white_wildflower_patch',
  'fol_yellow_flower_patch',
];

const EDGE_FLORA_POOL = [
  'fol_tall_wild_grass',
  'fol_fern_clump',
  'fol_creeping_groundcover',
  'fol_broadleaf_plant',
  'fol_fallen_leafy_branch',
];

const GARDEN_PLANT_POOL = [
  'fol_fern_clump',
  'fol_white_wildflower_patch',
  'fol_yellow_flower_patch',
  'fol_broadleaf_plant',
  'fol_creeping_groundcover',
  'fol_tall_wild_grass',
];

const MOSS_ROCK_SMALL = ['rok_35', 'rok_37', 'rok_40', 'rok_41', 'rok_42', 'rok_43', 'rok_44', 'rok_45', 'rok_47'];
const MOSS_ROCK_MED = ['rok_01', 'rok_02', 'rok_03', 'rok_04', 'rok_05', 'rok_08', 'rok_09', 'rok_10', 'rok_12', 'rok_14'];

/**
 * Build Map 10's overgrown ground shader mesh and deterministic layered native flora.
 */
export function buildVillageTerrain({
  T,
  IM,
  ren,
  group,
  contact,
  canopy,
  solids,
  shadowCasters,
  environmentObjects: _envObjects,
  surfaceShadowUniforms,
}) {
  const maxAniso = ren?.capabilities?.getMaxAnisotropy?.() || 4;
  const terrainAtlas = type => {
    const tex = setTerrainFilters(T, new T.CanvasTexture(terrainAtlasCanvas(IM, type)));
    tex.anisotropy = Math.min(4, maxAniso);
    return tex;
  };

  const maskTex = createSurfaceMaskTexture(T);

  const meadowArt=(name,fallback)=>{
    if(!IM[name])return fallback;
    const tex=setTerrainFilters(T,new T.Texture(IM[name]));if(name==='meadow_pasture'){
      tex.wrapS=tex.wrapT=T.RepeatWrapping;
      tex.magFilter=T.LinearFilter;
    }
    tex.needsUpdate=true;tex.anisotropy=Math.min(8,maxAniso);return tex;
  };
  const nativeGrass=terrainAtlas('grass'),nativeSoil=terrainAtlas('soil');
  const u = {
    ...T.UniformsUtils.clone(T.UniformsLib.fog),
    grassMap: { value: nativeGrass },
    soilMap: { value: nativeSoil },
    uMeadowGrassMap:{value:meadowArt('meadow_pasture',nativeGrass)},
    uMeadowPathMap:{value:meadowArt('meadow_path_atlas',nativeSoil)},
    uMeadowArt:{value:IM.meadow_pasture?1:0},
    paveMap: { value: terrainAtlas('pave') },
    uMask: { value: maskTex },
    uGroundRegion: { value: new T.Vector4(GROUND.x0, GROUND.z0, 1 / GROUND_W, 1 / GROUND_D) },
    time: { value: 0 },
    wet: { value: 0 },
    rain: { value: 0 },
    day: { value: 0.65 },
    flash: { value: 0 },
    dayRaw: { value: 0 },
    dayTwil: { value: 0 },
    dayBlack: { value: 0 },
    daySunY: { value: 0 },
    directDay: { value: 0 },
    uMeadowBlood: { value: 0 },
    uMeadowBloom: { value: 0 },
    uMeadowSkyLift: { value: 0 },
    uMeadowNightGlow: { value: 0 },
    uMeadowSolar: { value: new T.Vector3(1,.15,0) },
    uMeadowDirect: { value: 0 },
    uMeadowWarm: { value: 0 },
    uMeadowMoon: { value: 0 },
    uMeadowAirRange:{value:new T.Vector2(MEADOW_LOOK.fogStart,MEADOW_LOOK.fogEnd)},uMeadowAirColor:{value:new T.Color(MEADOW_LOOK.fogColor)},
    dayLightDir: { value: new T.Vector2(0.5, 0.5) },
    uDayContact: { value: contact.texture },
    uDayContactRegion: { value: contact.region },
    uCanopyShadow: { value: canopy.texture },
    uCanopyRegion: { value: canopy.bounds },
    uCanopyWeight: { value: 0 },
  };

  // Two-metre terrain mesh spacing closely follows the analytic 1.4m
  // depression without adding another terrain shader or shifting the old map.
  // One continuous index grid, with extra vertices along the meadow axes.
  // Keep the apron edge aligned to the original 2 m samples.
  function axis(lo,hi,center,radius){
    const values=[];
    for(let i=lo;i<hi;i+=2){
      const d=Math.abs(i+1-center), steps=d<=7?12:d<=radius?4:1;
      for(let j=0;j<steps;j++)values.push(i+2*j/steps);
    }
    values.push(hi);
    return values;
  }
  const xs=axis(GROUND.x0,GROUND.x1,91,28),zs=axis(GROUND.z0,GROUND.z1,25,16);
  const groundGeometry=new T.PlaneGeometry(GROUND_W,GROUND_D,xs.length-1,zs.length-1);
  const terrainPositions=groundGeometry.attributes.position;
  for(let j=0;j<zs.length;j++)for(let i=0;i<xs.length;i++){
    const x=xs[i],z=zs[j];
    // Fade out the village's 25 mm decal clearance inside the flower bed.
    const bed=VILLAGE_ROSE_MEADOW;
    const radius=Math.hypot((x-bed.x)/bed.rx,(z-bed.z)/bed.rz);
    const lift=.025*Math.min(1,Math.max(0,(1-radius)*5));
    let height=villageElevationLocal(x,z)+lift;
    // Interpolate along the apron edge to stay on its coarser triangle edges.
    if(i===xs.length-1){
      const z0=GROUND.z0+2*Math.floor((z-GROUND.z0)/2),f=(z-z0)/2;
      height=villageElevationLocal(x,z0)*(1-f)+villageElevationLocal(x,z0+2)*f;
    }
    terrainPositions.setXYZ(j*xs.length+i,x,height,z);
  }
  terrainPositions.needsUpdate = true;
  groundGeometry.computeVertexNormals();
  groundGeometry.computeBoundingBox();
  groundGeometry.computeBoundingSphere();

  const fieldUniforms={
    ...surfaceOcclusionUniforms(T,surfaceShadowUniforms),fieldOrigin:{value:new T.Vector2(O,O)},
    fieldSlope:{value:meadowSlopeTexture(T,villageElevationLocal)},fieldTurf:u.uMeadowGrassMap,
    uMeadowCanopy:{value:u.uMeadowGrassMap.value},uMeadowCanopyActive:{value:0},
    fieldSun:u.uMeadowSolar,fieldDay:u.day,fieldWarm:u.uMeadowWarm,fieldMoon:u.uMeadowMoon,
    fieldDirect:u.uMeadowDirect,fieldFlash:u.flash
  };
  Object.assign(u,fieldUniforms);
  const ground = new T.Mesh(
    groundGeometry,
    new T.ShaderMaterial({
      uniforms: u,
      depthWrite: false,
      depthTest: false,
      fog: true,
      vertexShader:
        'varying vec2 p;varying float vGroundY;varying vec3 vGroundNormal;varying float yardDepth;void main(){p=position.xz;vGroundY=position.y;vGroundNormal=normal;yardDepth=-(modelViewMatrix*vec4(position,1.)).z;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `
${FIELD_LIGHT}
uniform sampler2D uRestRoots;
uniform sampler2D grassMap,soilMap,paveMap,uMask,uMeadowGrassMap,uMeadowPathMap;
uniform float uMeadowArt;
uniform vec4 uGroundRegion;
varying float yardDepth;uniform vec3 fogColor;uniform float fogDensity;
uniform float wet,rain,time,day,flash,dayRaw,dayTwil,dayBlack,daySunY,directDay;
uniform float uMeadowBlood,uMeadowBloom,uMeadowSkyLift,uMeadowNightGlow;
uniform vec3 uMeadowSolar;uniform float uMeadowDirect,uMeadowWarm;varying float vGroundY;varying vec3 vGroundNormal;
uniform vec2 dayLightDir;varying vec2 p;
${DAY_CONTACT_GLSL}${DAY_SURFACE_GLSL}${CANOPY_SHADOW_GLSL}
${MEADOW_AIR_GLSL}

float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}

// World-locked 4-variant tile sampling matching experiment_base.js.
vec3 variant(sampler2D tile,vec2 cell,vec2 f,float salt){
 float v=floor(h(cell+vec2(salt,17.))*4.);
 vec2 base=vec2(mod(v,2.),1.-floor(v/2.));
 vec2 px=clamp(vec2(f.x,1.-f.y),vec2(.008),vec2(.992));
 return texture2D(tile,(base+px)*.5).rgb;
}
vec3 groundTile(sampler2D tile,vec2 x,float salt){
 vec2 cell=floor(x),f=fract(x);
 vec3 rgb=variant(tile,cell,f,salt);
 float edgeX=(1.-smoothstep(0.,.095,min(f.x,1.-f.x)))*.5;
 float edgeY=(1.-smoothstep(0.,.095,min(f.y,1.-f.y)))*.5;
 if(edgeX>.001)rgb=mix(rgb,variant(tile,cell+vec2(f.x<.5?-1.:1.,0.),f,salt),edgeX);
 if(edgeY>.001)rgb=mix(rgb,variant(tile,cell+vec2(0.,f.y<.5?-1.:1.),f,salt),edgeY);
 return rgb;
}

// Compact animated raindrop impact rings for damp stone & lane puddles.
float rainRing(vec2 q,float rate){
 vec2 c=floor(q),f=fract(q)-.5;
 float k=h(c),t=time*(.8+k*.55)+k*7.,ph=fract(t);
 vec2 o=vec2(h(c+3.1),h(c+7.7))-.5;
 float d=length(f-o*.36);
 float r1=smoothstep(.046,0.,abs(d-ph*.36))*(1.-ph);
 float r2=smoothstep(.032,0.,abs(d-max(0.,ph-.22)*.34))*max(0.,1.-ph*1.25)*.5;
 return (r1+r2)*step(h(c+floor(t)),rate);
}

void main(){
 vec2 q=floor(p*14.)/14.;
 float sh=n(q*.19),med=n(q*.46+11.3),fine=n(q*1.65+2.7);
 float wild=n(q*.08+27.);

 // Smooth unquantized multi-octave noise warp eliminates blocky/straight lane edges.
 float shS=n(p*.19),medS=n(p*.46+11.3),fineS=n(p*1.25+2.7);
 vec2 warp=(vec2(n(p*.28+3.1),n(p*.28+17.4))-.5)*1.45+(vec2(n(p*.78+5.7),n(p*.78+21.3))-.5)*.45;
 vec2 uvBase=clamp((p-uGroundRegion.xy)*uGroundRegion.zw,vec2(.0015),vec2(.9985));
 vec2 uvWarp=clamp((p+warp-uGroundRegion.xy)*uGroundRegion.zw,vec2(.0015),vec2(.9985));
 vec4 mRaw=texture2D(uMask,uvBase);
 vec4 mSoft=texture2D(uMask,uvWarp);

 float paveBreak=smoothstep(.48,.78,n(p*.34+13.)*.55+n(p*.82+3.7)*.45);
 float paveMask=smoothstep(.20,.78,mSoft.r+(medS-.5)*.30-paveBreak*.26);
 float laneMask=smoothstep(.16,.76,mSoft.g+(shS-.5)*.24+(fineS-.5)*.14)*(1.-paveMask*.76);
 float soilMask=smoothstep(.22,.74,mix(mSoft.b,mRaw.b,.45)+(fineS-.5)*.20);
 float worn=mix(mSoft.a,mRaw.a,.35);

 // Native authored 7m ground tiles with gentle rural woodland grading.
 vec2 tileCoord=p/7.;
 vec3 grass=groundTile(grassMap,tileCoord,1.)*vec3(.86,.95,.84);
 vec3 soil=groundTile(soilMap,tileCoord,7.)*vec3(.82,.80,.72);
 vec3 loam=groundTile(soilMap,tileCoord*1.12,11.)*vec3(.48,.46,.39);
 vec3 pave=groundTile(paveMap,tileCoord*.95,21.)*vec3(.84,.88,.82);

 // Subtle moss variation & dry patches inside the meadow turf.
 float mossPatch=smoothstep(.42,.76,n(q*.28+41.)*.6+wild*.4);
 grass=mix(grass,grass*vec3(.72,.89,.68),mossPatch*.44);
 // A slightly greener damp meadow inside the actual lowered terrain.
 float meadowR=length((p-vec2(${VILLAGE_ROSE_MEADOW.x.toFixed(2)},${VILLAGE_ROSE_MEADOW.z.toFixed(2)}))/vec2(${VILLAGE_ROSE_MEADOW.rx.toFixed(2)},${VILLAGE_ROSE_MEADOW.rz.toFixed(2)}));
 float meadow=1.-smoothstep(.58,1.12,meadowR);
 float openHorizon=smoothstep(103.,132.,p.x)*(1.-smoothstep(50.,81.,abs(p.y-25.)))*(1.-smoothstep(239.,286.,p.x));
 meadow=max(meadow,openHorizon);
 // Fade into the finer custom turf before reaching the old meadow edge;
 // only material pigment changes, never the ground/collision height.
 float turfRegion=smoothstep(62.,76.,p.x)*(1.-smoothstep(19.,35.,abs(p.y-25.)));
 turfRegion=max(turfRegion,openHorizon)*uMeadowArt;
 // Follow the rest clearing, with broken margins and patches of exposed loam.
 vec2 bed=vec2((p.x-90.8)/4.1,(p.y-25.1-.85*sin((p.x-91.)*.15))/1.70);
 float wornTurf=1.-smoothstep(.16,1.06,length(bed)+.29*(n(p*1.9)-.5));
 vec3 newTurf=pasture(p);
 float soilBreak=n(p*vec2(1.3,2.1))*.64+.24*n(p*4.6)+.12*n(p*12.);
 newTurf*=mix(vec3(.73,.76,.73),vec3(.83,.84,.81),wornTurf)*(.82+.36*n(p*.29));
 newTurf=mix(newTurf,vec3(.53,.415,.24)*(.76+.4*n(p*7.)),wornTurf*smoothstep(.44,.74,soilBreak)*.85);
 vec2 rootUV=(p-vec2(63.,5.))/vec2(64.,40.);
 newTurf*=1.-.39*texture2D(uRestRoots,clamp(rootUV,0.,1.)).r*(1.-smoothstep(.47,.50,max(abs(rootUV.x-.5),abs(rootUV.y-.5))));
 vec3 newPath=groundTile(uMeadowPathMap,p/4.15,7.);
 grass=mix(grass,newTurf*vec3(.96,.96,.94),turfRegion);
 soil=mix(soil,newPath,turfRegion);

 grass=mix(grass,grass*vec3(1.05,1.04,.85),meadow*.56);
 float leafMat=smoothstep(.52,.82,n(q*.33+5.)*.55+med*.45)*(1.-worn);
 vec3 floorBase=mix(grass,soil*vec3(.68,.67,.56),leafMat*.30);

 // Curved compacted earth/gravel lanes with damp grass tufts creeping along shoulders.
 float rut=smoothstep(.35,.72,med)*(1.-abs(n(q*vec2(.4,.18))-.5)*2.);
 vec3 laneCol=mix(soil*vec3(.90,.89,.82),soil*vec3(.76,.75,.68),rut*.32);
 float laneShoulder=1.-smoothstep(.34,.86,mRaw.g);
 float laneGrassCreep=smoothstep(.40,.80,n(p*.72+7.)*.6+medS*.4)*laneMask*laneShoulder;
 laneCol=mix(laneCol,grass*.88,laneGrassCreep*.84);

 // Cracked moss-invaded village flagstones with heavy turf creeping between stones.
 float crackMoss=smoothstep(.36,.70,n(p*.72+19.)*.55+medS*.45)*(1.-smoothstep(.65,.98,mRaw.r)*.32);
 vec3 paveCol=mix(pave,grass*vec3(.72,.85,.66),crackMoss*.62);
 // Scattered silt dust where dirt lanes meet stone.
 paveCol=mix(paveCol,soil*.84,smoothstep(.10,.62,mSoft.g)*.26);

 vec3 c=mix(floorBase,laneCol,laneMask);
 c=mix(c,paveCol,paveMask);
 // Dark damp humus overrides grass/lane inside tilled beds and Root Hollow seepage.
 c=mix(c,loam,soilMask*(1.-paveMask*.82));
 // A continuous rolling meadow beyond the play boundary. Do not extend the
 // edge-clamped road/soil mask through the landscape apron.
 c=mix(c,grass*vec3(.92,1.04,.86),openHorizon*.94);

 // Cold standing seepage darkening & wet moss sheen around the Root Hollow basin.
 float hollowD=length(p-vec2(${(VILLAGE_LANDMARKS.rootHollow?.x ?? 0.5).toFixed(2)},${(VILLAGE_LANDMARKS.rootHollow?.z ?? -26.8).toFixed(2)}));
 float hollowSeep=(1.-smoothstep(1.9,5.2,hollowD));
 c=mix(c,c*vec3(.58,.68,.64),hollowSeep*.55);

 // Natural macro tonal breakup across the clearing.
 c*=.93+.14*sh;
 float meadowRest=(1.-smoothstep(.68,1.25,length(vec2((p.x-90.8)/6.,(p.y-25.1-.85*sin((p.x-91.)*.15))/2.5))))*meadow;
 c=mix(c,soil*vec3(.90,.92,.76),meadowRest*.70*smoothstep(.32,.67,medS));

 // Soft dark woodland humus rim framing the secluded clearing.
 // Broader district clearing, with darker grass remaining beneath the outer
 // tree fringe. Lanes and worn soil stay readable wherever the village extends.
 vec2 localOffset=p-vec2(0.,-46.);
 float rimDist=max(abs(localOffset.x)/65.,abs(localOffset.y)/78.);
 float woodland=smoothstep(.88,1.55,rimDist+(sh-.5)*.22);
 woodland*=1.-worn*.62;
 woodland*=1.-meadow*.96;
 float southOpen=(1.-smoothstep(2.2,5.8,abs(p.x)))*smoothstep(18.,28.,p.y);
 woodland*=(1.-southOpen*.78);
 c=mix(c,c*vec3(.56,.63,.54),woodland*.58);

 // Shared daylight surface & contact shadow response.
 float hard=paveMask;
 float fieldRegion=smoothstep(45.,65.,p.x);
 float dayK=surfaceDay(dayRaw,dayTwil,dayBlack,daySunY)*(1.-fieldRegion);
 if(dayK>.001){
  c=dayMaterial(c,dayK,1.-hard*.85);
  vec2 slope=dayLightDir*.26;
  float relief=n(q*5.6+slope)-n(q*5.6-slope);
  c*=1.+relief*dayK*directDay*(.065+.095*hard);
  c*=1.-dayContact(p)*dayK*(.42+.10*directDay);
 }
 c*=mix(vec3(1.),vec3(.52,.64,.70),canopyShade(p)*(1.-fieldRegion));

 // Rainwater damp darkening, soft wet sheen, and shallow stone/lane puddles driven by W.wet/W.rain.
 float wAmt=clamp(wet,0.,1.);
 float rAmt=clamp(rain,0.,1.);
 float lum=dot(c,vec3(.30,.59,.11));
 c*=1.-wAmt*(.16+.09*hard+.07*soilMask);
 c=mix(vec3(lum),c,1.+.18*wAmt*(1.-hard*.4));

 float basin=n(q*vec2(.52,.44)+6.2)*.58+n(q*vec2(.25,.28)+29.)*.27+fine*.15;
 float puddleAllow=max(hard*.95,laneMask*.82);
 float pEdge=mix(.78,.56,smoothstep(.18,.95,wAmt));
 float pud=smoothstep(pEdge,pEdge+.055,basin)*puddleAllow*smoothstep(.20,.60,wAmt);
 float rim=smoothstep(pEdge-.07,pEdge+.01,basin)*(1.-smoothstep(pEdge+.01,pEdge+.055,basin))*puddleAllow*smoothstep(.16,.55,wAmt);
 c*=1.-rim*.20;

 if(pud>.001){
  vec2 wob=(vec2(n(q*2.3+time*.24),n(q*2.1-time*.19+4.1))-.5)*.15;
  float cld=smoothstep(.22,.84,n((q+wob)*vec2(.26,.38)+time*.014));
  vec3 skyNight=mix(vec3(.06,.085,.135),vec3(.14,.18,.24),cld);
  vec3 skyDay=mix(fogColor*.82,fogColor*1.08+vec3(.05,.06,.06),cld);
  vec3 puddleSky=mix(skyNight,skyDay,day);
  puddleSky=mix(puddleSky,puddleSky*vec3(.78,.74,.64),laneMask*(1.-hard)*.55);
  float ring=(rainRing(p*2.1,rAmt)+.55*rainRing(p*3.4+5.3,rAmt))*smoothstep(.04,.22,rAmt)*(1.-smoothstep(26.,56.,yardDepth));
  puddleSky+=mix(vec3(.20,.26,.34),vec3(.42,.48,.52),day)*ring*(1.-dayBlack*.65);
  puddleSky+=vec3(.18,.22,.28)*flash;
  c=mix(c,mix(c*.72,puddleSky,.68),pud*mix(.46,.72,hard));
  float sheenRim=pud*(1.-smoothstep(pEdge+.015,pEdge+.06,basin));
  c+=sheenRim*mix(vec3(.04,.055,.08),vec3(.08,.095,.10),day);
 }
 // Subtle damp sheen across flat flagstones even outside puddles.
 float flagSheen=hard*wAmt*(.22+.45*smoothstep(.45,.82,med));
 c+=mix(vec3(.025,.038,.055),vec3(.05,.065,.07),day)*flagSheen;

 // Fade only beyond the 212m extended playable rectangle into horizon cards.
 // The asymmetrical local bounds are encoded in the shared ground mask region.
 vec2 edgeUV=abs((p-uGroundRegion.xy)*uGroundRegion.zw*2.-1.);
 // The actual playable east boundary blends into a wide grassy apron.
 // Fade the far horizon later so the rising-sun vista never ends at x=164.
 float westEdge=max(0.,1.-2.*(p.x-uGroundRegion.x)*uGroundRegion.z);
 float verge=max(smoothstep(.73,.97,max(westEdge,edgeUV.y)),smoothstep(242.,302.,p.x));
 c*=1.-verge*.12*(1.-meadow*.9);
 float skyOpen=fieldRegion;
 vec3 outdoor=mix(vec3(.36,.46,.59),vec3(1.),day);
 vec3 terrainLight=fieldLight(normalize(vGroundNormal),vec3(p.x,vGroundY-.025,p.y));
 c*=mix(outdoor,terrainLight,skyOpen);
 c+=c*vec3(.10,.16,.07)*meadow*uMeadowBloom*uMeadowSkyLift;
 // World-space distant-flower material (one coverage layer under the
 // wind-animated sprite clusters). The anti-aliased cells aggregate into
 // colored drifts when individual blooms become subpixel; no image card.
 float farPetal=smoothstep(109.,143.,p.x)*openHorizon;
 vec2 flowerCell=p*2.6;
 vec2 bloomCell=floor(flowerCell);
 vec2 bloomOffset=vec2(h(bloomCell+13.),h(bloomCell+29.))*.62+.19;
 float bloomDist=length(fract(flowerCell)-bloomOffset);
 float filterWidth=clamp(length(fwidth(flowerCell))*.38,.025,.40);
 float spot=1.-smoothstep(.12-filterWidth,.12+filterWidth,bloomDist);
 float cluster=n(p*vec2(.235,.16)+42.)*.74+n(p*.82+19.)*.26;
 float cover=farPetal*smoothstep(.32,.68,cluster)*step(.18,h(bloomCell+82.));
 float tint=n(p*.087+13.)*.66+n(p*.26+30.)*.34;
 vec3 petalColor=mix(vec3(.24,.42,.73),vec3(.67,.30,.58),smoothstep(.26,.52,tint));
 petalColor=mix(petalColor,vec3(.80,.68,.24),smoothstep(.51,.72,tint));
 petalColor=mix(petalColor,vec3(.78,.76,.65),step(.83,h(bloomCell+6.)));
 petalColor=mix(petalColor,vec3(.86,.78,.58),.32);

 vec3 petalLit=mix(petalColor,grass,.35+.25*smoothstep(38.,120.,yardDepth))*terrainLight+mix(petalColor,vec3(.38,.81,1.),.38)*uMeadowNightGlow*.93;
 c=mix(c,petalLit,cover*mix(spot,.13,smoothstep(50.,145.,yardDepth))*mix(.64,.39,day));

 float bloodEdge=1.-smoothstep(.77,1.14,meadowR+(n(q*.43)-.5)*.12);
 float bloodyVeins=smoothstep(.32,.69,n(q*.85+52.)*.6+fine*.4);
 vec3 bloodPigment=mix(vec3(.025,.006,.010),vec3(.21,.022,.027),bloodyVeins);
 bloodPigment*=mix(.36,1.,day);
 c=mix(c,bloodPigment,bloodEdge*uMeadowBlood*.95);
#ifdef USE_FOG
 float airFade=1.-exp(-fogDensity*fogDensity*yardDepth*yardDepth);
 c=mix(c,fogColor,max(airFade,verge*(1.-openHorizon*.95)));
 c=meadowAerial(c,yardDepth,day,dayBlack);
#endif
 gl_FragColor=vec4(c+flash*.13,mix(1.,.125,step(.98,skyOpen)*fieldReceiver()));
}`,
    })
  );
  ground.material.userData.directIrradiance=true;
  ground.material.addEventListener("dispose",()=>fieldUniforms.fieldSlope.value.dispose());
  ground.position.y = -0.025;
  ground.renderOrder = -100;
  group.add(ground);

  const hr=VILLAGE_HORIZON_REGION;
  const horizonGeo=new T.PlaneGeometry(hr.x1-hr.x0,hr.z1-hr.z0,70,Math.ceil(GROUND_D/2))
    .rotateX(-Math.PI/2).translate((hr.x0+hr.x1)*.5,0,(hr.z0+hr.z1)*.5);
  const hp=horizonGeo.attributes.position;
  for(let i=0;i<hp.count;i++)hp.setY(i,villageElevationLocal(hp.getX(i),hp.getZ(i)));
  hp.needsUpdate=true;horizonGeo.computeVertexNormals();horizonGeo.computeBoundingBox();horizonGeo.computeBoundingSphere();
  const horizonGround=new T.Mesh(horizonGeo,ground.material);
  horizonGround.name='Village distant grassy sunrise horizon';
  horizonGround.position.y=ground.position.y;
  horizonGround.renderOrder=ground.renderOrder;
  group.add(horizonGround);
  const landscape=buildVillageMeadowLandscape({T,group,elevLocal:villageElevationLocal,images:IM,canopyUniforms:fieldUniforms});


  // --- Layered vegetation & rocks (deterministic PRNG) ---
  const foliage = [];
  const rootedPlants=[],bladeMap=prepareNativeGrassMap(T,IM);
  const texCache = new Map();
  const sharedMats = new Map();
  const perSpriteMats = [];
  const trunks = [];

  const getTex = (key, flip = false) => {
    const cacheKey = flip ? key + '#flip' : key;
    let tex = texCache.get(cacheKey);
    if (tex) return tex;
    const img = IM[key];
    if (!img) return null;
    let source = img;
    if (flip) {
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      const cv = document.createElement('canvas');
      cv.width = w;
      cv.height = h;
      const ctx = cv.getContext('2d');
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(img, 0, 0, w, h);
      source = cv;
    }
    tex = new T.Texture(source);
    tex.needsUpdate = true;
    tex.magFilter = T.NearestFilter;
    tex.minFilter = key.startsWith('meadow_grass_')?T.LinearMipmapLinearFilter:T.LinearFilter;
    tex.generateMipmaps=key.startsWith('meadow_grass_');
    texCache.set(cacheKey, tex);
    return tex;
  };

  const getSharedMat = (key, alphaTest = 0.48, flip = false) => {
    const cacheKey = key + '@' + alphaTest + (flip ? '#flip' : '');
    let mat = sharedMats.get(cacheKey);
    if (mat) return mat;
    const tex = getTex(key, flip);
    if (!tex) return null;
    mat = new T.SpriteMaterial({
      map: tex,
      alphaTest,
      transparent: false,
      color: 0xa7b2a0,
    });
    if(/grass|fern|flower_patch|broadleaf|reeds|cattails/.test(key))addSway(mat,key);
    sharedMats.set(cacheKey, mat);
    return mat;
  };

  const overlapsSolid = (x, z, r = 0.45) => {
    for (const s of solids) {
      if (Math.abs(x - s.x) < s.rx + r && Math.abs(z - s.z) < s.rz + r) return true;
    }
    return false;
  };

  const nearAnyDoor = (x, z, r = 1.8) => {
    for (const d of [...Object.values(VILLAGE_DOOR_APPROACHES), ...VILLAGE_EXPANSION_APPROACHES]) {
      if (Math.hypot(x - d.x, z - d.z) < r) return true;
    }
    if (Math.hypot(x - VILLAGE_SPAWN_LOCAL.x, z - VILLAGE_SPAWN_LOCAL.z) < Math.max(r, 2.2)) return true;
    if (Math.hypot(x - VILLAGE_EXIT_LOCAL.x, z - VILLAGE_EXIT_LOCAL.z) < Math.max(r, 2.2)) return true;
    return false;
  };

  const nearAnyInspect = (x, z, r = 1.25) => {
    for (const p of Object.values(VILLAGE_LANDMARKS)) {
      if (!p.inspectLocal && p.id) continue;
      if (Math.hypot(x - p.x, z - p.z) < r) return true;
      if (p.inspectLocal && Math.hypot(x - p.inspectLocal.x, z - p.inspectLocal.z) < r) return true;
    }
    if (Math.hypot(x - VILLAGE_WELL.inspectLocal.x, z - VILLAGE_WELL.inspectLocal.z) < r) return true;
    return false;
  };

  const inSouthTunnel = (x, z, wide = false) => {
    if (z <= 10) return false;
    return Math.abs(x) < (wide ? 5.2 : 4.5);
  };

  // Place a native foliage or rock sprite with grounded contact shadow.
  // Canopy trees receive their own SpriteMaterial for shadowCasters compatibility.
  function placeSprite(key, x, z, height, { baseY = 0, yRatio = 0.44, shadow = true, rock = false, ownMat = false, flip = false, alphaTest = 0.48 } = {}) {
    const img = IM[key];
    if (!img) return null;
    if(key==='fol_tall_wild_grass'&&bladeMap&&!isVillageRoseMeadow(x,z)){
      const id=rootedPlants.length;
      rootedPlants.push({x,z,y:villageElevationLocal(x,z)+baseY-.025,h:height*.94,spread:height*.95,ry:hash(id*31+19)*Math.PI*2,tone:.86+hash(id+51)*.22});
      if(shadow&&contact)contact.stamp(x,z,Math.max(.22,height*.32),Math.max(.22,height*.26),.19);
      return null;
    }
    const isTree = isCanopyTree(key, height);
    const sourceLit = x>51 && z>-28 && z<78 && (isTree||rock||/bush|shrub/.test(key));
    const mat = ownMat || isTree || sourceLit
      ? new T.SpriteMaterial({ map: getTex(key, flip), alphaTest, transparent: false, color: 0xa7b2a0 })
      : getSharedMat(key, alphaTest, flip);
    if (!mat) return null;
    if(sourceLit){
      mat.userData.meadowSourceLit=true;
      mat.customProgramCacheKey=()=> 'meadow-woody-world-v1';
      mat.onBeforeCompile=shader=>{
        Object.assign(shader.uniforms,fieldUniforms);
        shader.vertexShader='varying vec3 vWoodyPoint,vWoodyRight,vWoodyFront;varying vec2 vWoodyUV;\n'+shader.vertexShader.replace('gl_Position = projectionMatrix * mvPosition;',`
          mat3 invView=transpose(mat3(viewMatrix));
          vWoodyPoint=cameraPosition+invView*mvPosition.xyz-vec3(${O}.0,0.,${O}.0);
          vWoodyRight=normalize(vec3(invView[0].x,0.,invView[0].z));
          vWoodyFront=normalize(vec3(invView[2].x,0.,invView[2].z));vWoodyUV=uv;
          gl_Position = projectionMatrix * mvPosition;`);
        shader.fragmentShader=FIELD_LIGHT+'varying vec3 vWoodyPoint,vWoodyRight,vWoodyFront;varying vec2 vWoodyUV;\n'+shader.fragmentShader.replace('#include <alphatest_fragment>',`#include <alphatest_fragment>
          vec3 n=paintedReliefNormal(vWoodyRight,vWoodyFront,vWoodyUV,.8);
          diffuseColor.rgb*=fieldLightWithTransmission(n,vWoodyPoint+fieldSun*.38,.15);
        `).replace('#include <colorspace_fragment>','').replace('#include <tonemapping_fragment>','').replace('#include <opaque_fragment>','#include <opaque_fragment>\n gl_FragColor.a=mix(1.,.125,fieldReceiver());');
      };
      mat.color.setRGB(1,1,1);
    }
    if (ownMat || isTree || sourceLit) perSpriteMats.push(mat);

    const aspect = img.width / img.height;
    const span = height * aspect;
    const s = new T.Sprite(mat);
    const groundY = villageElevationLocal(x, z);
    s.position.set(x, groundY + baseY + height * yRatio, z);
    s.scale.set(span, height, 1);
    s.userData.key = key;
    s.userData.h = height;
    s.userData.groundY = groundY;
    s.userData.groundOffset = baseY + height * yRatio;
    s.userData.x = O + x;
    s.userData.z = O + z;
    group.add(s);
    foliage.push(s);

    if (shadow && contact) {
      if (rock) {
        contact.stamp(x, z, Math.max(0.28, span * 0.42), Math.max(0.24, height * 0.34), 0.38);
      } else if (height > 2.6) {
        contact.stamp(x, z, Math.max(0.75, span * 0.22), height * 0.16, 0.64);
      } else {
        contact.stamp(x, z, Math.max(0.32, span * 0.34), Math.max(0.32, height * 0.34), 0.28);
      }
    }

    if (isTree) {
      const canopyGround = canopy ? canopy.add(img, x, z, span, height * 0.96, flip) : false;
      if (shadowCasters) {
        shadowCasters.push({
          visible: true,
          isSprite: true,
          material: mat,
          position: new T.Vector3(O + x, groundY + baseY + height * 0.46, O + z),
          scale: s.scale,
          userData: {
            key,
            h: height,
            ax: 0.5,
            c: 0.5,
            groundShadowY: groundY,
            groundShadowC: 0.04,
            canopyGround,
            groundShadowWeight: 0,
          },
        });
      }
    }
    return s;
  }

  let treeIdx = 0;
  function tryTree(key, x, z, height, { minSpacing = 3.25, keepClearPad = 0.72, solidPad = 0.85, forceDecorative = false, authoredPocket = false, baseY = 0 } = {}) {
    if (inSouthTunnel(x, z, z <= 43)) return false;
    if (isVillageRoseMeadow(x, z, 2.7)) return false;
    // Sunrise is +X / slightly negative Z in the shared TOD; leave the
    // meadow's distant flower horizon open in that direction.
    if (x > 99 && z > -8 && z < 61) return false;
    const b = VILLAGE_LOCAL_BOUNDS;
    const inPlayable = x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1;
    // Old horizon decoration now lies within expanded bounds. Apply the same
    // trunk collision & approach exclusion as all playable trees.
    const decorativeOnly = forceDecorative && !inPlayable;
    if (!decorativeOnly) {
      if (!authoredPocket && isVillageKeepClear(x, z, keepClearPad)) return false;
      if (isVillageLane(x, z, keepClearPad)) return false;
      if (overlapsSolid(x, z, solidPad)) return false;
      if (nearAnyDoor(x, z, 1.8) || nearAnyInspect(x, z, 1.4)) return false;
    }
    for (const p of trunks) {
      if (Math.hypot(x - p.x, z - p.z) < Math.max(3.05, minSpacing)) return false;
    }
    const flip = hash(treeIdx * 41 + 13) > 0.5;
    const s = placeSprite(key, x, z, height, { baseY, yRatio: 0.46, ownMat: true, flip });
    if (!s) return false;
    trunks.push({ x, z });
    if (inPlayable) {
      solids.push({
        x,
        z,
        rx: 0.34,
        rz: 0.34,
        name: 'village_tree_trunk',
        owner: 'village:tree:' + treeIdx,
        height,
        reviewOverlap: false,
      });
    }
    treeIdx++;
    return true;
  }

  // 1. Dense secluded outer woodland ring (|x| > 26 or |z| > 27 out to +-58).
  // South entry tunnel stays cleanly framed and open.
  // Keep SE foreground trees slightly shorter for clean isometric sightlines into the village.
  const heightForTree = (x, z, baseH) => {
    const seForeground = z > 28 && x > -10 && x < 24;
    if (seForeground) return Math.min(baseH, 4.4 + hash(Math.round(x * 7 + z * 13)) * 2.1);
    if (Math.abs(x) > 42 || z < -42) {
      const besideHouse = VILLAGE_BUILDINGS.some(b => Math.abs(x-b.x) < b.rx+4.6 && Math.abs(z-b.z) < b.rz+4.6);
      if (besideHouse || isVillageLane(x, z, 3.0)) return Math.min(baseH, 5.6 + hash(Math.round(x * 5 + z * 9)) * 1.2);
    }
    return baseH;
  };

  // West & East dense woodland flanks
  for (let i = 0; i < 165; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const x = side * (26.2 + hash(i * 5 + 101) * 31.2);
    const z = -56 + hash(i * 7 + 203) * 112;
    const key = CANOPY_POOL[Math.floor(hash(i * 11 + 307) * CANOPY_POOL.length)];
    const h = heightForTree(x, z, 5.2 + hash(i * 13 + 409) * 5.2);
    tryTree(key, x, z, h, { minSpacing: 3.35 });
  }

  // North deep woodland backdrop
  for (let i = 0; i < 110; i++) {
    const x = -56 + hash(i * 7 + 511) * 112;
    const z = -27.5 - hash(i * 5 + 613) * 30.0;
    const key = CANOPY_POOL[Math.floor(hash(i * 13 + 719) * CANOPY_POOL.length)];
    const h = 5.8 + hash(i * 17 + 821) * 5.4;
    tryTree(key, x, z, h, { minSpacing: 3.35 });
  }

  // South flanking woodland framing the entry lane tunnel (extends deep to z=72 for seamless arrival framing)
  for (let i = 0; i < 165; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const x = side * (5.6 + hash(i * 9 + 911) * 52.0);
    const z = 27.5 + hash(i * 7 + 1013) * 44.5;
    // Keep foreground around spawn readable from the isometric SE camera
    if (x > 4 && x < 21 && z < 35) continue;
    // Follow the gentle curve of the southern lane continuation beyond z=38
    if (z > 38) {
      const bend = Math.sin((z - 38) * 0.045) * 1.4;
      if (Math.abs(x - bend) < 5.4) continue;
    }
    const key = i % 5 === 0 ? 'fol_young_tree' : CANOPY_POOL[Math.floor(hash(i * 11 + 1117) * CANOPY_POOL.length)];
    const h = heightForTree(x, z, 4.6 + hash(i * 13 + 1219) * 4.8);
    tryTree(key, x, z, h, { minSpacing: 3.45 });
  }

  // Extra SW/S outer framing canopy visible past spawn in the isometric arrival view (non-blocking)
  for (let i = 0; i < 55; i++) {
    const x = -42 + hash(i * 13 + 1409) * 48;
    const z = 41 + hash(i * 17 + 1511) * 32;
    const bend = Math.sin((z - 38) * 0.045) * 1.4;
    if (Math.abs(x - bend) < 5.0) continue;
    const key = i % 4 === 0 ? 'fol_banyan_tree' : CANOPY_POOL[Math.floor(hash(i * 19 + 1613) * CANOPY_POOL.length)];
    const h = 5.4 + hash(i * 23 + 1721) * 4.2;
    tryTree(key, x, z, h, { minSpacing: 3.4, forceDecorative: true });
  }

  // Framed tunnel sentinel trees directly flanking the south entry lane (outside keep-clear)
  const tunnelSentinels = [
    ['fol_round_canopy_tree', -6.6, 33.0, 6.2],
    ['fol_slim_canopy_tree', -6.4, 39.2, 6.8],
    ['fol_wide_branching_tree', -7.2, 26.8, 6.4],
    ['fol_slim_canopy_tree', 6.4, 39.2, 5.4],
    ['fol_young_tree', 6.8, 33.2, 4.8],
    ['fol_round_canopy_tree', 7.4, 26.8, 5.0],
  ];
  for (const [k, x, z, h] of tunnelSentinels) {
    tryTree(k, x, z, h, { minSpacing: 3.25, keepClearPad: 0.55, solidPad: 0.7 });
  }

  // Quiet mid-ring pocket trees nestling the cottages & orchard in the forest
  const accentTrees = [
    ['fol_round_canopy_tree', -24.5, 16.5, 6.8],
    ['fol_wide_branching_tree', -24.8, 25.2, 7.2],
    ['fol_young_tree', -18.5, 18.8, 4.8],
    ['fol_slim_canopy_tree', -16.8, 25.8, 6.2],
    ['fol_banyan_tree', -24.8, -6.2, 7.8],
    ['fol_round_canopy_tree', -25.4, -24.6, 7.6],
    ['fol_young_tree', -15.2, -25.2, 4.9],
    ['fol_wide_branching_tree', 25.6, -12.8, 7.4],
    ['fol_round_canopy_tree', 18.8, -14.8, 6.4],
    ['fol_slim_canopy_tree', 25.6, -21.2, 7.0],
    ['fol_young_tree', 25.2, 4.2, 4.6],
    ['fol_round_canopy_tree', 25.8, 12.6, 5.2],
    ['fol_wide_branching_tree', 25.2, 27.2, 5.6],
    ['fol_sapling', -8.8, 25.2, 2.8],
    ['fol_sapling', 10.6, 25.8, 2.6],
    ['fol_sapling', -23.6, -2.0, 2.9],
  ];
  for (const [k, x, z, h] of accentTrees) {
    tryTree(k, x, z, h, { minSpacing: 3.4, keepClearPad: 0.78, solidPad: 0.9 });
  }

  // Monumental ancient banyan towering inside the Root Hollow north wall breach + corner orchard trees
  const hollow = VILLAGE_LANDMARKS.rootHollow;
  if (hollow) {
    tryTree('fol_banyan_tree', hollow.x, -29.8, 10.2, { minSpacing: 3.05, authoredPocket: true, solidPad: 0.45, keepClearPad: 0.4 });
  }
  const orchardCornerTrees = [
    ['fol_young_tree', -8.6, -29.6, 4.1],
    ['fol_young_tree', 10.3, -29.6, 4.0],
  ];
  for (const [k, x, z, h] of orchardCornerTrees) {
    if (!overlapsSolid(x, z, 0.45)) {
      tryTree(k, x, z, h, { minSpacing: 3.05, authoredPocket: true, solidPad: 0.45, keepClearPad: 0.4 });
    }
  }


  // 1b. Extension's orchard rows, far woodland margin, and settled district trees.
  // Preserve the original tree-generation seeds above. Native young/round tree
  // forms with modest offsets make the tended rows distinct from wild woodland.
  const orchardKeys = ['fol_round_canopy_tree', 'fol_young_tree', 'fol_slim_canopy_tree'];
  let oi = 0;
  for (const z0 of [-94, -101, -113, -117]) {
    for (const x0 of [-24, -15, -6, 6, 15, 24]) {
      const i = oi++;
      if (hash(i * 31 + 12103) < 0.12) continue; // wind-felled / missing trees
      const x = x0 + (hash(i * 17 + 12211) - 0.5) * 1.15;
      const z = z0 + (hash(i * 23 + 12301) - 0.5) * 1.10;
      const h = 3.6 + hash(i * 29 + 12409) * 1.8;
      tryTree(orchardKeys[i % orchardKeys.length], x, z, h, { minSpacing: 3.35, keepClearPad: 0.85, solidPad: 0.68 });
    }
  }

  // Broad woodland on the new west/east playable edge and a deeper exterior
  // backdrop. Nothing is a horizon card if its grounded trunk is walkable.
  for (let i = 0; i < 400; i++) {
    const side = i % 2 ? 1 : -1;
    const x = side * (67 + hash(i * 17 + 12503) * 42);
    const z = -151 + hash(i * 23 + 12601) * 214;
    const key = CANOPY_POOL[Math.floor(hash(i * 31 + 12713) * CANOPY_POOL.length)];
    const h = heightForTree(x, z, 5.5 + hash(i * 37 + 12809) * 5.1);
    tryTree(key, x, z, h, { minSpacing: 3.7 });
  }
  for (let i = 0; i < 220; i++) {
    const x = -109 + hash(i * 19 + 12907) * 218;
    const z = -124 - hash(i * 29 + 13001) * 35;
    const key = CANOPY_POOL[Math.floor(hash(i * 37 + 13103) * CANOPY_POOL.length)];
    const h = 6.1 + hash(i * 41 + 13207) * 4.6;
    // Keep the orchard path's dead-end clearing readable, not an abrupt wall.
    if (Math.abs(x) < 5 && z > -132) continue;
    tryTree(key, x, z, h, { minSpacing: 3.6 });
  }
  for (let i = 0; i < 145; i++) {
    const side = i % 2 ? 1 : -1;
    const x = side * (23.5 + hash(i * 19 + 13309) * 41.5);
    const z = -40 - hash(i * 29 + 13411) * 78;
    // Do not pack the farm commons or the tended orchard with tall wild crowns.
    if (Math.abs(x) < 29 && z < -88) continue;
    const key = i % 3 ? 'fol_round_canopy_tree' : 'fol_young_tree';
    const h = heightForTree(x, z, 3.8 + hash(i * 37 + 13507) * 3.5);
    tryTree(key, x, z, h, { minSpacing: 4.25, keepClearPad: 1.05, solidPad: 0.9 });
  }

  // North side of the east addition merges naturally into the forest.
  // Its southern opening is reserved for the flowering field and sunrise.
  for (let i=0;i<190;i++) {
    const x=88+hash(i*23+15101)*54, z=-146+hash(i*31+15203)*137;
    const key=CANOPY_POOL[Math.floor(hash(i*37+15301)*CANOPY_POOL.length)];
    tryTree(key,x,z,5.4+hash(i*41+15409)*4.8,{minSpacing:3.7});
  }

  // 2. Dense woodland understory shrubs, ferns, fallen branches & mossy boulders in outer rim
  const tryScatter = (key, x, z, h, opts = {}) => {
    if (isVillageRoseMeadow(x, z, .55)) return false;
    for (const b of VILLAGE_FLOWERBEDS) {
      if (Math.abs(x-b.x) < b.rx+.3 && Math.abs(z-b.z) < b.rz+.3) return false;
    }
    const lanePad = opts.lanePad ?? 0.25;
    if (isVillageLane(x, z, lanePad)) return false;
    if (nearAnyDoor(x, z, opts.doorPad ?? 1.85)) return false;
    if (nearAnyInspect(x, z, opts.inspectPad ?? 1.25)) return false;
    if (!opts.allowOnSolid && overlapsSolid(x, z, opts.solidPad ?? 0.28)) return false;
    placeSprite(key, x, z, h, opts);
    return true;
  };

  for (let i = 0; i < 230; i++) {
    const ang = hash(i * 19 + 2101) * Math.PI * 2;
    const rad = 26.8 + hash(i * 23 + 2203) * 26.0;
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad;
    if (inSouthTunnel(x, z, false)) continue;
    const pick = hash(i * 29 + 2309);
    const isRock = pick > 0.89;
    const key = isRock
      ? MOSS_ROCK_MED[Math.floor(hash(i * 31 + 2411) * MOSS_ROCK_MED.length)]
      : pick > 0.56
        ? EDGE_BUSH_POOL[Math.floor(hash(i * 37 + 2521) * EDGE_BUSH_POOL.length)]
        : UNDERSTORY_POOL[Math.floor(hash(i * 41 + 2633) * UNDERSTORY_POOL.length)];
    const h = isRock ? 0.55 + hash(i + 2711) * 0.75 : pick > 0.56 ? 0.95 + hash(i + 2819) * 1.15 : 0.45 + hash(i + 2917) * 0.72;
    tryScatter(key, x, z, h, {
      rock: isRock,
      yRatio: key === 'fol_fallen_leafy_branch' || key === 'fol_creeping_groundcover' ? 0.30 : isRock ? 0.38 : 0.44,
      flip: hash(i * 43 + 3001) > 0.5,
      lanePad: 0.45,
      solidPad: 0.35,
    });
  }

  // Extra SW/S outer understory shrubs & ferns flanking the arrival tunnel
  for (let i = 0; i < 45; i++) {
    const x = -40 + hash(i * 19 + 3011) * 50;
    const z = 40 + hash(i * 23 + 3109) * 30;
    const bend = Math.sin((z - 38) * 0.045) * 1.4;
    if (Math.abs(x - bend) < 4.6) continue;
    const pick = hash(i * 29 + 3203);
    const key = pick > 0.55
      ? EDGE_BUSH_POOL[Math.floor(hash(i * 31 + 3251) * EDGE_BUSH_POOL.length)]
      : UNDERSTORY_POOL[Math.floor(hash(i * 37 + 3299) * UNDERSTORY_POOL.length)];
    const h = pick > 0.55 ? 0.9 + hash(i + 3313) * 1.0 : 0.45 + hash(i + 3347) * 0.65;
    tryScatter(key, x, z, h, {
      yRatio: key === 'fol_fallen_leafy_branch' || key === 'fol_creeping_groundcover' ? 0.30 : 0.44,
      flip: hash(i * 41 + 3371) > 0.5,
      lanePad: 0.5,
      solidPad: 0.35,
    });
  }

  // 3. Soft single-plant wild grass, ferns, wildflowers & mossy stones hugging clearing edges & lanes
  for (let i = 0; i < 180; i++) {
    const x = -28 + hash(i * 13 + 3307) * 56;
    const z = -34 + hash(i * 17 + 3413) * 76;
    if (Math.hypot(x - VILLAGE_LANES.green.cx, z - VILLAGE_LANES.green.cz) < VILLAGE_LANES.green.r - 1.6) continue;
    if (isVillageLane(x, z, 0.22)) continue;
    if (isGardenBed(x, z, 0.25)) continue;
    const pick = hash(i * 23 + 3517);
    const isFlower = pick > 0.78;
    const isRock = pick > 0.92;
    const key = isRock
      ? MOSS_ROCK_SMALL[Math.floor(hash(i * 29 + 3613) * MOSS_ROCK_SMALL.length)]
      : isFlower
        ? WILDFLOWER_POOL[Math.floor(hash(i * 31 + 3719) * WILDFLOWER_POOL.length)]
        : EDGE_FLORA_POOL[Math.floor(hash(i * 37 + 3821) * EDGE_FLORA_POOL.length)];
    const h = isRock ? 0.28 + hash(i + 3907) * 0.26 : isFlower ? 0.34 + hash(i + 4001) * 0.28 : 0.34 + hash(i + 4111) * 0.50;
    tryScatter(key, x, z, h, {
      rock: isRock,
      yRatio: key === 'fol_creeping_groundcover' || key === 'fol_fallen_leafy_branch' ? 0.30 : 0.40,
      flip: hash(i * 41 + 4211) > 0.5,
      shadow: h > 0.42 || isRock,
      lanePad: 0.22,
      solidPad: 0.24,
    });
  }


  // 3b. Distinct planted lots and north orchard ground cover. Keep the
  // lane centers, actual front doors, benches and orchard paths unobstructed.
  for (let i = 0; i < 470; i++) {
    const x = -102 + hash(i * 31 + 13703) * 204;
    const z = -146 + hash(i * 37 + 13813) * 204;
    if (Math.abs(x) < 42 && z > -42) continue; // original authored core untouched
    if (inSouthTunnel(x, z, false)) continue;
    const rim = Math.abs(x) > 63 || z < -123;
    const r = hash(i * 41 + 13901);
    const isRock = r > 0.92;
    const pool = isRock ? MOSS_ROCK_SMALL :
      rim && r > 0.48 ? EDGE_BUSH_POOL :
      r > 0.72 ? WILDFLOWER_POOL : EDGE_FLORA_POOL;
    const k = pool[Math.floor(hash(i * 43 + 14009) * pool.length)];
    const h = isRock ? 0.34 + hash(i * 47 + 14107) * 0.43 :
      rim ? 0.54 + hash(i * 53 + 14213) * 0.98 : 0.28 + hash(i * 47 + 14309) * 0.66;
    tryScatter(k, x, z, h, {
      rock: isRock, flip: hash(i * 59 + 14411) > 0.5,
      yRatio: k === 'fol_fallen_leafy_branch' || k === 'fol_creeping_groundcover' ? 0.30 : 0.40,
      shadow: h > 0.42 || isRock, lanePad: 0.40, solidPad: 0.35,
    });
  }



  // Dense low foliage uses only a few texture-key batches, not hundreds of
  // separately sorted sprite draws. Instance records keep native grounded
  // dimensions, deterministic variation, and camera-facing quad semantics.
  const lowPlantSites=[];
  const lowPlantMats=[];
  const lowPlantMeshes=[];
  const blightCenter={value:new T.Vector2(VILLAGE_ROSE_MEADOW.x,VILLAGE_ROSE_MEADOW.z)};
  const blightRadius={value:0};
  const blightStrength={value:0};
  const lowPlantTime={value:0};
  const lowPlantSway={value:.38};
  const lowPlantWind={value:new T.Vector2(1,0)};
  const lowPlantSpeed={value:0};
  const volumeEye={value:new T.Vector2(95,25)},volumeRadius={value:0};
  function setMeadowBlood(strength){ if(Number.isFinite(strength))u.uMeadowBlood.value=clamp01(strength); }
  function setMeadowBloom(strength){ if(Number.isFinite(strength))u.uMeadowBloom.value=clamp01(strength); }
  function getMeadowState(){
    return {blood:u.uMeadowBlood.value,bloom:u.uMeadowBloom.value,skyLift:u.uMeadowSkyLift.value,direct:u.uMeadowDirect.value,shadowCount:plantShadows.count,nightGlow:u.uMeadowNightGlow.value,horizonFlowers:lowPlantSites.filter(p=>p.planting==='meadow_horizon').length,
      grass:meadowGrass.count,grassArt:lowPlantSites.filter(p=>p.planting.startsWith('meadow_grass')||p.planting==='meadow_fill_grass').length,fillCount:coverPlan.length,understoryCount:underPlan.length,volume:{count:volumeFlowers.count,...volumeFlowers.getState(),batches:volumeFlowers.meshes.length},
      wind:{x:lowPlantWind.value.x,z:lowPlantWind.value.y,speed:lowPlantSpeed.value,sway:lowPlantSway.value}};
  }
  function setFlowerBlight(worldX,worldZ,radius,strength) {
    if (!Number.isFinite(worldX) || !Number.isFinite(worldZ) || !Number.isFinite(radius) || !Number.isFinite(strength)) return;
    blightCenter.value.set(worldX-O,worldZ-O);
    blightRadius.value=Math.max(0,radius);
    blightStrength.value=radius>0?clamp01(strength):0;
  }
  function getFlowerBlight() {
    return {x:O+blightCenter.value.x,z:O+blightCenter.value.y,radius:blightRadius.value,strength:blightStrength.value};
  }
  function queueLowPlant(key,x,z,h,planting,{spread=1,yRatio=.42,shade=1,recovery=0,scenicGround=null}={}) {
    if(key.startsWith("meadow_grass_") && meadowClearing(x,z)>.08)return;
    const img=IM[key]; if(!img) return null;
    const frames=key.startsWith('meadow_grass_')?4:1;
    const aspect=(img.naturalWidth||img.width)/((img.naturalHeight||img.height)*frames);
    const localGround=villageElevationLocal(x,z),groundY=Number.isFinite(scenicGround)?scenicGround:localGround,w=h*aspect*spread;
    const site={key,x,z,h,w,y:groundY+h*yRatio,groundY,groundOffset:groundY-localGround+h*yRatio,planting,shade,recovery,yRatio};
    lowPlantSites.push(site); return site;
  }
  function buildLowPlantBatches() {
    const byKey=new Map();
    for (const p of lowPlantSites) {
      if(!byKey.has(p.key)) byKey.set(p.key,[]);
      byKey.get(p.key).push(p);
    }
    const plane=new T.PlaneGeometry(1,1), dummy=new T.Object3D(), color=new T.Color();
    for(const [key,items] of byKey) {
      const tex=getTex(key), flowerKind=/^fol_(meadow|rose)_/.test(key)?1:0;
      const grassStrip=key.startsWith('meadow_grass_')?1:0;
      if(!tex)continue;
      const mat=new T.MeshBasicMaterial({
        map:tex,color:0xa7b2a0,alphaTest:.48,transparent:false,
        side:T.DoubleSide,fog:true,depthWrite:true,
      });
      mat.customProgramCacheKey=()=> 'village-grounded-native-billboard-v17';
      mat.onBeforeCompile=shader=>{
        Object.assign(shader.uniforms,fieldUniforms);
        shader.uniforms.uMeadowTime=lowPlantTime;
        shader.uniforms.uGrassStrip={value:grassStrip};
        shader.uniforms.uMeadowAirDay=u.day;shader.uniforms.uMeadowAirColor=u.uMeadowAirColor;shader.uniforms.uMeadowAirRange=u.uMeadowAirRange;
        shader.uniforms.uMeadowSway=lowPlantSway;
        shader.uniforms.uMeadowWind=lowPlantWind;
        shader.uniforms.uMeadowSpeed=lowPlantSpeed;
        shader.uniforms.uGustOrigin=windUniforms.uGustOrigin;shader.uniforms.uGustPhase=windUniforms.uGustPhase;shader.uniforms.uGustEnv=windUniforms.uGustEnv;shader.uniforms.uStorm=windUniforms.uStorm;shader.uniforms.uWalker=windUniforms.uWalker;
        shader.uniforms.uVolumeEye=volumeEye;shader.uniforms.uVolumeRadius=volumeRadius;
        shader.uniforms.uMeadowBlood=u.uMeadowBlood;
        shader.uniforms.uMeadowBloom=u.uMeadowBloom;
        shader.uniforms.uMeadowSkyLift=u.uMeadowSkyLift;
        shader.uniforms.uMeadowNightGlow=u.uMeadowNightGlow;
        shader.uniforms.uMeadowSolar=u.uMeadowSolar;
        shader.uniforms.uMeadowDirect=u.uMeadowDirect;
        shader.uniforms.uMeadowWarm=u.uMeadowWarm;
        shader.uniforms.uFlowerBlightCenter=blightCenter;
        shader.uniforms.uFlowerBlightRadius=blightRadius;
        shader.uniforms.uFlowerBlightStrength=blightStrength;
        shader.uniforms.uFlowerKind={value:flowerKind};
        shader.vertexShader=`
uniform float uMeadowTime,uMeadowSway,uFlowerBlightRadius,uFlowerBlightStrength,uFlowerKind,uGrassStrip;
${GUST_GLSL}
uniform vec4 uWalker;
uniform vec2 uFlowerBlightCenter,uMeadowWind;
uniform float uMeadowSpeed,uMeadowBlood,uMeadowBloom,uMeadowSkyLift;
uniform vec3 uMeadowSolar;
varying vec2 vRootXZ,vLeafUV;varying vec3 vLeafPoint,vLeafRight,vLeafFront,vTuftNormal;varying float vRootY,vPlantDepth,vPlantTip,vPlantLightSide;
attribute vec2 meadowRecovery;
attribute float meadowVolume;
attribute vec3 meadowRootNormal;
uniform vec2 uVolumeEye;
uniform float uVolumeRadius;
${MEADOW_VOLUME_LOD_GLSL}
varying float vFlowerBlight,vMeadowBlood,vMeadowBloom,vMeadowLift,vMeadowReveal,vMeadowFlowerRegion;
`+shader.vertexShader.replace('#include <uv_vertex>',`
 #include <uv_vertex>
 #ifdef USE_MAP
 if(uGrassStrip>.5){float phase=fract(sin(dot(instanceMatrix[3].xz,vec2(3.891,7.213)))*1531.19)*4.;float frame=mod(floor(uMeadowTime*(.48+.24*uMeadowSpeed)+phase),6.);frame=frame<=3.?frame:6.-frame;if(uMeadowSway<=.001)frame=floor(phase);vMapUv.x=(vMapUv.x*.985+.0075+frame)*.25;}
 #endif
`).replace('#include <project_vertex>',`
 vec4 mvPosition=modelViewMatrix*instanceMatrix[3];
 vec2 localGround=instanceMatrix[3].xz;vRootXZ=localGround;vRootY=instanceMatrix[3].y;
 float billboardWidth=length(instanceMatrix[0].xyz);
 float billboardHeight=length(instanceMatrix[1].xyz);
 float tip=clamp(transformed.y+.5,0.,1.);
 vPlantTip=tip;
 vec3 solarView=(modelViewMatrix*vec4(uMeadowSolar,0.)).xyz;
 vPlantLightSide=clamp(.5+transformed.x*solarView.x+abs(solarView.z)*.23,0.,1.);
 // Wind carries coherent travelling waves across world X/Z. Project the
 // actual weather bearing into the current view, not a left/right screen wobble.
 float along=dot(localGround,uMeadowWind);
 float across=dot(localGround,vec2(-uMeadowWind.y,uMeadowWind.x));
 float wave=sin(along*.38-uMeadowTime*(1.25+uMeadowSpeed*.65)+sin(across*.13)*.7);
 float gust=.22+.45*gustWaveAt(localGround+vec2(${O}.0),uMeadowWind,uGustPhase,uGustEnv)+.16*wave;
 vec3 bend=(modelViewMatrix*vec4(uMeadowWind.x,0.,uMeadowWind.y,0.)).xyz;
 vec3 bendOffset=bend*gust*uMeadowSway*.25*billboardHeight*tip*tip;
 vec2 trail=uWalker.zw-uWalker.xy;
 vec2 worldPlant=localGround+vec2(${O}.0);
 float kTrail=clamp(dot(worldPlant-uWalker.xy,trail)/max(.001,dot(trail,trail)),0.,1.);
 vec2 away=worldPlant-uWalker.xy-kTrail*trail;
 float tread=(1.-smoothstep(.10,1.0,length(away)))*(1.-.5*kTrail)*tip*tip;
 bendOffset+=(modelViewMatrix*vec4(away.x*.21,-.36,away.y*.21,0.)).xyz*tread*billboardHeight;
 float growth=meadowRecovery.x<=0.?1.:smoothstep(meadowRecovery.x-.045,meadowRecovery.x+.045,uMeadowBloom);
 vMeadowReveal=growth*(1.-meadowVolume*meadowVolumePick(localGround,uVolumeRadius,uVolumeEye));
 mvPosition+=vec4(transformed.x*billboardWidth*growth, (transformed.y+meadowRecovery.y)*billboardHeight*growth-meadowRecovery.y*billboardHeight,0.,0.);
 mvPosition.xyz+=bendOffset*growth;
 vPlantDepth=max(0.,-mvPosition.z);
 mat3 invView=transpose(mat3(viewMatrix));
 vLeafPoint=cameraPosition+invView*mvPosition.xyz-vec3(${O}.0,0.,${O}.0);
 vLeafRight=normalize(vec3(invView[0].x,0.,invView[0].z));
 vLeafFront=normalize(vec3(invView[2].x,0.,invView[2].z));vLeafUV=uv;vTuftNormal=meadowRootNormal;
 gl_Position=projectionMatrix*mvPosition;
 float distFlower=length(localGround-uFlowerBlightCenter);
 float flowerRadius=max(.001,uFlowerBlightRadius);
 vFlowerBlight=uFlowerKind*uFlowerBlightStrength*(1.-smoothstep(flowerRadius*.58,flowerRadius,distFlower));
 float meadowR=length((localGround-vec2(95.,25.))/vec2(27.,16.));
 float meadow=1.-smoothstep(.62,1.15,meadowR);
 float horizon=smoothstep(103.,132.,localGround.x)*(1.-smoothstep(50.,81.,abs(localGround.y-25.)))*(1.-smoothstep(239.,286.,localGround.x));
 vMeadowFlowerRegion=max(meadow,horizon)*uFlowerKind;
 vMeadowLift=max(meadow,horizon)*uMeadowSkyLift;
 vMeadowBlood=(1.-smoothstep(.77,1.14,meadowR))*uMeadowBlood;
 vMeadowBloom=meadow*uMeadowBloom*uFlowerKind;
`);
        shader.fragmentShader=FIELD_LIGHT+'varying vec2 vRootXZ,vLeafUV;varying vec3 vLeafPoint,vLeafRight,vLeafFront,vTuftNormal;varying float vRootY,vPlantDepth;\n'+MEADOW_AIR_GLSL+'\nuniform float uMeadowAirDay;\n'+'uniform float uGrassStrip;varying float vFlowerBlight,vMeadowBlood,vMeadowBloom,vMeadowLift,vMeadowReveal,vPlantTip,vPlantLightSide,vMeadowFlowerRegion;uniform float uMeadowDirect,uMeadowWarm,uMeadowNightGlow;\n'+shader.fragmentShader.replace('#include <colorspace_fragment>','if(region<.01){gl_FragColor=linearToOutputTexel(gl_FragColor);}').replace('#include <tonemapping_fragment>','').replace('#include <opaque_fragment>','#include <opaque_fragment>\n if(region>.98)gl_FragColor.a=mix(1.,.125,fieldReceiver());').replace('#include <alphatest_fragment>',`
 #include <alphatest_fragment>
 if(vMeadowReveal<.012)discard;
 float region=max(uGrassStrip,max(vMeadowFlowerRegion,smoothstep(45.,65.,vRootXZ.x)));
 vec3 paint=diffuseColor.rgb/max(diffuse,vec3(.01));
 if(uGrassStrip>.5){
   float value=dot(paint,vec3(.30,.59,.11));
   float detail=1.-smoothstep(6.,27.,vPlantDepth);
   // The distant card depicts many unresolved blades: filter the authored
   // contrast, not the sunlight. Avoid whole-card hard bright/dark stripes.
   float tone=mix((.84+value*.64)*mix(.88,1.08,vPlantTip),(.63+value*1.36)*mix(.73,1.22,vPlantTip),detail);
   paint=leafTone(mix(vRootXZ,vLeafPoint.xz,.55),tone);
 }else{
   paint*=mix(.67,1.,smoothstep(.02,.48,vPlantTip));
   paint*=1.+vMeadowBloom*vMeadowLift*.17;
 }
 // Preserve dense flower cover, but distant petals converge toward the native turf
 // and form legible color drifts instead of high-contrast subpixel confetti.
 float farPlant=smoothstep(25.,95.,vPlantDepth)*uMeadowAirDay;
 if(uGrassStrip<.5)paint=mix(paint,leafTone(vRootXZ,1.23),.54*farPlant*region);
 vec3 leafNormal=paintedReliefNormal(vLeafRight,vLeafFront,vLeafUV,.75);
 // A grass strip contains several different bent blades, not one vertical
 // card. Infer their independent world headings from the planted instance
 // and a continuous curve across the painted leaves. The real close
 // blades use their own triangle normals. Thin leaves transmit sunlight.
 if(uGrassStrip>.5){
   float az=6.283185*fract(sin(dot(vRootXZ,vec2(17.13,57.17)))*43758.5453);
   az+=1.2*(vLeafUV.x-.5)+.36*sin(vLeafUV.x*12.+az);
   float tilt=.95+.6*vPlantTip;
   leafNormal=normalize(vec3(cos(az)*.72,tilt,sin(az)*.72));
 }
 else leafNormal=normalize(leafNormal+vec3(0.,.46*smoothstep(.45,.9,vPlantTip),0.));
 float visibility=fieldVisibility(vLeafPoint);
 vec3 energy=worldIrradiance(leafNormal,fieldSun,fieldDay,fieldDirect,fieldWarm,visibility,mix(.45,.60,uGrassStrip),fieldFlash,fieldMoon);
 if(uGrassStrip>.5){
   // Average four opposing blade headings around the actual local terrain
   // normal once a tuft is too small to resolve. This preserves sunlight
   // direction, slope response and world shadow, with no extra depth taps.
   vec3 n=normalize(vTuftNormal);
   vec3 t=normalize(cross(n,vec3(0.,0.,1.))),b=normalize(cross(t,n));
   vec3 average=(worldIrradiance(normalize(n+t*.75),fieldSun,fieldDay,fieldDirect,fieldWarm,visibility,.60,fieldFlash,fieldMoon)+
      worldIrradiance(normalize(n-t*.75),fieldSun,fieldDay,fieldDirect,fieldWarm,visibility,.60,fieldFlash,fieldMoon)+
      worldIrradiance(normalize(n+b*.75),fieldSun,fieldDay,fieldDirect,fieldWarm,visibility,.60,fieldFlash,fieldMoon)+
      worldIrradiance(normalize(n-b*.75),fieldSun,fieldDay,fieldDirect,fieldWarm,visibility,.60,fieldFlash,fieldMoon))*.25;
   energy=mix(energy,average,smoothstep(6.,27.,vPlantDepth));
 }
 vec3 lit=paint*energy;
 diffuseColor.rgb=mix(diffuseColor.rgb,lit,region);
 // Petal-only bioluminescence: preserve color pattern, not green leaves
 // or stems. The brightness lives on moving native flower geometry.
 vec3 pigmentRGB=sqrt(max(diffuseColor.rgb,vec3(0.)));
 float pigment=smoothstep(.045,.20,max(pigmentRGB.r,pigmentRGB.b)-pigmentRGB.g*.70);
 float emission=pigment*smoothstep(.16,.54,vPlantTip)*vMeadowFlowerRegion*uMeadowNightGlow;
 vec3 petalEmission=pigmentRGB/max(.18,max(max(pigmentRGB.r,pigmentRGB.g),pigmentRGB.b));
 diffuseColor.rgb+=mix(petalEmission,vec3(.45,.82,1.),.22)*emission*1.95;
 float deadTone=dot(diffuseColor.rgb,vec3(.30,.59,.11));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(deadTone*.085),clamp(vFlowerBlight,0.,1.));
 vec3 bloodTone=vec3(deadTone*.30+.045,deadTone*.026,deadTone*.04);
 diffuseColor.rgb=mix(diffuseColor.rgb,bloodTone,vMeadowBlood*.92);
 `).replace('#include <fog_fragment>','#include <fog_fragment>\n#ifdef USE_FOG\n gl_FragColor.rgb=meadowAerial(gl_FragColor.rgb,vFogDepth,uMeadowAirDay,vMeadowBlood);\n#endif');
      };
      const batchGeometry=plane.clone();
      const recovery=new Float32Array(items.length*2),vol=new Float32Array(items.length),rootN=new Float32Array(items.length*3);
      const normalAt=(x,z)=>x>=164?meadowRidgeGroundAt(x,z,villageElevationLocal):villageElevationLocal(x,z);
      for(let i=0;i<items.length;i++){
        const p=items[i];recovery[i*2]=p.recovery;recovery[i*2+1]=p.yRatio;vol[i]=isVolumetricFlower(p)?1:0;
        const nx=(normalAt(p.x-.2,p.z)-normalAt(p.x+.2,p.z))/.4,nz=(normalAt(p.x,p.z-.2)-normalAt(p.x,p.z+.2))/.4;
        const mag=Math.hypot(nx,1,nz);rootN.set([nx/mag,1/mag,nz/mag],i*3);
      }
      batchGeometry.setAttribute('meadowRecovery',new T.InstancedBufferAttribute(recovery,2));
      batchGeometry.setAttribute('meadowVolume',new T.InstancedBufferAttribute(vol,1));
      batchGeometry.setAttribute('meadowRootNormal',new T.InstancedBufferAttribute(rootN,3));
      const mesh=new T.InstancedMesh(batchGeometry,mat,items.length);
      mesh.name='fol_village_low_'+key;
      mesh.userData.key=key;
      mesh.userData.villageLowPlantBatch=true;
      for(let i=0;i<items.length;i++){
        const p=items[i];
        dummy.position.set(p.x,p.y,p.z);dummy.scale.set(p.w,p.h,1);
        dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
        color.setRGB(p.shade,p.shade,p.shade);mesh.setColorAt(i,color);
      }
      mesh.instanceMatrix.needsUpdate=true;
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
      mesh.computeBoundingSphere();group.add(mesh);lowPlantMats.push(mat);lowPlantMeshes.push(mesh);
    }
  }

  // 3c. Straggling wild grass and individual flowers spilling across the
  // shoulders of actual lanes. The middle stays readable and doors stay open.
  const shoulderPlantCount = 3;
  const shoulderCenters = new Set();
  for (let li = 0; li < VILLAGE_LANES.segments.length; li++) {
    const road = VILLAGE_LANES.segments[li], dx = road.x1-road.x0, dz = road.z1-road.z0;
    const len = Math.hypot(dx,dz);
    if (len < 1.2) continue;
    const nx = -dz/len, nz = dx/len;
    const n = Math.max(1, Math.floor(len/1.70));
    for (let i=0;i<n;i++) {
      for (let side of [-1,1]) {
        const seed = li*11713+i*607+side*211+17403;
        // Patches are interrupted by ruts, not a tidy repeated border.
        if (hash(seed+1) < .22) continue;
        const t=(i+.42+(hash(seed+2)-.5)*.55)/n;
        const cx=road.x0+dx*t+nx*road.halfW*side*.92;
        const cz=road.z0+dz*t+nz*road.halfW*side*.92;
        const sk = Math.round(cx*1.15)+':'+Math.round(cz*1.15);
        if (shoulderCenters.has(sk)) continue;
        shoulderCenters.add(sk);
        const count = 1+Math.floor(hash(seed+5)*shoulderPlantCount);
        for(let j=0;j<count;j++) {
          const px = cx+(hash(seed+j*17+7)-.5)*1.20;
          const pz = cz+(hash(seed+j*19+11)-.5)*1.20;
          if (isVillageRoseMeadow(px,pz,.3) || isVillageLane(px,pz,-.70)) continue;
          if (nearAnyDoor(px,pz,1.45) || nearAnyInspect(px,pz,1.1) || overlapsSolid(px,pz,.20)) continue;
          const pick = hash(seed+j*31+17);
          const key = pick < .69 ? 'fol_tall_wild_grass' : pick < .87 ?
            'fol_creeping_groundcover' : WILDFLOWER_POOL[pick < .945 ? 0 : 1];
          const h=.23+hash(seed+j*37+19)*.36;
          queueLowPlant(key,px,pz,h,'lane_shoulder',{yRatio:key==='fol_creeping_groundcover'?.30:.42,shade:.91+hash(seed+j*41+23)*.13});
        }
      }
    }
  }

  // Overgrown low flowerbeds near the homes and school. The rough ellipse in
  // the surface texture underlies this mixed scatter, rather than an opaque
  // rectangle or a new obstacle that could obstruct an entrance.
  for (let i=0;i<VILLAGE_FLOWERBEDS.length;i++) {
    const b=VILLAGE_FLOWERBEDS[i];
    const count=Math.max(9,Math.round(b.rx*b.rz*13));
    for (let j=0;j<count;j++) {
      const seed=i*733+j*83+18831, angle=hash(seed+1)*Math.PI*2, q=Math.sqrt(hash(seed+3))*.91;
      const px=b.x+Math.cos(angle)*b.rx*q,pz=b.z+Math.sin(angle)*b.rz*q;
      if (nearAnyDoor(px,pz,1.30) || nearAnyInspect(px,pz,1.05) || overlapsSolid(px,pz,.11)) continue;
      const pick=hash(seed+7);
      const key=pick<.30?'fol_tall_wild_grass':pick<.48?'fol_creeping_groundcover':
        pick<.74?'fol_white_wildflower_patch':'fol_yellow_flower_patch';
      const h=.30+hash(seed+11)*.33;
      queueLowPlant(key,px,pz,h,'flowerbed:'+b.id,{yRatio:key==='fol_creeping_groundcover'?.30:.42,shade:.94+hash(seed+17)*.12});
    }
  }


  // 3d. A large, low wildflower carpet: multiple softly interleaved color
  // drifts on a jittered spacing, not formal shrub rows or an arena ring.
  const meadow=VILLAGE_ROSE_MEADOW;
  const flowerColors=['blue','white','yellow','pink','red','lavender','orange','lupine','cream'];
  function carpetPlant(x,z,seed,planting,recovery=0,spreadScale=1) {
    const d=meadowDrift(x,z),pick=hash(seed+3);
    const horizon=planting==='meadow_horizon';
    if(pick>Math.min(.98,d.cover*(recovery?1.35:1)))return;
    const color=d.color,variant=hash(seed+13)<.71?'a':'b';
    const h=Math.min(.64,(.30+hash(seed+17)*.31)*(.84+.27*d.cover));
    queueLowPlant('fol_meadow_'+color+'_'+variant,x,z,h,planting,{
      spread:(variant==='a'?1.32:1.24)*spreadScale,shade:.83+hash(seed+23)*.23,recovery,
    });
  }
  // Small blossoms across the entire valley floor (including its center);
  // leave just the faint western footpath clear. No collidable flower props.
  for(let row=0;row<45;row++)for(let col=0;col<76;col++){
    const seed=row*761+col*97+20903;
    if(hash(seed+1)<.04)continue;
    const x=meadow.x-26.5+col*.72+(hash(seed+7)-.5)*.55;
    const z=meadow.z-15.6+row*.72+(hash(seed+9)-.5)*.55;
    if(!isVillageRoseMeadow(x,z,-.30) || isVillageLane(x,z,-.50) || overlapsSolid(x,z,.20))continue;
    carpetPlant(x,z,seed,'wildflower_meadow');
    // A pre-authored offset blossom emerges after the encounter; no rebuild
    // or new colliders when the meadow recovers.
    if(hash(seed+87)<.46){
      const xx=x+.43+(hash(seed+34)-.5)*.25,zz=z+.40+(hash(seed+67)-.5)*.26;
      if(isVillageRoseMeadow(xx,zz,-.3)&&!isVillageLane(xx,zz,-.5)&&!overlapsSolid(xx,zz,.20))
        carpetPlant(xx,zz,seed+37333,'meadow_recovery',.10+hash(seed+53)*.82);
    }
  }
  // The western tread is deliberately sparser, but the encounter center is
  // not an empty arena. Small native blooms break up the grass naturally.
  for(const [dx,dz,h] of [[.7,1.1,.29],[1.15,1.35,.34],[-.2,-1.45,.27]]){
    const x=meadow.x+dx,z=meadow.z+dz;
    if(!isVillageLane(x,z,-.5)&&!overlapsSolid(x,z,.2))queueLowPlant("fol_meadow_white_a",x,z,h,"wildflower_meadow",{spread:1.05,shade:.9});
  }
  // Sparse original rose bushes at the edges, never a surrounding uniform
  // ring. Red/yellow/pink alternate in little pockets among the small blooms.
  const roseColors=['red','yellow','pink'];
  const rosePockets=[[-18,-10],[-8,-13],[14,-10],[18,10],[-15,10],[-23,5]];
  const rosePoints=[];
  for(let i=0;i<rosePockets.length;i++)for(let j=0;j<6;j++){
    const seed=i*733+j*89+23011, [ox,oz]=rosePockets[i];
    const x=meadow.x+ox+(hash(seed+3)-.5)*3.3,z=meadow.z+oz+(hash(seed+5)-.5)*2.35;
    if(!isVillageRoseMeadow(x,z,-.5) || isVillageLane(x,z,.15) || overlapsSolid(x,z,.2) ||
       rosePoints.some(p=>Math.hypot(x-p.x,z-p.z)<1.05))continue;
    const key='fol_rose_'+roseColors[i%3]+(hash(seed+7)<.65?'_a':'_b');
    const site=queueLowPlant(key,x,z,.44+hash(seed+13)*.17,'rose_fringe',{spread:1.06});
    if(site)rosePoints.push({x,z});
  }
  // Distant flowers carry the same field beyond the playable east boundary
  // toward the native rising sun. Horizon cards have no colliders or markers.
  for(let row=0;row<66;row++)for(let col=0;col<69;col++){
    const seed=row*797+col*103+24103;
    const x=124.5+col*1.65+(hash(seed+3)-.5)*1.14,z=-31+row*1.65+(hash(seed+5)-.5)*1.14;
    const fade=clamp01((x-172)/65),side=clamp01((Math.abs(z-25)-40)/27);
    const density=(1-.48*fade)*(1-.42*side);
    if(hash(seed+1)>density*.92 || x<=VILLAGE_LOCAL_BOUNDS.x1)continue;
    carpetPlant(x,z,seed,'meadow_horizon',0,1.37+fade*.70);
  }
  // Lush, art-directed grass tufts fill the spaces between flowers. The
  // close 3D grass remains; the new detailed alpha clusters replace the
  // expensive distant physical blade layer. No new colliders or map decals.
  if(IM.meadow_grass_lush){
   const kinds=['meadow_grass_lush','meadow_grass_fine','meadow_grass_broad'];
   for(let iz=0;iz<58;iz++)for(let ix=0;ix<82;ix++){
    const seed=ix*7349+iz*1117+817;
    const x=66+ix*.76+(hash(seed+3)-.5)*.64,z=4+iz*.76+(hash(seed+5)-.5)*.64;
    if(!isVillageRoseMeadow(x,z,.65)||isVillageLane(x,z,-.35)||overlapsSolid(x,z,.16))continue;
    const grassy=meadowNoise(x*.17,z*.17,36);
    const density=MEADOW_LOOK.grassDensity*(.38+.62*smooth(.24,.68,grassy))*(1-meadowClearing(x,z)*.78);
    if(hash(seed+7)>density)continue;
    const key=kinds[Math.floor(hash(seed+9)*3)],h=.43+hash(seed+11)*.39;
    queueLowPlant(key,x,z,h,'meadow_grass',{spread:.86+hash(seed+17)*.58,yRatio:.48,shade:.73+hash(seed+13)*.23});
   }
   for(let iz=0;iz<63;iz++)for(let ix=0;ix<68;ix++){
    const seed=ix*8171+iz*1213+9179;
    const x=124.5+ix*1.7+(hash(seed+3)-.5)*1.5,z=-28+iz*1.7+(hash(seed+5)-.5)*1.5;
    if(Math.abs(z-25)>51||hash(seed+7)>MEADOW_LOOK.grassDensity*(.39+.35*meadowNoise(x*.10,z*.10,43))*(1-.5*smooth(165,240,x)))continue;
    queueLowPlant(kinds[Math.floor(hash(seed+9)*3)],x,z,.66+hash(seed+11)*.43,'meadow_grass_horizon',{spread:1.20+hash(seed+19)*.57,yRatio:.48,shade:.75+hash(seed+13)*.22});
   }
  }
  // Fill the bald bands between the existing bowl, grass drifts, and
  // rolling distant valley. Every new instance is a native art card in
  // an existing material batch (not another high-poly flower).
  const coverGround=new Map();
  const coverPlan=makeMeadowCoverLocations({
    existing:lowPlantSites.filter(s=>/^fol_(meadow|rose)_/.test(s.key)||s.key.startsWith('meadow_grass_')),
    nearSpacing:.60,farSpacing:1.18,
    allow(x,z,far){
      if(!far&&(overlapsSolid(x,z,.19)||nearAnyDoor(x,z,1.1)||nearAnyInspect(x,z,1.0)))return false;
      if(x>=164){
        const base=villageElevationLocal(x,z),top=meadowRidgeGroundAt(x,z,villageElevationLocal);
        // Don't plant flowers on the steep exposed alpine cliffs.
        if(top-base>8.5)return false;
        coverGround.set(x+':'+z,top);
      }
      return true;
    }
  });
  for(const p of coverPlan){
    const {x,z,seed,far}=p,drift=meadowDrift(x,z),mix=hash(seed+17);
    const low=meadowClearing(x,z),road=isVillageLane(x,z,-.35);
    // Never fill the rest clearing with a second unrelated flower layer.
    const isFlower=mix<.68*drift.cover*(1-low) && !road;
    const scenicGround=coverGround.get(x+':'+z);
    if(isFlower){
      const variant=hash(seed+13)<.72?'a':'b',height=(.33+hash(seed+19)*.25)*(1-.25*low);
      queueLowPlant('fol_meadow_'+drift.color+'_'+variant,x,z,height,'meadow_fill_flower',{
        spread:far?1.68:1.14,shade:.83+hash(seed+23)*.19,scenicGround
      });
    }else{
      const kinds=['meadow_grass_lush','meadow_grass_fine','meadow_grass_broad'];
      const key=IM.meadow_grass_lush?kinds[hash(seed+9)<.72?1:hash(seed+8)<.5?0:2]:'fol_tall_wild_grass';
      // Short cover around player and paths keeps the silhouette readable,
      // without carving a bald patch into the grass.
      const h=(.35+hash(seed+11)*.34)*(.78+.34*meadowNoise(x*.36,z*.36,51))*(1-.49*low)*(road?.38:1);
      queueLowPlant(key,x,z,h,'meadow_fill_grass',{
        spread:far?1.78:1.39,yRatio:.48,shade:.74+hash(seed+13)*.22,scenicGround
      });
    }
  }
  // Low, actual native groundcover lies against the terrain underneath
  // the flowers and animated tufts; the old exposed ground in between them
  // is now a living carpet rather than a larger upright billboard.
  const underGround=new Map(),underPlan=makeMeadowUnderstoryLocations({
    existing:lowPlantSites,
    allow(x,z,far){
     if(!far&&(overlapsSolid(x,z,.20)||nearAnyDoor(x,z,1.0)||nearAnyInspect(x,z,.9)))return false;
     if(meadowClearing(x,z)>.16+.5*meadowNoise(x*1.4,z*1.4,52))return false;
     const base=villageElevationLocal(x,z);
     const h=x>=164?meadowRidgeGroundAt(x,z,villageElevationLocal):base;
     if(h-base>9.5)return false;
     underGround.set(x+':'+z,h);return true;
    }
  });
  const underTexture=getTex('fol_creeping_groundcover');
  let underMesh=null;
  if(underTexture&&underPlan.length){
    const geo=new T.PlaneGeometry(1,1);
    const mat=new T.MeshBasicMaterial({map:underTexture,color:0xa7b2a0,alphaTest:.46,side:T.DoubleSide,depthWrite:true,fog:true});
    mat.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,fieldUniforms);shader.uniforms.uUnderBlood=u.uMeadowBlood;
      shader.vertexShader='varying vec2 vUnderGround;varying vec3 vUnderPoint,vUnderNormal;varying float vUnderY;\n'+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>\n vUnderGround=instanceMatrix[3].xz;vUnderY=instanceMatrix[3].y;vUnderPoint=(instanceMatrix*vec4(position,1.)).xyz;vUnderNormal=normalize(instanceMatrix[2].xyz);`);
      shader.fragmentShader=FIELD_LIGHT+'uniform float uUnderBlood;varying vec2 vUnderGround;varying vec3 vUnderPoint,vUnderNormal;varying float vUnderY;\n'+shader.fragmentShader.replace('#include <colorspace_fragment>','').replace('#include <tonemapping_fragment>','').replace('#include <opaque_fragment>','#include <opaque_fragment>\n gl_FragColor.a=mix(1.,.125,fieldReceiver());').replace('#include <alphatest_fragment>',`#include <alphatest_fragment>\n float soilL=dot(diffuseColor.rgb/max(diffuse,vec3(.01)),vec3(.3,.59,.11));diffuseColor.rgb=leafTone(vUnderGround,.56+soilL*1.18)*fieldLight(normalize(vUnderNormal),vUnderPoint);\n float q=1.-smoothstep(.77,1.14,length((vUnderGround-vec2(95.,25.))/vec2(27.,16.)));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.38,.12,.17),q*uUnderBlood);`);
    };
    mat.customProgramCacheKey=()=> 'native-meadow-understory';
    const mesh=new T.InstancedMesh(geo,mat,underPlan.length);
    const dummy=new T.Object3D(),normal=new T.Vector3(),forward=new T.Vector3(0,0,1),turn=new T.Quaternion(),color=new T.Color();
    const surface=(x,z)=>x>=164?meadowRidgeGroundAt(x,z,villageElevationLocal):villageElevationLocal(x,z);
    for(let i=0;i<underPlan.length;i++){
     const p=underPlan[i],h=underGround.get(p.x+':'+p.z);
     const nx=(surface(p.x-.20,p.z)-surface(p.x+.20,p.z))/.40,nz=(surface(p.x,p.z-.20)-surface(p.x,p.z+.20))/.40;
     normal.set(nx,1,nz).normalize();dummy.quaternion.setFromUnitVectors(forward,normal);
     turn.setFromAxisAngle(normal,p.angle);dummy.quaternion.premultiply(turn);
     dummy.position.set(p.x,h+.055,p.z);
     dummy.scale.set(p.scale*1.32,p.scale,1);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
     mesh.setColorAt(i,color.setRGB(p.tint,p.tint,p.tint));
    }
    mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
    mesh.name='Meadow native living groundcover';mesh.userData.scenicOnly=true;mesh.userData.instanceCount=underPlan.length;
    mesh.computeBoundingSphere();group.add(mesh);lowPlantMats.push(mat);underMesh=mesh;
  }
  buildLowPlantBatches();
  const meadowGrass=buildMeadowGrass({T,group,hasGrassArt:!!IM.meadow_grass_lush,elevLocal:villageElevationLocal,uniforms:{
    ...fieldUniforms,uTime:lowPlantTime,uWind:lowPlantWind,uSway:lowPlantSway,
    uSolar:u.uMeadowSolar,uDirect:u.uMeadowDirect,uDay:u.day,uBlood:u.uMeadowBlood,
    uFogColor:u.fogColor,uFogDensity:u.fogDensity,uMeadowAirColor:u.uMeadowAirColor,uMeadowAirRange:u.uMeadowAirRange,
  }});
  // Ground-local contact occlusion follows actual grass and flower sites,
  // independent of time of day. Max composition prevents darkening the entire
  // field where several dense clusters overlap.
  const contactW=512,contactH=320,pixels=new Uint8Array(contactW*contactH);
  const stampRoot=(x,z,radius,weight)=>{
    const cx=(x-63)*8,cz=(z-5)*8,r=Math.max(1.3,radius*8);
    for(let j=Math.max(1,Math.floor(cz-r));j<=Math.min(contactH-2,Math.ceil(cz+r));j++)
    for(let i=Math.max(1,Math.floor(cx-r));i<=Math.min(contactW-2,Math.ceil(cx+r));i++){
      const k=j*contactW+i,f=Math.max(0,1-((i+.5-cx)**2+(j+.5-cz)**2)/(r*r));
      pixels[k]=Math.max(pixels[k],Math.round(weight*f*f));
    }
  };
  const roots=meadowGrass.meshes[0].geometry.attributes.aRoot;
  for(let i=0;i<roots.count;i++)stampRoot(roots.getX(i),roots.getZ(i),.23,185);
  for(const p of lowPlantSites)if(p.recovery<=0&&isVillageRoseMeadow(p.x,p.z,.25))
    stampRoot(p.x,p.z,Math.max(.13,Math.min(.38,p.w*.24)),p.key.startsWith('meadow_grass_')?180:145);
  const rootTex=new T.DataTexture(pixels,contactW,contactH,T.RedFormat);
  rootTex.minFilter=rootTex.magFilter=T.LinearFilter;rootTex.needsUpdate=true;
  u.uRestRoots={value:rootTex};
  ground.material.addEventListener('dispose',()=>rootTex.dispose());
  const volumeFlowers=buildMeadowVolumetricFlowers({T,group,sites:lowPlantSites,uniforms:{
    ...fieldUniforms,uVolumeEye:volumeEye,uVolumeRadius:volumeRadius,uTime:lowPlantTime,uWind:lowPlantWind,uSway:lowPlantSway,uSpeed:lowPlantSpeed,
    uSolar:u.uMeadowSolar,uDirect:u.uMeadowDirect,uWarm:u.uMeadowWarm,uDay:u.day,uNight:u.uMeadowNightGlow,
    uBloom:u.uMeadowBloom,uBlood:u.uMeadowBlood,uBlightCenter:blightCenter,uBlightRadius:blightRadius,uBlightStrength:blightStrength,
    uFogColor:u.fogColor,uFogDensity:u.fogDensity,uMeadowAirColor:u.uMeadowAirColor,uMeadowAirRange:u.uMeadowAirRange,
  }});
  const plantShadows=buildMeadowPlantShadows({T,group,sites:lowPlantSites,elevLocal:villageElevationLocal,bloom:u.uMeadowBloom});


  // 4. Layered wall-hugging shrubs, thorny briars, ferns, groundcover & mossy stones around buildings
  for (const b of VILLAGE_BUILDINGS) {
    const isRuin = b.id === 'village_nw_ruin';
    const count = isRuin ? 26 : 19;
    for (let i = 0; i < count; i++) {
      const side = i % 4;
      let px = b.x;
      let pz = b.z;
      const spread = hash(i * 19 + b.x * 31 + b.z * 17 + 5003) * 2 - 1;
      const out = 0.38 + hash(i * 23 + b.z * 13 + 5107) * 0.72;
      if (side === 0) {
        px += spread * b.rx;
        pz -= b.rz + out;
      } else if (side === 1) {
        px += spread * b.rx;
        pz += b.rz + out;
      } else if (side === 2) {
        px -= b.rx + out;
        pz += spread * b.rz;
      } else {
        px += b.rx + out;
        pz += spread * b.rz;
      }
      if (isVillageLane(px, pz, 0.25) || nearAnyDoor(px, pz, 1.85) || nearAnyInspect(px, pz, 1.15)) continue;
      if (b.porch && insideBox(px, pz, b.porch.x0, b.porch.x1, b.porch.z0, b.porch.z1, 0.45)) continue;
      const r = hash(i * 29 + b.x * 7 + 5209);
      const isRock = r > 0.80;
      const key = isRock
        ? MOSS_ROCK_SMALL[Math.floor(hash(i * 31 + 5303) * MOSS_ROCK_SMALL.length)]
        : r > 0.56
          ? EDGE_BUSH_POOL[Math.floor(hash(i * 37 + 5407) * EDGE_BUSH_POOL.length)]
          : r > 0.26
            ? 'fol_fern_clump'
            : 'fol_creeping_groundcover';
      const h = isRock ? 0.30 + hash(i + 5501) * 0.34 : r > 0.56 ? 0.65 + hash(i + 5623) * 0.58 : 0.38 + hash(i + 5717) * 0.44;
      placeSprite(key, px, pz, h, {
        rock: isRock,
        yRatio: key === 'fol_creeping_groundcover' ? 0.30 : 0.42,
        flip: hash(i * 43 + 5801) > 0.5,
      });
    }
  }

  // 5. Fence & mossy stone wall border tufts and stones (respecting wide gates)
  for (let fi = 0; fi < VILLAGE_FENCES.length; fi++) {
    const f = VILLAGE_FENCES[fi];
    const len = Math.hypot(f.x1 - f.x0, f.z1 - f.z0);
    const steps = Math.max(2, Math.floor(len / 1.45));
    const nx = len > 0.01 ? -(f.z1 - f.z0) / len : 0;
    const nz = len > 0.01 ? (f.x1 - f.x0) / len : 0;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const off = (hash(fi * 97 + s * 19 + 6007) < 0.5 ? -1 : 1) * (f.halfThick + 0.26 + hash(fi * 41 + s * 29 + 6101) * 0.34);
      const px = f.x0 + (f.x1 - f.x0) * t + nx * off;
      const pz = f.z0 + (f.z1 - f.z0) * t + nz * off;
      if (isVillageLane(px, pz, 0.2) || nearAnyInspect(px, pz, 1.0)) continue;
      const r = hash(fi * 53 + s * 17 + 6203);
      const isRock = f.kind === 'stone_wall' && r > 0.72;
      const key = isRock
        ? MOSS_ROCK_SMALL[Math.floor(hash(fi * 61 + s * 11 + 6301) * MOSS_ROCK_SMALL.length)]
        : r > 0.52
          ? 'fol_fern_clump'
          : r > 0.28
            ? 'fol_creeping_groundcover'
            : WILDFLOWER_POOL[Math.floor(hash(fi * 67 + s * 7 + 6421) * WILDFLOWER_POOL.length)];
      const h = isRock ? 0.24 + hash(fi * 13 + s + 6529) * 0.20 : 0.32 + hash(fi * 17 + s + 6619) * 0.34;
      placeSprite(key, px, pz, h, {
        rock: isRock,
        yRatio: key === 'fol_creeping_groundcover' ? 0.28 : 0.40,
        flip: hash(fi * 71 + s * 23 + 6701) > 0.5,
        shadow: isRock || h > 0.44,
      });
    }
  }

  // 6. Raised garden beds: non-solid wildflowers, herbs, ferns & tufts sprouting from the soil surface
  for (let gi = 0; gi < VILLAGE_GARDENS.length; gi++) {
    const gd = VILLAGE_GARDENS[gi];
    for (let bi = 0; bi < gd.beds.length; bi++) {
      const bed = gd.beds[bi];
      const count = Math.max(5, Math.round(bed.rx * bed.rz * 6.5));
      for (let i = 0; i < count; i++) {
        const px = bed.x + (hash(gi * 101 + bi * 37 + i * 13 + 7001) - 0.5) * (bed.rx * 1.65);
        const pz = bed.z + (hash(gi * 107 + bi * 41 + i * 19 + 7103) - 0.5) * (bed.rz * 1.65);
        const key = GARDEN_PLANT_POOL[Math.floor(hash(gi * 113 + bi * 43 + i * 23 + 7207) * GARDEN_PLANT_POOL.length)];
        const h = 0.28 + hash(gi * 127 + bi * 47 + i * 29 + 7309) * 0.36;
        placeSprite(key, px, pz, h, {
          baseY: bed.h - 0.04,
          yRatio: 0.44,
          shadow: false,
          flip: hash(gi * 131 + bi * 53 + i * 31 + 7411) > 0.5,
        });
      }
    }
  }

  // 7. Decorative overgrown interior inside the NW collapsed stone cottage shell
  const ruin = VILLAGE_BUILDINGS.find(b => b.id === 'village_nw_ruin');
  if (ruin) {
    const ruinProps = [
      ['fol_fern_clump', ruin.x - 1.3, ruin.z + 0.65, 0.78, 0.42, false],
      ['fol_fern_clump', ruin.x + 0.85, ruin.z + 1.15, 0.66, 0.42, false],
      ['fol_thorny_shrub', ruin.x - 2.35, ruin.z + 1.35, 0.92, 0.42, false],
      ['fol_thorny_shrub', ruin.x + 2.55, ruin.z + 0.25, 0.88, 0.42, false],
      ['fol_creeping_groundcover', ruin.x - 0.2, ruin.z - 0.4, 0.62, 0.30, false],
      ['fol_creeping_groundcover', ruin.x + 1.8, ruin.z - 1.2, 0.56, 0.30, false],
      ['fol_white_wildflower_patch', ruin.x + 2.0, ruin.z + 0.95, 0.50, 0.38, false],
      ['fol_fallen_leafy_branch', ruin.x - 1.5, ruin.z - 1.0, 0.56, 0.30, false],
      ['rok_41', ruin.x - 1.9, ruin.z - 0.3, 0.46, 0.38, true],
      ['rok_35', ruin.x + 0.4, ruin.z - 1.2, 0.38, 0.38, true],
      ['rok_44', ruin.x + 2.2, ruin.z - 1.1, 0.40, 0.38, true],
    ];
    for (const [k, x, z, h, yRatio, rock] of ruinProps) {
      placeSprite(k, x, z, h, { yRatio, rock, shadow: false });
    }
  }

  // 8. Pale-Blossom Root Hollow halo (back orchard seepage basin & collapsed walls)
  if (hollow) {
    const hollowHalo = [
      // Pale wildflowers & reeds encircling the cold seepage basin (clear of inspectLocal (0.5, -23.4))
      ['fol_marsh_reeds', hollow.x - 2.25, hollow.z - 1.35, 1.18, 0.42, false],
      ['fol_cattails', hollow.x + 2.35, hollow.z - 1.25, 1.32, 0.44, false],
      ['fol_marsh_reeds', hollow.x + 2.55, hollow.z + 0.45, 1.05, 0.42, false],
      ['fol_cattails', hollow.x - 2.45, hollow.z + 0.65, 1.18, 0.44, false],
      ['fol_white_wildflower_patch', hollow.x - 2.05, hollow.z + 1.85, 0.56, 0.38, false],
      ['fol_white_wildflower_patch', hollow.x + 2.15, hollow.z + 1.75, 0.54, 0.38, false],
      ['fol_white_wildflower_patch', hollow.x - 3.65, hollow.z - 2.25, 0.58, 0.38, false],
      ['fol_white_wildflower_patch', hollow.x + 3.65, hollow.z - 2.15, 0.56, 0.38, false],
      ['fol_white_wildflower_patch', hollow.x - 1.25, hollow.z - 2.55, 0.52, 0.38, false],
      ['fol_white_wildflower_patch', hollow.x + 1.85, hollow.z - 2.45, 0.54, 0.38, false],
      ['fol_fern_clump', hollow.x - 2.85, hollow.z - 0.15, 0.86, 0.42, false],
      ['fol_fern_clump', hollow.x + 2.95, hollow.z - 0.25, 0.84, 0.42, false],
      ['fol_thorny_shrub', hollow.x - 4.35, hollow.z - 3.25, 1.15, 0.42, false],
      ['fol_thorny_shrub', hollow.x + 4.45, hollow.z - 3.15, 1.12, 0.42, false],
      ['fol_creeping_groundcover', hollow.x - 1.85, hollow.z - 2.25, 0.64, 0.30, false],
      ['fol_creeping_groundcover', hollow.x + 1.95, hollow.z - 2.15, 0.64, 0.30, false],
      ['fol_creeping_groundcover', hollow.x - 3.15, hollow.z - 1.65, 0.60, 0.30, false],
      ['fol_creeping_groundcover', hollow.x + 3.25, hollow.z - 1.55, 0.62, 0.30, false],
      // Mossy boulders spilling across the broken north/side orchard wall breaches
      ['rok_04', hollow.x - 3.25, -30.7, 0.78, 0.38, true],
      ['rok_02', hollow.x + 3.85, -30.6, 0.74, 0.38, true],
      ['rok_40', hollow.x - 2.35, hollow.z - 2.65, 0.42, 0.38, true],
      ['rok_43', hollow.x + 2.45, hollow.z - 2.60, 0.44, 0.38, true],
      ['rok_35', hollow.x - 1.55, hollow.z + 2.25, 0.32, 0.38, true],
      ['rok_37', hollow.x + 2.35, hollow.z + 1.95, 0.34, 0.38, true],
    ];
    for (const [k, x, z, h, yRatio, rock] of hollowHalo) {
      placeSprite(k, x, z, h, { yRatio, rock, shadow: rock || h > 0.7 });
    }
  }

  // 9. Moss-Veiled Stone Effigy plinth dressing (clear of inspectLocal (-7.0, -3.8))
  const effigy = VILLAGE_LANDMARKS.stoneEffigy;
  if (effigy) {
    const effigyRing = [
      ['fol_creeping_groundcover', effigy.x - 1.15, effigy.z - 0.55, 0.52, 0.30, false],
      ['fol_creeping_groundcover', effigy.x + 1.05, effigy.z - 0.85, 0.48, 0.30, false],
      ['fol_white_wildflower_patch', effigy.x - 1.28, effigy.z + 0.48, 0.48, 0.38, false],
      ['fol_white_wildflower_patch', effigy.x + 0.62, effigy.z - 1.28, 0.46, 0.38, false],
      ['fol_thorny_shrub', effigy.x - 1.35, effigy.z - 1.25, 0.96, 0.42, false],
      ['fol_fern_clump', effigy.x + 1.28, effigy.z - 0.25, 0.72, 0.42, false],
      ['rok_40', effigy.x - 0.95, effigy.z + 0.98, 0.34, 0.38, true],
      ['rok_37', effigy.x + 0.15, effigy.z + 1.18, 0.28, 0.38, true],
      ['rok_35', effigy.x - 0.28, effigy.z - 1.25, 0.32, 0.38, true],
    ];
    for (const [k, x, z, h, yRatio, rock] of effigyRing) {
      placeSprite(k, x, z, h, { yRatio, rock, shadow: rock || h > 0.6 });
    }
  }

  // 10. Small mossy accents around well base, entry pillars, milepost & handcart (clear of inspect standpoints)
  const accents = [
    ['rok_40', VILLAGE_WELL.x - 1.28, VILLAGE_WELL.z - 0.85, 0.34, true],
    ['rok_37', VILLAGE_WELL.x + 1.32, VILLAGE_WELL.z - 0.75, 0.28, true],
    ['fol_fern_clump', VILLAGE_WELL.x - 1.35, VILLAGE_WELL.z + 0.35, 0.48, false],
    ['fol_creeping_groundcover', VILLAGE_WELL.x + 1.22, VILLAGE_WELL.z + 0.52, 0.40, false],
    ['fol_fern_clump', VILLAGE_LANDMARKS.entryPillarW.x - 0.65, VILLAGE_LANDMARKS.entryPillarW.z + 0.48, 0.54, false],
    ['fol_yellow_flower_patch', VILLAGE_LANDMARKS.entryPillarW.x - 0.85, VILLAGE_LANDMARKS.entryPillarW.z - 0.45, 0.40, false],
    ['fol_fern_clump', VILLAGE_LANDMARKS.entryPillarE.x + 0.68, VILLAGE_LANDMARKS.entryPillarE.z + 0.45, 0.54, false],
    ['rok_35', VILLAGE_LANDMARKS.entryPillarE.x + 0.72, VILLAGE_LANDMARKS.entryPillarE.z - 0.38, 0.32, true],
    ['fol_tall_wild_grass', VILLAGE_LANDMARKS.milepost.x + 0.48, VILLAGE_LANDMARKS.milepost.z + 0.28, 0.42, false],
    ['fol_white_wildflower_patch', VILLAGE_LANDMARKS.milepost.x + 0.56, VILLAGE_LANDMARKS.milepost.z - 0.34, 0.38, false],
  ];
  if (VILLAGE_LANDMARKS.handcart) {
    const hc = VILLAGE_LANDMARKS.handcart;
    accents.push(['fol_creeping_groundcover', hc.x + 0.72, hc.z + 0.58, 0.44, false]);
    accents.push(['fol_fern_clump', hc.x + 0.92, hc.z - 0.32, 0.54, false]);
  }
  for (const [k, x, z, h, rock] of accents) {
    placeSprite(k, x, z, h, { rock, yRatio: k === 'fol_creeping_groundcover' ? 0.28 : 0.40 });
  }

  // 11. Subtle low drifting ground mist wisps (rainroad.js canvas-puff style, zero external assets)
  const makeWispTex = () => {
    if (typeof document === 'undefined') return null;
    const cv = document.createElement('canvas');
    cv.width = 256;
    cv.height = 64;
    const ctx = cv.getContext('2d');
    for (let i = 0; i < 68; i++) {
      const x = 34 + hash(i * 17 + 8011) * 188;
      const y = 20 + hash(i * 19 + 8117) * 24;
      const r = 9 + hash(i * 23 + 8219) * 16;
      const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
      const a = 0.20 * (1 - Math.abs(x - 128) / 112);
      grad.addColorStop(0, `rgba(156,174,168,${a.toFixed(3)})`);
      grad.addColorStop(1, 'rgba(156,174,168,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    const tex = new T.CanvasTexture(cv);
    tex.needsUpdate = true;
    tex.minFilter = T.LinearFilter;
    tex.magFilter = T.LinearFilter;
    return tex;
  };
  const mistTex = makeWispTex();
  const mistSprites = [];
  if (mistTex) {
    const mistZones = [
      [hollow ? hollow.x : 0.5, hollow ? hollow.z : -26.8, 4, 6.2, 8.8, 0.58],
      [ruin ? ruin.x : -19.5, ruin ? ruin.z : -16.5, 4, 5.8, 8.2, 0.52],
      [effigy ? effigy.x : -8.8, effigy ? effigy.z : -5.2, 3, 4.4, 6.4, 0.46],
      [VILLAGE_WELL.x, VILLAGE_WELL.z, 3, 4.8, 7.0, 0.42],
      [-64, -43, 2, 5.6, 7.8, 0.33],
      [64, -43, 2, 5.6, 7.8, 0.33],
      [-39, -82, 3, 6.2, 9.2, 0.37],
      [42, -82, 3, 6.2, 9.2, 0.37],
      [-22, -115, 3, 6.4, 9.4, 0.40],
      [22, -115, 3, 6.4, 9.4, 0.40],
      [VILLAGE_ROSE_MEADOW.x, VILLAGE_ROSE_MEADOW.z, 4, 5.4, 8.2, 0.30],
    ];
    let mi = 0;
    for (const [cx, cz, count, wMin, wMax, aBase] of mistZones) {
      for (let j = 0; j < count; j++) {
        const mat = new T.SpriteMaterial({
          map: mistTex,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          fog: true,
        });
        const s = new T.Sprite(mat);
        const ox = (hash(mi * 29 + 8501) - 0.5) * 4.4;
        const oz = (hash(mi * 31 + 8609) - 0.5) * 3.8;
        const w = wMin + hash(mi * 37 + 8713) * (wMax - wMin);
        const y = 0.55 + hash(mi * 41 + 8819) * 0.95;
        s.position.set(cx + ox, villageElevationLocal(cx+ox,cz+oz)+y, cz + oz);
        s.scale.set(w, w * 0.24, 1);
        s.renderOrder = 2;
        s.userData = {
          baseX: cx + ox,
          baseY: y,
          baseZ: cz + oz,
          amp: aBase * (0.72 + hash(mi * 43 + 8923) * 0.45),
          drift: 0.9 + hash(mi * 47 + 9011) * 1.4,
          phase: hash(mi * 53 + 9127) * Math.PI * 2,
        };
        group.add(s);
        mistSprites.push(s);
        mi++;
      }
    }
  }

  // 12. Native interior_hub landmark sprites: shattered mossy stumps & ruin rubble pile.
  // Stamped synchronously for contact shadows; loaded via loadImage asynchronously so
  // buildVillageTerrain stays backwards-compatible while returning `ready` for await.
  const hubLandmarks = [
    ...(hollow ? [
      { key: 'ruin_p_dead_tree', x: -3.2, z: -26.8, h: 3.15, flip: false, yRatio: 0.44, contactRx: 1.05, contactRz: 0.72 },
      { key: 'ruin_p_dead_tree', x: 4.2, z: -27.2, h: 2.85, flip: true, yRatio: 0.44, contactRx: 0.95, contactRz: 0.68 },
    ] : []),
    ...(ruin ? [
      { key: 'ruin_p_dead_tree', x: ruin.x + 1.35, z: ruin.z - 0.55, h: 3.35, flip: false, yRatio: 0.44, contactRx: 1.1, contactRz: 0.76 },
      { key: 'ruin_p_rubble_pile', x: ruin.x - 1.5, z: ruin.z + 0.25, h: 1.48, flip: false, yRatio: 0.40, contactRx: 1.0, contactRz: 0.72 },
    ] : []),
  ];
  if (contact) {
    for (const spec of hubLandmarks) {
      contact.stamp(spec.x, spec.z, spec.contactRx, spec.contactRz, 0.48);
    }
  }

  // Retain the shared native-grass treatment of the original village.
  // The V15 meadow has its own much denser native understory and is excluded.
  if(bladeMap){
    const grid=1.36;let k=0;
    for(let gz=-41;gz<41;gz+=grid)for(let gx=-41;gx<41;gx+=grid){
      const j=k++,x=gx+hash(j*17+1841)*grid,z=gz+hash(j*23+2399)*grid;
      const patch=.52+.22*Math.sin(x*.46+z*.27)+.16*Math.cos(x*.58-z*.35);
      if(hash(j*29+741)>patch||villageSurfaceAt(O+x,O+z)!=='grass'||isVillageKeepClear(x,z,.28)||
        isVillageLane(x,z,.30)||nearAnyDoor(x,z,1.6)||nearAnyInspect(x,z,1.1)||overlapsSolid(x,z,.25))continue;
      const h=.22+.29*hash(j*37+1231);
      rootedPlants.push({x,z,y:villageElevationLocal(x,z)-.036,h,spread:h*1.5,ry:hash(j*41+1329)*Math.PI*2,tone:.84+.26*hash(j+1328)});
    }
  }
  const liveGrass=rootedPlants.length?createNativeGrassBatch({T,group,IM,map:bladeMap,records:rootedPlants,name:'Village rooted grass',detail:true}):null;
  // Field plants receive their key and sky lighting in their own shaders.
  const allMats = [...sharedMats.values(), ...perSpriteMats, ...lowPlantMats];
  if(liveGrass?.material)allMats.push(liveGrass.material);
  let lastTintR = 0.72;
  let lastTintG = 0.75;
  let lastTintB = 0.78;

  const ready =
    typeof Image === 'function' && hubLandmarks.length
      ? Promise.all(
          ['ruin_p_dead_tree', 'ruin_p_rubble_pile'].map(async key => {
            try {
              const src = new URL(`../../assets/game/interior_hub/${key}.png`, import.meta.url).href;
              const img = await loadImage(src, { label: key, w: 256, h: 210 });
              if (!img || !img.width || !img.height) return;
              const w = img.naturalWidth || img.width;
              const h = img.naturalHeight || img.height;
              const makeTex = flip => {
                if (!flip || typeof document === 'undefined') {
                  const t = new T.Texture(img);
                  t.needsUpdate = true;
                  t.magFilter = T.NearestFilter;
                  t.minFilter = T.LinearFilter;
                  return t;
                }
                const cv = document.createElement('canvas');
                cv.width = w;
                cv.height = h;
                const ctx = cv.getContext('2d');
                ctx.translate(w, 0);
                ctx.scale(-1, 1);
                ctx.drawImage(img, 0, 0, w, h);
                const t = new T.Texture(cv);
                t.needsUpdate = true;
                t.magFilter = T.NearestFilter;
                t.minFilter = T.LinearFilter;
                return t;
              };
              const texNorm = makeTex(false);
              const texFlip = makeTex(true);
              for (const spec of hubLandmarks) {
                if (spec.key !== key) continue;
                const mat = new T.SpriteMaterial({
                  map: spec.flip ? texFlip : texNorm,
                  alphaTest: 0.45,
                  transparent: false,
                  color: 0xa7b2a0,
                });
                mat.color.setRGB(lastTintR, lastTintG, lastTintB);
                const s = new T.Sprite(mat);
                const span = spec.h * (w / h);
                s.position.set(spec.x, villageElevationLocal(spec.x,spec.z) + spec.h * spec.yRatio, spec.z);
                s.scale.set(span, spec.h, 1);
                s.userData.key = key;
                s.userData.h = spec.h;
                s.userData.x = O + spec.x;
                s.userData.z = O + spec.z;
                group.add(s);
                foliage.push(s);
                allMats.push(mat);
              }
            } catch (err) {
              console.warn(`Village landmark sprite unavailable (${key}):`, err?.message || err);
            }
          })
        )
      : Promise.resolve();

  const crownSites=[...(landscape.woodland.lightSites??[]),...foliage.filter(s=>s.userData?.x>O+51&&isCanopyTree(s.userData.key,s.userData.h)).map(s=>({x:s.position.x,z:s.position.z,y:s.userData.groundY,width:s.scale.x,height:s.scale.y,key:s.userData.key}))];
  const canopyHeight=buildCanopyHeight(T,crownSites);
  fieldUniforms.uMeadowCanopy.value=canopyHeight;
  ground.material.addEventListener('dispose',()=>canopyHeight.dispose());

  function update(t, W, tod, lighting, fogColor) {
    const w = W || {};
    const sunshine=sampleMeadowPlantLight(tod,w,lighting??{});
    fieldUniforms.uMeadowCanopyActive.value=lighting?.shadows===false?0:1;
    u.uMeadowSolar.value.set(...sunshine.dir);u.uMeadowDirect.value=sunshine.direct;u.uMeadowWarm.value=sunshine.warmth;u.uMeadowMoon.value=sunshine.moon;u.uMeadowNightGlow.value=sunshine.nightGlow;
    plantShadows.update(sunshine);
    landscape.update(t,W,tod,lighting,fogColor);
    // Preserve other isometric compositing, but make real topography occlude
    // distant terrain correctly whenever the camera is at ground level.
    const low=!!lighting?.meadowVista;
    ground.material.depthWrite=low;ground.material.depthTest=low;
    u.uMeadowAirRange.value.set(MEADOW_LOOK.fogStart,MEADOW_LOOK.fogEnd);u.uMeadowAirColor.value.set(MEADOW_LOOK.fogColor);
    meadowGrass.update(low,lighting?.qualityTier??1,!!IM.meadow_grass_lush);
    landscape.setVisible(low);
    lowPlantTime.value=t;
    const dirW=windUniforms.uWindDir.value;
    lowPlantWind.value.set(dirW.x,dirW.y);
    lowPlantSpeed.value=Math.max(0,Math.min(5,windUniforms.uSwayW.value));
    lowPlantSway.value=lighting?.reducedMotion?0:Math.min(1.75,lowPlantSpeed.value*.68);
    const player=lighting?.playerPos,px=(player?.x??O)-O,pz=(player?.z??O)-O;
    const nearby=!!player&&px>62&&px<128&&pz>2&&pz<48;
    const tier=Math.max(0,lighting?.qualityTier??1);
    // Close-range actual flowers in either camera; the isometric combat
    // frame and low quality tier keep a smaller physical geometry radius.
    volumeFlowers.update({enabled:nearby,radius:low?(tier>0?17:10):(tier>0?12:8),x:px,z:pz});
    u.time.value = t;
    u.wet.value = clamp01(w.wet ?? 0);
    u.rain.value = clamp01(w.rain ?? 0);
    u.day.value = sunshine.day;
    u.flash.value = w.flash ?? 0;
    u.dayRaw.value = tod?.daylight ?? 0.75;
    u.dayTwil.value = tod?.twilight ?? 0;
    u.dayBlack.value = w.black ?? 0;

    const solar = tod?.sunDir;
    if (solar) {
      const sx = solar.x ?? solar[0] ?? 0;
      const sy = solar.y ?? solar[1] ?? 0;
      const sz = solar.z ?? solar[2] ?? 0;
      u.daySunY.value = sy / (Math.hypot(sx, sy, sz) || 1);
    } else {
      u.daySunY.value = 0;
    }

    u.directDay.value = Math.max(0, 1 - 0.8 * (w.cloud ?? 0) - 0.6 * (w.rain ?? 0));
    // At sunrise and daylight, the open bowl receives unobstructed sky light.
    // No night lift; cloud and storm attenuate it.
    u.uMeadowSkyLift.value=clamp01((u.dayRaw.value+u.dayTwil.value*.46)*1.6)*
      Math.max(0,1-.65*clamp01(w.cloud??0)-.75*clamp01(w.rain??0)-clamp01(w.black??0))*
      (u.daySunY.value>-.12?1:0);
    const dir = lighting?.dl
      ? lighting.dl.position.clone().sub(lighting.dl.target.position)
      : tod?.lightDir;
    if (dir) u.dayLightDir.value.set(dir.x, dir.z).normalize();

    const keyDir = lighting?.worldLight?.key?.dir ?? tod?.lightDir;
    const cast = canopyLightState(tod, keyDir, w, lighting);
    u.uCanopyWeight.value = cast.weight;
    if (keyDir && canopy) canopy.update(keyDir, t, cast.weight);
    if (shadowCasters) {
      for (const s of shadowCasters) {
        if (s.userData?.canopyGround) s.userData.groundShadowWeight = cast.blend;
      }
    }

    // Shared daylight/storm tint matching experiment_base.js.
    const light = 0.33 + 0.6 * u.day.value + 0.22 * u.flash.value;
    lastTintR = light * 0.94;
    lastTintG = light * 0.98;
    lastTintB = light * 1.02;
    for (const mat of allMats) if(!mat.userData.meadowSourceLit)mat.color.setRGB(lastTintR, lastTintG, lastTintB);

    // Subtle low drifting ground mist wisps driven by shared mist, rain & daylight.
    if (mistSprites.length) {
      const mistEnv = clamp01(0.18 + (w.mist ?? 0) * 0.72 + (w.rain ?? 0) * 0.36);
      const dayMute = Math.max(0.28, 1 - (tod?.daylight ?? 0.75) * 0.55);
      const still = !!lighting?.reducedMotion;
      for (const s of mistSprites) {
        const d = s.userData;
        const pulse = still ? 0.85 : 0.72 + 0.28 * Math.sin(t * 0.32 + d.phase);
        s.material.opacity = clamp01(d.amp * mistEnv * dayMute * pulse);
        if (!still) {
          s.position.x = d.baseX + Math.sin(t * 0.14 + d.phase) * d.drift;
          s.position.y = villageElevationLocal(s.position.x,s.position.z)+d.baseY + Math.cos(t * 0.21 + d.phase * 1.3) * 0.08;
        }
      }
    }
  }

  return {
    ground,
    horizonGround,landscape,plantShadows,volumeFlowers,
    foliage,
    lowPlantSites,
    lowPlantMeshes,
    setFlowerBlight,
    getFlowerBlight,
    setMeadowBlood,setMeadowBloom,getMeadowState,getMeadowNightGlow:()=>u.uMeadowNightGlow.value,
    update,
    reflectionSprites: foliage,
    rootedGrassCount:rootedPlants.length,
    ready,
  };
}
