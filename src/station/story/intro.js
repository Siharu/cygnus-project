// Flight camera cuts to the live station: Drifter’s eyes for the rope descent, then back to HD-2D for the pilot’s farewell.
import { setWash } from '../wind.js';
import { createHelicopter } from './helicopter.js';
import { createRotorAudio } from './rotor_audio.js';

export const LINES = [ // [start s, speaker, line]
  [12, 'PILOT', 'We’re here, Drifter.'],
  [17, 'PILOT', 'Logbook sent you to survey the island. See if survivors can be moved here safely.'],
  [35.2, 'DRIFTER', 'Looks quiet.'],
  [37.5, 'PILOT', 'I was told four guys would be here to show you around.'],
  [41.6, 'DRIFTER', '…'],
  [43.2, 'DRIFTER', 'When will you be back to join me?'],
  [46.9, 'PILOT', 'Depends. Heading to Base 31 now. Got another assignment.'],
  [50.9, null, '[radio static]'],
  [52.2, 'PILOT', 'Good luck, Drifter.'],
  [58.2, null, '…waiting for you…'],
];
export const T_CUT = 8, T_DOOR = 26, T_ROPE = 27.5, T_LAND = 32, T_LEAVE = 53.2, T_END = 64.2;
export const T_POV_START = T_DOOR, T_POV_END = 34.7;
const HOVER = 9.4;
const ease = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
// As the eyes descend through the doorway, the near metal framing leaves the
// lens. Fade it during the step-out to avoid intersecting a strut at the rope.
export const doorwayRigOpacity = t => 1 - ease((t - T_ROPE + .45) / .55);
export const doorAt = t => ease((t - T_DOOR + 2) / 2) * (1 - ease((t - T_LEAVE + 2) / 2));
const lerp = (a, b, k) => a + (b - a) * k;

// pure flight path relative to the drop point (tested with node)
export function flight(t) {
  if (t < T_DOOR) { const k = 1 - Math.pow(1 - Math.max(0, (t - 19) / (T_DOOR - 19)), 2.4); return { x: lerp(-25, 0, k), y: lerp(15, HOVER, ease(k)), z: lerp(22, 0, k), pitch: -.12 * (1 - k) + .1 * Math.sin(Math.PI * ease((t - 19) / (T_DOOR - 19))) }; }
  if (t < T_LEAVE) return { x: Math.sin(t * .7) * .18, y: HOVER + Math.sin(t * 1.3) * .14, z: Math.cos(t * .55) * .14, pitch: Math.sin(t * .9) * .015 };
  const u = t - T_LEAVE, away = Math.max(0, u - 1.4);
  return { x: away * away * .5, y: HOVER + Math.min(u, 3) * 1.5 + away * .5, z: -away * away * .6, pitch: -.14 * ease(away / 2) };
}
export function washAt(f, t) {
  const near = Math.max(0, 1 - Math.hypot(f.x, f.z) / 16), low = Math.max(0, 1 - Math.max(0, f.y - HOVER) / 8);
  const surge = t > T_LEAVE && t < T_LEAVE + 2.5 ? .35 * Math.sin(Math.PI * (t - T_LEAVE) / 2.5) : 0;
  return Math.min(1.25, near * low + surge * near);
}

// One shared trajectory drives the feet of the third-person cutout and the
// first-person lens. In particular, the POV cannot land before Drifter does.
export function descentPose(t, drop, f = flight(t)) {
  const step = ease((t - T_DOOR) / (T_ROPE - T_DOOR));
  const k = ease((t - T_ROPE) / (T_LAND - T_ROPE));
  return { x: drop.x + (f.x - .4) * (1-k), z: drop.z + (f.z + .4) * (1-k),
    y: lerp(f.y - 2.45 - step * .65, 0, k), k, step };
}

