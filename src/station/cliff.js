// ===== DRIFTER — THE OVERLOOK (between WNCORE Station and the "???" city) =====
// A ledge high over the forest with the city lit in the distance, and a rope down the rock face.
// Two shots, both perspective: on the ledge you look north over the valley; on the rope you look back at the cliff.
//
//   const CLIFF = await buildCliff({ T, sc, IM }, progress)
//   CLIFF.objects  .spawn  .bounds  .amb  .fog  .fogD  .rope   CLIFF.climb: null on the ledge, else { y }
//   CLIFF.grab()            take hold of the rope
//   CLIFF.move(dir, dt)     dir +1 down, -1 up -> 'bottom' | 'top' | null
//   CLIFF.pose(P, pos, tgt) camera for this frame -> azimuth
//   CLIFF.update(t, camPos, fogColor, rain, flash)   CLIFF.setVisible(bool)
import { createSky } from './city_sea.js';
import { CAT } from './city_catalog.js';
import { HEIGHT } from './city_layout.js';
import { retouch, straighten } from './city_shade.js';

const OX = 2000, OZ = 2000;        // far from the station, Silvan (1000,0) and the city (0,1000)
const FLOOR = -55;                 // the valley floor, below the ledge at y = 0
const DEPTH = 24;                  // how far down the rope goes
const CITY = { x: 14, z: -222, rx: 76, rz: 42 };
const ROPE = { x: 4.5, z: 0 };
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const url = p => new URL('../../assets/' + p, import.meta.url).href;
const load = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('overlook asset ' + src.split('/').pop())); i.src = src; });
const riverX = z => -34 + Math.sin(z * .021) * 30 + Math.sin(z * .057 + 2) * 9;
const edgeZ = x => Math.sin(x * .42) * .35 + Math.sin(x * .17 + 1) * .5 - .55 - Math.max(0, Math.abs(x) - 17) * .5; // the lip of the ledge

