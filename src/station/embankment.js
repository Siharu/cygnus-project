// ===== THE EMBANKMENT ROAD: a gravel track on a grass dike over open green country =====
// Same low perspective shot and interface as rainroad.js. A scenic place: no story hooks.
import { createSky, SKY_GLSL, createSkyUniforms, syncSkyUniforms } from './city_sea.js';
import { windUniforms, CARD_WIND_GLSL } from './wind.js';

export const OX = 5000, OZ = 5000;
const SKY_YAW = Math.PI;
const Z_START = 30, Z_END = -265, RW = 2.9, WALK = 4.4, H = 3.4;
const TREE = { x: 11.5, z: -9 };
// The original route is untouched to the old end. A broad bend opens into the
// experimental floodplain beyond it, without a loading screen or a new map ID.
const roadX = z => 6 * Math.sin((z - 6) * .028) * Math.min(1, Math.max(0, (10 - z) / 40)) - Math.max(0, -z - 30) * .17
  + 40 * (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, (-z - 120) / 145)))) * .5;
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// A slow, reed-lined side channel curves parallel to the walk.
const channelX = z => roadX(z) + 20 + 4 * Math.sin((z + 155) * .047);
const channelW = z => (7.5 + 2.3 * Math.sin(z * .038)) * sstep(110, 145, -z) * (1 - sstep(286, 312, -z));
const MOUNDS = [[24, -14, 5, 2.2], [17, -38, 7, 1.4], [38, -52, 10, 1.9], [-30, -44, 11, 1.2], [30, 4, 6, 1.3], [52, -96, 15, 2.4], [-55, -169, 23, 4.2], [-44, -225, 21, 3.1], [55, -231, 25, 2.7], [43, -290, 23, 3.2]];
const groundY = (x, z) => {
  let y = H * (1 - sstep(4, 11.5, Math.abs(x - roadX(z))));
  for (const [mx, mz, r, h] of MOUNDS) y += h * (1 - sstep(0, 1, Math.hypot(x - mx, (z - mz) * 1.6) / r));
  y += .18 * Math.sin(x * .13 + z * .09) * sstep(9, 16, Math.abs(x - roadX(z)));
  const cw = channelW(z);
  if (cw > .01) {
    const basin = 1 - sstep(cw * .74, cw + 2.4, Math.abs(x - channelX(z)));
    y = y * (1 - basin) - 1.1 * basin;
  }
  return y;
};
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// shared light & horizon haze synced to the shared sky dome
const SUN = `uniform float uT,uDull,uRain,uFlash;uniform vec3 uFog;uniform mat3 uSky;
vec3 sunlight(vec3 c,vec2 p){
 float cl=smoothstep(.5,.68,fb(p/34.+vec2(uT*.045,uT*.016)))*(1.-uDull)*(.35+.65*uDay);
 c*=mix(vec3(1.),vec3(.64,.72,.84),cl);
 float l=dot(c,vec3(.3,.59,.11));
 vec3 dayC=mix(c,vec3(l)*vec3(.52,.58,.66),uDull*.75);
 vec3 twilC=dayC*vec3(1.10,.76,.74);
 vec3 nightC=mix(dayC*vec3(.34,.40,.58),vec3(l)*vec3(.30,.36,.52),.35)*mix(.76,1.12,uMoonLight);
 vec3 res=mix(nightC,dayC,uDay);res=mix(res,twilC,uTwil*.82);
 res=mix(res,res*vec3(.38,.34,.48),uBlack*.75);
 return res+uFlash*.2;
}
vec3 haze(vec3 c,float d,vec3 wp){
 vec3 vd=normalize(wp-cameraPosition);
 vec3 hCol=skyCol(uSky*normalize(vec3(vd.x,.04,vd.z)),uFog,uRain,uT);
 return mix(c,hCol,smoothstep(80.,520.,d)*.84);
}`;

