// ===== HELICOPTER — a plain utility airframe painted like the station's weathered
// sheet metal, then rendered through a crisp HD-2D pixel pass (224px NearestFilter grid,
// Bayer 4x4 ordered dither, 12-step limited palette, dark #0B0E13 outline & internal creases)
// so it sits directly alongside the station's HD-2D pixel sprites.
const PX = 224, SPAN = 20, SIZE = 1.35; // crisp HD-2D pixel-art target resolution & world units across

export function createHelicopter({ T, ren }) {
  const scene = new T.Scene(), body = new T.Group(); scene.add(body); body.scale.setScalar(SIZE);
  const cam = new T.OrthographicCamera(-SPAN / 2, SPAN / 2, SPAN / 2, -SPAN / 2, .1, 100); cam.position.set(20, 20, 20); cam.lookAt(0, 0, 0);
  scene.add(new T.HemisphereLight(0x88a8c4, 0x161814, 1.15)); const key = new T.DirectionalLight(0xc2d6e8, .85); key.position.set(-4, 10, 6); scene.add(key);
  const rim = new T.DirectionalLight(0xdca478, .32); rim.position.set(8, 3, -6); scene.add(rim);
  const textures = [];
  // painted pixel-art metal: clustered weathering, bold panel seams, rivets, exhaust grime & rust streaks
  function metal(base, rust = 1, stripe = false) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    let n = 7; const r = () => (n = (n * 16807) % 2147483647) / 2147483647;
    g.fillStyle = base; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 420; i++) { g.fillStyle = r() < .55 ? 'rgba(8,11,10,.30)' : 'rgba(175,184,154,.18)'; g.fillRect((r() * 32 | 0) * 2, (r() * 32 | 0) * 2, 2, 2); }
    for (let i = 0; i < 24 * rust; i++) { const x = (r() * 32 | 0) * 2, y = (r() * 32 | 0) * 2; g.fillStyle = r() < .5 ? '#663c22' : '#422c1e'; g.fillRect(x, y, 2 + (r() * 2 | 0) * 2, 2); g.fillStyle = 'rgba(78,44,24,.50)'; g.fillRect(x, y, 2, 4 + (r() * 4 | 0) * 2); }
    for (let k = 0; k < 64; k += 16) { g.fillStyle = '#0c100d'; g.fillRect(0, k, 64, 2); g.fillRect(k + 6, 0, 2, 64); g.fillStyle = 'rgba(186,194,162,.32)'; g.fillRect(0, k + 2, 64, 1); for (let x = 2; x < 64; x += 6) g.fillRect(x, k + 4, 2, 1); }
    if (stripe) { g.fillStyle = '#9a7432'; g.fillRect(0, 44, 64, 4); g.fillStyle = '#0e1210'; g.fillRect(0, 43, 64, 1); g.fillRect(0, 48, 64, 1); }
    const t = new T.CanvasTexture(c); t.magFilter = t.minFilter = T.NearestFilter; t.wrapS = t.wrapT = T.RepeatWrapping; textures.push(t); return t;
  }
  const mat = (c, o) => new T.MeshLambertMaterial({ color: c, flatShading: true, ...o });
  const skin = metal('#4b523b', 1.1, true); skin.repeat.set(.75, .75);
  const hull = mat(0xffffff, { map: skin }), panel = mat(0xffffff, { map: metal('#383e2f', 1.7) }), dark = mat(0x141814), glass = mat(0x223842), glint = mat(0x7ca2b2), trim = mat(0xa07a32), inside = new T.MeshBasicMaterial({ color: 0x0e0a07 });
  const add = (geo, m, x, y, z, parent = body) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };
  const box = (a, b, c, m, x, y, z, p) => add(new T.BoxGeometry(a, b, c), m, x, y, z, p);
  const slab = (points, depth, m) => { // a side profile given thickness, centred on z
    const sh = new T.Shape(points.map(p => new T.Vector2(p[0], p[1])));
    return add(new T.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: .14, bevelSize: .12, bevelSegments: 1 }), m, 0, 0, -depth / 2);
  };
  // nose toward +x
  slab([[-1.55, -.78], [1.45, -.82], [2.35, -.45], [2.5, .02], [1.55, .78], [.7, 1], [-1.15, .98], [-1.85, .55]], 1.55, hull);
  slab([[1.12, -.02], [2.36, -.04], [2.34, .1], [1.55, .72], [1.12, .82]], 1.72, glass);          // windscreen
  for (const z of [.88, -.88]) { box(.08, .88, .06, panel, 1.58, .34, z); box(.55, .09, .06, glint, 1.44, .54, z); box(.26, .06, .06, glint, 1.82, .32, z); }
  slab([[-1.35, .98], [-1.05, 1.48], [.55, 1.5], [1.05, 1]], .95, panel);                         // engine cowling
  for (const x of [-.75, -.45, -.15]) box(.12, .28, 1.20, dark, x, 1.24, 0);                      // intake slats
  box(.42, .30, .30, dark, -1.45, 1.2, .3);                                                       // exhaust
  slab([[-5.35, .28], [-1.6, -.15], [-1.6, .62], [-5.35, .6]], .22, panel);                       // tail boom
  slab([[-5.6, .3], [-4.95, .3], [-5.35, 1.75], [-5.85, 1.75]], .1, hull);                        // fin
  box(.6, .09, 1.7, panel, -4.3, .42, 0);                                                         // stabiliser
  for (const z of [.93, -.93]) {
    box(1.2, 1.12, .05, inside, -.2, -.05, z); box(.08, 1.2, .08, panel, -.84, -.05, z); box(1.15, 1.12, .07, hull, -1.45, -.05, z * 1.04); // open door, slid back
    box(.36, .32, .06, glass, -1.45, .18, z * 1.1); box(.54, .48, .06, glass, .66, .24, z);
    box(.24, .06, .07, glint, .66, .34, z * 1.03);
    box(3.4, .09, .06, trim, -.1, -.58, z); box(.38, .38, .06, trim, -2.5, .24, z * .3);
  }
  for (const z of [.98, -.98]) { box(3.6, .12, .14, dark, .25, -1.52, z); box(.32, .12, .14, dark, 2.12, -1.42, z).rotation.z = .6; for (const x of [1.1, -.8]) box(.11, .72, .11, dark, x, -1.16, z * .86).rotation.x = z > 0 ? -.22 : .22; }
  box(.24, .65, .24, dark, -.25, 1.45, 0);                     // mast
  // translucent parts must add to the target's alpha, never thin out the solid airframe behind them
  const veil = o => ({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor, ...o });
  const blade = new T.MeshBasicMaterial(veil({ color: 0x151813, opacity: .66 }));
  const rotor = new T.Group(); rotor.position.set(-.25, 1.8, 0); body.add(rotor);
  for (let i = 0; i < 2; i++) box(9.2, .05, .18, blade, 0, 0, 0, rotor).rotation.y = i * Math.PI / 2;
  const ghost = new T.Group(); ghost.position.copy(rotor.position); body.add(ghost); // trailing smear of the blades
  const smear = new T.MeshBasicMaterial(veil({ color: 0x525e54, opacity: .24, side: T.DoubleSide }));
  for (let i = 0; i < 4; i++) { const s = add(new T.RingGeometry(.4, 4.6, 10, 1, i * Math.PI / 2, .55), smear, 0, -.02, 0, ghost); s.rotation.x = -Math.PI / 2; }
  const disc = add(new T.CircleGeometry(4.6, 28), new T.MeshBasicMaterial(veil({ color: 0x82908a, opacity: .11, side: T.DoubleSide })), -.25, 1.77, 0); disc.rotation.x = -Math.PI / 2;
  const tail = new T.Group(); tail.position.set(-5.22, .9, .22); body.add(tail); // spins in the side plane, about z
  box(1.7, .14, .06, dark, 0, 0, 0, tail); box(.14, 1.7, .06, dark, 0, 0, 0, tail);
  add(new T.CircleGeometry(.88, 16), new T.MeshBasicMaterial(veil({ color: 0x59645e, opacity: .14, side: T.DoubleSide })), -5.22, .9, .2);
  const lamp = box(.18, .18, .18, new T.MeshBasicMaterial({ color: 0xe04832 }), -5.35, 1.72, 0);
  const navL = box(.12, .12, .12, new T.MeshBasicMaterial({ color: 0xd83828 }), -4.3, .44, .88);
  const navR = box(.12, .12, .12, new T.MeshBasicMaterial({ color: 0x4ca864 }), -4.3, .44, -.88);
  const cabinLamp = box(.54, .14, .07, new T.MeshBasicMaterial({ color: 0xe6ad60 }), -.15, .3, 1.09);

  // warm spill from the open cabin, like the station's lit windows
  const glow = new T.PointLight(0xffb060, 1.05, 5.5); glow.position.set(-.2, 0, 1.7); body.add(glow);

  const opts = { magFilter: T.NearestFilter, minFilter: T.NearestFilter };
  const raw = new T.WebGLRenderTarget(PX, PX, opts), rt = new T.WebGLRenderTarget(PX, PX, opts);
  // HD-2D pixel pass: true 4x4 Bayer ordered dither into 12 colour steps + crisp #0B0E13 silhouette outline & internal crease ink
  const post = new T.Scene(), flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  post.add(new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    uniforms: { map: { value: raw.texture }, px: { value: 1 / PX } }, blending: T.NoBlending,
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `uniform sampler2D map; uniform float px; varying vec2 v;
float bayer4(vec2 p){
  int x = int(mod(p.x, 4.));
  int y = int(mod(p.y, 4.));
  int idx = y * 4 + x;
  if (idx == 0) return 0./16.;  if (idx == 1) return 8./16.;  if (idx == 2) return 2./16.;  if (idx == 3) return 10./16.;
  if (idx == 4) return 12./16.; if (idx == 5) return 4./16.;  if (idx == 6) return 14./16.; if (idx == 7) return 6./16.;
  if (idx == 8) return 3./16.;  if (idx == 9) return 11./16.; if (idx == 10) return 1./16.; if (idx == 11) return 9./16.;
  if (idx == 12) return 15./16.;if (idx == 13) return 7./16.;  if (idx == 14) return 13./16.;
  return 5./16.;
}
void main(){
  vec4 c = texture2D(map, v);
  if (c.a > 0. && c.a < .99) { c.rgb /= c.a; }
  float d = (bayer4(floor(gl_FragCoord.xy)) - .5) * .9;
  c.rgb = floor(c.rgb * 12. + .5 + d) / 12.;
  vec4 sL = texture2D(map, v - vec2(px, 0.)), sR = texture2D(map, v + vec2(px, 0.));
  vec4 sD = texture2D(map, v - vec2(0., px)), sU = texture2D(map, v + vec2(0., px));
  float nA = max(max(sL.a, sR.a), max(sD.a, sU.a));
  // Crisp internal HD-2D crease ink on sharp luminance jumps across solid hull panels
  if (c.a > .85) {
    float l0 = dot(c.rgb, vec3(.3, .59, .11));
    float lMax = max(max(dot(sL.rgb, vec3(.3,.59,.11)), dot(sR.rgb, vec3(.3,.59,.11))),
                     max(dot(sD.rgb, vec3(.3,.59,.11)), dot(sU.rgb, vec3(.3,.59,.11))));
    if (lMax - l0 > .18) c.rgb = mix(c.rgb, vec3(.043, .055, .075), .48);
  }
  // Crisp 1-pixel #0B0E13 outer silhouette outline around solid airframe
  if (c.a < .55 && nA > .85) c = vec4(.043, .055, .075, .96);
  gl_FragColor = c;
}`,
  })));
  const sprite = new T.Sprite(new T.SpriteMaterial({ map: rt.texture, transparent: true, depthWrite: false, depthTest: false, fog: false }));
  sprite.scale.set(SPAN, SPAN, 1); sprite.renderOrder = 1.5; sprite.frustumCulled = false; // behind the drifter and his line
  const shadow = new T.Mesh(new T.CircleGeometry(2.2, 20).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0x010306, transparent: true, opacity: 0, depthWrite: false }));
  const clear = new T.Color();

  return {
    sprite, shadow,
    update(t, s) {
      body.rotation.set(0, .62, s.pitch, 'YXZ'); body.position.y = -.4;
      rotor.rotation.y = t * 23; ghost.rotation.y = t * 23 - .35; tail.rotation.z = t * 41;
      lamp.visible = t % 1.3 < .16; navL.visible = navR.visible = t % 2.1 < .25; cabinLamp.visible = !!s.door;
      const target = ren.getRenderTarget(), alpha = ren.getClearAlpha(); clear.copy(ren.getClearColor(clear));
      ren.setRenderTarget(raw); ren.setClearColor(0x000000, 0); ren.clear(); ren.render(scene, cam);
      ren.setRenderTarget(rt); ren.clear(); ren.render(post, flat);
      ren.setRenderTarget(target); ren.setClearColor(clear, alpha);
      sprite.position.set(s.x, s.y, s.z); sprite.material.opacity = s.opacity;
      const haze = .54 + .38 * s.opacity; sprite.material.color.setRGB(haze * .96, haze, haze * 1.05);
      shadow.position.set(s.x, .05, s.z); shadow.material.opacity = .34 * s.opacity * Math.max(0, 1 - s.y / 16);
    },
    dispose() {
      scene.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
      post.children[0].geometry.dispose(); post.children[0].material.dispose(); textures.forEach(t => t.dispose());
      raw.dispose(); rt.dispose(); sprite.material.dispose(); shadow.geometry.dispose(); shadow.material.dispose();
    },
  };
}
