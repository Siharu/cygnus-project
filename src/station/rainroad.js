// ===== DRIFTER — THE WET ROAD (beyond the roots at the east end of Silvan) =====
// A winding strip of wet asphalt under a tunnel of old trees. Same low perspective shot as the meadow and the
// overlook: behind the drifter, a little above, looking down the road as it bends away into the trees.
// Everything is drawn from images already loaded into IM (assets/game): fol_* foliage cut-outs and tile_grass*.
//
//   const RR = await buildRainRoad({ T, sc, IM, ren }, progress)
//   RR.objects  .spawn  .bounds  .amb  .fog  .fogD  .air  .reset()
//   RR.pose(P, pos, tgt)                camera for this frame -> azimuth (always 0: looking north)
//   RR.col(o)                           keeps the drifter on the road and its verges
//   RR.update(t, camPos, fogColor, WX, P)
//   RR.setVisible(bool)
//
// Tweakables: roadX() (the bend), RW (road half-width), the tree rows and the canopy masses below.
import { createSky, SKY_GLSL } from './city_sea.js';
import { createWet, WET_GLSL } from './wet.js';

export const OX = 4000, OZ = 4000;       // far from the station (0,0), Silvan (1000,0), the city (0,1000), the overlook (2000,2000) and the meadow (3000,3000)
const Z_START = 30;                      // south end: the way back to Silvan
const Z_END = -112;                      // north end: the road bends out of sight
const RW = 3.9;                          // road half-width
const WALK = 5.6;                        // how far from the road's centre line the drifter may stand (road, curb, a little verge)
const roadX = z => 7 * Math.sin(z * .045 + .4) + 3.2 * Math.sin(z * .11 + 2);   // the road's centre line (the shader has the same curve)

