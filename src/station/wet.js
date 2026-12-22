import {SKY_GLSL,createSkyUniforms,syncSkyUniforms} from './city_sea.js';
// ===== DRIFTER — WET GROUND & REFLECTIVE WATER PUDDLES =====
// Rain darkens the ground, soaks a dark meniscus border around low spots, pools into reflective
// standing water that mirrors the night sky, drifting clouds, warm lamp streaks, AND live upside-down
// planar reflections of nearby buildings, lit windows, trees, fences, the Drifter, and companions,
// distorted dynamically by wind capillary waves and concentric raindrop impact ripples.

import { groundUniforms, GROUND_AIR_GLSL } from '../env/ground_air.js';

// Reflect the orthographic camera ray, not a fixed world diagonal.
const REFLECT_SKY=SKY_GLSL+`
uniform float uRain,uT,uCloud;
uniform vec3 uFog;
vec3 reflectedSky(vec2 world,vec2 wobble){
 vec3 ray=vec3(-viewMatrix[0][2],viewMatrix[1][2],-viewMatrix[2][2]);
 ray.xz+=wobble*.09;
 vec3 c=skyCol(normalize(ray),uFog,uRain,uT);
 vec2 q=world*.092+ray.xz*3.+uT*vec2(.012,-.005);
 float cloud=smoothstep(.63-uCloud*.42,.92-uCloud*.32,n(q)*.62+n(q*2.2)*.38);
 return mix(c,c*.82+vec3(.05+.25*uDay),cloud*.8);
}
`;
const CORE = `
float wh(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);}
float wn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(wh(i),wh(i+vec2(1,0)),f.x),mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x),f.y);}
// Light the existing depressions and a finer grain in world space.
// The brighter side of each ridge switches as the sun crosses the sky.
vec3 groundRelief(vec3 c,vec2 p,float basin,vec3 water,float dist){
  float nearK=1.-smoothstep(24.,55.,dist);
  if(nearK<=0.) return c;
  vec2 slope=uTerrainSun.xy*.31;
  float relief=wn(p*2.9+slope)-wn(p*2.9-slope);
  float shade=1.-water.z;
  float horizon=lowSun()*(.16+.30*shade+.16*uTerrainSun.w);
  float cavities=smoothstep(.44,.84,basin);
  vec3 cool=vec3(1.,.88,.69);
  return c*(1.+nearK*(relief*.24*uDay-cool*(horizon+.115*cavities*uDay)));
}
float ripple(vec2 p){
 vec2 c=floor(p),f=fract(p)-.5;float k=wh(c),t=uClock*(.78+k*.65)+k*7.;float ph=fract(t);
 vec2 o=vec2(wh(c+3.1),wh(c+7.7))-.5;
 float d=length(f-o*.38);
 float r1=smoothstep(.042,0.,abs(d-ph*.38))*(1.-ph);
 float r2=smoothstep(.032,0.,abs(d-max(0.,ph-.22)*.36))*max(0.,1.-ph*1.25)*.55;
 return (r1+r2)*step(wh(c+floor(t)),uPour);
}
vec2 rippleVec(vec2 p){
 vec2 c=floor(p),f=fract(p)-.5;float k=wh(c),t=uClock*(.78+k*.65)+k*7.;float ph=fract(t);
 vec2 o=vec2(wh(c+3.1),wh(c+7.7))-.5;
 vec2 dv=f-o*.38;float d=max(.001,length(dv));
 float w=sin((d-ph*.38)*42.)*smoothstep(.11,0.,abs(d-ph*.38))*(1.-ph)*step(wh(c+floor(t)),uPour);
 return (dv/d)*w;
}
vec3 wet(vec3 c,vec2 p,float pooling,float dist,vec2 worldXZ){
 vec3 water=groundWater(worldXZ);
 float film=water.x;
 // Diffuse damp soil outlasts specular surface water.
 c*=1.-.14*water.y*(1.-pooling*.5);
 c*=1.-.19*film;
 float lum=dot(c,vec3(.3,.59,.11));c=mix(vec3(lum),c,1.+.32*film);
 float low=wn(p*.52)*.65+wn(p*1.65+9.)*.35;
 c=groundRelief(c,p,low,water,dist);
 float basinWater=max(film,uPond*water.z);
 float edge=mix(.74,.55,smoothstep(.25,1.,basinWater));
 float soakRim=smoothstep(edge-.08,edge+.02,low)*(1.-smoothstep(edge,edge+.05,low))*pooling*smoothstep(.15,.5,film);
 c*=1.-.28*soakRim;
 float pud=smoothstep(edge,edge+.055,low)*pooling*smoothstep(.25,.58,basinWater);
 vec2 wob=vec2(wn(p*2.6+uClock*.65),wn(p*2.4-uClock*.5+4.))-.5;
 float rip=(ripple(p*2.2)+.6*ripple(p*3.6+5.1))*(1.-smoothstep(18.,42.,dist));
 vec3 sky=mix(vec3(.028,.045,.088),vec3(.18,.25,.39),smoothstep(.2,.85,wn((p+wob*.25)*vec2(.24,.52)+uClock*.018)));
 // Still water catches more sky as the storm breaks.
 float clearing=uWaterState.w*basinWater*uDay;
 sky+=vec3(.32,.34,.32)*clearing*smoothstep(.34,.73,wn(p*.24+wob*.08));
 #ifdef LIVE_BASINS
 if(pud>0.) sky=reflectedSky(worldXZ,wob);
 if(uReflOn>.5 && pud>0.){
   vec2 uv=gl_FragCoord.xy/max(uRes,vec2(1.))+wob*(.003+.009*uPour)+vec2(0.,rip*.006);
   vec4 mirror=texture2D(uRefl,clamp(uv,.002,.998));
   sky=mix(sky,mirror.rgb*vec3(.78,.86,.96),smoothstep(.05,.8,mirror.a));
 }
 #endif
 c=mix(c,sky,pud*.68);
 float men=smoothstep(edge+.005,edge+.03,low)*(1.-smoothstep(edge+.03,edge+.075,low))*pud;
 c+=vec3(.07,.095,.145)*men;
 c+=vec3(.36,.44,.62)*rip*pud*water.z;
 return c;
}
`;
export const WET_GLSL = `uniform float uWet,uPour,uClock;` + GROUND_AIR_GLSL + CORE;

