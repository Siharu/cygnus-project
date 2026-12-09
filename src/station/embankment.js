// ===== THE EMBANKMENT ROAD: a gravel track on a grass dike over open green country, late afternoon =====
// Same low perspective shot and interface as rainroad.js. A scenic place: no story hooks.
export const OX = 5000, OZ = 5000;
const Z_START = 30, Z_END = -120, RW = 2.9, WALK = 4.4, H = 3.4;
const TREE = { x: 11.5, z: -9 };
const roadX = z => 6 * Math.sin((z - 6) * .028) * Math.min(1, Math.max(0, (10 - z) / 40)) - Math.max(0, -z - 30) * .17;   // sweeps away to the left
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const MOUNDS = [[24, -14, 5, 2.2], [17, -38, 7, 1.4], [38, -52, 10, 1.9], [-30, -44, 11, 1.2], [30, 4, 6, 1.3], [52, -96, 15, 2.4]];
const groundY = (x, z) => {
  let y = H * (1 - sstep(4, 11.5, Math.abs(x - roadX(z))));
  for (const [mx, mz, r, h] of MOUNDS) y += h * (1 - sstep(0, 1, Math.hypot(x - mx, (z - mz) * 1.6) / r));
  return y + .18 * Math.sin(x * .13 + z * .09) * sstep(9, 16, Math.abs(x - roadX(z)));
};
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const NOISE = `float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return n(p)*.55+n(p*2.13+7.)*.3+n(p*4.7+3.)*.15;}`;
// shared light: cloud shadows drifting over the land, and the weather taking the sun away
const SUN = `uniform float uT,uDull,uFlash,uDay,uTwil;
vec3 sunlight(vec3 c,vec2 p){float cl=smoothstep(.5,.68,fb(p/34.+vec2(uT*.045,uT*.016)))*(1.-uDull)*(.35+.65*uDay);
 c*=mix(vec3(1.),vec3(.62,.7,.84),cl);float l=dot(c,vec3(.3,.59,.11));
 vec3 dayC=mix(c,vec3(l)*vec3(.5,.57,.66),uDull*.75);
 vec3 twilC=dayC*vec3(1.12,.76,.74);
 vec3 nightC=mix(dayC*vec3(.34,.40,.58),vec3(l)*vec3(.30,.36,.52),.35);
 vec3 res=mix(nightC,dayC,uDay);res=mix(res,twilC,uTwil*.82);
 return res+uFlash*.2;}
vec3 haze(vec3 c,float d){
 vec3 dayH=mix(vec3(.62,.76,.88),vec3(.3,.35,.42),uDull);
 vec3 nightH=mix(vec3(.07,.10,.19),vec3(.12,.14,.20),uDull);
 vec3 twilH=mix(vec3(.52,.36,.44),vec3(.28,.24,.30),uDull);
 vec3 hCol=mix(nightH,dayH,uDay);hCol=mix(hCol,twilH,uTwil*.85);
 return mix(c,hCol,smoothstep(80.,520.,d)*.8);}`;

