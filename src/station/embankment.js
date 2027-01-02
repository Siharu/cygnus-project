// ===== THE EMBANKMENT ROAD: a gravel track on a grass dike over open green country =====
// Same low perspective shot and interface as rainroad.js. A scenic place: no story hooks.
import {groundUniforms,AIR_COVER_GLSL} from '../env/ground_air.js';
import { softGroundTexture, SOFT_GROUND_GLSL } from './soft_ground.js';
import { createSky, SKY_GLSL, createSkyUniforms, syncSkyUniforms } from './city_sea.js';
import { windUniforms, CARD_WIND_GLSL } from './wind.js';
import { createWaterMotion,WATER_MOTION_GLSL } from './water_motion.js';
import { canopySunWeight, canopyLightState, isCanopyTree, createCanopyShadowField, CANOPY_SHADOW_GLSL } from './day_canopy_shadow.js';
import { createDayContactField, DAY_CONTACT_GLSL, DAY_SURFACE_GLSL } from './wet.js';
import { registerShadowCaster } from '../env/object_shadows.js';
import { moisture } from '../env/moisture.js';

export const OX = 5000, OZ = 5000;
const SKY_YAW = Math.PI;
const Z_START = 30, Z_END = -265, RW = 2.9, WALK = 4.4, H = 3.4;
const TREE = { x: 11.5, z: -9 };
// The original route is untouched to the old end. A broad bend opens into the
// experimental floodplain beyond it, without a loading screen or a new map ID.
export const roadX = z => 6 * Math.sin((z - 6) * .028) * Math.min(1, Math.max(0, (10 - z) / 40)) - Math.max(0, -z - 30) * .17
  + 40 * (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, (-z - 120) / 145)))) * .5;
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// A slow, reed-lined side channel curves parallel to the walk.
export const channelX = z => roadX(z) + 20 + 4 * Math.sin((z + 155) * .047);
export const channelW = z => (7.5 + 2.3 * Math.sin(z * .038)) * sstep(110, 145, -z) * (1 - sstep(286, 312, -z));
// A single shore model drives the carved land, water silhouette, and wet bank.
export const CHANNEL_WATER_Y=-.12;
export const channelHalfWidth=(z,side,w=channelW(z))=>w*(1+.09*Math.sin(z*.13+side*1.7)+.045*Math.sin(z*.31+side*.8));
const channelBankWidth=w=>.5+2.1*sstep(.12,3,w);
export const channelShoreDistance=(x,z,w=channelW(z))=>{
 const dx=x-channelX(z);
 return Math.abs(dx)-channelHalfWidth(z,dx<0?-1:1,w);
};
const shoreWeight=(x,z)=>{
 const w=channelW(z),b=channelBankWidth(w);
 return sstep(0,.8,w)*(1-sstep(.50*b,b+.9,channelShoreDistance(x,z,w)));
};
const MOUNDS = [[24, -14, 5, 2.2], [17, -38, 7, 1.4], [38, -52, 10, 1.9], [-30, -44, 11, 1.2], [30, 4, 6, 1.3], [52, -96, 15, 2.4], [-55, -169, 23, 4.2], [-44, -225, 21, 3.1], [55, -231, 25, 2.7], [43, -290, 23, 3.2]];
export const groundY = (x, z) => {
  let y = H * (1 - sstep(4, 11.5, Math.abs(x - roadX(z))));
  for (const [mx, mz, r, h] of MOUNDS) y += h * (1 - sstep(0, 1, Math.hypot(x - mx, (z - mz) * 1.6) / r));
  y += .18 * Math.sin(x * .13 + z * .09) * sstep(9, 16, Math.abs(x - roadX(z)));
  const cw = channelW(z);
  if (cw > .0001) {
    const dx=x-channelX(z),w=channelHalfWidth(z,dx<0?-1:1,cw),edge=Math.abs(dx)-w;
    if(edge<=0) return CHANNEL_WATER_Y-Math.min(1.1,cw*.22)*sstep(0,w*.8,-edge);
    const bank=channelBankWidth(cw);
    if(edge<bank+1.) {
      const top=Math.max(y,CHANNEL_WATER_Y+.45);
      const shoulder=CHANNEL_WATER_Y+(top-CHANNEL_WATER_Y)*sstep(0,Math.min(bank,1.15),edge);
      const back=sstep(bank*.7,bank+1.,edge);
      y=shoulder*(1-back)+y*back;
    }
  }
  return y;
};
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// Meadow succession: wind-swept grass, flower-rich clearings, scrub and
// occasional young trees. Stratified patch centres keep open lanes in the
// field, with independent random streams so old route/trees never relocate.
export function meadowUnderstory(seed=0xD1F7E2){
 const rng=mulberry(seed), rr=(a,b)=>a+(b-a)*rng(), plants=[];
 function place(key,x,z,h){
   // All objects are decorative and outside the traversable eight-metre strip.
   const margin=Math.max(1.15,h*1.12);
   if(Math.abs(x-roadX(z))<WALK+margin||z< -315||z> 28)return;
   if(channelW(z)>.001&&channelShoreDistance(x,z)<margin+.45)return;
   plants.push({key,x,z,h,dy:-.10});
 }
 const flowers=['fol_white_wildflower_patch','fol_yellow_flower_patch'];
 // Three broken belts per side: near verge, mid-meadow and outer meadow.
 for(const side of [-1,1])for(const [n,lo,hi] of [[29,11,24],[25,23,44],[20,43,72]]){
   for(let i=0;i<n;i++){
     const z=12-(i+.18+rng()*.70)*306/n;
     // Open breaks in the sward create long views between textured clusters.
     if(rng()<.16)continue;
     const x=roadX(z)+side*rr(lo,hi), radius=rr(2.8,6.6);
     const kind=rng(), count=16+Math.floor(rng()*15);
     for(let j=0;j<count;j++){
       const a=rr(0,Math.PI*2),r=Math.sqrt(rng())*radius;
       const px=x+Math.cos(a)*r, pz=z+Math.sin(a)*r*rr(.72,1.3);
       const choice=rng();
       let key='fol_tall_wild_grass',h=rr(.46,1.02);
       if(kind<.28&&choice<.28){key=flowers[rng()<.74?0:1];h=rr(.34,.75)}
       else if(kind>.72&&choice<.42){key='fol_fern_clump';h=rr(.46,.94)}
       else if(choice<.18){key='fol_creeping_groundcover';h=rr(.26,.56)}
       else if(choice<.32){key='fol_broadleaf_plant';h=rr(.48,.89)}
       place(key,px,pz,h);
     }
     // A few patches become heath/scrub; most remain simply grass and flowers.
     if(kind>.79){
       place(kind>.93?'fol_flowering_bush':'fol_thorny_shrub',x+rr(-1.5,1.5),z+rr(-1.2,1.2),rr(.9,1.55));
       if(rng()<.44) place('fol_sapling',x+rr(-2.4,2.4),z+rr(-2.4,2.4),rr(1.45,2.65));
     }
     if(kind<.10&&rng()<.6)place('fol_fallen_leafy_branch',x+rr(-2,2),z+rr(-2,2),rr(.32,.60));
   }
 }
 return plants;
}

