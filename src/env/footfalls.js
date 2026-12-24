import { moisture } from './moisture.js';

// One contact per existing animation beat. Hard surfaces only take wet marks.
export function imprint(surface, water) {
  const base = { earth: .28, sand: .36, gravel: .19, grass: .09 }[surface] ?? 0;
  return base + .26 * water;
}

export function createFootfalls(T, scene) {
  const pool = [], site = {};
  let cursor = 0, side = 1, texture, sandTexture, geometry;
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
      // A small asymmetric depression with granular bevel and recessed
      // tread. Preserve the native texel-scale edges; no terrain repaint.
      const sand = document.createElement('canvas');sand.width=16;sand.height=32;
      const ink=sand.getContext('2d');
      for(const [y,w] of [[2,6],[4,10],[6,12],[8,12],[10,12],[12,10],[14,8],[16,8],[18,6],[20,6],[22,8],[24,10],[26,10],[28,8]]){
        const x=8-w/2;
        ink.fillStyle='rgba(188,155,111,.65)';ink.fillRect(x-1,y,w+2,2);
        ink.fillStyle='rgba(65,48,30,.88)';ink.fillRect(x,y,w,2);
        if(y%4===2){ink.fillStyle='rgba(104,77,48,.75)';ink.fillRect(x+1,y,w-2,1);}
      }
      sandTexture=new T.CanvasTexture(sand);
      if(T.NearestFilter!==undefined){sandTexture.magFilter=T.NearestFilter;sandTexture.minFilter=T.NearestFilter;}
      if(T.SRGBColorSpace!==undefined)sandTexture.colorSpace=T.SRGBColorSpace;
      sandTexture.needsUpdate=true;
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
    const condition=!indoor&&zone?.footprintCondition?.(p.x,p.z);
    const water = indoor ? 0 : Math.max(condition?.wetness||0,map === 5 ? 1 : moisture.sample(map, env, p.x, p.z, site).wetness);
    sound.footstep(run, sneak, { surface, indoor, wet: water > .45 });
    const speed = Math.hypot(p.vx, p.vz);
    if (indoor || speed < .1 || surface === 'board' || map === 3 || condition?.submerged) return;
    side *= -1;
    const strength = imprint(surface, water) * (sneak ? .65 : run ? 1.12 : 1);
    if (strength < .06) return;
    const x = p.x + side*.11*p.vz/speed, z = p.z - side*.11*p.vx/speed;
    const contactSite=zone?.footprintCondition?.(x,z);
    if(contactSite?.submerged||contactSite?.surface==='board')return;
    const mark = pool[cursor] ?? (pool[cursor] = makePrint());
    cursor = (cursor+1)%18;
    const height = (a,b) => zone?.elev?.(a,b) ?? 0;
    mark.position.set(x, height(x,z)+.023, z);
    // Align the sole to the local incline before turning it along travel.
    mark.rotation.set(-Math.atan((height(x,z+.1)-height(x,z-.1))*5), 0,
      Math.atan((height(x+.1,z)-height(x-.1,z))*5), 'ZXY');
    mark.rotateY(Math.atan2(-p.vx,-p.vz));
    const sandy=surface==='sand';
    const life=sandy?17+water*5:3+water*5;
    const printMap=sandy?sandTexture:texture;
    if(mark.material.map!==printMap){mark.material.map=printMap;mark.material.needsUpdate=true;}
    mark.material.color?.setHex(sandy?0xffffff:0x100f0c);
    Object.assign(mark.userData, { map, strength, age: 0, life, wash:sandy?(contactSite?.wash||0):0 });
    mark.material.opacity = strength;
    mark.visible = true;
  }
  function update(dt, map, room) {
    for (const mark of pool) {
      if (!mark.visible) continue;
      const m = mark.userData;
      m.age += dt*(1+7*(m.wash||0));
      mark.visible = map === m.map && room < 0 && m.age < m.life;
      mark.material.opacity = m.strength * Math.max(0, 1-m.age/m.life);
    }
  }
  return { contact, update, inspect:()=>pool.filter(m=>m.visible).map(m=>({x:m.position.x,z:m.position.z,...m.userData})) };
}