function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export async function buildRainRoad({ T, sc, IM, ren }, progress = () => {}) {
  const wait = () => new Promise(r => setTimeout(r, 0));
  const R = mulberry(0x7A1A5E), rr = (a, b) => a + R() * (b - a), pick = a => a[R() * a.length | 0];
  progress(.05, 'Following the wet road…'); await wait();

  const img = Object.assign({}, IM);
  const TX = {};
  const tex = (src, near) => { const t = new T.Texture(src); t.magFilter = near ? T.NearestFilter : T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.needsUpdate = true; return t; };
  const texOf = k => TX[k] || (TX[k] = tex(img[k]));
  const canvas = (w, h, paint) => { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h); return c; };

  const grp = new T.Group(); grp.position.set(OX, 0, OZ); grp.visible = false;

  // ---------- sky (only seen through gaps in the canopy) ----------
  const u = { uT: { value: 0 }, uFog: { value: new T.Color() }, uRain: { value: 0 }, uFlash: { value: 0 }, uCloud: { value: 0 } };
  const wx = createWet(T);
  const sky = createSky(T, u); sky.rotation.set(-.085, Math.PI - .55, 0); sky.updateMatrix(); grp.add(sky);

  // soft green-grey air, wetter and lighter toward the distance (the whole place is lit by an overcast day under leaves)
  const HAZE = `uniform float uHaze;vec3 haze(vec3 c,float d){vec3 air=mix(vec3(.16,.25,.22),vec3(.34,.43,.38),smoothstep(30.,260.,d));air=mix(air,uFog*1.5,uRain*.25);return mix(c,air,smoothstep(26.,300.,d*uHaze)*.8)+uFlash*.12;}`;
  const vs = 'varying vec3 w;varying float d;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;d=length(p.xyz-cameraPosition);gl_Position=projectionMatrix*viewMatrix*p;}';

  // ---------- ground: lush verge, asphalt, a concrete curb, a yellow edge line, rain sheen toward the horizon ----------
  const gcv = canvas(1024, 1024, g => { for (let i = 0; i < 4; i++) g.drawImage(img['tile_grass' + i], (i % 2) * 512, (i >> 1) * 512, 512, 512); });
  const gtex = new T.Texture(gcv); gtex.wrapS = gtex.wrapT = T.RepeatWrapping; gtex.magFilter = T.LinearFilter; gtex.minFilter = T.LinearMipmapLinearFilter;
  gtex.anisotropy = ren ? Math.min(8, ren.capabilities.getMaxAnisotropy()) : 1; gtex.needsUpdate = true;
  const land = new T.PlaneGeometry(260, 420, 1, 1).rotateX(-Math.PI / 2).translate(0, 0, -120);
  const ground = new T.Mesh(land, new T.ShaderMaterial({
    uniforms: { ...u, ...wx.uniforms, map: { value: gtex } }, vertexShader: vs,
    fragmentShader: `uniform sampler2D map;uniform float uT,uFlash,uRain;uniform vec3 uFog;varying vec3 w;varying float d;${SKY_GLSL}${WET_GLSL}${HAZE}
float rX(float z){return 7.*sin(z*.045+.4)+3.2*sin(z*.11+2.);}
void main(){vec2 p=w.xz-vec2(${OX}.,${OZ}.);
 float cx=rX(p.y),dx=abs(p.x-cx),rd=dx-${RW.toFixed(2)};
 // verge: deep wet green, mossy near the curb
 vec3 g=mix(texture2D(map,p*.09).rgb,texture2D(map,p*.025+.4).rgb,.4);
 g*=mix(vec3(.20,.36,.22),vec3(.30,.52,.30),fb(p*.06))*1.25;
 g=mix(g,vec3(.10,.19,.10),smoothstep(5.,14.,rd)*.5);
 // asphalt: dark blue-grey, patched and fine-grained, a little lighter where the lanes are worn
 float grain=n(p*13.)*.5+n(p*29.)*.5;
 vec3 a=vec3(.085,.10,.11)*(.82+.4*fb(p*.7))+grain*.028;
 a+=vec3(.03,.032,.03)*smoothstep(1.1,.2,abs(dx-1.15));
 // yellow lines: a double line near each edge, broken by wear
 float ln=smoothstep(.07,.03,abs(dx-(${RW.toFixed(2)}-.55)))+smoothstep(.05,.02,abs(dx-(${RW.toFixed(2)}-.8)));
 a=mix(a,vec3(.55,.44,.11)*(.55+.45*n(p*vec2(3.,9.))),ln*smoothstep(.25,.6,n(p*vec2(.9,1.4)+3.)));
 // curb: pale concrete with a dark seam where it meets the grass
 float curb=smoothstep(-.03,.03,rd)*(1.-smoothstep(.5,.56,rd));
 vec3 cb=vec3(.27,.29,.28)*(.8+.4*n(p*10.));
 cb*=1.-.55*smoothstep(.0,.06,.56-rd)*(1.-smoothstep(.0,.12,.56-rd));
 float road=1.-smoothstep(-.03,.03,rd);
 vec3 c=mix(g,cb,curb);c=mix(c,a,road);
 float seam=smoothstep(.56,.62,rd)*(1.-smoothstep(.62,.9,rd));c*=1.-.45*seam;
 c=wet(c,p,.12+.88*road,d);
 // the rain sheen: the road mirrors the pale sky, strongest at grazing angles (far ahead), patchy where it has drained
 vec3 V=normalize(cameraPosition-w);float gr=pow(1.-clamp(V.y,0.,1.),2.2);
 float pch=.45+.55*fb(p*vec2(.35,.12)+vec2(1.7,uT*.01));
 vec3 sk=mix(vec3(.34,.45,.42),uFog*2.2+vec3(.12,.16,.15),uRain);
 c+=sk*gr*road*(.3+.7*uWet)*pch*.5;
 c+=sk*gr*curb*uWet*.18;
 gl_FragColor=vec4(haze(c,d),1.);}`,
  }));
  ground.frustumCulled = false; grp.add(ground);
  progress(.15, 'Laying the asphalt…'); await wait();

  // ---------- upright cut-outs ----------
  const uWd = { value: 1 };
  const cards = (list, key, tint, lift, { rim = 0, sway = 0, rimc = [.14, .26, .18] } = {}) => {   // list of [x, y, z, w, h, shade]
    const pos = [], uv = [], sh = [], ix = [];
    list.forEach(([x, y, z, w, h, s], i) => { const f = R() < .5;
      pos.push(x - w / 2, y, z, x + w / 2, y, z, x + w / 2, y + h, z, x - w / 2, y + h, z);
      uv.push(f ? 1 : 0, 0, f ? 0 : 1, 0, f ? 0 : 1, 1, f ? 1 : 0, 1); sh.push(s, s, s, s);
      const b = i * 4; ix.push(b, b + 1, b + 2, b, b + 2, b + 3); });
    const g = new T.BufferGeometry(); g.setIndex(ix);
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('shade', new T.Float32BufferAttribute(sh, 1));
    const m = new T.Mesh(g, new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: { ...u, uAmb: wx.uniforms.uAmb, uHaze: wx.uniforms.uHaze, map: { value: texOf(key) }, tint: { value: new T.Color().fromArray(tint) }, lift: { value: lift }, rim: { value: rim }, rimc: { value: new T.Color().fromArray(rimc) }, sway: { value: sway }, uWd },
      vertexShader: 'attribute float shade;uniform float uT,sway,uWd;varying vec2 q;varying float s,d;void main(){q=uv;s=shade;vec4 p=modelMatrix*vec4(position,1.);float wv=sin(uT*1.15+position.x*.6+position.z)+.55*sin(uT*.43-position.x*.08-position.z*.05);p.x+=wv*sway*uWd*uv.y*uv.y;d=length(p.xyz-cameraPosition);gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: `uniform sampler2D map;uniform vec3 tint,uAmb,uFog,rimc;uniform float lift,rim,uFlash,uRain;varying vec2 q;varying float s,d;${HAZE}
void main(){vec4 t=texture2D(map,q);if(t.a<.42)discard;
 if(d<17.&&fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))>smoothstep(6.,17.,d))discard; // near foliage dithers away so it never blocks the view
 vec3 c=t.rgb*tint*s*(.5+.75*q.y)+vec3(.02,.04,.03)*q.y*lift;
 float over=texture2D(map,q+vec2(.012,.03)).a;if(over<.42)c+=rimc*rim*q.y*s; // a pale wet rim on the leaf edges
 c*=uAmb;gl_FragColor=vec4(haze(c,d),1.);}`,
    }));
    m.frustumCulled = false; grp.add(m); return m;
  };
  const aspect = k => img[k].width / img[k].height;
  const card = (key, x, z, h, s, widen = 1, y = -.4) => [x, y, z, h * aspect(key) * widen, h, s];

  const TREES = ['fol_round_canopy_tree', 'fol_wide_branching_tree', 'fol_banyan_tree', 'fol_slim_canopy_tree', 'fol_round_canopy_tree', 'fol_wide_branching_tree'];
  const woods = TREES.map(() => []);
  // two rows of big old trees hugging the road, then a denser wall behind them; their crowns lean in over the asphalt
  for (let z = 46; z > -150; z -= 3.1) for (const side of [-1, 1]) {
    for (const [lo, hi, hLo, hHi, keep] of [[6.6, 9.2, 8, 11.5, .8], [10.5, 17, 10, 14, .7], [18, 32, 11, 16, .5]]) {
      if (R() > keep) continue;
      const k = R() * TREES.length | 0;
      const x = roadX(z) + side * rr(lo, hi) - side * (k === 2 ? 1.2 : .4), h = rr(hLo, hHi) * (k === 3 ? .8 : 1);
      woods[k].push(card(TREES[k], x, z + rr(-1.2, 1.2), h, rr(.62, .95), 1.1));
    }
  }
  woods.forEach((l, k) => l.length && cards(l.sort((a, b) => a[2] - b[2]), TREES[k], [.62, .86, .58], 1, { rim: .8, sway: .2 }));
  progress(.4, 'Raising the canopy…'); await wait();

  // the roof: masses of leaves hung high over the road so the trees meet overhead
  { const MASS = ['fol_dense_bush', 'fol_flowering_bush', 'fol_low_wide_bush'], by = {};
    for (let z = 30; z > -135; z -= 8) {
      const k = pick(MASS), w = rr(8, 12), h = w * rr(.42, .6), a = aspect(k), hh = a > w / h ? w / a : h;
      (by[k] = by[k] || []).push([roadX(z) + rr(-4, 4), rr(10, 13.5), z, hh * a, hh, rr(.55, .8)]);
    }
    for (const k in by) cards(by[k], k, [.5, .78, .46], .8, { rim: .5, sway: .16 }); }

  // undergrowth along both curbs, thicker toward the trunks
  { const fringe = {}, put = (k, x, z, h, s) => (fringe[k] = fringe[k] || []).push(card(k, x, z, h, s));
    const EDGE = ['fol_fern_clump', 'fol_dense_bush', 'fol_tall_wild_grass', 'fol_broadleaf_plant', 'fol_low_wide_bush', 'fol_thorny_shrub', 'fol_fern_clump'];
    for (const side of [-1, 1]) for (let z = 40; z > -140; z -= 1.7) {
      if (R() < .25) continue;
      const off = RW + rr(1.0, 3.6);
      put(pick(EDGE), roadX(z) + side * off, z + rr(-.5, .5), rr(.8, 2.1) * (1 + (off - RW) * .08), rr(.6, .95));
    }
    for (const k in fringe) cards(fringe[k].sort((a, b) => a[2] - b[2]), k, [.5, .8, .5], .7, { rim: .6, sway: .1 }); }
  progress(.7, 'Soaking everything…'); await wait();

  // ---------- air: low mist along the road, a pale glow where the road bends away, falling leaves ----------
  const radial = rgb => tex(canvas(128, 128, g => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, `rgba(${rgb},1)`); q.addColorStop(.4, `rgba(${rgb},.35)`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }));
  const wisp = rgb => tex(canvas(256, 64, g => { for (let i = 0; i < 70; i++) { const x = rr(34, 222), y = rr(22, 42), r = rr(8, 22), q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${rgb},${.22 * (1 - Math.abs(x - 128) / 110)})`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); } }));
  const wisps = wisp('190,220,205');
  const mist = [];
  for (let i = 0; i < 22; i++) {
    const z = rr(-108, 24), x = roadX(z) + rr(-6, 6), w = rr(30, 70), y = rr(.5, 2.4);
    const s = new T.Sprite(new T.SpriteMaterial({ map: wisps, transparent: true, opacity: .4, depthWrite: false, fog: false })); s.position.set(x, y, z); s.scale.set(w, w * .16, 1);
    s.userData = { x, a: rr(.25, .5), ph: R() * 9, drift: rr(2, 5) }; grp.add(s); mist.push(s);
  }
  const glow = new T.Sprite(new T.SpriteMaterial({ map: radial('215,245,225'), transparent: true, opacity: .4, depthWrite: false, fog: false, blending: T.AdditiveBlending }));
  glow.position.set(roadX(-104), 5, -104); glow.scale.set(46, 34, 1); grp.add(glow);
  const LEAVES = 40, leaves = Array.from({ length: LEAVES }, () => [rr(-9, 9), rr(0, 9), rr(-30, 8), R() * 9, rr(.5, 1.1)]);
  const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(LEAVES * 3), 3));
  const lp = new T.Points(lg, new T.PointsMaterial({ map: radial('140,150,60'), size: .22, transparent: true, depthWrite: false, fog: false, opacity: .8 })); lp.frustumCulled = false; grp.add(lp);

  sc.add(grp);
  progress(1, 'The road lies open.');

  const back = { x: OX + roadX(Z_START - 1.5), z: OZ + Z_START - 1.5 };
  const objects = [{ x: back.x, z: back.z, n: 'Back through the roots', t: 'f', to: 1 }];
  const API = {
    objects,
    spawn: { x: OX + roadX(Z_START - 7), z: OZ + Z_START - 7 },
    bounds: { x0: OX - 20, x1: OX + 20, z0: OZ + Z_END, z1: OZ + Z_START },
    amb: [.7, .9, .78], fog: 0x1d3a32, fogD: .0105,
    air: { shelter: .62, hiss: .55, patter: 1.9, roar: .6, wind: .6, splash: [OX - 16, OZ - 112, OX + 16, OZ + 32] },   // under the canopy: less falls, and it drums on the leaves
    reset() {},
    col(o) { const c = OX + roadX(o.z - OZ); if (o.x > c + WALK) o.x = c + WALK; else if (o.x < c - WALK) o.x = c - WALK; },
    pose(P, pos, tgt) {   // behind the drifter and low, looking down the road as it bends: the view leans toward the next stretch
      const tall = Math.max(1, 1.35 / (innerWidth / innerHeight));
      const ahead = roadX(P.z - OZ - 30), x = (P.x - OX) * .75 + ahead * .25;
      pos.set(OX + x, 6.3, P.z + 11);
      tgt.set(OX + (P.x - OX) * .35 + ahead * .65, tall > 1.5 ? .8 : 1.1, P.z - 30); return 0;
    },
    update(t, cam, fog, W, P) {
      const { rain, flash } = W, dry = 1 - .12 * W.wet;
      wx.update(W, 1);
      sky.position.set(cam.x - OX, cam.y, cam.z - OZ);
      u.uT.value = t; u.uFog.value.copy(fog); u.uRain.value = Math.max(Math.min(1, rain), W.cloud * .85); u.uCloud.value = W.cloud; u.uFlash.value = flash;
      uWd.value = Math.min(2, .5 + W.windNow * .45);
      for (const s of mist) { const q = s.userData; s.position.x = q.x + Math.sin(t * .05 + q.ph) * q.drift; s.material.opacity = Math.min(.8, q.a * (.85 + .15 * Math.sin(t * .13 + q.ph * 3)) * (.5 + .5 * W.mist)); }
      glow.material.opacity = (.42 - .22 * Math.min(1, rain)) * dry; glow.position.x = roadX(-104) + Math.sin(t * .1) * 1.5;
      { const p = lg.attributes.position, px = P.x - OX, pz = P.z - OZ;   // a few leaves let go and drift down
        leaves.forEach(([x, y, z, ph, v], i) => { const yy = (y - (t * v * .55 + ph) % 9 + 9) % 9; p.setXYZ(i, px + x + Math.sin(t * .6 + ph * 2) * 1.2, yy, pz + z + Math.cos(t * .5 + ph) * .9); });
        p.needsUpdate = true; lp.material.opacity = .5 + .3 * Math.min(1, W.windNow * .4); }
    },
    setVisible(v) { grp.visible = v; },
  };
  return API;
}
