// ===== DRIFTER — RELAY TOWER INTERIOR (isometric sprite kit) =====
// Three cutaway rooms dressed with the DRIFTER_COMPLETE_ASSET_PACK sprites
// (assets/game/interior/*.png). Replaces the old PSX-style 3D placeholder rooms.
// Modular furniture meshes and billboards share the same anchors on the same true-isometric camera as the overworld,
// so floor/wall/prop art lines up exactly. Layout lives in interior_layout.js (data only).
//
// API (unchanged):  const INT = createInterior(T, sc, IX, IZ, sol)
//   INT.show(i)  INT.hide()  INT.update(t)      i = 0 control room, 1 equipment room, 2 briefing office

import { dressShift } from './morning_art.js';
import { briefingChair, hasRelayModel, relayGeometry, relayMaterial } from './relay_models.js';
import { LAYOUT } from './interior_layout.js';
import { FURN, FURN_DEFS, FURN_GLOWS, furnitureFolder } from './furniture.js';
import { PROPS, PROP_SIZE, supplySpriteMetrics } from './props.js';
import { fitDefs, fitTexture } from './iso_fit.js';
import { contactShadow } from './contact_shadow.js';
import { getInteriorEnv } from '../env/maps_env.js';
import { buildInteriorMoodRig, updateInteriorMoodRig, computeLampFlicker } from '../env/interior_mood.js';
const purl = k => new URL('../../assets/game/props/' + k + '.png', import.meta.url).href;

const url = k => new URL('../../assets/game/' + (FURN_DEFS[k] ? furnitureFolder(k) : 'interior/') + k + '.png', import.meta.url).href;

// Half extents in floor units, including the bench caps and rack feet.
const fittings = {
  workbench:[2.405,1.17], shelf_toolboxes:[.685,.985],
  battery_rack:[.625,1.215], rack_closed:[.945,.83],
  transmitter_cabinet:[1.04,.83], rack_open:[.945,.83],
  spare_parts_pile:[.45,.36], binder_stack:[.32,.26]
};

// Painted seats have no layout boxes. Keep the foot blocking region smaller
// than the armrests so the player can still approach the nearby desks.
const relayOwner=(index,it)=>'relay:'+index+':'+it.k;
export function relayFootprints(items) {
  const boxes = [];
  for (const [index,it] of items.entries()) {
    const size = fittings[it.k] || it.solid || ({
      office_chair: [.46, .46],
      // Actual floor-contact bounds measured from each rendered chair model.
      folding_chair: ({chair_ladder:[.67,.64], chair_slat:[.56,.56], chair_reader:[.58,.66]})[briefingChair(it)] || [.46,.46],
      lantern: [.22, .22]
    })[it.k];
    if (!size) continue;
    // Stable owner for all compound parts of one piece of furniture. Keep
    // physical geometry unchanged; diagnostics can now name and compare it.
    const owner=relayOwner(index,it);
    const metadata={owner,name:it.k,overlapGroup:it.overlapGroup,
      reviewOverlap:it.reviewOverlap!==false,reviewSize:it.reviewSize!==false};
    boxes.push({ x: it.x, z: it.z, rx: size[0], rz: size[1], ...metadata });
    // The open steel door projects more than a metre past the rack face.
    if (it.k === 'rack_open') {
      boxes.push({ x:it.x, z:it.z+1.09, rx:.745, rz:.26, ...metadata, name:it.k+' drive tray' }); // extended drive tray
      for (const t of [.4,1.2]) boxes.push({
        x:it.x-.86-t*Math.cos(1.22), z:it.z+.79+t*Math.sin(1.22), rx:.19, rz:.4, ...metadata, name:it.k+' open door'
      });
    }
  }
  return boxes;
}

