// ===== DRIFTER - BUILDING INTERIORS (shed, depot, water tower, watchtower, booth, collapsed building) =====
// Single cutaway rooms dressed with the HUB sprite packs (assets/game/interior_hub/*.png), same approach as
// interior.js: camera-facing billboards on the game's true-isometric camera. Layout: interiors_hub_layout.js.
//
// API:  const BI = createBuildingInterior(T, sc, IX, IZ, sol)
//   BI.layout(id)  BI.preload(id)  BI.ready(id)  BI.show(id)  BI.hide()  BI.update(t)

import {interiorItemColliders,interiorPartitionCollider} from './interior_collision.js';
import { supplySpriteMetrics } from './props.js';
import { dressShift } from './morning_art.js';
import { dressCottage, cabinWalls } from './interiors_hub_details.js';
import { HUB, hubAssetPath, interiorTextureVariant } from './interiors_hub_layout.js';
import {isCityInterior} from './city_interiors.js';
import {CITY_UNDERGROUND_ID} from './city_underground.js';
import {CAVE_LAYOUT,CAVE_FUNGI,CAVE_SOLIDS,CAVE_DECOR} from './cave_layout.js';
import {buildCaveTerrain,caveFloorHeight} from './cave_terrain.js';
import {buildCaveFungi} from './cave_fungi.js';
import {buildCaveGrowth} from './cave_growth.js';
import {buildCaveGrove} from './cave_grove.js';
import {buildCaveCreature} from './cave_creature.js';
import {buildCaveInsects} from './cave_insects.js';
import {createCaveReflections} from './cave_reflections.js';
import { isBaseInterior } from './base_interiors_layout.js';
import { isVillageInterior } from './village_interiors.js';
import { VILLAGE_MAP } from './village_layout.js';
import { createBaseIndoorRain } from './base_room_rain.js';
import { FURN, FURN_DEFS, FURN_GLOWS } from './furniture.js';
import { fitDefs, fitTexture } from './iso_fit.js';
import { contactShadow } from './contact_shadow.js';
import { getInteriorEnv } from '../env/maps_env.js';
import { buildInteriorMoodRig, updateInteriorMoodRig, computeLampFlicker } from '../env/interior_mood.js';
const url = (k, prop, variant) => new URL('../../'+hubAssetPath(k,prop,variant), import.meta.url).href;

