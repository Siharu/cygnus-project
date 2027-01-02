// Overgrown secluded woodland terrain & layered native flora for Map 10.
// Uses native 4-variant tile atlases (grass, soil, pave), single-plant fol_*/rok_*
// sprites, native ruin_p_dead_tree / ruin_p_rubble_pile landmarks, and shared
// terrain shader contracts matching src/station/experiment_base.js.
// Zero Math.random(), zero external assets, zero village-specific lighting systems.

import {
  VILLAGE_ORIGIN,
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
import {addSway} from './wind.js';

const GROUND_SIZE = 200;
const GROUND_HALF = GROUND_SIZE * 0.5;
const MASK_RES = 512;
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

  for (let py = 0; py < MASK_RES; py++) {
    const lz = -GROUND_HALF + ((py + 0.5) / MASK_RES) * GROUND_SIZE;
    for (let px = 0; px < MASK_RES; px++) {
      const lx = -GROUND_HALF + ((px + 0.5) / MASK_RES) * GROUND_SIZE;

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
      for (const s of VILLAGE_LANES.segments) {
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

      // Wet dark mossy humus seepage halo radiating around the Root Hollow basin
      if (hollow) {
        const hd = Math.hypot(lx - hollow.x, lz - hollow.z);
        soil = Math.max(soil, (1 - smooth(1.9, 5.4, hd)) * 0.88);
      }

      // Subtle earth/drip line skirting every building
      for (const b of VILLAGE_BUILDINGS) {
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
}) {
  const maxAniso = ren?.capabilities?.getMaxAnisotropy?.() || 4;
  const terrainAtlas = type => {
    const tex = setTerrainFilters(T, new T.CanvasTexture(terrainAtlasCanvas(IM, type)));
    tex.anisotropy = Math.min(4, maxAniso);
    return tex;
  };

  const maskTex = createSurfaceMaskTexture(T);

  const u = {
    ...T.UniformsUtils.clone(T.UniformsLib.fog),
    grassMap: { value: terrainAtlas('grass') },
    soilMap: { value: terrainAtlas('soil') },
    paveMap: { value: terrainAtlas('pave') },
    uMask: { value: maskTex },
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
    dayLightDir: { value: new T.Vector2(0.5, 0.5) },
    uDayContact: { value: contact.texture },
    uDayContactRegion: { value: contact.region },
    uCanopyShadow: { value: canopy.texture },
    uCanopyRegion: { value: canopy.bounds },
    uCanopyWeight: { value: 0 },
  };

  const ground = new T.Mesh(
    new T.PlaneGeometry(GROUND_SIZE, GROUND_SIZE).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      uniforms: u,
      depthWrite: false,
      depthTest: false,
      fog: true,
      vertexShader:
        'varying vec2 p;varying float yardDepth;void main(){p=position.xz;yardDepth=-(modelViewMatrix*vec4(position,1.)).z;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `
uniform sampler2D grassMap,soilMap,paveMap,uMask;
varying float yardDepth;uniform vec3 fogColor;uniform float fogDensity;
uniform float wet,rain,time,day,flash,dayRaw,dayTwil,dayBlack,daySunY,directDay;
uniform vec2 dayLightDir;varying vec2 p;
${DAY_CONTACT_GLSL}${DAY_SURFACE_GLSL}${CANOPY_SHADOW_GLSL}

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
 vec2 uvBase=clamp((p+100.)/200.,vec2(.0015),vec2(.9985));
 vec2 uvWarp=clamp((p+warp+100.)/200.,vec2(.0015),vec2(.9985));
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
 float leafMat=smoothstep(.52,.82,n(q*.33+5.)*.55+med*.45)*(1.-worn);
 vec3 floorBase=mix(grass,soil*vec3(.68,.67,.56),leafMat*.30);

 // Curved compacted earth/gravel lanes with damp grass tufts creeping along shoulders.
 float rut=smoothstep(.35,.72,med)*(1.-abs(n(q*vec2(.4,.18))-.5)*2.);
 vec3 laneCol=mix(soil*vec3(.90,.89,.82),soil*vec3(.76,.75,.68),rut*.32);
 float laneShoulder=1.-smoothstep(.34,.86,mRaw.g);
 float laneGrassCreep=smoothstep(.40,.80,n(p*.72+7.)*.6+medS*.4)*laneMask*laneShoulder;
 laneCol=mix(laneCol,grass*.88,laneGrassCreep*.62);

 // Cracked moss-invaded village flagstones with heavy turf creeping between stones.
 float crackMoss=smoothstep(.36,.70,n(p*.72+19.)*.55+medS*.45)*(1.-smoothstep(.65,.98,mRaw.r)*.32);
 vec3 paveCol=mix(pave,grass*vec3(.72,.85,.66),crackMoss*.62);
 // Scattered silt dust where dirt lanes meet stone.
 paveCol=mix(paveCol,soil*.84,smoothstep(.10,.62,mSoft.g)*.26);

 vec3 c=mix(floorBase,laneCol,laneMask);
 c=mix(c,paveCol,paveMask);
 // Dark damp humus overrides grass/lane inside tilled beds and Root Hollow seepage.
 c=mix(c,loam,soilMask*(1.-paveMask*.82));

 // Cold standing seepage darkening & wet moss sheen around the Root Hollow basin.
 float hollowD=length(p-vec2(${(VILLAGE_LANDMARKS.rootHollow?.x ?? 0.5).toFixed(2)},${(VILLAGE_LANDMARKS.rootHollow?.z ?? -26.8).toFixed(2)}));
 float hollowSeep=(1.-smoothstep(1.9,5.2,hollowD));
 c=mix(c,c*vec3(.58,.68,.64),hollowSeep*.55);

 // Natural macro tonal breakup across the clearing.
 c*=.88+.16*sh;

 // Soft dark woodland humus rim framing the secluded clearing.
 float rimDist=max(abs(p.x)/29.,abs(p.y)/30.);
 float woodland=smoothstep(.88,1.55,rimDist+(sh-.5)*.22);
 float southOpen=(1.-smoothstep(2.2,5.8,abs(p.x)))*smoothstep(18.,28.,p.y);
 woodland*=(1.-southOpen*.78);
 c=mix(c,c*vec3(.56,.63,.54),woodland*.58);

 // Shared daylight surface & contact shadow response.
 float hard=paveMask;
 float dayK=surfaceDay(dayRaw,dayTwil,dayBlack,daySunY);
 if(dayK>.001){
  c=dayMaterial(c,dayK,1.-hard*.85);
  vec2 slope=dayLightDir*.26;
  float relief=n(q*5.6+slope)-n(q*5.6-slope);
  c*=1.+relief*dayK*directDay*(.065+.095*hard);
  c*=1.-dayContact(p)*dayK*(.42+.10*directDay);
 }
 c*=mix(vec3(1.),vec3(.52,.64,.70),canopyShade(p));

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

 // Soft outer world edge fade seamlessly into the woodland mist (100% before 100m plane edge).
 float verge=smoothstep(48.,88.,max(abs(p.x),abs(p.y)));
 c*=1.-verge*.30;
 c*=mix(vec3(.36,.46,.59),vec3(1.),day);
#ifdef USE_FOG
 float airFade=1.-exp(-fogDensity*fogDensity*yardDepth*yardDepth);
 c=mix(c,fogColor,max(airFade,verge));
#endif
 gl_FragColor=vec4(c+flash*.13,1.);
}`,
    })
  );
  ground.position.y = -0.025;
  ground.renderOrder = -100;
  group.add(ground);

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
    tex.minFilter = T.LinearFilter;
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
    for (const d of Object.values(VILLAGE_DOOR_APPROACHES)) {
      if (Math.hypot(x - d.x, z - d.z) < r) return true;
    }
    if (Math.hypot(x - VILLAGE_SPAWN_LOCAL.x, z - VILLAGE_SPAWN_LOCAL.z) < Math.max(r, 2.2)) return true;
    if (Math.hypot(x - VILLAGE_EXIT_LOCAL.x, z - VILLAGE_EXIT_LOCAL.z) < Math.max(r, 2.2)) return true;
    return false;
  };

  const nearAnyInspect = (x, z, r = 1.25) => {
    for (const k of ['milepost', 'noticeboard', 'seDoorInspect', 'nwRuinInspect', 'kgInspect', 'hgBench', 'boBarrel', 'stoneEffigy', 'rootHollow', 'handcart']) {
      const p = VILLAGE_LANDMARKS[k];
      if (!p) continue;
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
    if(key==='fol_tall_wild_grass'&&bladeMap){
      const id=rootedPlants.length;
      rootedPlants.push({x,z,y:baseY-.025,h:height*.94,spread:height*.95,ry:hash(id*31+19)*Math.PI*2,tone:.86+hash(id+51)*.22});
      if(shadow&&contact)contact.stamp(x,z,Math.max(.22,height*.32),Math.max(.22,height*.26),.19);
      return null;
    }
    const isTree = isCanopyTree(key, height);
    const mat = ownMat || isTree
      ? new T.SpriteMaterial({ map: getTex(key, flip), alphaTest, transparent: false, color: 0xa7b2a0 })
      : getSharedMat(key, alphaTest, flip);
    if (!mat) return null;
    if (ownMat || isTree) perSpriteMats.push(mat);

    const aspect = img.width / img.height;
    const span = height * aspect;
    const s = new T.Sprite(mat);
    s.position.set(x, baseY + height * yRatio, z);
    s.scale.set(span, height, 1);
    s.userData.key = key;
    s.userData.h = height;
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
          position: new T.Vector3(O + x, baseY + height * 0.46, O + z),
          scale: s.scale,
          userData: {
            key,
            h: height,
            ax: 0.5,
            c: 0.5,
            groundShadowY: 0,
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
  function tryTree(key, x, z, height, { minSpacing = 3.25, keepClearPad = 0.72, solidPad = 0.85, forceDecorative = false, baseY = 0 } = {}) {
    if (inSouthTunnel(x, z, z <= 43)) return false;
    if (!forceDecorative) {
      if (isVillageKeepClear(x, z, keepClearPad)) return false;
      if (isVillageLane(x, z, keepClearPad)) return false;
      if (overlapsSolid(x, z, solidPad)) return false;
    }
    for (const p of trunks) {
      if (Math.hypot(x - p.x, z - p.z) < minSpacing) return false;
    }
    const flip = hash(treeIdx * 41 + 13) > 0.5;
    const s = placeSprite(key, x, z, height, { baseY, yRatio: 0.46, ownMat: true, flip });
    if (!s) return false;
    trunks.push({ x, z });
    // Push solid trunk collider only inside playable bounds [-41, 41].
    if (!forceDecorative && x >= -40.5 && x <= 40.5 && z >= -40.5 && z <= 40.5) {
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
    tryTree('fol_banyan_tree', hollow.x, -29.8, 10.2, { minSpacing: 1.5, forceDecorative: true });
  }
  const orchardCornerTrees = [
    ['fol_young_tree', -8.6, -29.6, 4.1],
    ['fol_young_tree', 10.3, -29.6, 4.0],
  ];
  for (const [k, x, z, h] of orchardCornerTrees) {
    if (!overlapsSolid(x, z, 0.45)) {
      tryTree(k, x, z, h, { minSpacing: 2.5, forceDecorative: true });
    }
  }

  // 2. Dense woodland understory shrubs, ferns, fallen branches & mossy boulders in outer rim
  const tryScatter = (key, x, z, h, opts = {}) => {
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
        s.position.set(cx + ox, y, cz + oz);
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

  // Low native grass fills the village lawns. Keep authored lanes, door
  // landings, inspection points, garden soil, well and solid footprints clear.
  if(bladeMap){
    const grid=1.36;let k=0;
    for(let gz=-41;gz<41;gz+=grid)for(let gx=-41;gx<41;gx+=grid){
      const j=k++,x=gx+hash(j*17+1841)*grid,z=gz+hash(j*23+2399)*grid;
      const patch=.52+.22*Math.sin(x*.46+z*.27)+.16*Math.cos(x*.58-z*.35);
      if(hash(j*29+741)>patch||villageSurfaceAt(O+x,O+z)!=='grass'||isVillageKeepClear(x,z,.28)||
        isVillageLane(x,z,.30)||nearAnyDoor(x,z,1.6)||nearAnyInspect(x,z,1.1)||overlapsSolid(x,z,.25))continue;
      const h=.22+.29*hash(j*37+1231);
      rootedPlants.push({x,z,y:-.036,h,spread:h*1.5,ry:hash(j*41+1329)*Math.PI*2,tone:.84+.26*hash(j+1328)});
    }
  }
  const liveGrass=rootedPlants.length?createNativeGrassBatch({T,group,IM,map:bladeMap,records:rootedPlants,name:'Village rooted grass',detail:true}):null;
  const allMats = [...sharedMats.values(), ...perSpriteMats];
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
                s.position.set(spec.x, spec.h * spec.yRatio, spec.z);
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

  function update(t, W, tod, lighting) {
    const w = W || {};
    u.time.value = t;
    u.wet.value = clamp01(w.wet ?? 0);
    u.rain.value = clamp01(w.rain ?? 0);
    u.day.value = (tod?.daylight ?? 0.75) * (1 - 0.33 * (w.cloud ?? 0));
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
    const dir = lighting?.dl
      ? lighting.dl.position.clone().sub(lighting.dl.target.position)
      : tod?.lightDir;
    if (dir) u.dayLightDir.value.set(dir.x, dir.z).normalize();

    const keyDir = tod?.lightDir;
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
    for (const mat of allMats) mat.color.setRGB(lastTintR, lastTintG, lastTintB);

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
          s.position.y = d.baseY + Math.cos(t * 0.21 + d.phase * 1.3) * 0.08;
        }
      }
    }
  }

  return {
    ground,
    foliage,
    update,
    reflectionSprites: foliage,
    rootedGrassCount:rootedPlants.length,
    ready,
  };
}