export function createInterior(T, sc, IX, IZ, sol, yard) {
  const { DEFS, ROOMS } = LAYOUT;
  fitDefs(DEFS);
  Object.assign(DEFS, FURN_DEFS);
  ROOMS.forEach((r, i) => { if (!r.furnished) { r.furnished = true; r.items.push(...FURN[i]); (r.glows = r.glows || []).push(...FURN_GLOWS(i)); } });
  const loader = new T.TextureLoader();
  const waiting=[];
  let atlasReady=false;
  const atlas=loader.load(url("relay_atlas"),()=>{
    atlasReady=true;
    for (const mesh of waiting) mesh.visible=true;
    waiting.length=0;
  });
  atlas.magFilter=T.NearestFilter;
  atlas.minFilter=T.NearestMipmapLinearFilter;

  // ---------- textures (lazy; sprites stay hidden until their image has loaded) ----------
  const TX = {};
  const tex = (k, flip, onReady) => {
    const id = k + (flip ? '|f' : '');
    let e = TX[id];
    if (!e) {
      e = TX[id] = { ready: false, cbs: [] };
      e.t = loader.load(url(k), loaded => { fitTexture(loaded, DEFS[k]); e.ready = true; e.cbs.forEach(f => f()); e.cbs.length = 0; }, undefined,
        () => console.error('interior: failed to load', k));
      e.t.magFilter = T.LinearFilter; e.t.minFilter = T.LinearMipmapLinearFilter;
      if (flip) { e.t.wrapS = T.RepeatWrapping; e.t.repeat.x = -1; e.t.offset.x = 1; }
    }
    if (onReady) (e.ready ? onReady() : e.cbs.push(onReady));
    return e.t;
  };

  // soft round glow used for lantern / monitor / LED light pools
  const glowTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.35, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c);
  })();

  // ---------- rooms ----------
  const rooms = [0, 1, 2].map(() => { const g = new T.Group(); g.position.set(IX, 0, IZ); g.visible = false; sc.add(g); return g; });
  const built = [false, false, false], S = [[], [], []], FX = [[], [], []], MATS = [[], [], []], RIGS = [null, null, null];
  const baseRgb = ROOMS.map(r => [((r.tint >> 16) & 255) / 255, ((r.tint >> 8) & 255) / 255, (r.tint & 255) / 255]);
  const key = new T.PointLight(0xffc880, 0, 20, 1.2), acc = new T.PointLight(0x66ff99, 0, 9, 1.2);
  // r187 includes visible zero-energy lights in its per-fragment lighting loops.
  // Keep these lights out of the renderer until their room set is active.
  key.visible = acc.visible = false;
  key.position.set(IX, 4.6, IZ); acc.position.set(IX, 2, IZ); sc.add(key, acc);
  let cur = -1;

  const keyPower = new T.Color(), accentPower = new T.Color();
  let clock, cursor;
  const accountLights = [];
  const mkSprite = (R, it, tint, mats) => {
    const d = DEFS[it.k], W = d.W, H = W * d.h / d.w, flip = !!it.flip;
    if(R===rooms[0] && it.k==='wall_clock'){
      clock=mountClock(T,R,it,tint,mats);
      return clock.mesh;
    }
    const equipment=R===rooms[1];
    const model=equipment ? it.k : R===rooms[2] && briefingChair(it);
    const geometry=model && !it.k.startsWith("window_") && relayGeometry(T,model,flip,true);
    if (geometry) {
      const material = relayMaterial(T,atlas,tint,key.position,keyPower,acc.position,accentPower,true);
      const mesh = new T.Mesh(geometry,material);
      mesh.name=model;
      mesh.position.set(it.x,it.y || 0,it.z); mesh.visible=atlasReady;
      if (!atlasReady) waiting.push(mesh);
      mats.push(material);
      if (model === 'rack_closed') {
        // Four simultaneous sign-ins. The housings face the aisle (+Z).
        const lamp = new T.PlaneGeometry(.18, .075);
        for (let row = 0; row < 4; row++) {
          const light = new T.Mesh(lamp, new T.MeshBasicMaterial({color:0x99f8c4, fog:false}));
          light.position.set(-.49, .65 + row * .73, .805);
          mesh.add(light);
          accountLights.push(light);
        }
      }
      contactShadow(T,R,fittings[it.k] ? {...it,solid:fittings[it.k]} : it,d); R.add(mesh); return mesh;
    }
    const m = new T.SpriteMaterial({ map: tex(it.k, flip), alphaTest: .4, transparent: false, fog: false, color: tint });
    if (mats) mats.push(m);
    const s = new T.Sprite(m);
    s.name = it.k;
    s.scale.set(W, H, 1); s.center.set(flip ? 1 - d.ax : d.ax, d.c);
    s.position.set(it.x, it.y || 0, it.z); s.frustumCulled = false; s.visible = false;
    if (it.layer == 'floor') { m.depthTest = false; m.depthWrite = false; s.renderOrder = -10; }
    else if (it.layer == 'decal') { m.depthTest = false; m.depthWrite = false; s.renderOrder = -9; }
    // wall panels first, then what hangs on them, painted over the panels: as billboards sorted by depth, the next
    // panel along would cut a hung piece in half. Everything standing in the room is drawn after both.
    else if (it.layer == 'wall') { m.depthWrite = false; s.renderOrder = -7 + (it.x + it.z) * .001; }   // never in front of anything inside
    else if (it.layer == 'wallart') { m.depthTest = false; m.depthWrite = false; s.renderOrder = -6; }
    tex(it.k, flip, () => { s.visible = true; });
    if (it.top) { s.position.x += 1.6; s.position.y += 1.306; s.position.z += 1.6; }   // same spot on screen, nearer than the furniture it rests on
    contactShadow(T, R, it, d);
    if (it.k === 'whiteboard') {
      // Apply the same shear as the board to the operator's hand-drawn route.
      s.add(inkLayer(T, s, d, 356, 327, drawBriefing));
    } else if (it.k === 'desk_monitors') {
      s.add(inkLayer(T, s, d, 595, 405, drawTransmission));
      cursor = inkLayer(T, s, d, 595, 405, g => {
        g.fillStyle = '#fff0a6';
        g.fillRect(454, 62, 9, 4);
      });
      s.add(cursor);
    }
    R.add(s); return s;
  };
  const mkGlow = (R, g) => {
    const [kind, x, z, y, size, c, op] = g;
    const m = new T.SpriteMaterial({ map: glowTex, color: new T.Color(c[0], c[1], c[2]), blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: op, fog: false });
    const s = new T.Sprite(m); s.scale.set(size, size, 1); s.position.set(x, y, z); s.frustumCulled = false; R.add(s);
    // Move the painted equipment glows forward along the fixed sightline.
    if (R===rooms[1] && kind==='led') s.position.addScalar(1.15);
    return { s, m, kind, op, ph: Math.random() * 9 };
  };
  // ---------- supply props (one-use pickups) ----------
  const gone = new Set(), PS = [[], [], []];
  // Offsets along the isometric camera's right/up axes, in world units.
  // The painted tabletops do not follow the collision rectangles. Keep
  // interaction points on the accessible edge, and seat the art separately.
  const supplyArt = {
    water_bottle: [-.18, 1.39, .83],
    instant_noodles: [1.15, .84, .74],
    soda_can:     [-.16, 0, .68],
    snack_bar:    [0, 0, .72],
    energy_drink: [0, 0, .74],
    tinned_food:  [0, 0, .77],
    sandwich:     [1.13, .20, .76],
    juice_carton: [ .61, 2.03, .82],
    milk_carton:  [ .30,   0, .80],
    chips_packet: [   0,    0, .80]
  };
  const mkProp = (R, p) => {
    const art=supplyArt[p.id];
    const [dx,dy,oldSize]=art || [0,0,PROP_SIZE];
    const metrics=supplySpriteMetrics(p.id,true),size=metrics?.size??oldSize;
    const group=new T.Group();
    group.position.set(p.x+dx*Math.SQRT1_2,p.y+dy*Math.sqrt(1.5),p.z-dx*Math.SQRT1_2);
    if(p.id==='energy_drink') group.position.set(.55,1.81,2.02);
    else if(p.id==='milk_carton') group.position.set(1.76,3.21,1.34);
    else if(art && p.y>0) group.position.addScalar(.75);
    group.visible=!gone.has(p.id);
    R.add(group);
    if(art){
      const shade=new T.Sprite(new T.SpriteMaterial({map:glowTex,color:0x110d17,transparent:true,opacity:.87,depthWrite:false,fog:false}));
      shade.scale.set(size*.94,size*.32,1);
      shade.position.y=.025;
      group.add(shade);
    }
    // The original milk_carton.png depicts a triangle sandwich.
    const image=p.id==='milk_carton' ? new URL('../../assets/game/interior/relay_milk.svg',import.meta.url).href
      : purl(p.id==='sandwich' ? 'milk_carton' : p.id);
    const t = loader.load(image); t.magFilter = T.NearestFilter; t.minFilter = T.LinearFilter; t.generateMipmaps = false;
    const m = new T.SpriteMaterial({ map: t, alphaTest: .4, transparent: false, fog: false });
    const s = new T.Sprite(m); s.scale.set(size, size, 1); s.center.set(.5, metrics?.anchor??.045);
    s.frustumCulled = false; group.add(s);
    if(art) MATS[rooms.indexOf(R)].push(m);
    const gm = new T.SpriteMaterial({ map: glowTex, color: 0xfff0b0, blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: .5, fog: false });
    const g = new T.Sprite(gm); const span=art ? Math.max(.40,size*.9) : 1.1;
    g.scale.set(span,span,1); g.position.y=art ? size*.4 : .45; group.add(g);
    return { p, group, sprite:s, gm, glow:art ? .38 : 1, ph: Math.random() * 9 };
  };
  const build = i => {
    for (const p of PROPS[i]) PS[i].push(mkProp(rooms[i], p));
    built[i] = true; const r = ROOMS[i], R = rooms[i];
    for (const [index,it] of r.items.entries()) {
      const piece=mkSprite(R, it, r.tint, MATS[i]);
      if(piece)piece.userData.collisionOwner=relayOwner(index,it);
    }
    dressShift(T,R,i);
    S[i] = relayFootprints(r.items).map(b => ({ ...b, x: IX + b.x, z: IZ + b.z }));
    for (const g of r.glows || []) FX[i].push(mkGlow(R, g));
    const halfWidth = LAYOUT.T * 1.5; // Three tiles across.
    RIGS[i] = buildInteriorMoodRig(T, R, getInteriorEnv(0, 'relay' + i), halfWidth, halfWidth, yard,S[i]);
  };

  // preload every interior image shortly after start so the first entry never pops in
  setTimeout(() => {
    ROOMS.forEach((room, i) => {
      for (const it of room.items) {
        if (i===1 && hasRelayModel(it.k)) continue;
        if (i===2 && briefingChair(it)) continue;
        if (i===0 && it.k==='wall_clock') continue;
        tex(it.k, !!it.flip);
      }
    });
  }, 4000);

  const lightFor = i => {
    const r = ROOMS[i];
    key.visible = acc.visible = true;
    key.color.setHex(r.key[0]); key.intensity = r.key[1]; key.position.set(IX + r.key[2], r.key[3], IZ + r.key[4]);
    acc.color.setHex(r.acc[0]); acc.intensity = r.acc[1]; acc.position.set(IX + r.acc[2], r.acc[3], IZ + r.acc[4]);
  };
  const setSolids = i => {
    for (let k = sol.length - 1; k >= 0; k--) if (sol[k].interior) sol.splice(k, 1);
    if (i >= 0) for (const s of S[i]) { s.interior = true; sol.push(s); }
  };

  return {
    pickupSprite(i,id) { return PS[i]?.find(e=>e.p.id===id)?.sprite; },
    take(id) { gone.add(id); for (const e of PS.flat()) if (e.p.id == id) e.group.visible = false; },
    left(i) { return PROPS[i].filter(p => !gone.has(p.id)); },
    show(i) { cur = i; if (!built[i]) build(i); rooms.forEach((g, k) => g.visible = k == i); lightFor(i); setSolids(i); },
    hide() { cur = -1; rooms.forEach(g => g.visible = false); key.visible = acc.visible = false; key.intensity = acc.intensity = 0; setSolids(-1); },
    lights() {
      if (cur < 0) return [];
      return [
        { x: key.position.x, y: key.position.y, z: key.position.z, I: key.intensity, R: key.distance || 20 },
        { x: acc.position.x, y: acc.position.y, z: acc.position.z, I: acc.intensity, R: acc.distance || 9 },
      ];
    },
    update(t, imood, flags=null, rainEffects=true) {
      if (cur < 0) return;
      const env = imood && imood.env;
      if(cur===0 && clock) clock.setHour(env?.time?.hour);
      if (cur === 0 && cursor) cursor.visible = t % 1.1 < .65;
      if (cur === 1) {
        const pulse = t % 4 < .42;
        for (const light of accountLights) light.material.color.setHex(pulse ? 0xffcd75 : 0x599a82);
      }
      const mood = imood && imood.mood;
      for (const e of PS[cur]) if (!gone.has(e.p.id)) e.gm.opacity = e.glow*(.35 + .25 * Math.sin(t * 3 + e.ph));
      for (const f of FX[cur]) {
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
        key.intensity = ROOMS[cur].key[1] * mood.keyLightMul;
        acc.intensity = ROOMS[cur].acc[1] * mood.accentLightMul;
        const b = baseRgb[cur], m = mood.spriteTintMul, ms = MATS[cur];
        const rr = b[0] * m[0], gg = b[1] * m[1], bb = b[2] * m[2];
        for (let i = 0; i < ms.length; i++) ms[i].color.setRGB(rr, gg, bb);
        if (RIGS[cur] && env) updateInteriorMoodRig(RIGS[cur], env, mood, t, rainEffects);
      }
      if (cur == 1) acc.intensity = (1.2 + .2 * Math.sin(t * 17) * Math.sin(t * 3.1)) * (mood ? mood.accentLightMul : 1);
      if (cur == 2) acc.intensity = (.4 + (Math.sin(t * 23) > .96 ? -.2 : 0)) * (mood ? mood.accentLightMul : 1);
      keyPower.copy(key.color).multiplyScalar(key.intensity);
      accentPower.copy(acc.color).multiplyScalar(acc.intensity);
    },
  };
}

