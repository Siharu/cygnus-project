// Live 3D companion bodies (Shu.glb, Bimo.glb): rigged, six clips each.
// The behaviour code (companion.js, bimo.js) is unchanged; it hands this rig a state every frame and the rig
// draws it in place of the 2D sprite frames.
//
//   lighting  Lambert materials (the drifter's material type) so lamps and ambient light reach them; every frame the
//             drifter material's colour and emissive tint are copied in, so night, rooms and lamps grade them the same.
//   shadows   the soft ground blob stays (the behaviour code moves it); the cast shadow is the animated body itself,
//             flattened onto the ground along the drifter's shadow angle, with the same opacity and the same stencil
//             trick so overlapping parts do not double-darken. Off indoors, like the drifter's.
//
// Opt out with ?sprites (or ?v1) in the URL: the v2 Blender sprite frames come back.

export const USE_3D = typeof location === 'undefined' || !/[?&](?:sprites|v1)(?:[=&]|$)/.test(location.search);

const SHADOW_RGB = 0x040712;
const FADE = 0.22;   // seconds of cross-fade between clips

export function loadGLB(T, url) {
  const Loader = T.GLTFLoader || (typeof THREE !== 'undefined' && THREE.GLTFLoader);
  if (!Loader) return Promise.reject(new Error('GLTFLoader missing (lib/GLTFLoader.js)'));
  return new Promise((res, rej) => new Loader().load(url, res, undefined, e => rej(e instanceof Error ? e : new Error('glb ' + url))));
}

// a stand-in frame set so the sprite behaviour code can keep indexing rows while nothing is drawn from it
export function stubFrames() {
  const f = { tex: null, w: 96, h: 96, bx: 48, by: 96, boxH: 80 };
  const eight = () => Array.from({ length: 8 }, () => f);
  const dirs = Array.from({ length: 8 }, eight);
  return { stub: true, walk: dirs, run: dirs, row: new Proxy({}, { get: () => eight() }) };
}