// shared light & horizon haze synced to the shared sky dome
const SUN = `uniform float uT,uDull,uRain,uFlash,uNaturalDay,uCov;uniform vec3 uFog;uniform mat3 uSky;
vec3 sunlight(vec3 c,vec2 p){
 float cl=smoothstep(.5,.68,fb(p/34.+vec2(uT*.045,uT*.016)))*(1.-uDull)*(.35+.65*uDay);
 // A clear sky cannot create broad moving cloud shadows on the ground.
 cl*=1.-uNaturalDay*(1.-smoothstep(.22,.48,uCov));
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

// Color separation and low river mist fade in beyond the old route. The
// same grade is applied to the reflected foliage, so it belongs to the scene.
const FLOODPLAIN_MOOD = `
vec3 floodplainMood(vec3 c,float d,vec3 w,float foliage,float leafDay){
 float zone=1.-smoothstep(-148.,-112.,w.z-${OZ}.);
 if(zone<=.001)return haze(c,d,w);
 float lum=dot(c,vec3(.28,.62,.10));
 float shade=1.-smoothstep(.13,.49,lum);
 // Under daylight, retain the painted foliage palette beyond the old road.
 vec3 grade=mix(c,vec3(lum),mix(.18+.29*foliage,.065,leafDay));
 grade*=mix(vec3(.99,.98,.95),vec3(.76,.88,.99),shade*(.58+.37*foliage)*(1.-.84*leafDay));
 grade+=vec3(.037,.021,.004)*smoothstep(.26,.63,lum)*uTwil;
 vec3 v=normalize(w-cameraPosition);
 float depth=smoothstep(19.,130.,d);
 float low=1.-smoothstep(.35,10.,w.y);
 float streak=fb((w.xz-vec2(${OX}.,${OZ}.))*vec2(.023,.070)+vec2(uT*.032,0.));
 vec3 fog=skyCol(uSky*normalize(vec3(v.x,.04,v.z)),uFog,uRain,uT);
 float far=smoothstep(80.,520.,d)*.84;
 vec3 original=mix(c,fog,far);grade=mix(grade,fog,far);
 fog=mix(fog,vec3(.32,.40,.43),(.55+.20*uRain)*uDay*(1.-uBlack));
 float mist=depth*(.075+low*(.12+.13*streak))*(.71+.29*uTwil+.28*uRain);
 return mix(original,mix(grade,fog,mist),zone);
}`;

export async function buildEmbankment({ T, sc, IM, ren }, progress = () => {}) {
  const wait = () => new Promise(r => setTimeout(r, 0));
  const R = mulberry(0x5EED), rr = (a, b) => a + R() * (b - a), pick = a => a[R() * a.length | 0];
  progress(.1, 'Climbing the embankment…'); await wait();
  const grp = new T.Group(); grp.position.set(OX, 0, OZ); grp.visible = false;

  // Static footprint shadow field for verge plants and trees. Local coordinates
  // cover the walking corridor and river banks; no extra draw calls per plant.
  const contact=createDayContactField(T,{x0:-110,z0:-340,x1:95,z1:65,width:512,height:768});
  const canopy=createCanopyShadowField(T);

  // shared atmospheric sky dome (level horizon, facing -Z)
  const waterMotion=createWaterMotion(T);
  const u = createSkyUniforms(T, {
    ...groundUniforms,...waterMotion.uniforms,uRoadPond:{value:0},
    uRoadWet: { value: 0 },
    uDropRain: { value: 0 },
    uDull: { value: 0 },
    uSky: { value: new T.Matrix3() },
    uLightW: { value: new T.Vector3(0.45, 0.35, -0.82) },
    uShStr: { value: 1 },
    uCanopyShadow:{value:canopy.texture},uCanopyRegion:{value:canopy.bounds},uCanopyWeight:{value:0},
    uNaturalDay:{value:0},
    uDayContact:{value:contact.texture},uDayContactRegion:{value:contact.region},
  });
  const sky = createSky(T, u);
  sky.rotation.set(0, SKY_YAW, 0);
  sky.updateMatrix();
  u.uSky.value.setFromMatrix4(sky.matrix).transpose();
  grp.add(sky);

  const mat = (vertexShader, fragmentShader, extra = {}, opt = {}) => new T.ShaderMaterial({ uniforms: { ...u, ...extra }, vertexShader, fragmentShader, ...opt });

  // ground: the height is baked into the mesh; slope shading & lone tree shadow follow the live light direction
  const land = new T.PlaneGeometry(520, 560, 520, 560).rotateX(-Math.PI / 2).translate(0, 0, -220), p = land.attributes.position;
  const road = new Float32Array(p.count), shore = new Float32Array(p.count), slopeX = new Float32Array(p.count), slopeZ = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    p.setY(i, groundY(x, z));
    road[i] = x - roadX(z);
    shore[i] = shoreWeight(x,z);
    slopeX[i] = (groundY(x + .6, z) - groundY(x - .6, z)) / 1.2;
    slopeZ[i] = (groundY(x, z + .6) - groundY(x, z - .6)) / 1.2;
  }
  land.setAttribute('road', new T.BufferAttribute(road, 1));
  land.setAttribute('shore',new T.BufferAttribute(shore,1));
  land.setAttribute('slopeX', new T.BufferAttribute(slopeX, 1));
  land.setAttribute('slopeZ', new T.BufferAttribute(slopeZ, 1));
  grp.add(new T.Mesh(land, mat(
    'attribute float road,shore,slopeX,slopeZ;varying vec3 w;varying float d,rd,sx,sz,shor;void main(){rd=road;shor=shore;sx=slopeX;sz=slopeZ;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;d=length(p.xyz-cameraPosition);gl_Position=projectionMatrix*viewMatrix*p;}',
    `uniform vec3 uLightW;uniform float uShStr,uRoadWet,uRoadPond;varying vec3 w;varying float d,rd,sx,sz,shor;${SKY_GLSL}${SUN}${FLOODPLAIN_MOOD}${AIR_COVER_GLSL}${DAY_CONTACT_GLSL}${DAY_SURFACE_GLSL}${CANOPY_SHADOW_GLSL}${WATER_MOTION_GLSL}${SOFT_GROUND_GLSL}