// The left wall faces +X. Draw an unmirrored dial on the wall plane and
// refresh it only when the simulation advances to a different minute.
function mountClock(T,room,it,tint,mats){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=96;
  const g=canvas.getContext('2d'), map=new T.CanvasTexture(canvas);
  const mat=new T.MeshBasicMaterial({map,color:tint,alphaTest:.45,fog:false,depthWrite:false});
  mats.push(mat);
  const mesh=new T.Mesh(new T.PlaneGeometry(1.48,1.48),mat);
  mesh.rotation.y=Math.PI/2;
  mesh.position.set(it.x+.08,it.y+.48,it.z);
  mesh.renderOrder=-6;
  room.add(mesh);
  let minute=-1;
  function setHour(hour){
    if(!Number.isFinite(hour))return;
    const next=Math.floor(hour*60)%720;
    if(next===minute)return;
    minute=next;
    g.clearRect(0,0,96,96);
    function disk(radius,color){
      g.fillStyle=color;g.beginPath();g.arc(48,48,radius,0,Math.PI*2);g.fill();
    }
    disk(47,'#19161b');disk(44,'#967353');disk(41,'#403238');disk(38,'#ac926f');
    function bar(angle,start,length,width,color){
      g.save();g.translate(48,48);g.rotate(angle);g.fillStyle=color;
      g.fillRect(-width/2,-start-length,width,length);g.restore();
    }
    for(let i=0;i<12;i++)bar(i*Math.PI/6,29,7,i%3?3:5,'#493329');
    bar(minute*Math.PI/360,-3,23,6,'#251e21');
    bar(minute*Math.PI/30,-4,32,4,'#342126');
    disk(4,'#92502e');
    map.needsUpdate=true;
  }
  setHour(0);
  return {mesh,setHour};
}

