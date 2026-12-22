import { moisture } from './moisture.js';

// One contact per existing animation beat. Hard surfaces only take wet marks.
export function imprint(surface, water) {
  const base = { earth: .28, sand: .36, gravel: .19, grass: .09 }[surface] ?? 0;
  return base + .26 * water;
}

export function createFootfalls(T, scene) {
  const pool = [], site = {};
  let cursor = 0, side = 1, texture, geometry;
  function makePrint() {
    if (!texture) {
      const canvas = document.createElement('canvas');
      canvas.width = 16;
      canvas.height = 32;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = 'white';
      for (const [y, width] of [[2,8],[6,12],[10,14],[14,12],[18,10],[24,10],[28,8]]) {
        ctx.fillRect(8-width/2, y, width/2-1, 3);
        ctx.fillRect(9, y, width/2-1, 3);
      }
      texture = new T.CanvasTexture(canvas);
      geometry = new T.PlaneGeometry(.2, .4).rotateX(-Math.PI/2);
    }
    const mesh = new T.Mesh(geometry, new T.MeshBasicMaterial({
      map: texture, color: 0x100f0c, transparent: true, depthWrite: false
    }));
    scene.add(mesh);
    return mesh;
  }
  function contact(p, map, room, zone, surface, run, sneak, env, sound) {
    const indoor = room >= 0;
    const water = indoor ? 0 : map === 5 ? 1 : moisture.sample(map, env, p.x, p.z, site).wetness;
    sound.footstep(run, sneak, { surface, indoor, wet: water > .45 });
    const speed = Math.hypot(p.vx, p.vz);
    if (indoor || speed < .1 || surface === 'board' || map === 3) return;
    side *= -1;
    const strength = imprint(surface, water) * (sneak ? .65 : run ? 1.12 : 1);
    if (strength < .06) return;
    const x = p.x + side*.11*p.vz/speed, z = p.z - side*.11*p.vx/speed;
    const mark = pool[cursor] ?? (pool[cursor] = makePrint());
    cursor = (cursor+1)%18;
    const height = (a,b) => zone?.elev?.(a,b) ?? 0;
    mark.position.set(x, height(x,z)+.023, z);
    // Align the sole to the local incline before turning it along travel.
    mark.rotation.set(-Math.atan((height(x,z+.1)-height(x,z-.1))*5), 0,
      Math.atan((height(x+.1,z)-height(x-.1,z))*5), 'ZXY');
    mark.rotateY(Math.atan2(-p.vx,-p.vz));
    Object.assign(mark.userData, { map, strength, age: 0, life: 3 + water*5 });
    mark.material.opacity = strength;
    mark.visible = true;
  }
  function update(dt, map, room) {
    for (const mark of pool) {
      if (!mark.visible) continue;
      const m = mark.userData;
      m.age += dt;
      mark.visible = map === m.map && room < 0 && m.age < m.life;
      mark.material.opacity = m.strength * Math.max(0, 1-m.age/m.life);
    }
  }
  return { contact, update };
}
