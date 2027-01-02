// ===== DRIFTER — THE WET ROAD (beyond the roots at the east end of Silvan) =====
// A winding road that climbs a long slope in the rain. The ground falls away steeply on the left into a misty valley of
// treetops (you look out over it), and rises into a bank of old trees on the right whose crowns lean in over the asphalt.
// Same low perspective shot as the meadow and the overlook: behind the drifter and a little above, looking up the road.
//
//   const RR = await buildRainRoad({ T, sc, IM, ren, enterCabin = () => {} }, progress)
//   RR.objects  .spawn  .bounds  .amb  .fog  .fogD  .air  .reset()
//   RR.elev(x, z)                       ground height under an actor (player, Shu, Bimo)
//   RR.pose(P, pos, tgt)                camera for this frame -> azimuth (always 0: looking north)
//   RR.col(o)                           keeps the drifter on the road and its verges
//   RR.update(t, camPos, fogColor, WX, P)
//   RR.setVisible(bool)
//
// Tweakables: the BEND and CLIMB constants (shader and JS read the same numbers), RW (road half-width), the rows below.
import {tagBatchShadow} from '../env/shadow_casters.js';
import { softGroundTexture, SOFT_GROUND_GLSL } from './soft_ground.js';
import {terrainAtlasCanvas,setTerrainFilters} from './terrain_pixels.js';
import { windUniforms, CARD_WIND_GLSL } from './wind.js';
import { createSky, SKY_GLSL, createSkyUniforms, syncSkyUniforms } from './city_sea.js';
import { createWet, WET_GLSL, DAY_SURFACE_GLSL } from './wet.js';
import { createMoonShadow, MOON_GLSL } from './moon_shadow.js';
import { CABIN, buildRoadCabin, cabinClamp, cabinDeckContains, isCabinKeepClear } from './rain_cabin.js';

export const OX = 4000, OZ = 4000;       // far from the station (0,0), Silvan (1000,0), the city (0,1000), the overlook (2000,2000) and the meadow (3000,3000)
const SKY_YAW = Math.PI;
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

// dynamic shadow map from the active light body, plus one warm roadside lamp
const LAMP_Z = 12;
const LIGHT_GLSL = `${MOON_GLSL}
uniform vec3 uLampP;uniform float uLamp;
vec3 lampLight(vec3 wp){vec3 v=wp-uLampP;float k=max(0.,1.-length(v*vec3(1.,.7,1.))/11.);return vec3(1.,.62,.28)*k*k*uLamp;}`;

