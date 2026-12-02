// ===== HELICOPTER — a plain utility airframe built from boxes, rendered small and shown as a pixel sprite.
// Drawn from the game's own isometric angle, so the main rotor sweeps a flat disc about the vertical axis.
const PX = 256, SPAN = 20, SIZE = 1.35; // texture pixels and world units across

export function createHelicopter({ T, ren }) {
  const scene = new T.Scene(), body = new T.Group(); scene.add(body); body.scale.setScalar(SIZE);
  const cam = new T.OrthographicCamera(-SPAN / 2, SPAN / 2, SPAN / 2, -SPAN / 2, .1, 100); cam.position.set(20, 20, 20); cam.lookAt(0, 0, 0);
  scene.add(new T.HemisphereLight(0x8aa4b8, 0x141a18, .95)); const key = new T.DirectionalLight(0xb8c8d8, .55); key.position.set(-4, 10, 6); scene.add(key);
  const mat = c => new T.MeshLambertMaterial({ color: c });
  const hull = mat(0x56604e), dark = mat(0x1b201f), glass = mat(0x2e464e), trim = mat(0x8a7440), inside = new T.MeshBasicMaterial({ color: 0x120d08 });
  const add = (geo, m, x, y, z, parent = body) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };
  const box = (a, b, c, m, x, y, z, p) => add(new T.BoxGeometry(a, b, c), m, x, y, z, p);
  // nose toward +x
  const cabin = add(new T.SphereGeometry(1, 10, 7), hull, .25, 0, 0); cabin.scale.set(2.1, 1.05, 1.05);
  const nose = add(new T.SphereGeometry(1, 8, 6), glass, 1.55, .12, 0); nose.scale.set(1.02, .76, .88);
  box(2.1, .5, 1.1, dark, -.35, .98, 0);                       // engine housing
  const boom = add(new T.CylinderGeometry(.13, .38, 3.9, 6), hull, -3.25, .28, 0); boom.rotation.z = Math.PI / 2;
  box(.55, 1.5, .12, hull, -5.1, .88, 0).rotation.z = .35;     // fin
  box(.55, .09, 1.7, hull, -4.4, .3, 0);                       // stabiliser
  for (const z of [1.03, -1.03]) { box(1.15, 1.05, .08, inside, -.15, -.02, z); box(.55, .4, .08, glass, .82, .25, z * .96); box(2.8, .1, .06, trim, -.2, -.5, z * .94); }
  for (const z of [.95, -.95]) { box(3.5, .12, .14, dark, .2, -1.55, z); box(.11, .75, .11, dark, 1.05, -1.15, z * .85); box(.11, .75, .11, dark, -.75, -1.15, z * .85); }
  box(.22, .65, .22, dark, -.25, 1.45, 0);                     // mast
  const rotor = new T.Group(); rotor.position.set(-.25, 1.8, 0); body.add(rotor);
  for (let i = 0; i < 2; i++) box(9.2, .06, .3, dark, 0, 0, 0, rotor).rotation.y = i * Math.PI / 2;
  const ghost = new T.Group(); ghost.position.copy(rotor.position); body.add(ghost); // trailing smear of the blades
  const smear = new T.MeshBasicMaterial({ color: 0x9aa8a8, transparent: true, opacity: .22, depthWrite: false, side: T.DoubleSide });
  for (let i = 0; i < 4; i++) { const s = add(new T.RingGeometry(.4, 4.6, 10, 1, i * Math.PI / 2, .55), smear, 0, -.02, 0, ghost); s.rotation.x = -Math.PI / 2; }
  const disc = add(new T.CircleGeometry(4.6, 28), new T.MeshBasicMaterial({ color: 0x8c9a9c, transparent: true, opacity: .14, depthWrite: false, side: T.DoubleSide }), -.25, 1.77, 0); disc.rotation.x = -Math.PI / 2;
  const tail = new T.Group(); tail.position.set(-5.22, .9, .22); body.add(tail); // spins in the side plane, about z
  box(1.7, .13, .05, dark, 0, 0, 0, tail); box(.13, 1.7, .05, dark, 0, 0, 0, tail);
  add(new T.CircleGeometry(.88, 16), new T.MeshBasicMaterial({ color: 0x8c9a9c, transparent: true, opacity: .14, depthWrite: false, side: T.DoubleSide }), -5.22, .9, .2);
  const lamp = box(.14, .14, .14, new T.MeshBasicMaterial({ color: 0xb8402c }), -5.35, 1.7, 0);
  const cabinLamp = box(.5, .12, .06, new T.MeshBasicMaterial({ color: 0xc89650 }), -.15, .3, 1.09);

  const rt = new T.WebGLRenderTarget(PX, PX, { magFilter: T.NearestFilter, minFilter: T.NearestFilter });
  const sprite = new T.Sprite(new T.SpriteMaterial({ map: rt.texture, transparent: true, depthWrite: false, depthTest: false, fog: false }));
  sprite.scale.set(SPAN, SPAN, 1); sprite.renderOrder = 1.5; sprite.frustumCulled = false; // behind the drifter and his line
  const shadow = new T.Mesh(new T.CircleGeometry(2.2, 20).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0x010306, transparent: true, opacity: 0, depthWrite: false }));
  const clear = new T.Color();

  return {
    sprite, shadow,
    update(t, s) {
      body.rotation.set(0, .62, s.pitch, 'YXZ'); body.position.y = -.4;
      rotor.rotation.y = t * 23; ghost.rotation.y = t * 23 - .35; tail.rotation.z = t * 41;
      lamp.visible = t % 1.3 < .16; cabinLamp.visible = !!s.door;
      const target = ren.getRenderTarget(), alpha = ren.getClearAlpha(); clear.copy(ren.getClearColor(clear));
      ren.setRenderTarget(rt); ren.setClearColor(0x000000, 0); ren.clear(); ren.render(scene, cam);
      ren.setRenderTarget(target); ren.setClearColor(clear, alpha);
      sprite.position.set(s.x, s.y, s.z); sprite.material.opacity = s.opacity;
      const haze = .55 + .45 * s.opacity; sprite.material.color.setRGB(haze * .96, haze, haze * 1.04);
      shadow.position.set(s.x, .05, s.z); shadow.material.opacity = .34 * s.opacity * Math.max(0, 1 - s.y / 16);
    },
    dispose() {
      scene.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
      rt.dispose(); sprite.material.dispose(); shadow.geometry.dispose(); shadow.material.dispose();
    },
  };
}
