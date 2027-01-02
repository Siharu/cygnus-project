// ===== DRIFTER — THE OVERLOOK (between WNCORE Station and the "???" city) =====
// A ledge high over the forest with the city lit in the distance, and a rope down the rock face.
// Two shots, both perspective: on the ledge you look north over the valley; on the rope you look back at the cliff.
//
//   const CLIFF = await buildCliff({ T, sc, IM }, progress)
//   CLIFF.objects  .spawn  .bounds  .amb  .fog  .fogD  .rope   CLIFF.climb: null on the ledge, else { y }
//   CLIFF.grab()            take hold of the rope
//   CLIFF.move(dir, dt, fast)  dir +1 down, -1 up -> 'bottom' | 'top' | null; fast slides down and sets the rope swinging
//   CLIFF.sway()            -> { x: sideways offset at the climber (world), tilt: roll for the sprite }
//   CLIFF.pose(P, pos, tgt) camera for this frame -> azimuth
//   CLIFF.update(t, camPos, fogColor, WX)   CLIFF.setVisible(bool)   .air (rain and sound surroundings, see weather.js)
import { loadImage } from './safe_img.js';
import { windUniforms, CARD_WIND_GLSL } from './wind.js';
import { createSky, SKY_GLSL, createSkyUniforms, syncSkyUniforms } from './city_sea.js';
import { CLOUD_FIELD_GLSL } from '../env/cloud_field.js';
import { CLOUD_ALT, CLOUD_UV_SCALE } from '../env/light.js';
import { ENV } from '../env/env.js';
import {createSkyFlockWeather,stepSkyFlockWeather} from './bird_weather.js';
import { createWet } from './wet.js';
import { createWaterMotion,WATER_MOTION_GLSL } from './water_motion.js';
import { createOceanUniforms,OCEAN_SURFACE_GLSL } from './ocean_surface.js';
import { CAT } from './city_catalog.js';
import { HEIGHT } from './city_layout.js';
import { retouch, straighten } from './city_shade.js';
import {overlookMistAccent} from './environment_depth.js';
import {visibleSkyline} from './skyline_observation.js';

