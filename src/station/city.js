import { disrupted } from './ghuul.js';
// ===== DRIFTER — "???" CITY (section 03) =====
// A city with its name scraped off. The core is hand-placed; city_expand.js adds the outer districts and city_sea.js the southern ocean and sky.
// Built from the POI sprite library, the station's foliage, rocks and terrain tiles, and the supply props. Layout data is in city_layout.js,
// sprite measurements and the angle corrections in city_catalog.js (scripts/city_catalog.py),
// repainting of the POI art's faults in city_shade.js.
//
// API:  const CITY = await buildCity(ctx, progress)
//   ctx = { T, sc, IM, META, spr, SPR, sol, circ, LT, viewPt, glowTex, ren }
//   CITY.objects (examine points)  .notes  .exit  .sign  .spawn  .bounds  .amb  .fog  .fogD  .ground  .habitat
//   CITY.view(P, now) -> 1 if the camera should face the sea, else 0
//   CITY.update(t, dt, P, { cam, camPos, view, fog, rain, flash })   CITY.setVisible(bool)   CITY.wrong(P) -> 0..1 screen wrongness
import { cliffFoot } from './city_cliff.js';
import { CAT } from './city_catalog.js';
import * as L from './city_layout.js';
import { CITY_FOOD, PROPS, PROP_SIZE, supplySpriteMetrics } from './props.js';
import { retouch, straighten, GLARE } from './city_shade.js';
import {installCrossings} from './drift/port.js';
import { expand, SHORE, ROADS_X, ROADS_Z, NOTES as SHORE_NOTES } from './city_expand.js';
import {cityShoreContact} from './city_shore_contact.js';
import {createCityGroundStreamPolicy} from './city_ground_stream.js';
import { createSea } from './city_sea.js';
import { approach, trailX, wildness, CITY_EDGE, HALF } from './city_approach.js';
import { loadImage } from './safe_img.js';
import { bakeRoofs, showRoofs } from '../env/roof_height.js';
import { loadModularArchitecture, resolveModularType, buildUtilityWires, cityBuildingFootprint } from './city_modular.js';
import {createCityPropWraps,WRAPPED_CITY_PROPS,wrappedPropRadius} from './city_prop_wrap.js';
import {invalidateStaticShadows} from '../env/object_shadows.js';
import {paintCityContact} from './city_ground_shadows.js';
import {createCityLampFactory} from './city_lamp_model.js';
import {clearContact} from './enemy_contact.js';
import {visibleCityLight} from './city_light_observation.js';
import {citySearchPoint} from './story/city_search.js';
import {CITY_ROAD_EDGE} from './story/ridge_route.js';
import {buildCityCollapse} from './city_underground.js';
import {bakeCityLight,makeCityPoolMask} from './city_light_occlusion.js';
import {createCityFacadeLighting,cityPracticalPower,spriteReceivesPractical} from './practical_lights.js';
import {CITY_INTERIOR_DOORS} from './city_interiors.js';
import {softGroundTile,detailedSoilTile} from './soft_ground.js';
import {drawTerrainTile,terrainTileSource,setTerrainFilters} from './terrain_pixels.js';
import {treeFitsLots,lampFitsLots,nearestClearSite} from './city_clearance.js';

const OX = 0, OZ = 1000;            // far from the station (0,0) and Silvan (1000,0)
const PPU = 16, CHUNK = 32;         // the ground is painted in 32-unit squares as you come near them
const GX0 = -192, GX1 = 192, GZ0 = -320, GZ1 = SHORE.water + 8;        // the sand carries on under the shallows

// size of a corrected sprite in the world: L.HEIGHT is the height of the art as drawn, in units
function dims(k) { const m = CAT[k], unit = L.HEIGHT[k] / m.h; return { m, unit, w: m.W * unit, h: m.H * unit }; }
// a point on the art as drawn (fractions across, down) -> the same point on the corrected sprite
function warped(k, u, v) { const m = CAT[k], [s, c, kk, e, f] = m.t; return [(s * u * m.w + e) / m.W, (c * u * m.w + kk * v * m.h + f) / m.H]; }
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const url = p => new URL('../../assets/' + p, import.meta.url).href;
// a missing piece of art becomes a transparent sprite of its catalogued size; the street still loads
const load = (src, k) => loadImage(src, { label: 'city', w: CAT[k]?.w || 64, h: CAT[k]?.h || 64 });

