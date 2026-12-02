// ===== ARRIVAL — the helicopter drop, staged in the real station world.
// Nothing here is a backdrop: the station, trees, reeds, grass and the drifter are the game's own. The city is another
// map and is never built during this sequence. Drives the camera, the drifter and a local rotor wash, then puts all back.
import { setWash } from '../wind.js';
import { createHelicopter } from './helicopter.js';
import { createRotorAudio } from './rotor_audio.js';

export const LINES = [ // [start s, speaker, line]
  [5.4, 'PILOT', 'That’s your stop. Relay station is just ahead.'],
  [15.6, 'DRIFTER', 'Looks quiet.'],
  [17.8, 'PILOT', 'That’s what they said about the last assignment.'],
  [21.8, 'PILOT', 'I’ve got another assignment to finish. I’ll come back for you once it’s done.'],
  [26.4, 'DRIFTER', 'How long?'],
  [28.4, 'PILOT', 'Depends on the network. Keep the relay operational.'],
  [32, null, '[radio static]'],
  [33.4, 'PILOT', 'Good luck down there.'],
];
export const T_DOOR = 7.5, T_ROPE = 9, T_LAND = 13.5, T_LEAVE = 34.5, T_END = 44;
const HOVER = 9.4;
const ease = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
const lerp = (a, b, k) => a + (b - a) * k;

// pure flight path relative to the drop point (tested with node)
export function flight(t) {
  if (t < T_DOOR) { const k = 1 - Math.pow(1 - Math.min(1, t / T_DOOR), 2.4); return { x: lerp(-25, 0, k), y: lerp(15, HOVER, ease(k)), z: lerp(22, 0, k), pitch: -.12 * (1 - k) + .1 * Math.sin(Math.PI * ease(t / T_DOOR)) }; }
  if (t < T_LEAVE) return { x: Math.sin(t * .7) * .18, y: HOVER + Math.sin(t * 1.3) * .14, z: Math.cos(t * .55) * .14, pitch: Math.sin(t * .9) * .015 };
  const u = t - T_LEAVE, away = Math.max(0, u - 1.4);
  return { x: away * away * .5, y: HOVER + Math.min(u, 3) * 1.5 + away * .5, z: -away * away * .6, pitch: -.14 * ease(away / 2) };
}
export function washAt(f, t) {
  const near = Math.max(0, 1 - Math.hypot(f.x, f.z) / 16), low = Math.max(0, 1 - Math.max(0, f.y - HOVER) / 8);
  const surge = t > T_LEAVE && t < T_LEAVE + 2.5 ? .35 * Math.sin(Math.PI * (t - T_LEAVE) / 2.5) : 0;
  return Math.min(1.25, near * low + surge * near);
}

