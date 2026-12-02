// ===== HELICOPTER — a plain utility airframe painted like the station's weathered
// sheet metal, then rendered through a pixel pass (limited colour, dither, dark outline) so it sits with the sprite art.
// Drawn from the game's own isometric angle, so the main rotor sweeps a flat disc about the vertical axis.
const PX = 460, SPAN = 20, SIZE = 1.35; // texture pixels and world units across

export function createHelicopter({ T, ren }) {
  const scene = new T.Scene(), body = new T.Group(); scene.add(body); body.scale.setScalar(SIZE);
  const cam = new T.OrthographicCamera(-SPAN / 2, SPAN / 2, SPAN / 2, -SPAN / 2, .1, 100); cam.position.set(20, 20, 20); cam.lookAt(0, 0, 0);
  scene.add(new T.HemisphereLight(0x7f9db4, 0x15150f, 1.05)); const key = new T.DirectionalLight(0xa9c2da, .7); key.position.set(-4, 10, 6); scene.add(key);
  const textures = [];
  // painted metal: base coat, panel seams, rivets, rust runs and grime, from a fixed seed
  function metal(base, rust = 1) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    let n = 7; const r = () => (n = (n * 16807) % 2147483647) / 2147483647;
    g.fillStyle = base; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 900; i++) { g.fillStyle = r() < .55 ? 'rgba(8,10,8,.28)' : 'rgba(150,160,130,.14)'; g.fillRect(r() * 64 | 0, r() * 64 | 0, 1 + r() * 2 | 0, 1); }
    for (let i = 0; i < 26 * rust; i++) { const x = r() * 64 | 0, y = r() * 64 | 0; g.fillStyle = r() < .5 ? '#5a3822' : '#3d2a1d'; g.fillRect(x, y, 1 + r() * 3 | 0, 1 + r() * 2 | 0); g.fillStyle = 'rgba(74,44,26,.45)'; g.fillRect(x, y, 1, 3 + r() * 10 | 0); }
    for (let k = 0; k < 64; k += 21) { g.fillStyle = '#12160f'; g.fillRect(0, k, 64, 1); g.fillRect(k + 7, 0, 1, 64); g.fillStyle = 'rgba(170,178,145,.25)'; g.fillRect(0, k + 1, 64, 1); for (let x = 2; x < 64; x += 5) g.fillRect(x, k + 3, 1, 1); }
    const t = new T.CanvasTexture(c); t.magFilter = t.minFilter = T.NearestFilter; t.wrapS = t.wrapT = T.RepeatWrapping; textures.push(t); return t;
  }
  const mat = (c, o) => new T.MeshLambertMaterial({ color: c, ...o });
  const skin = metal('#444a35'); skin.repeat.set(.75, .75);
  const hull = mat(0xffffff, { map: skin }), panel = mat(0xffffff, { map: metal('#353a2b', 1.6) }), dark = mat(0x151813), glass = mat(0x1d2c30), glint = mat(0x57707a), trim = mat(0x8a6a2c), inside = new T.MeshBasicMaterial({ color: 0x0d0906 });
  const add = (geo, m, x, y, z, parent = body) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };
  const box = (a, b, c, m, x, y, z, p) => add(new T.BoxGeometry(a, b, c), m, x, y, z, p);
  const slab = (points, depth, m) => { // a side profile given thickness, centred on z
    const sh = new T.Shape(points.map(p => new T.Vector2(p[0], p[1])));
    return add(new T.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: .14, bevelSize: .12, bevelSegments: 1 }), m, 0, 0, -depth / 2);
  };
  // nose toward +x
  slab([[-1.55, -.78], [1.45, -.82], [2.35, -.45], [2.5, .02], [1.55, .78], [.7, 1], [-1.15, .98], [-1.85, .55]], 1.55, hull);
  slab([[1.12, -.02], [2.36, -.04], [2.34, .1], [1.55, .72], [1.12, .82]], 1.72, glass);          // windscreen
  for (const z of [.88, -.88]) { box(.07, .86, .05, panel, 1.58, .34, z); box(.5, .06, .05, glint, 1.42, .55, z); }
  slab([[-1.35, .98], [-1.05, 1.48], [.55, 1.5], [1.05, 1]], .95, panel);                         // engine cowling
  for (const x of [-.75, -.45, -.15]) box(.1, .26, 1.18, dark, x, 1.24, 0);                       // intake slats
  box(.4, .28, .28, dark, -1.45, 1.2, .3);                                                        // exhaust
  slab([[-5.35, .28], [-1.6, -.15], [-1.6, .62], [-5.35, .6]], .22, panel);                       // tail boom
  slab([[-5.6, .3], [-4.95, .3], [-5.35, 1.75], [-5.85, 1.75]], .1, hull);                        // fin
  box(.6, .09, 1.7, panel, -4.3, .42, 0);                                                         // stabiliser
  for (const z of [.93, -.93]) {
    box(1.2, 1.12, .05, inside, -.2, -.05, z); box(.07, 1.2, .08, panel, -.84, -.05, z); box(1.15, 1.12, .07, hull, -1.45, -.05, z * 1.04); // open door, slid back
    box(.34, .3, .05, glass, -1.45, .18, z * 1.1); box(.52, .46, .05, glass, .66, .24, z);
    box(3.4, .07, .05, trim, -.1, -.58, z); box(.34, .34, .05, trim, -2.5, .24, z * .3);
  }
  for (const z of [.98, -.98]) { box(3.6, .11, .13, dark, .25, -1.52, z); box(.3, .11, .13, dark, 2.12, -1.42, z).rotation.z = .6; for (const x of [1.1, -.8]) box(.1, .72, .1, dark, x, -1.16, z * .86).rotation.x = z > 0 ? -.22 : .22; }
  box(.22, .65, .22, dark, -.25, 1.45, 0);                     // mast
  // translucent parts must add to the target's alpha, never thin out the solid airframe behind them
  const veil = o => ({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor, ...o });
  const blade = new T.MeshBasicMaterial(veil({ color: 0x151813, opacity: .62 }));
  const rotor = new T.Group(); rotor.position.set(-.25, 1.8, 0); body.add(rotor);
  for (let i = 0; i < 2; i++) box(9.2, .04, .16, blade, 0, 0, 0, rotor).rotation.y = i * Math.PI / 2;
  const ghost = new T.Group(); ghost.position.copy(rotor.position); body.add(ghost); // trailing smear of the blades
  const smear = new T.MeshBasicMaterial(veil({ color: 0x4a544c, opacity: .22, side: T.DoubleSide }));
  for (let i = 0; i < 4; i++) { const s = add(new T.RingGeometry(.4, 4.6, 10, 1, i * Math.PI / 2, .55), smear, 0, -.02, 0, ghost); s.rotation.x = -Math.PI / 2; }
  const disc = add(new T.CircleGeometry(4.6, 28), new T.MeshBasicMaterial(veil({ color: 0x7c8a84, opacity: .1, side: T.DoubleSide })), -.25, 1.77, 0); disc.rotation.x = -Math.PI / 2;
  const tail = new T.Group(); tail.position.set(-5.22, .9, .22); body.add(tail); // spins in the side plane, about z
  box(1.7, .13, .05, dark, 0, 0, 0, tail); box(.13, 1.7, .05, dark, 0, 0, 0, tail);
  add(new T.CircleGeometry(.88, 16), new T.MeshBasicMaterial(veil({ color: 0x59645e, opacity: .13, side: T.DoubleSide })), -5.22, .9, .2);
  const lamp = box(.14, .14, .14, new T.MeshBasicMaterial({ color: 0xb8402c }), -5.35, 1.7, 0);
  const cabinLamp = box(.5, .12, .06, new T.MeshBasicMaterial({ color: 0xc89650 }), -.15, .3, 1.09);

  // warm spill from the open cabin, like the station's lit windows
  const glow = new T.PointLight(0xffb060, .9, 5); glow.position.set(-.2, 0, 1.7); body.add(glow);

  const opts = { magFilter: T.NearestFilter, minFilter: T.NearestFilter };
  const raw = new T.WebGLRenderTarget(PX, PX, opts), rt = new T.WebGLRenderTarget(PX, PX, opts);
  // pixel pass: ordered dither into few colour steps, plus a dark one-pixel outline around solid parts
  const post = new T.Scene(), flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  post.add(new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    uniforms: { map: { value: raw.texture }, px: { value: 1 / PX } }, blending: T.NoBlending,
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `uniform sampler2D map; uniform float px; varying vec2 v;
void main(){
  vec4 c = texture2D(map, v);
  if (c.a > 0. && c.a < .99) { c.rgb /= c.a; } // blades and blur over the empty target come out premultiplied
  vec2 p = mod(floor(gl_FragCoord.xy), 4.);
  float d = fract(dot(p, vec2(.25, .5625))) - .5;
  c.rgb = floor(c.rgb * 22. + .5 + d) / 22.;
  float n = max(max(texture2D(map, v + vec2(px, 0.)).a, texture2D(map, v - vec2(px, 0.)).a), max(texture2D(map, v + vec2(0., px)).a, texture2D(map, v - vec2(0., px)).a));
  if (c.a < .6 && n > .9) c = vec4(.025, .04, .045, .92);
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
      lamp.visible = t % 1.3 < .16; cabinLamp.visible = !!s.door;
      const target = ren.getRenderTarget(), alpha = ren.getClearAlpha(); clear.copy(ren.getClearColor(clear));
      ren.setRenderTarget(raw); ren.setClearColor(0x000000, 0); ren.clear(); ren.render(scene, cam);
      ren.setRenderTarget(rt); ren.clear(); ren.render(post, flat);
      ren.setRenderTarget(target); ren.setClearColor(clear, alpha);
      sprite.position.set(s.x, s.y, s.z); sprite.material.opacity = s.opacity;
      const haze = .5 + .38 * s.opacity; sprite.material.color.setRGB(haze * .94, haze, haze * 1.06); // night air
      shadow.position.set(s.x, .05, s.z); shadow.material.opacity = .34 * s.opacity * Math.max(0, 1 - s.y / 16);
    },
    dispose() {
      scene.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
      post.children[0].geometry.dispose(); post.children[0].material.dispose(); textures.forEach(t => t.dispose());
      raw.dispose(); rt.dispose(); sprite.material.dispose(); shadow.geometry.dispose(); shadow.material.dispose();
    },
  };
}
