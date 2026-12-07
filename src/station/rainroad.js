// ===== DRIFTER — THE WET ROAD (beyond the roots at the east end of Silvan) =====
// A winding road that climbs a long slope in the rain. The ground falls away steeply on the left into a misty valley of
// treetops (you look out over it), and rises into a bank of old trees on the right whose crowns lean in over the asphalt.
// Same low perspective shot as the meadow and the overlook: behind the drifter and a little above, looking up the road.
//
//   const RR = await buildRainRoad({ T, sc, IM, ren }, progress)
//   RR.objects  .spawn  .bounds  .amb  .fog  .fogD  .air  .reset()
//   RR.elev(x, z)                       ground height under an actor (player, Shu, Bimo)
//   RR.pose(P, pos, tgt)                camera for this frame -> azimuth (always 0: looking north)
//   RR.col(o)                           keeps the drifter on the road and its verges
//   RR.update(t, camPos, fogColor, WX, P)
//   RR.setVisible(bool)
//
// Tweakables: the BEND and CLIMB constants (shader and JS read the same numbers), RW (road half-width), the rows below.
import { createSky, SKY_GLSL } from './city_sea.js';
import { createWet, WET_GLSL } from './wet.js';

export const OX = 4000, OZ = 4000;       // far from the station (0,0), Silvan (1000,0), the city (0,1000), the overlook (2000,2000) and the meadow (3000,3000)
const Z_START = 30;                      // south end: the way back to Silvan
const Z_END = -112;                      // north end: the road bends out of sight over the rise
const RW = 3.9;                          // road half-width
const WALK = 5.6;                        // how far from the road's centre line the drifter may stand (road, curb, a little verge)
const A1 = 9, A2 = 3.6;                  // BEND: the road's centre line is A1*sin(z*.05+.4) + A2*sin(z*.12+2)
const CLIMB = 13, C0 = 30, CL = 110;     // CLIMB: the road rises CLIMB units between z=C0 and z=C0-CL (eased at both ends), then rolls on
const DROP = 17, BANK = 6;               // left side falls away by DROP beyond 7 units off the road, right side banks up by BANK

const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const roadX = z => A1 * Math.sin(z * .05 + .4) + A2 * Math.sin(z * .12 + 2);
const roadY = z => { const t = Math.min(1, Math.max(0, (C0 - z) / CL)); return CLIMB * t * t * (3 - 2 * t) + .7 * Math.sin(z * .09) * t; };
const groundY = (x, z) => { const d = x - roadX(z), a = Math.abs(d), r = sstep(6, 12, a);
  return roadY(z) + (d < 0 ? -DROP * sstep(7, 19, -d) : BANK * sstep(7, 17, d)) + 1.1 * Math.sin(x * .17 + z * .11) * r + .8 * Math.sin(x * .41 - z * .23) * r; };