// These overlays are painted in the source artwork's coordinates so their
// perspective stays aligned at every zoom. A sprite's scale is inherited.
function inkLayer(T, parent, def, w, h, paint) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  paint(c.getContext('2d'));
  const map = new T.CanvasTexture(c);
  fitTexture(map, def);
  const layer = new T.Sprite(new T.SpriteMaterial({
    map, transparent:true, fog:false, depthWrite:false, depthTest:parent.material.depthTest
  }));
  layer.center.copy(parent.center);
  layer.renderOrder = parent.renderOrder + .1;
  return layer;
}

function drawTransmission(g) {
  // The operator's last unsent dispatch on the screen beside the graph.
  g.transform(1, -.215, 0, 1, 382, 46);
  g.fillStyle = '#082231';
  g.fillRect(0, 0, 94, 58);
  g.fillStyle = '#ffc27e';
  g.font = 'bold 17px monospace';
  g.fillText('010', 5, 16);
  g.fillStyle = '#81cee0';
  for (const [x, y, w] of [[5,23,32],[41,23,45],[5,32,18],[27,32,29],[59,32,9],[5,41,47]]) {
    g.fillRect(x,y,w,4);
  }
}

function drawBriefing(g) {
  // Grease pencil on the survey board. The two crossed ends also appear
  // in the optional table note. Leave the dry marker and magnets uncovered.
  g.transform(1,-.115,0,1,31,72);
  g.lineCap = g.lineJoin = 'round';
  const ink = '#342f2abb', red = '#8f2f20d5';
  function line(color, weight, ...points) {
    g.strokeStyle = color; g.lineWidth = weight;
    g.beginPath();
    for (const [x,y] of points) g.lineTo(x,y);
    g.stroke();
  }
  g.font = 'italic bold 29px monospace';
  g.fillStyle = ink;
  g.fillText('88.7',8,31);
  line(ink,4,[5,40],[76,37]);
  line(ink,3,[8,47],[57,44]);
  // The ridge and sea, sketched in a few uneven passes.
  line(ink,5,[9,132],[32,116],[63,111],[97,68],[108,70],[127,43],[155,83],[172,75],[196,105],[227,112],[243,151],[287,169]);
  line(ink,3,[43,119],[69,110],[93,87],[106,96],[126,56],[135,93],[145,89]);
  line(ink,3,[202,193],[223,188],[237,193],[256,192],[267,198],[281,196]);
  line(ink,3,[246,205],[265,211],[285,207]);
  // Radio mast on the western slope.
  line(ink,4,[34,114],[48,63],[58,110]);
  line(ink,4,[33,81],[61,80]);
  line(ink,3,[41,87],[54,99],[36,109]);
  g.setLineDash([10,9]);
  line(red,5,[36,138],[79,145],[94,127],[128,117],[150,130],[198,134],[217,158]);
  g.setLineDash([]);
  for (const [x,y] of [[36,138],[217,158]]) {
    line(red,7,[x-10,y-12],[x+10,y+10]);
    line(red,6,[x-12,y+11],[x+11,y-11]);
  }
  // Four crew marks and the inbound assignment.
  for (let i=0;i<4;i++) line(ink,5,[13+i*13,181],[17+i*13,207]);
  line(red,4,[79,190],[112,188],[102,182]);
  g.fillStyle = red;
  g.fillText('010',121,200);
}