// A quiet pan rather than a free camera orbit. The first glance follows
// the rope and ground; after touchdown, Drifter scans the forecourt once.
// Projection changes fall behind a brief blink, so billboard buildings do
// not visibly change shape as the camera returns to isometric.
export function arrivalFrame(t, drop, station, calm = false, f = flight(t)) {
  const perspective = !calm && t >= T_POV_START && t < T_POV_END;
  const veil = calm ? 0 : Math.max(1 - ease(Math.abs(t-T_POV_START)/.42), 1 - ease(Math.abs(t-T_POV_END)/.4));
  if (!perspective) return { perspective, veil, phase: 'isometric' };
  const feet = descentPose(t, drop, f), yaw = Math.atan2(station.x-drop.x, station.z-drop.z);
  const breath = t-T_LAND, settling = breath >= 0 && breath < .82 ? Math.sin(Math.PI*breath/.82) * .16 : 0;
  const ground = t >= T_LAND;
  // Look down on the line first, slowly raise the eyes, then look left and
  // right. Keep the fixed landing point out of the look-around motion.
  const lift = ease((t - T_ROPE - .8) / (T_LAND - T_ROPE - .8));
  const sweep = ground ? -.38*ease(breath/.8) + .78*ease((breath-.8)/1.2) - .4*ease((breath-2)/.65) : -.13*(1-lift);
  const az = yaw + sweep, pitch = ground ? -.11 + .31*ease(breath/.95) - .11*ease((breath-1.8)/.85) : lerp(-.96, -.11, lift);
  const back = .68*(1-feet.k);
  // Keep the near clip safely clear of the rope/cabin. This offset vanishes
  // as both feet touch down. No roll or simulated head shake is needed.
  const position = { x: feet.x-Math.sin(yaw)*back, y: feet.y+1.66-settling, z: feet.z-Math.cos(yaw)*back };
  const target = { x: position.x+Math.sin(az)*10*Math.cos(pitch), y: position.y+Math.sin(pitch)*10, z: position.z+Math.cos(az)*10*Math.cos(pitch) };
  return { perspective, veil, phase: ground ? 'look' : 'descent', position, target, fov: 64 };
}

// This only adds the actual metal reference nearest the passenger doorway.
// The original helicopter billboard is still used by the isometric shots;
// showing its very large transparent quad inside the first-person lens
// would obscure the whole screen. The two skids stay above us after landing.
function createDoorwayRig(T) {
  const g = new T.Group(), textures=[];
  const metalTex=(base)=>{
    const data=new Uint8Array(64*64*4);
    for(let y=0;y<64;y++)for(let x=0;x<64;x++){
      const n=(Math.sin((x>>2)*93.7+(y>>2)*57.1)*13758.54)%1,shade=n*14+(x%12===0?6:0)+(y%21===0?-9:0),i=(y*64+x)*4;
      for(let k=0;k<3;k++)data[i+k]=Math.max(0,Math.min(255,base[k]+shade));data[i+3]=255;
    }
    const tx=new T.DataTexture(data,64,64,T.RGBAFormat);tx.colorSpace=T.SRGBColorSpace;tx.magFilter=T.NearestFilter;tx.minFilter=T.LinearFilter;tx.needsUpdate=true;textures.push(tx);return tx;
  };
  const mat = new T.MeshStandardMaterial({ map:metalTex([77,83,66]), roughness: .82, metalness: .18, transparent:true, depthWrite:false });
  const trim = new T.MeshStandardMaterial({ map:metalTex([130,111,79]), roughness: .78, transparent:true, depthWrite:false });
  const rubber = new T.MeshStandardMaterial({ map:metalTex([57,58,52]), roughness:.96, transparent:true,depthWrite:false });
  const geometries = [];
  const part = (x,y,z,w,h,d,m=mat) => {
    const geo = new T.BoxGeometry(w,h,d); geometries.push(geo);
    const mesh = new T.Mesh(geo,m); mesh.position.set(x,y,z); g.add(mesh); return mesh;
  };
  for(const z of [-1.15, 1.15]) {
    part(.18,-2.02,z,3.9,.12,.15);
    part(2.16,-1.88,z,.42,.12,.15).rotation.z=.58;
    for(const x of [-.76,1.1]) part(x,-1.58,z,.11,.84,.16).rotation.x=z>0?-.24:.24;
  }
  for(const x of [-1.25,1.1])part(x,-1.94,0,.095,.10,2.34);
  part(-.2,-1.22,.88,1.7,.075,.23,trim); // worn doorway threshold
  // Floor plate and seat behind the observer; the head is already leaning
  // out, so only the peripheral sill/frame enters the shot.
  part(-.77,-1.36,1.47,2.38,.095,.98,mat);
  for(let i=0;i<10;i++)part(-1.82+i*.24,-1.30,1.47,.065,.028,.91,rubber);
  part(-1.78,-.27,1.02,.13,1.97,.14,mat);
  part(.78,-.27,1.02,.13,1.97,.14,mat);
  part(-.5,.70,1.02,2.70,.14,.18,trim);
  part(-1.57,-.87,1.70,.54,.15,.49,rubber);
  part(-1.57,-.42,1.91,.54,.79,.11,rubber);
  for(const x of [-1.60,-1.15,-.70,-.25,.20,.65])part(x,-1.17,.94,.055,.025,.055,trim); // sill fasteners
  g.name='arrival doorway rig'; g.rotation.y=.62; g.visible=false;
  return { group:g, opacity(value){mat.opacity=trim.opacity=rubber.opacity=value;}, dispose:()=>{geometries.forEach(o=>o.dispose()); textures.forEach(o=>o.dispose()); mat.dispose(); trim.dispose(); rubber.dispose();} };
}

