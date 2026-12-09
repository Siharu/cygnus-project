// ===== DRIFTER — LIGHTING, VOLUMETRIC CONES & REALISTIC BUILDING/PROP SHADOWS =====
// 1. High-resolution ground shadow map (U=10 px/unit) following the moving moon (and sharpening
//    on lightning strikes): crisp dark indigo-violet contact occlusion at building/tree bases +
//    soft penumbra sweep across the ground.
// 2. Volumetric light scattering: soft light cones & ground pools under street lamps and outside
//    lit station windows/doors, swelling organically in mist and heavy rain (W.scatter).
// 3. Wind-reactive lamp flicker + wet ground bounce boost.

const U = 10, WORLD = 98, HALF = 49;
const A0 = .12, AMP = .5, PERIOD = 720;
const SHADOW = '5,8,18'; // deep indigo-violet shadow ink (ART_DIRECTION.md: never neutral grey)

export function createLighting({ T, sc, SH, LT, glowTex, beaconPos, dl }) {
  const L = { dir: { x: 1, z: 0 }, ang2: 0, shade: 1 };

  // ---- higher-res ground cast-shadow layer with crisp contact AO + soft penumbra ----
  const SZ = WORLD * U, cv = document.createElement('canvas'); cv.width = cv.height = SZ;
  const g = cv.getContext('2d');
  const tex = new T.CanvasTexture(cv); tex.minFilter = tex.magFilter = T.LinearFilter; tex.generateMipmaps = false;
  const shMesh = new T.Mesh(new T.PlaneGeometry(WORLD, WORLD).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
  shMesh.position.y = -.025;
  shMesh.renderOrder = -99;
  sc.add(shMesh);
  L.shMesh = shMesh;

  const px = v => (v + HALF) * U;
  let baked = 9;
  function blob(x, z, along, across, ang, a0, a1) {
    g.save(); g.translate(px(x), px(z)); g.rotate(ang); g.scale(along * U, across * U);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    gr.addColorStop(0, `rgba(${SHADOW},${a0})`);
    gr.addColorStop(.48, `rgba(${SHADOW},${a0 * .58})`);
    gr.addColorStop(.8, `rgba(${SHADOW},${a0 * .2})`);
    gr.addColorStop(1, `rgba(${SHADOW},${a1})`);
    g.fillStyle = gr; g.fillRect(-1, -1, 2, 2); g.restore();
  }
  function bake(a) {
    baked = a; g.clearRect(0, 0, SZ, SZ);
    const dx = Math.cos(a), dz = Math.sin(a);
    for (const s of SH) {
      const ht = s.ht || 3;
      if (s.rect) {
        // Tight grounded ambient occlusion apron right around the building foundation
        blob(s.x + dx * .35, s.z + dz * .35, s.rx * 1.12, s.rz * 1.12, 0, Math.min(.72, s.a * 1.05), 0);
        // Swept cast shadow with widening penumbra softening further from the roofline
        const len = Math.min(20, ht * .82), steps = 18;
        const edge = Math.abs(dx) * s.rx + Math.abs(dz) * s.rz;
        for (let i = 0; i <= steps; i++) {
          const f = i / steps, taper = 1 - .32 * f, spread = 1 + .22 * f;
          const al = s.a * .18 * Math.pow(1 - f * .78, 1.25);
          const travel = edge + len * f;
          for (const kk of [1.16 * spread, 1, .84]) {
            g.fillStyle = `rgba(${SHADOW},${al * .52})`;
            const hx = s.rx * taper * kk, hz = s.rz * taper * kk;
            g.fillRect(px(s.x + dx * travel - hx), px(s.z + dz * travel - hz), hx * 2 * U, hz * 2 * U);
          }
        }
      } else {
        const len = Math.min(17, ht * .74), along = Math.max(s.rx * 1.35, len * .78), across = Math.max(s.rx * .82, .45);
        blob(s.x + dx * len * .54, s.z + dz * len * .54, along, across, a, Math.min(.88, s.a * 1.3), 0);
        // Crisp trunk/rock contact shadow anchored at base
        blob(s.x, s.z, Math.max(s.rx * .68, .48), Math.max(s.rz * .55, .38), 0, Math.min(.85, s.a * .75), 0);
      }
    }
    tex.needsUpdate = true;
  }
  bake(A0);

  // ---- volumetric light: halos, multi-layered scatter cones & warm ground light pools ----
  const grp = new T.Group(); sc.add(grp);
  L.grp = grp;
  const mkSprite = (map, color, op) => {
    const s = new T.Sprite(new T.SpriteMaterial({ map, color, blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: op, fog: false }));
    s.frustumCulled = false; grp.add(s); return s;
  };
  const coneTex = (() => {
    const c = document.createElement('canvas'); c.width = 96; c.height = 160; const q = c.getContext('2d');
    const v = q.createLinearGradient(0, 0, 0, 160);
    v.addColorStop(0, 'rgba(255,255,255,0)');
    v.addColorStop(.12, 'rgba(255,252,242,.82)');
    v.addColorStop(.42, 'rgba(255,248,232,.44)');
    v.addColorStop(.78, 'rgba(255,244,224,.14)');
    v.addColorStop(1, 'rgba(255,240,220,0)');
    q.fillStyle = v; q.beginPath(); q.moveTo(41, 0); q.lineTo(55, 0); q.lineTo(92, 160); q.lineTo(4, 160); q.closePath(); q.fill();
    const h = q.createLinearGradient(0, 0, 96, 0);
    h.addColorStop(0, 'rgba(0,0,0,0)'); h.addColorStop(.28, 'rgba(0,0,0,.55)'); h.addColorStop(.5, 'rgba(0,0,0,1)'); h.addColorStop(.72, 'rgba(0,0,0,.55)'); h.addColorStop(1, 'rgba(0,0,0,0)');
    q.globalCompositeOperation = 'destination-in'; q.fillStyle = h; q.fillRect(0, 0, 96, 160);
    return new T.CanvasTexture(c);
  })();
  const poolGeo = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

  const lamps = [];
  for (const l of LT) {
    if (l.dyn) continue;
    const y = l.y || 2.4, I = l.I || 1, halo = mkSprite(glowTex, l.c, 0);
    const size = 3.2 + I * 2.0;
    halo.position.set(l.x, y, l.z); halo.scale.set(size, size, 1);
    // Volumetric scatter beam under both street lamps AND bright exterior building/porch lights
    let cone = null;
    if (l.cone || I >= .65) {
      cone = mkSprite(coneTex, l.c, 0);
      cone.center.set(.5, 1);
      cone.position.set(l.x, y + (l.cone ? 0 : .35), l.z);
      const cw = l.cone ? 5.2 : 3.4 + I * 1.1, ch = l.cone ? 6.2 : 3.8 + I * .9;
      cone.scale.set(cw, ch, 1);
    }
    // Soft warm ground light pool that swells on damp nights and in fog
    const pool = new T.Mesh(poolGeo, new T.MeshBasicMaterial({ map: glowTex, color: l.c, blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0, fog: false }));
    const ps = (l.cone ? 6.8 : 4.6) * Math.sqrt(I);
    pool.position.set(l.x, .03, l.z); pool.scale.set(ps, ps, 1); pool.renderOrder = -96; pool.frustumCulled = false; grp.add(pool);
    lamps.push({ l, halo, cone, isStreet: !!l.cone, pool, size, I });
  }
  const bHalo = mkSprite(glowTex, 0xff3320, 0); bHalo.position.copy(beaconPos);

  L.update = (t, dt, e) => {
    const W = e.WX;
    const a = A0 + AMP * Math.sin(t * 2 * Math.PI / PERIOD);
    L.dir.x = Math.cos(a); L.dir.z = Math.sin(a); L.ang2 = Math.atan2(-L.dir.z, L.dir.x);
    dl.position.set(-L.dir.x * 26, 24, -L.dir.z * 26);
    if (e.vis && Math.abs(a - baked) > .04) bake(a);
    // Ambient diffuse shadow floor stays softly present even under clouds, and snaps sharp on lightning
    const shade = Math.min(1, .20 + .80 * W.sun + W.flash * .68);
    const shOn = e.vis && e.shadows !== false;
    shMesh.visible = shOn; shMesh.material.opacity = shade; L.shade = shOn ? shade : 1;
    grp.visible = e.vis && e.halos !== false;

    const wf = 1 + .3 * Math.max(0, W.windNow - .8);
    for (let i = 0; i < LT.length; i++) {
      const l = LT[i], fk = 1 + (.05 * Math.sin(t * 6.1 + i * 1.7) + .035 * Math.sin(t * 15.3 + i * 2.9)) * wf + (Math.random() < .003 ? -.22 : 0);
      l.fm = (l.fm || 1) + (fk - (l.fm || 1)) * .5;
      if (l.pl && !l.dyn) l.pl.intensity = (l.i0 || 1) * l.fm * (1 + .32 * W.wet);
    }
    if (e.ground) { const k = 1 - .12 * W.wet; e.ground.material.roughness = 1 - .32 * W.wet; e.ground.material.color.setRGB(k * .98, k, k * 1.04); }
    if (e.outer) { const k = 1 - .3 * W.wet; e.outer.material.color.setRGB(.502 * k, .533 * k, .549 * k); }

    if (!e.vis) return;
    const sc2 = W.scatter;
    for (const q of lamps) {
      const f = q.l.fm || 1;
      q.halo.material.opacity = .135 * Math.sqrt(q.I) * (.48 + 1.85 * sc2) * f;
      q.halo.scale.setScalar(q.size * (1 + .46 * sc2));
      if (q.cone) {
        const baseOp = q.isStreet ? .085 : .042;
        q.cone.material.opacity = baseOp * (.52 + 2.15 * sc2) * f;
      }
      q.pool.material.opacity = .09 * Math.sqrt(q.I) * (1 + .55 * W.wet + .35 * sc2) * f;
    }
    bHalo.material.opacity = (e.bOn ? .17 : .014) * (.38 + 1.65 * sc2);
    bHalo.scale.setScalar(14.5 * (1 + .42 * sc2) * (e.bOn ? 1 : .6));
  };
  return L;
}
