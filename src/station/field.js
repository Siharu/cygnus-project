// ===== DRIFTER — THE MEADOW (open grassland between WNCORE Station and the Silvan trail) =====
// A wide field of animated grass under the night sky, with the forest standing as a wall of trees ahead and to both sides.
// Same camera as the overlook ledge: a low perspective shot from behind the drifter, looking north.
// You start at the south end (the way back to the station) and walk forward to the trail mouth in the tree line.
//
//   const FIELD = await buildField({ T, sc, IM, ren }, progress)
//   FIELD.objects  .spawn  .spawnEnd  .bounds  .amb  .fog  .fogD  .reset()
//   FIELD.pose(P, pos, tgt)     camera for this frame -> azimuth (always 0: looking north)
//   FIELD.update(t, camPos, fogColor, WX, P)      .air (rain and sound surroundings, see weather.js)
//   FIELD.setVisible(bool)
//
// Everything is drawn from images already loaded into IM (assets/game): fol_* foliage, rok_* boulders, tile_grass*
// for the ground, and the four-frame grass_* strips for the animated grass. Foliage sways with the same vertex wind
// the overlook uses; the grass also steps through its wind frames.
import {tagBatchShadow} from '../env/shadow_casters.js';
import { softGroundTexture, SOFT_GROUND_GLSL } from './soft_ground.js';
import {terrainAtlasCanvas,setTerrainFilters} from './terrain_pixels.js';
import { createSky, SKY_GLSL, createSkyUniforms, syncSkyUniforms } from './city_sea.js';
import { createWet, WET_GLSL, DAY_SURFACE_GLSL } from './wet.js';
import { createMoonShadow, MOON_GLSL } from './moon_shadow.js';
import { windUniforms, GUST_GLSL, CARD_WIND_GLSL } from './wind.js';

export const OX = 3000, OZ = 3000;      // far from the station (0,0), Silvan (1000,0), the city (0,1000) and the overlook (2000,2000)
const SKY_YAW = Math.PI;
const Z_START = 34;                     // south end of the walk: the road back to the station
const Z_END = -102;                     // north end: the mouth of the forest trail
const X_HALF = 26;                      // how far left / right the drifter may wander (the field is never narrower than ~29)
const FRAME = 1.4;                      // seconds per grass wind frame (same slow pace as the station meadow)

function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash2 = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const vnoise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };

// ---- the shape of the land (local coordinates; world = local + (OX, OZ)) ----
const trailX = z => Math.sin(z * .035) * 3.2;                                    // the worn path wanders a little
const half = z => 40 + 7 * Math.sin(z * .045 + 1) + 4 * Math.sin(z * .13);       // half-width of the open field
const zFront = x => -110 - 5 * Math.sin(x * .06 + .5) - 3 * Math.sin(x * .17);   // where the forest wall ahead begins
const inField = (x, z) => Math.abs(x) < half(z) && z > zFront(x) && z < 48;
const hill = (x, z) => smooth(-112, -330, z) * 44 + smooth(4, 110, Math.abs(x) - half(z)) * 16;   // the forest climbs ahead and to the sides