export function playIntro(w, done) {
  const { T, sc, ren, cam, cp, P, ps, psh, pL, FR, PH, MIST, bias, station } = w;
  const drop = { x: P.x, z: P.z };
  const heli = createHelicopter({ T, ren });
  sc.add(heli.sprite, heli.shadow);
  const rig = createDoorwayRig(T); sc.add(rig.group);
  const povLens = new T.PerspectiveCamera(64,1,.12,900);
  const povSky = !w.calm ? w.makeSky?.() : null;
  const povSet = !w.calm ? w.makeSet?.() : null;
  if(povSet)sc.add(povSet.group);
  let pov = arrivalFrame(0, drop, station, w.calm);
  // A real cylindrical, braided rope: the near perspective lens no
  // longer exposes the four flat faces of the old distant rope.
  const ropePixels=new Uint8Array(32*128*4);
  for(let y=0;y<128;y++)for(let x=0;x<32;x++){
    const i=(y*32+x)*4,twist=Math.sin((x*.55+y*.29))*.5+.5,grain=Math.sin(x*73.7+y*117.1)*5;
    ropePixels[i]=104+twist*38+grain;ropePixels[i+1]=89+twist*35+grain;ropePixels[i+2]=66+twist*28+grain;ropePixels[i+3]=255;
  }
  const ropeTex=new T.DataTexture(ropePixels,32,128,T.RGBAFormat);
  ropeTex.colorSpace=T.SRGBColorSpace;ropeTex.magFilter=T.NearestFilter;ropeTex.minFilter=T.LinearFilter;ropeTex.wrapS=ropeTex.wrapT=T.RepeatWrapping;ropeTex.repeat.set(1,9);ropeTex.needsUpdate=true;
  const rope = new T.Mesh(new T.CylinderGeometry(.035, .035, 1, 12), new T.MeshStandardMaterial({map:ropeTex,roughness:.93,emissive:0x32271b,emissiveIntensity:.23,fog:true}));
  rope.visible = false; sc.add(rope);

  // Sweep the road, then settle just ahead of the landing point.
  const pool = document.createElement('canvas'); pool.width = pool.height = 96;
  const ctx = pool.getContext('2d'), falloff = ctx.createRadialGradient(48,48,0,48,48,48);
  falloff.addColorStop(0, '#ffebce'); falloff.addColorStop(.55, '#efd6b585'); falloff.addColorStop(1, '#ecd5b300');
  ctx.fillStyle = falloff; ctx.fillRect(0,0,96,96);
  const beam = new T.Mesh(new T.PlaneGeometry(8,6).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({ map:new T.CanvasTexture(pool), transparent:true, depthWrite:false, blending:T.AdditiveBlending, fog:false }));
  // A soft volume connects the chin lamp to its moving footprint in the mist.
  const shaft = new T.Mesh(new T.CylinderGeometry(.18,3.35,1,24,1,true),
    new T.ShaderMaterial({
      transparent:true, blending:T.AdditiveBlending, depthWrite:false,
      uniforms:{ power:{value:0} },
      vertexShader:`varying vec2 v;
        void main(){v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 v; uniform float power;
        void main(){
          float edge=max(0.,cos(6.2831853*(v.x-.125)));
          float fall=.08+.16*v.y+.68*pow(v.y,8.);
          gl_FragColor=vec4(.99,.87,.62,power*edge*edge*fall);
        }`
    }));
  const flare = new T.Sprite(new T.SpriteMaterial({map:beam.material.map,blending:T.AdditiveBlending,depthTest:false,depthWrite:false}));
  flare.scale.setScalar(1.9); flare.renderOrder=1.7;
  const axis=new T.Vector3(0,1,0), delta=new T.Vector3();
  sc.add(beam,shaft,flare);
  // The searchlight is independent of the sky key. Share only its footprint geometry.
  const cast = w.castGeometry && new T.Mesh(w.castGeometry, new T.MeshBasicMaterial({
    color:0x030509, transparent:true, depthWrite:false, fog:false, side:T.DoubleSide
  }));
  if (cast) { cast.visible=false; cast.renderOrder=1.2; sc.add(cast); }
  const wasTransparent = ps.material.transparent;

  // dust and leaves thrown out along the ground
  const N = 150, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), bits = [];
  for (let i = 0; i < N; i++) {
    bits.push({ a: Math.random() * 6.283, r: Math.random(), v: .5 + Math.random(), h: Math.random() });
    const c = i % 4 ? [.42, .43, .4] : [.34, .42, .2]; col.set(c, i * 3);
  }
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('color', new T.BufferAttribute(col, 3));
  const dust = new T.Points(geo, new T.PointsMaterial({ size: 3, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0, depthWrite: false }));
  dust.frustumCulled = false; sc.add(dust);
  const sound = createRotorAudio(w.audio);

  const ui = document.createElement('div'); ui.id = 'intro';
  ui.innerHTML = `<div class="veil"></div><div class="locator">WNCORE &nbsp; / &nbsp; 314-010<strong>Relay Station</strong></div><p aria-live="polite"></p><button type="button" aria-label="Skip opening" aria-keyshortcuts="Escape Enter Space">&gt;&gt;</button>`;
  document.body.appendChild(ui); document.body.classList.add('cine');
  const locator = ui.querySelector(".locator"), veil = ui.firstChild, sub = ui.querySelector('p'), started = performance.now();
  let t = 0, said = -1, ended = false, last = started;

  function end() {
    if (ended) return; ended = true;
    ps.scale.set(1, 1, 1); pL.intensity = .8;
    ui.remove(); document.body.classList.remove('cine');
    setWash(0, 0, 1, 0); sound.stop();
    if (ps.material.transparent !== wasTransparent) {
      ps.material.transparent = wasTransparent;
      ps.material.needsUpdate = true;
    }
    ps.material.opacity = 1;
    if (cast) { sc.remove(cast); cast.material.dispose(); }
    sc.remove(shaft,flare); shaft.geometry.dispose(); shaft.material.dispose(); flare.material.dispose();
    beam.material.map.dispose(); beam.material.dispose(); beam.geometry.dispose();
    sc.remove(heli.sprite, heli.shadow, rope, dust, beam, rig.group); heli.dispose(); rig.dispose(); povSky?.dispose();
    if(povSet){sc.remove(povSet.group);povSet.dispose();}
    rope.geometry.dispose(); rope.material.dispose(); ropeTex.dispose(); geo.dispose(); dust.material.dispose();
    cam.userData.sea = false; cam.zoom = 1; cam.updateProjectionMatrix();
    P.x = drop.x; P.z = drop.z; P.vx = P.vz = 0;
    cp.x = drop.x - bias; cp.z = drop.z - bias;
    ps.position.set(drop.x, PH/2, drop.z); psh.position.set(drop.x,.035,drop.z);
    pL.position.set(drop.x,2,drop.z);
    ps.visible = psh.visible = true;
    done();
  }
  const skip = () => { if (performance.now() - started > 350) end(); };
  ui.querySelector('button').addEventListener('click', skip);

  function update() {
    if (ended) return;
    const now = performance.now(), dt = Math.min(.25, (now - last) / 1000); last = now;
    if (!document.hidden) t += dt;
    if (t >= T_END) return end();
    ui.dataset.t = t.toFixed(1);
    const f = flight(t), hx = drop.x + f.x, hz = drop.z + f.z, wsh = washAt(f, t);
    pov = arrivalFrame(t, drop, station, w.calm, f); ui.dataset.shot = pov.phase;
    heli.sprite.visible = !pov.perspective;
    if(!pov.perspective) povSky?.hide();
    const rigFade = doorwayRigOpacity(t);
    rig.group.visible = pov.perspective && rigFade > .001; rig.opacity(rigFade); rig.group.position.set(hx,f.y,hz);
    const far = ease((t - T_LEAVE - 3) / 5), seen = ease(t / 4) * (1 - far);
    heli.update(t, { x: hx, y: f.y, z: hz, pitch: f.pitch, opacity: seen, approach: t < T_CUT, door: doorAt(t), seated: t < T_DOOR });
    const search = 1 - ease((t-19)/7);
    beam.position.set(hx + 1 + search*6, .065, hz - 1 - search*8);
    beam.material.opacity = .46 * seen * (1-ease((t-T_LEAVE)/3));
    beam.visible = t >= 19 && beam.material.opacity > 0;
    shaft.visible=flare.visible=beam.visible;
    flare.position.set(hx+2.15,f.y-2.25,hz-1.54);
    flare.material.opacity=beam.material.opacity*1.8;
    delta.subVectors(flare.position,beam.position);
    shaft.position.lerpVectors(beam.position,flare.position,.5);
    shaft.scale.y=delta.length();
    shaft.quaternion.setFromUnitVectors(axis,delta.normalize());
    shaft.material.uniforms.power.value=beam.material.opacity;
    povSet?.light(flare.position,beam.position,beam.material.opacity);
    setWash(hx, hz, 21, wsh);
    const range = Math.hypot(f.x, f.y - HOVER, f.z);
    const level = lerp(.23 + .14*ease(t/8), Math.max(0, 1-range/38), ease((t-T_CUT+1)/3));
    sound.update(level * (1 - far), wsh, .55 * Math.sin((t-7)*.29)*(1-ease(t/25)) + .65*far);

    // the drifter: unseen, then in the doorway, down the line, a moment to find his feet
    const rx = drop.x, rz = drop.z;
    // Render the descending cutout after the transparent airframe, including its skids.
    const descending = wasTransparent || (t >= T_DOOR && t < T_LAND);
    // r187 enables the OPAQUE shader branch for nontransparent materials.
    // Recompile only on the entry/exit of the rope animation, not each frame.
    if (ps.material.transparent !== descending) {
      ps.material.transparent = descending;
      ps.material.needsUpdate = true;
    }
    const feet = descentPose(t, drop, f), step = feet.step;
    ps.material.opacity = ease((t - T_DOOR) / .45);
    if (t < T_DOOR) { ps.visible = psh.visible = false; pL.intensity = 0; }
    else if (t < T_LAND) {
      const k = feet.k, y = feet.y;
      const size = .72 + .28 * ease(step * .55 + k);
      ps.scale.set(size, size, 1);
      ps.visible = true; psh.visible = k > .6; pL.intensity = .8;
      const frames = FR.sliding[0]; ps.material.map = frames[t < T_ROPE ? 0 : Math.floor(t * 8) % frames.length];
      ps.position.set(feet.x, PH * size / 2 + y, feet.z);
      pL.position.copy(ps.position);
    } else {
      ps.visible = psh.visible = true; pL.intensity = .8;
      const settle = t - T_LAND, crouch = settle < .9 ? Math.sin(Math.PI * settle / .9) * .2 : 0;
      const idle = FR.idle[t < T_LEAVE ? 1 : 0]; ps.material.map = idle[Math.floor(t * 4) % idle.length];
      ps.scale.set(1 + crouch * .4, 1 - crouch, 1); ps.position.set(rx, PH * (1 - crouch) / 2, rz);
    }
    if (pov.perspective) ps.visible = psh.visible = false;
    // Keep the landing light's cast distinct from the contact patch until lift-off.
    const light = 1 - ease((t - T_LEAVE) / 3);
    if (cast) {
      cast.visible = !pov.perspective && t > T_ROPE && light > 0;
      cast.material.map = ps.material.map;
      const grounded = ease((t - T_ROPE) / (T_LAND - T_ROPE));
      cast.material.opacity = .72 * grounded * light;
      cast.rotation.y = Math.atan2(flare.position.x-rx, flare.position.z-rz);
      cast.scale.z = 1.86 - grounded * .74;
      cast.position.set(rx, .075, rz);
    }
    ps.material.emissiveMap = ps.material.map;
    rope.visible = t > T_ROPE - .6 && t < T_LAND + 1.4;
    if (rope.visible) {
      const top = f.y - .9;
      const bottom = t < T_ROPE ? top * (T_ROPE - t) / .6 : Math.max(0, (t - T_LAND - .6) * 8);
      const len = Math.max(.01, top - bottom), dx = f.x - .4, dz = f.z + .4;
      rope.position.set(rx + dx / 2, bottom + len / 2, rz + dz / 2);
      delta.set(dx,len,dz);
      rope.scale.y = delta.length();
      rope.quaternion.setFromUnitVectors(axis, delta.normalize());
    }

    const burst = Math.min(1, wsh);
    dust.material.opacity = burst * .75;
    bits.forEach((b, i) => {
      const q = (b.r + t * b.v * .55) % 1, r = .8 + q * 9, a = b.a + q * .7;
      pos.set([hx + Math.cos(a) * r, .12 + Math.sin(q * Math.PI) * b.h * (i % 4 ? .8 : 1.7), hz + Math.sin(a) * r], i * 3);
    });
    geo.attributes.position.needsUpdate = true;
    for (const m of MIST) { // the existing mist banks are shoved aside and thinned under the rotor
      const dx = m.s.position.x - hx, dz = m.s.position.z - hz, d = Math.hypot(dx, dz) || 1, k = Math.max(0, 1 - d / 22) * wsh;
      if (k > 0) { m.x += dx / d * k * dt * 9; m.z += dz / d * k * dt * 9; m.s.material.opacity *= 1 - .75 * Math.min(1, k); }
    }

    // camera: high over the tower in the fog, down to the drop, then a last look from the drifter to the station
    const tall = innerWidth < innerHeight;
    const survey = ease((t - T_CUT) / 10), toDrop = ease((t - 17) / 9), look = ease((t - T_LEAVE - 3.5) / 3) * (1 - ease((t - T_END + 2.2) / 2.2));
    const sx = lerp(station.x + 4*survey, drop.x, toDrop), sz = lerp(station.z + 6*survey, drop.z, toDrop);
    const lift = t < T_LAND ? 5.4 : lerp(5.4, 2.4, ease((t - T_LAND) / 3));
    const settle = ease((t - T_END + 2.2) / 2.2); // meet the follow camera exactly
    cp.x = lerp(lerp(sx - lift, lerp(drop.x, station.x, .55) - 4, look), drop.x - bias, settle);
    cp.z = lerp(lerp(sz - lift, lerp(drop.z, station.z, .55) - 4, look), drop.z - bias, settle);
    const close = ease((t-30)/3) * (1-ease((t-35)/4));
    const zoom = .65 + .23*survey + .21*ease((t-24)/4) + .46*close - .23*ease((t-48)/5);
    cam.zoom = lerp(lerp(zoom*(tall ? .75 : 1), tall ? .6 : .72, look), 1, settle); cam.updateProjectionMatrix();
    sc.fog.density *= 1 + .38 * (1 - settle);

    veil.style.opacity = Math.max(1-ease(t/2),1-ease(Math.abs(t-T_CUT)/.55),pov.veil);
    locator.style.opacity = ease((t-8.6)/1.1)*(1-ease((t-13)/1.3));
    ui.style.setProperty('--bar', (8*(1-settle))+'%');
    let k = -1; for (let i = 0; i < LINES.length; i++) if (t >= LINES[i][0] && t < LINES[i][0] + (LINES[i][2].length > 60 ? 4.4 : 3)) k = i;
    if (k !== said) { said = k; const l = LINES[k]; sub.innerHTML = l ? (l[1] ? '<b>' + l[1] + '</b> ' + l[2] : '<i>' + l[2] + '</i>') : ''; sub.className = l ? 'on' : ''; if (l) sound.squelch(l[1] === null ? .8 : .18); }
  }
  // aim() still runs before this override in main.js, giving the usual
  // follow camera a current-frame target to return to beneath the blink.
  function applyCamera() {
    if (ended || !pov.perspective) return false;
    const a = pov.position, b = pov.target;
    cam.position.set(a.x,a.y,a.z); cam.lookAt(b.x,b.y,b.z);
    povLens.fov = pov.fov; povLens.aspect = Math.max(.2,innerWidth/Math.max(1,innerHeight));
    povLens.updateProjectionMatrix();
    cam.projectionMatrix.copy(povLens.projectionMatrix);
    cam.projectionMatrixInverse.copy(povLens.projectionMatrixInverse);
    cam.userData.sea = true; cam.updateMatrixWorld(true); povSky?.show(cam,t); return true;
  }
  function renderPov() {
    if(ended||!pov.perspective||!povSet)return false;
    povSet.render(sc,[povSky?.object,rig.group,rope,shaft,flare,dust,...(w.weatherMeshes?.()||[])],()=>ren.render(sc,cam));
    return true;
  }
  return { update, skip, applyCamera, renderPov, firstPerson: () => !ended && pov.perspective, inFlight: () => !ended && t < T_CUT, renderApproach: () => heli.renderApproach(t,innerWidth/innerHeight,w.calm) };
}