export function playIntro(w, done) {
  const { T, sc, ren, cam, cp, P, ps, psh, pL, FR, PH, MIST, bias, station } = w;
  const drop = { x: P.x, z: P.z };
  const heli = createHelicopter({ T, ren });
  sc.add(heli.sprite, heli.shadow);
  const rope = new T.Mesh(new T.CylinderGeometry(.035, .035, 1, 4), new T.MeshBasicMaterial({ color: 0x9a907c, fog: true }));
  rope.visible = false; sc.add(rope);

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
  ui.innerHTML = `<div class="veil"></div><p aria-live="polite"></p><button type="button">${'ontouchstart' in window ? 'Tap to skip' : 'Skip ▸ Esc'}</button>`;
  document.body.appendChild(ui); document.body.classList.add('cine');
  const veil = ui.firstChild, sub = ui.querySelector('p'), started = performance.now();
  let t = 0, said = -1, ended = false, last = started;

  function end() {
    if (ended) return; ended = true;
    ps.scale.set(1, 1, 1); pL.intensity = .8;
    ui.remove(); document.body.classList.remove('cine');
    setWash(0, 0, 1, 0); sound.stop();
    sc.remove(heli.sprite, heli.shadow, rope, dust); heli.dispose();
    rope.geometry.dispose(); rope.material.dispose(); geo.dispose(); dust.material.dispose();
    cam.zoom = 1; cam.updateProjectionMatrix();
    P.x = drop.x; P.z = drop.z; P.vx = P.vz = 0;
    cp.x = drop.x - bias; cp.z = drop.z - bias;
    ps.visible = psh.visible = true;
    done();
  }
  const skip = () => { if (performance.now() - started > 350) end(); };
  ui.addEventListener('click', skip);

  function update() {
    if (ended) return;
    const now = performance.now(), dt = Math.min(.25, (now - last) / 1000); last = now;
    if (!document.hidden) t += dt;
    if (t >= T_END) return end();
    ui.dataset.t = t.toFixed(1);
    const f = flight(t), hx = drop.x + f.x, hz = drop.z + f.z, wsh = washAt(f, t);
    const far = ease((t - T_LEAVE - 3) / 5), seen = ease(t / 4) * (1 - far);
    heli.update(t, { x: hx, y: f.y, z: hz, pitch: f.pitch, opacity: seen, door: t > T_DOOR && t < T_LEAVE });
    setWash(hx, hz, 21, wsh);
    sound.update(Math.max(0, 1 - Math.hypot(f.x, f.y - HOVER, f.z) / 38) * (1 - far), wsh);

    // the drifter: unseen, then in the doorway, down the line, a moment to find his feet
    const rx = drop.x, rz = drop.z;
    if (t < T_DOOR) { ps.visible = psh.visible = false; pL.intensity = 0; }
    else if (t < T_LAND) {
      const k = ease((t - T_ROPE) / (T_LAND - T_ROPE)), y = lerp(f.y - 1.8, 0, k);
      ps.visible = true; psh.visible = k > .6; pL.intensity = .8;
      const frames = FR.sliding[0]; ps.material.map = frames[t < T_ROPE ? 0 : Math.floor(t * 8) % frames.length];
      ps.position.set(rx, PH / 2 + Math.max(0, y), rz); pL.position.set(rx, y + 1.4, rz);
    } else {
      ps.visible = psh.visible = true; pL.intensity = .8;
      const settle = t - T_LAND, crouch = settle < .9 ? Math.sin(Math.PI * settle / .9) * .2 : 0;
      const idle = FR.idle[t < T_LEAVE ? 1 : 0]; ps.material.map = idle[Math.floor(t * 4) % idle.length];
      ps.scale.set(1 + crouch * .4, 1 - crouch, 1); ps.position.set(rx, PH * (1 - crouch) / 2, rz);
    }
    rope.visible = t > T_ROPE - .6 && t < T_LAND + 1.4;
    if (rope.visible) { const top = f.y - .9, bottom = t < T_ROPE ? top - (t - T_ROPE + .6) / .6 * top : Math.max(0, (t - T_LAND - .6) * 8); const len = Math.max(.01, top - bottom); rope.scale.y = len; rope.position.set(rx + .12, bottom + len / 2, rz - .12); }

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
    const toDrop = ease((t - 1.5) / 6), look = ease((t - T_LEAVE - 3.5) / 3) * (1 - ease((t - T_END + 2.2) / 2.2));
    const sx = lerp(station.x + 4, drop.x, toDrop), sz = lerp(station.z + 6, drop.z, toDrop);
    const lift = t < T_LAND ? 5.4 : lerp(5.4, 2.4, ease((t - T_LAND) / 3));
    const settle = ease((t - T_END + 2.2) / 2.2); // meet the follow camera exactly
    cp.x = lerp(lerp(sx - lift, lerp(drop.x, station.x, .55) - 4, look), drop.x - bias, settle);
    cp.z = lerp(lerp(sz - lift, lerp(drop.z, station.z, .55) - 4, look), drop.z - bias, settle);
    cam.zoom = lerp(lerp(tall ? .72 : .9, tall ? .6 : .72, look), 1, settle); cam.updateProjectionMatrix();
    sc.fog.density *= 1 + .38 * (1 - settle);

    veil.style.opacity = Math.max(0, 1 - t / 1.6);
    let k = -1; for (let i = 0; i < LINES.length; i++) if (t >= LINES[i][0] && t < LINES[i][0] + (LINES[i][2].length > 60 ? 4.4 : 3)) k = i;
    if (k !== said) { said = k; const l = LINES[k]; sub.innerHTML = l ? (l[1] ? '<b>' + l[1] + '</b> ' + l[2] : '<i>' + l[2] + '</i>') : ''; sub.className = l ? 'on' : ''; if (l) sound.squelch(l[1] === null ? .8 : .18); }
  }
  return { update, skip };
}