const OX = 2000, OZ = 2000;        // far from the station, Silvan (1000,0) and the city (0,1000)
const FLOOR = -55;                 // the valley floor, below the ledge at y = 0
const DEPTH = 24;                  // how far down the rope goes
const CITY = { x: 14, z: -222, rx: 76, rz: 42 };
const ROPE = { x: 4.5, z: 0 };
const SKY_YAW = Math.PI;
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const url = p => new URL('../../assets/' + p, import.meta.url).href;
const load = (src, k) => loadImage(src, { label: 'overlook', w: CAT[k]?.w || 64, h: CAT[k]?.h || 64 });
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
    ...names.map(async k => { img[k] = await load(url('game/' + k + '.png'), k); }),
    ...TOWN.map(async k => { img[k] = straighten(retouch(await load(url('DRIFTER_POI_Asset_Library_v2/Individual_PNGs/SRC-' + k.slice(1).padStart(3, '0') + '_MasterSheetA_Extract.png'), k), k), k); progress(.1 + .5 * ++done / TOWN.length, 'Something is lit out there…'); }),
  ]);

  const grp = new T.Group(); grp.position.set(OX, 0, OZ); grp.visible = false;
  const tex = (src, near) => { const t = new T.Texture(src); t.magFilter = near ? T.NearestFilter : T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.needsUpdate = true; return t; };
  const canvas = (w, h, paint) => { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h); return c; };

  // ---------- sky: level horizon rotated to face north (-Z) over the valley and sea ----------
  const u = createSkyUniforms(T, {
    uKeyDir: { value: new T.Vector3() }, uScatter: { value: 0 },
  });
  const wx = createWet(T);
  const sky = createSky(T, u); sky.rotation.set(0, SKY_YAW, 0); sky.updateMatrix(); grp.add(sky);
  const skyMat = new T.Matrix3().setFromMatrix4(sky.matrix);      // dome -> world
  const skyInv = new T.Matrix3().copy(skyMat).transpose();        // world -> dome
  const _moonW = new T.Vector3();

  // distance haze matched directly to the horizon of the shared sky dome
  // Integrate optical depth along each view ray. The basin traps a colder,
  // denser layer while exposed ridges sit above it. All cutouts sample the
  // same world coordinates as the land behind them.
  const HAZE = `${CLOUD_FIELD_GLSL}
  uniform mat3 uSky;
  uniform float uCov;
  uniform vec2 uCloudOffset;
  uniform float uMistAir, uStormAir, uScatter, uOctaves;
  uniform vec3 uKeyDir;
  vec3 haze(vec3 c,float d,vec3 wp){
    if(d<24.)return c+uFlash*.12;
    vec3 vd=normalize(wp-cameraPosition);
    vec3 air=skyCol(uSky*normalize(vec3(vd.x,.04,vd.z)),uFog,uRain,uT);
    float farK=smoothstep(80.,440.,d);
    air*=mix(.54+.18*uDay,.94,farK);
    float depth=0., light=0.;
    float clearAir=uDay*(1.-max(uRain,max(uMistAir,uStormAir)))*(1.-smoothstep(.55,.91,uCov));
    float stepLen=(d-24.)*.25;
    for(int i=0;i<4;i++){
      vec3 pos=cameraPosition+vd*(24.+(float(i)+.5)*stepLen);
      float low=1.-smoothstep(-48.,-6.,pos.y);
      vec2 drift=pos.xz*.022-uCloudOffset*.65;
      float bank=uOctaves<2.? .5:n(drift);
      float density=mix(.0009,.00042,clearAir)+low*mix(.00065+.003*bank,.00032+.0011*bank,clearAir)+.0024*uMistAir+.0014*uStormAir;
      float optical=stepLen*density;
      if(uScatter>.001 && uOctaves>1.){
        vec2 shaft=(pos.xz+uKeyDir.xz*(${CLOUD_ALT.toFixed(1)}-pos.y)/max(.25,uKeyDir.y))*${CLOUD_UV_SCALE}-uCloudOffset;
        // One octave per step keeps the broad gaps aligned with ground shadows.
        float cloud=cfCloudDensity(shaft,0.,uCov,vec2(1.,0.),0.,1.);
        light+=exp(-depth)*(1.-exp(-optical))*(1.-smoothstep(.08,.55,cloud));
      }
      depth+=optical;
    }
    float forward=pow(max(0.,dot(vd,uKeyDir)),8.);
    vec3 rays=mix(vec3(.46,.62,.88),vec3(1.,.88,.67),uDay)*light*uScatter*(.2+.8*forward);
    // A temperature inversion traps drifting fog below the tallest crowns.
    // Sample the bank in world space so the skyline cuts through its surface.
    vec2 flow=wp.xz*vec2(.019,.046)-uCloudOffset*.55;
    float roll=uOctaves<2.? .5:.67*n(flow)+.33*n(flow*2.7+uCloudOffset);
    float top=-47.+28.*roll+9.*uMistAir+4.*uStormAir-8.*clearAir;
    float basin=(1.-smoothstep(top-13.-4.*clearAir,top+8.+6.*clearAir,wp.y))*smoothstep(30.,105.,d)
                *(1.-smoothstep(265.,400.,d));
    float deck=smoothstep(.60,.98,uCov);
    vec3 milk=mix(vec3(.13,.18,.31),vec3(.63,.76,.82),uDay);
    milk=mix(milk,vec3(.84,.51,.39),uTwil*.65);
    milk*=1.-.42*uStormAir;
    vec3 scene=mix(air,c,exp(-depth));
    scene=mix(scene,milk,basin*(mix(.31,.12,clearAir)+.15*deck+.31*uMistAir)*(.61+.68*roll));
    return scene+rays*1.55+uFlash*.12;
  }`;
  const COAST = `float coast(float x){return -284.-14.*sin(x*.021)-8.*sin(x*.067+1.)-3.*sin(x*.19);}`;
  const coast = x => -284 - 14 * Math.sin(x * .021) - 8 * Math.sin(x * .067 + 1) - 3 * Math.sin(x * .19);
  const vs = 'varying vec3 w;varying float d;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;d=length(p.xyz-cameraPosition);gl_Position=projectionMatrix*viewMatrix*p;}';
  const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  // rolling ground: wooded ridges to either side, a flat bowl for the city and the river
  const hill = (x, z) => {
    const side = smooth(48, 150, Math.abs(x - 10) + z * .12);
    const h = side * (21 + 11 * Math.sin(z * .028 + x * .011) + 7 * Math.sin(x * .047 - z * .019)) + 3.2 + 3.2 * Math.sin(x * .07 + z * .05) * Math.sin(z * .083);
    return Math.max(0, h) * smooth(1.05, 1.6, Math.hypot((x - CITY.x) / CITY.rx, (z - CITY.z) / CITY.rz)) * smooth(7, 30, Math.abs(x - riverX(z))) * smooth(-298, -236, z);
  };
  const land = new T.PlaneGeometry(1100, 400, 220, 100).rotateX(-Math.PI / 2).translate(0, 0, -185);
  { const p = land.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, FLOOR + hill(p.getX(i), p.getZ(i))); }
  const ground0 = new T.Mesh(land, new T.ShaderMaterial({
    uniforms: { ...u, uSky: { value: skyInv } }, vertexShader: vs,
    fragmentShader: `uniform float uT,uRain,uFlash;uniform vec3 uFog;varying vec3 w;varying float d;${SKY_GLSL}${HAZE}${COAST}
void main(){vec2 p=w.xz-vec2(${OX}.,${OZ}.);if(p.y<coast(p.x))discard;
 float a=n(p*.11),b=n(p*.42);
 vec3 nC=mix(vec3(.010,.025,.040),vec3(.030,.070,.078),a*.65+b*.35)*mix(.76,1.12,uMoonLight);
 vec3 dC=mix(vec3(.12,.24,.12),vec3(.22,.36,.16),a*.65+b*.35);
 vec3 c=mix(nC,dC,uDay); c=mix(c,vec3(.16,.14,.16)*(.75+.5*a),uTwil*.65);
 float rx=-34.+sin(p.y*.021)*30.+sin(p.y*.057+2.)*9.;
 float r=smoothstep(7.5,4.5,abs(p.x-rx));
 float gl=smoothstep(.55,.93,n(vec2(p.x*.9,p.y*.22-uT*.5)));
 vec3 rSky=skyCol(uSky*normalize(vec3(0.,.14,-1.)),uFog,uRain,uT);
 vec3 riv=mix(rSky*.75+gl*vec3(.32,.30,.40)*uMoonLight,rSky*.88+gl*vec3(.45,.52,.56),uDay);
 c=mix(c,riv,r);
 gl_FragColor=vec4(haze(c,d*(1.-r*.4),w),1.);}`,
  }));
  ground0.frustumCulled = false; grp.add(ground0);

  const waterMotion=createWaterMotion(T);
  // the sea: the sky thrown back off moving water, with sun/moon road matching the sky dome
  const water = new T.Mesh(new T.PlaneGeometry(7200, 3060).rotateX(-Math.PI / 2), new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { ...u, ...waterMotion.uniforms,...createOceanUniforms(T), uSky: { value: skyInv }, uSkyMat: { value: skyMat } }, vertexShader: vs,
    fragmentShader: `uniform float uT,uRain,uFlash,uCloud;uniform vec3 uFog;uniform mat3 uSkyMat;varying vec3 w;${SKY_GLSL}${HAZE}${COAST}${WATER_MOTION_GLSL}${OCEAN_SURFACE_GLSL}
void main(){float d=length(w-cameraPosition); // per pixel: the plane has only four corners
 vec2 p=w.xz-vec2(${OX}.,${OZ}.);vec3 v=normalize(w-cameraPosition);
 // Northern ocean faces the opposite world direction to the city.
 // Signed offshore distance still increases away from land.
 float off=shoreOffshore(p.y,coast(p.x),-1.);
 float bend=1.-smoothstep(60.,250.,abs(off));
 float swellOff=mix(shoreOffshore(p.y,-284.,-1.),off,bend);
 float a=n(shoreSwellUV(p.x,swellOff,vec2(.065,.23),.40,uT));
 float b=n(shoreSwellUV(p.x,swellOff,vec2(.17,.62),.65,uT));
 float s=n(shoreSwellUV(p.x,swellOff,vec2(.018,.05),.06,uT));
 float crest=sin(swellOff*.22+uT*.36+(n(vec2(p.x*.012,5.))-.5)*1.8);
 vec2 landward=shoreLandward((coast(p.x+1.)-coast(p.x-1.))*.5*bend,-1.);
 vec2 along=vec2(-landward.y,landward.x);
 vec2 broadSlope=landward*((a+b-1.)*.15+crest*.032)+along*(a-.5)*.045;
 float rough=uWaterMotion.z;
 vec3 chop=waterChop(p,.21)*(1.-smoothstep(900.,2650.,d));
 float detail=1.-smoothstep(620.,2100.,d);
 vec4 ocean=oceanSample(p,uT,.18,detail,uOctaves);
 vec2 slope=broadSlope*.68+chop.xy*.14-ocean.xy*.65;
 vec3 normal=normalize(vec3(slope.x,1.,slope.y));
 vec3 r=reflect(v,normal);r.y=abs(r.y);
 float fr=.07+.93*pow(1.-clamp(-v.y,0.,1.),4.);
 vec3 ws=uSkyMat*normalize(uSun),wm=uSkyMat*normalize(uMoonDir);
 float se=ws.y;
 float dayK=smoothstep(-.04,.28,se);
 float cv=clamp(max(uCloud,uRain)*1.25,0.,1.);
 float cloudLight=oceanCloudTransmission(w,ws,uCov,uCloudOffset,uOctaves);
 vec3 deep=oceanBody(max(0.,off),27.,dayK,uCloud,ocean.z,uMoonLight);
 deep=mix(deep,vec3(.015,.012,.025),uBlack*.82);
 vec3 c=mix(deep,skyCol(uSky*r,uFog,uRain,uT)*mix(.76,.92,dayK),fr*.54);
 c+=((a-.5)*.27+(b-.5)*.21+(s-.5)*.33+crest*.06+(ocean.z-.5)*.73)*mix(vec3(.044,.059,.085),vec3(.078,.109,.144),dayK);
 c*=mix(.65,1.,cloudLight);
 float gl=smoothstep(.45,.82,n(shoreSwellUV(p.x,swellOff,vec2(.16,.5),.55,uT))*.26+ocean.w*.55+a*.19);
 float mIllum=.5*(1.-cos(uMoonPhase*6.2831853));
 float mUp=mIllum*(1.-dayK*.88)*(1.-cv*.9)*(1.-uBlack*.9);
 c+=vec3(.60,.71,.95)*oceanSpecular(normal,-v,wm,rough,gl)*mUp*cloudLight;
 float sUp=(1.-cv*.88)*(1.-uBlack*.92);
 vec3 sPathCol=mix(vec3(.98,.58,.36),vec3(1.,.95,.82),smoothstep(.02,.30,se));
 c+=sPathCol*oceanSpecular(normal,-v,ws,rough,gl)*sUp*cloudLight;
 c+=vec3(.06,.09,.115)*smoothstep(.53,.81,ocean.w+(ocean.z-.5)*.48)*dayK*(1.-uBlack)*cloudLight;
 // Breakers advance along signed shore distance. The new optical field is
 // not used for collision, tides or changing the crossing boundaries.
 float roll=fract(uT*.065+n(vec2(p.x*.018,1.))*.18);
 float breaking=(1.-smoothstep(.12,2.2+rough*.7,abs(off-shoreBreaker(roll,15.,2.))))*
    smoothstep(.05,.18,roll)*smoothstep(.37,.73,ocean.w);
 float foam=clamp(oceanWash(off,p.x,uT,rough,a,ocean.w,4.8)+breaking*.56,0.,1.);
 float cap=max(chop.z,smoothstep(.69,.89,ocean.w)*smoothstep(.55,.83,ocean.z))*smoothstep(.62,.98,uWaterMotion.x)*smoothstep(13.,28.,off)*(1.-uWaterMotion.w);
 c+=mix(vec3(.08,.095,.13),vec3(.25,.29,.32),dayK)*cap*.66;
 c=mix(c,mix(vec3(.48,.52,.68),vec3(.82,.89,.92),dayK),foam*.83*cloudLight);
 // Fade into the actual dome before the camera clips the sea plane.
 vec3 waterAir=haze(c,d,w);
 vec3 sea=mix(waterAir,c,.40*(1.-.75*uStormAir));
 gl_FragColor=vec4(sea,1.-smoothstep(1250.,3000.,d));}`,
  }));
  water.renderOrder = -95;
  water.position.set(0, FLOOR - .6, -1770); water.frustumCulled = false; grp.add(water);

  // mountains in four ranges, paler with distance, mist matched to sky horizon
  const fract = v => v - Math.floor(v), vnoise = v => { const i = Math.floor(v), f = v - i, h = n => fract(Math.sin(n * 127.1) * 43758.5453); return h(i) + (h(i + 1) - h(i)) * f * f * (3 - 2 * f); };
  const range = (z, H, g0, g1, body, rim, mistC, seed, jag) => {
    const pos = [], top = [], ix = []; let i = 0;
    for (let x = -1100; x <= 1100; x += 2, i++) {
      const a = x / -z, open = Math.max(smooth(g0, g0 - .22, a), smooth(g1, g1 + .22, a));
      const n = vnoise(x * .012 + seed) * .55 + vnoise(x * .034 + seed * 2) * .28 + (1 - Math.abs(vnoise(x * .085 + seed * 3) * 2 - 1)) * .12 * jag + vnoise(x * .31 + seed) * .035 * jag;
      const crag = (vnoise(x*.19+seed)-.5)*.055 + (vnoise(x*.43-seed)-.5)*.025;
      const y = FLOOR - 1 + open * H * (.18 + n + crag);
      // Carry spurs down into the sea. Vary the shoreline in depth so the
      // bottom of each mountain no longer reads as a horizontal cutout.
      const foot = open * H * (.22 + .83*vnoise(x*.024+seed) + .18*vnoise(x*.09-seed));
      pos.push(x, FLOOR - 8, z + foot, x, y, z); top.push(y, y);
      if (i) { const b = i * 2; ix.push(b - 2, b, b - 1, b - 1, b, b + 1); }
    }
    const g = new T.BufferGeometry(); g.setIndex(ix); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('top', new T.Float32BufferAttribute(top, 1));
    // Reconstruct the slope from adjacent
    // crest heights in world units, smoothed across three sample intervals.
    const slopes = top.map((_, i) => {
      const a = Math.max(0, i-8), b = Math.min(top.length-1, i+8);
      return (top[b]-top[a])/16;
    });
    g.setAttribute('slope', new T.Float32BufferAttribute(slopes, 1));
    const col = c => ({ value: new T.Color().fromArray(c) });
    const m = new T.Mesh(g, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { ...u, uSky: { value: skyInv }, body: col(body), rim: col(rim), air: col(mistC) },
      vertexShader: 'attribute float top,slope;varying float t,grade;varying vec3 w;void main(){t=top;grade=slope;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: `uniform float uT,uRain,uFlash;uniform vec3 uFog,body,rim,air;uniform float uCov,uStormAir;uniform mat3 uSky;varying float t,grade;varying vec3 w;${SKY_GLSL}
void main(){float below=t-w.y,up=clamp((w.y-(${FLOOR}.))/max(t-(${FLOOR}.),1.),0.,1.);
 if(w.y<${FLOOR-0.6}) discard;
 vec3 vd=normalize(w-cameraPosition);
 vec3 horSky=skyCol(uSky*normalize(vec3(vd.x,.04,vd.z)),uFog,uRain,uT);
 vec2 q=vec2((w.x+w.y*1.35)*.07,(w.y-w.x*.12)*.028);
 float gully=fb(q),face=smoothstep(.46,.66,gully);
 vec3 nBody=body*mix(.72,1.08,uMoonLight);
 vec3 bC=mix(nBody,mix(body*vec3(1.6,1.9,1.9)+vec3(.10,.16,.22),horSky*.75,clamp((400.+w.z)/500.,0.,1.)),uDay);
 bC=mix(bC,mix(body*vec3(1.5,1.15,1.25),horSky*.62,.45),uTwil*.75);
 vec3 rC=mix(rim*mix(.65,1.05,uMoonLight),horSky*1.12,uDay*.75); rC=mix(rC,horSky*1.18,uTwil*.78);
 vec3 c=bC*(.82+.3*fb(w.xy*.11));
 // Project the dome light onto the ridge and break its flank into gullies.
 float sun=smoothstep(-.065,.045,uSun.y);
 float moon=(1.-sun)*smoothstep(-.01,.12,uMoonDir.y)*uMoonLight;
 vec3 light=normalize(mix(uMoonDir,uSun,sun)+vec3(.0001));
 float lateral=dot(light,uSky*normalize(vec3(-vd.z,0.,vd.x)));
 float stria=fb(vec2(w.x*.19+below*.12+gully,w.y*.046));
 float spur=1.-abs(stria*2.-1.);
 float rock=grade+(face-.5)*.63+(fb(q*2.3)-.5)*.55+(stria-.5)*.68;
 // Broken rock ribs descend from the crest, cut by oblique ledges.
 float ribs=fb(vec2(.115*w.x+.083*below+.75*stria,.025*w.y));
 float ledges=n(vec2(.14*w.x,.68*w.y-.18*w.x));
 float facet=floor(5.*clamp(.66*ribs+.23*stria+.11*ledges,0.,1.))*.25;
 rock+=1.4*(facet-.5);
 c*=.56+.22*spur+.13*face+.55*facet;
 float facing=smoothstep(-.08,.48,-rock*lateral+.28*max(light.y,0.));
 float visibility=(1.-.92*smoothstep(.55,.95,uCov))*(1.-.88*uStormAir);
 float strength=visibility*(sun+1.22*moon)*smoothstep(.15,.92,up);
 vec3 sunlight=mix(vec3(1.,.46,.21),vec3(1.,.91,.72),smoothstep(.15,.49,uSun.y));
 vec3 key=mix(vec3(.49,.70,1.),sunlight,sun);
 float lip=1.-smoothstep(.1,2.7,below);
 c=mix(c,rC,face*up*.17);
 c*=1.-strength*(1.-facing)*.32;
 c+=key*strength*(.41*facing*(.18+.55*gully+.92*facet)+lip*(.045+.38*facing));
 float mist=smoothstep(.62,.0,up+(fb(vec2(w.x*.018-uT*.012,w.y*.05))-.5)*.35);
 // Leave the toe of the ridge visible through mist where it meets the water.
 float shore=1.-smoothstep(0.,9.,w.y-(${FLOOR-0.6}));
 c=mix(c,horSky,mist*(.75-.39*shore));
 // Broken timberline. Tall stands collect in gullies below exposed rock.
 float stand=fb(vec2(w.x*.037,w.y*.063));
 float needle=n(vec2(floor(w.x*.78),floor(w.y*.23)));
 float timber=.38+.39*stand+.13*needle+.14*gully-.18*abs(grade);
 float grove=(1.-smoothstep(timber-.08,timber+.04,up))*smoothstep(.02,.16,up);
 float leaf=clamp(.52*stand+.30*needle+.32*facet,0.,1.);
 vec3 fir=mix(vec3(.012,.048,.047),vec3(.068,.155,.095),sun);
 fir+=mix(vec3(.032,.09,.083),vec3(.16,.25,.085),sun)*leaf*(.36+strength*facing);
 fir+=key*strength*facing*smoothstep(.58,.92,leaf)*.22;
 c=mix(c,fir,grove*(.86-.38*mist));
 c*=1.-.17*shore;
 float surf=1.-smoothstep(.05,.85,w.y-(${FLOOR-0.6}));
 c+=surf*mix(vec3(.04,.075,.12),vec3(.22,.24,.23),uDay)*n(w.xz*.3+uT*.16);
 gl_FragColor=vec4(c+uFlash*.1,1.);}`,
    }));
    m.frustumCulled = false; grp.add(m);
  };
  range(-770, 128, .02, .52, [.17, .15, .29], [.47, .35, .52], [.35, .27, .43], 3.1, .7);
  range(-590, 96, -.14, .62, [.105, .115, .235], [.33, .30, .50], [.27, .23, .40], 11.7, 1);
  range(-430, 62, -.40, .70, [.055, .078, .165], [.19, .24, .42], [.18, .19, .34], 23.9, 1.15);
  // two islands out on the water, one with a slow light
  const isles = [];
  const isle = (x, z, w, h) => { const s = new T.Shape(); s.moveTo(-w, 0); for (let i = -w; i <= w; i += w / 14) s.lineTo(i, h * Math.max(0, 1 - (i / w) ** 2) * (.7 + R() * .45)); s.lineTo(w, 0);
    const m = new T.Mesh(new T.ShapeGeometry(s), new T.MeshBasicMaterial({ color: 0x11152c, fog: false, side: T.DoubleSide })); m.position.set(x, FLOOR - .6, z); grp.add(m); isles.push(m); };
  isle(176, -430, 30, 14); isle(52, -520, 17, 8);
  const light = [new T.Vector3(180, FLOOR + 14, -428)];   // a lamp still turning on the nearer island

  // ---------- upright cut-outs below the cliff: forest and town ----------
  const cards = (list, image, tint, lift, { rim = 0, sway = 0 } = {}) => { // list of [x, y, z, w, h, shade]
    const pos = [], uv = [], sh = [], ix = [];
    list.forEach(([x, y, z, w, h, s], i) => { const f = R() < .5;
      pos.push(x - w / 2, y, z, x + w / 2, y, z, x + w / 2, y + h, z, x - w / 2, y + h, z);
      uv.push(f ? 1 : 0, 0, f ? 0 : 1, 0, f ? 0 : 1, 1, f ? 1 : 0, 1); sh.push(s, s, s, s);
      const b = i * 4; ix.push(b, b + 1, b + 2, b, b + 2, b + 3); });
    const g = new T.BufferGeometry(); g.setIndex(ix);
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('shade', new T.Float32BufferAttribute(sh, 1));
    const m = new T.Mesh(g, new T.ShaderMaterial({
      side: T.DoubleSide,   // seen from behind too: the camera looks back at the ledge from the rope
      uniforms: { ...u, uSky: { value: skyInv }, uAmb: wx.uniforms.uAmb, ...windUniforms, map: { value: tex(image) }, tint: { value: new T.Color().fromArray(tint) }, lift: { value: lift }, rim: { value: rim }, sway: { value: sway } },
      vertexShader: CARD_WIND_GLSL + 'attribute float shade;varying vec2 q;varying float s,d;varying vec3 w;void main(){q=uv;s=shade;vec4 p=windCard();w=p.xyz;d=length(p.xyz-cameraPosition);gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: `uniform sampler2D map;uniform vec3 tint,uAmb,uFog;uniform float lift,rim,uT,uRain,uFlash;varying vec2 q;varying float s,d;varying vec3 w;${SKY_GLSL}${HAZE}
void main(){vec4 t=texture2D(map,q);if(t.a<.42)discard;vec3 c=t.rgb*tint*s*(.5+.75*q.y)+vec3(.02,.025,.045)*q.y*lift;float over=texture2D(map,q+vec2(.012,.03)).a;if(over<.42)c+=mix(vec3(.12,.17,.34)*uMoonLight,vec3(.45,.42,.32),uDay+uTwil*.6)*rim*q.y*s;vec3 farL=mix(vec3(1.)*mix(.78,1.08,uMoonLight),vec3(1.80,1.68,1.38),uDay);farL=mix(farL,vec3(1.42,1.10,1.04),uTwil*.6);c*=mix(uAmb,farL,smoothstep(35.,170.,d));
 // Backlit tips over a cool, sheltered understory.
 float local=1.-smoothstep(24.,82.,d);
 float crown=smoothstep(.31,.97,q.y);
 c*=mix(vec3(1.),mix(vec3(.45,.59,.68),vec3(1.18,1.12,.94),crown),local);
 if(over<.42)c+=vec3(.27,.21,.12)*crown*local*uScatter;
 gl_FragColor=vec4(haze(c,d,w),1.);}`,
    }));
    m.frustumCulled = false; grp.add(m); return m;
  };
  const inCity = (x, z, k) => ((x - CITY.x) / (CITY.rx * k)) ** 2 + ((z - CITY.z) / (CITY.rz * k)) ** 2 < 1;
  // pines are painted here: ragged tiers, darker underneath
  const pine = () => canvas(128, 224, g => { g.fillStyle = '#241c1a'; g.fillRect(60, 180, 8, 44);
    for (let i = 0; i < 15; i++) { const y = 14 + i * 12.6, half = 7 + i * 3.5 + rr(-4, 4);
      g.fillStyle = pick(['#2f5a4a', '#284e45', '#356150']); g.beginPath(); g.moveTo(64, y - 16); for (let s = 0; s <= 10; s++) g.lineTo(64 - half + s * half / 5 + rr(-2, 2), y + 12 + (s % 2 ? rr(-8, -2) : rr(0, 7)) - Math.abs(s - 5) * -.8); g.closePath(); g.fill();
      g.fillStyle = '#18322f'; g.fillRect(64 - half * .6, y + 5, half * 1.2, 4); } });
  img.pine = pine(); img.pine2 = pine();
  const WOOD = [...TREES, 'pine', 'pine2'];
  const woods = WOOD.map(() => []);
  for (let z = -22; z > -352; z -= 3.2) {
    const half = 80 + -z * 1.15;
    for (let x = -half; x < half; x += 4.3) {
      const px = x + rr(-2.1, 2.1), pz = z + rr(-1.6, 1.6), hl = hill(px, pz);
      if (Math.abs(px - riverX(pz)) < 8.5 || inCity(px, pz, 1.08) || pz < coast(px) + 3 || R() < .09) continue;
      const k = R() < .2 + smooth(5, 22, hl) * .62 ? TREES.length + (R() < .5) : R() * TREES.length | 0, i = img[WOOD[k]];
      const hh = rr(5.5, 10) * (k === 3 ? .7 : 1) * (k >= TREES.length ? 1.2 : 1) * (1 + Math.max(0, 1 + pz / 130) * .6) * (R() < .03 ? 1.7 : 1);
      woods[k].push([px, FLOOR + hl - .6, pz, hh * i.width / i.height * 1.15, hh, rr(.65, 1.15)]);
    }
  }
  woods.forEach((l, k) => cards(l.sort((a, b) => b[2] - a[2]), img[WOOD[k]], [.28, .48, .64], 1, { rim: .75 }));

  // below the lip the slope is thick with trees, their crowns showing just over the edge
  const near = {}, push = (k, x, y, z, h, s) => (near[k] = near[k] || []).push([x, y, z, h * img[k].width / img[k].height * 1.1, h, s]);
  for (let i = 0; i < 230; i++) { const x = rr(-62, 62), z = rr(-30, -3.4), k = pick(WOOD), h = rr(5.5, 10.5);
    const open = Math.abs(x - ROPE.x) < 5 && z > -9 ? -1.8 : 0, top = -1.3 - (-z - 3) * .5 + rr(-2.4, 1.5) + smooth(9, 26, Math.abs(x)) * 2.4 + open;
    push(k, x, top - h, z, h, rr(.55, 1)); }
  const slope = Object.entries(near).map(([k, l]) => cards(l.sort((a, b) => a[2] - b[2]), img[k], [.20, .38, .50], .7, { rim: 1, sway: .16 }));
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
  const roadDots = dots(road, 0xd89a52, 2 * dpr);

  const radial = rgb => tex(canvas(128, 128, g => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, `rgba(${rgb},1)`); q.addColorStop(.35, `rgba(${rgb},.38)`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }));
  const glow = (rgb, x, y, z, w, h, a, add_ = true) => { const s = new T.Sprite(new T.SpriteMaterial({ map: radial(rgb), transparent: true, opacity: a, depthWrite: false, fog: false, blending: add_ ? T.AdditiveBlending : T.NormalBlending })); s.position.set(x, y, z); s.scale.set(w, h, 1); grp.add(s); return s; };
  const cityGlow1 = glow('255,150,90', CITY.x, FLOOR + 12, CITY.z - CITY.rz - 6, 230, 66, .36);
  const cityGlow2 = glow('170,120,210', CITY.x + 10, FLOOR + 34, CITY.z - 40, 330, 120, .16);
  const steel = new T.MeshBasicMaterial({ color: 0x131626, fog: false });
  for (const [dx, h, dz] of [[0, 56, 0], [-1.6, 20, .1], [1.6, 20, .1]]) { const m = new T.Mesh(new T.BoxGeometry(.7, h, .4), steel); m.position.set(-3 + dx * (1 - h / 80), FLOOR + h / 2, -240 + dz); m.rotation.z = dx * .06; grp.add(m); }
  for (let y = 18; y < 52; y += 9) { const m = new T.Mesh(new T.BoxGeometry(5 - y * .07, .45, .4), steel); m.position.set(-3, FLOOR + y, -240); grp.add(m); }
  const beacon = glow('255,60,50', -3, FLOOR + 57, -239, 8, 8, 1);
  const wisp = rgb => tex(canvas(256, 64, g => { for (let i = 0; i < 70; i++) { const x = rr(34, 222), y = rr(22, 42), r = rr(8, 22), q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${rgb},${.2 * (1 - Math.abs(x - 128) / 110)})`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); } }));
  const wisps = [wisp('150,160,220'), wisp('175,150,205')];
  const mist = [[-70, -48, 120, 6, .55], [58, -62, 135, 5, .45], [-30, -88, 190, 8, .7], [105, -108, 170, 15, .65], [-135, -122, 210, 18, .7], [30, -140, 230, 7, .75], [-80, -176, 190, 9, .8], [128, -190, 240, 22, .8], [10, -178, 150, 3, .55], [-170, -232, 300, 22, .85], [175, -262, 280, 24, .85], [-110, -268, 250, 8, .6], [150, -284, 200, 6, .4], [-240, -300, 300, 20, .9]]
    .map(([x, z, w, y, a], i) => { const s = new T.Sprite(new T.SpriteMaterial({ map: wisps[i % 2], transparent: true, opacity: a, depthWrite: false, fog: false })); s.position.set(x, FLOOR + y, z); s.scale.set(w, w * .13, 1); s.userData = { x, z, a, y: FLOOR+y, w, ph: R() * 9 }; grp.add(s); return s; });
  const halo = [];   // the sky shader draws the moon's own glow; the two extra glow sprites showed as hard-edged rings around it
  const lamp = glow('255,225,170', light[0].x, light[0].y, light[0].z, 13, 13, 1);
  // smoke standing over the city
  const puff = radial('150,140,185'), smoke = [];
  for (const [x, z] of [[-34, -214], [40, -204], [64, -240]]) for (let i = 0; i < 9; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: puff, transparent: true, depthWrite: false, fog: false })); s.userData = { x, z, k: i / 9 }; grp.add(s); smoke.push(s); }
  // a flock crossing under the moon
  const wing = up => tex(canvas(32, 16, g => { g.strokeStyle = '#0b0d1c'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(2, up ? 3 : 11); g.quadraticCurveTo(10, up ? 5 : 6, 16, 9); g.quadraticCurveTo(22, up ? 5 : 6, 30, up ? 3 : 11); g.stroke(); }));
  const wings = [wing(true), wing(false)];
  let flockWeather=createSkyFlockWeather();
  const birds = Array.from({ length: 9 }, (_, i) => { const s = new T.Sprite(new T.SpriteMaterial({ map: wings[0], transparent: true, depthWrite: false, fog: false })); s.userData = { dx: -i * 4.2 + rr(-2, 2), dy: Math.abs(i - 4) * -1.1 + rr(-1, 1), dz: rr(-6, 6), ph: R() * 9 }; s.scale.set(2.6, 1.3, 1); s.visible=false; grp.add(s); return s; });
  const flies = Array.from({ length: 70 }, () => [rr(-16, 16), rr(.3, 3), rr(1, 17), R() * 9]);   // over the ledge where the drifter walks, so they drift past as you move
  const flyG = new T.BufferGeometry(); flyG.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(flies.length * 3), 3));
  const flyP = new T.Points(flyG, new T.PointsMaterial({ map: radial('220,255,150'), color: 0xffffff, size: .34, transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending })); flyP.frustumCulled = false; grp.add(flyP);

  // ---------- the ledge you stand on ----------
  const SX = 90, LEN = 34;
  const soil = mulberry(3181);
  const values = Float32Array.from({length:4096}, () => soil());
  const at = (x,z) => values[(x&63)+64*(z&63)];
  function noise(x,z) {
    const i=Math.floor(x), j=Math.floor(z), a=smooth(0,1,x-i), b=smooth(0,1,z-j);
    return (at(i,j)*(1-a)+at(i+1,j)*a)*(1-b)+(at(i,j+1)*(1-a)+at(i+1,j+1)*a)*b;
  }
  const trail = z => ROPE.x * Math.max(0,1-z/18) + .44*Math.sin(.55*z);
  // Moss, exposed soil and fractured stone meet on an irregular margin.
  const ground = canvas(2048, 768, (g,w,h) => {
    const pixels=g.createImageData(w,h), data=pixels.data;
    for(let j=0;j<h;j++){
      const z=j*LEN/h-4, center=trail(z);
      for(let i=0;i<w;i++){
        const x=i*SX/w-SX/2, k=4*(i+j*w);
        const patch=noise(x*1.7,z*2.6), grain=noise(x*8,z*12);
        const fleck=soil(), broad=noise(x*.46,z*.45);
        const path=1-smooth(.54,1.95,Math.abs(x-center)+.97*(patch-.5)+.55*(grain-.5));
        const stone=1-smooth(.22,1.45,z-edgeZ(x)+patch*.88-.42);
        const shade=.52+.54*broad+.29*patch+.34*(grain-.5)+.27*(fleck-.5);
        const grit=grain>.66 && fleck>.84 ? 11 : 0;
        data[k]   = (23+29*path+26*stone)*shade+grit;
        data[k+1] = (35+10*path+18*stone)*shade+grit;
        data[k+2] = (29+10*path+26*stone)*shade+grit;
        data[k+3] = 255;
      }
    }
    g.putImageData(pixels,0,0);
    for(let i=0;i<1500;i++){
      const z=soil()*20,x=trail(z)+(soil()-.5)*6;
      const px=Math.round((x+SX/2)*w/SX), py=Math.round((z+4)*h/LEN);
      const r=1+Math.floor(soil()**4*6);
      g.fillStyle='rgba(12,18,20,.55)'; g.fillRect(px,py+1,r+1,2);
      g.fillStyle=soil()<.45?'#413c35':'#383933'; g.fillRect(px,py,r,2);
      g.fillStyle='#565247'; g.fillRect(px,py,Math.ceil(r*.6),1);
    }
  });
  // Preserve the original random stream for the lip, rock and plant layouts.
  for(let i=0;i<9000*5+2600*5+501*9*5;i++)R();
  const lip = [];
  for(let x=-SX/2;x<=SX/2;x+=.75)lip.push([x,edgeZ(x)+rr(-.12,.12)]);
  // The walkable strip stays at zero for feet, shadows and rope contact.
  // Beyond it the shoulders rise into the roots and slope down to the edge.
  const rows=66, columns=lip.length;
  const lg=new T.PlaneGeometry(SX,LEN,columns-1,rows).rotateX(-Math.PI/2);
  {
    const {position:p,uv}=lg.attributes;
    for(let i=0;i<p.count;i++){
      const [x,edge]=lip[i%columns], t=Math.floor(i/columns)/rows;
      const z=edge+(30-edge)*t;
      const bank=smooth(8.6,13,Math.abs(x))*smooth(0,2,z-edge);
      p.setXYZ(i,x,bank*(noise(x*.6,z*.54)*.66-.14),z);
      uv.setXY(i,(x+SX/2)/SX,1-(z+4)/LEN);
    }
    lg.computeVertexNormals();
  }
  const ledge = new T.MeshBasicMaterial({ map: tex(ground, true) });
  wx.patch(ledge, [OX, OZ]);   // darkens, pools and ripples with the rain
  const wetShader = ledge.onBeforeCompile;
  ledge.onBeforeCompile = shader => {
    wetShader(shader);
    shader.uniforms.uKeyDir = u.uKeyDir;
    shader.uniforms.uScatter = u.uScatter;
    shader.vertexShader = 'varying vec3 vBank;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n vBank=normal;');
    shader.fragmentShader = 'varying vec3 vBank; uniform vec3 uKeyDir; uniform float uScatter;\n' +
      shader.fragmentShader.replace('vec3 lit=b0', `
        float slope=dot(normalize(vBank),uKeyDir)-uKeyDir.y;
        float shelter=smoothstep(5.,15.,abs(vWetW.x-${OX}.));
        b0*=1.-.32*shelter+slope*(.24+.46*uScatter);
        // Cool canopy shade breaks up around the mouth of the trail.
        vec2 local=vWetW.xz-vec2(${OX}.,${OZ}.);
        float skyView=1.-smoothstep(1.,8.,length((local-vec2(3.,2.))*vec2(.92,.55)));
        b0*=mix(vec3(.58,.71,.79),vec3(1.52,1.41,1.19),skyView*uDay);
        vec3 lit=b0`);
  };
  ledge.customProgramCacheKey = () => 'overlook-wet-bank';
  grp.add(new T.Mesh(lg, ledge));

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
  // beside the rope nothing may stand further out than this, or the climber (even swinging) sinks into the rock
  const inFront = (x, z) => Math.max(z, edgeZ(ROPE.x) - .5 - Math.max(0, Math.abs(x - ROPE.x) - 3.4) * 2.5);
  const bulge = (x, y) => Math.sin(x * .9 + y * .6) * .9 + Math.sin(x * .31 - y * .22) * 1.6 + Math.sin(x * 2.1 - y * .8) * .35 + Math.min(1.6, -y * .05) + 1.2;
  const surf = (x, y) => inFront(x, edgeZ(x) - bulge(x, y) * Math.min(1, Math.abs(x - ROPE.x) / 2.5)); // where the rock is, for things growing on it
  const face = new T.BufferGeometry();
  { const pos = [], uv = [], col = [], ix = [], rows = [0, -1.2, -3, -5, -7, -9, -11, -13, -15, -17, -19, -21, -23, -25, -28, -32, -38, -46, -55];
    lip.forEach(([x, z], i) => rows.forEach((y, j) => { const out = j ? bulge(x, y) : 0, near = Math.min(1, Math.abs(x - ROPE.x) / 2.5);
      pos.push(x, y, inFront(x, z - out * near)); uv.push(x / 13, y / 13); const s = Math.max(.32, 1.15 + y * .016) * (1 + .15 * Math.cos(x * .9 + y * .6) + .13 * Math.cos(x * .31 - y * .22)); col.push(s, s, s);
      if (i && j) { const a = (i - 1) * rows.length + j - 1, b = i * rows.length + j - 1; ix.push(a, a + 1, b, b, a + 1, b + 1); } }));
    face.setIndex(ix); face.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); face.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); face.setAttribute('color', new T.Float32BufferAttribute(col, 3)); }
  // single sided and facing the valley: invisible from the ledge, a wall from the rope
  const wall = new T.Mesh(face, new T.MeshBasicMaterial({ map: rock, vertexColors: true, side: T.DoubleSide, fog: false })); grp.add(wall);

  // plants and stones: [name, x, y, z, height, shade]
  const mats = {};
  const prop = (k, x, y, z, h, s = .55, turn = 0) => { const i = img[k], id = k + s + (turn ? 'r' : ''); mats[id] = mats[id] || new T.MeshBasicMaterial({ map: tex(i, true), color: new T.Color(s * .82, s, s * 1.08), alphaTest: .5, side: T.DoubleSide });
    const m = new T.Mesh(new T.PlaneGeometry(h * i.width / i.height, h).translate(0, h / 2, 0), mats[id]); m.position.set(x, y, z); m.rotation.y = turn; m.userData.keep = true; grp.add(m); if (!turn) caster(mats[id].map, k, x, z, h * i.width / i.height, h); return m; };
  const shCast = [];   // tall things on the ledge that cast a sun or moon shadow (sprite_shadows.js reads these)
  const caster = (map, key, x, z, w, h) => { if (h < .55 || z < edgeZ(x) + .35 || !/tree|pine|bush|shrub|banyan|rok_/.test(key)) return; /* trees, bushes and rocks only; not grass or ferns */ shCast.push({ visible: true, userData: { key, h, ax: .5, c: .02 }, material: { map }, position: { x: OX + x, y: 0, z: OZ + z }, scale: { x: w, y: h } }); };
  const front = [];   // what stands on the ledge; most of it is hidden while the camera is out over the drop, except what is marked keep
  for (let i = 0; i < 150; i++) { const x = rr(-32, 32), z = rr(.2, 20); if (Math.abs(x - ROPE.x * Math.max(0, 1 - z / 18)) < 2.6 || z < edgeZ(x) + .5) continue;
    const rim = z < 3, k = pick(R() < .22 ? PLANTS.slice(5) : PLANTS.slice(0, 5)); front.push(prop(k, x, -.05, z, k[0] === 'r' ? rr(.4, rim ? .9 : 1.3) : rr(.5, rim ? 1 : 1.5), rr(.45, .68))); }
  for (const [k, x, z, h] of [['fol_wide_branching_tree', -15, 3.5, 11], ['fol_round_canopy_tree', -21, 9, 12], ['fol_slim_canopy_tree', 16.5, 2.5, 10.5], ['fol_wide_branching_tree', 22, 8, 11], ['fol_dense_bush', -11.5, 2.2, 2.6], ['fol_dense_bush', 13.2, 4.4, 2.2], ['rok_02', -7.5, .9, 1.5], ['rok_04', 10.4, .8, 1.3]])
    front.push(prop(k, x, -.1, z, h, .42));
  const edge = {}, tuft = (k, x, y, z, h, s) => (edge[k] = edge[k] || []).push([x, y, z, h * img[k].width / img[k].height, h, s]);
  for (let i = 0; i < 260; i++) { const x = rr(-30, 30); if (Math.abs(x - ROPE.x) < 2) continue; tuft(pick(['fol_tall_wild_grass', 'grass_tuft', 'fol_tall_wild_grass', 'fol_fern_clump']), x, -.2, edgeZ(x) + rr(.05, 1.1), rr(.45, 1.25), rr(.6, 1)); }
  for (let i = 0; i < 34; i++) { const side = i % 2 ? 1 : -1, x = side * rr(14.5, 34), z = rr(-.2, 13); tuft(pick(['pine', 'pine2', 'pine', 'fol_dense_bush']), x, -.4, Math.max(z, edgeZ(x) + .4), rr(5, 13) * (Math.abs(x) < 18 ? .6 : 1), rr(.45, .8)); }
  // the forest closing in on both sides: one jittered tree per patch, small by the path and towering further out
  const GROVE = ['pine', 'pine2', 'pine', 'fol_round_canopy_tree', 'fol_wide_branching_tree', 'fol_slim_canopy_tree', 'fol_banyan_tree'];
  for (const side of [-1, 1]) for (let d = 10.8; d < 40; d += 2.2) for (let gz = -.5; gz < 22; gz += 2.4) {
    const x = side * (d + rr(-1, 1)), z = Math.max(gz + rr(-1.2, 1.2), edgeZ(x) + .4), out = smooth(11, 24, d);
    const low = z > 2.5 && d < 16.5;   // nothing tall between the camera and where the drifter can walk
    if (R() < .07) continue;
    if (!low) tuft(pick(GROVE), x, -.5, z, rr(4.6, 7.4) + out * rr(4, 8), rr(.34, .72));
    for (let i = 0; i < 2; i++) tuft(pick(['fol_dense_bush', 'fol_fern_clump', 'fol_low_wide_bush', 'fol_young_tree', 'fol_tall_wild_grass']), x - side * rr(.2, 1.8), -.25, z + rr(-1, 1.2), rr(.8, low ? 1.8 : 2.6), rr(.45, .85));
  }
  // forest floor: undergrowth over the whole ledge, thinning to nothing on the trail
  for (let i = 0; i < 420; i++) { const x = rr(-12, 12), z = rr(.4, 21); if (Math.abs(x - ROPE.x * Math.max(0, 1 - z / 18)) < 2.4 || z < edgeZ(x) + .5) continue;
    tuft(pick(['grass_tuft', 'fol_fern_clump', 'grass_tuft', 'fol_tall_wild_grass']), x, -.12, z, rr(.25, Math.abs(x) > 7 ? 1 : .6), rr(.5, .9)); }
  // Clumps follow the eroded trail boundary. Bake contact shade into
  // the ledge canvas and batch the blades with the existing wind cards.
  const ctx=ground.getContext('2d');
  ctx.save();
  ctx.scale(ground.width/SX,ground.height/LEN);
  ctx.translate(SX/2,4);
  for(let i=0;i<1650;i++){
    const z=.5+soil()*19, x=soil()*22-11;
    const margin=Math.abs(x-trail(z))+.9*(noise(x,z)-.5);
    if(z<edgeZ(x)+.35 || margin<1.1)continue;
    const patch=noise(x*.63,z*.81);
    const h=(.18+.72*patch*patch)*smooth(.9,2.6,margin);
    if(h<.12)continue;
    const fern=soil()<.18;
    tuft(fern?'fol_fern_clump':'fol_tall_wild_grass',x,-h*.1,z,h,.66+soil()*.62);
    const a=ctx.createRadialGradient(x,z,0,x,z,h*.79);
    a.addColorStop(0,'rgba(2,8,14,.66)');
    a.addColorStop(1,'rgba(2,8,14,0)');
    ctx.fillStyle=a;
    ctx.fillRect(x-h,z-h,h*2,h*2);
  }
  ctx.restore();
  ledge.map.needsUpdate=true;
  // the ledge's own foliage stays up while you climb, so there is still a treeline above you
  for (const [k, l] of Object.entries(edge)) { const m = cards(l.sort((a, b) => a[2] - b[2]), img[k], [.24, .42, .50], .5, { rim: .9, sway: /pine|tree/.test(k) ? .12 : .08 }); m.userData.keep = true; front.push(m); for (const [x, , z, w, h] of l) caster(m.material.uniforms.map.value, k, x, z, w, h); }
  front.push(...slope);
  // climb-only treeline behind the ledge: fills the empty middle so the skyline above the lip is never bare.
  // Hidden on the ledge itself (it would stand between the camera and the drifter), with a thin gap left for the trail.
  const back = {}, bpush = (k, x, y, z, h, s) => (back[k] = back[k] || []).push([x, y, z, h * img[k].width / img[k].height, h, s]);
  for (let z = 4; z < 34; z += 2.1) for (let x = -34; x < 34; x += 2.6) {
    const px = x + rr(-1.2, 1.2), pz = z + rr(-1, 1);
    if (R() < .1 || (Math.abs(px - ROPE.x * Math.max(0, 1 - pz / 18)) < 1.7 && pz < 16)) continue;
    bpush(pick(GROVE), px, -.6, pz, rr(5, 8.5) + smooth(4, 30, pz) * rr(2, 6), rr(.3, .65));
  }
  for (let i = 0; i < 160; i++) { const x = rr(-22, 22), z = rr(1.2, 9); if (Math.abs(x - ROPE.x) < 2.2 && z < 6) continue;
    bpush(pick(['fol_dense_bush', 'fol_fern_clump', 'fol_low_wide_bush', 'fol_young_tree', 'fol_tall_wild_grass']), x, -.3, Math.max(z, edgeZ(x) + .6), rr(1.2, 3), rr(.4, .75)); }
  const backdrop = Object.entries(back).map(([k, l]) => cards(l.sort((a, b) => b[2] - a[2]), img[k], [.24, .42, .50], .5, { rim: .9, sway: .1 }));
  // growth clinging to the face and standing at its foot, for the climb
  for (let gx = -26; gx < 34; gx += 6) for (let gy = -3; gy > -30; gy -= 4.4) { // one jittered plant per patch of rock, so none line up
    const x = gx + rr(-2.8, 2.8), y = gy + rr(-2.1, 2.1); if (R() < .3 || Math.abs(x - ROPE.x) < 3.8) continue;
    prop(pick(['fol_fern_clump', 'fol_low_wide_bush', 'grass_tuft', 'fol_dense_bush']), x, y, surf(x, y) - .35, rr(.8, 2.2), rr(.3, .5)).userData.cling = true; }
  for (let i = 0; i < 46; i++) { const x = rr(-34, 40); prop(pick(TREES), x, -DEPTH - rr(8, 15), surf(x, -DEPTH - 10) - rr(1, 4), rr(7, 12), rr(.28, .46)); }
  for (let i = 0; i < 26; i++) { const x = rr(-24, 32); if (Math.abs(x - ROPE.x) < 4.6) continue; const y = rr(-30, -3); prop(pick(PLANTS.slice(5)), x, y, surf(x, y) - 1.5, rr(1.4, 3), rr(.5, .75)).userData.cling = true; }
  const cling = grp.children.filter(m => m.userData.cling);

  // ---------- the brow: breaks up the straight lip, seen only from the rope ----------
  // a ragged crag standing proud of the face, boulders seated in it, roots and grass spilling over. Own random stream, so nothing else moves.
  const brow = [];
  { const Q = mulberry(0x11B), q = (a, b) => a + Q() * (b - a), clear = x => smooth(1.1, 3.2, Math.abs(x - ROPE.x));
    const hash = i => { const v = Math.sin(i * 127.1) * 43758.5453; return v - Math.floor(v); };
    const noise = v => { const i = Math.floor(v), f = v - i; return hash(i) + (hash(i + 1) - hash(i)) * f * f * (3 - 2 * f); };
    const choose = a => a[Q() * a.length | 0];
    const crest = x => (noise(x * .55) * 1.15 + noise(x * 1.7 + 9) * .5 - .62) * clear(x) + .03; // humps and notches
    const pos = [], uv = [], col = [], ix = [];
    for (let i = 0, x = -34; x <= 38; x += q(.22, .55), i++) {
      const k = clear(x), top = crest(x) + q(-.09, .09) * k,
        low = -.35 - (noise(x * .38 + 4) ** 2 * 2.3 + noise(x * 1.4) * .6 + q(0, .25)) * (.25 + .75 * k),          // ragged underside, some long spurs
        z = edgeZ(x) - .18, out = (.25 + noise(x * .9 + 2) * .6) * k;
      [[top, z + .1, .88], [(top + low) * .45, z - out, .8], [low, z - out * .3 - .2, .42]].forEach(([y, vz, sh]) => { pos.push(x, y, inFront(x, vz)); uv.push(x / 7 + .3, y / 7); const v = sh * q(.85, 1.1); col.push(v, v, v * 1.03); });
      if (i) for (let j = 1; j < 3; j++) { const a = (i - 1) * 3 + j - 1, b = i * 3 + j - 1; ix.push(a, a + 1, b, b, a + 1, b + 1); } }
    const g = new T.BufferGeometry(); g.setIndex(ix); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    const crag = new T.Mesh(g, wall.material); grp.add(crag); brow.push(crag);
    // boulders half sunk into the lip, each tilted its own way
    for (let x = -30; x < 34; x += q(1.3, 3.6)) { if (Math.abs(x - ROPE.x) < 4) continue; const h = q(.6, 1.7);
      const m = prop(choose(['rok_01', 'rok_02', 'rok_03', 'rok_04']), x, q(-1, -.15) - h * .25, edgeZ(x) - q(.7, 1.15), h, q(.62, .88)); m.rotation.z = q(-.35, .35); brow.push(m); }
    // grass and ferns hanging head-down off the edge, with tufts standing up between them
    for (let x = -30; x < 34; x += q(.3, .9)) { if (Math.abs(x - ROPE.x) < 3.4) continue; const hang = Q() < .55, h = q(.45, 1.25);
      const m = prop(choose(['grass_tuft', 'fol_fern_clump', 'fol_tall_wild_grass', 'fol_low_wide_bush']), x, hang ? q(-.35, .2) : q(-.25, .15), edgeZ(x) - q(.85, 1.35), h, q(.3, .62)); m.rotation.z = hang ? Math.PI + q(-.5, .5) : q(-.3, .3); brow.push(m); }
    // turf along the crest, so the top edge reads as leaves against rock
    for (let x = -30; x < 34; x += q(.25, .75)) { if (Math.abs(x - ROPE.x) < 3.4) continue; const h = q(.35, .95);
      brow.push(prop(choose(['grass_tuft', 'grass_tuft', 'fol_tall_wild_grass', 'fol_fern_clump']), x, crest(x) - h * .3, edgeZ(x) - q(.15, .5), h, q(.42, .66))); }
    // roots trailing down the rock
    const root = new T.MeshBasicMaterial({ color: 0x14120f, fog: false });
    for (let x = -26; x < 30; x += q(1.6, 4.5)) { if (Math.abs(x - ROPE.x) < 3.4) continue; const len = q(1, 3.8), bend = q(-.8, .8), z = edgeZ(x) - 1.1;
      const path = new T.CatmullRomCurve3([[0, 0], [bend * .5, -len * .35], [bend * .2 + q(-.3, .3), -len * .7], [bend, -len]].map(([dx, dy]) => new T.Vector3(x + dx, -.2 + dy, z - q(0, .25))));
      const m = new T.Mesh(new T.TubeGeometry(path, 10, q(.025, .06), 4), root); grp.add(m); brow.push(m); } }

  // the rope, tied off to a post at the lip
  const rz = edgeZ(ROPE.x);
  const hemp = new T.MeshBasicMaterial({ color: 0x473921, fog: false }), knot = new T.MeshBasicMaterial({ color: 0x463a28, fog: false }), wood = new T.MeshBasicMaterial({ color: 0x271d16 });
  const box = (w, h, d, m, x, y, z) => { const b = new T.Mesh(new T.BoxGeometry(w, h, d), m); b.position.set(x, y, z); grp.add(b); return b; };
  const anchor=box(.28, 1.3, .28, wood, ROPE.x + .7, .6, rz + .9), tie=box(.42, .16, .42, hemp, ROPE.x + .7, .95, rz + .9);
  front.push(anchor,tie);
  // A single continuous line from the post around the coil and over the lip.
  const line = [[.7,.88,.9],[.5,.82,.9],[.47,.34,.93]];
  for(let i=0;i<=54;i++){
    const angle=i*Math.PI/9, r=.14+i*.004;
    line.push([.26+r*Math.cos(angle),.06+(54-i)*.001,1+r*Math.sin(angle)]);
  }
  line.push([.44,.075,.68],[.06,.08,.46],[0,.09,0],[0,.2,-.62]);
  const curve=new T.CatmullRomCurve3(line.map(([x,y,z])=>new T.Vector3(ROPE.x+x,y,rz+z)));
  const lead=new T.Mesh(new T.TubeGeometry(curve,128,.045,6),hemp);
  grp.add(lead);
  for(const m of front.slice(-2)) m.userData.keep=true;
  // the rope hangs in short lengths so it can bend when it swings
  const TOP = .2, LONG = DEPTH + 14, strands = Array.from({ length: Math.ceil(LONG) }, () => box(.11, 1.06, .11, hemp, ROPE.x, 0, rz - .62));
  const knotted = []; for (let y = -1; y > -DEPTH - 12; y -= 1.4) knotted.push(box(.2, .22, .2, knot, ROPE.x, y, rz - .62));
  const knots = [...strands, ...knotted];
  const lantern = glow('255,180,90', ROPE.x + .7, 1.4, rz + .9, 1.7, 1.7, .65);
  front.push(lantern);
  lantern.userData.keep=true;

  // swing: a pendulum from the lip, pumped by sliding and dying away afterwards
  const swing = { amp: 0, ph: 0 };
  const offset = () => { const c = API.climb; return c ? swing.amp * Math.sin(swing.ph) * Math.min(1, (TOP - c.y) / 9) : 0; };
  const bend = () => { const c = API.climb, grip = c ? Math.max(1, TOP - c.y - 1) : 1, off = offset();
    const at = y => { const k = (TOP - y) / grip; return ROPE.x + off * (k < 1 ? k : 1 + (k - 1) * .25 * Math.exp(1 - k)); }; // taut to the hands, trailing below
    strands.forEach((m, i) => { const y = TOP - i - .5, a = at(y + .5), b = at(y - .5); m.position.x = (a + b) / 2; m.position.y = y; m.rotation.z = Math.atan(b - a); });
    for (const m of knotted) m.position.x = at(m.position.y); };

  sc.add(grp);
  progress(1, 'There is a way down.');
  const rope = { x: OX + ROPE.x, z: OZ + rz + 1 };
  const objects = [
    { x: rope.x, z: rope.z, n: 'Examine the cliff edge', t: 'x', cliffAnchor:true, fn: () => API.grab() },
    { x: OX, z: OZ + 14.5, n: 'Road back to WNCORE Station', t: 'f', to: 0 },
  ];
  const sightPoint = new T.Vector3();
  const API = {
    objects, rope,
    skylineSight(P,camera,tod){
      if(!grp.visible||API.climb||P.z>OZ+5.2||!camera)return null;
      // Actual map camera, local valley geometry and the haze/lamp values used by its renderer.
      sightPoint.set(OX+CITY.x,FLOOR+26,OZ+CITY.z).project(camera);
      return visibleSkyline({x:sightPoint.x,y:sightPoint.y,z:sightPoint.z,mist:u.uMistAir.value,storm:u.uStormAir.value,daylight:tod?.daylight,twilight:tod?.twilight,moon:tod?.moonBounce,light:Math.max(winA.material.opacity,winB.material.opacity,roadDots.material.opacity)});
    }, climb: null, installed:false, carried:false, planned:false,
    ropeAppearance(){return {anchor:anchor.visible,tie:tie.visible,lead:lead.visible,descending:knots.some(m=>m.visible)};},
    setRope(r){
      API.installed=!!r.installed;API.carried=!!r.carried;API.planned=!!r.planned;
      API.haulUp(!!r.raised);
      lead.visible=API.installed;tie.visible=API.installed;
      if(!API.installed)for(const m of knots)m.visible=false;
    },
    haulUp(raised) {
      // Retract only the loose end over the edge, leaving the coil tied to its post.
      const count = lead.geometry.index.count;
      lead.geometry.setDrawRange(0, raised ? Math.floor(count * .78 / 36) * 36 : count);
      objects[0].n = API.installed?(raised?'Rope pulled up':'Climb down the cliff'):API.carried?'Tie rope to anchor':'Examine the cliff edge';
    },
    spawn: { x: OX - 1, z: OZ + 8 },
    bounds: { x0: OX - 8.5, x1: OX + 8.5, z0: OZ + .7, z1: OZ + 14.8 },
    amb: [.5, .62, .74], fog: 0x1a1f36, fogD: .004,
    skyYaw: SKY_YAW,
    grab() { if(!API.installed)return; API.climb = { y: -.6 }; swing.amp = swing.ph = 0; },
    grabBottom() { API.climb = { y: -DEPTH }; swing.amp = swing.ph = 0; },   // arriving back from the city: hanging at the foot of the rope
    move(dir, dt, fast) { const c = API.climb; if (!c) return null;
      const slide = fast && dir > 0; c.y -= dir * dt * (slide ? 9.5 : 4.2);
      swing.amp += ((slide ? 2.3 : 0) - swing.amp) * Math.min(1, dt * (slide ? 1.5 : .6)); swing.ph += dt * 3.2;
      if (c.y > 0) { API.climb = null; return 'top'; } if (c.y < -DEPTH) { c.y = -DEPTH; return 'bottom'; } return null; },
    hang: { x: OX + ROPE.x, z: OZ + rz - .85 },
    sway() { const c = API.climb, x = offset(); return { x, tilt: c ? -Math.atan(x / Math.max(3, TOP - c.y)) * 1.6 : 0 }; },
    reset() { API.climb = null; },
    pose(P, pos, tgt) {
      const c = API.climb, tall = Math.max(1, 1.35 / (innerWidth / innerHeight)); // pull back on narrow screens
      if (c) { pos.set(OX + ROPE.x + 2.5, c.y + 3.2, OZ + rz - 14 * Math.min(1.5, tall)); tgt.set(OX + ROPE.x + .6, c.y + .4, OZ + rz); return Math.PI; }
      const x = (P.x - OX) * .6, z = P.z - OZ;
      pos.set(OX + x, 8.8, OZ + z + 13); tgt.set(OX + x, tall > 1.5 ? 2.2 : 3.5, OZ + z - 13); return 0;
    },
    air: { shelter: 1, hiss: .75, patter: .9, roar: .8, wind: 1.7, floor: -9, splash: [OX - 14, OZ + .8, OX + 14, OZ + 22] },   // open air above the drop
    update(t, cam, fog, W, tod = null,worldLight=null) {
      const { rain, flash } = W, c = !!API.climb;
      const day = tod ? tod.daylight : 0, twil = tod ? tod.twilight : 0, lampK = tod ? tod.lampFactor : 1;
      wx.update(W, .25, 0, 0, false, tod);
      const dmR = 1 + day * .95 + twil * .55, dmG = 1 + day * .88 + twil * .35, dmB = 1 + day * .75 + twil * .38;
      for (const m of Object.values(mats)) { const b = m.userData.base || (m.userData.base = m.color.clone()); m.color.setRGB(b.r * W.amb[0] * dmR, b.g * W.amb[1] * dmG, b.b * W.amb[2] * dmB); }
      wall.material.color.setRGB((.9 + .1 * dmR) * W.amb[0] * dmR * .85, (.9 + .1 * dmG) * W.amb[1] * dmG * .85, (.9 + .1 * dmB) * W.amb[2] * dmB * .85);
      for (const m of isles) m.material.color.setRGB((.067 + day * .18 + twil * .12) * W.amb[0], (.082 + day * .22 + twil * .11) * W.amb[1], (.173 + day * .27 + twil * .18) * W.amb[2]);
      sky.position.set(cam.x - OX, cam.y, cam.z - OZ);
      bend();
      syncSkyUniforms(u, tod, W, t, fog);
      waterMotion.update(W,t);
      u.uKeyDir.value.copy(ENV.key.dir);
      const cover = ENV.cloud.coverage;
      u.uScatter.value = ENV.key.shadowStrength * (ENV.key.shaftScale ?? 1) * smooth(.14,.46,cover) *
        (1-smooth(.66,.92,cover)) * (1-u.uMistAir.value*.84) * (1-rain);
      wall.visible = c; for (const m of brow) m.visible = c; for (const m of cling) m.visible = c; for (const m of knots) m.visible = c&&API.installed;
      for (const m of front) m.visible = (m!==tie||API.installed)&&(!c || !!m.userData.keep);   // foliage marked keep stays up on the rope
      for (const m of backdrop) m.visible = c;                      // the extra treeline behind the ledge shows only on the rope
      const power = 1 - (W.starlight || 0);
      const windows=power*Math.max(lampK, .40*smooth(.7,.97,cover)+.17*rain);
      winA.material.opacity = (.88 + .12 * Math.sin(t * 1.3)) * windows; winB.material.opacity = (.7 + .3 * Math.sin(t * 2.9 + 2)) * windows;
      roadDots.material.opacity = power * .85 * lampK;
      cityGlow1.material.opacity = power * .36 * lampK; cityGlow2.material.opacity = power * .16 * lampK;
      beacon.material.opacity = power * (Math.sin(t * 2.4) > -.1 ? 1 : .12) * (.45 + .55 * lampK);
      // Clear-valley mist is a low translucent layer, not an opaque ribbon.
      // Keep the ray-integrated basin haze; drifting cards are accents,
      // not another opaque blanket over the near ridge in clear dry air.
      const clearAir = day*(1-Math.max(rain,u.uMistAir.value,u.uStormAir.value))*(1-smooth(.55,.91,cover));
      const mistR = (1 + day * .25 + twil * .15)*(1-clearAir)+.83*clearAir,
        mistG = (1 + day * .25 + twil * .02)*(1-clearAir)+.90*clearAir,
        mistB = (1 + day * .20 + twil * .05)*(1-clearAir)+.95*clearAir;
      for (const m of mist) { const q = m.userData; m.position.x = q.x + Math.sin(t * .045 + q.ph) * 18; m.position.y=q.y-5*clearAir; m.scale.y=q.w*(.13-.05*clearAir); m.material.opacity = Math.min(.9, q.a * (.85 + .15 * Math.sin(t * .13 + q.ph * 3)) * (c ? .35 : 1) * (.82 + .18 * Math.min(1.5, W.mist)) * (1 - day * .22)*(1-.80*clearAir)*overlookMistAccent(q.z,rain,u.uMistAir.value,u.uStormAir.value)); m.material.color.setRGB(mistR, mistG, mistB); }
      lamp.material.opacity = power * (Math.pow(Math.max(0, Math.sin(t * .8)), 6) * .95 + .08) * Math.max(.12, lampK);
      {
        if(worldLight?.ready){const d=worldLight.moon.dir;_moonW.set(d.x,d.y,d.z);}else if (tod) tod.dirForYaw(tod.moonDir, SKY_YAW, _moonW); else _moonW.set(0.2, 0.22, -0.95);
        const hVis = !c && rain < .6 && W.cloud < .45 && _moonW.y > .01 && (tod ? tod.moonBounce : 1) > .04 && (day + twil * .6) < .55;
        const hScale = tod ? tod.moonBounce * (1 - W.black * .9) : 1;
        for (let i = 0; i < halo.length; i++) {
          const h = halo[i];
          h.visible = hVis;
          if (hVis) {
            h.position.copy(_moonW).multiplyScalar(440).add(sky.position);
            h.material.opacity = (i === 0 ? .08 : .055) * hScale;
          }
        }
      }
      for (const s of smoke) { const q = s.userData, k = (q.k + t * .022) % 1; s.position.set(q.x + k * k * 26 + Math.sin(k * 9 + q.x) * 2, FLOOR + 9 + k * 42, q.z + 2); s.scale.setScalar(4 + k * 17); s.material.opacity = .5 * Math.sin(k * Math.PI) * (1 - k * .4); }
      const flock=stepSkyFlockWeather(flockWeather,t,W);
      birds.forEach(b => { const q=b.userData; b.visible=flock.alpha>.01; b.material.opacity=flock.alpha; if(!b.visible)return; b.position.set(flock.x+q.dx,3+q.dy-flock.drop+Math.sin(flock.phase*.6+q.ph)*.8,-105+q.dz); b.material.map=wings[Math.sin(flock.phase*6+q.ph)>.2?0:1]; });
      { const p = flyG.attributes.position; flies.forEach(([x, y, z, ph], i) => p.setXYZ(i, x + Math.sin(t * .5 + ph) * 1.2, y + Math.sin(t * .8 + ph * 2) * .5, z + Math.cos(t * .4 + ph) * .9)); p.needsUpdate = true; flyP.material.opacity = .7 + .3 * Math.sin(t * 3); flyP.visible = !c && rain < .3 && day < .55; }
      lantern.material.opacity = (.38 + .1 * Math.sin(t * 9) * Math.sin(t * 5.3)) * Math.max(.2, lampK);
    },
    shadowCasters: shCast,
    setVisible(v) { if(v&&!grp.visible)flockWeather=createSkyFlockWeather(); grp.visible = v; if(!v)birds.forEach(b=>{b.visible=false;}); },
  };
  API.setRope({installed:false});
  return API;
}
