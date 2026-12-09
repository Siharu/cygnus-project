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

// moonlight: a shadow map drawn once from the moon's side (everything here stands still), plus one warm lamp
const MOON = [-.5, .68, -.54];           // toward the moon: high, to the left and ahead, so shadows fall back across the road
const LAMP_Z = 12;
const LIGHT_GLSL = `uniform sampler2D uSM;uniform mat4 uSMat;uniform vec3 uLampP;uniform float uMoon,uLamp;
#include <packing>
float moonVis(vec3 wp){vec4 q=uSMat*vec4(wp,1.);vec3 s=q.xyz/q.w*.5+.5;if(s.x<0.||s.x>1.||s.y<0.||s.y>1.)return 1.;float v=0.;
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)v+=step(s.z-.0025,unpackRGBAToDepth(texture2D(uSM,s.xy+vec2(float(i),float(j))/1400.)));return v/9.;}
vec3 lampLight(vec3 wp){vec3 v=wp-uLampP;float k=max(0.,1.-length(v*vec3(1.,.7,1.))/11.);return vec3(1.,.62,.28)*k*k*uLamp;}`;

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
  const u = { uT: { value: 0 }, uFog: { value: new T.Color() }, uRain: { value: 0 }, uFlash: { value: 0 }, uCloud: { value: 0 }, uDay: { value: 0 }, uTwil: { value: 0 }, uSun: { value: new T.Vector3(-0.32, 0.36, 0.88).normalize() } };
  const wx = createWet(T);
  const sky = createSky(T, u); sky.rotation.set(-.085, Math.PI - .55, 0); sky.updateMatrix(); grp.add(sky);

  // soft air, wetter and lighter toward the distance across night, dawn, day, and dusk
  const HAZE = `uniform float uHaze;vec3 haze(vec3 c,float d){
   vec3 nAir=mix(vec3(.035,.06,.095),vec3(.13,.18,.27),smoothstep(30.,230.,d));
   vec3 dAir=mix(vec3(.42,.56,.68),vec3(.64,.74,.82),smoothstep(30.,230.,d));
   vec3 tAir=mix(vec3(.32,.26,.36),vec3(.52,.40,.46),smoothstep(30.,230.,d));
   vec3 air=mix(nAir,dAir,uDay);air=mix(air,tAir,uTwil*.8);
   air=mix(air,uFog*1.5,uRain*.25);return mix(c,air,smoothstep(22.,210.,d*uHaze)*.88)+uFlash*.12;
  }`;
  const vs = 'varying vec3 w;varying float d;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;d=length(p.xyz-cameraPosition);gl_Position=projectionMatrix*viewMatrix*p;}';

  const moonRT = new T.WebGLRenderTarget(2048, 2048, { minFilter: T.NearestFilter, magFilter: T.NearestFilter });
  const lit = { uSM: { value: moonRT.texture }, uSMat: { value: new T.Matrix4() }, uLampP: { value: new T.Vector3(OX + roadX(LAMP_Z) - 3, roadY(LAMP_Z) + 5, OZ + LAMP_Z) }, uMoon: { value: 1 }, uLamp: { value: 1 } };
  const casters = [];   // [mesh, texture or null]

  // ---------- ground: a real slope. Lush verge, asphalt, a concrete curb, a yellow edge line, rain sheen toward the crest ----------
  const gcv = canvas(1024, 1024, g => { for (let i = 0; i < 4; i++) g.drawImage(img['tile_grass' + i], (i % 2) * 512, (i >> 1) * 512, 512, 512); });
  const gtex = new T.Texture(gcv); gtex.wrapS = gtex.wrapT = T.RepeatWrapping; gtex.magFilter = T.LinearFilter; gtex.minFilter = T.LinearMipmapLinearFilter;
  gtex.anisotropy = ren ? Math.min(8, ren.capabilities.getMaxAnisotropy()) : 1; gtex.needsUpdate = true;
  const land = new T.PlaneGeometry(280, 440, 140, 220).rotateX(-Math.PI / 2).translate(0, 0, -130);
  const ground = new T.Mesh(land, new T.ShaderMaterial({
    uniforms: { ...u, ...wx.uniforms, ...lit, map: { value: gtex } },
    vertexShader: `${GLSL_H}varying vec3 w;varying float d;void main(){vec4 p=modelMatrix*vec4(position,1.);p.y+=gYg(position.x,position.z);w=p.xyz;d=length(p.xyz-cameraPosition);gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader: `uniform sampler2D map;uniform float uT,uFlash,uRain;uniform vec3 uFog;varying vec3 w;varying float d;${SKY_GLSL}${WET_GLSL}${HAZE}${GLSL_H}${LIGHT_GLSL}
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
 // years without upkeep: cracks, moss creeping in from the edges, washed-in dirt, fallen leaves
 float wr=n(p*.9)*1.3+n(p*3.1)*.35;
 float cr=smoothstep(.035,.008,abs(fb(p*.55+wr*.35)-.5))+smoothstep(.03,.008,abs(fb(p*1.35+7.+wr*.2)-.5))*smoothstep(.45,.65,fb(p*.16+3.));
 c*=1.-.6*clamp(cr,0.,1.)*road;
 float dirt=smoothstep(.5,.72,fb(p*.33+11.)+smoothstep(-1.8,0.,rd)*.22);
 c=mix(c,vec3(.085,.072,.05)*(.7+.6*n(p*17.)),dirt*.7*(road+curb));
 float moss=smoothstep(.5,.68,fb(p*.8+23.)+smoothstep(-1.5,.4,rd)*.24+clamp(cr,0.,1.)*.2);
 c=mix(c,g*(.75+.7*n(p*11.)),moss*.85*max(road,curb));
 { vec2 cell=floor(p*4.2),f=fract(p*4.2)-.5;float h=fract(sin(dot(cell,vec2(127.1,311.7)))*43758.5453),an=h*40.;
   f=mat2(cos(an),-sin(an),sin(an),cos(an))*f;
   float leaf=step(h,.07+.3*smoothstep(.42,.7,fb(p*.5+31.)))*smoothstep(.42,.3,length(f*vec2(1.,2.1)))*(1.-smoothstep(30.,60.,d));
   c=mix(c,mix(vec3(.16,.105,.04),vec3(.1,.13,.05),fract(h*61.)),leaf*(road+curb)); }
 c=wet(c,p,.12+.88*road,d);
 // the rain sheen: the road mirrors the pale sky, strongest at grazing angles (far up the slope), patchy where it has drained
 vec3 V=normalize(cameraPosition-w);float gr=pow(1.-clamp(V.y,0.,1.),2.2);
 float pch=.45+.55*fb(p*vec2(.35,.12)+vec2(1.7,uT*.01));
 vec3 sk=mix(mix(vec3(.17,.24,.38),vec3(.58,.72,.86),uDay),vec3(.55,.42,.52),uTwil*.75);
 sk=mix(sk,uFog*1.8+vec3(.06,.08,.12),uRain);
 // moonlight / sunlight where the canopy lets it through
 float mv=moonVis(w)*uMoon;
 vec3 nLit=mix(vec3(.34,.46,.62),vec3(1.15,1.45,2.0),mv);
 vec3 dLit=mix(vec3(.78,.86,.92),vec3(1.65,1.62,1.48),mv);
 vec3 tLit=mix(vec3(.56,.52,.66),vec3(1.38,1.12,1.02),mv);
 vec3 litM=mix(nLit,dLit,uDay);litM=mix(litM,tLit,uTwil*.75);
 c*=litM;
 c+=mix(vec3(.018,.028,.048),vec3(.035,.045,.050),uDay)*mv;
 c+=sk*gr*road*(.2+.5*uWet)*pch*(.18+.55*mv)*(1.+uDay*.65);
 c+=sk*gr*curb*uWet*.1*(1.+uDay*.8);
 vec3 lp=lampLight(w);c+=(c*5.+vec3(.05,.035,.015))*lp;
 gl_FragColor=vec4(haze(c,d),1.);}`,
  }));
  ground.frustumCulled = false; grp.add(ground);
  progress(.15, 'Laying the asphalt…'); await wait();

  // ---------- upright cut-outs (a list of [x, y, z, w, h, shade]) ----------
  const uWd = { value: 1 };
  const cards = (list, key, tint, lift, { rim = 0, sway = 0, rimc = [.12, .2, .3], hz = 1, near = 1 } = {}) => {
    const pos = [], uv = [], sh = [], ix = [];
    list.forEach(([x, y, z, w, h, s], i) => { const f = R() < .5;
      pos.push(x - w / 2, y, z, x + w / 2, y, z, x + w / 2, y + h, z, x - w / 2, y + h, z);
      uv.push(f ? 1 : 0, 0, f ? 0 : 1, 0, f ? 0 : 1, 1, f ? 1 : 0, 1); sh.push(s, s, s, s);
      const b = i * 4; ix.push(b, b + 1, b + 2, b, b + 2, b + 3); });
    const g = new T.BufferGeometry(); g.setIndex(ix);
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('shade', new T.Float32BufferAttribute(sh, 1));
    const m = new T.Mesh(g, new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: { ...u, ...lit, uAmb: wx.uniforms.uAmb, uHaze: wx.uniforms.uHaze, map: { value: texOf(key) }, tint: { value: new T.Color().fromArray(tint) }, lift: { value: lift }, rim: { value: rim }, rimc: { value: new T.Color().fromArray(rimc) }, sway: { value: sway }, uWd, hzm: { value: hz }, uNear: { value: near } },
      vertexShader: 'attribute float shade;uniform float uT,sway,uWd;varying vec2 q;varying float s,d;varying vec3 wp;void main(){q=uv;s=shade;vec4 p=modelMatrix*vec4(position,1.);float wv=sin(uT*1.15+position.x*.6+position.z)+.55*sin(uT*.43-position.x*.08-position.z*.05);p.x+=wv*sway*uWd*uv.y*uv.y;wp=p.xyz;d=length(p.xyz-cameraPosition);gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: `uniform sampler2D map;uniform vec3 tint,uAmb,uFog,rimc;uniform float lift,rim,uFlash,uRain,hzm,uNear,uDay,uTwil;varying vec2 q;varying float s,d;varying vec3 wp;${HAZE}${LIGHT_GLSL}
void main(){vec4 t=texture2D(map,q);if(t.a<.42)discard;
 if(uNear>.5&&d<17.&&fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))>smoothstep(6.,17.,d))discard; // near foliage dithers away so it never blocks the view
 vec3 c=t.rgb*tint*s*(.5+.75*q.y)+vec3(.02,.04,.03)*q.y*lift;
 float over=texture2D(map,q+vec2(.012,.03)).a;float mv=moonVis(wp+vec3(${MOON[0]},${MOON[1]},${MOON[2]})*.6)*uMoon;
 vec3 nLit=mix(vec3(.4,.52,.68),vec3(.95,1.12,1.4),mv);
 vec3 dLit=mix(vec3(.68,.78,.84),vec3(1.12,1.10,1.02),mv);
 c*=mix(nLit,dLit,clamp(uDay+uTwil*.5,0.,1.));
 if(over<.42)c+=mix(rimc,vec3(.55,.52,.38),uDay+uTwil*.6)*rim*q.y*s*(.15+mv); // moonlit / sunlit rim on exposed leaf edges
 c+=(t.rgb*1.8+.02)*lampLight(wp);
 c*=uAmb;gl_FragColor=vec4(haze(c,d*hzm),1.);}`,
    }));
    m.frustumCulled = false; grp.add(m); casters.push([m, texOf(key)]); return m;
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
    if (R() < .22 && (z < -34 || z > 8)) { const k = R() * 2 | 0, x = roadX(z) - rr(7.4, 9.2); woods[k].push(card(TREES[k], x, z, rr(7, 10), rr(.7, .95), 1.1)); }   // the odd tree leaning out on the valley side
  }
  // the valley: layers of treetops far below on the left, thickening and fading into the mist toward the horizon
  for (let z = 60; z > -230; z -= 4.2) for (const [lo, hi, hLo, hHi, keep] of [[16, 34, 10, 15, .8], [36, 70, 13, 20, .85], [72, 130, 16, 26, .85]]) {
    if (R() > keep) continue;
    const k = R() * TREES.length | 0, x = roadX(z) - rr(lo, hi);
    if (z > -34 && z < 8 && x - roadX(z) > -24) continue;   // sight line to the hut
    valley[k].push(card(TREES[k], x, z + rr(-2, 2), rr(hLo, hHi), rr(.5, .85), 1.15));
  }
  // the hero: one big old tree at the right curb near the start, the way the photograph's trunk fills its corner
  woods[2].push(card(TREES[2], roadX(17) + 8.2, 17, 19, .7, 1.15));
  woods.forEach((l, k) => l.length && cards(l.sort((a, b) => a[2] - b[2]), TREES[k], [.4, .56, .55], .5, { rim: .8, sway: .2 }));
  valley.forEach((l, k) => l.length && cards(l.sort((a, b) => a[2] - b[2]), TREES[k], [.34, .48, .56], .35, { rim: .4, sway: .12, hz: 2.4 }));
  progress(.4, 'Raising the canopy…'); await wait();

  // the roof: masses of leaves held high over the right half of the road and the bank, leaving the valley side open
  { const MASS = ['fol_dense_bush', 'fol_flowering_bush', 'fol_low_wide_bush'], by = {};
    for (let z = 30; z > -135; z -= 8) {
      const k = pick(MASS), w = rr(8, 12), h = w * rr(.42, .6), a = aspect(k), hh = a > w / h ? w / a : h, x = roadX(z) + rr(-1, 5.5);
      (by[k] = by[k] || []).push([x, groundY(x, z) + rr(10, 13.5), z, hh * a, hh, rr(.55, .8)]);
    }
    for (const k in by) cards(by[k], k, [.34, .5, .48], .4, { rim: .5, sway: .16 }); }

  // undergrowth along both curbs
  { const fringe = {}, put = (k, x, z, h, s) => (fringe[k] = fringe[k] || []).push(card(k, x, z, h, s));
    const EDGE = ['fol_fern_clump', 'fol_dense_bush', 'fol_tall_wild_grass', 'fol_broadleaf_plant', 'fol_low_wide_bush', 'fol_thorny_shrub', 'fol_fern_clump'];
    for (const side of [-1, 1]) for (let z = 40; z > -140; z -= 1.7) {
      if (R() < .25) continue;
      const off = RW + rr(1.0, 3.6);
      put(pick(EDGE), roadX(z) + side * off, z + rr(-.5, .5), rr(.8, 2.1) * (1 + (off - RW) * .08), rr(.6, .95));
    }
    for (const k in fringe) cards(fringe[k].sort((a, b) => a[2] - b[2]), k, [.34, .52, .5], .35, { rim: .6, sway: .1 }); }
  // the road is being taken back: tufts in the cracks, thicker along the edges, with the odd bush well off the walking line
  { const by = {}, put = (k, x, z, h, s) => (by[k] = by[k] || []).push(card(k, x, z, h, s, 1, -.06));
    const TUFT = ['fol_tall_wild_grass', 'fol_tall_wild_grass', 'fol_fern_clump', 'fol_broadleaf_plant'];
    for (let z = 34; z > -120; z -= .9) {
      for (const side of [-1, 1]) if (R() < .7) put(pick(TUFT), roadX(z) + side * (RW + rr(-1.1, .5)), z + rr(-.4, .4), rr(.25, .75), rr(.65, 1));
      if (R() < .42) { const x = roadX(z) + rr(-2.6, 2.6), zz = z + rr(-.4, .4); for (let i = 0; i < 3; i++) put('fol_tall_wild_grass', x + rr(-.45, .45), zz + rr(-.25, .25), rr(.18, .48), rr(.7, 1)); }   // a clump along one crack
      if (R() < .06) put('fol_low_wide_bush', roadX(z) + (R() < .5 ? -1 : 1) * rr(3, 3.8), z, rr(.7, 1.2), rr(.6, .85));
    }
    for (const k in by) cards(by[k].sort((a, b) => a[2] - b[2]), k, [.46, .62, .48], .4, { rim: .5, sway: .05, near: 0 }); }
  // broken asphalt and stones
  { const geo = new T.DodecahedronGeometry(1, 0), mats = [0x151b24, 0x1d2530, 0x10141b].map(color => new T.MeshBasicMaterial({ color, fog: false }));
    for (let i = 0; i < 170; i++) { const z = rr(-100, 32), side = R() < .5 ? -1 : 1, x = roadX(z) + side * (R() < .75 ? rr(2.4, 4.4) : rr(0, 2.4)), r = rr(.05, .17) * (R() < .06 ? 2.2 : 1);
      const m = new T.Mesh(geo, pick(mats)); m.position.set(x, groundY(x, z) + r * .25, z); m.scale.set(r * 1.4, r * .6, r); m.rotation.set(rr(0, 3), rr(0, 3), 0); grp.add(m); } }
  progress(.7, 'Soaking everything…'); await wait();

  // ---------- air: mist lying in the valley, low mist on the road, a pale glow over the crest, falling leaves ----------
  const radial = rgb => tex(canvas(128, 128, g => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, `rgba(${rgb},1)`); q.addColorStop(.4, `rgba(${rgb},.35)`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }));
  const wisp = rgb => tex(canvas(256, 64, g => { for (let i = 0; i < 70; i++) { const x = rr(34, 222), y = rr(22, 42), r = rr(8, 22), q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${rgb},${.22 * (1 - Math.abs(x - 128) / 110)})`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); } }));
  const wisps = wisp('130,160,200');
  const mist = [];
  for (let i = 0; i < 34; i++) {   // the first dozen sit on the road, the rest drift through the valley below
    const z = rr(-112, 26), onRoad = i < 12, x = roadX(z) + (onRoad ? rr(-6, 6) : -rr(20, 70)), w = onRoad ? rr(30, 70) : rr(60, 130);
    const y = onRoad ? roadY(z) + rr(.5, 2.4) : roadY(z) - rr(7, 15);
    const s = new T.Sprite(new T.SpriteMaterial({ map: wisps, transparent: true, opacity: .4, depthWrite: false, fog: false })); s.position.set(x, y, z); s.scale.set(w, w * (onRoad ? .16 : .22), 1);
    s.userData = { x, a: onRoad ? rr(.25, .5) : rr(.4, .7), ph: R() * 9, drift: rr(2, 6) }; grp.add(s); mist.push(s);
  }
  const glow = new T.Sprite(new T.SpriteMaterial({ map: radial('150,180,235'), transparent: true, opacity: .4, depthWrite: false, fog: false, blending: T.AdditiveBlending }));
  glow.position.set(roadX(-106), roadY(-106) + 5, -106); glow.scale.set(46, 34, 1); grp.add(glow);
  const LEAVES = 40, leaves = Array.from({ length: LEAVES }, () => [rr(-9, 9), rr(0, 9), rr(-30, 8), R() * 9, rr(.5, 1.1)]);
  const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(LEAVES * 3), 3));
  const lp = new T.Points(lg, new T.PointsMaterial({ map: radial('140,150,60'), size: .22, transparent: true, depthWrite: false, fog: false, opacity: .8 })); lp.frustumCulled = false; grp.add(lp);

  // ---------- structures: utility poles, one lamp still working, a hut far up the road with its windows lit ----------
  const solid = (w, h, d, col, x, y, z, cast = true) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: col, fog: false })); m.position.set(x, y, z); grp.add(m); if (cast) casters.push([m, null]); return m; };
  for (let z = 20; z > -100; z -= 19) { const x = roadX(z) - 5.3, y = roadY(z); solid(.28, 9, .28, 0x0b1018, x, y + 4.5, z); solid(2.2, .16, .16, 0x0b1018, x, y + 8.4, z); }
  let lampHalo = null, hutHalo = null;
  { const x = roadX(LAMP_Z) - 4.8, y = roadY(LAMP_Z); solid(.18, 5.2, .18, 0x0b1018, x, y + 2.6, LAMP_Z); solid(1.9, .12, .12, 0x0b1018, x + .9, y + 5.2, LAMP_Z);
    solid(.5, .2, .3, 0xffc470, x + 1.8, y + 5.08, LAMP_Z, false);
    lampHalo = new T.Sprite(new T.SpriteMaterial({ map: radial('255,176,90'), transparent: true, opacity: .55, depthWrite: false, fog: false, blending: T.AdditiveBlending })); lampHalo.position.set(x + 1.8, y + 5, LAMP_Z + .2); lampHalo.scale.set(3.2, 3.2, 1); grp.add(lampHalo); }
  { const z = -30, x = roadX(z) - 12, y = roadY(z) - .5;
    solid(5, 4, 4, 0x0a0f18, x, y + 2, z); solid(5.8, .5, 4.8, 0x070b12, x, y + 4.2, z);
    { const gy = groundY(x, z) - 1; for (const dx of [-2.2, 0, 2.2]) solid(.3, y - gy, .3, 0x070b12, x + dx, (y + gy) / 2, z + 1.6); }   // stilts down to the valley wall
    for (const dx of [-1.3, 1.1]) { solid(1, 1.1, .05, 0xe9a24e, x + dx, y + 2.2, z + 2.03, false); solid(.08, 1.1, .06, 0x1a1008, x + dx, y + 2.2, z + 2.07, false); }
    hutHalo = new T.Sprite(new T.SpriteMaterial({ map: radial('255,170,80'), transparent: true, opacity: .3, depthWrite: false, fog: false, blending: T.AdditiveBlending })); hutHalo.position.set(x, y + 2.2, z + 2.6); hutHalo.scale.set(10, 7, 1); grp.add(hutHalo); }

  sc.add(grp);

  // ---------- draw the moon's shadow map once ----------
  if (ren) {
    const ms = new T.Scene(), dir = new T.Vector3(...MOON).normalize(), mid = new T.Vector3(OX, 6, OZ - 45);
    const mc = new T.OrthographicCamera(-80, 80, 80, -80, 1, 320); mc.position.copy(mid).addScaledVector(dir, 150); mc.lookAt(mid); mc.updateMatrixWorld();
    const depth = map => new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { map: { value: map } },
      vertexShader: 'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform sampler2D map;varying vec2 q;\n#include <packing>\nvoid main(){${map ? 'if(texture2D(map,q).a<.42)discard;' : ''}gl_FragColor=packDepthToRGBA(gl_FragCoord.z);}` });
    for (const [m, map] of casters) { const c = new T.Mesh(m.geometry, depth(map)); c.position.copy(m.position).add(grp.position); c.frustumCulled = false; ms.add(c); }
    const col = ren.getClearColor(new T.Color()), a = ren.getClearAlpha(), prev = ren.getRenderTarget();
    ren.setClearColor(0xffffff, 1); ren.setRenderTarget(moonRT); ren.clear(); ren.render(ms, mc); ren.setRenderTarget(prev); ren.setClearColor(col, a);
    lit.uSMat.value.multiplyMatrices(mc.projectionMatrix, mc.matrixWorldInverse);
    ms.children.forEach(c => c.material.dispose());
  }
  progress(1, 'The road lies open.');

  const back = { x: OX + roadX(Z_START - 1.5), z: OZ + Z_START - 1.5 };
  const objects = [{ x: back.x, z: back.z, n: 'Back through the roots', t: 'f', to: 1 }];
  const API = {
    objects,
    spawn: { x: OX + roadX(Z_START - 7), z: OZ + Z_START - 7 },
    bounds: { x0: OX - 40, x1: OX + 40, z0: OZ + Z_END, z1: OZ + Z_START },
    amb: [.68, .76, .95], fog: 0x14223a, fogD: .0105,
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
    update(t, cam, fog, W, P, tod = null) {
      const { rain, flash } = W, dry = 1 - .12 * W.wet;
      const day = tod ? tod.daylight : 0, twil = tod ? tod.twilight : 0, lampK = tod ? tod.lampFactor : 1;
      wx.update(W, 1, 0, 0, false, tod);
      lit.uMoon.value = Math.max(.25, 1 - .75 * Math.max(rain, W.cloud - .3));
      lit.uLamp.value = (Math.random() < .012 ? .35 : 1) * lampK;   // cloud dims the moon; the lamp stutters at night/dusk
      if (lampHalo) lampHalo.material.opacity = .55 * lampK;
      if (hutHalo) hutHalo.material.opacity = .30 * lampK;
      sky.position.set(cam.x - OX, cam.y, cam.z - OZ);
      u.uT.value = t; u.uFog.value.copy(fog); u.uRain.value = Math.max(Math.min(1, rain), W.cloud * .85); u.uCloud.value = W.cloud; u.uFlash.value = flash;
      u.uDay.value = day; u.uTwil.value = twil; if (tod && tod.sunLocal) u.uSun.value.copy(tod.sunLocal);
      uWd.value = Math.min(2, .5 + W.windNow * .45);
      const mistR = 1 + day * .25 + twil * .15, mistG = 1 + day * .25 + twil * .02, mistB = 1 + day * .20 + twil * .05;
      for (const s of mist) { const q = s.userData; s.position.x = q.x + Math.sin(t * .05 + q.ph) * q.drift; s.material.opacity = Math.min(.8, q.a * (.85 + .15 * Math.sin(t * .13 + q.ph * 3)) * (.5 + .5 * W.mist) * (1 - day * .25)); s.material.color.setRGB(mistR, mistG, mistB); }
      glow.material.opacity = (.42 - .22 * Math.min(1, rain)) * dry * (1 - day * .35); glow.position.x = roadX(-106) + Math.sin(t * .1) * 1.5;
      { const p = lg.attributes.position, px = P.x - OX, pz = P.z - OZ, by = groundY(px, pz);   // a few leaves let go and drift down
        leaves.forEach(([x, y, z, ph, v], i) => { const yy = (y - (t * v * .55 + ph) % 9 + 9) % 9; p.setXYZ(i, px + x + Math.sin(t * .6 + ph * 2) * 1.2, by + yy, pz + z + Math.cos(t * .5 + ph) * .9); });
        p.needsUpdate = true; lp.material.opacity = .5 + .3 * Math.min(1, W.windNow * .4); }
    },
    setVisible(v) { grp.visible = v; },
  };
  return API;
}