// height: standing height in world units. speeds: clip -> ground speed at timeScale 1 (for foot sync)
export function createRig({ T, sc, gltf, height, pmat, speeds = {} }) {
  const model = gltf.scene;
  const root = new T.Group();
  root.add(model);
  root.visible = false;

  // feet on the ground, centred, scaled to the wanted height
  model.updateMatrixWorld(true);
  const box = new T.Box3().setFromObject(model);
  const size = box.getSize(new T.Vector3());
  const s = height / Math.max(1e-4, size.y);
  model.scale.setScalar(s);
  model.position.set(-(box.min.x + box.max.x) / 2 * s, -box.min.y * s, -(box.min.z + box.max.z) / 2 * s);

  // materials: glTF PBR -> Lambert, keeping texture and base colour
  const tints = [];
  const skinned = [];
  model.traverse(o => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    o.renderOrder = 2;
    const conv = m => {
      const l = new T.MeshLambertMaterial({
        map: m.map || null, color: m.color ? m.color.clone() : new T.Color(1, 1, 1),
        emissive: 0x1c1814, emissiveIntensity: 0.55, skinning: !!o.isSkinnedMesh,
        // the coat colours and markings live in the vertex colours; the fur texture is a near-white detail map
        vertexColors: !!(o.geometry && o.geometry.attributes.color),
        transparent: !!m.transparent, opacity: m.opacity ?? 1, alphaTest: m.alphaTest || 0,
        side: T.DoubleSide, fog: false,   // double-sided: the puddle reflection mirrors the body
      });
      if (l.map) l.map.encoding = T.sRGBEncoding;
      l.stencilWrite = true; l.stencilRef = 1; l.stencilZPass = T.ReplaceStencilOp;   // the cast shadow skips the body
      tints.push({ m: l, base: l.color.clone() });
      return l;
    };
    o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
    if (o.isSkinnedMesh) skinned.push(o);
  });

  // cast shadow: the same skinned geometry and skeleton, flattened by a projection matrix every frame
  const shMat = new T.MeshBasicMaterial({ color: SHADOW_RGB, transparent: true, opacity: 0, depthWrite: false, fog: true, skinning: true });
  shMat.stencilWrite = true; shMat.stencilRef = 1; shMat.stencilFunc = T.NotEqualStencilFunc; shMat.stencilZPass = T.ReplaceStencilOp;
  const castG = new T.Group();   // one switch for every cast piece (the puddle reflection hides it)
  castG.visible = false;
  // one flattened copy of the body per light: [0] sun/moon, [1..3] nearby lamps
  const layer = mat => {
    const grp = new T.Group(); grp.visible = false; castG.add(grp);
    const meshes = skinned.map(o => {
      const m = new T.SkinnedMesh(o.geometry, mat);
      m.bind(o.skeleton, o.bindMatrix);
      // matrices are written by hand below: the flattening matrix cannot be inverted, which r128's own
      // SkinnedMesh.updateMatrixWorld would try to do for its bind inverse
      m.matrixAutoUpdate = false;
      m.updateMatrixWorld = () => {};
      m.frustumCulled = false;
      m.renderOrder = 1;
      grp.add(m);
      return { m, src: o };
    });
    return { grp, mat, meshes };
  };
  const layers = [shMat, shMat.clone(), shMat.clone(), shMat.clone()].map(layer);
  sc.add(root, castG);

  // animation: one action per clip, matched by lower-case name
  const mixer = new T.AnimationMixer(model);
  const act = {};
  for (const c of gltf.animations) act[c.name.toLowerCase()] = mixer.clipAction(c);
  let cur = null, curName = '';
  function play(name, once) {
    name = name.toLowerCase();
    if (!act[name]) name = 'idle';
    if (name === curName) return cur;
    const a = act[name];
    if (!a) return null;
    a.reset();
    a.setLoop(once ? T.LoopOnce : T.LoopRepeat, Infinity);
    a.clampWhenFinished = !!once;
    a.play();
    if (cur) cur.crossFadeTo(a, FADE, false);
    cur = a; curName = name;
    return a;
  }
  play('idle');

  const P = new T.Matrix4();
  let yaw = 0;

  // st: { x, z, y (ground), face (world yaw; 0 = +z), clip, once, speed (ground speed), K (size), appear 0..1,
  //       castOpacity, shadowAng, shadowLen, indoors }
  function update(dt, st) {
    root.visible = true;
    const a = play(st.clip, st.once);
    if (a) {
      const ref = speeds[curName];
      a.timeScale = ref && st.speed > 0.05 ? Math.max(0.55, Math.min(1.8, st.speed / ref)) : 1;
    }
    mixer.update(dt);

    // turn toward the facing yaw (shortest way), quick but not instant
    let d = st.face - yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    yaw += d * Math.min(1, dt * 10);
    root.position.set(st.x, st.y, st.z);
    root.rotation.y = yaw;
    root.scale.setScalar(st.K);

    if (pmat) for (const t of tints) {
      t.m.color.copy(t.base).multiply(pmat.color);
      t.m.emissive.copy(pmat.emissive);
      t.m.emissiveIntensity = pmat.emissiveIntensity;
    }

    const ap = st.appear ?? 1, g = st.y;
    const lights = [{ op: (st.castOpacity || 0) * ap, ang: st.shadowAng ?? 0, L: 1.25 * (st.shadowLen ?? 1) }];
    if (!st.indoors && st.lampCasts) for (const l of st.lampCasts(st.x, st.z)) lights.push({ op: l.op * ap, ang: l.ang, L: l.L });
    let any = false;
    root.updateMatrixWorld(true);
    layers.forEach((ly, i) => {
      const l = lights[i];
      // a near-invisible shadow is skipped: it would still claim the stencil and mask a stronger one
      const on = !!l && !st.indoors && l.op > 0.025;
      ly.grp.visible = on;
      if (!on) return;
      any = true;
      ly.mat.opacity = l.op;
      // world (x, y, z) -> (x + u.x * L * (y - g), ground, z + u.z * L * (y - g)): a sun/lamp-cast silhouette
      const ux = Math.cos(l.ang) * l.L, uz = -Math.sin(l.ang) * l.L;
      P.set(1, ux, 0, -ux * g,
            0, 0, 0, g + 0.042 + i * 0.001,
            0, uz, 1, -uz * g,
            0, 0, 0, 1);
      // skinning lands in the body's local space (its bind inverse), then P x body-world flattens it
      for (const c of ly.meshes) { c.m.matrixWorld.multiplyMatrices(P, c.src.matrixWorld); c.m.bindMatrixInverse.copy(c.src.bindMatrixInverse); }
    });
    castG.visible = any;
  }

  function hide() { root.visible = false; castG.visible = false; }

  return { update, hide, root, castG, get clip() { return curName; }, clips: Object.keys(act) };
}

// screen direction 0..7 (the sprite code's dirOf: 0 = up the screen, 2 = right, 4 = down) -> world yaw (0 = +z)
export function yawOfDir(dir) {
  const a = dir * Math.PI / 4, sx = Math.sin(a), sy = Math.cos(a);
  const dx = (sx - sy / 0.577) / 2, dz = (-sy / 0.577 - sx) / 2;
  return Math.atan2(dx, dz);
}
