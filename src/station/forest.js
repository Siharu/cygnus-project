import { detailedSoilTile } from './soft_ground.js';
import { drawTerrainTile,terrainTileSource,setTerrainFilters } from './terrain_pixels.js';
import { dryTrailSpur, bridgeApproachPoint } from './silvan_trail.js';
import {createSilvanTerrain,createSilvanBankCollision,resolveSilvanInspectionStand,SILVAN_WALK_BOUNDS} from './silvan_layout.js';
import { groundUniforms,AIR_COVER_GLSL } from '../env/ground_air.js';
import { ENV } from '../env/env.js';
import { createWaterMotion,WATER_MOTION_GLSL } from './water_motion.js';
// ===== DRIFTER — SILVAN (forest section) =====
// A separate map, built lazily behind the loading screen the first time the player enters it.
// Everything is made from the existing game assets: foliage / rock sprites (assets/game/fol_*, rok_*)
// and the grass + soil ground tiles, plus a long animated three.js river and a few 3D wooden bridges.
//
// Layout (local coords, world = local + (OX,OZ)): the forest is ~250 units long, west -> east.
// A river winds the whole length (flows west -> east), with a wide pool near x=34 and three bridges.
// A dirt trail follows the banks and crosses at each bridge. Dense woods outside, glades inside.
//
// Tweakables are at the top of buildForest(): river shape (zc/hw), bridge x targets, densities.

import { buildSilvanLandmarks, resolveAllSilvanLandmarkSpots } from './silvan_landmarks.js';
import { routeClear, woodlandRoute } from './woodland.js';
import { resolveForageSites, fruitingMap, mushroomPatch } from './forage_art.js';
import { forageType, forageWait } from './story/resources.js';

export const OX = 1000, OZ = 0;