export async function buildEmbankment({ T, sc, IM }, progress = () => {}) {
  const wait = () => new Promise(r => setTimeout(r, 0));
  const R = mulberry(0x5EED), rr = (a, b) => a + R() * (b - a), pick = a => a[R() * a.length | 0];
  progress(.1, 'Climbing the embankment…'); await wait();
  const grp = new T.Group(); grp.position.set(OX, 0, OZ); grp.visible = false;

  // shared atmospheric sky dome (level horizon, facing -Z)
  const u = createSkyUniforms(T, {
    uRoadWet: { value: 0 },
    uDull: { value: 0 },
    uSky: { value: new T.Matrix3() },
    uLightW: { value: new T.Vector3(0.45, 0.35, -0.82) },
    uShStr: { value: 1 },
  });
  const sky = createSky(T, u);
  sky.rotation.set(0, SKY_YAW, 0);
  sky.updateMatrix();
  u.uSky.value.setFromMatrix4(sky.matrix).transpose();
  grp.add(sky);

  const mat = (vertexShader, fragmentShader, extra = {}, opt = {}) => new T.ShaderMaterial({ uniforms: { ...u, ...extra }, vertexShader, fragmentShader, ...opt });

  // ground: the height is baked into the mesh; slope shading & lone tree shadow follow the live light direction
  const land = new T.PlaneGeometry(520, 560, 520, 560).rotateX(-Math.PI / 2).translate(0, 0, -220), p = land.attributes.position;
  const road = new Float32Array(p.count), slopeX = new Float32Array(p.count), slopeZ = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    p.setY(i, groundY(x, z));
    road[i] = x - roadX(z);
    slopeX[i] = (groundY(x + .6, z) - groundY(x - .6, z)) / 1.2;
    slopeZ[i] = (groundY(x, z + .6) - groundY(x, z - .6)) / 1.2;
  }
  land.setAttribute('road', new T.BufferAttribute(road, 1));
  land.setAttribute('slopeX', new T.BufferAttribute(slopeX, 1));
  land.setAttribute('slopeZ', new T.BufferAttribute(slopeZ, 1));
  grp.add(new T.Mesh(land, mat(
    'attribute float road,slopeX,slopeZ;varying vec3 w;varying float d,rd,sx,sz;void main(){rd=road;sx=slopeX;sz=slopeZ;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;d=length(p.xyz-cameraPosition);gl_Position=projectionMatrix*viewMatrix*p;}',
    `uniform vec3 uLightW;uniform float uShStr,uRoadWet;varying vec3 w;varying float d,rd,sx,sz;${SKY_GLSL}${SUN}
void main(){vec2 p=w.xz-vec2(${OX}.,${OZ}.);float a=abs(rd),fade=1.-smoothstep(25.,90.,d);
 vec3 g=mix(vec3(.2,.43,.05),vec3(.52,.7,.09),fb(p*.07));g=mix(g,vec3(.66,.68,.16),smoothstep(.52,.75,fb(p*.19+4.))*.55);
 g*=1.+(n(p*vec2(11.,5.))-.5)*.55*fade+(n(p*2.3)-.5)*.22;
 g=mix(g,vec3(.17,.34,.06),smoothstep(.58,.72,fb(p*vec2(.028,.07)+13.))*smoothstep(14.,30.,a)*.75);
 // Long patches of straw and dark tussocks follow the bank.
 float swath=n(p*vec2(.28,.62)+n(p*.16)*2.);
 float straw=smoothstep(.55,.81,swath+.18*(n(p*4.)-.5));
 g=mix(g,vec3(.54,.51,.23),straw*.39);
 g*=.85+.25*swath+.13*fade*(n(p*vec2(16.,6.))-.5);

 // Compacted wheel paths hold moisture. Loose stones collect between them.
 float wander=.19*sin(p.y*.36)+.23*(n(vec2(p.y*.36,4.))-.5);
 float track=abs(abs(rd+wander)-1.14);
 float grit=n(p*9.);
 float rut=1.-smoothstep(.09,.47,track+.16*(grit-.5));
 float fines=n(p*vec2(12.,3.));
 float micro=1.-smoothstep(11.,30.,d);
 vec3 gr=mix(vec3(.38,.31,.25),vec3(.60,.51,.40),fb(p*.8));
 gr*=1.+(grit-.5)*.46*fade+(fines-.5)*.24*fade;
 float stone=smoothstep(.63,.85,n(p*17.));
 float shade=smoothstep(.63,.85,n(p*17.+vec2(.31,.48)));
 gr+=vec3(.12,.11,.10)*(stone-shade)*micro*(1.-.72*rut);
 gr*=1.-(.10+.18*uRoadWet)*rut*fade-.09*uRoadWet;
 float edge=(fb(p*1.7)-.5)*1.35+.25*(grit-.5);
 float onr=1.-smoothstep(${RW}-.45,${RW}+.26,a+edge);
 float crown=(1.-smoothstep(.06,.65,abs(rd+wander)))*smoothstep(.45,.7,fines*.32+.68*swath);
 vec3 c=mix(g,gr,onr);c=mix(c,g*.81,crown*.68*onr);
 // Slope shading follows the live light direction
 vec3 N=normalize(vec3(-sx,1.,-sz));
 float slopeLit=clamp(dot(N,normalize(uLightW)),0.,1.);
 float sh=smoothstep(.65,.12,slopeLit)*uShStr;
 c*=mix(vec3(1.06,1.,.90),vec3(.40,.48,.52),sh*(1.-onr));
 // Lone tree shadow cast away from the active light body, lengthening when low
 vec2 lHz=normalize(vec2(uLightW.x,uLightW.z)+vec2(1e-5,0.));
 vec2 shDir=-lHz;
 float len=clamp(4.2/max(.22,uLightW.y),3.5,14.5);
 vec2 rel=p-vec2(${TREE.x.toFixed(2)},${TREE.z.toFixed(2)})-shDir*(len*.55);
 float along=dot(rel,shDir),across=dot(rel,vec2(-shDir.y,shDir.x));
 float ts=(1.-smoothstep(.52,1.08,length(vec2(along/(len*.65),across/3.6))+(fb(p*1.2)-.5)*.65))*uShStr;
 c*=mix(vec3(1.),vec3(.48,.54,.64),clamp(ts,0.,1.));
 gl_FragColor=vec4(haze(sunlight(c,p),d,w),1.);}`)));
  // Shallow water follows the actual carved channel. Shared sky reflection at
  // grazing angles, fine broken ripples and muted submerged silt at the edges.
  const waterPos = [], waterUv = [], waterIx = [];
  for (let i = 0; i <= 400; i++) {
    const z = -110 - i * .505, w = Math.max(.01, channelW(z)) + 2.65, x = channelX(z);
    waterPos.push(x - w, -.12, z, x + w, -.12, z);
    waterUv.push(0, z, 1, z);
    if (i) { const a = (i - 1) * 2; waterIx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const waterG = new T.BufferGeometry();
  waterG.setIndex(waterIx);
  waterG.setAttribute('position', new T.Float32BufferAttribute(waterPos, 3));
  waterG.setAttribute('uv', new T.Float32BufferAttribute(waterUv, 2));
  grp.add(new T.Mesh(waterG, mat(
    'varying vec3 w;varying vec2 q;varying float d;void main(){q=uv;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;d=length(w-cameraPosition);gl_Position=projectionMatrix*viewMatrix*p;}',
    `varying vec3 w;varying vec2 q;varying float d;${SKY_GLSL}${SUN}
void main(){
 vec2 p=w.xz-vec2(${OX}.,${OZ}.);
 vec3 view=normalize(cameraPosition-w);
 float ripple=fb(p*vec2(.9,2.6)+vec2(uT*.13,-uT*.22));
 vec3 norm=normalize(vec3((ripple-.5)*.18,1.,(n(p*vec2(1.2,5.)+uT*.3)-.5)*.14));
 vec3 reflected=reflect(-view,norm);
 vec3 sky=skyCol(uSky*reflected,uFog,uRain,uT);
 float fres=pow(1.-max(dot(view,norm),0.),3.);
 float bank=smoothstep(.32,.49,abs(q.x-.5));
 vec3 silt=sunlight(vec3(.15,.24,.17)*(1.+(ripple-.5)*.36),p);
 vec3 col=mix(silt,sky,.48+.44*fres);
 col=mix(col,silt,bank*.48);
 float glint=pow(max(dot(normalize(uSun),uSky*reflected),0.),42.)*uDay*(1.-uDull);
 col+=vec3(.50,.32,.15)*glint*.65;
 col+=vec3(.10,.12,.10)*smoothstep(.57,.75,ripple)*(1.-bank)*(.22+.48*uDay);
 gl_FragColor=vec4(haze(col,d,w),1.);
}`, {}, { side:T.DoubleSide })));
  progress(.5, 'Letting the grass grow…'); await wait();

  // upright cut-outs, one mesh per picture
  const TX = {}, tex = k => TX[k] || (TX[k] = Object.assign(new T.Texture(IM[k]), { needsUpdate: true }));
  const shCast = [];   // bushes and the second tree cast a sun or moon shadow (the lone tree already has one painted into the ground shader)
  const cards = (key, list, tint, sway, casts = false) => {
    const pos = [], uv = [], ix = [];
    list.forEach(([x, z, h, dy = -.12], i) => { const w = h * IM[key].width / IM[key].height, y = groundY(x, z) + dy, f = R() < .5 ? 1 : 0, b = i * 4;
      pos.push(x - w / 2, y, z, x + w / 2, y, z, x + w / 2, y + h, z, x - w / 2, y + h, z); uv.push(f, 0, 1 - f, 0, 1 - f, 1, f, 1); ix.push(b, b + 1, b + 2, b, b + 2, b + 3); });
    const g = new T.BufferGeometry(); g.setIndex(ix); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    const m = new T.Mesh(g, mat(
      CARD_WIND_GLSL + 'varying vec2 q;varying vec3 w;varying float d;void main(){q=uv;vec4 p=windCard();w=p.xyz;d=length(p.xyz-cameraPosition);gl_Position=projectionMatrix*viewMatrix*p;}',
      `uniform sampler2D map;uniform vec3 tint;varying vec2 q;varying vec3 w;varying float d;${SKY_GLSL}${SUN}
void main(){vec4 t=texture2D(map,q);if(t.a<.42)discard;vec3 c=t.rgb*tint*(.62+.55*q.y);c+=vec3(.14,.11,.03)*smoothstep(.35,1.,q.x*.5+q.y*.6)*t.g*1.8*(uDay+uTwil*.6);
 gl_FragColor=vec4(haze(sunlight(c,w.xz-vec2(${OX}.,${OZ}.)),d,w),1.);}`,
      { map: { value: tex(key) }, tint: { value: new T.Vector3(...tint) }, sway: { value: sway }, ...windUniforms }, { side: T.DoubleSide }));
    m.frustumCulled = false; grp.add(m);
    if (casts) for (const [x, z, h, dy = -.12] of list) shCast.push({ visible: true, userData: { key, h, ax: .5, c: .02 }, material: { map: tex(key) }, position: { x: OX + x, y: groundY(x, z), z: OZ + z }, scale: { x: h * IM[key].width / IM[key].height, y: h } });
  };
  const tufts = [], edge = [];
  for (let i = 0; i < 2600; i++) { const z = Z_START + 8 - Math.pow(R(), 1.6) * 130, side = R() < .5 ? -1 : 1, off = RW + .15 + Math.pow(R(), 1.8) * 9;
    tufts.push([roadX(z) + side * off, z, rr(.16, .42)]); }
  for (let i = 0; i < 140; i++) { const z = rr(-90, 30), side = R() < .5 ? -1 : 1; edge.push([roadX(z) + side * rr(RW + 3, 22), z, rr(.4, .9)]); }
  // Separate seed keeps the original tree and flower placements stable.
  const verge = mulberry(613);
  for (let i = 0; i < 165; i++) {
    const z = Z_START - verge() * 125, side = verge() < .5 ? -1 : 1;
    const x = roadX(z) + side * (RW + .12 + verge() ** 2 * 12);
    for (let j = 0; j < 6; j++)
      tufts.push([x + verge() - .5, z + verge() * 2 - 1, .24 + verge() * .43]);
  }
  cards('fol_tall_wild_grass', tufts.sort((a, b) => a[1] - b[1]), [1.5, 1.7, .6], .05);
  cards('fol_white_wildflower_patch', edge.filter((_, i) => i % 4 === 0), [1.25, 1.35, .9], .03);
  cards('fol_low_wide_bush', edge.filter((_, i) => i % 4), [1.2, 1.45, .6], .03, true);
  cards('fol_wide_branching_tree', [[TREE.x, TREE.z, 15.5, -.6]], [1.15, 1.3, .7], .22);
  cards('fol_round_canopy_tree', [[roadX(-30) - 13, -30, 6.5, -.4]], [1.1, 1.3, .7], .12, true);
  // the far shore: a low blue-green line of woods all along the horizon
  for (const k of ['fol_round_canopy_tree', 'fol_dense_bush']) { const far = [];
    for (let x = -330; x < 330; x += rr(2, 5)) far.push([x, -330 + rr(-14, 14) + (R() < .1 ? 40 : 0), rr(3, 7) * (x < -150 ? 2 : 1), -.6]);
    cards(k, far, [.45, .62, .5], 0); }
  // Hand-composed silhouettes and seeded groundcover; all art is from the game.
  const wetland = mulberry(0xEBA6);
  const range = (a, b) => a + wetland() * (b - a);
  const growth = {};
  const grow = (key, x, z, h, dy = -.12) => (growth[key] ??= []).push([x, z, h, dy]);
  for (let i = 0; i < 3200; i++) {
    const z = range(-280, -108), side = wetland() < .5 ? -1 : 1;
    const off = RW + .20 + wetland() ** 2 * 12, x = roadX(z) + side * off;
    if (Math.abs(x-channelX(z)) < channelW(z)*.9) continue;
    grow('fol_tall_wild_grass',x,z,range(.32,.82));
    if (i%13===0) grow(i%3?'fol_white_wildflower_patch':'fol_yellow_flower_patch',x,z,range(.47,.85));
  }
  for(let i=0;i<520;i++){
    const z=range(-297,-137), sign=wetland()<.5?-1:1;
    const x=channelX(z)+sign*(channelW(z)+range(.0,2.8));
    grow(i%3?'fol_marsh_reeds':'fol_cattails',x,z,range(.8,2.1),-.04);
  }
  // Tall banyan at the bend, a grove beyond it and a low forested far bank.
  for(const [key,z,offset,h] of [
    ['fol_banyan_tree',-146,-12,14.5],['fol_wide_branching_tree',-164,-18,10.4],
    ['fol_round_canopy_tree',-186,-14,9.2],['fol_slim_canopy_tree',-205,-10,10.7],
    ['fol_wide_branching_tree',-232,13,9.5],['fol_banyan_tree',-249,-15,13.5],
    ['fol_round_canopy_tree',-266,-26,12.2]
  ]) grow(key,roadX(z)+offset,z,h,-.28);
  for(let i=0;i<107;i++){
    const z=range(-315,-130), side=wetland()<.64?-1:1;
    const x=side<0?roadX(z)-range(19,62):channelX(z)+range(12,39);
    grow(i%3?'fol_round_canopy_tree':'fol_slim_canopy_tree',x,z,range(4.8,11),-.24);
    if(i%2===0) grow('fol_dense_bush',x+range(-2,2),z+range(-2,2),range(.9,2.4));
  }
  for(let i=0;i<175;i++){
    const z=range(-275,-110), x=roadX(z)+(wetland()<.5?-1:1)*range(5.5,12.5);
    if(Math.abs(x-channelX(z))<channelW(z)+.5)continue;
    grow(i%3?'fol_fern_clump':'fol_low_wide_bush',x,z,range(.55,1.6));
  }
  for(const [key,items] of Object.entries(growth)){
    items.sort((a,b)=>a[1]-b[1]);
    const tree=key.includes('tree'), reed=key.includes('reeds')||key.includes('cattails');
    cards(key,items,tree?[.91,1.14,.82]:reed?[1.02,1.15,.78]:[1.15,1.33,.76],tree?.18:reed?.07:.045,tree);
  }
  sc.add(grp); progress(1, 'The country opens out.');

  const back = { x: OX + roadX(Z_START - 1.5), z: OZ + Z_START - 1.5 };
  return {
    objects: [{ x: back.x, z: back.z, n: 'Back to WNCORE Station', t: 'f', to: 0 }],
    spawn: { x: OX + roadX(Z_START - 8), z: OZ + Z_START - 8 },
    bounds: { x0: OX - 65, x1: OX + 24, z0: OZ + Z_END, z1: OZ + Z_START },
    amb: [1.58, 1.46, 1.22], fog: 0x94b8d6, fogD: .002,
    skyYaw: SKY_YAW,
    shadowCasters: shCast,
    reset() {},
    surfaceAt(x, z) {
      const d = Math.abs(x - OX - roadX(z - OZ));
      return d < RW - .24 ? 'gravel' : d < RW + .26 ? 'earth' : 'grass';
    },
    elev(x, z) { return groundY(x - OX, z - OZ); },
    col(o) { const c = OX + roadX(o.z - OZ); o.x = Math.max(c - WALK, Math.min(c + WALK, o.x)); },
    pose(P, pos, tgt) {
      const pz = P.z - OZ, ahead = roadX(pz - 22);
      pos.set(OX + (P.x - OX) * .8 + ahead * .2 + .6, H + 4.3, P.z + 10);
      tgt.set(OX + (P.x - OX) * .5 + ahead * .3 + 1.6, H + 2.2, P.z - 22); return 0;
    },
    update(t, cam, W, tod = null, fog = null) {
      syncSkyUniforms(u, tod, W, t, fog);
      u.uRoadWet.value = W.wet ?? W.rain;
      u.uDull.value = Math.min(1, Math.max(0, (W.cloud - .55) * 1.8, W.rain));
      if (tod) {
        tod.dirForYaw(tod.lightDir, SKY_YAW, u.uLightW.value);
        u.uShStr.value = tod.shadowStrength * (1 - u.uDull.value * .75);
      }
      sky.position.set(cam.x - OX, cam.y, cam.z - OZ);
    },
    setVisible(v) { grp.visible = v; },
  };
}