function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export async function buildRainRoad({ T, sc, IM, ren, enterCabin = () => {} }, progress = () => {}) {
  const wait = () => new Promise(r => setTimeout(r, 0));
  const R = mulberry(0x7A1A5E), rr = (a, b) => a + R() * (b - a), pick = a => a[R() * a.length | 0];
  progress(.05, 'Following the wet road…'); await wait();

  const img = Object.assign({}, IM);
  const TX = {};
  const tex = (src, near) => { const t = new T.Texture(src); t.magFilter = near ? T.NearestFilter : T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.needsUpdate = true; return t; };
  const texOf = k => TX[k] || (TX[k] = tex(img[k]));
  const canvas = (w, h, paint) => { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h); return c; };

  const grp = new T.Group(); grp.position.set(OX, 0, OZ); grp.visible = false;

  // ---------- sky (seen over the valley and through gaps in the canopy; level horizon facing -Z) ----------
  const u = createSkyUniforms(T);
  const wx = createWet(T);
  const sky = createSky(T, u); sky.rotation.set(0, SKY_YAW, 0); sky.updateMatrix(); grp.add(sky);
  const skyInv = new T.Matrix3().setFromMatrix4(sky.matrix).transpose();
  const _lightW = new T.Vector3();

  // soft air matched directly to the shared sky horizon
  const HAZE = `uniform float uHaze;uniform mat3 uSky;vec3 haze(vec3 c,float d,vec3 wp){
   vec3 vd=normalize(wp-cameraPosition);
   vec3 airFar=skyCol(uSky*normalize(vec3(vd.x,.04,vd.z)),uFog,uRain,uT);
   vec3 airNear=mix(airFar*.55,airFar*.82,uDay);
   vec3 air=mix(airNear,airFar,smoothstep(30.,220.,d));
   return mix(c,air,smoothstep(22.,210.,d*uHaze)*.88)+uFlash*.12;
  }`;
  const vs = 'varying vec3 w;varying float d;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;d=length(p.xyz-cameraPosition);gl_Position=projectionMatrix*viewMatrix*p;}';

  const moonS = createMoonShadow(T, [-.5, .68, -.54]);
  const lit = { ...moonS.uniforms, uLampP: { value: new T.Vector3(OX + roadX(LAMP_Z) - 3, roadY(LAMP_Z) + 5, OZ + LAMP_Z) }, uLamp: { value: 1 } };
  const casters = [];   // [mesh, texture or null]

  // ---------- ground: a real slope. Lush verge, asphalt, a concrete curb, a yellow edge line, rain sheen toward the crest ----------
  const gcv = terrainAtlasCanvas(img,'grass');
  const gtex = new T.Texture(gcv); gtex.wrapS = gtex.wrapT = T.RepeatWrapping; setTerrainFilters(T,gtex);
  gtex.anisotropy = ren ? Math.min(8, ren.capabilities.getMaxAnisotropy()) : 1; gtex.needsUpdate = true;
  const land = new T.PlaneGeometry(280, 440, 140, 220).rotateX(-Math.PI / 2).translate(0, 0, -130);
  const ground = new T.Mesh(land, new T.ShaderMaterial({
    uniforms: { ...u, ...wx.uniforms, ...lit, uSky: { value: skyInv }, map: { value: gtex }, uSoil: { value: softGroundTexture(T,IM,'soil',ren) } },
    vertexShader: `${GLSL_H}varying vec3 w;varying float d;void main(){vec4 p=modelMatrix*vec4(position,1.);p.y+=gYg(position.x,position.z);w=p.xyz;d=length(p.xyz-cameraPosition);gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader: `uniform sampler2D map;uniform float uT,uFlash,uRain;uniform vec3 uFog;varying vec3 w;varying float d;${SKY_GLSL}${WET_GLSL}${HAZE}${GLSL_H}${LIGHT_GLSL}${DAY_SURFACE_GLSL}${SOFT_GROUND_GLSL}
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
 vec3 soil=mineralGround(p,d,uWet,0.)*mix(.53,.78,uDay);
 // Washed-in soil settles as loose grit over the asphalt and soft, ragged shoulders,
 // leaving the yellow markings and concrete curb intact.
 float shoulder=smoothstep(.59,.82,rd)*(1.-smoothstep(1.2,2.05,rd+soilEdge(p)));
 c=mix(c,soil,shoulder*(.48+.45*n(p*1.8)));
 c=mix(c,soil*.66,dirt*.36*road);
 float moss=smoothstep(.5,.68,fb(p*.8+23.)+smoothstep(-1.5,.4,rd)*.24+clamp(cr,0.,1.)*.2);
 c=mix(c,g*(.75+.7*n(p*11.)),moss*.85*max(road,curb));
 { vec2 cell=floor(p*4.2),f=fract(p*4.2)-.5;float h=fract(sin(dot(cell,vec2(127.1,311.7)))*43758.5453),an=h*40.;
   f=mat2(cos(an),-sin(an),sin(an),cos(an))*f;
   float leaf=step(h,.07+.3*smoothstep(.42,.7,fb(p*.5+31.)))*smoothstep(.42,.3,length(f*vec2(1.,2.1)))*(1.-smoothstep(30.,60.,d));
   c=mix(c,mix(vec3(.16,.105,.04),vec3(.1,.13,.05),fract(h*61.)),leaf*(road+curb)); }
 c=dayMaterial(c,.65*surfaceDay(uDay,uTwil,uBlack,normalize(uSun).y),1.-max(road,curb));
 c=wet(c,p,.12+.88*road,d,w.xz);
 // the rain sheen: the road mirrors the live sky
 vec3 V=normalize(cameraPosition-w);float gr=pow(1.-clamp(V.y,0.,1.),2.2);
 float pch=.45+.55*fb(p*vec2(.35,.12)+vec2(1.7,uT*.01));
 vec3 sk=skyCol(uSky*normalize(vec3(-V.x,.16,-V.z)),uFog,uRain,uT)*1.15;
 // moonlight / sunlight where the canopy lets it through (fades softly across handover/clouds)
 float mv=mix(.65,moonVis(w),uMoon);
 vec3 nLit=mix(vec3(.38,.48,.64)*mix(.80,1.06,uMoonLight),vec3(1.12,1.40,1.92)*mix(.74,1.08,uMoonLight),mv);
 vec3 dLit=mix(vec3(.78,.86,.92),vec3(1.62,1.60,1.46),mv);
 vec3 tLit=mix(vec3(.56,.52,.66),vec3(1.36,1.12,1.02),mv);
 vec3 litM=mix(nLit,dLit,uDay);litM=mix(litM,tLit,uTwil*.75);
 c*=litM;
 c+=mix(vec3(.018,.028,.048)*uMoonLight,vec3(.035,.045,.050),uDay)*mv;
 c+=sk*gr*road*(.2+.5*uWet)*pch*(.18+.55*mv)*(1.+uDay*.65);
 c+=sk*gr*curb*uWet*.1*(1.+uDay*.8);
 vec3 lp=lampLight(w);c+=(c*5.+vec3(.05,.035,.015))*lp;
 gl_FragColor=vec4(haze(c,d,w),1.);}`,
  }));
  ground.frustumCulled = false; grp.add(ground);
  progress(.15, 'Laying the asphalt…'); await wait();

  // ---------- upright cut-outs (a list of [x, y, z, w, h, shade]) ----------
  const environmentCards=[];
  const cards = (list, key, tint, lift, { rim = 0, sway = 0, rimc = [.12, .2, .3], hz = 1, near = 1 } = {}) => {
    const pos = [], uv = [], sh = [], ix = [];
    list.forEach(([x, y, z, w, h, s], i) => { const f = R() < .5;
      if(/tree|pine|banyan|rok_/.test(key))environmentCards.push({position:{x:OX+x,z:OZ+z},scale:{x:w,y:h},userData:{key,h}});
      pos.push(x - w / 2, y, z, x + w / 2, y, z, x + w / 2, y + h, z, x - w / 2, y + h, z);
      uv.push(f ? 1 : 0, 0, f ? 0 : 1, 0, f ? 0 : 1, 1, f ? 1 : 0, 1); sh.push(s, s, s, s);
      const b = i * 4; ix.push(b, b + 1, b + 2, b, b + 2, b + 3); });
    const g = new T.BufferGeometry(); g.setIndex(ix);
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('shade', new T.Float32BufferAttribute(sh, 1));
    const m = new T.Mesh(g, new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: { ...u, ...lit, uSky: { value: skyInv }, uAmb: wx.uniforms.uAmb, uHaze: wx.uniforms.uHaze, map: { value: texOf(key) }, tint: { value: new T.Color().fromArray(tint) }, lift: { value: lift }, rim: { value: rim }, rimc: { value: new T.Color().fromArray(rimc) }, sway: { value: sway }, ...windUniforms, hzm: { value: hz }, uNear: { value: near } },
      vertexShader: CARD_WIND_GLSL + 'attribute float shade;varying vec2 q;varying float s,d;varying vec3 wp;void main(){q=uv;s=shade;vec4 p=windCard();wp=p.xyz;d=length(p.xyz-cameraPosition);gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: `uniform sampler2D map;uniform vec3 tint,uAmb,uFog,rimc;uniform float lift,rim,uT,uFlash,uRain,hzm,uNear;varying vec2 q;varying float s,d;varying vec3 wp;${SKY_GLSL}${HAZE}${LIGHT_GLSL}${DAY_SURFACE_GLSL}
void main(){vec4 t=texture2D(map,q);if(t.a<.42)discard;
 if(uNear>.5&&d<19.&&fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))>smoothstep(9.,19.,d))discard; // near foliage dithers away so it never blocks the view
 vec3 c=t.rgb*tint*s*(.5+.75*q.y)+vec3(.02,.04,.03)*q.y*lift;
 float over=texture2D(map,q+vec2(.012,.03)).a;float mv=mix(.65,moonVis(wp+uShDir*.6),uMoon);
 vec3 nLit=mix(vec3(.42,.54,.68)*mix(.80,1.06,uMoonLight),vec3(.95,1.12,1.38)*mix(.74,1.08,uMoonLight),mv);
 vec3 dLit=mix(vec3(.68,.78,.84),vec3(1.12,1.10,1.02),mv);
 c*=mix(nLit,dLit,clamp(uDay+uTwil*.5,0.,1.));
 if(over<.42)c+=mix(rimc*uMoonLight,vec3(.55,.52,.38),uDay+uTwil*.6)*rim*q.y*s*(.15+mv); // moonlit / sunlit rim on exposed leaf edges
 c=dayMaterial(c,.65*surfaceDay(uDay,uTwil,uBlack,normalize(uSun).y),1.);
 c+=(t.rgb*1.8+.02)*lampLight(wp);
 c*=uAmb;gl_FragColor=vec4(haze(c,d*hzm,wp),1.);}`,
    }));
    m.frustumCulled = false; grp.add(m); casters.push([m, texOf(key)]);
    if(/tree|pine|banyan|rok_/.test(key))tagBatchShadow(m);
    return m;
  };
  const aspect = k => img[k].width / img[k].height;
  const card = (key, x, z, h, s, widen = 1, dy = -.4) => [x, groundY(x, z) + dy, z, h * aspect(key) * widen, h, s];   // stands on the slope

  const TREES = ['fol_round_canopy_tree', 'fol_wide_branching_tree', 'fol_banyan_tree', 'fol_slim_canopy_tree', 'fol_round_canopy_tree', 'fol_wide_branching_tree'];
  const woods = TREES.map(() => []), valley = TREES.map(() => []);
  // right: a bank of old trees climbing the slope beside the road; left: only a few at the very edge, so the view stays open
  for (let z = 46; z > -150; z -= 3.1) {
    for (const [lo, hi, hLo, hHi, keep] of [[7.4, 9.8, 8, 11.5, .85], [10.5, 17, 10, 14, .75], [18, 34, 11, 17, .55]]) {
      if (R() > keep) continue;
      const k = R() * TREES.length | 0, x = roadX(z) + rr(lo, hi) - (k === 2 ? 1.2 : .4);
      woods[k].push(card(TREES[k], x, z + rr(-1.2, 1.2), rr(hLo, hHi) * (k === 3 ? .8 : 1), rr(.62, .95), 1.1));
    }
    if (R() < .22 && (z < -34 || z > 8)) { const k = R() * 2 | 0, x = roadX(z) - rr(7.4, 9.2); if (!isCabinKeepClear(x,z)) woods[k].push(card(TREES[k], x, z, rr(7, 10), rr(.7, .95), 1.1)); }   // the odd tree leaning out on the valley side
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

  // the roof: masses of leaves anchored into the right-bank tree crowns, stopping before the open north crest
  { const MASS = ['fol_dense_bush', 'fol_flowering_bush', 'fol_low_wide_bush'], by = {};
    for (let z = 30; z > -100; z -= 8) {
      const k = pick(MASS), w = rr(8, 12), h = w * rr(.42, .6), a = aspect(k), hh = a > w / h ? w / a : h, x = roadX(z) + rr(4.8, 8.6);
      (by[k] = by[k] || []).push([x, roadY(z) + rr(7.4, 9.8), z, hh * a, hh, rr(.55, .8)]);
    }
    for (const k in by) cards(by[k], k, [.34, .5, .48], .4, { rim: .5, sway: .16 }); }

  // undergrowth along both curbs
  { const fringe = {}, put = (k, x, z, h, s) => (fringe[k] = fringe[k] || []).push(card(k, x, z, h, s));
    const EDGE = ['fol_fern_clump', 'fol_dense_bush', 'fol_tall_wild_grass', 'fol_broadleaf_plant', 'fol_low_wide_bush', 'fol_thorny_shrub', 'fol_fern_clump'];
    for (const side of [-1, 1]) for (let z = 40; z > -140; z -= 1.7) {
      if (R() < .25) continue;
      const off = RW + rr(1.0, 3.6);
      const x=roadX(z)+side*off; if (!isCabinKeepClear(x,z)) put(pick(EDGE), x, z + rr(-.5, .5), rr(.8, 2.1) * (1 + (off - RW) * .08), rr(.6, .95));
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
    const y = onRoad ? roadY(z) + (w * .16) * .45 + rr(.35, 1.2) : roadY(z) - rr(7, 15);
    const s = new T.Sprite(new T.SpriteMaterial({ map: wisps, transparent: true, opacity: .4, depthWrite: false, fog: false })); s.position.set(x, y, z); s.scale.set(w, w * (onRoad ? .16 : .22), 1);
    s.userData = { x, a: onRoad ? rr(.18, .34) : rr(.4, .7), ph: R() * 9, drift: rr(2, 6) }; grp.add(s); mist.push(s);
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
  const cabin=await buildRoadCabin(T,grp,casters,roadY,groundY);
  { const x=CABIN.x-OX,z=CABIN.z-OZ;
    hutHalo=new T.Sprite(new T.SpriteMaterial({map:radial('255,170,80'),transparent:true,opacity:.22,depthWrite:false,fog:false,blending:T.AdditiveBlending}));
    hutHalo.position.set(x+CABIN.halfX+.4,cabin.y+1.9,z);hutHalo.scale.set(5.4,3.8,1);grp.add(hutHalo); }


  sc.add(grp);

  // ---------- dynamic directional shadow map (re-baked when active light moves >= ~3 deg) ----------
  if (ren) {
    moonS.setCasters(casters, grp.position, new T.Vector3(OX, 6, OZ - 45), 80, 150);
    moonS.bake(ren, casters, grp.position, new T.Vector3(OX, 6, OZ - 45), 80, 150);
  }
  progress(1, 'The road lies open.');

  const back = { x: OX + roadX(Z_START - 1.5), z: OZ + Z_START - 1.5 };
  const northExit = { x: OX + roadX(Z_END + 2.5), z: OZ + Z_END + 2.5 };
  const objects = [{ x: back.x, z: back.z, n: 'Back through the roots', t: 'f', to: 1 },
    { x: northExit.x, z: northExit.z, n: 'Follow the overgrown lane', t: 'f', to: 10 },
    { ...CABIN.entrance, n:'Enter Rain Road shelter', t:'x', fn:enterCabin }];
  const API = {
    objects,
    spawn: { x: OX + roadX(Z_START - 7), z: OZ + Z_START - 7 },
    spawnEnd: { x: OX + roadX(Z_END + 8), z: OZ + Z_END + 8 },
    environmentCards,
    environmentObjects:[{kind:'solid',x:CABIN.x,z:CABIN.z,rx:CABIN.halfX,rz:CABIN.halfZ,height:4.65},
      {kind:'awning',x:CABIN.x+CABIN.halfX+.875,z:CABIN.z,rx:.875,rz:1.7,height:2.95}],
    environmentLights:[{...lit.uLampP.value,cc:[1,.62,.28],R:11,get renderI(){return lit.uLamp.value;}}],
    bounds: { x0: OX - 40, x1: OX + 40, z0: OZ + Z_END, z1: OZ + Z_START },
    amb: [.68, .76, .95], fog: 0x14223a, fogD: .0105,
    skyYaw: SKY_YAW,
    air: { shelter: .62, hiss: .55, patter: 1.9, roar: .6, wind: .6, splash: [OX - 16, OZ - 112, OX + 16, OZ + 32] },   // under the canopy: less falls, and it drums on the leaves
    reset() {},
    surfaceAt(x, z) {
      const d = Math.abs(x - OX - roadX(z - OZ));
      return cabinDeckContains(x,z)?'wood':d < RW ? 'wet' : d < RW + .55 ? 'concrete' : d < RW + 1.45 ? 'earth' : 'grass';
    },
    elev(x, z) { return cabinDeckContains(x,z)?cabin.y:groundY(x - OX, z - OZ); },
    col(o,r=.38) { cabinClamp(o,OX+roadX(o.z-OZ),WALK,r); },
    pose(P, pos, tgt) {   // behind the drifter and above the road, looking up the slope as it bends: the view leans toward the next stretch
      const tall = Math.max(1, 1.35 / (innerWidth / innerHeight)), pz = P.z - OZ;
      const ahead = roadX(pz - 30), x = (P.x - OX) * .75 + ahead * .25;
      pos.set(OX + x, roadY(pz + 3) + 5.6, P.z + 11);
      tgt.set(OX + (P.x - OX) * .35 + ahead * .65, roadY(pz - 30) + (tall > 1.5 ? 1.0 : 1.9), P.z - 30); return 0;
    },
    update(t, cam, fog, W, P, tod = null, shadows=true,worldLight=null) {
      const { rain, flash } = W, dry = 1 - .12 * W.wet;
      const day = tod ? tod.daylight : 0, twil = tod ? tod.twilight : 0, lampK = tod ? tod.lampFactor : 1;
      wx.update(W, 1, 0, 0, false, tod);
      if(worldLight?.ready){const d=worldLight.key.dir;_lightW.set(d.x,d.y,d.z);}else if (tod) tod.dirForYaw(tod.lightDir, SKY_YAW, _lightW); else _lightW.set(-0.5, 0.68, -0.54);
      if (ren&&shadows) moonS.update(ren, _lightW, t);
      const wxSh = worldLight?.ready?Math.sqrt(Math.max(0,worldLight.key.direct)):Math.max(0, 1 - Math.max(rain * .85, Math.max(0, W.cloud - .35) * .85, W.black || 0));
      lit.uMoon.value = shadows ? (worldLight?.key?.shadowStrength??tod?.shadowStrength??1) * wxSh : 0;
      lit.uLamp.value = (Math.random() < .012 ? .35 : 1) * lampK;   // lamp stutters at night/dusk
      if (lampHalo) lampHalo.material.opacity = .55 * lampK;
      if (hutHalo) hutHalo.material.opacity = .22 * lampK; cabin.update(lampK);
      sky.position.set(cam.x - OX, cam.y, cam.z - OZ);
      syncSkyUniforms(u, tod, W, t, fog);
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