export async function buildForest(ctx, progress) {
  const { T, sc, IM, META, spr, glow, LT, circ, SHAFT, shaftTex, ren } = ctx;
  const tick = () => new Promise(r => requestAnimationFrame(r));
  let tLast = performance.now();
  const slice = async () => { if (performance.now() - tLast > 14) { await tick(); tLast = performance.now(); } };
  const report = async (p, m) => { progress(Math.min(1, p), m); await tick(); tLast = performance.now(); };
  await report(.03, 'Charting the river…');

  // ---------- helpers ----------
  const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const RN = mulberry(0xF0AE57), rr = (a, b) => a + RN() * (b - a), pick = a => a[RN() * a.length | 0];
  const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const hash2 = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const vnoise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
  const fbm = (x, y) => vnoise(x, y) * .6 + vnoise(x * 2.1 + 7, y * 2.1 + 3) * .3 + vnoise(x * 4.3 + 1, y * 4.3 + 9) * .1;

  // ---------- map size ----------
  const HX = 128, HZ = 52;      // baked ground half-extent
  const PX = SILVAN_WALK_BOUNDS.px, PZ = SILVAN_WALK_BOUNDS.pz;      // player walk bounds
  const FX = 150, FZ = 68;      // sprites are scattered out to here (beyond the ground bake)

  // ---------- river (flows west -> east; edit these three functions to reshape it) ----------
  const terrain=createSilvanTerrain();
  const {zc,dzc,hw,cs,riverD,BR,bridgeFrame,onDeck,trail,trailD,trailAtX,walkTrail}=terrain;
  await report(.07, 'Finding the old trail…');

  // ---------- placement ----------
  const placed = new Map(), CELL = 10, SHL = [], signClearables = [];
  const addPlaced = (x, z, r) => { const k = (Math.floor(x / CELL)) + ',' + (Math.floor(z / CELL)); (placed.get(k) || placed.set(k, []).get(k)).push({ x, z, r }); };
  const free = (x, z, r) => { const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const a = placed.get((cx + i) + ',' + (cz + j)); if (a) for (const p of a) if (Math.hypot(x - p.x, z - p.z) < (r + p.r) * .9) return false; } return true; };
  const fadeable = s => {
    const m = s.material; s.userData.f = 1;
    const prior = m.onBeforeCompile;   // keep the wind sway already on foliage
    m.onBeforeCompile = (sh, r) => {
      prior.call(m, sh, r);
      sh.uniforms.fade = m.userData.fu = { value: 1 };
      sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'uniform float fade;\nvoid main() {')
        .replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n if (fade < .999 && fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))) > fade) discard;');
    };
    const key = m.customProgramCacheKey.call(m); m.customProgramCacheKey = () => 'fade|' + key;
  };
  function put(key, x, z, h, o = {}) {
    const s = spr(key, OX + x, OZ + z, h, { flip: RN() < .5 });
    const w = s.userData.w;
    if (h >= 2.8) fadeable(s);   // canopies + bushes dither out when they cover the player (see main.js)
    let c = null;
    if (o.r) { c = { x: OX + x, z: OZ + z, r: o.r }; circ.push(c); }
    addPlaced(x, z, o.sp || w * .2);
    let shEntry = null;
    if (o.sh) { shEntry = { x, z, rx: w * o.sh, rz: w * o.sh * .8, a: o.sa || .45 }; SHL.push(shEntry); }
    if (o.clearForSign) signClearables.push({ x, z, s, c, shEntry });
    return s;
  }
  const rock = (k, x, z, s, o = {}) => { const m = META[k]; return put(k, x, z, m.h * s, Object.assign({ sh: .3, sa: .4, sp: m.w * s * .3 }, o)); };

  const TREES = [['fol_banyan_tree', 15.5, .22], ['fol_round_canopy_tree', 13, .2], ['fol_round_canopy_tree', 13, .2], ['fol_slim_canopy_tree', 14.5, .14], ['fol_slim_canopy_tree', 14.5, .14], ['fol_wide_branching_tree', 13, .2], ['fol_wide_branching_tree', 13, .2], ['fol_young_tree', 8.5, .12], ['fol_sapling', 5.4, .1]];
  const BUSH = [['fol_dense_bush', 3.6], ['fol_low_wide_bush', 3], ['fol_thorny_shrub', 2.9], ['fol_flowering_bush', 3.4], ['fol_tropical_banana_plant', 3.6]];
  const PLANT = [['fol_fern_clump', 2.4], ['fol_fern_clump', 2.4], ['fol_tall_wild_grass', 3.4], ['fol_broadleaf_plant', 2.6], ['fol_creeping_groundcover', 2], ['fol_fallen_leafy_branch', 1.5]];
  const FLOWER = [['fol_yellow_flower_patch', 1.7], ['fol_white_wildflower_patch', 1.8]];
  const ROCKB = ['rok_01', 'rok_02', 'rok_03', 'rok_04', 'rok_05'];
  const ROCKC = ['rok_08', 'rok_09', 'rok_10', 'rok_12', 'rok_14', 'rok_16', 'rok_17', 'rok_18', 'rok_20', 'rok_22'];
  const ROCKS = ['rok_35', 'rok_37', 'rok_45', 'rok_47', 'rok_44', 'rok_43', 'rok_41', 'rok_40'];
  const dens = (x, z) => fbm(x * .022 + 13, z * .026 + 5);

  // fixed spots: arrival cairn (west end) and spawn just up the trail from it
  let ci = 0; trail.forEach((p, i) => { if (Math.abs(p[0] + 112) < Math.abs(trail[ci][0] + 112)) ci = i; });
  const CAIRN = { x: trail[ci][0], z: trail[ci][1] }, nx_ = trail[ci + 1], dl_ = Math.hypot(nx_[0] - CAIRN.x, nx_[1] - CAIRN.z);
  const SPAWN = { x: CAIRN.x + (nx_[0] - CAIRN.x) / dl_ * 3.8, z: CAIRN.z + (nx_[1] - CAIRN.z) / dl_ * 3.8 };   // just up the trail from the cairn
  addPlaced(CAIRN.x, CAIRN.z, 5);
  const microSpots = resolveAllSilvanLandmarkSpots({ px: PX - 5, pz: PZ - 4, trailAtX, riverD });
  const nearMicro = (x, z, r = 7.8) => microSpots.some(s => Math.hypot(x - s.lx, z - s.lz) < r || Math.hypot(x - (s.lx + 5.5), z - (s.lz + 5.5)) < 8.5);
  for (const s of microSpots) addPlaced(s.lx, s.lz, 5.2);
  // The survey notes sit beside, not inside, the walk corridor. Prepare these
  // before scattering woods; the boulder next to the water needs a dry margin.
  const SIDE = x => x < BR[0].bx ? -1 : x < BR[1].bx ? 1 : x < BR[2].bx ? -1 : 1;
  const authoredNotes=[[-84,-SIDE(-84),3.4],[-30,-SIDE(-30),4.2],[34,-SIDE(34),3.6],[94,SIDE(94),5.2],[112,SIDE(112),3.0]];
  const noteSites=new Map(authoredNotes.map(([x,side,off])=>{
    const p=trailAtX(x);p[1]+=side*off;
    if(riverD(...p)<2.8)p[1]=zc(p[0])+SIDE(x)*(hw(p[0])+2.85)/cs(p[0]);
    return [x,p];
  }));
  for(const [x,z] of noteSites.values())addPlaced(x,z,2.2);
  // Subtle worn side paths reach all existing survey clearings. Only ordinary
  // camp/fishing branches get labels. The unmarked trail remains unlabelled.
  const guideSpurs=[];
  for(const spot of microSpots){
    const plan=dryTrailSpur(walkTrail,[spot.lx,spot.lz],riverD,24);
    if(plan)guideSpurs.push({...plan,label:spot.def.id==='silvan_camp'?'FORESTRY CAMP':'',subtle:spot.def.id!=='silvan_camp'});
  }
  for(const target of noteSites.values()){
    const plan=dryTrailSpur(walkTrail,target,riverD,15);
    if(plan)guideSpurs.push({...plan,label:'',subtle:true});
  }
  for(const x of [-78,40]){
    const side=x<BR[0].bx?-1:x<BR[1].bx?1:x<BR[2].bx?-1:1;
    const plan=dryTrailSpur(walkTrail,[x,zc(x)+side*(hw(x)+1.5)/cs(x)],riverD,13);
    if(plan)guideSpurs.push({...plan,label:'FISHING BANK'});
  }
  // A narrow unlabelled deer trail leading away from the river. Reserve it
  // before placing trees, bushes, and rocks so the entrance is truly walkable.
  const hiddenStart=trailAtX(-24),hiddenSide=hiddenStart[1]<zc(hiddenStart[0])?-1:1;
  const hiddenEnd=[hiddenStart[0]-2.5,hiddenStart[1]+hiddenSide*9.2];
  const hiddenPlan=dryTrailSpur(walkTrail,hiddenEnd,riverD,15);
  const hiddenSpur=hiddenPlan||{start:hiddenStart,end:hiddenEnd,length:Math.hypot(hiddenEnd[0]-hiddenStart[0],hiddenEnd[1]-hiddenStart[1])};
  guideSpurs.push({...hiddenSpur,hidden:true,label:''});
  const hiddenClear=(x,z)=>Math.hypot(x-hiddenSpur.end[0],z-hiddenSpur.end[1])<5.3;
  const spurDistance=(x,z)=>guideSpurs.reduce((a,{start:[sx,sz],end:[ex,ez],length})=>{
    const dx=ex-sx,dz=ez-sz,v=Math.max(0,Math.min(1,((x-sx)*dx+(z-sz)*dz)/(length*length)));
    return Math.min(a,Math.hypot(x-sx-v*dx,z-sz-v*dz));
  },Infinity);
  const forageSites=resolveForageSites({px:PX,pz:PZ,trailAtX,trailD,riverD,riverCenter:zc,avoid:(x,z)=>nearMicro(x,z,9)||Math.hypot(x-CAIRN.x,z-CAIRN.z)<8||onDeck(x,z,2)});
  for(const s of forageSites){addPlaced(s.lx,s.lz,2.5);addPlaced(s.ix,s.iz,1.5);}


  // trees (dense woods, thinner glades, tight wall outside the walk bounds)
  { let n = 0;
    for (let k = 0; k < 40000 && n < 820; k++) {
      const x = rr(-FX, FX), z = rr(-FZ, FZ), play = Math.abs(x) < PX + 8 && Math.abs(z) < PZ + 6;
      if (RN() > (play ? .08 + .92 * sm(.4, .58, dens(x, z)) : .95)) continue;
      if (riverD(x, z) < 3.4 || (trailD(x, z) < 6.2 || spurDistance(x,z)<2.35) || Math.hypot(x - CAIRN.x, z - CAIRN.z) < 8 || hiddenClear(x,z) || nearMicro(x, z, 7.8) || !free(x, z, 3.1)) continue;
      const t = pick(TREES); put(t[0], x, z, t[1] * rr(.74, .98), { r: .55, sp: 3.1, sh: t[2], sa: .5 }); n++;
      if (k % 400 == 0) await slice();
    } }
  await report(.2, 'Planting the woods…');

  // bushes
  { let n = 0;
    for (let k = 0; k < 30000 && n < 620; k++) {
      const x = rr(-FX, FX), z = rr(-FZ, FZ), d = dens(x, z);
      if (RN() > .18 + .6 * sm(.36, .55, d)) continue;
      if (riverD(x, z) < 1.4 || (trailD(x, z) < 3.1 || spurDistance(x,z)<1.1) || !free(x, z, 1.4)) continue;
      const b = pick(BUSH); put(b[0], x, z, b[1] * rr(.85, 1.2), { r: .7, sp: 1.4, sh: .22, sa: .35, clearForSign: true }); n++;
      if (k % 400 == 0) await slice();
    } }
  await report(.27, 'Scattering ferns and wildflowers…');

  // ground cover; flowers favour the glades
  { let n = 0;
    for (let k = 0; k < 30000 && n < 1000; k++) {
      const x = rr(-FX + 4, FX - 4), z = rr(-FZ + 4, FZ - 4), d = dens(x, z);
      if (riverD(x, z) < .9 || (trailD(x, z) < 2.0 || spurDistance(x,z)<.68) || !free(x, z, .9)) continue;
      const g = d < .42 && RN() < .5 ? pick(FLOWER) : pick(PLANT);
      put(g[0], x, z, g[1] * rr(.8, 1.25), { sp: 1.0, clearForSign: true }); n++;
      if (k % 500 == 0) await slice();
    } }
  await report(.33, 'Wetting the river banks…');

  // reeds + cattails hugging both banks, stones in the shallows
  for (let x = -FX; x < FX; x += rr(1.3, 2.6)) {
    const c = zc(x), h = hw(x), l = Math.hypot(1, dzc(x)), nx = -dzc(x) / l, nz = 1 / l;
    for (const s of [-1, 1]) {
      if (RN() < .22) continue;
      const off = h + rr(-.4, 1.7), px = x + nx * s * off, pz = c + nz * s * off;
      if ((trailD(px, pz) < 2.0 || spurDistance(px,pz)<.68) || onDeck(px, pz, 1.5)) continue;
      put(pick(['fol_marsh_reeds', 'fol_cattails', 'fol_cattails', 'fol_tall_wild_grass']), px, pz, rr(3.2, 4.8), { sp: 1.0, clearForSign: true });
    }
    if (x % 3 < 1.4 && RN() < .5) {   // a stone sitting in the shallows
      const s = RN() < .5 ? -1 : 1, off = h * rr(.55, .92), px = x + nx * s * off, pz = c + nz * s * off;
      if (!onDeck(px, pz, 2)) { const k = pick(ROCKC.slice(0, 5)); rock(k, px, pz, rr(.017, .024), { sh: 0 }); }
    }
    if (((x * 7) | 0) % 40 == 0) await slice();
  }
  await report(.4, 'Rolling in boulders…');

  // rocks, logs
  { let n = 0;
    for (let k = 0; k < 8000 && n < 40; k++) {
      const x = rr(-FX + 8, FX - 8), z = rr(-FZ + 8, FZ - 8);
      if (riverD(x, z) < 2.5 || trailD(x, z) < 2.4 || spurDistance(x,z)<1.75 || !free(x, z, 2)) continue;
      const b = pick(ROCKB); rock(b, x, z, rr(.021, .03), { r: META[b].w * .022 * .3 }); n++;
    }
    n = 0;
    for (let k = 0; k < 8000 && n < 150; k++) {
      const x = rr(-FX + 4, FX - 4), z = rr(-FZ + 4, FZ - 4);
      if (riverD(x, z) < .8 || trailD(x, z) < 1.2 || spurDistance(x,z)<.85 || !free(x, z, .8)) continue;
      rock(pick(ROCKS.concat(ROCKC.slice(5))), x, z, rr(.014, .022)); n++;
    } }

  // ---------- landmarks (examinable) ----------
  const FOB = [];
  const deepwoodGate={x:OX+hiddenSpur.end[0],z:OZ+hiddenSpur.end[1],t:'f',to:8,n:'Slip through the hidden forest trail',deepwoodGate:true};
  FOB.push(deepwoodGate);

  const near = (x, off, s) => { const p = noteSites.get(x)||trailAtX(x); return noteSites.has(x)?[...p]:[p[0], p[1] + s * off]; };
  const landmark = (x, side, off, o) => { const p = near(x, off, side); const w = { x: OX + p[0], z: OZ + p[1] }; Object.assign(w, o); FOB.push(w); return p; };

  // cairn at the west end: back to the station
  rock('rok_41', CAIRN.x - .5, CAIRN.z + .4, .022, { sh: .3 }); rock('rok_43', CAIRN.x + .6, CAIRN.z - .2, .02, { sh: .3 }); rock('rok_42', CAIRN.x, CAIRN.z - .9, .02, { sh: .3 });
  rock('rok_08', CAIRN.x + .1, CAIRN.z + .1, .016, { sh: 0 });
  FOB.push({ x: OX + CAIRN.x, z: OZ + CAIRN.z, n: 'Return to the meadow', t: 'f', to: 0 });

  { const p = landmark(-84, -SIDE(-84), 3.4, { n: 'Fishing line', note: 'A line runs from the bank into the current, still taut. Whatever bit never let go.' }); put('fol_fallen_leafy_branch', p[0], p[1], 1.6, { sp: .6 }); }
  { const x = -30, s = -SIDE(x), p = landmark(x, s, 4.2, { n: 'Mossy boulder', note: 'A frequency is scratched into the moss: 88.7. The cuts are fresh.' }); rock('rok_05', p[0], p[1], .034, { r: META.rok_05.w * .034 * .3, sh: .35 }); }
  { const x = 34, s = -SIDE(x); const p = landmark(x, s, 3.6, { n: 'Still water', note: 'The current slows here. Something large turned in the dark, and the reeds are still swaying.' }); rock('rok_09', p[0], p[1], .02, { sh: .2 }); }
  { const x = 94, s = SIDE(x), p = landmark(x, s, 5.2, { n: 'Hollow banyan', note: 'Cassette tape is wound through the roots. The label says: 88.7, side B.' }); put('fol_banyan_tree', p[0], p[1], 19, { r: .9, sp: 3, sh: .24, sa: .55 }); }
  { const p = landmark(112, SIDE(112), 3.0, { n: 'Sealed trail', note: 'The roots are knotted shut across the path. Beyond them the signal thins to nothing.' }); rock('rok_02', p[0] - 1.5, p[1], .028, { r: META.rok_02.w * .028 * .3 }); rock('rok_03', p[0] + 1.5, p[1] + .5, .026, { r: META.rok_03.w * .026 * .3 });
    const e=trailAtX(112); FOB.push({ x: OX + e[0], z: OZ + e[1], n: 'Wet road beyond the roots', t: 'f', to: 5 }); }   // the way on: a gap where the roots part (rainroad.js)
  BR.forEach((b, i) => FOB.push({ x: OX + b.cx, z: OZ + b.cz, n: ['Plank bridge', 'Rope bridge', 'Old crossing'][i], note: ['The planks were mended recently. The nails are still bright.', 'The rail is worn smooth on one side only. Someone crosses here every day.', 'It holds. It should not hold. You decide not to look down.'][i] }));

  // Fish the existing Silvan river from level, walkable banks near the old line and
  // the wide pool. The world-space points are derived from the actual river geometry.
  const fishingBanks = [-78, 40].map(x=>{
    const side=SIDE(x), z=zc(x)+side*(hw(x)+1.5)/cs(x);
    const q={x:OX+x,z:OZ+z,n:'Fishing spot',kind:'resource',resource:'fish',t:'resource'};
    FOB.push(q);
    return {x:OX+x,z:OZ+z,endZ:OZ+zc(x)+side*hw(x)*.50/cs(x)};
  });

  // Forage patches use native forest sprites and one small pixel cluster per harvest.
  // The interaction point is on the walkable side of the plant, facing the trail.
  const foragePlants=forageSites.map((f,i)=>{
    const q={x:OX+f.ix,z:OZ+f.iz,n:forageType(f.id).label,kind:'resource',resource:'forage',forageId:f.id,t:'resource'};
    FOB.push(q);
    if(f.type==='mushroom'){
      put('fol_fern_clump',f.lx+1.1,f.lz+f.side*.65,1.65,{sp:.9});
      return {f,q,sprite:null,ripe:true};
    }
    const key=f.type==='fruit'?'fol_young_tree':'fol_low_wide_bush';
    const sprite=put(key,f.lx,f.lz,f.type==='fruit'?4.3:2.2,{r:.45,sp:1.2,sh:.23,sa:.4});
    const bare=sprite.material.map,ripeMap=fruitingMap(T,bare,f.type,0xD1F7+i*37);
    sprite.material.map=ripeMap;
    return {f,q,sprite,bare,ripeMap,ripe:true};
  });

  // ---------- trail markers: a small amber lamp every few paces, from the cairn to the wet road ----------
  const marks = new T.Group(); sc.add(marks);
  const microLandmarks = buildSilvanLandmarks({ T, grp: marks, OX, OZ, PX, PZ, trailAtX, riverD, FOB, put, rock, addPlaced, spots: microSpots });
  // Paint on old timber, using the same muted station palette. Camera-facing
  // letters stay legible in the native isometric view without map HUD overlays.
  const postWood=new T.MeshLambertMaterial({color:0x524132});
  const postGeo=new T.BoxGeometry(.15,1.6,.15);
  function trailSign(x,z,label,arrow){
    for(const p of signClearables){
      if(!p.s.visible||Math.hypot(p.x-x,p.z-z)>=1.4)continue;
      p.s.userData.hide=true;p.s.visible=false;
      if(p.c){const idx=circ.indexOf(p.c);if(idx>=0)circ.splice(idx,1);}
      if(p.shEntry)p.shEntry.a=0;
    }
    const post=new T.Mesh(postGeo,postWood);
    post.position.set(OX+x,.8,OZ+z);marks.add(post);
    const cv=document.createElement('canvas');cv.width=240;cv.height=55;
    const g=cv.getContext('2d');
    g.fillStyle='#30271f';g.fillRect(4,3,232,49);
    g.fillStyle='#65533b';g.fillRect(7,7,226,40);
    for(let n=0;n<14;n++){
      g.fillStyle=n%2?'#594830':'#756147';g.fillRect(9,8+((n*7)%37),210-(n*8)%80,1);
    }
    g.fillStyle='#c6b585';g.font='bold 21px monospace';g.textAlign='center';g.textBaseline='middle';
    g.fillText(label,120,28,177);
    g.lineWidth=2;g.strokeStyle='#d9bd7c';g.beginPath();
    if(arrow){const ax=arrow<0?21:219;g.moveTo(ax-arrow*9,28);g.lineTo(ax,28);g.moveTo(ax-arrow*4,22);g.lineTo(ax,28);g.lineTo(ax-arrow*4,34);g.stroke();}
    const tx=new T.CanvasTexture(cv);tx.magFilter=T.NearestFilter;
    const panel=new T.Sprite(new T.SpriteMaterial({map:tx,alphaTest:.5,fog:true}));
    panel.position.set(OX+x,1.65,OZ+z);panel.scale.set(3.18,.73,1);marks.add(panel);
  }
  const arrow=(a,b)=>Math.sign((b[0]-a[0])-(b[1]-a[1]))||1;
  for(const [i,b] of BR.entries())for(const side of [-1,1]){
    const p=bridgeApproachPoint(b,side,b.half+2.45,2.45),toward=[b.cx,b.cz];
    trailSign(...p,['PLANK BRIDGE','ROPE BRIDGE','OLD CROSSING'][i],arrow(p,toward));
  }
  const head=trailAtX(-110),tail=trailAtX(108);
  trailSign(head[0],head[1]-2.8,'RIVER TRAIL',arrow(head,trailAtX(-100)));
  trailSign(head[0]-3.1,head[1]+2.8,'MEADOW / STATION',arrow(head,[CAIRN.x,CAIRN.z]));
  trailSign(tail[0],tail[1]+2.8,'RAIN ROAD',arrow(tail,trailAtX(112)));
  // A single worn trail-direction post on either side of the middle crossing
  // makes the east/west choice apparent without covering the forest in UI.
  const middle=BR[1];
  for(const side of [-1,1]){const p=bridgeApproachPoint(middle,side,middle.half+3.2,-2.25);
    const east=side===-1;trailSign(...p,east?'RAIN ROAD':'MEADOW',arrow(p,trailAtX(middle.cx+(east?16:-16))));}
  for(const {start,end,label,length,hidden} of guideSpurs){
    if(hidden||!label)continue;
    const dx=(end[0]-start[0])/length,dz=(end[1]-start[1])/length;
    trailSign(start[0]+dx*2.3-dz*.9,start[1]+dz*2.3+dx*.9,label,arrow(start,end));
  }
  let trailGlowM = null, trailPoolM = null;
  { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,214,150,1)'); gr.addColorStop(.18, 'rgba(255,170,80,.75)'); gr.addColorStop(1, 'rgba(255,150,60,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    const map = new T.CanvasTexture(c), glowM = trailGlowM = new T.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: false, fog: false, blending: T.AdditiveBlending });
    const poolM = trailPoolM = new T.MeshBasicMaterial({ map, transparent: true, opacity: .34, depthWrite: false, fog: false, blending: T.AdditiveBlending });
    const poolG = new T.PlaneGeometry(4.2, 4.2).rotateX(-Math.PI / 2), postG = new T.BoxGeometry(.12, .7, .12), postM = new T.MeshBasicMaterial({ color: 0x1b130c });
    let left = 4;
    for (let i = 0; i < trail.length - 1; i++) {
      const [ax, az] = trail[i], [bx, bz] = trail[i + 1], len = Math.hypot(bx - ax, bz - az);
      for (; left < len; left += 9) {
        const x = ax + (bx - ax) * left / len, z = az + (bz - az) * left / len;
        if (x < CAIRN.x || x > 118 || onDeck(x, z, 1)) continue;
        const wx = OX + x - (bz - az) / len * 1.2, wz = OZ + z + (bx - ax) / len * 1.2;
        const post = new T.Mesh(postG, postM); post.position.set(wx, .35, wz);
        const lamp = new T.Sprite(glowM); lamp.position.set(wx, .82, wz); lamp.scale.set(1.1, 1.1, 1);
        const pool = new T.Mesh(poolG, poolM); pool.position.set(wx, .04, wz);
        marks.add(post, pool, lamp);
      }
      left -= len;
    } }

  await report(.46, 'Laying the ground…');

  // ---------- ground bake ----------
  const GPX = Math.max(8, Math.min(14, Math.floor(Math.min(ren.capabilities.maxTextureSize, 4096) / (HX * 2))));
  const W = HX * 2 * GPX, H = HZ * 2 * GPX, CPT = 7 * GPX;
  const px = x => (x + HX) * GPX, pz = z => (z + HZ) * GPX;
  const tileData = nm => { const o = []; for (let v = 0; v < 4; v++) { const cv = document.createElement('canvas'); cv.width = cv.height = CPT; const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; drawTerrainTile(g,nm==='soil'?detailedSoilTile(IM,v,CPT):IM['tile_' + nm + v],nm,0,0,CPT,CPT); o.push(g.getImageData(0, 0, CPT, CPT).data); } return o; };
  const TG = tileData('grass'), TS = tileData('soil');
  const NCX = Math.ceil(W / CPT), NCZ = Math.ceil(H / CPT), rv = mulberry(77);
  const mkVar = () => { const a = new Uint8Array(NCX * NCZ); for (let z = 0; z < NCZ; z++) for (let x = 0; x < NCX; x++) { let v, t = 0; do { v = rv() * 4 | 0; t++; } while (t < 20 && ((x > 0 && a[z * NCX + x - 1] == v) || (z > 0 && a[(z - 1) * NCX + x] == v))); a[z * NCX + x] = v; } return a; };
  const VGg = mkVar(), VGs = mkVar();

  // trail mask (soft edges via stacked strokes)
  const mk = document.createElement('canvas'); mk.width = W; mk.height = H; const mg = mk.getContext('2d');
  mg.lineJoin = mg.lineCap = 'round';
  for (const [w, a] of [[6.0, .16], [5.0, .30], [4.1, .52], [3.2, .70], [2.4, .90]]) {
    mg.strokeStyle = `rgba(255,255,255,${a})`; mg.lineWidth = w * GPX; mg.beginPath();
    trail.forEach((p, i) => { const X = px(p[0]), Z = pz(p[1]); if (!i) mg.moveTo(X, Z); else mg.lineTo(X,Z); });
    mg.stroke();
  }
  for(const {start,end,hidden,subtle} of guideSpurs)for(const [w,a] of hidden?[[1.8,.08],[1.05,.22]]:subtle?[[2.4,.13],[1.65,.30],[1.0,.52]]:[[2.9,.20],[2.05,.37],[1.35,.65]]){
    mg.strokeStyle=`rgba(255,255,255,${a})`;mg.lineWidth=w*GPX;mg.beginPath();
    mg.moveTo(px(start[0]),pz(start[1]));mg.lineTo(px(end[0]),pz(end[1]));mg.stroke();
  }
  const TM = mg.getImageData(0, 0, W, H).data;

  // low-res noise fields (4 samples/unit)
  const NW = HX * 8 + 3, NH = HZ * 8 + 3, FP = new Float32Array(NW * NH), FT = new Float32Array(NW * NH);
  for (let j = 0; j < NH; j++) for (let i = 0; i < NW; i++) { const x = i / 4 - HX, z = j / 4 - HZ; FP[j * NW + i] = fbm(x * .09 + 3, z * .09 + 8); FT[j * NW + i] = fbm(x * .05 + 40, z * .05 + 11); }
  await report(.5, 'Laying the ground…');

  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
  const out = g.createImageData(W, H), od = out.data, F = Math.round(CPT * .11);
  const colZ = new Float32Array(W), colH = new Float32Array(W), colC = new Float32Array(W), xi = new Int32Array(W), xf = new Float32Array(W);
  for (let X = 0; X < W; X++) { const lx = (X + .5) / GPX - HX; colZ[X] = zc(lx); colH[X] = hw(lx); colC[X] = cs(lx); const f = (X + .5) / GPX * 4; xi[X] = Math.floor(f); xf[X] = f - xi[X]; }
  let sr = 0, sg = 0, sb = 0;
  const samp = (T4, VG, cx, cz, tx, tz, hn, ha, vn, va) => {
    const i = (tz * CPT + tx) * 4; let o = T4[VG[cz * NCX + cx]]; let r = o[i], gg = o[i + 1], b = o[i + 2];
    if (hn) { const n = T4[VG[cz * NCX + cx + hn]]; r += (n[i] - r) * ha; gg += (n[i + 1] - gg) * ha; b += (n[i + 2] - b) * ha; }
    if (vn) { const n = T4[VG[(cz + vn) * NCX + cx]]; r += (n[i] - r) * va; gg += (n[i + 1] - gg) * va; b += (n[i + 2] - b) * va; }
    sr = r; sg = gg; sb = b;
  };
  for (let Y = 0; Y < H; Y++) {
    const lz = (Y + .5) / GPX - HZ, fy = (Y + .5) / GPX * 4, yi = Math.floor(fy), yf = fy - yi;
    const cz = Math.min(NCZ - 1, Y / CPT | 0), tz = Y - cz * CPT;
    let vn = 0, va = 0; if (tz < F && cz > 0) { vn = -1; va = .5 * (1 - sm(0, F, tz)); } else if (tz >= CPT - F && cz < NCZ - 1) { vn = 1; va = .5 * (1 - sm(0, F, CPT - 1 - tz)); }
    for (let X = 0; X < W; X++) {
      const cx = Math.min(NCX - 1, X / CPT | 0), tx = X - cx * CPT;
      let hn = 0, ha = 0; if (tx < F && cx > 0) { hn = -1; ha = .5 * (1 - sm(0, F, tx)); } else if (tx >= CPT - F && cx < NCX - 1) { hn = 1; ha = .5 * (1 - sm(0, F, CPT - 1 - tx)); }
      const a0 = xi[X], fx = xf[X], k0 = yi * NW + a0, k1 = k0 + NW, w00 = (1 - fx) * (1 - yf), w10 = fx * (1 - yf), w01 = (1 - fx) * yf, w11 = fx * yf;
      const pn = FP[k0] * w00 + FP[k0 + 1] * w10 + FP[k1] * w01 + FP[k1 + 1] * w11, tn = FT[k0] * w00 + FT[k0 + 1] * w10 + FT[k1] * w01 + FT[k1 + 1] * w11;
      const d = Math.abs(lz - colZ[X]) * colC[X] - colH[X];
      const wb = d < 8 ? 1 - sm(.1, 3.2 + (pn - .5) * 3.4, d) : 0;
      const wt = TM[(Y * W + X) * 4 + 3] / 255;
      const wp = sm(.64, .76, pn) * .6;
      const ws = Math.max(wb, wt, wp);
      samp(TG, VGg, cx, cz, tx, tz, hn, ha, vn, va); let R = sr, G = sg, B = sb;
      if (ws > .004) { samp(TS, VGs, cx, cz, tx, tz, hn, ha, vn, va); R += (sr - R) * ws; G += (sg - G) * ws; B += (sb - B) * ws; }
      let m = .84 + .3 * tn + .17 * wt; if (d < 1.4) m *= .7 + .3 * sm(-.6, 1.4, d);
      const o = (Y * W + X) * 4; od[o] = R * m; od[o + 1] = G * m; od[o + 2] = B * m; od[o + 3] = 255;
    }
    if (Y % 8 == 0) { await slice(); if (Y % 96 == 0) progress(.5 + .33 * Y / H, 'Laying the ground…'); }
  }
  g.putImageData(out, 0, 0);
  for (const s of SHL) {
    g.save(); g.translate(px(s.x), pz(s.z)); g.scale(s.rx * GPX, s.rz * GPX);
    const gr = g.createRadialGradient(0, 0, .05, 0, 0, 1); gr.addColorStop(0, `rgba(3,8,6,${s.a})`); gr.addColorStop(.6, `rgba(3,8,6,${s.a * .45})`); gr.addColorStop(1, 'rgba(3,8,6,0)');
    g.fillStyle = gr; g.fillRect(-1, -1, 2, 2); g.restore();
  }
  await report(.86, 'Filling the river…');

  // ---------- scene objects ----------
  const grp = new T.Group(); sc.add(grp);
  for(const p of foragePlants)if(p.f.type==='mushroom'){
    p.sprite=mushroomPatch(T);p.sprite.position.set(OX+p.f.lx,.025,OZ+p.f.lz);grp.add(p.sprite);
  }
  // Weathered bank rods with a fine leader into the shallows (no synthetic markers).
  const rodMat=new T.MeshStandardMaterial({color:0x524c37,roughness:.88});
  const lineMat=new T.LineBasicMaterial({color:0xa0a69d,transparent:true,opacity:.73});
  for(const b of fishingBanks){
    const a=new T.Vector3(b.x,.08,b.z), tip=new T.Vector3(b.x+.13,1.3,b.z+(b.endZ-b.z)*.30);
    const rod=new T.Mesh(new T.CylinderGeometry(.018,.039,a.distanceTo(tip),5),rodMat);
    rod.position.copy(a).add(tip).multiplyScalar(.5);
    rod.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),tip.clone().sub(a).normalize());
    const line=new T.Line(new T.BufferGeometry().setFromPoints([tip,new T.Vector3(b.x+.2,.055,b.endZ)]),lineMat);
    const bobber=new T.Mesh(new T.SphereGeometry(.07,6,4),new T.MeshStandardMaterial({color:0x9a5a3b,roughness:.55}));
    bobber.position.set(b.x+.2,.08,b.endZ);
    grp.add(rod,line,bobber);
  }

  const gtex = new T.CanvasTexture(cv); gtex.anisotropy = Math.min(8, ren.capabilities.getMaxAnisotropy()); setTerrainFilters(T,gtex);
  const ground = new T.Mesh(new T.PlaneGeometry(HX * 2, HZ * 2).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map: gtex, roughness: 1, depthWrite: false, depthTest: false }));
  if (ctx.PUD) ctx.PUD.patch(ground.material, [OX, OZ]);
  ground.position.set(OX, 0, OZ); ground.renderOrder = -100; grp.add(ground);
  { const t = new T.Texture(terrainTileSource(IM.tile_grass0,'grass')); setTerrainFilters(T,t); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(52, 26); t.anisotropy = 4; t.needsUpdate = true;
    const o = new T.Mesh(new T.PlaneGeometry(364, 182).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map: t, roughness: 1, color: 0x5c6a62, depthWrite: false, depthTest: false }));
    o.position.set(OX, -.05, OZ); o.renderOrder = -101; grp.add(o); }

  // river ribbon
  const X0 = -FX - 10, X1 = FX + 10, N = Math.round((X1 - X0) / 1) + 1, pos = new Float32Array(N * 6), uvs = new Float32Array(N * 4), idx = [];
  { let arc = 0, px0 = 0, pz0 = 0;
    for (let i = 0; i < N; i++) {
      const x = X0 + i, c = zc(x), l = Math.hypot(1, dzc(x)), nx = -dzc(x) / l, nz = 1 / l, h = hw(x) * 1.12 * (1 + .07 * Math.sin(x * .9 + 2));
      if (i) arc += Math.hypot(x - px0, c - pz0); px0 = x; pz0 = c;
      pos.set([x - nx * h, 0, c - nz * h, x + nx * h, 0, c + nz * h], i * 6);
      uvs.set([arc, -1, arc, 1], i * 4);
      if (i < N - 1) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    } }
  const wg = new T.BufferGeometry(); wg.setAttribute('position', new T.BufferAttribute(pos, 3)); wg.setAttribute('uv', new T.BufferAttribute(uvs, 2)); wg.setIndex(idx);
  const waterMotion=createWaterMotion(T);
  const wu = T.UniformsUtils.merge([T.UniformsLib.fog, { time: { value: 0 }, uDay: { value: 0 }, uTwil: { value: 0 } }]);
  Object.assign(wu,groundUniforms,waterMotion.uniforms);
  wu.uPond = groundUniforms.uPond;
  wu.uPour = ctx.PUD?.uniforms.uPour ?? { value: 0 };
  const water = new T.Mesh(wg, new T.ShaderMaterial({
    uniforms: wu, transparent: true, depthTest: true, depthWrite: false, fog: true, side: T.DoubleSide,   // transparent pass runs after opaque: depth test keeps bridges/sprites/player above the water
    vertexShader: `varying vec2 vUv,vWaterXZ;\n#include <fog_pars_vertex>\nvoid main(){vUv=uv;vWaterXZ=position.xz;vec4 mvPosition=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}`,
    fragmentShader: `${AIR_COVER_GLSL}uniform float time,uDay,uTwil,uPond,uPour;varying vec2 vUv,vWaterXZ;\n#include <fog_pars_fragment>\n${WATER_MOTION_GLSL}
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.55+vn(p*2.07+3.1)*.3+vn(p*4.3+7.7)*.15;}
void main(){
 float a=abs(vUv.y),u=vUv.x;
 vec2 q=vec2(u*.42-time*.55,vUv.y*2.4);
 float n1=fbm(q*vec2(1.,1.6)),n2=fbm(q*vec2(2.3,3.4)+vec2(-time*.35,11.)),n3=fbm(vec2(u*.14-time*.9,vUv.y*7.)+5.);
 float depth=1.-smoothstep(.15,.95,a);
 vec3 nShallow=vec3(.11,.25,.22),nDeep=vec3(.03,.10,.12);
 vec3 dShallow=vec3(.18,.44,.42),dDeep=vec3(.08,.24,.32);
 vec3 shallow=mix(nShallow,dShallow,uDay),deepC=mix(nDeep,dDeep,uDay);
 shallow=mix(shallow,vec3(.24,.28,.30),uTwil*.45);deepC=mix(deepC,vec3(.12,.14,.20),uTwil*.45);
 vec3 col=mix(shallow,deepC,clamp(depth*.9+(n1-.5)*.35,0.,1.));
 vec3 spec=mix(vec3(.2,.3,.34),vec3(.45,.58,.64),uDay)+vec3(.22,.10,.02)*uTwil;
 float rough=uWaterMotion.z;
 vec3 chop=waterChop(vWaterXZ,1.11);
 col+=smoothstep(.66,.86,n2*.65+n1*.45)*spec*(1.-.38*rough);
 col+=spec*dot(chop.xy,vec2(.40,.60))*.18;
 col+=smoothstep(.72,.95,n3)*mix(vec3(.14,.2,.22),vec3(.34,.42,.46),uDay)*(.5+.5*depth);
 float foam=smoothstep(.7,.9,a+(n2-.5)*.22)*(1.-smoothstep(.9,1.,a));
 col=mix(col,mix(vec3(.62,.72,.7),vec3(.88,.93,.94),uDay),foam*.5*(.45+n1));
 // Dark wet stones and a broken foam line linger as the bank drains.
 float shore=a+(n1-.5)*.12;
 float wash=uPond*smoothstep(.69,.91,shore);
 col=mix(col,col*vec3(.65,.72,.68),wash);
 float lip=1.-smoothstep(.004,.035,abs(shore-(.82+.075*uPond)));
 col+=spec*lip*smoothstep(.39,.73,n3)*(.18+.32*uPond);
 vec4 riverSite=siteData(vWaterXZ+vec2(${OX}.,${OZ}.));
 vec3 impact=waterRain(vWaterXZ,time,(1.-riverSite.r)*(1.-step(.06,riverSite.g)));
 col+=spec*(impact.z*.45+dot(impact.xy,vec2(.33,.67))*.10)*(1.-.75*uWaterMotion.w);
 float alpha=(1.-smoothstep(.86+.04*uPond,1.,shore))*.94;
 gl_FragColor=vec4(col,alpha);
#include <fog_fragment>
}`
  }));
  water.position.set(OX, .03, OZ); water.renderOrder = -99; water.frustumCulled = false; grp.add(water);

  // ---------- 3D wooden bridges + lanterns ----------
  const wtex = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); x.fillStyle = '#6e4e32'; x.fillRect(0, 0, 32, 32); const r = mulberry(5); for (let i = 0; i < 90; i++) { const v = 60 + r() * 50 | 0; x.fillStyle = `rgba(${v + 20},${v},${v - 20},.35)`; x.fillRect(r() * 32 | 0, r() * 32 | 0, 1 + (r() * 6 | 0), 1); } x.fillStyle = 'rgba(0,0,0,.45)'; for (let y = 0; y < 32; y += 8) x.fillRect(0, y, 32, 1); const t = new T.CanvasTexture(c); t.magFilter = t.minFilter = T.NearestFilter; t.generateMipmaps = false; t.wrapS = t.wrapT = T.RepeatWrapping; return t; })();
  const mWood = new T.MeshLambertMaterial({ map: wtex, color: 0xd8c4a8, emissive: 0x2a2218 }), mDark = new T.MeshLambertMaterial({ map: wtex, color: 0x8a7458, emissive: 0x1a140e });
  const box = (G, w, h, d, x, y, z, m, rx = 0, ry = 0, rz = 0) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y + h / 2, z); o.rotation.set(rx, ry, rz); G.add(o); return o; };
  const lanterns = [], lamps = [];
  const lPoolTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,235,190,.9)'); gr.addColorStop(.35, 'rgba(255,190,105,.45)'); gr.addColorStop(1, 'rgba(255,155,70,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c);
  })();
  const lPoolGeo = new T.PlaneGeometry(7.8, 7.8).rotateX(-Math.PI / 2);
  const lPoolMat = new T.MeshBasicMaterial({ map: lPoolTex, color: 0xffb868, transparent: true, opacity: .30, depthWrite: false, fog: false, blending: T.AdditiveBlending });
  const lantern = (G, x, z, wx, wz) => {
    box(G, .16, 2.3, .16, x, 0, z, mDark);
    box(G, .42, .4, .42, x, 2.3, z, new T.MeshBasicMaterial({ color: 0xffe0a0 }));
    box(G, .55, .1, .55, x, 2.7, z, mDark);
    const pool = new T.Mesh(lPoolGeo, lPoolMat); pool.position.set(wx, .05, wz); pool.renderOrder = -96; grp.add(pool);
    const pl = new T.PointLight(0xffb868, 2.1, 15, 1.25); pl.position.set(wx, 2.6, wz); grp.add(pl);
    lamps.push({ x: wx, y: 2.5, z: wz });
    const c = new T.Color(0xffb868); LT.push({ x: wx, z: wz, y: 2.6, c: 0xffb868, I: 1.35, i0: 2.1, R: 14, pl, cc: [c.r, c.g, c.b] });
    glow(new T.Vector3(wx, 2.5, wz), 3.4, 0xffb868, .92, rr(0, 9));
  };
  for (const b of BR) {
    const G = new T.Group(); G.position.set(OX + b.cx, 0, OZ + b.cz); G.rotation.y = -Math.atan2(b.tz, b.tx); grp.add(G);
    const L = b.half * 2;
    for (let z = -L / 2 + .2; z < L / 2; z += .44) box(G, 3.0, .1, .4, rr(-.03, .03), .27, z + rr(-.02, .02), mWood, 0, rr(-.02, .02));
    for (const x of [-1.2, 0, 1.2]) box(G, .22, .2, L, x, .02, 0, mDark);
    for (const s of [-1, 1]) {
      box(G, .1, .1, L, s * 1.5, 1.0, 0, mDark);
      box(G, .08, .08, L, s * 1.5, .62, 0, mDark);
      for (let z = -L / 2 + .3; z <= L / 2; z += 1.6) box(G, .12, 1.05, .12, s * 1.5, .3, z, mDark);
    }
    for (const sx of [-1.25, 1.25]) for (const sz of [-1, 1]) box(G, .26, 1.3, .26, sx, -.9, sz * (L / 2 - .9), mDark);
    for (const e of [-1, 1]) { box(G, 3.35, .09, 1.45, 0, .15, e * (L / 2 + .61), mWood, e * Math.atan2(.3, 1.45), 0, 0); }
    for (const e of [-1, 1]) { const lx = 1.75, lz = e * (L / 2 - .3); const wx = OX + b.cx + b.tx * lx + b.nx * lz, wz = OZ + b.cz + b.tz * lx + b.nz * lz; lantern(G, lx, lz, wx, wz); }
  }
  { const lx = CAIRN.x + 1.6, lz = CAIRN.z + .3; lantern(grp, OX + lx, OZ + lz, OX + lx, OZ + lz); }

  // sunlight shafts in the glades
  { let n = 0; const r = mulberry(31337);
    for (let k = 0; k < 4000 && n < 18; k++) {
      const x = r() * 2 * PX - PX, z = r() * 2 * PZ - PZ;
      if (dens(x, z) > .42 || riverD(x, z) < 5) continue;
      const m = new T.SpriteMaterial({ map: shaftTex, color: 0xb8e0c0, blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: .05, fog: false }); m.rotation = -.5;
      const s = new T.Sprite(m), w = 2 + r() * 4; s.scale.set(w, 22 + r() * 8, 1); s.center.set(.5, .2); s.position.set(OX + x, 0, OZ + z); s.frustumCulled = false; sc.add(s); SHAFT.push({ s, ph: r() * 9, b: .045 + r() * .05 }); n++;
    } }

  await report(.97, 'Listening for the signal…');

  // ---------- where the wildlife lives (see critters.js); own random stream, so the map layout is unchanged ----------
  const habitat = (() => {
    const r = mulberry(0xC817), q = (a, b) => a + r() * (b - a);
    const open = (x, z) => riverD(x, z) > .8 && !circ.some(c => Math.hypot(c.x - OX - x, c.z - OZ - z) < c.r + .4);
    const H = { frogs: [], birds: [], squirrels: [], foxes: [], hares: [], moths: lamps, eyes: [], fish: [], river: { zc, hw, ox: OX }, elev: (x, z) => api.elev(x, z) };
    for (let x = -PX + 3; x < PX - 3; x += q(2.6, 5)) {              // frogs on both banks, with a spot in the water to dive to
      const s = r() < .5 ? -1 : 1, h = hw(x), z = zc(x) + s * (h + q(.3, 1.1)) / cs(x), wz = zc(x) + s * h * .6;
      if (!onDeck(x, z, 1.5) && riverD(x, z) > .1) H.frogs.push({ x: OX + x, z: OZ + z, wx: OX + x + q(-.6, .6), wz: OZ + wz });
    }
    for (let x = -100; x < PX - 8; x += q(11, 18)) {                 // flocks on the trail
      const [tx, tz] = trailAtX(x); if (open(tx, tz)) H.birds.push({ x: OX + tx, z: OZ + tz, n: 3 + (r() * 3 | 0) });
    }
    // Keep wildlife's own random stream separate from scenery and the existing
    // frogs/fish/bird placement. Route samples exclude wet banks and trunks.
    const wildRng=mulberry(0x75f01a);
    const safe=(x,z)=>Math.abs(x)<PX-2&&Math.abs(z)<PZ-2&&open(x,z);
    const worldRoute=route=>route.map(([x,z])=>[OX+x,OZ+z]);
    for (let x = -104; x < PX - 8; x += q(10, 17)) {                 // squirrels cross the trail
      const [tx,tz]=trailAtX(x), a=[tx-1,tz-3.6],b=[tx+1,tz+3.6];
      const route=routeClear(a,b,safe)?[a,b]:woodlandRoute(tx,tz,safe,wildRng,6.6);
      if(route){const [a,b]=worldRoute(route);H.squirrels.push({ax:a[0],az:a[1],bx:b[0],bz:b[1]})}
    }
    // Sparse fox territories and more frequent hare crossings: never threats,
    // always a retreat route into the same bank, a few paces from the trail.
    for(const x of [-97,-35,28,91]){
      const [tx,tz]=trailAtX(x);
      const route=woodlandRoute(tx,tz,safe,wildRng,10.8);
      if(route)H.foxes.push(worldRoute(route));
    }
    for(const x of [-108,-78,-48,-18,15,45,74,103]){
      const [tx,tz]=trailAtX(x);
      const route=woodlandRoute(tx,tz,safe,wildRng,7);
      if(route)H.hares.push(worldRoute(route));
    }
    for (let k = 0; k < 3000 && H.eyes.length < 26; k++) {
      const x = q(-PX, PX), z = q(-PZ, PZ), d = trailD(x, z);
      if (d > 5 && d < 11 && riverD(x, z) > 3 && !H.eyes.some(e => Math.hypot(e.x - OX - x, e.z - OZ - z) < 12)) H.eyes.push({ x: OX + x, y: q(.7, 1.8), z: OZ + z });
    }
    for (let x = -PX; x < PX; x += q(3.5, 7)) H.fish.push({ x, off: q(-.6, .6) });
    return H;
  })();

  // Route markers resolve after native scenery is placed. Preserve physical
  // props in contact metadata and give the player a dry standing point.
  // A blocked old marker must not become a waypoint inside its own boulder.
  for(const q of FOB){
    const physical={x:q.x,z:q.z};
    const stand=resolveSilvanInspectionStand(physical,terrain,circ,{x:OX,z:OZ});
    if(stand){q.x=stand.x;q.z=stand.z;if(Math.hypot(q.x-physical.x,q.z-physical.z)>.02)q.contact=physical;}
    if(q.deepwoodGate)continue; // no public key/label leaks the hidden path
    q.navKey=q.id||q.forageId||(q.t==='f'?q.to===0?'silvan-west':'silvan-east':q.resource?q.resource+':'+Math.round(physical.x):'silvan:'+q.n.toLowerCase().replace(/[^a-z0-9]+/g,'-'));
  }

  // ---------- runtime API ----------
  const bank=createSilvanBankCollision(terrain,{x:OX,z:OZ});
  const api = {
    objects: FOB,
    deepwoodGate,
    deepwoodReturn:{x:deepwoodGate.x+(hiddenSpur.start[0]-hiddenSpur.end[0])*.26,z:deepwoodGate.z+(hiddenSpur.start[1]-hiddenSpur.end[1])*.26},
    habitat,
    spawn: { x: OX + SPAWN.x, z: OZ + SPAWN.z },
    spawnEnd: { x: OX + trailAtX(108)[0], z: OZ + trailAtX(108)[1] }, // returning from Wet Road, on the dry trail near the eastern exit
    cairn: { x: OX + CAIRN.x, z: OZ + CAIRN.z },
    bounds: { x0: OX - PX, x1: OX + PX, z0: OZ - PZ, z1: OZ + PZ },
    amb: [.54, .68, .82], fog: 0x0e1c26, fogD: .0135,
    air: { shelter: .72, hiss: .5, patter: 1.5, roar: .6, wind: .8 },   // under the canopy: less falls, and it patters on leaves
    reset() { /* collision has no shared previous-actor state */ },
    setVisible(b) { grp.visible = marks.visible = b; for (const q of SHAFT) if (q.s.position.x > OX - 400) q.s.visible = b; },
    col(o) { bank.project(o); }, // bridge edge and bank projection is independent per actor/probe
    surfaceAt(x, z) {
      const lx=x-OX,lz=z-OZ;
      if(onDeck(lx,lz))return 'board';
      return trailD(lx,lz)<2.1||spurDistance(lx,lz)<1.10||riverD(lx,lz)<1.4?'earth':'grass';
    },
    elev(x, z) { const b = onDeck(x - OX, z - OZ); if (!b) return 0; const [, v] = bridgeFrame(b, x - OX, z - OZ); return .3 * Math.min(1, Math.max(0, (b.half + 1.2 - Math.abs(v)) / 1.2)); },
    waterAt(x,z){return riverD(x-OX,z-OZ)<=0?.03:null;},
    riverDist: (x, z) => Math.max(0, riverD(x - OX, z - OZ)),
    landmarkZones: microLandmarks.zones,
    campAt: microLandmarks.campAt, lightCampfire: microLandmarks.lightCampfire,
    forageSites: foragePlants.map(p=>({id:p.f.id,type:p.f.type,x:p.q.x,z:p.q.z,plantX:OX+p.f.lx,plantZ:OZ+p.f.lz})),
    update(t, tod = null, story = null) {
      for(const p of foragePlants){
        const ripe=!story||!forageWait(story,p.f.id,tod?.day||0);
        if(p.f.type==='mushroom'){
          p.sprite.visible=ripe;p.sprite.material.color.setScalar(.43+.57*(tod?.daylight??1));
        }else if(ripe!==p.ripe)p.sprite.material.map=ripe?p.ripeMap:p.bare;
        p.ripe=ripe;
      }

      wu.time.value = t;
      waterMotion.update({rain:ENV.wx.rain,black:ENV.wx.name==='black'?1:0,windNow:ENV.wind.speed,wdx:ENV.wind.dirx,wdz:ENV.wind.dirz},t);
      const lampK = tod ? tod.lampFactor : 1;
      wu.uDay.value = tod ? tod.daylight : 0;
      wu.uTwil.value = tod ? tod.twilight : 0;
      if (trailGlowM) trailGlowM.opacity = lampK;
      if (trailPoolM) trailPoolM.opacity = .34 * lampK;
      lPoolMat.opacity = .30 * lampK;
      microLandmarks.update(t);
    },
    stats: { sprites: null, ground: [W, H], bridges: BR.map(b => +b.bx.toFixed(1)) },
    _debug: { zc, hw, riverD, trail:walkTrail, BR, guideSpurs, circles:circ.slice() }
  };
  await report(1, 'Ready.');
  return api;
}