export async function buildCity(ctx, progress = () => {}) {
  const { T, sc, IM, META, spr, SPR, sol, circ, LT, viewPt, glowTex, ren } = ctx;
  const R = mulberry(0x3C17), rr = (a, b) => a + R() * (b - a);
  const frame = () => new Promise(r => requestAnimationFrame(r));
  progress(.03, 'No name on file…');

  // ---------- art ----------
  const files = {};
  for (const k in CAT) files[k] = 'DRIFTER_POI_Asset_Library_v2/Individual_PNGs/SRC-' + k.slice(1).padStart(3, '0') + '_MasterSheetA_Extract.png';
  files.p33 = 'city/sign_unknown.png';
  for (const [id] of L.SUPPLIES) files[id] = 'game/props/' + id + '.png';
  const img = {}; let done = 0; const keys = Object.keys(files);
  const [MOD] = await Promise.all([
    loadModularArchitecture(T, url),
    ...keys.map(async k => { img[k] = await load(url(files[k]), k); progress(.05 + .55 * ++done / keys.length, 'Reading the streets…'); }),
  ]);
  // everything that can fail has loaded: only now is anything added to the world
  const lampSource=img.p59;
  const wrapSources={};
  for (const k in CAT) { const touched=retouch(img[k],k); if(WRAPPED_CITY_PROPS.has(k)&&!img[k].missing)wrapSources[k]=touched; img[k]=straighten(touched,k); if (++done % 12 === 0) await frame(); }
  progress(.64, 'Drawing the shadows in…');
  const TX = {};
  const tex = (k, flip) => {
    const id = k + (flip ? '~' : ''); if (TX[id]) return TX[id];
    const t = new T.Texture(img[k]); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter;
    if (flip) { t.wrapS = T.RepeatWrapping; t.repeat.x = -1; t.offset.x = 1; }
    t.needsUpdate = true; return TX[id] = t;
  };

  // ---------- registries ----------
  const E = expand(), NORTH = approach();
  for (const k of ['green', 'props', 'fences', 'lamps', 'buildings', 'rubble']) E[k] = [...E[k], ...NORTH[k]];
  const spr0 = SPR.length, lt0 = LT.length;
  const grp = new T.Group(); grp.visible = false; sc.add(grp);   // ground and light effects
  const architecture = new T.Group(); architecture.visible = false; sc.add(architecture);
  const facadeLighting=createCityFacadeLighting(T);
  const makePropWrap=createCityPropWraps(T,wrapSources);
  const flares = [];
  let environmentRevision=0;
  const shadows = [], windows = [], lightOccluders=[];
  const fadeable = s => {           // tall things dither out when they cover the player (same trick as forest.js)
    const m = s.material; s.userData.f = 1;
    m.onBeforeCompile = sh => {
      sh.uniforms.fade = m.userData.fu = { value: 1 };
      sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'uniform float fade;\nvoid main() {')
        .replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n if (fade < .999 && fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))) > fade) discard;');
    };
  };
  function sprite(k, x, z, h, w, ax, c, depth, flip) {
    const mat = new T.SpriteMaterial({ map: tex(k, flip), alphaTest: .4, transparent: false, fog: true });
    const s = new T.Sprite(mat); s.scale.set(w, h, 1); s.center.set(ax, c); s.frustumCulled = false;
    // sliding along the view axis changes only the depth order, never where the sprite lands on screen
    s.position.set(OX + x - depth / 3, -depth / 3, OZ + z - depth / 3);
    s.userData = { x: OX + x, z: OZ + z, w, h, c, ax, mat, key: 'city_' + k };
    sc.add(s); SPR.push(s); return s;
  }
  const lightAt = (x, z, color, I, Rr, y = 2.4) => { const c = new T.Color(color), l = { x: OX + x, z: OZ + z, y, c: color, I, R: Rr, cc: [c.r, c.g, c.b] }; LT.push(l); return l; };
  function flare(pos, size, color, opacity) {
    const s = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color, blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity, fog: false }));
    s.position.copy(pos); s.scale.set(size, size, 1); s.frustumCulled = false; grp.add(s); flares.push(s); return s;
  }
  const poolGeo = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  function pool(x, z, size, color, opacity) {     // light lying on the ground
    const m = new T.Mesh(poolGeo, new T.MeshBasicMaterial({ map: glowTex, color, blending: T.AdditiveBlending, transparent: true, depthWrite: false, depthTest: true, opacity, fog: false }));
    m.scale.set(size, 1, size); m.position.set(OX + x, .04, OZ + z); m.userData.lightSize=size; m.renderOrder = -98; m.frustumCulled = false; grp.add(m); flares.push(m); return m;
  }

  function glare(s, k, c, flip) {                   // city_shade.js: a light beside whatever should not be looked at
    const { x, z, w, h } = s.userData;
    for (const [u0, v0, size, color, o, fl] of GLARE[k] || []) {
      const [u, v] = warped(k, u0, v0), p = viewPt(new T.Vector3(x, 0, z), ((flip ? 1 - u : u) - s.center.x) * w, (1 - v - c) * h, 12);
      windows.push({ glow: flare(p, size, color, o), base: o, ph: R() * 9, fl });
    }
  }

  // ---------- buildings ----------
  const lots = [], occupiedBuildings = [];
  const fixedLights = [];
  function building(k, x, z, flip, lit, forceSprite = false) {
    const modType = forceSprite ? null : resolveModularType(k);
    const { m, w } = dims(k);
    const { a, b, h } = cityBuildingFootprint(k, flip, forceSprite);
    const frontage = flip ? x : z;
    // lot lines (see city_layout.js): push that side of the footprint against the line
    if (typeof x === 'string') x = +x.slice(1) + (x[0] === 'e' ? -a / 2 : a / 2);
    if (typeof z === 'string') z = +z.slice(1) + (z[0] === 's' ? -b / 2 : b / 2);
    let lightX = x + a * .5 + 1, lightZ = z + b * .5 + 1;
    if (modType) {
      // Keep the occupied lot fixed. Hand-placed lots name their street edge.
      // On generated blocks, turn near-square shops towards the closest street.
      const nearest = (roads, pos) => roads.reduce((best, road) =>
        Math.abs(road - pos) < Math.abs(best - pos) ? road : best) - pos;
      const dx = nearest([0, ...ROADS_X], x);
      const dz = nearest([9.5, ...ROADS_Z, SHORE.prom], z);
      const authored = typeof frontage === 'string';
      const alongX = !authored && Math.max(a,b) < 1.25 * Math.min(a,b)
        ? Math.abs(dx) - a/2 < Math.abs(dz) - b/2 : flip;
      const reverse = authored ? /^[wn]/.test(frontage) : (alongX ? dx : dz) < 0;
      const mesh = MOD.createBuilding(modType, { wx: OX + x, wz: OZ + z, a, b, h, flip: alongX });
      if (mesh) {
        if (reverse) mesh.rotation.y += Math.PI;
        architecture.add(mesh);
        for(const m of [].concat(mesh.material))facadeLighting.install(m);
        const sign = reverse ? -1 : 1;
        lightX = x + (alongX ? sign * (a/2 + 1) : 0);
        lightZ = z + (alongX ? 0 : sign * (b/2 + 1));
      }
    } else {
      const c = (a + b) / 2 * .4082 / h + m.gap;
      const s = sprite(k, x, z, h, w, flip ? 1 - m.ax : m.ax, c, Math.abs(a - b) / 2, flip);
      fadeable(s);
      for (const [u0, v0] of lit || []) {           // somebody left these windows on
        const [u, v] = warped(k, u0, v0);
        const p = viewPt(new T.Vector3(OX + x, 0, OZ + z), ((flip ? 1 - u : u) - s.center.x) * w, (1 - v - c) * h, 12);
        windows.push({ glow: flare(p, 2.0, 0xffb060, .26), base: .26, ph: R() * 9 });
      }
      glare(s, k, c, flip);
    }
    sol.push({ x: OX + x, z: OZ + z, rx: a * .47, rz: b * .47 });
    shadows.push({ x, z, rx: a * .5, rz: b * .5, ht: h, rect: 1 });
    lightOccluders.push({x:OX+x,z:OZ+z,rx:a*.49,rz:b*.49,ht:h});
    occupiedBuildings.push({ x, z, a, b, h });
    if (Math.abs(x) < 151 && z > -191) lots.push({ x, z, a, b, h });
    if (lit) fixedLights.push([lightAt(lightX, lightZ, 0xffb060, .65, 9), pool(lightX, lightZ, 8, 0xffa050, .11), .65, .11]);
  }
  for (const [k, x, z, f, lit] of L.BUILDINGS) building(k, x, z, !!f, lit);
  for (const [k, x, z, f, lit] of E.buildings) building(k, x, z, !!f, lit);
  for (const [k, x, z, f] of E.backdrop) { if (CAT[k].axis) plane(k, x, z); else building(k, x, z, !!f, null, true); }
  progress(.68, 'Counting windows…'); await frame();

  // ---------- fences, walls, the sign: upright planes in the world, so they sort correctly along their length ----------
  function plane(k, x, z, axis, keyPrefix = 'city_') { // centred on (x, z), which is where the middle of its foot goes
    const { m, unit, w, h } = dims(k), flip = !!axis && axis !== m.axis, alongX = (m.axis === 'x') !== flip;
    const pos = [], uv = [];
    for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {     // top-left, top-right, bottom-left, bottom-right
      const sx = (u * m.W - m.px) * unit * (flip ? -1 : 1), sy = (m.py - v * m.H) * unit;   // screen offset from that point
      const t = (alongX ? sx : -sx) / .7071, y = (sy + .4082 * t) / .8165;
      pos.push(alongX ? t : 0, y, alongX ? 0 : t); uv.push(u, 1 - v);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex([0, 2, 1, 1, 2, 3]);
    const mat = new T.MeshBasicMaterial({ map: tex(k), alphaTest: .4, side: T.DoubleSide, fog: true });
    const s = new T.Mesh(g, mat); s.position.set(OX + x, 0, OZ + z); s.frustumCulled = false;
    s.userData = { x: OX + x, z: OZ + z, w, h, c: .2, ax: .5, mat, key: keyPrefix + k };
    sc.add(s); SPR.push(s);
  }
  const length = k => { const { m, unit } = dims(k); return m.run * unit / .7071; };   // of one piece, along its axis
  for (const [k, x, z, axis, n] of [...L.FENCES, ...E.fences]) {
    const len = length(k), dx = axis === 'x' ? 1 : 0, dz = 1 - dx;
    // Collider and shadow runs match surviving fence segments.
    let start = -1;
    const flush = end => {
      if (start < 0) return;
      const half = (end-start)*len/2, o=(start+end)*len/2, cx=x+dx*o, cz=z+dz*o;
      sol.push({ x: OX+cx, z: OZ+cz, rx: dx?half:.35, rz: dz?half:.35 });
      shadows.push({ x:cx, z:cz, rx:dx?half:.3, rz:dz?half:.3, ht:L.HEIGHT[k]*.6, rect:1 });
      if(!/fence|wire/i.test(CAT[k].name||''))lightOccluders.push({x:OX+cx,z:OZ+cz,rx:dx?half:.16,rz:dz?half:.16,ht:L.HEIGHT[k]*.6});
      start = -1;
    };
    for (let i=0; i<n; i++) {
      const o=(i+.5)*len, cx=x+dx*o, cz=z+dz*o;
      if (occupiedBuildings.some(b => Math.abs(cx-b.x)<b.a/2+(dx?len/2:.35)-.04 && Math.abs(cz-b.z)<b.b/2+(dz?len/2:.35)-.04)) { flush(i); continue; }
      if (start<0) start=i;
      const nudge=(i%2)*.006;
      plane(k,cx+dz*nudge,cz+dx*nudge,axis,'city_fence_');
    }
    flush(n);
  }
  { plane('p33', L.SIGN.x, L.SIGN.z);
    const len = length('p33'); for (const o of [-len * .36, len * .36]) circ.push({ x: OX + L.SIGN.x + o, z: OZ + L.SIGN.z, r: .45 }); }

  // ---------- street furniture ----------
  const hitsRect = (x,z,pad,cx,cz,rx,rz) => Math.hypot(Math.max(0,Math.abs(x-cx)-rx),Math.max(0,Math.abs(z-cz)-rz))<pad;
  const insideBuilding = (x,z,pad=.35) => occupiedBuildings.some(b=>hitsRect(x,z,pad,b.x,b.z,b.a/2,b.b/2));
  const blocked = (x,z,pad) => insideBuilding(x,z,pad) || sol.some(s=>hitsRect(x,z,pad,s.x-OX,s.z-OZ,s.rx,s.rz)) || circ.some(c=>Math.hypot(OX+x-c.x,OZ+z-c.z)<c.r+pad);
  const plannedLamps=[...L.LAMPS,...E.lamps];
  const reserves = (x,z,r) => plannedLamps.some(([lx,lz])=>Math.hypot(x-lx,z-lz)<r+.37) || L.SUPPLIES.some(([,sx,sz])=>Math.hypot(x-sx,z-sz)<r+.25);

  // Leave a low scatter over the original baked contact shadow.
  let scrapMap;
  function scrap() {
    if (scrapMap) return scrapMap;
    const cv=document.createElement('canvas');
    cv.width=48; cv.height=14;
    const g=cv.getContext('2d');
    const colors=['#312e31','#61564d','#404348','#797065'];
    for (let i=0;i<32;i++) {
      const x=(i*17)%44, y=Math.floor(7+Math.sin(i*7)*3);
      g.fillStyle='#211e22';g.fillRect(x,y,5,3);
      g.fillStyle=colors[i%4];g.fillRect(x,y-1,4,2);
    }
    scrapMap=new T.CanvasTexture(cv);
    scrapMap.magFilter=T.NearestFilter;
    return scrapMap;
  }
  const utilityPoles = [];
  for (const [k, x0, z0] of [...L.PROPS, ...E.props]) {
    let x=x0,z=z0;
    const { w, h } = dims(k), baseR = (L.SOLID[k] || 0) * w, r=wrapSources[k]?wrappedPropRadius(k,w,baseR):baseR, pad=Math.max(.15,r);
    // Pole crossarms and broad signs need visual clearance too, even though
    // their narrow feet are the only physical collision. The original pole
    // row stays on its curb; nudge just along that curb before omitting.
    if(k==='p61'){
      const visualPad=Math.max(pad,w*.38);
      const dx=[0,.65,-.65,1.3,-1.3,1.95,-1.95].find(d=>!blocked(x0+d,z0,visualPad)&&!reserves(x0+d,z0,pad));
      if(dx===undefined)continue;x=x0+dx;
    }
    if (blocked(x,z,pad) || reserves(x,z,pad)) continue;
    const c = Math.min(.2, w * .16 / h), s = sprite(k, x, z, h, w, .5, c, 0, false);
    const wrap=makePropWrap(k,w,h,r);
    if(wrap){wrap.position.set(OX+x,0,OZ+z);architecture.add(wrap);s.userData.hide=true;s.visible=false;}
    if (h >= 3.5) fadeable(s);
    glare(s, k, c, false);
    if (r) {
      const obstacle = { x: OX+x, z: OZ+z, r };
      const lightBlock={x:OX+x,z:OZ+z,rx:r,rz:r,ht:h};
      if(k!=='p61'&&r>.28)lightOccluders.push(lightBlock);
      // Street furniture can be bitten apart. Preserve utility infrastructure.
      if (k !== 'p61' && !GLARE[k]) obstacle.chew = () => {
        if(wrap){wrap.visible=false;s.userData.hide=false;invalidateStaticShadows();}
        const width=Math.min(w,2.5);
        s.material.map=scrap();
        s.scale.set(width,width*.29,1);
        s.center.set(.5,.5);
        Object.assign(s.userData,{w:width,h:width*.29,c:.5});
        if(!lightBlock.disabled){lightBlock.disabled=true;environmentRevision++;refreshCityLightOcclusion(lightBlock);}
      };
      circ.push(obstacle);
      shadows.push({ x, z, rx: r * 1.2, rz: r, ht: h });
    }
    if (k === 'p61') utilityPoles.push({ x, z, h });
  }
  const wiresMesh = buildUtilityWires(T, utilityPoles, { ox: OX, oz: OZ, buildings: lots });
  if (wiresMesh) grp.add(wiresMesh);
  // greenery and rubble from the station's libraries
  const green = (k, x, z, h) => {
    const s = spr(k, OX + x, OZ + z, h, { flip: R() < .5 });
    if (h >= 3.5) fadeable(s);
    shadows.push({ x, z, rx: s.userData.w * .2, rz: s.userData.w * .16, ht: h });
  };
  for (const [k,x0,z0,h] of [...L.GREEN,...E.green]) {
    let x=x0,z=z0;
    if(h>=4&&/tree|sapling/.test(k)){
      const m=META[k],aspect=m.w/m.h,anchor=m.ax??.5;
      // Check the canopy against every lot, not just the trunk. Very small
      // moves keep native-density greenery rather than deleting whole rows.
      const clear=(px,pz)=>!blocked(px,pz,.45)&&!reserves(px,pz,.45)
        &&treeFitsLots(px,pz,h,aspect,anchor,occupiedBuildings)
        &&Math.abs(px)<=Math.max(151,Math.abs(x0)+.1)&&pz>GZ0&&pz<SHORE.prom-1
        &&!L.NOTES.some(([,nx,nz])=>Math.hypot(px-nx,pz-nz)<1.2)
        &&!Object.values(CITY_INTERIOR_DOORS).some(d=>Math.hypot(OX+px-d.x,OZ+pz-d.z)<1.5);
      // Leave intact sites where they were; do not shift free trees in the
      // northern approach just because they are outside the downtown grid.
      const at=nearestClearSite(x,z,clear,4);
      if(!at)continue;[x,z]=at;
    }else if (insideBuilding(x,z,.15) || (h>=5 && (blocked(x,z,.4)||reserves(x,z,.4)))) continue;
    green(k,x,z,h);
    if (h>=5 && (z>CITY_EDGE || Math.abs(x-trailX(z))<12)) circ.push({x:OX+x,z:OZ+z,r:.6});
  }
  for (const [k,x,z,s] of [...L.RUBBLE,...E.rubble]) {
    const m=META[k]; if (!m) continue;
    const r=m.w*s*.28;
    if (blocked(x,z,r) || reserves(x,z,r)) continue;
    green(k,x,z,m.h*s);
    circ.push({x:OX+x,z:OZ+z,r});
  }
  const onRoad = (x, z) => Math.abs(x) < 8.8 && z > -15 || z > 3 && z < 16 || Math.abs(x) < 19 && z > -49 && z < -13 || Math.abs(x) < 8.8 && z < -54 || ROADS_X.some(r => Math.abs(x - r) < 7) || ROADS_Z.some(r => Math.abs(z - r) < 7);
  for (let i = 0, n = 0; i < 1400 && n < 90; i++) {   // weeds in the lots
    const x = rr(-52, 52), z = rr(-56, 57); if (onRoad(x, z) || blocked(x, z, .7)) continue;
    const k = ['fol_fern_clump', 'fol_tall_wild_grass', 'fol_creeping_groundcover', 'fol_fallen_leafy_branch', 'fol_broadleaf_plant'][R() * 5 | 0];
    green(k, x, z, rr(.9, 1.9)); n++;
  }

  // ---------- lamps ----------
  // which way the road lies from a lamp's foot: straight across its own street, along one of the two ground axes
  const roadDir = (x, z) => {
    if (z > SHORE.prom - 4) return [0, 1];                      // the sea front: over the promenade
    let best = [1e9];
    for (const r of [0, ...ROADS_X]) if (Math.abs(r - x) < best[0]) best = [Math.abs(r - x), Math.sign(r - x) || 1, 0];
    for (const r of [9.5, ...ROADS_Z]) if (Math.abs(r - z) < best[0]) best = [Math.abs(r - z), 0, Math.sign(r - z) || 1];
    return [best[1], best[2]];
  };
  // The native painted lamp is a physical mesh; actual geometry also
  // participates in the shared depth shadow pass, with no duplicate proxy.
  const makeLamp=createCityLampFactory(T,lampSource);
  function lampPost(x, z, dx, dz) {
    const {w,h}=dims('p59'),foot=warped('p59',.76,.96),top=warped('p59',.26,.1);
    const t=(foot[0]-top[0])*w/.7071,y=(foot[1]-top[1])*h/.8165;
    const s=makeLamp({dx,dz,reach:t,height:y});
    s.position.set(OX+x,0,OZ+z);s.frustumCulled=false;
    const right=dx-dz>0,mat=s.material;
    s.userData={x:OX+x,z:OZ+z,w,h,c:1-foot[1],ax:right?1-foot[0]:foot[0],
      mat,key:'city_p59',worldAlignedShadow:true,groundShadowWeight:1};
    shadows.push({x,z,rx:.32,rz:.32,ht:h,lampFoot:true});
    sc.add(s);SPR.push(s);fadeable(s);
    return {x:x+dx*t,z:z+dz*t,y};
  }
  const lamps = [];
  for (const [x0, z0, dead] of plannedLamps) {
    const [dx,dz]=roadDir(x0,z0),{w}=dims('p59'),foot=warped('p59',.76,.96);
    const forward=foot[0]*w/.7071,behind=(1-foot[0])*w/.7071;
    // Preserve the authored street clearance and include the solid hood.
    const safe=(x,z)=>!blocked(x,z,.35)&&lampFitsLots(x,z,dx,dz,forward,behind,occupiedBuildings);
    const move=[0,.65,-.65,1.3,-1.3,1.95,-1.95,2.6,-2.6].find(d=>safe(x0+dz*d,z0-dx*d));
    if(move===undefined)continue;
    const x=x0+dz*move,z=z0-dx*move,hd=lampPost(x,z,dx,dz);
    circ.push({ x: OX + x, z: OZ + z, r: .32 });
    if (dead) continue;
    const head = viewPt(new T.Vector3(OX + hd.x, hd.y, OZ + hd.z), 0, 0, 1.2);
    lamps.push({ x: OX + x, z: OZ + z, head, glow: flare(head, 1.85, 0xffc27a, .32), pool: pool(hd.x, hd.z, 9.5, 0xffae60, .13), light: lightAt(hd.x, hd.z, 0xffbd78, .75, 11,hd.y), k: 1, ph: R() * 9 });
  }
  // the one lit machine, and the mast's beacon
  const vendGlow = flare(viewPt(new T.Vector3(OX, 0, OZ - 29), 0, 1.7, 1.2), 2.3, 0xff8a70, .25);
  fixedLights.push([lightAt(0, -28.4, 0xff8a70, .7, 7.5), pool(0, -27.8, 6.2, 0xff7a60, .13), .7, .13]);
  const mast = flare(viewPt(new T.Vector3(OX, 0, OZ - 43), 0, L.HEIGHT.p23 * .8, 12), 2.6, 0xff2a1a, 0);
  const mastLight = lightAt(0, -38, 0xff2a20, 0, 20, L.HEIGHT.p23*.8);

  // ---------- examine points and supplies ----------
  const objects = [], notes = [];
  // Authored pavement starts at local z=-204, accessible from the forest trail.
  objects.push({...CITY_ROAD_EDGE,n:'Inspect the road edge',t:'x',cityAccessEdge:true});
  // Searchable district caches, beside native structures. Anchor the actual
  // crate/cupboard beside a walkable marker; never spawn a find inside a wall.
  for(const [id,x,z,k] of [['shop',-63.90,4.75,'p49'],['housing',-77.19,30.72,'p62'],['market',14.67,81.54,'p50'],['yard',125,47,'p52']]){
    const point=citySearchPoint(id,OX+x,OZ+z);
    if(!point)continue;
    const spots=[[1.3,0],[-1.3,0],[0,1.3],[0,-1.3]];
    const {w,h}=dims(k),r=Math.min(.62,w*.30);
    const at=spots.find(([dx,dz])=>!blocked(x+dx,z+dz,r+.12)&&Math.hypot(dx,dz)>r+.42);
    if(!at)continue;
    const [dx,dz]=at,px=x+dx,pz=z+dz;
    sprite(k,px,pz,h,w,.5,Math.min(.2,w*.16/h),0,false);
    circ.push({x:OX+px,z:OZ+pz,r});shadows.push({x:px,z:pz,rx:r*1.1,rz:r,ht:h});
    // Existing object position is the accessible side, not the solid centre.
    objects.push(point);
  }
  const collapsePoint=buildCityCollapse(T,grp);objects.push(collapsePoint);
  for(const [id,d] of Object.entries(CITY_INTERIOR_DOORS))objects.push({x:d.x,z:d.z,n:d.name,t:'x',cityInterior:id});

  for (const [name, x, z, note] of [...L.NOTES, ...SHORE_NOTES]) { const q = { x: OX + x, z: OZ + z, n: name, note }; objects.push(q); notes.push(q); }
  const exit = { x: OX + L.EXIT.x, z: OZ + L.EXIT.z };
  cliffFoot({ T, grp, ox: OX, oz: OZ, ropeX: L.EXIT.x, IM });
  objects.push({ x: exit.x, z: exit.z, n: 'Climb the rope back up', t: 'f', to: 0 });
  const supplies = PROPS.flat().concat(CITY_FOOD);
  for (const [id, x, z] of L.SUPPLIES) {
    const p = supplies.find(q => q.id === id);
    const art=supplySpriteMetrics(id),size=art?.size??PROP_SIZE;
    const s = sprite(id, x, z, size, size, .5, art?.anchor??.05, 0, false);
    const glint = flare(new T.Vector3(OX + x, Math.max(.11,size*.43), OZ + z), .64, 0xfff0c0, .22);
    const q = { x: OX + x, z: OZ + z, n: p.n, t: 'c', p, take() { s.userData.hide = true; glint.userData.taken = true; glint.visible = false; objects.splice(objects.indexOf(q), 1); } };
    objects.push(q);
  }

  // ---------- ground ----------
  // Everything painted on the ground is first listed once (so it is the same every time), then drawn chunk by chunk.
  progress(.78, 'Painting the avenue…'); await frame();
  const CELL = 7, ops = new Map();
  const paint = (x0, z0, x1, z1, fn) => {           // file a drawing step under every chunk its box touches
    for (let j = Math.floor((z0 - GZ0) / CHUNK); j <= Math.floor((z1 - GZ0) / CHUNK); j++)
      for (let i = Math.floor((x0 - GX0) / CHUNK); i <= Math.floor((x1 - GX0) / CHUNK); i++) {
        const id = i + ',' + j; let list = ops.get(id); if (!list) ops.set(id, list = []); list.push(fn);
      }
  };
  const px = v => v * PPU;                         // the canvas is translated so that px(world) lands in place
  const soilTiles=Array.from({length:4},(_,v)=>detailedSoilTile(IM,v,192)),sandTiles=Array.from({length:4},(_,v)=>softGroundTile(IM,v,'sand',192));
  function tiles(m, x0, z0, x1, z1) {              // 7-unit tiles on one shared grid, clipped to the rectangle
    paint(x0, z0, x1, z1, (g, cx, cz) => {
      const ax = Math.max(x0, cx), az = Math.max(z0, cz), bx = Math.min(x1, cx + CHUNK), bz = Math.min(z1, cz + CHUNK); if (bx <= ax || bz <= az) return;
      g.save(); g.beginPath(); g.rect(px(ax), px(az), px(bx - ax), px(bz - az)); g.clip();
      for (let z = Math.floor(az / CELL); z * CELL < bz; z++) for (let x = Math.floor(ax / CELL); x * CELL < bx; x++) {
        const v = (x * 7 + z * 13 + (x * z & 3)) & 3;
        drawTerrainTile(g,m==='soil'?soilTiles[v]:m==='sand'?sandTiles[v]:IM['tile_' + m + v],m,px(x*CELL),px(z*CELL),px(CELL)+1,px(CELL)+1);
      }
      g.restore();
    });
  }
  const fill = (x0, z0, x1, z1, c) => paint(x0, z0, x1, z1, g => { g.fillStyle = c; g.fillRect(px(x0), px(z0), px(x1 - x0), px(z1 - z0)); });
  const blot = (x, z, r, c) => paint(x - r, z - r, x + r, z + r, g => { const gr = g.createRadialGradient(px(x), px(z), 0, px(x), px(z), r * PPU); gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(px(x - r), px(z - r), px(2 * r), px(2 * r)); });
  const LINE = 'rgba(196,188,166,.34)', DASH = 'rgba(205,192,150,.4)', ZEBRA = 'rgba(200,194,175,.38)';
  tiles('soil', GX0, GZ0, GX1, GZ1);
  // outer districts: paved blocks, yards, park paths
  for (const b of E.blocks) if (b.kind !== 'P' && b.kind !== 'R' && b.kind !== 'L') tiles('pave', b.x0, b.z0, b.x1, b.z1);
  for (const [x0, z0, x1, z1] of E.yards) tiles('asphalt', x0, z0, x1, z1);
  for (const [x0, z0, x1, z1] of E.paving) tiles('pave', x0, z0, x1, z1);
  // the core, as before
  tiles('pave', -44, -48, -8.5, 2.5); tiles('pave', -44, 19.5, -8.5, 51);
  for (const [x0, z0, x1, z1] of [[-35.5, -46, -30.5, 2], [-46, -26.5, -35.5, -24.5], [-30.5, -15, -20, -12]]) tiles('soil', x0, z0, x1, z1);
  tiles('asphalt', 11, -50, 47.5, 1.5);                            // industrial yard
  tiles('asphalt', 8.5, 15.5, 29, 29); tiles('pave', 9, 31, 29, 48);
  // pavements, then carriageways over them
  const N = -193, S = SHORE.prom, W = -155, X = 155;
  for (const r of ROADS_X) tiles('pave', r - 6.5, N, r + 6.5, S);
  for (const r of ROADS_Z) tiles('pave', W, r - 6.5, X, r + 6.5);
  tiles('pave', W, 3.5, X, 15.5); tiles('pave', -8.5, -15, 8.5, S); tiles('pave', -8.5, N, 8.5, -49); tiles('pave', -19, -49, 19, -13);
  tiles('pave', W, SHORE.prom - 2, X, SHORE.sand + .5);
  for (const r of ROADS_X) tiles('asphalt', r - 3.6, N, r + 3.6, S);
  for (const r of ROADS_Z) tiles('asphalt', W, r - 3.6, X, r + 3.6);
  tiles('asphalt', W, 6, X, 13); tiles('asphalt', -5, -14, 5, S); tiles('asphalt', -5, N, 5, -55.5);
  // markings
  const xs = [...ROADS_X, 0], zs = [...ROADS_Z, 9.5];
  for (const r of ROADS_X) for (let z = N; z < S; z += 4.6) if (!zs.some(q => Math.abs(z + 1 - q) < 8)) fill(r - .12, z, r + .12, z + 2.2, DASH);
  for (let z = N; z < S; z += 4.6) if ((z < -58 || z > -12) && !zs.some(q => Math.abs(z + 1 - q) < 8)) fill(-.12, z, .12, z + 2.2, DASH);
  for (const r of zs) for (let x = W; x < X; x += 4.6) if (!xs.some(q => Math.abs(x + 1.1 - q) < 9)) fill(x, r - .11, x + 2.2, r + .11, DASH);
  for (const r of ROADS_Z) for (const q of xs) for (let i = -3; i <= 3; i++) { const o = i * 1.02; fill(q + o - .26, r - 7, q + o + .26, r - 4, ZEBRA); fill(q + o - .26, r + 4, q + o + .26, r + 7, ZEBRA); }
  for (let i = -4; i <= 4; i++) { fill(i * 1.05 - .26, 2.6, i * 1.05 + .26, 5.6, ZEBRA); fill(i * 1.05 - .26, 13.4, i * 1.05 + .26, 16.4, ZEBRA); }
  // the square: a circle where the paving was lifted and laid again, slightly wrong
  tiles('pave', -9, -38, 9, -20);
  paint(-6, -35, 6, -23, g => { g.strokeStyle = 'rgba(8,10,14,.6)'; g.lineWidth = .18 * PPU; g.beginPath(); g.arc(px(0), px(-29), px(5.4), 0, 7); g.stroke(); });
  // every building stands on a slab laid square to the streets
  for (const { x, z, a, b } of lots) {
    const x0 = x - a / 2 - .45, z0 = z - b / 2 - .45, x1 = x + a / 2 + .45, z1 = z + b / 2 + .45;
    tiles('pave', x0, z0, x1, z1); fill(x0, z0, x1, z1, 'rgba(24,26,38,.22)');
    paint(x0, z0, x1, z1, g => { g.strokeStyle = 'rgba(170,164,150,.32)'; g.lineWidth = .14 * PPU; g.strokeRect(px(x0), px(z0), px(x1 - x0), px(z1 - z0)); });
  }
  // moss, grime and cracks
  for (let i = 0; i < 5200; i++) blot(rr(-170, 170), rr(-200, SHORE.sand), rr(1, 4.5), i % 3 ? 'rgba(10,12,18,.34)' : 'rgba(52,74,42,.34)');
  for (let i = 0; i < 800; i++) {                    // grass pushing through, along cracks
    let x = rr(-148, 148), z = rr(-188, 108);
    for (let j = 0; j < 7; j++) { blot(x, z, rr(.25, .7), 'rgba(74,104,50,.5)'); x += rr(-.7, .9); z += rr(-.7, .9); }
  }
  for (let i = 0; i < 6000; i++) {
    const pts = [[rr(-155, 155), rr(-195, SHORE.sand)]], c = 'rgba(5,7,10,' + rr(.25, .55).toFixed(2) + ')';
    for (let j = 0; j < 4; j++) { const [x, z] = pts[j]; pts.push([x + rr(-.8, .8), z + rr(-.8, .8)]); }
    if(!onRoad(pts[0][0],pts[0][1])&&!E.blocks.some(b=>b.kind!=='R'&&b.kind!=='P'&&b.kind!=='L'&&pts[0][0]>=b.x0&&pts[0][0]<=b.x1&&pts[0][1]>=b.z0&&pts[0][1]<=b.z1))continue;
    paint(pts[0][0] - 3, pts[0][1] - 3, pts[0][0] + 3, pts[0][1] + 3, g => { g.lineWidth = 1.1; g.strokeStyle = c; g.beginPath(); pts.forEach(([x, z], j) => g[j ? 'lineTo' : 'moveTo'](px(x), px(z))); g.stroke(); });
  }
  for (const [x, z] of [[-2.6, 22], [2.8, -4], [-24, 9], [30, 10], [-2, 40], [-54, -30], [52, 84], [-104, 40], [2, -120], [80, -62]]) paint(x - 1, z - 1, x + 1, z + 1, g => { g.fillStyle = 'rgba(6,8,11,.75)'; g.beginPath(); g.arc(px(x), px(z), px(.75), 0, 7); g.fill(); g.strokeStyle = 'rgba(150,146,132,.4)'; g.lineWidth = 1.3; g.stroke(); });
  // beach: dry sand, wind ripples, grit, a dark wet band at the water, then the seawall edge
  tiles('sand', GX0, SHORE.sand, GX1, GZ1);
  for (let i = 0; i < 2600; i++) blot(rr(GX0, GX1), rr(SHORE.sand, GZ1), rr(.5, 3), i % 2 ? 'rgba(56,43,35,.18)' : 'rgba(165,140,108,.16)');
  for (let i = 0; i < 9000; i++) { const x = rr(GX0, GX1), z = rr(SHORE.sand, GZ1); fill(x, z, x + rr(.08, .5), z + .07, i % 3 ? 'rgba(71,57,44,.16)' : 'rgba(206,181,140,.18)'); }
  // damp sand deepening toward the water, with an uneven upper edge
  for (let i = 0; i < 900; i++) blot(rr(GX0, GX1), SHORE.water + rr(-3.5, 2), rr(1.2, 3.6), 'rgba(12,14,28,.34)');
  paint(GX0, SHORE.water - 6, GX1, GZ1, g => { const q = g.createLinearGradient(0, px(SHORE.water - 6), 0, px(SHORE.water + 1)); q.addColorStop(0, 'rgba(10,12,24,0)'); q.addColorStop(1, 'rgba(10,12,24,.6)'); g.fillStyle = q; g.fillRect(px(GX0), px(SHORE.water - 6), px(GX1 - GX0), px(GZ1 - SHORE.water + 6)); });
  for (let i = 0; i < 2200; i++) { const x = rr(GX0, GX1), z = SHORE.water + Math.sin(x * .13) * 1.1 + rr(-3.6, .6), r = rr(.05, .17);   // shells and pebbles along the tide line
    paint(x - r, z - r, x + r, z + r, g => { g.fillStyle = i % 4 ? 'rgba(18,14,22,.75)' : 'rgba(186,176,184,.6)'; g.beginPath(); g.ellipse(px(x), px(z), px(r), px(r * .6), 0, 0, 7); g.fill(); }); }
  // the promenade gives way to dune grass: drifted sand over its edge, then thick tufts thinning toward the water
  for (let i = 0; i < 520; i++) blot(rr(GX0, GX1), SHORE.sand + rr(-1.6, .6), rr(.5, 2.1), 'rgba(104,88,84,.5)');
  const blades = (x, z, r, n) => {
    const list = Array.from({ length: n }, () => { const a = rr(0, 7), d = Math.sqrt(R()) * r; return [x + Math.cos(a) * d, z + Math.sin(a) * d * .7, rr(-.2, .3), rr(.22, .6), R() * 3 | 0]; });
    paint(x - r - 1, z - r - 1, x + r + 1, z + r + 1, g => { g.lineWidth = 1.5; for (const [bx, bz, dx, h, c] of list) { g.strokeStyle = ['rgba(52,78,46,.9)', 'rgba(88,108,60,.85)', 'rgba(128,120,84,.7)'][c]; g.beginPath(); g.moveTo(px(bx), px(bz)); g.quadraticCurveTo(px(bx), px(bz - h * .6), px(bx + dx), px(bz - h)); g.stroke(); } });
  };
  for (let x = GX0; x < GX1; x += rr(.9, 2.4)) {
    if (Math.abs(x) < SHORE.pierW + 1) continue;
    const edge = SHORE.sand + 3 + Math.sin(x * .11) * 1.8 + Math.sin(x * .047 + 2) * 1.4;
    blot(x, SHORE.sand + rr(0, edge - SHORE.sand), rr(1, 2.6), 'rgba(34,54,34,.5)');
    for (let i = 0; i < 3; i++) blades(x + rr(-1, 1), SHORE.sand + rr(-.3, edge - SHORE.sand), rr(.5, 1.3), 26);
    if (R() < .3) blades(x, edge + rr(.5, 4), rr(.3, .7), 12);
  }
  // the way in from the north: leaf litter and soil under the trees, a worn trail, then broken road and paving
  const grass = (x0, z0, x1, z1) => paint(x0, z0, x1, z1, (g, cx, cz) => { g.save(); g.beginPath(); g.rect(px(x0), px(z0), px(x1 - x0), px(z1 - z0)); g.clip();
    for (let z = Math.floor(Math.max(z0, cz) / CELL); z * CELL < Math.min(z1, cz + CHUNK); z++) for (let x = Math.floor(Math.max(x0, cx) / CELL); x * CELL < Math.min(x1, cx + CHUNK); x++) drawTerrainTile(g,IM['tile_grass' + ((x * 7 + z * 13) & 3)],'grass',px(x*CELL),px(z*CELL),px(CELL)+1,px(CELL)+1);
    g.restore(); });
  grass(GX0, GZ0, GX1, -214);
  for (let i = 0; i < 700; i++) { const z = rr(-222, -196); blot(rr(-60, 60), z, rr(1, 3.5), 'rgba(46,70,40,' + (.55 * wildness(z - 14)).toFixed(2) + ')'); }
  for (let i = 0; i < 1500; i++) blot(rr(-60, 60), rr(GZ0, -214), rr(.8, 3), i % 2 ? 'rgba(12,16,12,.38)' : 'rgba(70,56,36,.28)');
  for (let i = 0; i < 90; i++) { const z = rr(-226, -202), x = rr(-4, 4); fill(x, z, x + rr(.5, 1.8), z + rr(.4, 1.4), 'rgba(40,42,52,.8)'); }   // asphalt breaking up
  tiles('asphalt', -4.2, -204, 4.2, -193); tiles('pave', -7.5, -202, -4.2, -193); tiles('pave', 4.2, -198, 7.5, -193);
  // Native ground albedo stays ungraded: the shared time/weather lighting
  // already supplies the cool night response. Only unreachable map edges
  // retain a local fade; a baked night wash darkened pavement even at noon.
  const edge = (x0, z0, x1, z1, ax, az, bx, bz) => paint(x0, z0, x1, z1, g => { const gr = g.createLinearGradient(px(ax), px(az), px(bx), px(bz)); gr.addColorStop(0, 'rgba(6,8,14,0)'); gr.addColorStop(1, 'rgba(6,8,14,.78)'); g.fillStyle = gr; g.fillRect(px(x0), px(z0), px(x1 - x0), px(z1 - z0)); });
  edge(GX0, GZ0, -150, SHORE.sand, -150, 0, -174, 0); edge(150, GZ0, GX1, SHORE.sand, 150, 0, 174, 0); edge(-150, GZ0, -52, -190, 0, -190, 0, -212); edge(52, GZ0, 150, -190, 0, -190, 0, -212);
  // cast and contact shadows
  for (const s of shadows) {
    if(s.lampFoot) {
      blot(s.x,s.z,.65,'rgba(4,7,12,.52)');
    } else if (s.rect) {
      paintCityContact(s,paint,px);
    } else blot(s.x + Math.min(3, s.ht * .12), s.z, Math.max(.7, s.rx * 1.9), 'rgba(2,4,8,.6)');
  }

  const roofs=bakeRoofs(T,architecture,{x0:OX+GX0,x1:OX+GX1,z0:OZ+GZ0,z1:OZ+GZ1},1536,2048,T.RedFormat);
  const chunks = new Map(), chunkGeo = new T.PlaneGeometry(CHUNK, CHUNK).rotateX(-Math.PI / 2);
  const aniso = Math.min(8, ren.capabilities.getMaxAnisotropy());
  function makeChunk(i, j) {
    const x0 = GX0 + i * CHUNK, z0 = GZ0 + j * CHUNK, hz = Math.min(CHUNK, GZ1 - z0);
    const cv = document.createElement('canvas'); cv.width = CHUNK * PPU; cv.height = CHUNK * PPU;
    const g = cv.getContext('2d'); g.translate(-x0 * PPU, -z0 * PPU);
    g.beginPath(); g.rect(x0 * PPU, z0 * PPU, CHUNK * PPU, hz * PPU); g.clip();   // nothing is painted on the sea
    for (const fn of ops.get(i + ',' + j) || []) fn(g, x0, z0);
    const t = new T.CanvasTexture(cv); t.anisotropy = aniso; setTerrainFilters(T,t);
    const m = new T.Mesh(chunkGeo, new T.MeshBasicMaterial({ map: t, alphaTest: .5, depthWrite: false, depthTest: false, fog: true }));
    ctx.PUD?.patch(m.material,[OX,OZ],true);
    m.position.set(OX + x0 + CHUNK / 2, 0, OZ + z0 + CHUNK / 2); m.renderOrder = -100; m.frustumCulled = true; grp.add(m);
    chunks.set(i + ',' + j, { m, i, j, x: x0 + CHUNK / 2, z: z0 + CHUNK / 2 });
  }
  const NI = Math.ceil((GX1 - GX0) / CHUNK), NJ = Math.ceil((GZ1 - GZ0) / CHUNK);
  function stream(x, z, reach, budget) {            // x, z local: paint the nearest missing chunks, drop far ones
    const want = [];
    for (let j = 0; j < NJ; j++) for (let i = 0; i < NI; i++) {
      const d = Math.hypot(Math.max(0, Math.abs(GX0 + (i + .5) * CHUNK - x) - CHUNK / 2), Math.max(0, Math.abs(GZ0 + (j + .5) * CHUNK - z) - CHUNK / 2));
      if (d < reach && !chunks.has(i + ',' + j)) want.push([d, i, j]);
    }
    want.sort((a, b) => a[0] - b[0]);
    for (const [, i, j] of want.slice(0, budget)) makeChunk(i, j);
    for (const [id, c] of chunks) if (Math.hypot(c.x - x, c.z - z) > reach + 70) { grp.remove(c.m); c.m.material.map.dispose(); c.m.material.dispose(); chunks.delete(id); }
  }
  stream(L.SPAWN.x, L.SPAWN.z, 62, 99);
  const groundStream = createCityGroundStreamPolicy(CHUNK);
  const flats = [];
  const flat = (w, d, z, color, order) => {         // plain land beyond the painted ground
    const t = new T.Texture(terrainTileSource(IM.tile_soil0,'soil')); setTerrainFilters(T,t); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(w / 7, d / 7); t.needsUpdate = true;
    const base = new T.Color(color);
    const o = new T.Mesh(new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: t, color, depthWrite: false, depthTest: false }));
    o.position.set(OX, -.01, OZ + z); o.renderOrder = order; o.frustumCulled = false; o.userData.base = base; grp.add(o); flats.push(o);
  };
  flat(1400, 900, SHORE.sand - 450, 0x1c2029, -101);
  flat(1400, GZ1 - SHORE.sand, (GZ1 + SHORE.sand) / 2, 0x3a3236, -101);
  // the sea itself, and no walking into it except along the pier
  const sea = createSea({ T, grp, ox: OX, oz: OZ, water: SHORE.water, pierW: SHORE.pierW, pierEnd: SHORE.pierEnd, aniso });
  for (const side of [-1, 1]) sol.push({ x: OX + side * (SHORE.pierW + 100), z: OZ + SHORE.water + 29, rx: 100, rz: 29.4 });
  for (const side of [-1, 1]) sol.push({ x: OX + side * (HALF + 90), z: OZ + (L.BOUNDS.z0 + CITY_EDGE) / 2, rx: 90, rz: (CITY_EDGE - L.BOUNDS.z0) / 2, edge: 1 });
  // each city sprite only ever needs the lights that can reach it
  const cityLights = LT.slice(lt0);
  const patches=new Map([...fixedLights.map(([l,p])=>[l,p]),...lamps.map(l=>[l.light,l.pool])]);
  const citySprites=SPR.slice(spr0);
  const light = () => { for (const s of citySprites) {
    const u=s.userData, own=lightOccluders.find(b=>!b.disabled&&b.x===u.x&&b.z===u.z);
    u.L=cityLights.filter(l=>spriteReceivesPractical(l,u,own));u.city=true;
  }};
  function refreshCityLightOcclusion(changed=null){
    for(const l of cityLights){
      if(changed&&Math.abs(changed.x-l.x)>16+changed.rx)continue;
      if(changed&&Math.abs(changed.z-l.z)>16+changed.rz)continue;
      l.occlusion=bakeCityLight(l,lightOccluders);
      const p=patches.get(l);
      if(p){p.material.alphaMap?.dispose();p.material.alphaMap=makeCityPoolMask(T,l.occlusion,p.userData.lightSize,p.position.x,p.position.z);p.material.needsUpdate=true;}
    }
    light();
  }
  refreshCityLightOcclusion();
  progress(.96, 'Switching on what still works…'); await frame();

  // ---------- wildlife: birds on the street, moths at the lamps, eyes in the unlit lots ----------
  const habitat = {
    birds: [[-3, 30], [5, 10], [-18, 8], [-4, -22], [33, -12], [18, 33], [-78, -84], [0, -128], [80, 38], [-78, 90], [54, 62], [-30, 123], [24, 125], [96, 122], [-110, 124], [0, 150]].map(([x, z]) => ({ x: OX + x, z: OZ + z, n: 3 + (R() * 3 | 0) })),
    moths: lamps.filter((_, i) => i % 4 === 0).map(l => ({ x: l.head.x - .7, y: l.head.y - .7, z: l.head.z - .7 })),
    eyes: [[-45, -26], [-21, -37], [-44, 9], [-17, 38], [45, -18], [13, -50], [-45, -50], [45, 38], [-18, -14], [-78, -128], [-128, -50], [128, -168], [-132, 38], [80, -40], [-30, -170]].map(([x, z]) => ({ x: OX + x, y: rr(.8, 1.7), z: OZ + z })),
  };
  progress(1, '???');

  const near = (a, b, d) => Math.max(0, Math.min(1, 1 - Math.hypot(a.x - b.x, a.z - b.z) / d));
  installCrossings(T,grp,objects,OX,OZ);
  const fixtureProjection=new T.Vector3();
  const sightBoxes={boxes:lightOccluders};
  const _tc = new T.Color(), _tc2 = new T.Color(), _lk = { fogHex: 0, fogD: 0, amb: [0, 0, 0], fogT: [0, 0, 0] };
  return {
    get environmentRevision(){return environmentRevision;},
    get environmentObjects(){return lightOccluders.filter(b=>!b.disabled&&b.ht>0&&b.rx>0&&b.rz>0).map(b=>({...b,height:b.ht,kind:'solid',nativeShadow:true}));},
    reflectionGround: grp, architecture, groundShadowReceiver:'streamed-flat',
    objects, notes, habitat, exit, collapsePoint, ground: null, origin: { x: OX, z: OZ }, urban: 0,
    // on the sand the view cuts to face the sea; out here no building is left in frame. The gap between the two lines stops flicker.
    streetLightObservation(P,camera,tod,weather){
      if(!grp.visible||!camera)return null;
      let best=null,bestDist=16;
      for(const l of lamps){
        const d=Math.hypot(l.head.x-P.x,l.head.z-P.z);
        if(d>bestDist||!l.glow.visible||!clearContact(P,l.head,sightBoxes))continue;
        fixtureProjection.copy(l.head).project(camera);
        const seen=visibleCityLight({distance:d,projection:fixtureProjection,clear:true,renderI:l.light.renderI,lampFactor:tod?.lampFactor,mist:Math.min(1,Math.max(0,((weather?.mist??1)-1.35)/.6)),storm:(weather?.rain??0)**2+(weather?.black??0)});
        if(seen){best=seen;bestDist=d;}
      }
      return best;
    },
    surfaceAt(x,z){return cityShoreContact(x,z,SHORE,{x:OX,z:OZ}).surface;},
    footprintCondition(x,z){return cityShoreContact(x,z,SHORE,{x:OX,z:OZ});},
    view(P, now) { return P.z - OZ > (now ? 121 : 123.5) ? 1 : 0; },
    sign: { x: OX + L.SIGN.x + 3.2, z: OZ + L.SIGN.z + .6 },
    spawn: { x: OX + L.SPAWN.x, z: OZ + L.SPAWN.z },
    bounds: { x0: OX + L.BOUNDS.x0, x1: OX + L.BOUNDS.x1, z0: OZ + L.BOUNDS.z0, z1: OZ + L.BOUNDS.z1 },
    amb: [.66, .64, .8], fog: 0x1d1d2e, fogD: .0128,
    air: { shelter: 1, hiss: 1.3, patter: .75, roar: 1, wind: .9 },     // hard streets: a brighter hiss
    setVisible(v) { if(v&&!grp.visible)groundStream.invalidate(); architecture.visible = grp.visible = v; showRoofs(roofs,v); if(!v)facadeLighting.clear(); },
    wrong(P) { return .04 + .3 * near(P, { x: OX, z: OZ - 33 }, 22); },
    update(t, dt, P, e) {
      // air, haze and sound change with the ground: close green forest -> hard open streets
      const w = wildness(P.z - OZ), mix = (a, b) => a + (b - a) * w;
      const tod = e.tod, d = tod ? tod.daylight : 0, tw = tod ? tod.twilight : 0, lampK = tod ? tod.lampFactor : 1;
      this.urban = 1 - w;
      const nFog = (Math.round(mix(29, 16)) << 16) | (Math.round(mix(29, 32)) << 8) | Math.round(mix(46, 34));
      if (tod) {
        const lk = tod.mapLook(2, null, _lk);
        this.fog = _tc.setHex(nFog).lerp(_tc2.setHex(lk.fogHex), Math.min(1, d + tw * .85)).getHex();
        this.fogD = mix(lk.fogD, lk.fogD * 1.28);
      } else {
        this.fog = nFog;
        this.fogD = mix(.0128, .0165);
      }
      Object.assign(this.air, { shelter: mix(1, .75), hiss: mix(1.3, .6), patter: mix(.75, 1.4), roar: mix(1, .8), wind: mix(.9, .75) });
      const ground = groundStream.request(P.x - OX, P.z - OZ - 6, e.view || P.z - OZ > 112 ? 105 : 62);
      stream(ground.x, ground.z, ground.reach, ground.budget);
      const grR = 1 + .55 * d + .30 * tw, grG = 1 + .50 * d + .16 * tw, grB = 1 + .38 * d + .14 * tw;
      for (const c of chunks.values()) c.m.material.color.setRGB(grR, grG, grB);
      for (const f of flats) { const b = f.userData.base; f.material.color.setRGB(b.r * grR, b.g * grG, b.b * grB); }
      sea.update(t, e.camPos, e.view, e.fog, e.rain, e.flash, e.cloud, tod, e.black || 0, e.starlight);
      const reach = e.view ? 140 : 62;
      for (const f of flares) {                     // facing the sea, a lamp between you and the camera would hang in the sky
        const dx = f.position.x - P.x, dz = f.position.z - P.z;
        f.visible = !f.userData.taken && Math.abs(dx) < reach && Math.abs(dz) < reach && !e.behind(dx, dz);
      }
      const power = 1 - (e.starlight || 0);
      for (const [light, patch, intensity, opacity] of fixedLights) {
        light.I = intensity * power;
        light.renderI = intensity * power * lampK;
        patch.material.opacity = opacity * power * lampK;
      }
      const wxBoost = 1 + .40 * (e.rain || 0) + .18 * (e.cloud || 0);
      for (const l of lamps) {                      // the lamps sink low as you walk under them
        const target = 1 - .82 * near(P, l, 7.5), flicker = Math.sin(t * 11 + l.ph * 7) > .985 ? .35 : 1;
        l.k += (target - l.k) * Math.min(1, dt * 2.5);
        const output=cityPracticalPower(flicker,lampK,power,disrupted(e.blackout,l));
        const k=l.k*output; // camera-near fade protects the optical halo only
        l.glow.material.opacity = Math.min(.95, .74 * k * wxBoost);
        l.pool.material.opacity = Math.min(.40, .30 * output * wxBoost);
        l.light.I = 1.15 * k; // legacy enemy/gameplay response unchanged
        l.light.renderI=1.35*output; // visible light remains on while the player walks underneath

      }
      for (const w of windows) {
        const dip = w.fl && Math.sin(t * 7.3 + w.ph * 5) * Math.sin(t * 2.9 + w.ph) > .72 ? .15 : 1;   // a tube on its way out
        w.glow.material.opacity = power * Math.min(.95, w.base * (.88 + .12 * Math.sin(t * 2.3 + w.ph)) * dip * (1 + .22 * (e.rain || 0))) * lampK;
      }
      vendGlow.material.opacity = power * (.4 + .08 * Math.sin(t * 17) * (Math.sin(t * .7) > .6 ? 1 : .15)) * (.35 + .65 * lampK);
      const on = Math.sin(t * 2.4 - 2.2) > -.1;     // the station beacon's rhythm, half a beat late
      mast.material.opacity = power * (on ? .85 : .05); mastLight.I = power * (on ? .8 : .04); mastLight.renderI=mastLight.I*lampK;
      facadeLighting.update(cityLights,P,e.qualityTier);
    },
  };
}