// Static local contact field: rasterize only tiny placement footprints once at
// map build. Daylight surfaces can sample a single red channel instead of a
// per-pixel loop over hundreds of props. This never changes rain/shelter maps.
export function createDayContactField(T,{x0,z0,x1,z1,width=256,height=256}){
  const data=new Uint8Array(width*height),sx=width/(x1-x0),sz=height/(z1-z0);
  const texture=new T.DataTexture(data,width,height,T.RedFormat);
  texture.magFilter=texture.minFilter=T.LinearFilter;
  texture.unpackAlignment=1;texture.generateMipmaps=false;
  const region=new T.Vector4(x0,z0,1/(x1-x0),1/(z1-z0));
  function stamp(x,z,rx,rz,strength=.5,box=false){
    if(!(rx>0&&rz>0&&strength>0))return;
    // Centre of each texel, with maximum blending so dense grass cannot blacken the road.
    const left=Math.max(0,Math.ceil((x-rx-x0)*sx-.5)),right=Math.min(width-1,Math.floor((x+rx-x0)*sx-.5));
    const top=Math.max(0,Math.ceil((z-rz-z0)*sz-.5)),bottom=Math.min(height-1,Math.floor((z+rz-z0)*sz-.5));
    for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++){
      const dx=Math.abs(x0+(i+.5)/sx-x)/rx,dz=Math.abs(z0+(j+.5)/sz-z)/rz;
      const d=box?Math.max(dx,dz):Math.hypot(dx,dz);
      if(d>=1)continue;
      const f=1-d*d*(3-2*d),k=j*width+i;
      data[k]=Math.max(data[k],Math.round(255*Math.min(1,strength)*f));
    }
  }
  return {texture,region,stamp,finish(){texture.needsUpdate=true;}};
}

export const DAY_CONTACT_GLSL=`
uniform sampler2D uDayContact;
uniform vec4 uDayContactRegion;
float dayContact(vec2 p){
  vec2 uv=(p-uDayContactRegion.xy)*uDayContactRegion.zw;
  if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))return 0.;
  return texture2D(uDayContact,uv).r;
}
`;
export const DAY_SURFACE_GLSL=`
// Exactly zero in dark/dawn/dusk; ease in to stronger definition only in full daylight.
float surfaceDay(float day,float twil,float black,float sunY){
  return smoothstep(.48,.88,day)*(1.-smoothstep(.18,.78,twil))*(1.-clamp(black,0.,1.))*smoothstep(.31,.61,sunY);
}
vec3 dayMaterial(vec3 c,float amount,float vegetation){
  float l=dot(c,vec3(.30,.59,.11));
  vec3 subdued=mix(vec3(l)*vec3(1.01,1.02,.91),c,.76);
  vec3 soil=mix(c,vec3(l)*vec3(1.025,1.,.95),.09);
  return mix(c,mix(soil,subdued,clamp(vegetation,0.,1.)),amount);
}
`;