export function createBuildingInterior(T, sc, IX, IZ, sol, yard, IM={}) {
  const { DEFS, ROOMS } = HUB;
  fitDefs(DEFS);
  Object.assign(DEFS, FURN_DEFS);
  for (const id in ROOMS) { const r = ROOMS[id]; if (FURN[id] && !r.furnished) { r.furnished = true; r.items.push(...FURN[id]); (r.glows = r.glows || []).push(...FURN_GLOWS(id)); } }
  const loader = new T.TextureLoader();

  // ---------- textures (lazy; a sprite stays hidden until its image has loaded) ----------
  const TX = {};
  const texId=(k,flip,prop,variant)=>(prop?'p|':'')+k+(flip?'|f':'')+(variant!=null?'|v'+variant:'');
  const tex = (k, flip, onReady, prop, variant=null) => {
    const id = texId(k,flip,prop,variant);
    let e = TX[id];
    if (!e) {
      e = TX[id] = { ready: false, cbs: [] };
      e.t = loader.load(url(k, prop, variant), loaded => { if (!prop && DEFS[k]) fitTexture(loaded, DEFS[k]); e.ready = true; e.cbs.forEach(f => f()); e.cbs.length = 0; }, undefined,
        () => console.error('interiors_hub: failed to load', k));
      e.t.magFilter = prop ? T.NearestFilter : T.LinearFilter;
      e.t.minFilter = prop ? T.NearestFilter : T.LinearMipmapLinearFilter;
      if (prop) e.t.generateMipmaps = false;
      if (flip) { e.t.wrapS = T.RepeatWrapping; e.t.repeat.x = -1; e.t.offset.x = 1; }
    }
    if (onReady) (e.ready ? onReady() : e.cbs.push(onReady));
    return e.t;
  };
  const glowTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.35, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c);
  })();

  // ---------- rooms (built on first entry) ----------
  const R = {};
  const room = id => R[id] || (R[id] = { g: null, fx: [], sol: [], byId: {}, changes: [], mats: [], baseRgb: [1, 1, 1], rig: null });
  const key = new T.PointLight(0xffc880, 0, 20, 1.2), acc = new T.PointLight(0x66ff99, 0, 9, 1.2);
  // r187 includes visible zero-energy lights in its per-fragment lighting loops.
  // Keep these lights out of the renderer until their room set is active.
  key.visible = acc.visible = false;
  key.position.set(IX, 4.6, IZ); acc.position.set(IX, 2, IZ); sc.add(key, acc);
  let cur = null;

  const mkSprite = (g, it, tint, byId, mats) => {
    const d = DEFS[it.k] || { w: 192, h: 192, ax: .5, c: .22, W: it.W || 1.0 };
    const prop = !!it.prop, metrics=prop?supplySpriteMetrics(it.k,true):null;
    const W = metrics?.size??(it.W || d.W), H = W * d.h / d.w, flip = !!it.flip, variant=interiorTextureVariant(it);
    const m = new T.SpriteMaterial({ map: tex(it.k, flip, null, prop,variant), alphaTest: .4, transparent: false, fog: false, color: tint });
    if (it.wash) m.userData.wash = new T.Color(it.wash);
    if (mats) mats.push(m);
    const s = new T.Sprite(m);
    s.name = it.k;
    s.scale.set(W, H, 1); s.center.set(flip ? 1 - d.ax : d.ax, metrics?.anchor??d.c);
    s.position.set(it.x, it.y || 0, it.z); s.frustumCulled = false; s.visible = false;
    if (it.layer == 'floor') { m.depthTest = false; m.depthWrite = false; s.renderOrder = -10; }
    else if(it.layer==='decal'){m.depthWrite=false;m.depthTest=false;s.renderOrder=-9;}
    else if (it.layer == 'wall') { m.depthWrite = false; s.renderOrder = -7 + (it.x + it.z) * .001; }
    else if (it.y) { m.depthTest = false; m.depthWrite = false; s.renderOrder = -6; }
    tex(it.k, flip, () => { if (!s.userData.hidden) s.visible = true; }, prop,variant);
    if (it.top) { s.position.x += 1.6; s.position.y += 1.306; s.position.z += 1.6; }
    s.userData.shadow = contactShadow(T, g, metrics?{...it,W}:it, d);
    if (it.id && byId) byId[it.id] = s;
    g.add(s); return s;
  };
  // floor tiles are laid as real flat squares: the top face of the drawing (its four corners found from the alpha) is
  // stretched over the tile's footprint, pulled cleanly past the painted outline to avoid edge notches.
  const corners = img => {
    const w = img.width, h = img.height, c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0); const a = g.getImageData(0, 0, w, h).data, on = (x, y) => a[(y * w + x) * 4 + 3] > 128;
    const col = (from, step) => { for (let x = from; x >= 0 && x < w; x += step) for (let y = 0; y < h; y++) if (on(x, y)) return [x, y]; };
    let top; for (let y = 0; y < h && !top; y++) { const xs = []; for (let x = 0; x < w; x++) if (on(x, y)) xs.push(x); if (xs.length) top = [(xs[0] + xs[xs.length - 1]) / 2, y]; }
    const left = col(0, 1), right = col(w - 1, -1), pts = [top, right, [left[0] + right[0] - top[0], left[1] + right[1] - top[1]], left];
    const mx = pts.reduce((s, p) => s + p[0], 0) / 4, my = pts.reduce((s, p) => s + p[1], 0) / 4;
    return pts.map(([x, y]) => [(x + (mx - x) * .034) / w, 1 - (y + (my - y) * .034) / h]);   // trimmed cleanly past outline notches
  };
  const mkFloor = (g, it, size, tint, mats) => {
    const boards = it.k === 'cottage_s_floor',variant=interiorTextureVariant(it);
    const h = size / 2 + (boards ? 0 : .04), geo = new T.BufferGeometry(), uv = new T.Float32BufferAttribute(new Float32Array(8), 2);
    geo.setAttribute('position', new T.Float32BufferAttribute([-h, 0, -h, h, 0, -h, h, 0, h, -h, 0, h], 3));
    geo.setAttribute('uv', uv); geo.setIndex([0, 2, 1, 0, 3, 2]);
    const m = new T.MeshBasicMaterial({ map: tex(it.k, false,null,false,variant), color: tint, side: T.DoubleSide, fog: false, depthTest: false, depthWrite: false });
    if (mats) mats.push(m);
    const q = new T.Mesh(geo, m); q.position.set(it.x, 0, it.z); q.renderOrder = -10; q.frustumCulled = false; q.visible = false; g.add(q);
    tex(it.k, false, () => {
      // The cottage sheet includes a painted slab edge and a light bevel.
      // Sample only the inset plank surface. Mirror adjacent tiles at their
      // shared edges so grain, gaps and lighting meet at the exact same texel.
      if (boards) {
        for (const [i,[x,z]] of [[-1,-1],[1,-1],[1,1],[-1,1]].entries()) {
          const u = (it.x === 0 || Math.abs(it.x-size/2)<.001) ? -x : x, v = it.z > 0 ? -z : z;
          uv.setXY(i, (153 + 67*(u-v))/307, 1-(82 + 35*(u+v))/176);
        }
      } else corners(m.map.image).forEach((p, i) => uv.setXY(i, p[0], p[1]));
      uv.needsUpdate = true;
      q.visible = true;
    },false,variant);
  };
  const mkGlow = (g, q) => {
    const [kind, x, z, y, size, c, op] = q;
    const m = new T.SpriteMaterial({ map: glowTex, color: new T.Color(c[0], c[1], c[2]), blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: op, fog: false });
    const s = new T.Sprite(m); s.scale.set(size, size, 1); s.position.set(x, y, z); s.frustumCulled = false; g.add(s);
    return { s, m, kind, op, ph: Math.random() * 9 };
  };
  const build = id => {
    const r = ROOMS[id], e = room(id), g = new T.Group();
    g.position.set(IX, 0, IZ); g.visible = false; sc.add(g); e.g = g;
    e.baseRgb = [((r.tint >> 16) & 255) / 255, ((r.tint >> 8) & 255) / 255, (r.tint & 255) / 255];
    const floors = r.items.filter(i => i.layer == 'floor');
    if (r.flatFloor) {      // dark sub-floor backing + slab near edges so no tile gaps/notches ever peek through
      const s = r.flatFloor / 2, x0 = Math.min(...floors.map(i => i.x)) - s, x1 = Math.max(...floors.map(i => i.x)) + s,
        z0 = Math.min(...floors.map(i => i.z)) - s, z1 = Math.max(...floors.map(i => i.z)) + s;
      const back = new T.Mesh(new T.PlaneGeometry(x1 - x0, z1 - z0), new T.MeshBasicMaterial({ color: 0x16171c, side: T.DoubleSide, fog: false, depthTest: false, depthWrite: false }));
      back.rotation.x = -Math.PI / 2; back.position.set((x0 + x1) / 2, -.01, (z0 + z1) / 2); back.renderOrder = -11; g.add(back);
      for (const [w, x, z, ry, c] of [[x1 - x0, (x0 + x1) / 2, z1, 0, 0x2b2c2e], [z1 - z0, x1, (z0 + z1) / 2, Math.PI / 2, 0x1e1f22]]) {
        const e2 = new T.Mesh(new T.PlaneGeometry(w, .45), new T.MeshBasicMaterial({ color: c, side: T.DoubleSide, fog: false, depthWrite: false }));
        e2.position.set(x, -.225, z); e2.rotation.y = ry; e2.renderOrder = -10; g.add(e2);
      }
    }
    if(id==='cottage')dressShift(T,g,id);
    if(r.partitions) e.cutaway=cabinWalls(T,g,r.partitions,tex("cottage_s_right_wall"),e.mats);
    for (const wall of r.partitions || []) {

      e.sol.push(interiorPartitionCollider(wall,{ix:IX,iz:IZ}));
    }
    for (const it of r.items) {
      const colliders=interiorItemColliders(it,{ix:IX,iz:IZ,owner:id+':'+it.k+':'+it.x+':'+it.z});
      if (r.flatFloor && it.layer == 'floor') mkFloor(g, it, r.flatFloor, r.tint, e.mats); else {
        const sprite = mkSprite(g, it, r.tint, e.byId, e.mats);
        // Match diagnostics to actual collision ownership, not a guessed footprint at the visual anchor.
        if(colliders.length)sprite.userData.colliders=colliders;
        if (it.flag) e.changes.push({ sprite, flag: it.flag });
        if (it.stockKey) e.changes.push({sprite,stockKey:it.stockKey,stockBefore:it.stockBefore});
        if (id==='cottage' && it.k === 'cottage_p_table') e.dress = dressCottage(T, g, sprite);
      }
      e.sol.push(...colliders);
    }
    // A real separate coil of old rope on the utility-shed floor; not
    // the electrical cable drum. Its pickup hides the entire prop.
    if(id==='shed'){
      const coil=new T.Group();coil.position.set(2.1,.065,1.35);
      const path=[];for(let i=0;i<=190;i++){
        const a=i/190*Math.PI*16,r=.40+.14*Math.cos(a*.125);
        path.push(new T.Vector3(Math.cos(a)*r,.012+i/190*.23,Math.sin(a)*r*.78));
      }
      path.push(new T.Vector3(.32,.19,.4),new T.Vector3(.65,.07,.53),new T.Vector3(.84,.04,.31));
      const rope=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(path),220,.055,6,false),new T.MeshLambertMaterial({color:0x9a784a}));
      coil.add(rope);g.add(coil);e.byId.shed_climbing_rope=coil;
      // Exact local point on the loose end of the existing native tube.
      coil.userData.pickupGrip=[.32,.19,.4];
    }
    for (const q of r.glows || []) e.fx.push(mkGlow(g, q));
    if(id===CITY_UNDERGROUND_ID){
      e.terrain=buildCaveTerrain(T,g,CAVE_LAYOUT,IM);
      e.underground=buildCaveFungi(T,g,[...CAVE_FUNGI,...CAVE_DECOR].map(f=>({...f,groundY:caveFloorHeight(f.x,f.z)})),caveFloorHeight);
      e.underground.group.traverse(o=>{if(o.isMesh&&o.material)e.terrain.shadeFungi(o.material);});
      e.growth=buildCaveGrowth(T,g,{ground:caveFloorHeight,IM});
      e.growth.group.traverse(o=>{if(o.isMesh&&o.material)e.terrain.shadeFungi(o.material);});
      e.grove=buildCaveGrove(T,g,{ground:caveFloorHeight});
      e.grove.group.traverse(o=>{if(o.isMesh&&o.material)e.terrain.shadeFungi(o.material);});
      e.creature=buildCaveCreature(T,g,{floorHeight:caveFloorHeight});
      e.insects=buildCaveInsects(T,g,{ground:caveFloorHeight});
      e.mirror=createCaveReflections(T,{room:g,pools:e.terrain.group.getObjectByName('standing seep water'),pathDistance:e.terrain.pathDistance});
      for(const o of CAVE_SOLIDS)e.sol.push({x:IX+o.x,z:IZ+o.z,rx:o.r,rz:o.r});
    }
    const desc=getInteriorEnv(isBaseInterior(id)?7:isVillageInterior(id)?VILLAGE_MAP:(id===CITY_UNDERGROUND_ID||isCityInterior(id))?2:id==='rain_cabin'?5:0,id);
    if(id!==CITY_UNDERGROUND_ID)e.rig = buildInteriorMoodRig(T,g,desc,r.irx,r.irz,yard,e.sol);
    if(isBaseInterior(id))e.baseRain=createBaseIndoorRain(T,g,desc);
  };
  const setSolids = id => {
    for (let k = sol.length - 1; k >= 0; k--) if (sol[k].interior) sol.splice(k, 1);
    if (id) for (const s of room(id).sol) { s.interior = true; sol.push(s); }
  };

  return {
    layout: id => ROOMS[id],
    preload(id) {
      for (const it of ROOMS[id].items) { tex(it.k, !!it.flip, null, !!it.prop,interiorTextureVariant(it)); if (it.k === 'crate_wood_closed') tex('crate_wood_open', false); }
      // Use the actual supply art already used throughout the station. It is
      // not visible in a nailed crate; load it before the player searches.
      for(const q of ROOMS[id].io)if(q.t==='pry')for(const it of q.loot||[])tex(it.id,false,null,true);
    },
    ready(id) { return ROOMS[id].items.every(it => { const e = TX[texId(it.k,!!it.flip,!!it.prop,interiorTextureVariant(it))]; return e && e.ready; })&&ROOMS[id].io.filter(q=>q.t==='pry').every(q=>(q.loot||[]).every(it=>TX[texId(it.id,false,true,null)]?.ready)); },
    pickupSprite(id,propId) { return R[id]?.byId[propId]; },
    crateLootSprite(id,itemId){
      const e=R[id],metrics=supplySpriteMetrics(itemId,true),entry=TX[texId(itemId,false,true,null)];
      if(!metrics||!entry?.ready||!entry.t.image)return null;
      const tint=e?.mats[0]?.color??new T.Color(ROOMS[id].tint);
      const sprite=new T.Sprite(new T.SpriteMaterial({map:entry.t,alphaTest:.4,transparent:false,fog:false,color:tint}));
      sprite.scale.set(metrics.size,metrics.size,1);
      // No world presence or collider; visible only after hand contact.
      sprite.visible=false;sprite.frustumCulled=false;
      return sprite;
    },
    hideProp(id, propId) {
      const s = room(id).byId[propId];
      if (s) {
        s.userData.hidden = true; s.visible = false;
        if (s.userData.shadow) s.userData.shadow.visible = false;
      }
    },
    swapProp(id, propId, newKey) {
      const s = room(id).byId[propId];
      if (!s) return;
      // A cached texture runs the callback synchronously on repeat entry.
      s.material.map = tex(newKey, false);
      s.material.needsUpdate = true;
    },
    show(id) {
      if(cur&&cur!==id)room(cur).creature?.reset();cur = id; if (!room(id).g) build(id);
      for (const k in R) if (R[k].g) R[k].g.visible = k == id;
      const r = ROOMS[id];
      key.visible = acc.visible = true;
      key.color.setHex(r.key[0]); key.intensity = r.key[1]; key.position.set(IX + r.key[2], r.key[3], IZ + r.key[4]);
      acc.color.setHex(r.acc[0]); acc.intensity = r.acc[1]; acc.position.set(IX + r.acc[2], r.acc[3], IZ + r.acc[4]);
      setSolids(id);
    },
    hide() {
      if(cur)room(cur).creature?.reset();cur = null; for (const k in R) if (R[k].g) R[k].g.visible = false;
      key.visible = acc.visible = false; key.intensity = acc.intensity = 0; setSolids(null);
    },
    renderCaveReflections(renderer,camera,opts={}){if(cur===CITY_UNDERGROUND_ID)return room(cur).mirror?.capture(renderer,sc,camera,opts);return false;},
    lights() {
      if (!cur) return [];
      return [
        { x: key.position.x, y: key.position.y, z: key.position.z, I: key.intensity, R: key.distance || 20 },
        { x: acc.position.x, y: acc.position.y, z: acc.position.z, I: acc.intensity, R: acc.distance || 9 },
      ];
    },
    update(t, imood, flags, player, rainEffects=true,reducedMotion=false,view={}) {
      if (!cur) return;
      const e = room(cur);
      if(e.underground){const p={x:player?player.x-IX:CAVE_LAYOUT.spawn[0],z:player?player.z-IZ:CAVE_LAYOUT.spawn[1]};e.terrain?.update(t,p,imood?.env?.quality?.tier??1,imood?.env,view);e.underground.update(t,p,e.terrain?.pathDistance,reducedMotion);e.growth?.update(t,p,imood?.env?.quality?.tier??1,reducedMotion);e.grove?.update(t,p,imood?.env?.quality?.tier??1,reducedMotion);e.insects?.update(t,p,imood?.env?.quality?.tier??1,reducedMotion);e.creature?.update(view.dt??.016,t,{player:p,camera:view.camera,reducedMotion,paused:view.paused});const cue=e.creature?.takeCue();if(cue)view.onCreatureCue?.(cue);}
      for (const { sprite, flag, stockKey, stockBefore } of e.changes) {
        const show=stockKey?(flags?.[stockKey]||0)<stockBefore:!!flags?.[flag];
        sprite.visible = show && !!sprite.material.map.image;
        if (sprite.userData.shadow) sprite.userData.shadow.visible = sprite.visible;
      }
      const env = imood && imood.env;
      const mood = imood && imood.mood;
      e.baseRain?.update(t,env,rainEffects);
      for (const f of e.fx) {
        const k = f.kind;
        if (env) {
          f.m.opacity = f.op * computeLampFlicker(env, t, f.ph, k) * (mood?.glowLightMul??1);
        } else {
          f.m.opacity = f.op * (k == 'lantern' ? .82 + .18 * Math.sin(t * 9 + f.ph) * Math.sin(t * 3.7 + f.ph)
            : k == 'mon' ? .8 + .2 * Math.sin(t * 5 + f.ph) * (Math.sin(t * 23 + f.ph) > .94 ? .6 : 1)
            : Math.sin(t * 2.3 + f.ph) > -.2 ? 1 : .35);
        }
      }
      if (mood) {
        const r = ROOMS[cur];
        key.intensity = r.key[1] * mood.keyLightMul;
        acc.intensity = r.acc[1] * mood.accentLightMul;
        const b = e.baseRgb, m = mood.spriteTintMul, ms = e.mats;
        const rr = b[0] * m[0], gg = b[1] * m[1], bb = b[2] * m[2];
        for (const mat of ms) {
          mat.color.setRGB(rr, gg, bb);
          if (mat.userData.wash) mat.color.multiply(mat.userData.wash);
        }
        if (e.rig && env) updateInteriorMoodRig(e.rig, env, mood, t, rainEffects);
      }
      if(player) e.cutaway?.(player.x-IX,player.z-IZ);
      e.dress?.(t, flags, e.mats[0].color);
    },
  };
}