// the same three functions for the ground shader
const F = v => Number.isInteger(v) ? v + '.' : String(v);   // GLSL needs a decimal point, but not two
const GLSL_H = `float sst(float a,float b,float x){float t=clamp((x-a)/(b-a),0.,1.);return t*t*(3.-2.*t);}
float rXg(float z){return ${F(A1)}*sin(z*.05+.4)+${F(A2)}*sin(z*.12+2.);}
float rYg(float z){float t=clamp((${F(C0)}-z)/${F(CL)},0.,1.);return ${F(CLIMB)}*t*t*(3.-2.*t)+.7*sin(z*.09)*t;}
float gYg(float x,float z){float d=x-rXg(z),a=abs(d),r=sst(6.,12.,a);return rYg(z)+(d<0.?-${F(DROP)}*sst(7.,19.,-d):${F(BANK)}*sst(7.,17.,d))+1.1*sin(x*.17+z*.11)*r+.8*sin(x*.41-z*.23)*r;}`;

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

  // ---------- sky (seen over the valley and through gaps in the canopy) ----------
  const u = { uT: { value: 0 }, uFog: { value: new T.Color() }, uRain: { value: 0 }, uFlash: { value: 0 }, uCloud: { value: 0 } };
  const wx = createWet(T);
  const sky = createSky(T, u); sky.rotation.set(-.085, Math.PI - .55, 0); sky.updateMatrix(); grp.add(sky);

  // soft green-grey air, wetter and lighter toward the distance (an overcast day under leaves)
  const HAZE = `uniform float uHaze;vec3 haze(vec3 c,float d){vec3 air=mix(vec3(.16,.25,.22),vec3(.36,.45,.42),smoothstep(30.,260.,d));air=mix(air,uFog*1.5,uRain*.25);return mix(c,air,smoothstep(26.,300.,d*uHaze)*.8)+uFlash*.12;}`;
  const vs = 'varying vec3 w;varying float d;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;d=length(p.xyz-cameraPosition);gl_Position=projectionMatrix*viewMatrix*p;}';

  // ---------- ground: a real slope. Lush verge, asphalt, a concrete curb, a yellow edge line, rain sheen toward the crest ----------
  const gcv = canvas(1024, 1024, g => { for (let i = 0; i < 4; i++) g.drawImage(img['tile_grass' + i], (i % 2) * 512, (i >> 1) * 512, 512, 512); });
  const gtex = new T.Texture(gcv); gtex.wrapS = gtex.wrapT = T.RepeatWrapping; gtex.magFilter = T.LinearFilter; gtex.minFilter = T.LinearMipmapLinearFilter;
  gtex.anisotropy = ren ? Math.min(8, ren.capabilities.getMaxAnisotropy()) : 1; gtex.needsUpdate = true;
  const land = new T.PlaneGeometry(280, 440, 140, 220).rotateX(-Math.PI / 2).translate(0, 0, -130);
  const ground = new T.Mesh(land, new T.ShaderMaterial({
    uniforms: { ...u, ...wx.uniforms, map: { value: gtex } },
    vertexShader: `${GLSL_H}varying vec3 w;varying float d;void main(){vec4 p=modelMatrix*vec4(position,1.);p.y+=gYg(position.x,position.z);w=p.xyz;d=length(p.xyz-cameraPosition);gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader: `uniform sampler2D map;uniform float uT,uFlash,uRain;uniform vec3 uFog;varying vec3 w;varying float d;${SKY_GLSL}${WET_GLSL}${HAZE}${GLSL_H}
void main(){vec2 p=w.xz-vec2(${OX}.,${OZ}.);
 float cx=rXg(p.y),sd=p.x-cx,dx=abs(sd),rd=dx-${RW.toFixed(2)};
 // verge: deep wet green, mossy near the curb, darker down the valley wall
 vec3 g=mix(texture2D(map,p*.09).rgb,texture2D(map,p*.025+.4).rgb,.4);
 g*=mix(vec3(.20,.36,.22),vec3(.30,.52,.30),fb(p*.06))*1.25;
 g=mix(g,vec3(.09,.17,.10),smoothstep(5.,16.,rd)*.55);
 // asphalt: dark blue-grey, patched and fine-grained, a little lighter where the tyres run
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
 // the rain sheen: the road mirrors the pale sky, strongest at grazing angles (far up the slope), patchy where it has drained
 vec3 V=normalize(cameraPosition-w);float gr=pow(1.-clamp(V.y,0.,1.),2.2);
 float pch=.45+.55*fb(p*vec2(.35,.12)+vec2(1.7,uT*.01));
 vec3 sk=mix(vec3(.34,.45,.42),uFog*2.2+vec3(.12,.16,.15),uRain);
 c+=sk*gr*road*(.3+.7*uWet)*pch*.55;
 c+=sk*gr*curb*uWet*.18;
 // broken sunlight: long slanted tree shadows across the road with warm gaps between them (fades out in rain)
 vec2 lq=vec2(p.x*.55-p.y*.84,p.x*.84+p.y*.55);
 float gap=smoothstep(.42,.66,fb(lq*vec2(.07,.42))*.75+fb(p*.9)*.25);
 c*=mix(vec3(1.),mix(vec3(.45,.6,.68),vec3(1.75,1.45,1.),gap),1.-.8*uRain);
 gl_FragColor=vec4(haze(c,d),1.);}`,
  }));
  ground.frustumCulled = false; grp.add(ground);
  progress(.15, 'Laying the asphalt…'); await wait();

  // ---------- upright cut-outs (a list of [x, y, z, w, h, shade]) ----------
  const uWd = { value: 1 };
  const cards = (list, key, tint, lift, { rim = 0, sway = 0, rimc = [.14, .26, .18], hz = 1 } = {}) => {
    const pos = [], uv = [], sh = [], ix = [];
    list.forEach(([x, y, z, w, h, s], i) => { const f = R() < .5;
      pos.push(x - w / 2, y, z, x + w / 2, y, z, x + w / 2, y + h, z, x - w / 2, y + h, z);
      uv.push(f ? 1 : 0, 0, f ? 0 : 1, 0, f ? 0 : 1, 1, f ? 1 : 0, 1); sh.push(s, s, s, s);
      const b = i * 4; ix.push(b, b + 1, b + 2, b, b + 2, b + 3); });
    const g = new T.BufferGeometry(); g.setIndex(ix);
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('shade', new T.Float32BufferAttribute(sh, 1));
    const m = new T.Mesh(g, new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: { ...u, uAmb: wx.uniforms.uAmb, uHaze: wx.uniforms.uHaze, map: { value: texOf(key) }, tint: { value: new T.Color().fromArray(tint) }, lift: { value: lift }, rim: { value: rim }, rimc: { value: new T.Color().fromArray(rimc) }, sway: { value: sway }, uWd, hzm: { value: hz } },
      vertexShader: 'attribute float shade;uniform float uT,sway,uWd;varying vec2 q;varying float s,d;void main(){q=uv;s=shade;vec4 p=modelMatrix*vec4(position,1.);float wv=sin(uT*1.15+position.x*.6+position.z)+.55*sin(uT*.43-position.x*.08-position.z*.05);p.x+=wv*sway*uWd*uv.y*uv.y;d=length(p.xyz-cameraPosition);gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: `uniform sampler2D map;uniform vec3 tint,uAmb,uFog,rimc;uniform float lift,rim,uFlash,uRain,hzm;varying vec2 q;varying float s,d;${HAZE}
void main(){vec4 t=texture2D(map,q);if(t.a<.42)discard;
 if(d<17.&&fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))>smoothstep(6.,17.,d))discard; // near foliage dithers away so it never blocks the view
 vec3 c=t.rgb*tint*s*(.5+.75*q.y)+vec3(.02,.04,.03)*q.y*lift;
 float over=texture2D(map,q+vec2(.012,.03)).a;if(over<.42)c+=rimc*rim*q.y*s; // a pale wet rim on the leaf edges
 c*=uAmb;gl_FragColor=vec4(haze(c,d*hzm),1.);}`,
    }));
    m.frustumCulled = false; grp.add(m); return m;
  };
  const aspect = k => img[k].width / img[k].height;
  const card = (key, x, z, h, s, widen = 1, dy = -.4) => [x, groundY(x, z) + dy, z, h * aspect(key) * widen, h, s];   // stands on the slope

  const TREES = ['fol_round_canopy_tree', 'fol_wide_branching_tree', 'fol_banyan_tree', 'fol_slim_canopy_tree', 'fol_round_canopy_tree', 'fol_wide_branching_tree'];
  const woods = TREES.map(() => []), valley = TREES.map(() => []);
  // right: a bank of old trees climbing the slope beside the road; left: only a few at the very edge, so the view stays open
  for (let z = 46; z > -150; z -= 3.1) {
    for (const [lo, hi, hLo, hHi, keep] of [[6.6, 9.2, 8, 11.5, .85], [10.5, 17, 10, 14, .75], [18, 34, 11, 17, .55]]) {
      if (R() > keep) continue;
      const k = R() * TREES.length | 0, x = roadX(z) + rr(lo, hi) - (k === 2 ? 1.2 : .4);
      woods[k].push(card(TREES[k], x, z + rr(-1.2, 1.2), rr(hLo, hHi) * (k === 3 ? .8 : 1), rr(.62, .95), 1.1));
    }
    if (R() < .22) { const k = R() * 2 | 0, x = roadX(z) - rr(7.4, 9.2); woods[k].push(card(TREES[k], x, z, rr(7, 10), rr(.7, .95), 1.1)); }   // the odd tree leaning out on the valley side
  }
  // the valley: layers of treetops far below on the left, thickening and fading into the mist toward the horizon
  for (let z = 60; z > -230; z -= 4.2) for (const [lo, hi, hLo, hHi, keep] of [[16, 34, 10, 15, .8], [36, 70, 13, 20, .85], [72, 130, 16, 26, .85]]) {
    if (R() > keep) continue;
    const k = R() * TREES.length | 0, x = roadX(z) - rr(lo, hi);
    valley[k].push(card(TREES[k], x, z + rr(-2, 2), rr(hLo, hHi), rr(.5, .85), 1.15));
  }
  // the hero: one big old tree at the right curb near the start, the way the photograph's trunk fills its corner
  woods[2].push(card(TREES[2], roadX(17) + 8.2, 17, 19, .7, 1.15));
  woods.forEach((l, k) => l.length && cards(l.sort((a, b) => a[2] - b[2]), TREES[k], [.62, .86, .58], 1, { rim: .8, sway: .2 }));
  valley.forEach((l, k) => l.length && cards(l.sort((a, b) => a[2] - b[2]), TREES[k], [.5, .72, .56], .6, { rim: .4, sway: .12, hz: 2.4 }));
  progress(.4, 'Raising the canopy…'); await wait();

  // the roof: masses of leaves held high over the right half of the road and the bank, leaving the valley side open
  { const MASS = ['fol_dense_bush', 'fol_flowering_bush', 'fol_low_wide_bush'], by = {};
    for (let z = 30; z > -135; z -= 8) {
      const k = pick(MASS), w = rr(8, 12), h = w * rr(.42, .6), a = aspect(k), hh = a > w / h ? w / a : h, x = roadX(z) + rr(-1, 5.5);
      (by[k] = by[k] || []).push([x, groundY(x, z) + rr(10, 13.5), z, hh * a, hh, rr(.55, .8)]);
    }
    for (const k in by) cards(by[k], k, [.5, .78, .46], .8, { rim: .5, sway: .16 }); }

  // undergrowth along both curbs
  { const fringe = {}, put = (k, x, z, h, s) => (fringe[k] = fringe[k] || []).push(card(k, x, z, h, s));
    const EDGE = ['fol_fern_clump', 'fol_dense_bush', 'fol_tall_wild_grass', 'fol_broadleaf_plant', 'fol_low_wide_bush', 'fol_thorny_shrub', 'fol_fern_clump'];
    for (const side of [-1, 1]) for (let z = 40; z > -140; z -= 1.7) {
      if (R() < .25) continue;
      const off = RW + rr(1.0, 3.6);
      put(pick(EDGE), roadX(z) + side * off, z + rr(-.5, .5), rr(.8, 2.1) * (1 + (off - RW) * .08), rr(.6, .95));
    }
    for (const k in fringe) cards(fringe[k].sort((a, b) => a[2] - b[2]), k, [.5, .8, .5], .7, { rim: .6, sway: .1 }); }
  progress(.7, 'Soaking everything…'); await wait();

  // ---------- air: mist lying in the valley, low mist on the road, a pale glow over the crest, falling leaves ----------
  const radial = rgb => tex(canvas(128, 128, g => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, `rgba(${rgb},1)`); q.addColorStop(.4, `rgba(${rgb},.35)`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }));
  const wisp = rgb => tex(canvas(256, 64, g => { for (let i = 0; i < 70; i++) { const x = rr(34, 222), y = rr(22, 42), r = rr(8, 22), q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${rgb},${.22 * (1 - Math.abs(x - 128) / 110)})`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); } }));
  const wisps = wisp('190,220,205');
  const mist = [];
  for (let i = 0; i < 34; i++) {   // the first dozen sit on the road, the rest drift through the valley below
    const z = rr(-112, 26), onRoad = i < 12, x = roadX(z) + (onRoad ? rr(-6, 6) : -rr(20, 70)), w = onRoad ? rr(30, 70) : rr(60, 130);
    const y = onRoad ? roadY(z) + rr(.5, 2.4) : roadY(z) - rr(7, 15);
    const s = new T.Sprite(new T.SpriteMaterial({ map: wisps, transparent: true, opacity: .4, depthWrite: false, fog: false })); s.position.set(x, y, z); s.scale.set(w, w * (onRoad ? .16 : .22), 1);
    s.userData = { x, a: onRoad ? rr(.25, .5) : rr(.4, .7), ph: R() * 9, drift: rr(2, 6) }; grp.add(s); mist.push(s);
  }
  const glow = new T.Sprite(new T.SpriteMaterial({ map: radial('215,245,225'), transparent: true, opacity: .4, depthWrite: false, fog: false, blending: T.AdditiveBlending }));
  glow.position.set(roadX(-106), roadY(-106) + 5, -106); glow.scale.set(46, 34, 1); grp.add(glow);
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
    bounds: { x0: OX - 40, x1: OX + 40, z0: OZ + Z_END, z1: OZ + Z_START },
    amb: [.7, .9, .78], fog: 0x1d3a32, fogD: .0105,
    air: { shelter: .62, hiss: .55, patter: 1.9, roar: .6, wind: .6, splash: [OX - 16, OZ - 112, OX + 16, OZ + 32] },   // under the canopy: less falls, and it drums on the leaves
    reset() {},
    elev(x, z) { return groundY(x - OX, z - OZ); },
    col(o) { const c = OX + roadX(o.z - OZ); if (o.x > c + WALK) o.x = c + WALK; else if (o.x < c - WALK) o.x = c - WALK; },
    pose(P, pos, tgt) {   // behind the drifter and above the road, looking up the slope as it bends: the view leans toward the next stretch
      const tall = Math.max(1, 1.35 / (innerWidth / innerHeight)), pz = P.z - OZ;
      const ahead = roadX(pz - 30), x = (P.x - OX) * .75 + ahead * .25;
      pos.set(OX + x, roadY(pz + 3) + 5.6, P.z + 11);
      tgt.set(OX + (P.x - OX) * .35 + ahead * .65, roadY(pz - 30) + (tall > 1.5 ? 1.0 : 1.9), P.z - 30); return 0;
    },
    update(t, cam, fog, W, P) {
      const { rain, flash } = W, dry = 1 - .12 * W.wet;
      wx.update(W, 1);
      sky.position.set(cam.x - OX, cam.y, cam.z - OZ);
      u.uT.value = t; u.uFog.value.copy(fog); u.uRain.value = Math.max(Math.min(1, rain), W.cloud * .85); u.uCloud.value = W.cloud; u.uFlash.value = flash;
      uWd.value = Math.min(2, .5 + W.windNow * .45);
      for (const s of mist) { const q = s.userData; s.position.x = q.x + Math.sin(t * .05 + q.ph) * q.drift; s.material.opacity = Math.min(.8, q.a * (.85 + .15 * Math.sin(t * .13 + q.ph * 3)) * (.5 + .5 * W.mist)); }
      glow.material.opacity = (.42 - .22 * Math.min(1, rain)) * dry; glow.position.x = roadX(-106) + Math.sin(t * .1) * 1.5;
      { const p = lg.attributes.position, px = P.x - OX, pz = P.z - OZ, by = groundY(px, pz);   // a few leaves let go and drift down
        leaves.forEach(([x, y, z, ph, v], i) => { const yy = (y - (t * v * .55 + ph) % 9 + 9) % 9; p.setXYZ(i, px + x + Math.sin(t * .6 + ph * 2) * 1.2, by + yy, pz + z + Math.cos(t * .5 + ph) * .9); });
        p.needsUpdate = true; lp.material.opacity = .5 + .3 * Math.min(1, W.windNow * .4); }
    },
    setVisible(v) { grp.visible = v; },
  };
  return API;
}