void main(){vec2 p=w.xz-vec2(${OX}.,${OZ}.);float a=abs(rd),fade=1.-smoothstep(25.,90.,d);
 float dayK=surfaceDay(uDay,uTwil,uBlack,normalize(uSun).y);
 vec3 g=mix(vec3(.235,.345,.145),vec3(.44,.53,.245),fb(p*.07));g=mix(g,vec3(.58,.58,.29),smoothstep(.52,.75,fb(p*.19+4.))*.55);
 g*=1.+(n(p*vec2(11.,5.))-.5)*.55*fade+(n(p*2.3)-.5)*.22;
 // Subtle long swaths of mature seedheads amid shorter green growth.
 float meadowCover=smoothstep(10.,24.,a)*(1.-shor);
 float hay=smoothstep(.53,.74,fb(p*vec2(.084,.046)+vec2(7.,13.)));
 g=mix(g,g*vec3(1.12,1.075,.90)+vec3(.014,.009,.002),meadowCover*hay*.55);
 g=mix(g,vec3(.19,.30,.13),smoothstep(.58,.72,fb(p*vec2(.028,.07)+13.))*smoothstep(14.,30.,a)*.75);
 // Long patches of straw and dark tussocks follow the bank.
 float swath=n(p*vec2(.28,.62)+n(p*.16)*2.);
 float straw=smoothstep(.55,.81,swath+.18*(n(p*4.)-.5));
 g=mix(g,vec3(.54,.51,.30),straw*.39);
 g*=.85+.25*swath+.13*fade*(n(p*vec2(16.,6.))-.5);

 // Compacted wheel paths hold moisture. Loose stones collect between them.
 float wander=.19*sin(p.y*.36)+.23*(n(vec2(p.y*.36,4.))-.5);
 float track=abs(abs(rd+wander)-1.14);
 float grit=n(p*9.);
 float rut=1.-smoothstep(.09,.47,track+.16*(grit-.5));
 float fines=n(p*vec2(12.,3.));
 float micro=1.-smoothstep(11.,30.,d);
 vec3 gr=mineralGround(p,d,uRoadWet*.37,0.);
 gr=mix(gr,vec3(.48,.41,.32),.23+.13*fb(p*.8));
 gr*=1.+(grit-.5)*.15*fade+(fines-.5)*.14*fade;
 float stone=smoothstep(.63,.85,n(p*17.));
 vec2 grainSun=normalize(uLightW.xz+vec2(.001,0.));
 float shade=smoothstep(.63,.85,n(p*17.+mix(vec2(.31,.48),grainSun*.43,dayK*(1.-uDull))));
 gr+=vec3(.046,.043,.038)*(stone-shade)*micro*(1.-.72*rut);
 gr*=1.-(.07+.14*uRoadWet)*rut*fade-.055*uRoadWet;
 float edge=(fb(p*1.7)-.5)*1.15+.25*(grit-.5)+soilEdge(p);
 float onr=1.-smoothstep(${RW}-.45,${RW}+.26,a+edge);
 float crown=(1.-smoothstep(.06,.65,abs(rd+wander)))*smoothstep(.45,.7,fines*.32+.68*swath);
 float bankMask=clamp(shor*(.84+.25*fb(p*.91)+.14*(grit-.5)),0.,1.)*(1.-onr);
 float wetSoil=1.-smoothstep(.05,.75,w.y-(${CHANNEL_WATER_Y}));
 vec3 wornBank=mineralGround(p,d,wetSoil*.6,0.);
 wornBank*=mix(vec3(1.),vec3(.60,.67,.72),wetSoil*.78);
 wornBank*=1.+(n(p*14.)-.5)*.12*fade;
 wornBank+=vec3(.032,.028,.023)*stone*micro*(1.-wetSoil*.55);
 g=mix(g,wornBank,bankMask);
 vec3 c=mix(g,gr,onr);c=mix(c,g*.81,crown*.68*onr);
 float flood=1.-smoothstep(-148.,-112.,p.y);
 float damp=(1.-smoothstep(.05,.9,w.y))*flood;
 c=mix(c,c*vec3(.55,.67,.68),damp*.64*(1.-onr));
 // Darker broken road ruts and a subtle cool wet margin after the bend.
 float wetp=smoothstep(.59,.78,fb(p*vec2(.45,.19)+16.));
 c*=1.-flood*onr*(.09+.14*wetp)*rut;
 // Slope shading follows the live light direction
 vec3 N=normalize(vec3(-sx,1.,-sz));
 float slopeLit=clamp(dot(N,normalize(uLightW)),0.,1.);
 float sh=smoothstep(.65,.12,slopeLit)*uShStr;
 c*=mix(vec3(1.06,1.,.90),vec3(.40,.48,.52),sh*(1.-onr));
 // Clear daylight reveals the crowned gravel and distinct turf micro-relief.
 // Only side-facing slopes receive extra contrast, not a blanket exposure boost.
 float sideLight=clamp((slopeLit-max(.0,uLightW.y))*.50,-.32,.17);
 if(dayK>.001){
   c*=1.+sideLight*dayK*(1.-uDull)*(.65+.35*(1.-onr));
   c=dayMaterial(c,dayK,1.-onr);
   c*=1.-dayContact(p)*dayK*(.32+.12*(1.-uDull))*(1.-smoothstep(90.,180.,d));
 }
 // Native silhouette field conforms to the full terrain, including the lone tree.
 float treeShade=canopyShade(p);
 // Diffuse skylight remains in shade, rather than treating it as black ink.
 c*=mix(vec3(1.)+vec3(.12,.09,.025)*uNaturalDay,vec3(.47,.61,.70),treeShade);
 vec3 lit=sunlight(c,p);
 float throughfall=1.-airCover(w,.0);
 float wet=clamp(uRoadWet,0.,1.)*onr*throughfall;
 float retention=mix(.24,.94,flood); // elevated gravel approach drains faster than low floodplain
 float level=max(wet*.46,clamp(uRoadPond,0.,1.)*retention*throughfall);
 if(max(wet,level)>.001){
   float catchment=fb(p*vec2(.44,.16)+13.);
   float threshold=mix(.83,.53,smoothstep(.09,.83,level));
   float near=1.-smoothstep(27.,95.,d);
   float puddle=onr*rut*smoothstep(threshold,threshold+.05,catchment)*smoothstep(.16,.62,level)*retention*near;
   lit*=1.-wet*(.055+.125*flood);
   if(puddle>.001){
     vec3 eye=normalize(cameraPosition-w);vec3 impact=waterRain(p,uT,near*throughfall),chop=waterChop(p,.55);
     vec2 wob=chop.xy*.065+impact.xy*.12;
     vec3 Nw=normalize(vec3(wob.x,1.,wob.y));float slick=pow(1.-max(eye.y,0.),3.);
     vec3 reflectedSky=skyCol(uSky*reflect(-eye,Nw),uFog,uRain,uT);
     reflectedSky+=impact.z*mix(vec3(.11,.15,.20),vec3(.26,.31,.36),uDay)*(1.-.7*uBlack);
     lit=mix(lit,reflectedSky,min(.64,puddle*(.28+.54*slick)));
   }
 }
 gl_FragColor=vec4(floodplainMood(lit,d,w,.92-.63*onr,0.),1.);}`,{uSoil:{value:softGroundTexture(T,IM,'soil',ren)}})));
  // Shallow water follows the actual carved channel. Shared sky reflection at
  // grazing angles, fine broken ripples and muted submerged silt at the edges.
  const mirrorScene = new T.Scene(), mirrorCards = new T.Group();
  mirrorCards.position.set(OX,0,OZ); mirrorScene.add(mirrorCards);
  const mirrorCam = new T.PerspectiveCamera();
  const mirrorRT = new T.WebGLRenderTarget(480,270,{minFilter:T.LinearFilter,magFilter:T.LinearFilter,format:T.RGBAFormat,depthBuffer:true,stencilBuffer:false});
  const mirrorVP = new T.Matrix4(), mirrorDir = new T.Vector3(), mirrorUp = new T.Vector3(), mirrorTarget = new T.Vector3();
  const mirrorQ = new T.Quaternion(), oldClear = new T.Color(), captureVP = new T.Matrix4();
  const mirrorReady = {value:0}, viewFrustum=new T.Frustum(), viewVP=new T.Matrix4();
  const waterPos = [], waterUv = [], waterIx = [];
  for (let i = 0; i <= 400; i++) {
    const z=-110-i*.505,w=channelW(z),x=channelX(z);
    const underlap=Math.min(.48,w*.30);
    waterPos.push(x-channelHalfWidth(z,-1,w)-underlap,CHANNEL_WATER_Y,z,x+channelHalfWidth(z,1,w)+underlap,CHANNEL_WATER_Y,z);
    waterUv.push(0, z, 1, z);
    if (i) { const a = (i - 1) * 2; waterIx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const waterG = new T.BufferGeometry();
  waterG.setIndex(waterIx);
  waterG.setAttribute('position', new T.Float32BufferAttribute(waterPos, 3));
  waterG.setAttribute('uv', new T.Float32BufferAttribute(waterUv, 2));
  const water = new T.Mesh(waterG, mat(
    'varying vec3 w;varying vec2 q;varying float d;void main(){q=uv;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;d=length(w-cameraPosition);gl_Position=projectionMatrix*viewMatrix*p;}',
    `uniform sampler2D uMirror;uniform mat4 uMirrorVP;uniform float uDropRain,uMirrorReady;varying vec3 w;varying vec2 q;varying float d;${SKY_GLSL}${SUN}${FLOODPLAIN_MOOD}${AIR_COVER_GLSL}${WATER_MOTION_GLSL}