export async function buildEmbankment({ T, sc, IM }, progress = () => {}) {
  const wait = () => new Promise(r => setTimeout(r, 0));
  const R = mulberry(0x5EED), rr = (a, b) => a + R() * (b - a), pick = a => a[R() * a.length | 0];
  progress(.1, 'Climbing the embankment…'); await wait();
  const grp = new T.Group(); grp.position.set(OX, 0, OZ); grp.visible = false;
  const u = { uT: { value: 0 }, uDull: { value: 0 }, uFlash: { value: 0 }, uDay: { value: 1 }, uTwil: { value: 0 }, uSun: { value: new T.Vector3(0.45, 0.35, -0.82).normalize() } };
  const mat = (vertexShader, fragmentShader, extra = {}, opt = {}) => new T.ShaderMaterial({ uniforms: { ...u, ...extra }, vertexShader, fragmentShader, ...opt });
  const VS = 'varying vec3 w;varying float d;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;d=length(p.xyz-cameraPosition);gl_Position=projectionMatrix*viewMatrix*p;}';

  // sky: pale blue / twilight / starlit night dome, with low cloud bank and weather transitions
  const sky = new T.Mesh(new T.SphereGeometry(600, 32, 20), mat(
    'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    `varying vec3 v;uniform float uT,uDull,uFlash,uDay,uTwil;uniform vec3 uSun;${NOISE}
void main(){vec3 r=normalize(v);float e=max(r.y,0.),az=atan(r.x,-r.z);
 vec3 dC=mix(vec3(.66,.83,.94),vec3(.34,.65,.92),smoothstep(0.,.13,e));dC=mix(dC,vec3(.08,.4,.82),smoothstep(.1,.5,e));
 vec3 tC=mix(vec3(.92,.54,.36),vec3(.48,.34,.52),smoothstep(0.,.14,e));tC=mix(tC,vec3(.14,.18,.38),smoothstep(.12,.52,e));
 vec3 nC=mix(vec3(.14,.17,.28),vec3(.06,.08,.18),smoothstep(0.,.15,e));nC=mix(nC,vec3(.02,.03,.08),smoothstep(.12,.55,e));
 vec3 c=mix(nC,dC,uDay);c=mix(c,tC,uTwil*.86);
 float nightVis=1.-smoothstep(.15,.65,uDay+uTwil*.65);
 vec2 sp=vec2(atan(r.x,r.z)*150.,r.y*180.);float st=step(.9965,fract(sin(dot(floor(sp),vec2(127.1,311.7)))*43758.5453));
 c+=st*.65*smoothstep(.04,.22,e)*(1.-uDull)*nightVis;
 vec3 sDir=normalize(vec3(-uSun.x,max(0.06,uSun.y),-abs(uSun.z)));
 float sd=distance(r,sDir),sGlow=exp(-sd*7.),sCore=smoothstep(.038,.030,sd);
 c+=mix(vec3(1.,.62,.30),vec3(1.,.96,.82),uDay)*sGlow*(.32+.25*uTwil)*(1.-uDull*.8)*smoothstep(.08,.4,uDay+uTwil*.85);
 c=mix(c,vec3(1.,.96,.88),sCore*(1.-uDull*.9)*smoothstep(.08,.4,uDay+uTwil*.85));
 vec2 q=vec2(az*7.+uT*.012,e*26.);float f=fb(q)+.35*fb(q*3.1)-.17;
 float band=smoothstep(.025,.06,e)*(1.-smoothstep(.11,.2,e))*smoothstep(.45,-.25,az);
 float a=smoothstep(.52,.72,f)*band+smoothstep(.72,.9,fb(q*.6+9.))*.35*(1.-smoothstep(.1,.35,e));
 float top=smoothstep(.02,.22,f-fb(q+vec2(0.,.7))-.35*fb((q+vec2(0.,.7))*3.1)+.27);
 vec3 clLow=mix(vec3(.09,.11,.18),vec3(.55,.68,.82),uDay);clLow=mix(clLow,vec3(.48,.34,.42),uTwil*.8);
 vec3 clHi=mix(vec3(.22,.24,.36),vec3(1.,.95,.86),uDay);clHi=mix(clHi,vec3(.96,.68,.48),uTwil*.85);
 c=mix(c,mix(clLow,clHi,top),clamp(a,0.,1.));
 vec3 dullC=mix(vec3(.12,.14,.20),vec3(.36,.41,.48),uDay)*(.8+.4*fb(vec2(az*3.+uT*.02,e*9.)));
 c=mix(c,dullC,uDull);
 gl_FragColor=vec4(c+uFlash*.25,1.);}`, {}, { side: T.BackSide, depthWrite: false }));
  sky.renderOrder = -1; sky.frustumCulled = false; grp.add(sky);

  // ground: the height is baked into the mesh; colour (gravel, ruts, grass, the slope facing away from the sun) is painted per pixel
  const land = new T.PlaneGeometry(520, 560, 520, 560).rotateX(-Math.PI / 2).translate(0, 0, -220), p = land.attributes.position;
  const road = new Float32Array(p.count), shade = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, groundY(x, z)); road[i] = x - roadX(z);
    const slope = (groundY(x + .6, z) - groundY(x - .6, z)) / 1.2; shade[i] = sstep(.06, .4, slope); }   // rising toward the sun (east) = turned away from it
  land.setAttribute('road', new T.BufferAttribute(road, 1)); land.setAttribute('shade', new T.BufferAttribute(shade, 1));
  grp.add(new T.Mesh(land, mat(
    'attribute float road,shade;varying vec3 w;varying float d,rd,sh;void main(){rd=road;sh=shade;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;d=length(p.xyz-cameraPosition);gl_Position=projectionMatrix*viewMatrix*p;}',
    `varying vec3 w;varying float d,rd,sh;${NOISE}${SUN}
void main(){vec2 p=w.xz-vec2(${OX}.,${OZ}.);float a=abs(rd),fade=1.-smoothstep(25.,90.,d);
 vec3 g=mix(vec3(.2,.43,.05),vec3(.52,.7,.09),fb(p*.07));g=mix(g,vec3(.66,.68,.16),smoothstep(.52,.75,fb(p*.19+4.))*.55);
 g*=1.+(n(p*vec2(11.,5.))-.5)*.55*fade+(n(p*2.3)-.5)*.22;
 g=mix(g,vec3(.17,.34,.06),smoothstep(.58,.72,fb(p*vec2(.028,.07)+13.))*smoothstep(14.,30.,a)*.75);
 float peb=n(p*9.),pe2=n(p*23.);
 vec3 gr=mix(vec3(.44,.34,.24),vec3(.62,.51,.37),fb(p*.8));gr*=1.+((peb-.5)*.6+(pe2-.5)*.45)*fade;
 gr+=vec3(.25,.22,.17)*step(.78,pe2)*fade;gr*=1.-.2*smoothstep(.55,.15,abs(a-1.25));
 float edge=(fb(p*1.7)-.5)*1.1,onr=1.-smoothstep(${RW}-.35,${RW}+.25,a+edge);
 float crown=smoothstep(.5,.1,a)*smoothstep(.5,.65,fb(p*1.1+2.));
 vec3 c=mix(g,gr,onr);c=mix(c,g*.8,crown*.6*onr);
 c*=mix(vec3(1.08,1.,.88),vec3(.34,.47,.42),sh*(1.-onr));
 // the lone tree's shadow, long and broken, thrown west toward the road
 vec2 t=p-vec2(${(TREE.x - 5).toFixed(2)},${(TREE.z + 1).toFixed(2)});float ts=1.-smoothstep(.55,1.1,length(t/vec2(7.,3.2))+(fb(p*1.3)-.5)*.8);
 c*=mix(vec3(1.),vec3(.5,.58,.68),ts);
 gl_FragColor=vec4(haze(sunlight(c,p),d),1.);}`)));
  progress(.5, 'Letting the grass grow…'); await wait();

  // upright cut-outs, one mesh per picture
  const TX = {}, tex = k => TX[k] || (TX[k] = Object.assign(new T.Texture(IM[k]), { needsUpdate: true }));
  const cards = (key, list, tint, sway) => {
    const pos = [], uv = [], ix = [];
    list.forEach(([x, z, h, dy = -.12], i) => { const w = h * IM[key].width / IM[key].height, y = groundY(x, z) + dy, f = R() < .5 ? 1 : 0, b = i * 4;
      pos.push(x - w / 2, y, z, x + w / 2, y, z, x + w / 2, y + h, z, x - w / 2, y + h, z); uv.push(f, 0, 1 - f, 0, 1 - f, 1, f, 1); ix.push(b, b + 1, b + 2, b, b + 2, b + 3); });
    const g = new T.BufferGeometry(); g.setIndex(ix); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    const m = new T.Mesh(g, mat(
      'uniform float uT,sway;varying vec2 q;varying vec3 w;varying float d;void main(){q=uv;vec4 p=modelMatrix*vec4(position,1.);p.x+=(sin(uT*1.4+position.x*.5+position.z)+.5*sin(uT*.6+position.z*.2))*sway*uv.y*uv.y;w=p.xyz;d=length(p.xyz-cameraPosition);gl_Position=projectionMatrix*viewMatrix*p;}',
      `uniform sampler2D map;uniform vec3 tint;varying vec2 q;varying vec3 w;varying float d;${NOISE}${SUN}
void main(){vec4 t=texture2D(map,q);if(t.a<.42)discard;vec3 c=t.rgb*tint*(.62+.55*q.y);c+=vec3(.16,.12,.01)*smoothstep(.35,1.,q.x*.5+q.y*.6)*t.g*2.;
 gl_FragColor=vec4(haze(sunlight(c,w.xz-vec2(${OX}.,${OZ}.)),d),1.);}`,
      { map: { value: tex(key) }, tint: { value: new T.Vector3(...tint) }, sway: { value: sway } }, { side: T.DoubleSide }));
    m.frustumCulled = false; grp.add(m);
  };
  const tufts = [], edge = [];
  for (let i = 0; i < 2600; i++) { const z = Z_START + 8 - Math.pow(R(), 1.6) * 130, side = R() < .5 ? -1 : 1, off = RW + .15 + Math.pow(R(), 1.8) * 9;
    tufts.push([roadX(z) + side * off, z, rr(.16, .42)]); }
  for (let i = 0; i < 140; i++) { const z = rr(-90, 30), side = R() < .5 ? -1 : 1; edge.push([roadX(z) + side * rr(RW + 3, 22), z, rr(.4, .9)]); }
  cards('fol_tall_wild_grass', tufts.sort((a, b) => a[1] - b[1]), [1.5, 1.7, .6], .05);
  cards('fol_white_wildflower_patch', edge.filter((_, i) => i % 4 === 0), [1.25, 1.35, .9], .03);
  cards('fol_low_wide_bush', edge.filter((_, i) => i % 4), [1.2, 1.45, .6], .03);
  cards('fol_wide_branching_tree', [[TREE.x, TREE.z, 15.5, -.6]], [1.15, 1.3, .7], .22);
  cards('fol_round_canopy_tree', [[roadX(-30) - 13, -30, 6.5, -.4]], [1.1, 1.3, .7], .12);
  // the far shore: a low blue-green line of woods all along the horizon
  for (const k of ['fol_round_canopy_tree', 'fol_dense_bush']) { const far = [];
    for (let x = -330; x < 330; x += rr(2, 5)) far.push([x, -330 + rr(-14, 14) + (R() < .1 ? 40 : 0), rr(3, 7) * (x < -150 ? 2 : 1), -.6]);
    cards(k, far, [.45, .62, .5], 0); }
  sc.add(grp); progress(1, 'The country opens out.');

  const back = { x: OX + roadX(Z_START - 1.5), z: OZ + Z_START - 1.5 };
  return {
    objects: [{ x: back.x, z: back.z, n: 'Back to WNCORE Station', t: 'f', to: 0 }],
    spawn: { x: OX + roadX(Z_START - 8), z: OZ + Z_START - 8 },
    bounds: { x0: OX - 40, x1: OX + 20, z0: OZ + Z_END, z1: OZ + Z_START },
    amb: [1.75, 1.55, 1.2], fog: 0x9ec2e0, fogD: .002,
    reset() {},
    elev(x, z) { return groundY(x - OX, z - OZ); },
    col(o) { const c = OX + roadX(o.z - OZ); o.x = Math.max(c - WALK, Math.min(c + WALK, o.x)); },
    pose(P, pos, tgt) {
      const pz = P.z - OZ, ahead = roadX(pz - 22);
      pos.set(OX + (P.x - OX) * .8 + ahead * .2 + .6, H + 4.3, P.z + 10);
      tgt.set(OX + (P.x - OX) * .5 + ahead * .3 + 1.6, H + 2.2, P.z - 22); return 0;
    },
    update(t, cam, W, tod = null) {
      u.uT.value = t; u.uFlash.value = W.flash; u.uDull.value = Math.min(1, Math.max(0, (W.cloud - .55) * 1.8, W.rain));
      u.uDay.value = tod ? tod.daylight : 1;
      u.uTwil.value = tod ? tod.twilight : 0;
      if (tod && tod.sunLocal) u.uSun.value.copy(tod.sunLocal);
      sky.position.set(cam.x - OX, cam.y, cam.z - OZ);
    },
    setVisible(v) { grp.visible = v; },
  };
}
