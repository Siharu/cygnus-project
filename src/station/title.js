// ===== TITLE SCREEN — the overlook above WNCORE Station. Its own small scene; disposed when play begins.
// Sky: the game's createSky (city_sea.js), turned as on the overlook map. Everything else is existing game art.
//   const TITLE = await buildTitle({ T, IM, META })   TITLE.scene .camera  .update(t, W, aspect)  .dispose()
import { createSky, SKY_GLSL, createSkyUniforms, syncSkyUniforms } from './city_sea.js';
import { bakeCleanSheet } from './player_sprites.js';

const FLOOR = -40, ST = { x: 40, z: -168 };
const CLEAR = { x: 38, z: -167, rx: 33, rz: 20 };
const SKY_YAW = Math.PI;
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
const TITLE_AIR = `vec3 titleAir(vec3 d,vec3 fog,float rain,float t){
 vec3 c=skyCol(d,fog,rain,t);
 float sunset=smoothstep(-.08,.035,uSun.y)*(1.-smoothstep(.20,.40,uSun.y));
 float facing=pow(max(0.,dot(normalize(vec3(d.x,.08,d.z)),normalize(vec3(uSun.x,.08,uSun.z)))),7.);
 float l=dot(c,vec3(.22,.55,.23));
 return mix(c,mix(vec3(l)*vec3(.90,1.01,1.12),c,.35+.45*facing),sunset*.48);
}`;
const HAZE = `uniform mat3 uSky;${TITLE_AIR}
float hh(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);}float hn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}
vec3 haze(vec3 c,float d,vec3 w){
 c*=.74+.52*smoothstep(.3,.75,hn(w.xz*.017+vec2(uT*.018,uT*.007)));
 c*=mix(.62,1.,smoothstep(30.,120.,d));
 float far=smoothstep(70.,430.,d);
 vec3 farTint=mix(vec3(.8,.95,1.35),vec3(.96,1.02,1.10),uDay);
 farTint=mix(farTint,vec3(1.02,.96,1.08),uTwil*.7);
 c=mix(c,vec3(dot(c,vec3(.3,.55,.15)))*farTint,far*.75);
 vec3 vd=normalize(w-cameraPosition);
 vec3 airFar=titleAir(uSky*normalize(vec3(vd.x,.04,vd.z)),uFog,uRain,uT);
 vec3 airNear=mix(airFar*.60,airFar*.88,uDay);
 vec3 air=mix(airNear,airFar,smoothstep(140.,500.,d));
 c=mix(c,air,max(1.-exp(-max(d-45.,0.)/215.),smoothstep(14.,90.,d)*.2)*.94);
 float bank=smoothstep(.38,.8,hn(w.xz*.021+vec2(uT*.03,0.))*.65+hn(w.xz*.063-vec2(uT*.045,uT*.01))*.35);
 float low=1.-smoothstep(${FLOOR + 2}.,${FLOOR + 17}.,w.y);
 c=mix(c,airFar*1.05,bank*low*smoothstep(60.,190.,d)*.72);
 return c+uFlash*.12;}`;