export async function buildField({ T, sc, IM, ren }, progress = () => {}) {
  const wait = () => new Promise(r => setTimeout(r, 0));
  const R = mulberry(0x6A55F1), rr = (a, b) => a + R() * (b - a), pick = a => a[R() * a.length | 0];
  progress(.04, 'Opening the field…'); await wait();

  const img = Object.assign({}, IM);   // the game's loaded images, plus a couple painted here
  const TX = {};
  const tex = (src, near) => { const t = new T.Texture(src); t.magFilter = near ? T.NearestFilter : T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.needsUpdate = true; return t; };
  const texOf = k => TX[k] || (TX[k] = tex(img[k]));   // one texture per image, however many meshes use it
  const canvas = (w, h, paint) => { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h); return c; };

  const grp = new T.Group(); grp.position.set(OX, 0, OZ); grp.visible = false;

  // ---------- sky: level horizon rotated north (-Z) over the tree line ----------
  const u = createSkyUniforms(T);
  const wx = createWet(T);   // wetness, weather light and haze, shared by the ground and the cut-outs
  const sky = createSky(T, u); sky.rotation.set(0, SKY_YAW, 0); sky.updateMatrix(); grp.add(sky);
  const skyInv = new T.Matrix3().setFromMatrix4(sky.matrix).transpose();
  const _moonW = new T.Vector3(), _lightW = new T.Vector3();

  // distance haze matched directly to the shared sky dome horizon
  const HAZE = `uniform float uHaze;uniform mat3 uSky;vec3 haze(vec3 c,float d,vec3 wp){
   vec3 vd=normalize(wp-cameraPosition);
   vec3 airFar=skyCol(uSky*normalize(vec3(vd.x,.04,vd.z)),uFog,uRain,uT);
   vec3 airNear=mix(airFar*.65,airFar*.88,uDay);
   vec3 air=mix(airNear,airFar,smoothstep(130.,480.,d));
   return mix(c,air,smoothstep(26.,480.,d*uHaze)*.9)+uFlash*.12;
  }`;
  const vs = 'varying vec3 w;varying float d;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;d=length(p.xyz-cameraPosition);gl_Position=projectionMatrix*viewMatrix*p;}';

  const moonS = createMoonShadow(T, [-.5, .6, -.54]), casters = [];

  // ---------- ground: grass tiles, soil patches, a worn path that grows plainer toward the trees ----------
  const gcv = terrainAtlasCanvas(img,'grass');
  const gtex = new T.Texture(gcv); gtex.wrapS = gtex.wrapT = T.RepeatWrapping; setTerrainFilters(T,gtex);
  gtex.anisotropy = ren ? Math.min(8, ren.capabilities.getMaxAnisotropy()) : 1; gtex.needsUpdate = true;
  const land = new T.PlaneGeometry(700, 560, 175, 140).rotateX(-Math.PI / 2).translate(0, 0, -140);
  { const p = land.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, hill(p.getX(i), p.getZ(i))); }
  const ground = new T.Mesh(land, new T.ShaderMaterial({
    uniforms: { ...u, ...wx.uniforms, ...moonS.uniforms, uSky: { value: skyInv }, map: { value: gtex }, uSoil: { value: softGroundTexture(T,IM,'soil',ren) } }, vertexShader: vs,
    fragmentShader: `uniform sampler2D map;uniform float uT,uFlash,uRain;uniform vec3 uFog;varying vec3 w;varying float d;${SKY_GLSL}${WET_GLSL}${HAZE}${MOON_GLSL}${DAY_SURFACE_GLSL}${SOFT_GROUND_GLSL}
float halfW(float z){return 40.+7.*sin(z*.045+1.)+4.*sin(z*.13);}
float zFront(float x){return -110.-5.*sin(x*.06+.5)-3.*sin(x*.17);}
void main(){vec2 p=w.xz-vec2(${OX}.,${OZ}.);
 vec3 c=mix(texture2D(map,p*.085).rgb,texture2D(map,p*.023+.4).rgb,.4);
 float pt=fb(p*.05);
 vec3 grassTint=mix(mix(vec3(.17,.30,.26),vec3(.27,.43,.34),pt),mix(vec3(.30,.46,.28),vec3(.44,.58,.32),pt),uDay);
 c*=grassTint;
 float open=smoothstep(-2.,7.,halfW(p.y)-abs(p.x))*smoothstep(-2.,7.,p.y-zFront(p.x));
 c*=mix(.42,1.,open);
 float tx=sin(p.y*.035)*3.2,wide=mix(1.7,3.4,1.-smoothstep(-125.,-90.,p.y));
 float tr=(1.-smoothstep(wide*.37,wide,abs(p.x-tx)+soilEdge(p)))*mix(.55,1.,1.-smoothstep(-105.,-5.,p.y));
 float wear=.8+.2*n(p*.9);
 vec3 pathCol=mineralGround(p,d,uWet*.55,0.)*mix(.53,.96,uDay);
 c=mix(c,pathCol,tr*wear);
 c=dayMaterial(c,surfaceDay(uDay,uTwil,uBlack,normalize(uSun).y)*.65,1.-tr);
 c=wet(c,p,.10+.32*tr,d,w.xz);   // absorbent dirt, not a sealed pavement; only shallow muddy spots gleam
 float vis=mix(.65,moonVis(w),uMoon);
 vec3 nLit=mix(vec3(.42,.52,.68)*mix(.80,1.05,uMoonLight),vec3(1.15,1.35,1.78)*mix(.72,1.08,uMoonLight),vis);
 vec3 dLit=mix(vec3(.74,.80,.88),vec3(1.62,1.56,1.38),vis);
 vec3 tLit=mix(vec3(.58,.52,.66),vec3(1.40,1.14,1.02),vis);
 vec3 litC=mix(nLit,dLit,uDay); litC=mix(litC,tLit,uTwil*.75);
 c*=litC;
 gl_FragColor=vec4(haze(c,d,w),1.);}`,
  }));
  ground.frustumCulled = false; grp.add(ground);
  progress(.15, 'Sowing the grass…'); await wait();

  // ---------- upright cut-outs: trees, bushes, flowers, stones ----------
  const environmentCards=[];
  const cards = (list, key, tint, lift, { rim = 0, sway = 0 } = {}) => {   // list of [x, y, z, w, h, shade]
    const pos = [], uv = [], sh = [], ix = [];
    list.forEach(([x, y, z, w, h, s], i) => { const f = R() < .5;
      if(/tree|pine|banyan|rok_/.test(key))environmentCards.push({position:{x:OX+x,z:OZ+z},scale:{x:w,y:h},userData:{key,h}});
      pos.push(x - w / 2, y, z, x + w / 2, y, z, x + w / 2, y + h, z, x - w / 2, y + h, z);
      uv.push(f ? 1 : 0, 0, f ? 0 : 1, 0, f ? 0 : 1, 1, f ? 1 : 0, 1); sh.push(s, s, s, s);
      const b = i * 4; ix.push(b, b + 1, b + 2, b, b + 2, b + 3); });
    const g = new T.BufferGeometry(); g.setIndex(ix);
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('shade', new T.Float32BufferAttribute(sh, 1));
    const m = new T.Mesh(g, new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: { ...u, ...moonS.uniforms, uSky: { value: skyInv }, uAmb: wx.uniforms.uAmb, uHaze: wx.uniforms.uHaze, map: { value: texOf(key) }, tint: { value: new T.Color().fromArray(tint) }, lift: { value: lift }, rim: { value: rim }, sway: { value: sway }, ...windUniforms },
      vertexShader: CARD_WIND_GLSL + 'attribute float shade;varying vec2 q;varying float s,d;varying vec3 wp;void main(){q=uv;s=shade;vec4 p=windCard();wp=p.xyz;d=length(p.xyz-cameraPosition);gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: `uniform sampler2D map;uniform vec3 tint,uAmb,uFog;uniform float lift,rim,uT,uFlash,uRain;varying vec2 q;varying float s,d;varying vec3 wp;${SKY_GLSL}${HAZE}${MOON_GLSL}${DAY_SURFACE_GLSL}
void main(){vec4 t=texture2D(map,q);if(t.a<.42)discard;vec3 c=t.rgb*tint*s*(.5+.75*q.y)+vec3(.02,.025,.045)*q.y*lift;float over=texture2D(map,q+vec2(.012,.03)).a;if(over<.42)c+=mix(vec3(.12,.17,.34)*uMoonLight,vec3(.42,.40,.30),uDay+uTwil*.6)*rim*q.y*s;float mv=mix(.65,moonVis(wp+uShDir*.55),uMoon);vec3 nLit=mix(vec3(.50,.60,.74)*mix(.80,1.05,uMoonLight),vec3(1.04,1.16,1.38)*mix(.74,1.08,uMoonLight),mv);vec3 dLit=mix(vec3(.78,.84,.88),vec3(1.18,1.15,1.02),mv);c*=mix(nLit,dLit,clamp(uDay+uTwil*.5,0.,1.));c*=uAmb;c=dayMaterial(c,.65*surfaceDay(uDay,uTwil,uBlack,normalize(uSun).y),${key.startsWith('rok_')?'0.':'1.'});gl_FragColor=vec4(haze(c,d,wp),1.);}`,
    }));
    m.frustumCulled = false; grp.add(m); casters.push([m, texOf(key)]);
    if(/tree|pine|banyan|rok_/.test(key))tagBatchShadow(m);
    return m;
  };
  const card = (key, x, z, h, s, widen = 1) => [x, hill(x, z) - .5, z, h * img[key].width / img[key].height * widen, h, s];

  // pines are painted here: ragged tiers, darker underneath (same as the overlook's)
  const pine = () => canvas(128, 224, g => { g.fillStyle = '#241c1a'; g.fillRect(60, 180, 8, 44);
    for (let i = 0; i < 15; i++) { const y = 14 + i * 12.6, hw = 7 + i * 3.5 + rr(-4, 4);
      g.fillStyle = pick(['#2f5a4a', '#284e45', '#356150']); g.beginPath(); g.moveTo(64, y - 16); for (let s = 0; s <= 10; s++) g.lineTo(64 - hw + s * hw / 5 + rr(-2, 2), y + 12 + (s % 2 ? rr(-8, -2) : rr(0, 7)) - Math.abs(s - 5) * -.8); g.closePath(); g.fill();
      g.fillStyle = '#18322f'; g.fillRect(64 - hw * .6, y + 5, hw * 1.2, 4); } });
  img.pine = pine(); img.pine2 = pine(); img.pine3 = pine();

  const TREES = ['fol_round_canopy_tree', 'fol_slim_canopy_tree', 'fol_wide_branching_tree', 'fol_young_tree', 'fol_banyan_tree'];
  const WOOD = [...TREES, 'pine', 'pine2', 'pine3'];
  const woods = WOOD.map(() => []);

  // the forest: a wall of trees ahead and on both sides, climbing the land, taller the deeper it goes
  for (let z = 50; z > -340; z -= 3.4) for (let x = -175; x < 175; x += 4.6) {
    const px = x + rr(-2.2, 2.2), pz = z + rr(-1.7, 1.7);
    if (inField(px, pz) || R() < .05) continue;
    if (pz < -96 && Math.abs(px - trailX(pz)) < 3.6) continue;   // the trail mouth stays open
    const dep = Math.max(Math.abs(px) - half(pz), zFront(px) - pz, 0);
    const k = R() < .4 ? TREES.length + (R() * 3 | 0) : R() * TREES.length | 0;
    const hh = rr(8.5, 14) * (k === 3 ? .75 : 1) * (k >= TREES.length ? 1.25 : 1) * (1 + dep * .0055) * (R() < .04 ? 1.5 : 1);
    woods[k].push(card(WOOD[k], px, pz, hh, rr(.65, 1.15), 1.15));
  }
  // two old banyans guarding the trail mouth, and a few lone trees standing out in the grass
  const gate = [-1, 1].map(s => card('fol_banyan_tree', trailX(-103) + s * 7.5, -103 + rr(-1, 1), 19, .85, 1.15));
  woods[4].push(...gate);
  for (let i = 0, tries = 0; i < 16 && tries < 400; tries++) {
    const x = rr(-34, 34), z = rr(-92, 18); if (Math.abs(x) < 9 || Math.abs(x - trailX(z)) < 7 || !inField(x, z)) continue;
    const k = pick([0, 1, 2, 3, 5, 6]);
    woods[k].push(card(WOOD[k], x, z, rr(9, 15) * (k === 3 ? .75 : 1) * (k >= TREES.length ? 1.2 : 1), rr(.7, 1.05), 1.15)); i++;
  }
  woods.forEach((l, k) => l.length && cards(l.sort((a, b) => b[2] - a[2]), WOOD[k], [.34, .55, .66], 1, { rim: .75, sway: .26 }));
  progress(.5, 'Raising the tree line…'); await wait();

  // undergrowth: a ragged fringe of bushes and ferns along the whole forest edge, so the wall meets the grass
  const fringe = {}, put = (k, x, z, h, s) => (fringe[k] = fringe[k] || []).push(card(k, x, z, h, s));
  const EDGE = ['fol_dense_bush', 'fol_low_wide_bush', 'fol_fern_clump', 'fol_thorny_shrub', 'fol_young_tree', 'fol_tall_wild_grass', 'fol_broadleaf_plant'];
  for (const side of [-1, 1]) for (let z = 46; z > zFront(side * 40) + 2; z -= 1.7) { const x = side * (half(z) + rr(-1.2, 3.5)); put(pick(EDGE), x, z, rr(1.3, 3.4), rr(.45, .85)); }
  for (let x = -half(-110); x < half(-110); x += 1.7) { if (Math.abs(x - trailX(-108)) < 4) continue; put(pick(EDGE), x + rr(-.6, .6), zFront(x) + rr(-.5, 3.6), rr(1.3, 3.6), rr(.45, .85)); }
  // plants and flowers out in the field, thinning toward the middle so the grass reads as open
  const FIELDP = ['fol_yellow_flower_patch', 'fol_white_wildflower_patch', 'fol_yellow_flower_patch', 'fol_fern_clump', 'fol_tall_wild_grass', 'fol_broadleaf_plant', 'fol_low_wide_bush', 'fol_dense_bush'];
  for (let i = 0, tries = 0; i < 300 && tries < 3000; tries++) {
    const x = rr(-46, 46), z = rr(-100, 30); if (!inField(x, z) || Math.abs(x - trailX(z)) < 2.2) continue;
    if (R() > .35 + .65 * smooth(6, 30, Math.abs(x))) continue;
    const k = pick(FIELDP), low = /flower|wildflower/.test(k);
    put(k, x, z, low ? rr(.5, .95) : rr(.9, 2.1), rr(.5, .95)); i++;
  }
  for (const k in fringe) cards(fringe[k].sort((a, b) => b[2] - a[2]), k, [.28, .5, .42], .7, { rim: .6, sway: .11 });
  // a few boulders at the edges of the walk
  const stones = {};
  for (let i = 0, tries = 0; i < 12 && tries < 300; tries++) {
    const x = rr(-44, 44), z = rr(-92, 24); if (!inField(x, z) || Math.abs(x) < 12) continue;
    const k = pick(['rok_01', 'rok_02', 'rok_03', 'rok_04', 'rok_05']); (stones[k] = stones[k] || []).push(card(k, x, z, rr(.8, 1.9), rr(.5, .75))); i++;
  }
  for (const k in stones) cards(stones[k], k, [.34, .38, .48], .6, { rim: .5 });

  // ---------- the grass: four wind-animated species, one instanced mesh each ----------
  const SPECIES = { tuft: { key: 'grass_tuft', h: 1.5 }, reeds: { key: 'grass_reeds', h: 2.05 }, broad: { key: 'grass_broadleaf', h: 1.4 }, flower: { key: 'grass_flowering', h: 1.65 } };
  const list = { tuft: [], reeds: [], broad: [], flower: [] };
  for (let gz = Z_START + 4; gz > -114; gz -= 1.15) for (let gx = -56; gx < 56; gx += 1.15) {
    const x = gx + (R() - .5) * 1.15, z = gz + (R() - .5) * 1.15;
    if (Math.abs(x) > half(z) + 2.5 || z < zFront(x) - 1) continue;           // a little spill under the tree line, none inside
    if (Math.abs(x - trailX(z)) < 1.5 && z < -30) continue;                    // the worn path stays bare
    if (R() > .8) continue;
    const tall = vnoise(x * .16 + 5, z * .16 + 2), bloom = vnoise(x * .22 + 31, z * .22 + 17), r = R();
    const sp = tall > .6 && r < .8 ? 'reeds' : bloom > .64 && r < .65 ? 'flower' : r < .1 ? 'broad' : 'tuft';
    list[sp].push({ x, z, s: .85 + R() * .65 });
  }
  const dew = { value: new T.Vector3() };
  const gTime = { value: 0 }, gWind = { value: 1 }, walker = { value: new T.Vector2(1e4, 1e4) }, camL = { value: new T.Vector2(1e4, 1e4) };
  const identity = new T.Quaternion();
  const meshes = Object.keys(list).map(sp => {
    const { key, h } = SPECIES[sp], items = list[sp];
    const geo = new T.PlaneGeometry(h * 1.5, h); geo.translate(0, h * (.5 - 8 / 256), 0);   // roots sit on the ground point
    const phase = new Float32Array(items.length), speed = new Float32Array(items.length), flipA = new Float32Array(items.length);
    const mat = new T.MeshBasicMaterial({ map: texOf(key), alphaTest: .45, side: T.DoubleSide, fog: true });
    mat.onBeforeCompile = sh => {
      // A wet tuft catches the key briefly as it bends. Keep the glint
      // attached to pale blade tips and fade it before the distant tree line.
      sh.uniforms.uDew = dew;
      sh.fragmentShader = 'varying float vBead; uniform vec3 uDew;\n' +
        sh.fragmentShader.replace('#include <fog_fragment>', `
          float tip=smoothstep(.36,.87,vMapUv.y);
          float pale=smoothstep(.085,.32,gl_FragColor.g);
          gl_FragColor.rgb+=uDew*vBead*tip*pale;
          #include <fog_fragment>`);
      sh.uniforms.uWalker=windUniforms.uWalker; sh.uniforms.uT = gTime; sh.uniforms.uWd = gWind; sh.uniforms.uP = walker; sh.uniforms.uC = camL; sh.uniforms.uH = { value: h };
      sh.uniforms.uWindDir = windUniforms.uWindDir; sh.uniforms.uGustOrigin = windUniforms.uGustOrigin; sh.uniforms.uGustPhase = windUniforms.uGustPhase; sh.uniforms.uGustEnv = windUniforms.uGustEnv; sh.uniforms.uStorm = windUniforms.uStorm;
      sh.vertexShader = 'varying float vBead;\nattribute float aPhase;\nattribute float aSpeed;\nattribute float aFlip;\nuniform float uT;\nuniform vec4 uWalker; uniform vec2 uP,uC,uWindDir;\nuniform float uH;\nuniform float uWd;\n' + GUST_GLSL + sh.vertexShader.replace('#include <uv_vertex>',
        `#include <uv_vertex>\n vMapUv.x = (vMapUv.x + mod(floor(uT * aSpeed / ${FRAME} + aPhase), 4.0)) * 0.25;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
 vec2 wp = instanceMatrix[3].xz;
 float gw = gustWaveAt(wp + vec2(${OX}.0, ${OZ}.0), uWindDir, uGustPhase, uGustEnv);
 float sway = sin(uT * 0.55 - dot(wp, uWindDir) * 0.16) * 0.5 + sin(uT * 1.45 - dot(wp, vec2(0.31, 0.2)) + aPhase * 1.57) * (0.14 + 0.30 * uStorm) * (0.4 + gw);
 float lean = ((0.35 + 0.90 * gw) * uWindDir.x * (1.0 + uStorm * 0.75) + sway * (0.6 + 0.75 * gw)) * uWd;
 float facet=fract(aPhase*.7563)-.5;
 float catchLight=1.-smoothstep(.018,.17,abs(facet+.19*lean));
 vBead=(.055+.92*catchLight*catchLight)*(1.-smoothstep(16.,54.,distance(wp,uC)));
 float bend = clamp(transformed.y / uH, 0.0, 1.0); bend *= bend;
 transformed.x += lean * 0.28 * uH * bend * aFlip;
 transformed.y *= (1.0 - min(0.38, abs(lean) * 0.09 * uStorm) * bend);
 vec2 tail=uWalker.zw-uWalker.xy;
 float trail=clamp(dot(wp+vec2(${OX}.0,${OZ}.0)-uWalker.xy,tail)/max(.001,dot(tail,tail)),0.,1.);
 vec2 dp = wp - uP - tail*trail; if (dp.y > 0.0) dp.y *= 0.38;   // reach further on the camera side, so tufts in front do not bury the drifter
 transformed.y *= mix(0.28, 1.0, smoothstep(1.3, 4.2, length(dp)));
 transformed.y *= smoothstep(3.0, 9.0, distance(wp, uC));`);   // grass flattens round the drifter and melts away right at the camera
    };
    const mesh = new T.InstancedMesh(geo, mat, Math.max(1, items.length)); mesh.count = items.length;
    const m = new T.Matrix4(), pos = new T.Vector3(), scl = new T.Vector3(), col = new T.Color();
    items.forEach((g, i) => {
      const fl = R() < .5; pos.set(g.x, 0, g.z); scl.set(fl ? -g.s : g.s, g.s, g.s); flipA[i] = fl ? -1 : 1;
      mesh.setMatrixAt(i, m.compose(pos, identity, scl));
      const v = .86 + R() * .28, patch = .85 + .3 * vnoise(g.x * .09 + 11, g.z * .09 + 4);
      mesh.setColorAt(i, col.setRGB(.36 * v * patch, .56 * v * patch, .46 * v * patch));
      phase[i] = ((g.x + g.z * .5) * .28 + R() * 1.2 + 400) % 4; speed[i] = .94 + R() * .12;   // a slow wave across the field, with a little jitter
    });
    geo.setAttribute('aPhase', new T.InstancedBufferAttribute(phase, 1));
    geo.setAttribute('aSpeed', new T.InstancedBufferAttribute(speed, 1));
    geo.setAttribute('aFlip', new T.InstancedBufferAttribute(flipA, 1));
    mesh.frustumCulled = false; grp.add(mesh); return mesh;
  });
  progress(.8, 'Letting the wind in…'); await wait();

  // ---------- air: mist along the tree line and low over the grass, fireflies, the moon's glow ----------
  const radial = rgb => tex(canvas(128, 128, g => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, `rgba(${rgb},1)`); q.addColorStop(.35, `rgba(${rgb},.38)`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }));
  const glow = (rgb, w, h, a) => { const s = new T.Sprite(new T.SpriteMaterial({ map: radial(rgb), transparent: true, opacity: a, depthWrite: false, fog: false, blending: T.AdditiveBlending })); s.scale.set(w, h, 1); grp.add(s); return s; };
  const halo = [];   // the sky shader draws the moon's own glow; the two extra glow sprites showed as hard-edged rings around it
  const wisp = rgb => tex(canvas(256, 64, g => { for (let i = 0; i < 70; i++) { const x = rr(34, 222), y = rr(22, 42), r = rr(8, 22), q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${rgb},${.2 * (1 - Math.abs(x - 128) / 110)})`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); } }));
  const wisps = [wisp('150,160,220'), wisp('175,150,205')];
  const mist = [];
  for (let i = 0; i < 16; i++) {
    const z = i < 7 ? rr(-125, -96) : rr(-90, 10), x = rr(-70, 70), w = i < 7 ? rr(140, 230) : rr(70, 130), y = i < 7 ? rr(3, 12) : rr(.6, 1.6);
    const s = new T.Sprite(new T.SpriteMaterial({ map: wisps[i % 2], transparent: true, opacity: .5, depthWrite: false, fog: false })); s.position.set(x, y, z); s.scale.set(w, w * .13, 1);
    s.userData = { x, a: i < 7 ? rr(.45, .75) : rr(.25, .45), ph: R() * 9, drift: i < 7 ? 14 : 6 }; grp.add(s); mist.push(s);
  }
  const flies = Array.from({ length: 70 }, () => [rr(-20, 20), rr(.3, 3.4), rr(-34, 6), R() * 9]);
  const flyG = new T.BufferGeometry(); flyG.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(flies.length * 3), 3));
  const flyP = new T.Points(flyG, new T.PointsMaterial({ map: radial('220,255,150'), color: 0xffffff, size: .36, transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending })); flyP.frustumCulled = false; grp.add(flyP);

  sc.add(grp);
  if (ren) {
    moonS.setCasters(casters, grp.position, new T.Vector3(OX, 6, OZ - 45), 95);
    moonS.bake(ren, casters, grp.position, new T.Vector3(OX, 6, OZ - 45), 95);
  }
  progress(1, 'The field lies open.');

  const mouth = { x: OX + trailX(-100), z: OZ - 100 }, back = { x: OX + trailX(33), z: OZ + 33 };
  const objects = [
    { x: back.x, z: back.z, n: 'Trail back to WNCORE Station', t: 'f', to: 0 },
    { x: mouth.x, z: mouth.z, n: 'Forest trail', t: 'f', to: 1 },
  ];
  const API = {
    objects,
    spawn: { x: OX + trailX(24), z: OZ + 24 },
    spawnEnd: { x: OX + trailX(-92), z: OZ - 92 },       // arriving back from the forest
    surfaceAt(x, z) {
      const localZ = z - OZ;
      const width = 1.7 * (1 + smooth(-90, -125, localZ));
      return Math.abs(x - OX - trailX(localZ)) < width * .72 ? 'earth' : 'grass';
    },
    environmentCards,elev:(x,z)=>hill(x-OX,z-OZ),
    bounds: { x0: OX - X_HALF, x1: OX + X_HALF, z0: OZ + Z_END, z1: OZ + Z_START },
    amb: [.5, .62, .74], fog: 0x1a1f36, fogD: .0045,
    skyYaw: SKY_YAW,
    reset() {},
    pose(P, pos, tgt) {   // the ledge shot: behind the drifter, a little above, looking north
      const tall = Math.max(1, 1.35 / (innerWidth / innerHeight));   // pull the view up on narrow screens
      const x = (P.x - OX) * .8, z = P.z - OZ;
      pos.set(OX + x, 7.6, OZ + z + 12.5); tgt.set(OX + x, tall > 1.5 ? 2.6 : 3.6, OZ + z - 28); return 0;
    },
    air: { shelter: 1, hiss: .6, patter: 1.45, roar: .75, wind: 1.15, splash: [OX - 40, OZ - 100, OX + 40, OZ + 50] },
    update(t, cam, fog, W, P, tod = null, shadows=true) {
      const { rain, flash } = W, wind = windUniforms.uSwayW.value, dry = 1 - .12 * W.wet;
      const day = tod ? tod.daylight : 0, twil = tod ? tod.twilight : 0;
      const amb = [W.amb[0] * dry * (1 + day * .55 + twil * .28), W.amb[1] * dry * (1 + day * .55 + twil * .18), W.amb[2] * dry * (1 + day * .42 + twil * .20)];
      wx.update(W, 1, 0, 0, false, tod);
      if (tod) tod.dirForYaw(tod.lightDir, SKY_YAW, _lightW); else _lightW.set(-0.5, 0.6, -0.54);
      if (ren&&shadows) moonS.update(ren, _lightW, t);
      const wxSh = Math.max(0, 1 - Math.max(rain * .85, Math.max(0, W.cloud - .35) * .85, W.black || 0));
      const film = wx.uniforms.uWaterState.value[0];
      const sheen = film * day * wxSh * (.34 + .66 * Math.max(0, -_lightW.z));
      dew.value.set(.88*sheen,.97*sheen,sheen*(1-.5*twil));
      moonS.uniforms.uMoon.value = shadows ? (tod ? tod.shadowStrength : 1) * wxSh : 0;
      sky.position.set(cam.x - OX, cam.y, cam.z - OZ);
      syncSkyUniforms(u, tod, W, t, fog);
      gTime.value = t; gWind.value = Math.min(3.4, wind); walker.value.set(P.x - OX, P.z - OZ); camL.value.set(cam.x - OX, cam.z - OZ);
      for (const m of meshes) m.material.color.setRGB(amb[0], amb[1], amb[2]);
      {
        if (tod) tod.dirForYaw(tod.moonDir, SKY_YAW, _moonW); else _moonW.set(0.2, 0.22, -0.95);
        const hVis = rain < .6 && W.cloud < .45 && _moonW.y > .01 && (tod ? tod.moonBounce : 1) > .04 && (day + twil * .6) < .55;
        const hScale = tod ? tod.moonBounce * (1 - W.black * .9) : 1;
        for (let i = 0; i < halo.length; i++) {
          const h = halo[i];
          h.visible = hVis;
          if (hVis) {
            h.position.copy(_moonW).multiplyScalar(440).add(sky.position);
            h.material.opacity = (i === 0 ? .08 : .055) * hScale;
          }
        }
      }
      const mistR = 1 + day * .25 + twil * .15, mistG = 1 + day * .25 + twil * .02, mistB = 1 + day * .20 + twil * .05;
      for (const s of mist) { const q = s.userData; s.position.x = q.x + Math.sin(t * .045 + q.ph) * q.drift * 2; s.material.opacity = Math.min(.85, q.a * (.85 + .15 * Math.sin(t * .13 + q.ph * 3)) * (.45 + .55 * W.mist) * (1 - day * .2)); s.material.color.setRGB(mistR, mistG, mistB); }
      { const p = flyG.attributes.position, px = P.x - OX, pz = P.z - OZ;
        flies.forEach(([x, y, z, ph], i) => p.setXYZ(i, px + x + Math.sin(t * .5 + ph) * 1.2, y + Math.sin(t * .8 + ph * 2) * .5, pz + z + Math.cos(t * .4 + ph) * .9));
        p.needsUpdate = true; flyP.material.opacity = .7 + .3 * Math.sin(t * 3); flyP.visible = rain < .3 && day < .55; }
    },
    setVisible(v) { grp.visible = v; },
  };
  return API;
}