void main(){
 vec2 p=w.xz-vec2(${OX}.,${OZ}.);
 vec3 view=normalize(cameraPosition-w);
 float ripple=fb(p*vec2(.9,2.6)+vec2(uT*.13,-uT*.22));
 // Wind and short capillary waves follow actual wind. Rain adds circular slopes.
 vec3 chop=waterChop(p,1.03),impact=waterRain(p,uT,(1.-smoothstep(18.,80.,d))*(1.-airCover(w,0.)));
 float rainRing=impact.z,rough=uWaterMotion.z;
 vec3 norm=normalize(vec3((ripple-.5)*.18+chop.x*.22+impact.x*.12,1.,(n(p*vec2(1.2,5.)+uT*.3)-.5)*.14+chop.y*.22+impact.y*.12));
 vec3 reflected=reflect(-view,norm);
 vec3 sky=skyCol(uSky*reflected,uFog,uRain,uT);
 vec4 mp=uMirrorVP*vec4(w,1.);
 vec2 uv=mp.xy/max(.001,mp.w)*.5+.5;
 // Long low ripples skew the reflected tree trunks rather than blurring the whole channel.
 uv+=vec2(norm.x,norm.z)*.095+vec2((n(p*vec2(.38,7.)+uT*.16)-.5)*.010,0.)+chop.xy*.021+impact.xy*.013;
 vec4 mr=texture2D(uMirror,uv);
 if(rough>.12&&uMirrorReady>.5){
   vec2 blur=vec2(.0021,.0037)*(1.+3.*rough);
   vec4 soft=.5*(texture2D(uMirror,clamp(uv+blur,.001,.999))+texture2D(uMirror,clamp(uv-blur,.001,.999)));
   mr=mix(mr,soft,rough*.52);
 }
 float inside=step(0.,uv.x)*step(0.,uv.y)*step(uv.x,1.)*step(uv.y,1.)*step(.001,mp.w);
 sky=mix(sky,mr.rgb*vec3(.72,.82,.86),mr.a*inside*uMirrorReady*.91*(1.-.34*uDropRain)*(1.-.23*rough));
 float fres=pow(1.-max(dot(view,norm),0.),3.);
 float bank=smoothstep(.32,.49,abs(q.x-.5));
 vec3 silt=sunlight(vec3(.20,.21,.17)*(1.+(ripple-.5)*.36),p);
 vec3 col=mix(silt*.80,sky,.57+.38*fres);
 col=mix(col,silt,bank*.48);
 float glint=pow(max(dot(normalize(uSun),uSky*reflected),0.),mix(42.,22.,rough))*uDay*(1.-uDull)*(1.-.8*uDropRain);
 col+=vec3(.50,.32,.15)*glint*.65*(1.-.46*rough);
 col+=vec3(.065,.082,.080)*smoothstep(.57,.75,ripple)*(1.-bank)*(.19+.30*uDay);
 col+=rainRing*vec3(.045,.052,.055)*(1.-.7*uWaterMotion.w);
 col+=vec3(.055,.062,.066)*chop.z*smoothstep(.65,.98,uWaterMotion.x)*(1.-bank)*(1.-smoothstep(55.,145.,d))*(1.-uWaterMotion.w);
 col=mix(col,col*vec3(.78,.84,.91),uDropRain*.45);
 gl_FragColor=vec4(floodplainMood(col,d,w,.25,0.),1.);
}`, {uMirror:{value:mirrorRT.texture},uMirrorVP:{value:mirrorVP},uMirrorReady:mirrorReady,...waterMotion.uniforms}, { side:T.DoubleSide }));
  grp.add(water);
  let lastMirror=-Infinity;
  // Like the recessed glass, capture before the main render, never in a
  // mesh callback that changes the renderer's current WebGL render stack.
  function renderReflections(renderer,camera){
    if(renderer.getContext?.()?.isContextLost?.()){mirrorReady.value=0;lastMirror=-Infinity;return;}
    if(!grp.visible || camera.getWorldPosition(mirrorCam.position).y<=-.12 || performance.now()-lastMirror<50)return;
    // Preserve the original visible-water cull when moving capture out of
    // the mesh callback; don't render the remote channel on every road frame.
    water.updateWorldMatrix(true,false);
    viewVP.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    if(!viewFrustum.setFromProjectionMatrix(viewVP).intersectsObject(water))return;
    lastMirror=performance.now();
    camera.getWorldPosition(mirrorCam.position); mirrorCam.position.y=-.24-mirrorCam.position.y;
    camera.getWorldDirection(mirrorDir);mirrorDir.y*=-1;
    camera.getWorldQuaternion(mirrorQ);mirrorUp.set(0,1,0).applyQuaternion(mirrorQ);mirrorUp.y*=-1;
    mirrorCam.up.copy(mirrorUp);mirrorTarget.copy(mirrorCam.position).add(mirrorDir);mirrorCam.lookAt(mirrorTarget);
    mirrorCam.updateMatrixWorld();mirrorCam.projectionMatrix.copy(camera.projectionMatrix);
    mirrorCam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    captureVP.multiplyMatrices(mirrorCam.projectionMatrix,mirrorCam.matrixWorldInverse);
    const target=renderer.getRenderTarget(),face=renderer.getActiveCubeFace?.()??0,mip=renderer.getActiveMipmapLevel?.()??0,alpha=renderer.getClearAlpha(),xr=renderer.xr.enabled,shadows=renderer.shadowMap.autoUpdate;
    renderer.getClearColor(oldClear);
    try {
      renderer.xr.enabled=false;renderer.shadowMap.autoUpdate=false;
      renderer.setRenderTarget(mirrorRT);renderer.setClearColor(0,0);renderer.clear();renderer.render(mirrorScene,mirrorCam);
      mirrorVP.copy(captureVP);mirrorReady.value=1;
    } catch(e) {
      // A partially rendered texture must not be sampled with a stale matrix.
      mirrorReady.value=0;console.warn('Embankment mirror fallback to sky',e.message);
      lastMirror=performance.now()+500;
    } finally {
      renderer.setRenderTarget(target,face,mip);renderer.setClearColor(oldClear,alpha);renderer.xr.enabled=xr;renderer.shadowMap.autoUpdate=shadows;
    }
  }
  progress(.5, 'Letting the grass grow…'); await wait();

  // upright cut-outs, one mesh per picture
  const TX = {}, tex = k => TX[k] || (TX[k] = Object.assign(new T.Texture(IM[k]), { needsUpdate: true }));
  const shCast = []; // native alpha casters
  const cards = (key, list, tint, sway, casts = false, mirror = false) => {
    const pos = [], uv = [], ix = [], side = [];
    list.forEach(([x, z, h, dy = -.12, meadow = false], i) => { const w = h * IM[key].width / IM[key].height, y = groundY(x, z) + dy, f = (meadow ? mulberry(Math.imul(Math.round(x*100),73856093)^Math.imul(Math.round(z*100),19349663))() : R()) < .5 ? 1 : 0, b = i * 4;
      const tree=isCanopyTree(key,h),rooted=channelW(z)<.001||channelShoreDistance(x,z)>=-.02;
      const canopyGround=tree&&rooted&&canopy.add(IM[key],x,z,w,Math.max(.25,h+Math.min(0,dy)),!!f);
      if((casts||canopyGround)&&(!tree||rooted))shCast.push({visible:true,userData:{key,h,ax:.5,c:.02,canopyGround,groundShadowWeight:0},material:{map:tex(key)},position:{x:OX+x,y:groundY(x,z),z:OZ+z},scale:{x:w,y:h}});
      if((tree&&rooted)||y>-.25){const large=h>3;contact.stamp(x,z,large?Math.max(.8,w*.23):Math.max(.42,w*.4),large?h*.15:Math.max(.45,h*.34),meadow?(large?.50:h>1.2?.29:.13):(large?.72:h>1.2?.50:.32));}
      pos.push(x - w / 2, y, z, x + w / 2, y, z, x + w / 2, y + h, z, x - w / 2, y + h, z); uv.push(f, 0, 1 - f, 0, 1 - f, 1, f, 1); side.push(0,1,1,0); ix.push(b, b + 1, b + 2, b, b + 2, b + 3); });
    const g = new T.BufferGeometry(); g.setIndex(ix); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));g.setAttribute('cardSide',new T.Float32BufferAttribute(side,1));
    const m = new T.Mesh(g, mat(
      CARD_WIND_GLSL + 'attribute float cardSide;varying float vCardSide;varying vec2 q;varying vec3 w;varying float d;void main(){q=uv;vCardSide=cardSide;vec4 p=windCard();w=p.xyz;d=length(p.xyz-cameraPosition);gl_Position=projectionMatrix*viewMatrix*p;}',
      `uniform sampler2D map;uniform vec3 tint,uLightW;uniform float uLeaf;varying float vCardSide;varying vec2 q;varying vec3 w;varying float d;${SKY_GLSL}${SUN}${FLOODPLAIN_MOOD}${DAY_SURFACE_GLSL}