export function createWet(T) {
  const emptyC = document.createElement('canvas'); emptyC.width = emptyC.height = 1;
  const emptyTex = new T.CanvasTexture(emptyC);
  const sky=createSkyUniforms(T);
  const uniforms = { ...groundUniforms,
    uWet: { value: 0 }, uPour: { value: 0 }, uClock: { value: 0 },
    uAmb: { value: new T.Color(1, 1, 1) }, uHaze: { value: 1 },
    uFlash: { value: 0 }, uBlack: { value: 0 },
    uDay: { value: 0 }, uTwil: { value: 0 }, uLampK: { value: 1 },
    uRefl: { value: emptyTex }, uRes: { value: new T.Vector2(1280, 720) }, uReflOn: { value: 0 },
    uWindV: { value: new T.Vector2(.8, -.6) }
  };
  return {
    uniforms,
    setReflection(tex) { uniforms.uRefl.value = tex || emptyTex; },
    patch(mat, [ox, oz], prelit=false) {
      mat.onBeforeCompile = sh => {
        Object.assign(sh.uniforms, sky, groundUniforms, { uRefl: uniforms.uRefl, uRes: uniforms.uRes, uReflOn: uniforms.uReflOn, uWet: uniforms.uWet, uPour: uniforms.uPour, uClock: uniforms.uClock, uAmb: uniforms.uAmb, uDay: uniforms.uDay, uTwil: uniforms.uTwil });
        sh.vertexShader = 'varying vec3 vWetW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWetW=(modelMatrix*vec4(position,1.)).xyz;');
        sh.fragmentShader = REFLECT_SKY + (prelit ? '#define LIVE_BASINS\nuniform sampler2D uRefl;uniform vec2 uRes;uniform float uReflOn;\n' : '') + 'varying vec3 vWetW;uniform vec3 uAmb;\n' + WET_GLSL + sh.fragmentShader.replace('#include <fog_fragment>',
          `{vec3 b0=gl_FragColor.rgb;float warm=smoothstep(.0,.06,b0.r-b0.b)*uWet;
 vec3 lit=b0*mix(uAmb,vec3(1.+uDay*.45),warm*.55)*(1.+.28*warm);
 gl_FragColor.rgb=wet(${prelit?"b0":"lit"},vWetW.xz-vec2(${ox.toFixed(1)},${oz.toFixed(1)}),${prelit?".8":".88"},length(vWetW-cameraPosition),vWetW.xz);}\n#include <fog_fragment>`);
      };
      mat.customProgramCacheKey = () => 'wet4_' + prelit + ox + ',' + oz;
    },
    puddles(mat, lights, surf, span, reflTex) {
      if (reflTex) uniforms.uRefl.value = reflTex;
      const n = Math.min(14, lights.length), L = lights.slice(0, n);
      const own = { uLamp: { value: L.map(l => new T.Vector2(l.x, l.z)) }, uTint: { value: L.map(l => new T.Color(l.c)) }, uSurf: { value: surf } };
      mat.onBeforeCompile = sh => {
        Object.assign(sh.uniforms, sky, groundUniforms, {
          uWet: uniforms.uWet, uPour: uniforms.uPour, uClock: uniforms.uClock,
          uFlash: uniforms.uFlash, uBlack: uniforms.uBlack,
          uDay: uniforms.uDay, uTwil: uniforms.uTwil, uLampK: uniforms.uLampK,
          uRefl: uniforms.uRefl, uRes: uniforms.uRes, uReflOn: uniforms.uReflOn, uWindV: uniforms.uWindV
        }, own);
        sh.vertexShader = 'varying vec3 vWetW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWetW=(modelMatrix*vec4(position,1.)).xyz;');
        sh.fragmentShader = REFLECT_SKY + `varying vec3 vWetW;uniform vec2 uLamp[${n}];uniform vec3 uTint[${n}];uniform sampler2D uSurf,uRefl;uniform vec2 uRes,uWindV;uniform float uFlash,uLampK,uReflOn;\n` + WET_GLSL + sh.fragmentShader.replace('#include <fog_fragment>', `{
 vec2 p=vWetW.xz;
 vec3 siteWater=groundWater(p);
 float siteWet=siteWater.x;
 vec3 su=texture2D(uSurf,p/${span.toFixed(1)}+.5).rgb;
 float hard=clamp(su.g+su.b*.78,0.,1.),soil=su.r,soak=smoothstep(.04,.68,max(siteWet,.58*siteWater.y*soil));
 // Wind-driven capillary ripples + concentric raindrop impact rings
 vec2 drift=uWindV*uClock*.65;
 vec2 wob=vec2(wn(p*2.6+drift),wn(p*2.4-drift*.8+5.))-.5;
 wob+=.45*(vec2(wn(p*6.2+drift*1.9),wn(p*5.8-drift*1.7+3.))-.5);
 float ring=ripple(p*2.15)+.65*ripple(p*3.8+4.3);
 vec2 rVec=rippleVec(p*2.15)+.6*rippleVec(p*3.8+4.3);
 wob*=.12+.32*uPour;
 vec2 surfNorm=wob+rVec*.38;
 // Organic puddle basins: broad & interconnected on worn asphalt, smaller pockets on soil/verges
 float low=mix(wn(p*.32)*.66+wn(p*1.15+9.)*.24+wn(p*2.9+2.)*.10, wn(p*.85+3.)*.62+wn(p*2.35)*.38, soil);
 float basinWater=max(siteWet,uPond*siteWater.z);
 float edge=mix(.78,.57,smoothstep(.22,1.,basinWater))+soil*.055-(hard*.035);
 // Dark soaked meniscus rim around every puddle basin
 float wetMargin=smoothstep(edge-.075,edge+.01,low)*(1.-smoothstep(edge+.005,edge+.045,low))*soak;
 float pud=smoothstep(edge,edge+.032,low)*smoothstep(.18,.52,basinWater);
 float depth=smoothstep(edge,edge+.18,low)*pud;
 // Anamorphic vertical lamp reflections + warm circular wet sheen around every lamp
 vec3 smear=vec3(0.),sharp=vec3(0.),glowPool=vec3(0.);
 for(int i=0;i<${n};i++){
  vec2 d=p+surfNorm*.95-uLamp[i];
  float d2=dot(d,d);
  vec2 right=normalize(vec2(viewMatrix[0][0],viewMatrix[2][0]));
  float along=dot(d,vec2(-right.y,right.x)),side=dot(d,right);
  float tail=smoothstep(-1.1,.45,along)*exp(-max(along,0.)*.145);
  sharp+=uTint[i]*exp(-side*side*3.1)*tail;
  smear+=uTint[i]*exp(-side*side*.52)*tail;
  glowPool+=uTint[i]*exp(-d2*.032);
 }
 sharp*=uLampK; smear*=uLampK; glowPool*=uLampK;
 // 1. Damp surface darkening & wet asphalt sheen film
 float damp=wn(p*.8)*.6+wn(p*3.1)*.4;
 vec3 c=groundRelief(gl_FragColor.rgb,p,low,siteWater,length(vWetW-cameraPosition));
 float lum=dot(c,vec3(.3,.59,.11));
 vec3 mud=mix(vec3(lum),c,1.32)*vec3(.88,.79,.69)*(1.-.24*smoothstep(.35,.7,damp));
 c=mix(c,mud,soil*soak);
 c*=1.-soak*(.22*su.g+.16*su.b+.08*(1.-hard)*(1.-soil));
 c*=1.-wetMargin*(.24+.10*hard);
 float film=hard*soak*(.34+.66*smoothstep(.28,.74,wn(p*vec2(1.8,.85)+7.)));
 vec3 skyTint=mix(vec3(.058,.082,.132),vec3(.24,.32,.40),uDay);
 c+=smear*film*.92+glowPool*(.08+.12*hard)*soak+skyTint*film*(.5+.5*wn(p*.48+surfNorm));
 c+=mix(vec3(.16,.20,.29),vec3(.34,.38,.42),uDay)*soil*soak*smoothstep(.87,.98,wn(p*7.5+surfNorm*3.));
 // 2. Reflective standing water puddle
 if(pud>.001){
  vec2 q=p+surfNorm*1.2;
  // Sky & drifting cloud reflection adapting across night, dusk/dawn, and day
  float cld=smoothstep(.20,.88,wn(q*vec2(.20,.46)+uClock*.016)*.7+wn(q*vec2(.55,1.1)-uClock*.01)*.3);
  vec3 skyMir=reflectedSky(p,surfNorm);
  // Sample live planar upside-down world sprite reflections (buildings, lit windows, trees, Drifter, companions)
  if(uReflOn>.5){
   vec2 suv=gl_FragCoord.xy/max(uRes,vec2(1.));
   vec2 rUv=clamp(suv+vec2(surfNorm.x*.003,surfNorm.y*.007+rVec.y*.006),.002,.998);
   vec4 wr=texture2D(uRefl,rUv);
   vec4 wr2=texture2D(uRefl,clamp(rUv+vec2(0.,.0032*(.4+uPour)),.002,.998));
   vec4 refl=mix(wr,wr2,.35);
   float rA=clamp(refl.a*1.25,0.,1.)*mix(.95,.50,soil);
   vec3 rCol=refl.rgb*vec3(1.16,1.24,1.36)*(1.+.35*uFlash);
   skyMir=mix(skyMir,rCol,rA);
  }
  skyMir+=sharp*(1.10+.25*depth)+glowPool*.18;
  skyMir*=mix(vec3(1.),vec3(.88,.72,.54),soil*.72);
  skyMir+=vec3(.44,.50,.72)*uFlash*(.45+.55*cld);
  // Obsedia black rain oily iridescent sheen
  skyMir=mix(skyMir,vec3(.006,.005,.012)+sharp*.38+vec3(.09,.03,.13)*wn(q*1.6+uClock*.1)+vec3(0.,.075,.075)*wn(q*2.3-uClock*.07)+uFlash*.5,uBlack);
  // Crisp bright raindrop impact rings + subtle water-edge surface-tension meniscus glint
  skyMir+=mix(mix(vec3(.45,.54,.72),vec3(.75,.82,.90),uDay),vec3(.22,.18,.32),uBlack)*ring*(.78+.35*depth);
  float rimGlint=pud*(1.-smoothstep(edge+.022,edge+.068,low));
  float blendK=pud*mix(.88,.66,soil)*(.78+.22*depth);
  c=mix(c,skyMir,blendK)+mix(vec3(.075,.098,.148),vec3(.18,.22,.26),uDay)*rimGlint*(.6+.4*wn(p*4.5));
 }
 c+=vec3(.22,.26,.36)*uFlash*film*.55;
 gl_FragColor.rgb=c;
}\n#include <fog_fragment>`);
      };
      mat.customProgramCacheKey = () => 'surfaces_refl2_' + n;
      mat.needsUpdate = true;
    },
    update(W, haze, resW, resH, reflOn, tod = null, fog = null) {
      uniforms.uFlash.value = W.flash; uniforms.uBlack.value = Math.min(1, W.black);
      uniforms.uClock.value = performance.now() / 1000 % 997;
      syncSkyUniforms(sky,tod,W,uniforms.uClock.value,fog);
      uniforms.uWet.value = Math.min(1, W.wet); uniforms.uPour.value = Math.min(1, W.rain * 1.15);
      const d = tod ? tod.daylight : 0, tw = tod ? tod.twilight : 0;
      uniforms.uDay.value = d; uniforms.uTwil.value = tw;
      uniforms.uLampK.value = tod ? tod.lampFactor : 1;
      const dmR = 1 + d * .78 + tw * .52, dmG = 1 + d * .65 + tw * .30, dmB = 1 + d * .32 + tw * .25;
      uniforms.uAmb.value.setRGB(W.amb[0] * dmR + W.flash * .2, W.amb[1] * dmG + W.flash * .22, W.amb[2] * dmB + W.flash * .26);
      uniforms.uHaze.value = 1 + Math.max(0, Math.min(.8, W.fogM - 1)) * haze;
      if (resW && resH) uniforms.uRes.value.set(resW, resH);
      if (reflOn !== undefined) uniforms.uReflOn.value = reflOn ? 1 : 0;
      if (W.wdx !== undefined) uniforms.uWindV.value.set(W.wdx, W.wdz);
    },
  };
}
