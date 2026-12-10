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
  const shMat = new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false });
  shMat.stencilWrite = true; shMat.stencilWriteMask = 0; shMat.stencilRef = 1; shMat.stencilFunc = T.NotEqualStencilFunc;
  const shMesh = new T.Mesh(new T.PlaneGeometry(WORLD, WORLD).rotateX(-Math.PI / 2), shMat);
  shMesh.position.y = -.025;
  shMesh.renderOrder = -99;
  sc.add(shMesh);
  L.shMesh = shMesh;

  const px = v => (v + HALF) * U;
  let baked = 9, bakedLen = 1, bakedSoft = 0.5, bakedSh = SHADOW, lastBakeT = -999;
  const angDiff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  function blob(x, z, along, across, ang, a0, a1, shCol = SHADOW, soft = 0.5) {
    g.save(); g.translate(px(x), px(z)); g.rotate(ang); g.scale(along * U, across * U);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    const midStop = 0.56 - soft * 0.18;
    const edgeStop = 0.84 - soft * 0.10;
    gr.addColorStop(0, `rgba(${shCol},${a0})`);
    gr.addColorStop(midStop, `rgba(${shCol},${a0 * (0.62 - soft * 0.12)})`);
    gr.addColorStop(edgeStop, `rgba(${shCol},${a0 * 0.18})`);
    gr.addColorStop(1, `rgba(${shCol},${a1})`);
    g.fillStyle = gr; g.fillRect(-1, -1, 2, 2); g.restore();
  }
  function bake(a, lenM = 1, shCol = SHADOW, soft = 0.5, dirStr = 1) {
    baked = a; bakedLen = lenM; bakedSoft = soft; bakedSh = shCol; g.clearRect(0, 0, SZ, SZ);
    const dx = Math.cos(a), dz = Math.sin(a);
    const spread = 1 + soft * 0.22;
    for (const s of SH) {
      const ht = s.ht || 3;
      if (s.rect) {
        // Soft grounded ambient occlusion apron around building footprint (stencil prevents facade bleed)
        blob(s.x + dx * .55 * lenM * dirStr, s.z + dz * .55 * lenM * dirStr, s.rx * 1.28, s.rz * 1.28, 0, Math.min(.52, s.a * .82), 0, shCol, soft);
      } else {
        if (dirStr > 0.02) {
          const len = Math.min(18 * lenM, ht * .74 * lenM), along = Math.max(s.rx * 1.35, len * .78) * spread, across = Math.max(s.rx * .82, .45) * spread;
          blob(s.x + dx * len * .54, s.z + dz * len * .54, along, across, a, Math.min(.86, s.a * 1.28 * dirStr), 0, shCol, soft);
        }
        // Crisp trunk/rock contact shadow anchored at base (stays grounded even across handover)
        blob(s.x, s.z, Math.max(s.rx * .68, .48), Math.max(s.rz * .55, .38), 0, Math.min(.85, s.a * .75), 0, shCol, 0.25);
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
  const haloTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 96; const q = c.getContext('2d');
    const gr = q.createRadialGradient(48, 48, 0, 48, 48, 48);
    gr.addColorStop(0, 'rgba(255,252,240,1)');
    gr.addColorStop(.16, 'rgba(255,235,196,.72)');
    gr.addColorStop(.42, 'rgba(255,204,132,.28)');
    gr.addColorStop(.74, 'rgba(255,180,104,.07)');
    gr.addColorStop(1, 'rgba(255,168,90,0)');
    q.fillStyle = gr; q.fillRect(0, 0, 96, 96);
    return new T.CanvasTexture(c);
  })();
  const poolTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 96; const q = c.getContext('2d');
    const gr = q.createRadialGradient(48, 48, 0, 48, 48, 48);
    gr.addColorStop(0, 'rgba(255,244,218,.95)');
    gr.addColorStop(.28, 'rgba(255,214,148,.62)');
    gr.addColorStop(.60, 'rgba(255,188,108,.22)');
    gr.addColorStop(.86, 'rgba(255,168,88,.05)');
    gr.addColorStop(1, 'rgba(255,156,78,0)');
    q.fillStyle = gr; q.fillRect(0, 0, 96, 96);
    return new T.CanvasTexture(c);
  })();
  const coneTex = (() => {
    const c = document.createElement('canvas'); c.width = 96; c.height = 160; const q = c.getContext('2d');
    const v = q.createLinearGradient(0, 0, 0, 160);
    v.addColorStop(0, 'rgba(255,255,255,0)');
    v.addColorStop(.10, 'rgba(255,250,236,.90)');
    v.addColorStop(.38, 'rgba(255,244,220,.54)');
    v.addColorStop(.74, 'rgba(255,236,204,.18)');
    v.addColorStop(1, 'rgba(255,230,196,0)');
    q.fillStyle = v; q.beginPath(); q.moveTo(40, 0); q.lineTo(56, 0); q.lineTo(94, 160); q.lineTo(2, 160); q.closePath(); q.fill();
    const h = q.createLinearGradient(0, 0, 96, 0);
    h.addColorStop(0, 'rgba(0,0,0,0)'); h.addColorStop(.24, 'rgba(0,0,0,.58)'); h.addColorStop(.5, 'rgba(0,0,0,1)'); h.addColorStop(.76, 'rgba(0,0,0,.58)'); h.addColorStop(1, 'rgba(0,0,0,0)');
    q.globalCompositeOperation = 'destination-in'; q.fillStyle = h; q.fillRect(0, 0, 96, 160);
    return new T.CanvasTexture(c);
  })();
  const poolGeo = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

  const lamps = [];
  for (const l of LT) {
    if (l.dyn) continue;
    const y = l.y || 2.4, I = l.I || 1, halo = mkSprite(haloTex, l.c, 0);
    const size = (l.cone ? 4.4 : 3.6) + I * 1.9;
    halo.position.set(l.x, y, l.z); halo.scale.set(size, size, 1);
    // Volumetric scatter beam under both street lamps AND exterior building/porch lights
    let cone = null;
    if (l.cone || I >= .65) {
      cone = mkSprite(coneTex, l.c, 0);
      cone.center.set(.5, 1);
      cone.position.set(l.x, y + (l.cone ? .05 : .35), l.z);
      const cw = l.cone ? 6.2 : 3.8 + I * 1.2, ch = l.cone ? 6.8 : 4.2 + I * 1.0;
      cone.scale.set(cw, ch, 1);
    }
    // Soft warm ground light pool (X-Z plane after rotateX(-PI/2): scale X and Z!)
    const pool = new T.Mesh(poolGeo, new T.MeshBasicMaterial({ map: poolTex, color: l.c, blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0, fog: false }));
    const ps = (l.cone ? 9.6 : 7.6) * Math.sqrt(I);
    pool.position.set(l.x, .03, l.z); pool.scale.set(ps, 1, ps); pool.renderOrder = -96; pool.frustumCulled = false; grp.add(pool);
    lamps.push({ l, halo, cone, isStreet: !!l.cone, pool, size, ps, I });
  }
  const bHalo = mkSprite(glowTex, 0xff3320, 0); bHalo.position.copy(beaconPos);

  let bakedStr = 1;
  L.update = (t, dt, e) => {
    const W = e.WX, tod = e.tod;
    const a = tod ? tod.shadowAng : (A0 + AMP * Math.sin(t * 2 * Math.PI / PERIOD));
    const lenM = tod ? tod.shadowLenMul : 1;
    const soft = tod ? tod.shadowSoftness : 0.4;
    const dirStr = tod ? tod.shadowStrength : 1;
    const shCol = tod && tod.shadowRGB ? `${tod.shadowRGB[0]},${tod.shadowRGB[1]},${tod.shadowRGB[2]}` : SHADOW;
    L.dir.x = Math.cos(a); L.dir.z = Math.sin(a); L.ang2 = Math.atan2(-L.dir.z, L.dir.x);
    if (tod && tod.lightDir) {
      dl.position.set(tod.lightDir.x * 26, Math.max(8, tod.sunY), tod.lightDir.z * 26);
    } else {
      dl.position.set(-L.dir.x * 26, tod ? tod.sunY : 24, -L.dir.z * 26);
    }
    const moved = angDiff(a, baked) >= 0.052 || Math.abs(lenM - bakedLen) > 0.10 || Math.abs(soft - bakedSoft) > 0.12 || Math.abs(dirStr - bakedStr) > 0.14 || shCol !== bakedSh;
    if (e.vis && moved && (t - lastBakeT >= 0.25 || t < lastBakeT || dt === 0)) {
      bakedStr = dirStr;
      lastBakeT = t;
      bake(a, lenM, shCol, soft, dirStr);
    }
    // Ambient diffuse shadow floor stays softly present even under clouds, and snaps sharp on lightning
    const shade = Math.min(1, .20 + .80 * W.sun * (.25 + .75 * dirStr) + W.flash * .68);
    const shOn = e.vis && e.shadows !== false;
    shMesh.visible = shOn; shMesh.material.opacity = shade; L.shade = shOn ? shade : 1;
    grp.visible = e.vis && e.halos !== false;

    const wf = 1 + .3 * Math.max(0, W.windNow - .8);
    const moodBoost = 1 + .16 * W.wet + .10 * W.cloud;
    const lampK = tod ? tod.lampFactor : 1;
    for (let i = 0; i < LT.length; i++) {
      const l = LT[i], fk = 1 + (.045 * Math.sin(t * 6.1 + i * 1.7) + .03 * Math.sin(t * 15.3 + i * 2.9)) * wf + (Math.random() < .0025 ? -.2 : 0);
      l.fm = (l.fm || 1) + (fk - (l.fm || 1)) * .5;
      if (l.pl && !l.dyn) l.pl.intensity = (l.i0 || 1) * l.fm * moodBoost * lampK;
    }
    if (e.ground) { const k = 1 - .06 * W.wet; e.ground.material.roughness = 1 - .34 * W.wet; e.ground.material.color.setRGB(k * .99, k, k * 1.03); }
    if (e.outer) { const k = 1 - .22 * W.wet; e.outer.material.color.setRGB(.502 * k, .533 * k, .549 * k); }

    if (!e.vis) return;
    const sc2 = W.scatter, cld = W.cloud;
    for (const q of lamps) {
      const f = q.l.fm || 1, sq = Math.sqrt(q.I);
      q.halo.material.opacity = Math.min(.44, (.14 + .16 * sc2 + .05 * cld) * sq * f) * lampK;
      q.halo.scale.setScalar(q.size * (1 + .34 * sc2 + .06 * cld));
      if (q.cone) {
        const baseOp = q.isStreet ? .105 : .045;
        q.cone.material.opacity = Math.min(.28, baseOp * (.60 + 1.40 * sc2 + .22 * cld) * f) * lampK;
      }
      const pMul = 1 + .12 * W.wet + .08 * sc2;
      q.pool.scale.set(q.ps * pMul, 1, q.ps * pMul);
      q.pool.material.opacity = Math.min(.26, (.12 + .06 * W.wet + .05 * sc2 + .03 * cld) * sq * f) * lampK;
    }
    bHalo.material.opacity = (e.bOn ? .19 : .016) * (.45 + 1.45 * sc2) * (.42 + .58 * lampK);
    bHalo.scale.setScalar(15.0 * (1 + .36 * sc2) * (e.bOn ? 1 : .6));
  };
  return L;
}