void main(){vec4 t=texture2D(map,q);if(t.a<.42)discard;
  // Painted leaf cards already contain deep occlusion. Add reflected sky/ground
  // fill only under normal daylight, not a global exposure or weather adjustment.
  float leafDay=uLeaf*uNaturalDay*smoothstep(.52,.86,uDay)*(1.-smoothstep(.2,.68,uTwil));
  vec3 neutralTint=mix(tint,vec3(dot(tint,vec3(.28,.54,.18))),.39);
  vec3 c=t.rgb*mix(neutralTint,mix(neutralTint,vec3(1.),.50),leafDay)*mix(.62+.55*q.y,.83+.34*q.y,leafDay);c+=vec3(.10,.09,.055)*smoothstep(.35,1.,q.x*.5+q.y*.6)*t.g*1.8*(uDay+uTwil*.6);
 float dayK=surfaceDay(uDay,uTwil,uBlack,normalize(uSun).y);
 c=dayMaterial(c,dayK,1.);
 // The baked leaf texture supplies fine detail. Broad light rolls across
 // the actual sun-facing crown, and the lower/away crown keeps blue skylight.
 float facing=clamp(.5+(vCardSide-.5)*uLightW.x*1.15,0.,1.);
 float crown=smoothstep(.13,.97,q.y);
 float value=dot(t.rgb,vec3(.28,.62,.10));
 float direct=clamp(.45*crown+.30*facing+.25*smoothstep(.16,.64,value),0.,1.);
 vec3 shadowFill=mix(vec3(.56,.68,.78),vec3(.84,.91,.98),leafDay);
  vec3 crownLight=mix(vec3(1.27,1.20,1.06),vec3(1.20,1.15,1.05),leafDay);
  vec3 response=mix(shadowFill,crownLight,smoothstep(.20,.82,direct));
 c*=mix(vec3(1.),response,uNaturalDay);
 c*=1.-mix(.13,.045,leafDay)*dayK*(1.-smoothstep(.03,.45,q.y));
 gl_FragColor=vec4(floodplainMood(sunlight(c,w.xz-vec2(${OX}.,${OZ}.)),d,w,1.,leafDay),1.);}`,
      { map: { value: tex(key) }, tint: { value: new T.Vector3(...tint) }, uLeaf:{value:key.startsWith('fol_')&&tint[0]>.6?1:0}, sway: { value: sway }, ...windUniforms }, { side: T.DoubleSide }));
    m.frustumCulled = false; grp.add(m);
    if(mirror){
      const reflected=m.clone();
      // Keep live shared wind uniforms. ShaderMaterial.clone deep-copies vector
      // uniforms and would reject the lightweight wind vector records.
      // Reflection rays enter from below the surface. Submerged roots and
      // bank fragments are not visible in the reflected image. Only this
      // reflection material is clipped; the normal bank is unchanged.
      reflected.material=new T.ShaderMaterial({uniforms:m.material.uniforms,vertexShader:m.material.vertexShader,
        fragmentShader:m.material.fragmentShader.replace('void main(){','void main(){if(w.y<-.12)discard;'),side:m.material.side});
      mirrorCards.add(reflected);
    }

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
    if(channelW(z)>.01 && channelShoreDistance(x,z)<.65) continue;
    grow('fol_tall_wild_grass',x,z,range(.32,.82));
    if (i%13===0) grow(i%3?'fol_white_wildflower_patch':'fol_yellow_flower_patch',x,z,range(.47,.85));
  }
  for(let i=0;i<520;i++){
    const z=range(-297,-137), sign=wetland()<.5?-1:1;
    const x=channelX(z)+sign*(channelHalfWidth(z,sign)+range(.32,2.6)),h=range(.8,2.1);
    if(Math.sin(z*.19+sign*1.2)+.55*Math.sin(z*.43)<-.78)continue;
    grow(i%3?'fol_marsh_reeds':'fol_cattails',x,z,h,-.04);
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
    if(channelW(z)>.01 && channelShoreDistance(x,z)<.7)continue;
    grow(i%3?'fol_fern_clump':'fol_low_wide_bush',x,z,range(.55,1.6));
  }
  const stones=mulberry(0x5A71);
  for(let i=0;i<84;i++){
    const z=-138-stones()*158,sign=stones()<.5?-1:1;
    const x=channelX(z)+sign*(channelHalfWidth(z,sign)+.30+stones()*1.4);
    const key=i%3?'rok_01':'rok_05',height=.23+stones()*.42;
    if(IM[key])grow(key,x,z,height,-.06);
  }
  for(const p of meadowUnderstory())if(IM[p.key])(growth[p.key]??=[]).push([p.x,p.z,p.h,p.dy,true]);
  for(const [key,items] of Object.entries(growth)){
    items.sort((a,b)=>a[1]-b[1]);
    const tree=key.includes('tree'), reed=key.includes('reeds')||key.includes('cattails'),rock=key.startsWith('rok_');
    cards(key,items,tree?[.91,1.14,.82]:reed?[1.02,1.15,.78]:rock?[1.02,.99,.94]:[1.15,1.33,.76],tree?.18:reed?.07:rock?0:.045,tree,tree||reed||rock||key==='fol_dense_bush'||key==='fol_low_wide_bush');
  }
  // Old access-road markers: concrete footings and rusted, non-blocking gate posts.
  // This marks the entrance visually instead of hiding it behind an invisible boundary.
  const gateZ=Z_END+2, gateX=roadX(gateZ);
  for(const side of [-1,1]){
    const gx=gateX+side*4.6, gy=groundY(gx,gateZ);
    const foot=new T.Mesh(new T.BoxGeometry(.85,.44,.85), new T.MeshStandardMaterial({color:0x646764,roughness:.95}));
    foot.position.set(gx,gy+.22,gateZ);grp.add(foot);
    const pole=new T.Mesh(new T.BoxGeometry(.19,2.45,.19),new T.MeshStandardMaterial({color:0x514943,roughness:.88,metalness:.36}));
    pole.position.set(gx,gy+1.65,gateZ);grp.add(pole);
    const cap=new T.Mesh(new T.BoxGeometry(.28,.18,.28),new T.MeshStandardMaterial({color:0x65605a,roughness:.95}));
    cap.position.set(gx,gy+2.96,gateZ);grp.add(cap);
  }
  // A real steel warning sign. Its former place-name has been scraped away.
  const gz=gateZ+1.25,gx=roadX(gz)+6.3,gy=groundY(gx,gz);
  let sign;
  try{
    if(typeof window==='undefined')throw Error('headless geometry-only test');
    const model=await new T.GLTFLoader().loadAsync(new URL('../../assets/game/locations/experiment/perimeter_sign.glb',import.meta.url).href);
    sign=model.scene;
    sign.traverse(o=>{if(o.isMesh&&o.material){const materials=Array.isArray(o.material)?o.material:[o.material];for(const m of materials){if(m.map){m.map.magFilter=T.NearestFilter;m.map.minFilter=T.NearestMipmapLinearFilter;m.map.needsUpdate=true;}}}});
  }catch(e){
    // If the local asset cannot load, use an unlettered solid plate.
    if(typeof window!=='undefined')console.warn('Perimeter sign unavailable',e.message);
    sign=new T.Group();
    const add=(x,y,z,w,h,d,col)=>{const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color:col,roughness:.95}));m.position.set(x,y,z);sign.add(m);};
    add(0,.10,0,.79,.60,.84,0x64695f);add(0,1.18,-.20,.22,2.03,.22,0x514943);add(0,1.89,0,2.4,1.08,.13,0x485043);
  }
  sign.name='Weathered perimeter warning sign';sign.position.set(gx,gy-.10,gz);sign.rotation.y=-.13;grp.add(sign);
  registerShadowCaster(sign,{dynamic:false});
  contact.stamp(gx,gz,.64,.66,.72);
  const silhouette=document.createElement('canvas');silhouette.width=96;silhouette.height=100;
  const si=silhouette.getContext('2d');si.fillStyle='#000';si.fillRect(0,0,96,45);si.fillRect(43,45,10,43);si.fillRect(32,88,32,12);
  const signCanopy=canopy.add(silhouette,gx,gz,2.44,2.43);
  const signMask=new T.CanvasTexture(silhouette);
  shCast.push({visible:true,material:{map:signMask},position:{x:OX+gx,y:gy,z:OZ+gz},scale:{x:2.44,y:2.43},userData:{key:'perimeter_sign',h:2.43,ax:.5,c:.02,canopyGround:signCanopy,groundShadowWeight:0}});
  contact.finish();
  sc.add(grp); progress(1, 'The country opens out.');

  const back = { x: OX + roadX(Z_START - 1.5), z: OZ + Z_START - 1.5 };
  const end = { x: OX + roadX(Z_END+2), z: OZ + Z_END+2 };
  // Flood gauge marks the slipway. The original road remains unobstructed.
  const armX=roadX(-38)+3.85,armY=groundY(armX,-38);
  for(let j=0;j<11;j++){
    const strip=new T.Mesh(new T.BoxGeometry(.25,.23,.23),new T.MeshLambertMaterial({color:j%2?0x9b3324:0xcab999}));
    strip.position.set(armX,armY+.115+j*.23,-38);grp.add(strip);
  }
  const signal=new T.Mesh(new T.BoxGeometry(.38,.27,.36),new T.MeshBasicMaterial({color:0xff9944}));
  signal.position.set(armX,armY+2.62,-38);grp.add(signal);
  return {
    tideReturn:{x:OX+roadX(-35),z:OZ-35},
    objects: [{ x: back.x, z: back.z, n: 'Back to WNCORE Station', t: 'f', to: 0 },
      { x: end.x, z: end.z, n: 'Continue through the broken perimeter', t:'f', to:7 },{x:OX+armX-1.8,z:OZ-38,t:'f',n:'Take the slipway to Low Water',to:12}],
    spawnEnd: {x:OX+roadX(Z_END+9),z:OZ+Z_END+9},
    spawn: { x: OX + roadX(Z_START - 8), z: OZ + Z_START - 8 },
    bounds: { x0: OX - 65, x1: OX + 24, z0: OZ + Z_END, z1: OZ + Z_START },
    amb: [1.58, 1.46, 1.22], fog: 0x94b8d6, fogD: .002,
    skyYaw: SKY_YAW,
    shadowCasters: shCast,
    get canopyCasterCount(){return canopy.count;},
    reset() {lastMirror=-Infinity;mirrorReady.value=0;},
    renderReflections,
    surfaceAt(x, z) {
      const d = Math.abs(x - OX - roadX(z - OZ));
      return d < RW + .26 ? 'earth' : 'grass';
    },
    waterAt(x,z){return channelShoreDistance(x-OX,z-OZ)<0?CHANNEL_WATER_Y:null;},
    elev(x, z) { return groundY(x - OX, z - OZ); },
    col(o) { const c = OX + roadX(o.z - OZ); o.x = Math.max(c - WALK, Math.min(c + WALK, o.x)); },
    pose(P, pos, tgt) {
      const pz = P.z - OZ, ahead = roadX(pz - 22);
      pos.set(OX + (P.x - OX) * .8 + ahead * .2 + .6, H + 4.3, P.z + 10);
      tgt.set(OX + (P.x - OX) * .5 + ahead * .3 + 1.6, H + 2.2, P.z - 22); return 0;
    },
    update(t, cam, W, tod = null, fog = null, options = null) {
      syncSkyUniforms(u, tod, W, t, fog);
      waterMotion.update(W,t);
      const soil=moisture.state(6);u.uRoadWet.value=soil?.open?.[0]??W.wet??0;u.uRoadPond.value=soil?.pond??0;
    u.uDropRain.value = W.rain || 0;
      u.uDull.value = Math.min(1, Math.max(0, (W.cloud - .55) * 1.8, W.rain));
      if (tod) {
        if(options?.worldLight?.ready){const d=options.worldLight.key.dir;u.uLightW.value.set(d.x,d.y,d.z);}else tod.dirForYaw(tod.lightDir, SKY_YAW, u.uLightW.value);
        u.uShStr.value = options?.worldLight?.ready?options.worldLight.key.shadowStrength*Math.sqrt(Math.max(0,options.worldLight.key.direct)):tod.shadowStrength * (1 - u.uDull.value * .75);
        const sun=(!options?.specialSky&&tod.activeBody==='sun')?canopySunWeight(tod.sunDir.y,W.cloud,W.rain,W.black):0;
        u.uNaturalDay.value=sun;
        const cast=canopyLightState(tod,u.uLightW.value,W,options);
        u.uCanopyWeight.value=cast.weight;
        canopy.update(u.uLightW.value,t,cast.weight);
        for(const s of shCast)if(s.userData.canopyGround)s.userData.groundShadowWeight=cast.blend;
      }
      sky.position.set(cam.x - OX, cam.y, cam.z - OZ);
    },
    setVisible(v) { grp.visible = v; },
  };
}