export async function buildTitle({ T, IM, META }) {
  const R = mulberry(0x7171), rr = (a, b) => a + R() * (b - a), pick = a => a[R() * a.length | 0];
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(52, 16 / 9, .5, 1400);
  const owned = [], keep = o => (owned.push(o), o);
  const u = createSkyUniforms(T, { uTitleOptics: { value: 1 }, uBands: { value: 36 }, uWind: { value: 1 }, uSky: { value: new T.Matrix3() } });
  const tex = (src, near, wrap) => { const t = keep(new T.Texture(src)); t.magFilter = near ? T.NearestFilter : T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; if (wrap) t.wrapS = t.wrapT = T.RepeatWrapping; t.needsUpdate = true; return t; };
  const mesh = (g, m) => { const o = new T.Mesh(keep(g), keep(m)); o.frustumCulled = false; scene.add(o); return o; };

  const sky = createSky(T, u); sky.rotation.set(0, SKY_YAW, 0); sky.updateMatrix(); u.uSky.value.setFromMatrix4(sky.matrix).transpose(); scene.add(sky); keep(sky.geometry); keep(sky.material);

  // ---------- valley floor and hills ----------
  const hill = (x, z) => {
    const side = smooth(60, 210, Math.abs(x - 20) + z * .1);
    const far = smooth(-230, -420, z);
    const h = side * (24 + 22 * noise(x * .016, z * .016)) + far * 26 * noise(x * .011 + 4, z * .014) + 7 * noise(x * .045, z * .045);
    return h * smooth(1, 1.9, Math.hypot((x - CLEAR.x) / CLEAR.rx, (z - CLEAR.z) / CLEAR.rz));
  };
  const trail = z => ST.x - 4 + Math.sin(z * .035) * 13 * smooth(-176, -230, z) + Math.sin(z * .05) * 4;
  const land = new T.PlaneGeometry(1500, 620, 250, 124).rotateX(-Math.PI / 2).translate(0, 0, -280);
  { const p = land.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, FLOOR + hill(p.getX(i), p.getZ(i))); }
  const vs = 'varying vec3 w;varying float d;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;d=length(p.xyz-cameraPosition);gl_Position=projectionMatrix*viewMatrix*p;}';
  const NOISE = 'float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}';
  mesh(land, new T.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: `uniform float uFlash,uT,uRain;uniform vec3 uFog;varying vec3 w;varying float d;${SKY_GLSL}${NOISE}${HAZE}
void main(){vec2 p=w.xz;float a=vn(p*.08),b=vn(p*.5);
 vec3 nG=mix(vec3(.015,.040,.045),vec3(.048,.100,.088),a*.65+b*.35)*mix(.78,1.12,uMoonLight);
 vec3 dG=mix(vec3(.14,.28,.12),vec3(.26,.42,.18),a*.65+b*.35);
 vec3 c=mix(nG,dG,uDay); c=mix(c,vec3(.18,.15,.16)*(.8+.4*b),uTwil*.6);
 float k=length((p-vec2(${CLEAR.x}.,${CLEAR.z}.))/vec2(${CLEAR.rx}.,${CLEAR.rz}.))+(vn(p*.17)-.5)*.35;
 c=mix(c,mix(vec3(.150,.135,.135),vec3(.30,.27,.22),uDay)*(.75+.5*b),smoothstep(1.05,.65,k));
 float tx=${ST.x - 4}.+sin(p.y*.035)*13.*smoothstep(-176.,-230.,p.y)+sin(p.y*.05)*4.;
 c=mix(c,mix(vec3(.19,.17,.18),vec3(.38,.32,.25),uDay),smoothstep(3.4,1.4,abs(p.x-tx))*step(p.y,-160.)*.85);
 gl_FragColor=vec4(haze(c,d,w),1.);}` }));

  // ---------- far ridges ----------
  const range = (z, H, body, seed) => {
    // Receding spurs follow a winding watershed. Bake relief once at menu creation.
    const g = new T.PlaneGeometry(2800, H * 1.55, 800, 30).rotateX(-Math.PI / 2);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), t = pos.getZ(i) / H + .775;
      const crest = .31 + .34 * (noise(x * .012, seed) - .5);
      const slope = Math.max(0, 1 - Math.abs(t - crest) / (t < crest ? crest : 1 - crest));
      const u = x + H * t * .24 + 14 * noise(x * .019 + seed, t * 3);
      const valley = .55 + .45 * smooth(40, 300, Math.abs(x - 40));
      const peak = .31 + .58 * noise(u * .006 + seed, 1) + .20 * noise(u * .028, seed);
      const ribs = Math.abs(noise(u * .053, seed + t * 2) - .5) * .26
        + .057 * noise(u * .125, seed + t * 6) + .026 * noise(x * .31, t * 13);
      pos.setXYZ(i, x, FLOOR - 3 + H * valley * (peak + ribs) * slope, z + H * (t - .31));
    }
    g.computeVertexNormals();
    mesh(g, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { ...u, body: { value: new T.Color().fromArray(body) } },
      vertexShader: 'varying vec3 ridgeN,w;void main(){ridgeN=normal;w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);} ',
      fragmentShader: `uniform float uT,uRain,uFlash;uniform vec3 uFog,body;varying vec3 ridgeN;uniform mat3 uSky;varying vec3 w;${SKY_GLSL}${NOISE}${TITLE_AIR}void main(){float up=clamp((w.y-(${FLOOR}.))/${H}.,0.,1.);
 vec3 vd=normalize(w-cameraPosition);
 vec3 mistC=titleAir(uSky*normalize(vec3(vd.x,.04,vd.z)),uFog,uRain,uT);
 vec3 nB=body*mix(.75,1.08,uMoonLight);
 vec3 dBody=body*vec3(1.6,1.9,1.9)+vec3(.14,.22,.30),tBody=mix(body*vec3(1.5,1.15,1.25),mistC*.65,.45);
 vec3 b=mix(nB,dBody,uDay);b=mix(b,tBody,uTwil*.75);
 vec3 n=normalize(ridgeN);
 float light=max(0.,dot(n,normalize(vec3(.85,.48,-.18))));
 float stone=vn(w.xy*.23+w.z*.12)-.5;
 vec3 c=b*vec3(.84,.97,1.)*(.59+.36*n.y+.15*stone);
 c+=mix(vec3(.19,.25,.32)*(.4+.6*uMoonLight),vec3(.37,.34,.29),uDay)
    *light*smoothstep(.22,.88,up)*(1.-.75*uRain);
 c=mix(c,mistC,.09+.32*uRain);
 c=mix(mistC,c,smoothstep(.05,.78,up+(vn(w.xy*.012+3.)-.5)*.35));gl_FragColor=vec4(c+uFlash*.1,1.);}` }));
  };
  range(-860, 150, [.19, .17, .31], 3.1); range(-700, 98, [.12, .13, .25], 11.7); range(-585, 58, [.075, .095, .19], 23.9);

  // ---------- upright cut-outs: forest, rocks, undergrowth. One draw call per image. ----------
  const batches = new Map();
  const card = (key, x, y, z, h, shade, near = 0, sway = 0) => {
    const id = key + '|' + near + '|' + (sway > 0);
    let b = batches.get(id); if (!b) batches.set(id, b = { key, near, sway, list: [] });
    const i = IM[key]; b.list.push([x, y, z, h * i.width / i.height, h, shade, R() < .5]);
  };
  const flush = () => { for (const { key, near, sway, list } of batches.values()) {
    list.sort((a, b) => a[2] - b[2]);
    const pos = [], uv = [], sh = [], ph = [], ix = [];
    list.forEach(([x, y, z, w, h, s, f], i) => {
      pos.push(x - w / 2, y, z, x + w / 2, y, z, x + w / 2, y + h, z, x - w / 2, y + h, z);
      uv.push(f ? 1 : 0, 0, f ? 0 : 1, 0, f ? 0 : 1, 1, f ? 1 : 0, 1); sh.push(s, s, s, s); const q = hash(x * 3.1, z * 7.7); ph.push(q, q, q, q);
      const b = i * 4; ix.push(b, b + 1, b + 2, b, b + 2, b + 3); });
    const g = new T.BufferGeometry(); g.setIndex(ix);
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('shade', new T.Float32BufferAttribute(sh, 1)); g.setAttribute('ph', new T.Float32BufferAttribute(ph, 1));
    mesh(g, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { ...u, map: { value: tex(IM[key]) }, tint: { value: new T.Color().fromArray(near ? [.36, .52, .60] : [.34, .56, .70]) }, sw: { value: sway } },
      vertexShader: 'attribute float shade,ph;uniform float uT,uWind,sw;varying vec2 q;varying float s,d;varying vec3 w;void main(){q=uv;s=shade;vec4 p=modelMatrix*vec4(position,1.);float gust=.35+.9*smoothstep(-.2,1.,sin(p.x*.045+p.z*.03-uT*.55)*sin(p.z*.017+uT*.21));float a=uT*(.8+ph*.9)+ph*6.283;p.x+=(sin(a)+.35*sin(a*2.7+uv.x*3.))*sw*uWind*gust*uv.y*uv.y;w=p.xyz;d=length(p.xyz-cameraPosition);gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: `uniform sampler2D map;uniform vec3 tint,uFog;uniform float uFlash,uT,uRain;varying vec2 q;varying float s,d;varying vec3 w;${SKY_GLSL}${HAZE}
void main(){vec4 t=texture2D(map,q);if(t.a<.42)discard;
 vec3 dt=mix(tint*mix(.78,1.08,uMoonLight),vec3(.96,1.02,.88),uDay);dt=mix(dt,vec3(.95,.76,.72),uTwil*.65);
 vec3 c=t.rgb*dt*s*(.55+.7*q.y)+vec3(.015,.022,.04)*q.y;
 if(texture2D(map,q+vec2(.012,.03)).a<.42)c+=mix(vec3(.10,.15,.30)*uMoonLight,vec3(.38,.36,.24),uDay+uTwil*.6)*q.y*s;
 gl_FragColor=vec4(haze(c,d,w),1.);}` }));
  } batches.clear(); };

  const TREES = ['fol_round_canopy_tree', 'fol_slim_canopy_tree', 'fol_wide_branching_tree', 'fol_young_tree', 'fol_banyan_tree'];
  for (let z = -22; z > -540; z -= z > -260 ? 3.4 : 5) {
    const half = 70 + -z * 1.25, step = z > -260 ? 3.9 : 6;
    for (let x = -half; x < half; x += step) {
      const px = x + rr(-2.3, 2.3), pz = z + rr(-1.9, 1.9);
      const k = Math.hypot((px - CLEAR.x) / CLEAR.rx, (pz - CLEAR.z) / CLEAR.rz) + (noise(px * .1, pz * .1) - .5) * .3;
      // the clearing, the sight line into it, the track out, and a few natural glades
      if (k < 1 || (pz < -170 && pz > -330 && Math.abs(px - trail(pz)) < 4) || noise(px * .028 + 9, pz * .028) > .76) continue;
      const stand = noise(px * .035, pz * .035), idx = Math.min(4, (stand * 4 + R() * 1.6) | 0);
      const front = pz > CLEAR.z && Math.abs(px - CLEAR.x) < CLEAR.rx * 1.3 ? .55 + .45 * smooth(1, 2.6, k) : 1;
      card(TREES[idx], px, FLOOR + hill(px, pz) - .6, pz, rr(5, 9.5) * (.7 + stand * .6) * (R() < .03 ? 1.6 : 1) * front, rr(.6, 1.2), 0, z > -110 ? .17 : z > -230 ? .08 : 0);
    }
  }
  // bare rock breaking out of the valley sides
  for (let i = 0; i < 46; i++) { const side = i % 2 ? 1 : -1, x = 20 + side * rr(90, 260), z = rr(-390, -90); card(pick(['rok_01', 'rok_02', 'rok_05', 'rok_08']), x, FLOOR + hill(x, z) - 1, z + 4, rr(8, 18), rr(.7, 1)); }

  // ---------- the station: the game's own buildings ----------
  const glowTex = rgb => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, `rgba(${rgb},1)`); q.addColorStop(.3, `rgba(${rgb},.35)`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return tex(c); };
  const warm = glowTex('255,180,90'), red = glowTex('255,60,48');
  const winGlows = [];
  const glow = (map, x, y, z, s, o = 1) => { const m = new T.Sprite(keep(new T.SpriteMaterial({ map, transparent: true, opacity: o, depthWrite: false, blending: T.AdditiveBlending }))); m.position.set(x, y, z); m.scale.set(s, s, 1); scene.add(m); return m; };
  const build = (key, x, z, h) => {
    const m = META[key], w = h * m.w / m.h, y = FLOOR - h * .035;
    mesh(new T.PlaneGeometry(w, h).translate(x, y + h / 2, z), new T.ShaderMaterial({ uniforms: { ...u, map: { value: tex(IM[key], true) } }, vertexShader: 'varying vec2 q;varying float d;varying vec3 w;void main(){q=uv;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;d=length(p.xyz-cameraPosition);gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: `uniform sampler2D map;uniform vec3 uFog;uniform float uFlash,uT,uRain;varying vec2 q;varying float d;varying vec3 w;${SKY_GLSL}${HAZE}void main(){vec4 t=texture2D(map,q);if(t.a<.4)discard;
 vec3 c=t.rgb*mix(vec3(1.5,1.4,1.5),vec3(1.06,1.03,.98),uDay)+vec3(.025,.028,.045)*(1.-uDay*.8);
 c=mix(c,c*vec3(1.12,.88,.82),uTwil*.65);
 c+=t.rgb*smoothstep(.45,.8,t.r-t.b*.4)*mix(.6,.12,uDay);
 gl_FragColor=vec4(haze(c,d*.66,w),1.);}` }));
    for (const g of (m.glows || []).slice(0, 2)) winGlows.push(glow(warm, x + (g[0] - .5) * w, y + (1 - g[1]) * h, z + .4, 2.6, .55));
    return { w, y };
  };
  const mast = build('bld_relay_station', ST.x, ST.z, 40);
  build('bld_utility_shed', ST.x - 17, ST.z + 6, 11); build('bld_maintenance_depot', ST.x + 21, ST.z + 3, 13);
  build('bld_water_tower', ST.x + 14, ST.z - 12, 20); build('bld_watchtower', ST.x - 25, ST.z - 8, 18); build('bld_residential_cottage', ST.x - 3, ST.z + 13, 8);
  const top = META.bld_relay_station.top;
  const beacon = glow(red, ST.x + (top[0] - .5) * mast.w, mast.y + (1 - top[1]) * 40, ST.z + .5, 9);
  const spill = glow(warm, ST.x - 2, FLOOR + 5, ST.z + 14, 34, .14);
  // stands of trees between the ledge and the station: the lower buildings show only in pieces
  for (const [cx, cz, n, tall] of [[ST.x - 24, -146, 9, 12], [ST.x - 8, -138, 5, 9], [ST.x + 8, -143, 8, 12.5], [ST.x + 27, -148, 8, 13], [ST.x - 33, -162, 5, 13], [ST.x + 34, -166, 5, 14]])
    for (let i = 0; i < n; i++) { const x = cx + rr(-6, 6), z = cz + rr(-4, 4); card(pick(['fol_slim_canopy_tree', 'fol_young_tree', 'fol_round_canopy_tree']), x, FLOOR + hill(x, z) - .8, z, tall * rr(.65, 1.15), rr(.55, .95), 0, .08); }
  // mist lying in the low ground, and between the ranges
  const wisp = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d'); for (let i = 0; i < 70; i++) { const x = rr(34, 222), y = rr(24, 40), r = rr(8, 22), q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(160,160,215,${.2 * (1 - Math.abs(x - 128) / 110)})`); q.addColorStop(1, 'rgba(160,160,215,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); } return tex(c); })();
  const mist = [[-90, 6, -120, 170, .6], [110, 8, -200, 200, .55], [-60, 10, -260, 260, .8], [70, 14, -330, 300, .7], [-190, 24, -390, 320, .75], [200, 22, -430, 340, .7], [0, 10, -480, 460, .85], [58, 5, -136, 74, .5], [8, 4, -150, 66, .42], [20, 8, -190, 150, .45], [-45, 5, -85, 90, .3]]
    .map(([x, y, z, w, a], i) => { const s = new T.Sprite(keep(new T.SpriteMaterial({ map: wisp, transparent: true, opacity: a, depthWrite: false }))); s.position.set(x, FLOOR + y, z); s.scale.set(w, w * .12, 1); s.userData = { x, ph: i * 1.7 }; scene.add(s); return s; });

  // ---------- the overlook: broken rock spurs with the game's soil and grass tiles on top ----------
  const soil = tex(IM.tile_soil0, false, true), grass = tex(IM.tile_grass1, false, true);
  const rockMat = () => new T.ShaderMaterial({ uniforms: { ...u, soil: { value: soil }, grass: { value: grass } }, side: T.DoubleSide,
    vertexShader: 'attribute float path;varying vec3 w;varying float pt;void main(){pt=path;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    extensions: { derivatives: true },
    fragmentShader: `uniform sampler2D soil,grass;uniform float uFlash,uDay,uTwil;varying vec3 w;varying float pt;${NOISE}
void main(){vec3 N=normalize(cross(dFdx(w),dFdy(w)));if(dot(N,cameraPosition-w)<0.)N=-N;
 float lit=.24+.95*max(dot(N,normalize(vec3(.55,.6,-.25))),0.);
 vec2 q=vec2(w.x+w.z,w.y);float s=vn(q*vec2(1.7,.35)),f=vn(q*5.),band=vn(vec2(w.y*1.4,w.x*.2));
 vec3 grit=vec3(vn(q*11.+w.z*3.));vec3 rock=(.82+.36*grit)*mix(vec3(.10,.095,.11),vec3(.36,.31,.30),s*.55+f*.25+band*.2);rock*=1.-smoothstep(.08,.0,abs(vn(q*vec2(1.1,.22))-.5))*.55;
 vec3 turf=texture2D(grass,w.xz*.22).rgb*vec3(1.05,1.02,.62)+vec3(.025,.022,.0),dirt=texture2D(soil,w.xz*.2).rgb*vec3(.92,.82,.84)+vec3(.03,.018,.02);
 float up=smoothstep(.55,.82,N.y)*smoothstep(-2.6,-.9,w.y);
 float path=smoothstep(.95,.35,pt+(vn(w.xz*1.8)-.5)*.7);
 vec3 c=mix(rock,mix(turf,dirt,path),up);
 c=mix(c,turf*.7,smoothstep(.58,.75,vn(q*.7+3.))*smoothstep(-7.,-1.,w.y)*(1.-up)*.8);
 vec3 dayScale=mix(vec3(1.),vec3(1.42,1.38,1.28),uDay); dayScale=mix(dayScale,vec3(1.30,.98,.96),uTwil*.75);
 c*=lit*mix(.28,1.,smoothstep(-30.,-1.,w.y))*dayScale;
 c+=mix(vec3(.22,.17,.22),vec3(.32,.29,.22),uDay)*smoothstep(-.9,-.14,w.y)*(1.-up);
 vec3 chasmFade=mix(mix(vec3(.10,.13,.25),vec3(.52,.70,.86),uDay),vec3(.44,.32,.44),uTwil*.8);
 c=mix(c,chasmFade,smoothstep(-8.,-38.,w.y)*.75);
 gl_FragColor=vec4(c+uFlash*.12,1.);}` });
  // rings: [z, centre x, half width, top y, trail centre x]
  const spur = rings => {
    const pts = [];
    for (let s = 0; s < rings.length - 1; s++) for (let k = 0; k < 5; k++) pts.push(rings[s].map((v, i) => v + (rings[s + 1][i] - v) * k / 5));
    pts.push(rings[rings.length - 1]);
    const pos = [], path = [], ix = [], N = 17;
    pts.forEach(([z, cx, hw, ty, px], r) => {
      // across: down the left face, over the top, down the right face
      const prof = [[-2.8, -44], [-2.3, -22], [-2.05, -11], [-1.65, -6], [-2.05, -2.5], [-1.55, -1.1], [-.96, -.14], [-.5, .04], [0, .1], [.5, .04], [.96, -.14], [1.55, -1.1], [2.05, -2.5], [1.65, -6], [2.05, -11], [2.3, -22], [2.8, -44]];
      prof.forEach(([a, dy], j) => {
        const face = dy < -.5, jag = face ? (noise(j * 3.1, r * .55) - .5) * hw * .8 + (noise(j * 7, r * 1.9) - .5) * .7 : (noise(j * 2, r * .8) - .5) * .25;
        const out = Math.abs(a) > 1 ? Math.sign(a) * (1 + (Math.abs(a) - 1) * Math.min(1, 2.2 / hw)) : a; // wide shoulders keep steep faces
        const x = cx + out * hw + jag * Math.sign(a || 1), y = ty + dy + (face ? (noise(r * .9, j) - .5) * 1.8 : (noise(x * .9, z * .9) - .5) * .3);
        pos.push(x, y, z + (face ? (noise(r, j * 5) - .5) * 1.6 : 0)); path.push(Math.abs(x - px));
        if (r && j) { const b = r * N + j, c = b - N; ix.push(c - 1, b - 1, c, c, b - 1, b); } });
    });
    // close the far end
    const last = (pts.length - 1) * N; for (let j = 1; j < N - 1; j++) ix.push(last, last + j, last + j + 1);
    const g = new T.BufferGeometry(); g.setIndex(ix); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('path', new T.Float32BufferAttribute(path, 1));
    mesh(g, rockMat());
  };
  // the way out to the edge
  const main = [[14, -5.4, 6, -.5, -4.6], [8, -4.2, 3.6, -.25, -3.5], [4, -2.7, 2.3, -.3, -2.9], [1, -2.2, 2.1, -.1, -2.1], [-1.5, -1.7, 2.2, .05, -1.8], [-3.6, -1.7, 1.5, -.05, -1.7], [-4.6, -1.8, .5, -.8, -1.8]];
  spur(main);
  // a shoulder of the same cliff to the left, and a lower one to the right
  spur([[12, -22, 8, 1.2, 99], [2, -17, 5.4, 1.6, 99], [-7, -18, 4.6, .6, 99], [-13, -19, 2.6, -1.2, 99], [-16, -19.5, .8, -4, 99]]);
  spur([[13, 17, 7, -3.2, 99], [4, 17.5, 4.8, -3.8, 99], [-3, 18, 3, -6, 99], [-6, 18, 1, -9, 99]]);

  // stones, moss and undergrowth on the rock
  const at = z => { for (let i = 1; i < main.length; i++) if (z >= main[i][0]) { const a = main[i - 1], b = main[i], k = (z - b[0]) / (a[0] - b[0]); return b.map((v, j) => v + (a[j] - v) * k); } return main[main.length - 1]; };
  const SMALL = ['grass_tuft', 'grass_tuft', 'fol_tall_wild_grass', 'fol_fern_clump', 'fol_creeping_groundcover'];
  for (let i = 0; i < 330; i++) { const z = rr(-4, 9), [, cx, hw, ty, px] = at(z), x = cx + rr(-1, 1) * hw;
    if (Math.abs(x - px) < .75) continue; const edge = Math.abs(x - cx) > hw * .7;
    card(pick(SMALL), x, ty - .06, z, rr(.18, edge ? .72 : .45), rr(.7, 1.25), 1, .04); }
  for (let i = 0; i < 38; i++) { const z = rr(-4, 8), [, cx, hw, ty, px] = at(z), side = R() < .5 ? -1 : 1, x = cx + side * hw * rr(.65, 1.05); if (Math.abs(x - px) < .8) continue; card(pick(['rok_01', 'rok_02', 'rok_05', 'rok_08']), x, ty - .2, z, rr(.3, .9), rr(.7, 1), 1); }
  for (let i = 0; i < 200; i++) { const z = rr(-12, 9), x = rr(-24, -13.5); card(pick([...SMALL, 'fol_dense_bush', 'fol_low_wide_bush']), x, .5 + (z > -4 ? .6 : -.4), z, rr(.5, 1.5), rr(.55, 1), 1, .05); }
  for (let i = 0; i < 90; i++) card(pick(['grass_tuft', 'fol_fern_clump', 'fol_dense_bush']), rr(14, 22), -3.8, rr(-3, 9), rr(.5, 1.4), rr(.5, .9), 1, .05);
  for (const [k, x, y, z, h] of [['fol_slim_canopy_tree', -19, 1, -6, 8], ['fol_young_tree', -15.5, .9, -3, 4.2], ['fol_wide_branching_tree', -22, 1, 1, 9], ['fol_dense_bush', -7.2, -.4, 6.5, 1.6], ['fol_fern_clump', .4, -.5, 6, 1.3]]) card(k, x, y, z, h, .75, 1, .08);
  for (const side of [-1, 1]) for (let z = -4.3; z < 7; z += rr(1.1, 2.4)) { const [, cx, hw, ty, px] = at(z), x = cx + side * hw * rr(.98, 1.2); if (Math.abs(x - px) < .9) continue;
    const h = rr(.55, 1.3); card(pick(['rok_01', 'rok_02', 'rok_05', 'rok_08']), x, ty - h * .72, z, h, rr(1.1, 1.6), 1); card(pick(['grass_tuft', 'fol_fern_clump', 'fol_tall_wild_grass']), x - side * .1, ty - .12, z + .2, rr(.25, .55), rr(.8, 1.25), 1, .05); }
  // growth and stone over the left shoulder, so its facets never read as bare polygons
  for (let i = 0; i < 520; i++) { const z = rr(-12, 9), cx = z > 2 ? -22 + (z - 2) * -0 : -17.5, hw = z > 2 ? 7 : z > -7 ? 5 : 3, x = cx + rr(-1, 1.12) * hw, y = z > 2 ? 1.45 : z > -7 ? 1.45 + (z - 2) * .11 : -.1 + (z + 7) * .25;
    const stone = R() < .09; card(stone ? pick(['rok_01', 'rok_02', 'rok_05', 'rok_08']) : pick([...SMALL, 'fol_low_wide_bush', 'fol_dense_bush']), x, y - (stone ? .45 : .12), z, stone ? rr(.7, 1.7) : rr(.35, 1.05), rr(.55, 1.05), 1, stone ? 0 : .05); }
  // brush down the broken face of the left shoulder, and dark growth leaning into the frame edges
  for (let i = 0; i < 210; i++) { const z = rr(-10, 9), y = rr(-5, .9), cx = z > 2 ? -22 : -17.5, hw = z > 2 ? 7.4 : z > -7 ? 5 : 2.8;
    card(pick(['fol_dense_bush', 'fol_low_wide_bush', 'fol_fern_clump', 'fol_tall_wild_grass']), cx + hw + rr(-.7, 1.2) - Math.min(0, y) * .3, y, z, rr(.5, 1.5), rr(.35, .75), 1, .06); }
  for (const [k, x, y, z, h] of [['fol_slim_canopy_tree', 15.5, -6, -2, 9.5], ['fol_young_tree', 17, -5, 1.5, 6], ['fol_dense_bush', 13.6, -4.4, 0, 2.2]]) card(k, x, y, z, h, .42, 1, .09);
  flush();

  // ---------- the drifter, seen from behind (idle atlas row 0 = facing away) ----------
  const frames = tex(bakeCleanSheet(IM.player_idle, 6, 8, true), true); frames.minFilter = T.NearestFilter; frames.generateMipmaps = false; frames.repeat.set(1 / 6, 1 / 8);
  const P = { x: -1.75, z: -2.7 }, PH = 2.2, ground = at(P.z)[3] + .06;
  const man = mesh(new T.PlaneGeometry(PH * 66 / 98, PH).translate(0, PH / 2, 0), new T.MeshBasicMaterial({ map: frames, alphaTest: .4, color: new T.Color(.95, .94, .96) }));
  man.position.set(P.x, ground - .12, P.z);
  const shadow = mesh(new T.CircleGeometry(.55, 16).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0x04060a, transparent: true, opacity: .5, depthWrite: false }));
  shadow.position.set(P.x, ground + .03, P.z); shadow.scale.z = .6;

  const _lk = { fogHex: 0, fogD: 0, amb: [0, 0, 0], fogT: [0, 0, 0] };
  return {
    scene, camera,
    update(t, W, aspect, tod = null) {
      const day = tod ? tod.daylight : 0, twil = tod ? tod.twilight : 0, lampK = tod ? tod.lampFactor : 1;
      syncSkyUniforms(u, tod, W, t);
      u.uWind.value = Math.min(2.2, .55 + W.windNow * .5);
      if (tod) {
        tod.mapLook(3, W, _lk);
        u.uFog.value.fromArray(_lk.fogT);
      } else {
        u.uFog.value.fromArray(W.fogT);
      }
      // hold the horizontal view on narrow screens, so the station never leaves the frame
      const fov = aspect >= 1.7 ? 50 : 2 * Math.atan(Math.tan(25 * Math.PI / 180) * 1.7 / Math.max(.9, aspect)) * 180 / Math.PI;
      if (camera.aspect !== aspect || camera.fov !== fov) { camera.aspect = aspect; camera.fov = fov; camera.updateProjectionMatrix(); }
      camera.position.set(Math.sin(t * .071) * .28, 5.6 + Math.sin(t * .113) * .12, 9.6);
      camera.lookAt(Math.sin(t * .053) * .25, 2.7, -6);
      sky.position.copy(camera.position);
      frames.offset.set((Math.floor(t * 3) % 6) / 6, 7 / 8);
      man.scale.set(1 - .006 * Math.sin(t * 1.7), 1 + .01 * Math.sin(t * 1.7), 1);
      man.material.color.setRGB(.95 + day * .10 + twil * .10, .94 + day * .08 - twil * .03, .96 - day * .04 - twil * .08);
      beacon.material.opacity = (Math.sin(t * 2.4) > -.1 ? 1 : .15) * (.35 + .65 * lampK);
      spill.material.opacity = (.2 + .03 * Math.sin(t * 5.3) * Math.sin(t * 9)) * lampK;
      for (const wg of winGlows) wg.material.opacity = .55 * lampK;
      const mR = 1 + day * .24 + twil * .14, mG = 1 + day * .22 + twil * .02, mB = 1 + day * .18 + twil * .04;
      for (const s of mist) { s.position.x = s.userData.x + Math.sin(t * .045 + s.userData.ph) * 16; s.material.color.setRGB(mR, mG, mB); }
    },
    dispose() { for (const o of owned) o.dispose(); scene.clear(); owned.length = 0; },
  };
}