export async function buildCliff({ T, sc, IM }, progress = () => {}) {
  const R = mulberry(0xC11F), rr = (a, b) => a + R() * (b - a), pick = a => a[R() * a.length | 0];
  progress(.05, 'The road ends in open air…');
  const TREES = ['fol_round_canopy_tree', 'fol_slim_canopy_tree', 'fol_wide_branching_tree', 'fol_young_tree', 'fol_banyan_tree'];
  const PLANTS = ['fol_tall_wild_grass', 'fol_dense_bush', 'fol_fern_clump', 'fol_low_wide_bush', 'grass_tuft', 'rok_01', 'rok_02', 'rok_03', 'rok_04'];
  const TOWN = Object.keys(CAT).filter(k => HEIGHT[k] >= 7);
  const img = {}; let done = 0; const names = [...TREES, ...PLANTS];
  await Promise.all([
    ...names.map(async k => { img[k] = await load(url('game/' + k + '.png')); }),
    ...TOWN.map(async k => { img[k] = straighten(retouch(await load(url('DRIFTER_POI_Asset_Library_v2/Individual_PNGs/SRC-' + k.slice(1).padStart(3, '0') + '_MasterSheetA_Extract.png')), k), k); progress(.1 + .5 * ++done / TOWN.length, 'Something is lit out there…'); }),
  ]);

  const grp = new T.Group(); grp.position.set(OX, 0, OZ); grp.visible = false;
  const tex = (src, near) => { const t = new T.Texture(src); t.magFilter = near ? T.NearestFilter : T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.needsUpdate = true; return t; };
  const canvas = (w, h, paint) => { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h); return c; };

  // ---------- sky ----------
  const u = { uT: { value: 0 }, uFog: { value: new T.Color() }, uRain: { value: 0 }, uFlash: { value: 0 } };
  const sky = createSky(T, u); sky.rotation.set(-.075, Math.PI - .2, 0); grp.add(sky);

  // ---------- the valley floor, river and far water ----------
  const NOISE = `float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}`;
  // distance haze shared by everything below the cliff, so the layers sit in the same air
  const HAZE = `vec3 haze(vec3 c,float d){vec3 air=mix(vec3(.125,.14,.235),vec3(.25,.20,.33),smoothstep(180.,520.,d));return mix(c,air,smoothstep(30.,520.,d)*.9)+uFlash*.12;}`;
  const vs = 'varying vec3 w;varying float d;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;d=length(p.xyz-cameraPosition);gl_Position=projectionMatrix*viewMatrix*p;}';
  const floor = new T.Mesh(new T.PlaneGeometry(1500, 760).rotateX(-Math.PI / 2), new T.ShaderMaterial({
    uniforms: u, vertexShader: vs,
    fragmentShader: `uniform float uT,uFlash;varying vec3 w;varying float d;${NOISE}${HAZE}
void main(){vec2 p=w.xz-vec2(${OX}.,${OZ}.);
 float a=n(p*.11),b=n(p*.42);vec3 c=mix(vec3(.020,.045,.045),vec3(.055,.105,.085),a*.65+b*.35);
 float rx=-34.+sin(p.y*.021)*30.+sin(p.y*.057+2.)*9.;
 float r=smoothstep(7.,4.5,abs(p.x-rx));
 float gl=smoothstep(.62,.95,n(vec2(p.x*.9,p.y*.22-uT*.5)));
 c=mix(c,vec3(.17,.19,.33)+gl*vec3(.34,.30,.42),r);
 float sea=smoothstep(-372.,-386.,p.y+sin(p.x*.03)*9.);
 float g2=smoothstep(.6,.95,n(vec2(p.x*.25+uT*.3,p.y*.9)));
 c=mix(c,vec3(.10,.11,.22)+g2*vec3(.5,.42,.55)*exp(-pow((p.x-60.)*.016,2.)),sea);
 gl_FragColor=vec4(haze(c,d),1.);}`,
  }));
  floor.position.set(0, FLOOR, -370); grp.add(floor);

  // ---------- upright cut-outs below the cliff: forest and town ----------
  const cards = (list, image, tint, lift) => { // list of [x, y, z, w, h, shade]
    const pos = [], uv = [], sh = [], ix = [];
    list.forEach(([x, y, z, w, h, s], i) => { const f = R() < .5;
      pos.push(x - w / 2, y, z, x + w / 2, y, z, x + w / 2, y + h, z, x - w / 2, y + h, z);
      uv.push(f ? 1 : 0, 0, f ? 0 : 1, 0, f ? 0 : 1, 1, f ? 1 : 0, 1); sh.push(s, s, s, s);
      const b = i * 4; ix.push(b, b + 1, b + 2, b, b + 2, b + 3); });
    const g = new T.BufferGeometry(); g.setIndex(ix);
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('shade', new T.Float32BufferAttribute(sh, 1));
    const m = new T.Mesh(g, new T.ShaderMaterial({
      uniforms: { ...u, map: { value: tex(image) }, tint: { value: new T.Color().fromArray(tint) }, lift: { value: lift } },
      vertexShader: 'attribute float shade;varying vec2 q;varying float s,d;void main(){q=uv;s=shade;vec4 p=modelMatrix*vec4(position,1.);d=length(p.xyz-cameraPosition);gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: `uniform sampler2D map;uniform vec3 tint;uniform float lift,uFlash;varying vec2 q;varying float s,d;${HAZE}
void main(){vec4 t=texture2D(map,q);if(t.a<.42)discard;vec3 c=t.rgb*tint*s*(.5+.75*q.y)+vec3(.02,.025,.045)*q.y*lift;gl_FragColor=vec4(haze(c,d),1.);}`,
    }));
    m.frustumCulled = false; grp.add(m);
  };
  const inCity = (x, z, k) => ((x - CITY.x) / (CITY.rx * k)) ** 2 + ((z - CITY.z) / (CITY.rz * k)) ** 2 < 1;
  const woods = TREES.map(() => []);
  for (let z = -6; z > -368; z -= 3.4) {
    const half = 70 + -z * .95;
    for (let x = -half; x < half; x += 4.6) {
      const px = x + rr(-2.2, 2.2), pz = z + rr(-1.7, 1.7);
      if (Math.abs(px - riverX(pz)) < 8.5 || inCity(px, pz, 1.08) || R() < .08) continue;
      const k = R() * TREES.length | 0, i = img[TREES[k]], hh = rr(5.5, 10) * (k === 3 ? .7 : 1) * (1 + Math.max(0, 1 + pz / 110) * .7); // the near crowns loom largest
      woods[k].push([px, FLOOR - .3, pz, hh * i.width / i.height * 1.15, hh, rr(.7, 1.15)]);
    }
  }
  woods.forEach((l, k) => cards(l.sort((a, b) => b[2] - a[2]), img[TREES[k]], [.40, .62, .66], 1));
  progress(.7, 'Counting the windows…');

  // the city, built from its own street art: low at the rim, tall in the middle
  const town = {}, lamps = [], warm = [];
  const add = (k, x, z, s) => { const m = CAT[k], h = HEIGHT[k] * s * m.H / m.h, w = h * m.W / m.H;
    (town[k] = town[k] || []).push([x, FLOOR - .2, z, w, h, rr(.75, 1.2)]);
    for (let i = 0, n = 2 + (R() * 6 | 0); i < n; i++) { const hot = R() < .72; (hot ? warm : lamps).push(x + rr(-.26, .26) * w, FLOOR + rr(.12, .66) * h, z + .35); } };
  for (let i = 0; i < 230; i++) { const a = R() * Math.PI * 2, r = Math.sqrt(R());
    const x = CITY.x + Math.cos(a) * r * CITY.rx, z = CITY.z + Math.sin(a) * r * CITY.rz;
    add(pick(TOWN), x, z, rr(.65, .95) + (1 - r) * .75); }
  for (const [x, z, s] of [[0, -236, 2.7], [29, -246, 2.3], [-20, -218, 1.9], [50, -226, 1.8]]) add(TOWN.slice().sort((a, b) => HEIGHT[b] - HEIGHT[a])[R() * 4 | 0], x, z, s);
  for (const k in town) cards(town[k], img[k], [.50, .52, .70], .6);
  const dots = (list, color, size) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(list, 3));
    const p = new T.Points(g, new T.PointsMaterial({ color, size, sizeAttenuation: false, fog: false, transparent: true })); p.frustumCulled = false; grp.add(p); return p; };
  const dpr = Math.min(2, devicePixelRatio || 1);
  const winA = dots(warm, 0xffc66e, 2.4 * dpr), winB = dots(lamps, 0xa9dcff, 2.2 * dpr);
  const road = []; for (let z = -12; z > -184; z -= 7) if (R() < .5) road.push(CITY.x * (-z / 222) + Math.sin(z * .04) * 11 + rr(-2, 2), FLOOR + 7, z);
  dots(road, 0xd89a52, 2 * dpr);

  const radial = rgb => tex(canvas(128, 128, g => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, `rgba(${rgb},1)`); q.addColorStop(.35, `rgba(${rgb},.38)`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }));
  const glow = (rgb, x, y, z, w, h, a, add_ = true) => { const s = new T.Sprite(new T.SpriteMaterial({ map: radial(rgb), transparent: true, opacity: a, depthWrite: false, fog: false, blending: add_ ? T.AdditiveBlending : T.NormalBlending })); s.position.set(x, y, z); s.scale.set(w, h, 1); grp.add(s); return s; };
  glow('255,150,90', CITY.x, FLOOR + 12, CITY.z - CITY.rz - 6, 230, 66, .36);
  glow('170,120,210', CITY.x + 10, FLOOR + 34, CITY.z - 40, 330, 120, .16);
  const steel = new T.MeshBasicMaterial({ color: 0x131626, fog: false });
  for (const [dx, h, dz] of [[0, 56, 0], [-1.6, 20, .1], [1.6, 20, .1]]) { const m = new T.Mesh(new T.BoxGeometry(.7, h, .4), steel); m.position.set(-3 + dx * (1 - h / 80), FLOOR + h / 2, -240 + dz); m.rotation.z = dx * .06; grp.add(m); }
  for (let y = 18; y < 52; y += 9) { const m = new T.Mesh(new T.BoxGeometry(5 - y * .07, .45, .4), steel); m.position.set(-3, FLOOR + y, -240); grp.add(m); }
  const beacon = glow('255,60,50', -3, FLOOR + 57, -239, 8, 8, 1);
  const mist = [[-60, -82, 150, .34], [70, -135, 210, .3], [-95, -196, 230, .36], [40, -176, 190, .22], [150, -300, 280, .34], [-160, -330, 300, .34]]
    .map(([x, z, w, a]) => { const s = glow('105,118,170', x, FLOOR + 7, z, w, w * .1, a, false); s.userData = { x, ph: R() * 9 }; return s; });

  // hills either side, leaving the sea open behind the city
  const ridge = (z, color, h, gap) => { const s = new T.Shape(); s.moveTo(-700, FLOOR);
    for (let x = -700; x <= 700; x += 10) { const open = Math.min(1, Math.max(0, (Math.abs(x - 30) - gap) / 150)); s.lineTo(x, FLOOR + open * h * (.62 + .22 * Math.sin(x * .017 + z) + .12 * Math.sin(x * .053) + .04 * R())); }
    s.lineTo(700, FLOOR);
    const m = new T.Mesh(new T.ShapeGeometry(s), new T.MeshBasicMaterial({ color, fog: false })); m.position.z = z; grp.add(m); };
  ridge(-352, 0x171d34, 52, 95); ridge(-455, 0x252441, 82, 130);

  // ---------- the ledge you stand on ----------
  const SX = 90, LEN = 34;
  const ground = canvas(1024, 384, (g, w, h) => { // x -45..45, z -4..30
    g.fillStyle = '#18241f'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { g.fillStyle = pick(['#1f3128', '#14201d', '#26382a', '#2a2f2c', '#101a18']); g.fillRect(R() * w | 0, R() * h | 0, 2 + R() * 7 | 0, 2 + R() * 3 | 0); }
    const px = x => (x + SX / 2) / SX * w, pz = z => (z + 4) / LEN * h;
    for (let i = 0; i < 2600; i++) { const t = R(), x = ROPE.x * (1 - t) + rr(-1, 1) * (1.2 + t * 1.5) + Math.sin(t * 5) * 1.5, z = t * 24; g.fillStyle = pick(['#3a342c', '#2f2b26', '#454035']); g.fillRect(px(x) | 0, pz(z) | 0, 3 + R() * 6 | 0, 2 + R() * 4 | 0); }
    for (let x = -45; x < 45; x += .18) for (let i = 0; i < 9; i++) { const d = R() * R() * 2.6; g.fillStyle = d < .35 ? pick(['#6a7282', '#575f70']) : pick(['#3b4048', '#30353c', '#474b52']); g.fillRect(px(x + rr(-.2, .2)) | 0, pz(edgeZ(x) + d) | 0, 2 + R() * 6 | 0, 2 + R() * 4 | 0); } // bare rock at the lip
  });
  const shape = new T.Shape(); shape.moveTo(-SX / 2, -30); shape.lineTo(-SX / 2, -edgeZ(-SX / 2));
  const lip = []; for (let x = -SX / 2; x <= SX / 2; x += .75) { lip.push([x, edgeZ(x) + rr(-.12, .12)]); shape.lineTo(x, -lip[lip.length - 1][1]); }
  shape.lineTo(SX / 2, -30);
  const lg = new T.ShapeGeometry(shape).rotateX(-Math.PI / 2);   // shape y -> world -z
  { const p = lg.attributes.position, q = lg.attributes.uv; for (let i = 0; i < p.count; i++) q.setXY(i, (p.getX(i) + SX / 2) / SX, 1 - (p.getZ(i) + 4) / LEN); }
  grp.add(new T.Mesh(lg, new T.MeshBasicMaterial({ map: tex(ground, true) })));

  // ---------- the rock face under the lip, seen from the rope ----------
  // tall broken facets (a tiling cell pattern), lit from above, split by cracks and mossy ledges
  const rockC = canvas(256, 256, (g, w, h) => {
    const cells = []; for (let i = 0; i < 70; i++) cells.push([R() * w, R() * h, rr(-1, 1), rr(.75, 1.2), pick([[50, 54, 66], [58, 58, 70], [44, 50, 62], [62, 60, 66]])]);
    const D = g.createImageData(w, h), wrap = (d, n) => d - Math.round(d / n) * n;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const wx = x + Math.sin(y * Math.PI / 32) * 2.5, wy = y + Math.sin(x * Math.PI / 21.33) * 1.5;
      let a = 1e9, b = 1e9, c = null, cx = 0, cy = 0;
      for (const q of cells) { const dx = wrap(wx - q[0], w), dy = wrap(wy - q[1], h), d = Math.abs(dx) * .95 + Math.abs(dy) * .55 + Math.hypot(dx, dy) * .35; if (d < a) { b = a; a = d; c = q; cx = dx; cy = dy; } else if (d < b) b = d; }
      const edge = b - a; let s = c[3] - cy * .006 + cx * .007 * c[2] + (R() - .5) * .16, col = c[4];
      if (edge < 1.6) s *= .45; else if (edge < 5 && cy < -6) { s *= 1.18; if (Math.sin(x * .13 + c[0]) > .82) { col = [44, 66, 52]; s *= .85; } }
      s = Math.round(s * 11) / 11;
      const i = (y * w + x) * 4; D.data[i] = col[0] * s; D.data[i + 1] = col[1] * s; D.data[i + 2] = col[2] * s; D.data[i + 3] = 255; }
    g.putImageData(D, 0, 0);
  });
  const rock = tex(rockC, true); rock.wrapS = rock.wrapT = T.RepeatWrapping;
  const bulge = (x, y) => Math.sin(x * .9 + y * .6) * .9 + Math.sin(x * .31 - y * .22) * 1.6 + Math.sin(x * 2.1 - y * .8) * .35 + Math.min(1.6, -y * .05) + 1.2;
  const surf = (x, y) => edgeZ(x) - bulge(x, y) * Math.min(1, Math.abs(x - ROPE.x) / 2.5); // where the rock is, for things growing on it
  const face = new T.BufferGeometry();
  { const pos = [], uv = [], col = [], ix = [], rows = [0, -1.2, -3, -5, -7, -9, -11, -13, -15, -17, -19, -21, -23, -25, -28, -32, -38, -46, -55];
    lip.forEach(([x, z], i) => rows.forEach((y, j) => { const out = j ? bulge(x, y) : 0, near = Math.min(1, Math.abs(x - ROPE.x) / 2.5);
      pos.push(x, y, z - out * near); uv.push(x / 13, y / 13); const s = Math.max(.32, 1.15 + y * .016) * (1 + .15 * Math.cos(x * .9 + y * .6) + .13 * Math.cos(x * .31 - y * .22)); col.push(s, s, s);
      if (i && j) { const a = (i - 1) * rows.length + j - 1, b = i * rows.length + j - 1; ix.push(a, a + 1, b, b, a + 1, b + 1); } }));
    face.setIndex(ix); face.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); face.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); face.setAttribute('color', new T.Float32BufferAttribute(col, 3)); }
  // single sided and facing the valley: invisible from the ledge, a wall from the rope
  const wall = new T.Mesh(face, new T.MeshBasicMaterial({ map: rock, vertexColors: true, side: T.DoubleSide, fog: false })); grp.add(wall);

  // plants and stones: [name, x, y, z, height, shade]
  const mats = {};
  const prop = (k, x, y, z, h, s = .55, turn = 0) => { const i = img[k], id = k + s + (turn ? 'r' : ''); mats[id] = mats[id] || new T.MeshBasicMaterial({ map: tex(i, true), color: new T.Color(s * .82, s, s * 1.08), alphaTest: .5, side: T.DoubleSide });
    const m = new T.Mesh(new T.PlaneGeometry(h * i.width / i.height, h).translate(0, h / 2, 0), mats[id]); m.position.set(x, y, z); m.rotation.y = turn; grp.add(m); return m; };
  const front = [];   // what stands on the ledge, hidden while the camera is out over the drop
  for (let i = 0; i < 150; i++) { const x = rr(-32, 32), z = rr(.2, 20); if (Math.abs(x - ROPE.x * Math.max(0, 1 - z / 18)) < 2.6 || z < edgeZ(x) + .5) continue;
    const rim = z < 3, k = pick(R() < .22 ? PLANTS.slice(5) : PLANTS.slice(0, 5)); front.push(prop(k, x, -.05, z, k[0] === 'r' ? rr(.4, rim ? .9 : 1.3) : rr(.5, rim ? 1 : 1.5), rr(.45, .68))); }
  for (const [k, x, z, h] of [['fol_wide_branching_tree', -15, 3.5, 11], ['fol_round_canopy_tree', -21, 9, 12], ['fol_slim_canopy_tree', 16.5, 2.5, 10.5], ['fol_wide_branching_tree', 22, 8, 11], ['fol_dense_bush', -11.5, 2.2, 2.6], ['fol_dense_bush', 13.2, 4.4, 2.2], ['rok_02', -7.5, .9, 1.5], ['rok_04', 10.4, .8, 1.3]])
    front.push(prop(k, x, -.1, z, h, .42));
  // growth clinging to the face and standing at its foot, for the climb
  for (let i = 0; i < 90; i++) { const x = rr(-26, 34); if (Math.abs(x - ROPE.x) < 2.2) continue; const y = rr(-30, -1.5); prop(pick(['fol_fern_clump', 'fol_low_wide_bush', 'grass_tuft', 'fol_dense_bush']), x, y, surf(x, y) - .35, rr(.8, 2), rr(.3, .5)).userData.cling = true; }
  for (let i = 0; i < 46; i++) { const x = rr(-34, 40); prop(pick(TREES), x, -DEPTH - rr(8, 15), surf(x, -DEPTH - 10) - rr(1, 4), rr(7, 12), rr(.28, .46)); }
  for (let i = 0; i < 26; i++) { const x = rr(-24, 32); if (Math.abs(x - ROPE.x) < 3.4) continue; const y = rr(-30, -3); prop(pick(PLANTS.slice(5)), x, y, surf(x, y) - .6, rr(1.6, 3.8), rr(.5, .75)).userData.cling = true; }
  const cling = grp.children.filter(m => m.userData.cling);

  // the rope, tied off to a post at the lip
  const rz = edgeZ(ROPE.x);
  const hemp = new T.MeshBasicMaterial({ color: 0x5e5038, fog: false }), knot = new T.MeshBasicMaterial({ color: 0x463a28, fog: false }), wood = new T.MeshBasicMaterial({ color: 0x271d16 });
  const box = (w, h, d, m, x, y, z) => { const b = new T.Mesh(new T.BoxGeometry(w, h, d), m); b.position.set(x, y, z); grp.add(b); return b; };
  front.push(box(.28, 1.3, .28, wood, ROPE.x + .7, .6, rz + .9), box(.42, .16, .42, hemp, ROPE.x + .7, .95, rz + .9));
  for (let i = 0; i < 3; i++) { const c = new T.Mesh(new T.TorusGeometry(.34 - i * .05, .055, 4, 14).rotateX(Math.PI / 2), hemp); c.position.set(ROPE.x + .3, .07 + i * .07, rz + 1); grp.add(c); front.push(c); }
  front.push(box(.09, .07, 1.1, hemp, ROPE.x, .06, rz + .5));
  const line = box(.11, DEPTH + 14, .11, hemp, ROPE.x, -(DEPTH + 14) / 2 + .2, rz - .62);
  for (let y = -1; y > -DEPTH - 12; y -= 1.4) box(.2, .22, .2, knot, ROPE.x, y, rz - .62);
  const knots = grp.children.slice(grp.children.indexOf(line));
  const lantern = glow('255,180,90', ROPE.x + .7, 1.4, rz + .9, 1.7, 1.7, .65);
  front.push(lantern);

  sc.add(grp);
  progress(1, 'There is a way down.');
  const rope = { x: OX + ROPE.x, z: OZ + rz + 1 };
  const objects = [
    { x: rope.x, z: rope.z, n: 'Climb down the cliff', t: 'x', fn: () => API.grab() },
    { x: OX, z: OZ + 14.5, n: 'Road back to WNCORE Station', t: 'f', to: 0 },
  ];
  const API = {
    objects, rope, climb: null,
    spawn: { x: OX - 1, z: OZ + 8 },
    bounds: { x0: OX - 12, x1: OX + 12, z0: OZ + .7, z1: OZ + 14.8 },
    amb: [.5, .62, .74], fog: 0x1a1f36, fogD: .004,
    grab() { API.climb = { y: -.6 }; },
    move(dir, dt) { const c = API.climb; if (!c) return null; c.y -= dir * dt * 4.2;
      if (c.y > 0) { API.climb = null; return 'top'; } if (c.y < -DEPTH) { c.y = -DEPTH; return 'bottom'; } return null; },
    hang: { x: OX + ROPE.x, z: OZ + rz - .85 },
    reset() { API.climb = null; },
    pose(P, pos, tgt) {
      const c = API.climb, tall = Math.max(1, 1.35 / (innerWidth / innerHeight)); // pull back on narrow screens
      if (c) { pos.set(OX + ROPE.x + 2.5, c.y + 3.2, OZ + rz - 14 * Math.min(1.5, tall)); tgt.set(OX + ROPE.x + .6, c.y + .4, OZ + rz); return Math.PI; }
      const x = (P.x - OX) * .75, z = P.z - OZ;
      pos.set(OX + x, 9.2, OZ + z + 11.5); tgt.set(OX + x, tall > 1.5 ? .9 : 2.3, OZ + z - 13); return 0;
    },
    update(t, cam, fog, rain, flash) {
      const c = !!API.climb;
      sky.position.set(cam.x - OX, cam.y, cam.z - OZ);
      u.uT.value = t; u.uFog.value.copy(fog); u.uRain.value = Math.min(1, rain); u.uFlash.value = flash;
      wall.visible = c; for (const m of cling) m.visible = c; for (const m of knots) m.visible = c; line.visible = c;
      for (const m of front) m.visible = !c;
      winA.material.opacity = .88 + .12 * Math.sin(t * 1.3); winB.material.opacity = .7 + .3 * Math.sin(t * 2.9 + 2);
      beacon.material.opacity = Math.sin(t * 2.4) > -.1 ? 1 : .12;
      for (const m of mist) m.position.x = m.userData.x + Math.sin(t * .045 + m.userData.ph) * 18;
      lantern.material.opacity = .55 + .12 * Math.sin(t * 9) * Math.sin(t * 5.3);
    },
    setVisible(v) { grp.visible = v; },
  };
  return API;
}
