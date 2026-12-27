import {rainOnsetState,stepRainOnset,rainOnsetCap,takeRainOnsetCue} from './rain_onset.js';
import { clearsToStars, clearingStrength } from './after_rain.js';
import { initialWeather, weatherHold, nextWeather } from './weather_schedule.js';
import { GUST_GLSL, windUniforms } from './wind.js';
import { AIR_COVER_GLSL, groundUniforms } from '../env/ground_air.js';
import {receiverUniforms} from '../env/receivers.js';
import {moisture} from '../env/moisture.js';
import { roofUniforms } from '../env/roof_height.js';
import { MAX_DEBRIS_INSTANCES as MAX_DEBRIS, MAX_TREE_SWIRLS as NTREE_SWIRL, MAX_SHELTER_ZONES as NSHELTER } from '../env/storm.js';
// ===== DRIFTER — WEATHER =====
// Dynamic weather for the station and Silvan: clear -> overcast -> mist -> drizzle -> rain -> storm.
// Upgraded physical rain & wind atmosphere:
//   - 3-tier instanced raindrop ribbon quads (far downpour sheet, mid tapered droplets with bright leading heads,
//     foreground wind-whipped streaks) lit dynamically by nearby lamps & beacon, slanting with ENV.wind gust waves!
//   - Dual-ring expanding ground & puddle splashes with upward impact crown bounce and warm lamp tint!
//   - Biome-driven windborne storm debris (<= 1200 instanced camera-facing tumbling & streaking sprites)
//     with tree swirl, puddle spray, and windShelter lee-zone attenuation!

const S = {
  clear:   { label: 'CLEAR', cloud: 0.1,    rain: 0,   fogM: 1,    fogW: 0,   fogT: [.094, .157, .212], amb: [1, 1, 1],       hemi: 1,   sun: 1,   wind: 1,   mist: 1,    shaft: 1,   wet: 0,  bolt: 0 },
  cloudy:  { label: 'CLOUDY', cloud: 0.62, rain: 0,   fogM: 1.08, fogW: .4,  fogT: [.090, .142, .192], amb: [.91, .95, 1.0],  hemi: .88, sun: .45, wind: 1.3, mist: 1.15, shaft: .35, wet: 0,  bolt: 0 },
  overcast:{ label: 'OVERCAST', cloud: .97, rain: 0, fogM: 1.15, fogW: .5, fogT: [.100, .148, .202], amb: [.84, .90, .97], hemi: .84, sun: .22, wind: 1.1, mist: 1.3, shaft: .1, wet: 0,  bolt: 0 },
  mist:    { label: 'MIST', cloud: 0.55,     rain: 0,   fogM: 1.65, fogW: .68, fogT: [.20, .27, .32],    amb: [.90, .95, 1.0], hemi: .94,  sun: .45, wind: .35, mist: 1.95, shaft: .95, wet: .3, bolt: 0 },
  drizzle: { label: 'DRIZZLE', cloud: 0.8,  rain: .3,  fogM: 1.2,  fogW: .52, fogT: [.108, .155, .210], amb: [.80, .86, .95], hemi: .78,  sun: .18, wind: 1.25,mist: 1.45, shaft: .25, wet: .7, bolt: 0 },
  rain:    { label: 'RAIN', cloud: 0.92,     rain: .78, fogM: 1.32, fogW: .60, fogT: [.100, .145, .202], amb: [.73, .81, .92],   hemi: .74,  sun: .10,  wind: 2.05,mist: 1.65, shaft: .05, wet: 1,  bolt: .25 },
  storm:   { label: 'STORM', cloud: 1,    rain: 1,   fogM: 1.50, fogW: .70, fogT: [.070, .098, .148], amb: [.62, .70, .84],   hemi: .62, sun: .05,  wind: 3.25,mist: 1.8,  shaft: 0,   wet: 1,  bolt: 1 },
  // Rain of Obsedia: oily black rain. Heavy, almost windless, the light goes out of the sky.
  black:   { label: 'BLACK RAIN', cloud: 1, rain: .85, fogM: 1.4, fogW: .7, fogT: [.075, .07, .095], amb: [.64, .62, .74], hemi: .62, sun: 0, wind: .5, mist: 1.1, shaft: 0, wet: 1, bolt: 0, black: 1 }
};
for (const s of Object.values(S)) s.black ??= 0;

const AIR = { shelter: 1, hiss: 1, patter: 1, roar: 1, wind: 1 };
const NUM = ['cloud', 'rain', 'fogM', 'fogW', 'hemi', 'sun', 'wind', 'mist', 'shaft', 'black'];
const NLAMP = 10;

// Instanced physical raindrop ribbon quad: 3 depth layers (far curtain, mid droplets, near gusts) + lamp illumination + gust waves
// Trace toward the incoming rain. Short first steps catch eaves, longer
// steps keep a drop from reappearing beyond the lee wall of a tall house.
const RAIN_COVER_GLSL = `
${AIR_COVER_GLSL}
bool rainBlocked(vec3 p,vec2 slope,float seed){
  vec4 d=siteData(p.xz);
  if(p.y<d.g || (p.y<d.b&&seed<d.r))return true;
  float h=roofHeight(p.xz);
  if(h>0.&&h>p.y)return true;
  for(int i=1;i<=4;i++){
    float dy=.5*float(i*(i+1));
    vec2 q=p.xz+slope*dy;
    float roof=roofHeight(q);
    if(roof>0.&&roof>p.y+dy)return true;
    vec4 local=siteData(q);
    if(p.y+dy<local.b&&seed<local.r)return true;
  }
  return false;
}
float scatterPath(vec3 p,vec3 lamp){
  for(int i=1;i<=4;i++){
    vec3 q=mix(p,lamp,float(i)*.2);
    if(siteData(q.xz).a>q.y+.08)return 0.;
    float h=roofHeight(q.xz);
    if(h>0.&&min(p.y,lamp.y)<h&&max(p.y,lamp.y)>h)return 0.;
  }
  return 1.;
}
`;

const DROP_V = `
${RAIN_COVER_GLSL}
attribute vec4 aSeed;
uniform float uT,uFall,uLen,uH,uDens,uPersp,uBase,uReadPixels,uRainPPU;
uniform vec2 uWind,uWindDir,uC,uW;
uniform vec3 uCamR;
uniform vec3 uLamp[${NLAMP}],uLCol[${NLAMP}];
${GUST_GLSL}
varying float vA,vTier;
varying vec2 vUv;
varying vec3 vLit;
void main(){
  vUv=uv;
  float tier=fract(aSeed.w*17.31); // 0..0.45 far curtain, 0.45..0.85 mid drops, 0.85..1.0 near gusts
  vTier=tier;
  float speedMul=mix(.74,1.38,tier*tier);
  float vary=(.86+.28*fract(aSeed.w*37.17))*speedMul;
  float ph=fract(aSeed.y-uT*uFall*vary/uH);
  float y=ph*uH;
  vec2 f=vec2(aSeed.x,aSeed.z)*uW;
  vec2 v=mod(f-uC+uW*.5,uW)-uW*.5+uC;
  vec2 baseXZ=(uPersp>.5?v:vec2((v.x/.7071-v.y/.4082)*.5,(-v.x/.7071-v.y/.4082)*.5));
  float gw=gustWaveAt(baseXZ,uWindDir,uGustPhase,uGustEnv);
  vec2 gustJit=uWind*(.78+.48*gw+.18*sin(uT*2.1+aSeed.x*9.+aSeed.z*7.))*(1.+uStorm*.35*gw);
  vec2 xz=baseXZ+gustJit*y;
  vec3 baseP=vec3(xz.x,uBase+y,xz.y);
  vec3 streakDir=normalize(vec3(gustJit.x,1.,gustJit.y));
  float len=uLen*mix(.78,1.72,tier)*(.85+.3*fract(aSeed.w*53.1))*(1.+uStorm*.22*gw);
  float wid=mix(.044,.092,tier*tier)*(uPersp>.5?.72:1.);
  // Keep rain below the art's pixel scale from vanishing at reduced render
  // resolution. Experimental exterior only; cap physical width in depth.
  if(uReadPixels>0.){
    float depth=max(1.,-(viewMatrix*vec4(baseP,1.)).z);
    float pixelsPerUnit=uPersp>.5?uRainPPU*projectionMatrix[1][1]/depth:uRainPPU;
    wid=max(wid,min(.185,uReadPixels/max(1.,pixelsPerUnit)*mix(.82,1.22,tier)));
  }
  // uv.y = 0 at leading bottom drop head, uv.y = 1 at trailing top tail
  vec3 p=baseP+streakDir*(uv.y*len)+uCamR*((uv.x-.5)*wid);
  // Accumulate warm scatter from nearby street/window/beacon lights
  vec3 lit=vec3(0.);
  for(int i=0;i<${NLAMP};i++){
    vec3 dl=baseP-uLamp[i];
    float d2=dot(dl,dl);
    if(d2<196.)lit+=uLCol[i]*scatterPath(baseP,uLamp[i])/(1.+d2*.11);
  }
  vLit=min(vec3(1.4),lit);
  vA=smoothstep(0.,.04,ph)*(1.-smoothstep(.88,1.,ph))*mix(.38,.95,tier)*(0.86+0.26*gw*uStorm);
  if(rainBlocked(baseP,gustJit,fract(aSeed.x*73.91))) vA=0.;
  if(uPersp>.5){float d=length(p-cameraPosition);vA*=smoothstep(3.5,10.,d)*mix(1.,.32,smoothstep(16.,40.,d));}
  if(aSeed.w>uDens){gl_Position=vec4(2.,2.,2.,1.);vA=0.;return;}
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;

const DROP_F = `
uniform vec3 uColor;
uniform float uAlpha;
varying float vA,vTier;
varying vec2 vUv;
varying vec3 vLit;
void main(){
  // Crisp leading droplet head near vUv.y ~ 0.08, tapering smoothly along tail -> vUv.y = 1
  float cx=abs(vUv.x-.5)*2.;
  float taper=mix(1.,.28,vUv.y);
  float core=1.-smoothstep(0.,taper,cx);
  float head=(1.-smoothstep(.04,.26,vUv.y))*smoothstep(0.,.04,vUv.y)*.55;
  float tailFade=pow(1.-vUv.y,1.35);
  float a=(core*tailFade+head*core)*vA*uAlpha;
  if(a<.012) discard;
  vec3 col=uColor*(1.+head*.45)+vLit*(.75+.45*head);
  gl_FragColor=vec4(col,min(1.,a*(1.+dot(vLit,vec3(.25)))));
}`;

const BLK_V = `
${RAIN_COVER_GLSL}
attribute vec4 aSeed;
uniform float uT,uH,uDens,uPersp,uBase,uPPU;
uniform vec2 uWind,uC,uW;
varying float vNear,vA;
void main(){
  float near=fract(aSeed.w*13.31);
  float ph=fract(aSeed.y-uT*(13.+9.*near+3.*fract(aSeed.w*71.))/uH);
  float y=ph*uH;
  vec2 f=vec2(aSeed.x,aSeed.z)*uW;
  vec2 v=mod(f-uC+uW*.5,uW)-uW*.5+uC;
  vec2 xz=(uPersp>.5?v:vec2((v.x/.7071-v.y/.4082)*.5,(-v.x/.7071-v.y/.4082)*.5))+uWind*y;
  xz.x+=sin(uT*1.7+aSeed.w*40.)*.09;
  vNear=near; vA=smoothstep(0.,.04,ph)*(1.-smoothstep(.9,1.,ph));
  if(rainBlocked(vec3(xz.x,uBase+y,xz.y),uWind,fract(aSeed.x*73.91))) vA=0.;
  gl_Position=projectionMatrix*viewMatrix*vec4(xz.x,uBase+y,xz.y,1.);
  float ppu=uPersp>.5?uPPU*projectionMatrix[1][1]/max(1.,gl_Position.w):uPPU;
  gl_PointSize=min(48.,(.28+.48*near*near)*ppu);
  if(aSeed.w>uDens){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;}
}`;
const BLK_F = `
uniform float uAlpha; varying float vNear,vA;
void main(){
  vec2 c=gl_PointCoord-.5;
  float w=.05+.13*smoothstep(-.45,.3,c.y);
  float body=1.-smoothstep(w*.6,w,abs(c.x));
  body*=smoothstep(-.5,-.2,c.y)*(1.-smoothstep(.34,.46,c.y));
  if(body<.02) discard;
  float rim=smoothstep(.02,.1,-c.x)*smoothstep(0.,.25,c.y);
  vec3 col=mix(vec3(.012,.01,.018),vec3(.34,.37,.48),rim*.8);
  gl_FragColor=vec4(col,body*vA*uAlpha*(.6+.4*vNear));
}`;

const SPL_V = `
${RAIN_COVER_GLSL}
attribute vec4 aSeed;
uniform float uT,uPPU,uDens,uAlpha,uSize,uPersp,uBase;
uniform vec2 uC,uW,uWind;
uniform vec4 uClip;
uniform vec3 uLamp[${NLAMP}],uLCol[${NLAMP}];
varying float vPh,vA;
varying vec3 vLit;
void main(){
  float rate=.95+.85*fract(aSeed.w*31.7);
  float t=aSeed.z+uT*rate;
  float ph=fract(t);
  float cyc=floor(t);
  vec2 j=vec2(fract(sin((cyc+aSeed.w*91.)*12.9898)*43758.5453),fract(sin((cyc+aSeed.w*57.)*78.233)*24634.6345));
  vec2 f=fract(aSeed.xy+j)*uW;
  vec2 v=mod(f-uC+uW*.5,uW)-uW*.5+uC;
  float x=uPersp>.5?v.x:(v.x/.7071-v.y/.4082)*.5;
  float z=uPersp>.5?v.y:(-v.x/.7071-v.y/.4082)*.5;
  vec3 wp=vec3(x,siteData(vec2(x,z)).g+.04,z);
  vec3 lit=vec3(0.);
  for(int i=0;i<${NLAMP};i++){vec3 dl=wp-uLamp[i];if(dot(dl,dl)<196.)lit+=uLCol[i]*scatterPath(wp,uLamp[i])/(1.+dot(dl,dl)*.14);}
  vLit=min(vec3(1.3),lit);
  vPh=ph; vA=uAlpha*(1.-ph)*(1.-ph*.65);
  if(rainBlocked(wp,uWind,fract(aSeed.x*73.91))||aSeed.w>uDens||(uPersp>.5&&(x<uClip.x||z<uClip.y||x>uClip.z||z>uClip.w))){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;return;}
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
  float ppu=uPersp>.5?uPPU*projectionMatrix[1][1]/max(1.,gl_Position.w):uPPU;
  gl_PointSize=min(72.,uSize*ppu*(.22+.78*ph));
}`;
const SPL_F = `
uniform vec3 uColor; uniform float uSquash,uBlack; varying float vPh,vA; varying vec3 vLit;
void main(){
  vec2 c=(gl_PointCoord-.5)*2.;
  // Tiny upward crown splash droplets right at impact (vPh < 0.24)
  float crown=(1.-smoothstep(.04,.24,vPh))*(1.-smoothstep(0.,.38,length(vec2(c.x*1.35,(c.y+.22*vPh)*1.7))));
  float d=length(vec2(c.x,c.y/uSquash));
  if(d>1.05 && crown<.01) discard;
  float ring1=(1.-smoothstep(0.,.13,abs(d-vPh)))*step(d,1.);
  float ph2=max(0.,vPh-.26)*1.25;
  float ring2=(1.-smoothstep(0.,.10,abs(d-ph2)))*step(.26,vPh)*.5*step(d,1.);
  float ring=max(ring1+ring2,crown*.85);
  ring=max(ring,uBlack*(1.-smoothstep(.12,.3,d))*(1.-smoothstep(.1,.4,vPh)));
  vec3 col=uColor+vLit*.85;
  gl_FragColor=vec4(col,min(1.,ring*vA));
}`;

// Extended windborne storm debris pool (<= 1200 instanced camera-facing tumbling & streaking sprites):
// Biome kinds: 0=leaf, 1=grass, 2=petal, 3=paper, 4=twig, 5=spore, 6=dust, 7=puddle spray.
// Driven by ENV.wind traveling gust fronts, tree canopy swirl vortices, puddle spray, and windShelter lee zones.
const DEB_V = `
${AIR_COVER_GLSL}
attribute vec4 aSeed;
uniform float uT,uStormTime,uWindS,uRain,uWet,uStreak,uSprayFrac,uPersp,uBase;
uniform vec2 uWindDir,uDrift,uC,uW;
uniform vec3 uCamR,uCamU,uTint0,uTint1,uTint2;
uniform vec4 uKinds;
uniform vec4 uTrees[${NTREE_SWIRL}];
uniform vec4 uShelters[${NSHELTER}];
uniform float uShelterF[${NSHELTER}];
${GUST_GLSL}
varying vec2 vUv;
varying float vKind,vRot,vTumble,vStreak,vA,vShade;
varying vec3 vCol;
void main(){
  vUv=uv;
  // Pick debris kind from biome uKinds (or 7 = puddle spray for instances inside spray band)
  float isSpray=step(aSeed.w,uSprayFrac*.55)*step(.005,uSprayFrac);
  float kSel=floor(fract(aSeed.w*23.7)*4.);
  float bKind=uKinds.x;
  bKind=mix(bKind,uKinds.y,step(.5,kSel));
  bKind=mix(bKind,uKinds.z,step(1.5,kSel));
  bKind=mix(bKind,uKinds.w,step(2.5,kSel));
  float kind=mix(bKind,7.,isSpray);
  vKind=kind;

  // Pick biome tint color + subtle per-instance variation
  float tSel=floor(fract(aSeed.w*41.3)*3.);
  vec3 baseCol=mix(mix(uTint0,uTint1,step(.5,tSel)),uTint2,step(1.5,tSel));
  vShade=.82+.36*fract(aSeed.w*67.1);
  vCol=baseCol*vShade;

  // Per-kind speed & buoyancy
  float isSpore=step(4.5,kind)*step(kind,5.5);
  float isPaper=step(2.5,kind)*step(kind,3.5);
  float isTwig=step(3.5,kind)*step(kind,4.5);
  float sp=mix(1.15,.36,isSpore);
  sp=mix(sp,1.45,isSpray);
  sp=mix(sp,.92,isPaper);
  sp*=.78+.48*fract(aSeed.w*13.9);

  vec2 span=uW;
  vec2 centerW=uC;
  vec2 f=(aSeed.xz-.5)*span;
  vec2 drift=uDrift*sp;
  vec2 turb=vec2(
    sin(uT*.75+uStormTime*1.2+aSeed.y*12.3+aSeed.w*17.)*(.45+.55*uStorm),
    cos(uT*.68+uStormTime*1.1+aSeed.x*15.1+aSeed.w*21.)*(.45+.55*uStorm)
  );
  // Only the wrap boundary follows the camera. Particles themselves
  // remain in world space so walking through the storm gives parallax.
  vec2 worldOff=f+drift+turb;
  vec2 xz=mod(worldOff-centerW+span*.5,span)-span*.5+centerW;

  // Lee-zone windShelter check: reduce wind speed, lower lift, cull a share of storm debris inside lee
  float shelter=0.;
  for(int i=0;i<${NSHELTER};i++){
    vec4 b=uShelters[i];
    if(xz.x>=b.x&&xz.x<=b.z&&xz.y>=b.y&&xz.y<=b.w){
      shelter=max(shelter,uShelterF[i]);
    }
  }
  if(shelter>.01&&fract(aSeed.w*91.7)<shelter*.78){
    gl_Position=vec4(2.,2.,2.,1.);vA=0.;return;
  }

  // Traveling gust front at particle's world position
  float gw=gustWaveAt(xz,uWindDir,uGustPhase,uGustEnv)*(1.-shelter*.85);
  float localWind=uWindS*(1.-shelter*.82)*(0.72+0.68*gw);

  // Tree-canopy swirl vortices: leaves & debris whip tangentially and lift near nearby trees
  vec2 swirlVec=vec2(0.);
  float swirlLift=0.;
  for(int i=0;i<${NTREE_SWIRL};i++){
    vec4 tr=uTrees[i];
    if(tr.z>.5){
      vec2 dtT=xz-tr.xy;
      float d2=dot(dtT,dtT);
      float r2=tr.z*tr.z;
      if(d2<r2&&d2>.04){
        float d=sqrt(d2);
        float k=(1.-d/tr.z)*tr.w*(.35+.65*uStorm);
        vec2 tang=vec2(-dtT.y,dtT.x)/d;
        float spinDir=sign(fract(aSeed.w*11.3)-.5);
        swirlVec+=tang*spinDir*k*2.2;
        swirlLift+=k*.9;
      }
    }
  }
  xz+=swirlVec*(.35+.65*sin(uT*2.2+aSeed.y*9.0))*.45;

  // Vertical motion: puddle spray skims wet ground in curved ballistic arcs; leaves/paper ride eddies
  // Integrate speed rather than multiplying elapsed game time by a
  // changing storm level, which makes leaves jump when a gust arrives.
  float fall=mix(.06*uT+.14*uStormTime,.22*uT+.32*uStormTime,isTwig);
  fall=mix(fall,.03*uT,isSpore);
  float ph=fract(aSeed.y-fall*(.65+.7*fract(aSeed.w*29.)));
  float yAir=uBase+.35+ph*(5.2+2.4*uStorm*(1.-shelter*.6))+sin(uT*1.1+uStormTime*1.6+aSeed.w*31.)*(.32+.45*gw)+swirlLift;
  float spPh=fract(aSeed.y+uT*1.15+.95*uStormTime);
  float ySpray=uBase+.05+sin(spPh*3.14159265)*(.12+.23*uStorm)*(1.-shelter*.7);
  float y=mix(yAir,ySpray,isSpray);

  // Sample after swirl displacement. Keep airborne debris over the roof,
  // suppress floor spray under it and soften streaks in its wind shadow.
  vec3 center=vec3(xz.x,y,xz.y);
  float cover=airCover(center,uBase);
  float lee=0.;
  if(uRoofRegion.z>0. && cover<1.){
    for(int j=1;j<=3;j++){
      float d=float(j)*.85;
      float h=roofHeight(xz-uWindDir*d);
      lee+=smoothstep(.0,1.8,h-y-d*.32)/3.;
    }
  }
  localWind*=1.-.65*lee;
  shelter=max(shelter,lee*.8);

  // Tumbling spin + 3D-like flip foreshortening + wind streaking along projected velocity
  vRot=(uT*(1.4+3.6*fract(aSeed.w*19.1))+uStormTime*4.2)*mix(1.,.35,isSpore)+aSeed.x*6.283;
  vTumble=cos(uT*(2.6+4.8*fract(aSeed.w*31.7))+uStormTime*4.8+aSeed.z*12.5);
  float streak=clamp(uStreak*(.45+.85*gw)*(1.-shelter*.8),0.,1.);
  vStreak=mix(streak,streak*.42,isSpray);

  // Size by debris kind (world units)
  float sz=.42; // leaf
  sz=mix(sz,.46,step(.5,kind)*step(kind,1.5)); // grass blade
  sz=mix(sz,.29,step(1.5,kind)*step(kind,2.5)); // petal
  sz=mix(sz,.58,isPaper);                        // paper scrap
  sz=mix(sz,.52,isTwig);                         // twig
  sz=mix(sz,.20,isSpore);                        // spore
  sz=mix(sz,.36,step(5.5,kind)*step(kind,6.5)); // dust
  sz=mix(sz,.27,isSpray);                        // puddle spray
  sz*=(.76+.52*fract(aSeed.w*53.3))*(uPersp>.5?.78:1.);

  // Camera-facing quad stretched along screen-projected wind velocity for crisp storm streaking
  vec3 vel3=vec3(uWindDir.x*localWind+swirlVec.x,-(.35+.5*uRain),uWindDir.y*localWind+swirlVec.y);
  vec2 velScr=vec2(dot(vel3,uCamR),dot(vel3,uCamU));
  float vLen=length(velScr);
  vec2 sAxis=vLen>.001?velScr/vLen:vec2(1.,0.);
  vec2 pAxis=vec2(-sAxis.y,sAxis.x);
  float stretch=1.+vStreak*mix(1.15,2.2,isSpray+step(5.5,kind)*step(kind,6.5))*(1.-isPaper*.55);
  float pinch=1.-vStreak*.24;
  vec2 localQ=(uv-.5)*sz;
  vec2 qRot=sAxis*(localQ.x*stretch)+pAxis*(localQ.y*pinch);
  vec3 p=vec3(xz.x,y,xz.y)+uCamR*qRot.x+uCamU*qRot.y;

  // Alpha: fades smoothly at wrap edges, camera clip, and spore rain-hush
  float sporeFade=mix(1.,1.-uRain*.82,isSpore);
  float windVis=mix(smoothstep(.25,1.2,localWind+.25+uStorm*.8),1.,isSpore);
  float sprayVis=mix(1.,sin(spPh*3.14159265)*smoothstep(.23,.65,uWet)*.52,isSpray);
  float edgeD=max(abs(xz.x-centerW.x)/(span.x*.5),abs(xz.y-centerW.y)/(span.y*.5));
  float edgeFade=1.-smoothstep(.76,1.,edgeD);
  float camFade=uPersp>.5?smoothstep(2.4,5.8,length(p-cameraPosition))*(1.-smoothstep(24.,42.,length(p-cameraPosition))):1.;
  vA=(.52+.44*min(1.,uStorm*.75+localWind*.22))*sporeFade*windVis*sprayVis*edgeFade*camFade*(1.-shelter*.45);
  vA*=(1.-cover)*(1.-lee*mix(.42,.88,isSpray));
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;

const DEB_F = `
uniform vec3 uAmb;
uniform float uFlash;
varying vec2 vUv;
varying float vKind,vRot,vTumble,vStreak,vA,vShade;
varying vec3 vCol;
void main(){
  if(vA<.015) discard;
  vec2 p=(vUv-.5)*2.;
  float cs=cos(vRot),sn=sin(vRot);
  vec2 r=vec2(p.x*cs-p.y*sn,p.x*sn+p.y*cs);
  float flip=max(.26,abs(vTumble));
  float shape=0.;
  float outline=0.;
  vec3 col=vCol;

  if(vKind<.5){
    // 0: Leaf — pointed almond silhouette with midrib + dark HD-2D outline
    vec2 q=vec2(r.x,r.y/flip);
    float taper=max(.08,1.-q.x*q.x*.92);
    float d=max(abs(q.x),abs(q.y)/(taper*.56));
    shape=1.-smoothstep(.72,.96,d);
    outline=smoothstep(.60,.82,d)*shape;
    float rib=1.-smoothstep(0.,.11,abs(q.y));
    col=mix(col*(.85+.3*step(0.,q.y)),col*.62,rib*.45);
  } else if(vKind<1.5){
    // 1: Grass blade — slender curved tapered blade
    float curve=r.x*r.x*.28;
    float w=.18*(1.-smoothstep(-.8,.95,r.x));
    float d=abs(r.y-curve)/max(.05,w);
    shape=(1.-smoothstep(.65,1.,d))*step(abs(r.x),.96);
    outline=smoothstep(.55,.85,d)*shape;
    col=mix(col*.75,col*1.25,r.x*.5+.5);
  } else if(vKind<2.5){
    // 2: Petal — delicate notched teardrop
    vec2 q=vec2(r.x,r.y/flip);
    float d=length(vec2(q.x*1.15,q.y*1.45-abs(q.x)*.28));
    shape=1.-smoothstep(.62,.92,d);
    outline=smoothstep(.55,.80,d)*shape*.6;
    col=mix(col*1.12,vec3(.92,.88,.82),.22);
  } else if(vKind<3.5){
    // 3: Paper scrap — tumbling torn rectangle with printed lines & dark edge
    vec2 q=vec2(r.x,r.y/max(.22,flip));
    float tear=sin(q.y*9.)*.05;
    float bx=max(abs(q.x+tear)-.72,abs(q.y)-.52);
    shape=1.-smoothstep(0.,.12,bx);
    outline=smoothstep(-.12,.04,bx)*shape;
    float lines=step(.55,fract(q.y*5.5))*step(abs(q.x),.52);
    col=mix(mix(col,vec3(.82,.80,.74),.45),col*.55,lines*.32);
  } else if(vKind<4.5){
    // 4: Twig — woody stick with tiny side fork
    float mainS=abs(r.y+r.x*.12)/.11;
    float forkS=abs((r.y-.22)-(r.x-.18)*.75)/.09+step(r.x,.05)*4.+step(.68,r.x)*4.;
    float d=min(mainS,forkS);
    shape=(1.-smoothstep(.65,1.,d))*step(abs(r.x),.92);
    outline=smoothstep(.55,.85,d)*shape;
    col=mix(col*.65,vec3(.30,.23,.16),.45);
  } else if(vKind<5.5){
    // 5: Forest spore — soft glowing mote
    float d=length(p);
    shape=1.-smoothstep(.15,.95,d);
    col=mix(col,vec3(.80,.90,.82),.45);
  } else if(vKind<6.5){
    // 6: Dust streak — fast wind-sheared grit
    float d=length(vec2(p.x*.55,p.y*2.4));
    shape=1.-smoothstep(.35,1.,d);
    col=mix(col,vec3(.58,.56,.52),.35);
  } else {
    // 7: Puddle spray — glistening wind-whipped water droplet/mist streak
    float d=length(vec2(p.x*.84,p.y*1.65));
    float core=1.-smoothstep(.12,.68,d);
    float mist=1.-smoothstep(.35,1.,d);
    shape=max(core,mist*.55);
    col=vec3(.52,.62,.69)+vec3(.12,.14,.18)*uFlash;
  }

  if(shape<.02) discard;
  vec3 lit=col*(uAmb*1.28+vec3(.28,.32,.40)*uFlash);
  // Crisp dark pixel-art outline on solid debris so it reads cleanly against bright/mid scenes
  lit=mix(lit,lit*.24,outline*.78);
  gl_FragColor=vec4(lit,min(1.,shape*vA));
}`;

// Horizontal travel per unit of fall. Light winds leave the drops upright.
function rainSlant(speed, storm = 0) {
  const response = Math.min(1, Math.max(0, (speed - .35) / .85));
  return response * (.055 + .095 * speed + .065 * storm);
}

// Rain profile localized to the experiment. The finite physical cap means
// far drops remain slender; only the close/mid-range become reliably visible.
export function experimentalRainReadability(map, perspective, rain, daylight = 1, black = 0) {
  const local = map === 6 || map === 7;
  const r = Math.max(0,Math.min(1,rain||0));
  const d = Math.max(0,Math.min(1,daylight??1));
  const b = Math.max(0,Math.min(1,black||0));
  if(!local) return {pixels:0,alpha:1,splashAlpha:1,wetFloor:0,len:1};
  return {pixels:(perspective?1.18:1.42)*(1-.5*b),
    alpha:1+(.09+.15*r)*(.56+.44*d)*(1-b),
    splashAlpha:1+.27*r*(.65+.35*d),
    wetFloor:r*.50,len:1-(perspective?.20:.37)*(1-b)+.09*r*(1-b)};
}

// ctx: { T, sc, FXK }
export function createWeather({ T, sc, FXK, search = globalThis.location?.search || '' }) {
  const H = 22, UPH = .8165;
  const dir = new T.Vector3(), camRight = new T.Vector3(Math.SQRT1_2, 0, -Math.SQRT1_2);
  const camUp = new T.Vector3(-0.408248, 0.816497, -0.408248);
  const oil = new T.Color(0x6e5c82), ink = new T.Color(0x0b0912);
  const forced = (search.match(/[?&]weather=(\w+)/) || [])[1];
  let name = S[forced] ? forced : initialWeather();
  let stellar = false;
  let hold = !!S[forced], timer = weatherHold(name, stellar);
  const s0 = S[name];
  const prevailing = Math.random() * Math.PI * 2;
  const W = {
    name, label: s0.label, fogT: s0.fogT.slice(), amb: s0.amb.slice(),
    wet: hold ? s0.wet : 0, windNow: s0.wind, wdx: 1, wdz: 0, scatter: 0, flash: 0, flashExterior: 0, wa: 1,
    air: { ...AIR },
    set(n, h) { if (!S[n]) return false; stellar = false; name = n; W.name = n; W.label = S[n].label; hold = !!h; timer = weatherHold(n); return true; }
  };
  for (const k of NUM) W[k] = s0[k];
  let rainEvent=rainOnsetState(null,s0.rain>.028);
  W.takeRainOnsetCue=(context,play)=>takeRainOnsetCue(rainEvent,{...context,rain:W.rain,black:W.black},play);
  const opts = { rain: true, density: 1, flashes: true, sway: true };
  W.setOpts = o => { if (o) Object.assign(opts, o); };
  W.save = () => ({ name, moisture:moisture.save(), ...(stellar ? {stellar:true} : {}), timer: +timer.toFixed(1), wet: +W.wet.toFixed(3), rain:+W.rain.toFixed(4), rainEvent:{...rainEvent} });
  W.load = d => {
    if (!d || typeof d !== 'object' || !S[d.name] || forced) return false;
    moisture.load(d.moisture);
    stellar = d.stellar === true && d.name === 'clear';
    name = d.name; W.name = name; W.label = S[name].label; hold = false;
    timer = Number.isFinite(d.timer) ? Math.max(5, Math.min(300, d.timer)) : weatherHold(name, stellar);
    const t = S[name]; for (const k of NUM) W[k] = t[k];
    rainEvent=rainOnsetState(d.rainEvent,t.rain>.028);
    if(d.rainEvent&&Number.isFinite(d.rain))W.rain=Math.max(0,Math.min(1,d.rain));
    for (let i = 0; i < 3; i++) { W.fogT[i] = t.fogT[i]; W.amb[i] = t.amb[i]; }
    W.wet = Number.isFinite(d.wet) ? Math.max(0, Math.min(1, d.wet)) : t.wet; return true;
  };

  const lampPos = Array.from({ length: NLAMP }, () => new T.Vector3(1e5, -99, 1e5));
  const lampCol = Array.from({ length: NLAMP }, () => new T.Vector3(0, 0, 0));

  // ---- lightning ----
  let nextBolt = 6 + Math.random() * 8, boltAt = -99, pulses = [], clockT = 0;
  function strike(t, near) {
    boltAt = t; pulses = [];
    const n = near ? 2 + (Math.random() * 3 | 0) : 1 + (Math.random() * 2 | 0); let at = 0;
    for (let i = 0; i < n; i++) { pulses.push({ at, a: near ? .6 + Math.random() * .4 : .16 + Math.random() * .16 }); at += .08 + Math.random() * .16; }
    const dist = near ? Math.random() * .35 : .55 + Math.random() * .45;
    W.lastBolt = { near, dist, delay: (.08 + dist * 1.65) / .343 };
    thunder(W.lastBolt.delay, dist);
  }
  W.strike = (near = true) => strike(clockT, near);

  // ---- instanced raindrop ribbon quads + ground splashes + windborne debris ----
  const drops = FXK.rn > 0 ? (() => {
    const n = FXK.rn, base = new T.PlaneGeometry(1, 1);
    const g = new T.InstancedBufferGeometry();
    g.index = base.index;
    g.attributes.position = base.attributes.position;
    g.attributes.uv = base.attributes.uv;
    g.instanceCount = n;
    const seed = new Float32Array(n * 4);
    for (let i = 0; i < n * 4; i++) seed[i] = Math.random();
    g.setAttribute('aSeed', new T.InstancedBufferAttribute(seed, 4));
    const u = {
      uT: { value: 0 }, uFall: { value: 26.5 }, uLen: { value: 1.55 }, uH: { value: H }, uDens: { value: 0 }, uAlpha: { value: .65 },
      uPersp: { value: 0 }, uBase: { value: 0 }, uCamR: { value: camRight }, uReadPixels: { value:0 }, uRainPPU:{value:40},
      uWind: { value: new T.Vector2() }, uWindDir: { value: new T.Vector2(1, 0) },
      uGustOrigin: windUniforms.uGustOrigin, uGustPhase: { value: 0 }, uGustEnv: { value: 0.25 }, uStorm: { value: 0 },
      uC: { value: new T.Vector2() }, uW: { value: new T.Vector2(60, 60) },
      uColor: { value: new T.Color(0xb4cae0) }, uLamp: { value: lampPos }, uLCol: { value: lampCol }
    };
    const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: {...u,...roofUniforms,...receiverUniforms}, vertexShader: DROP_V, fragmentShader: DROP_F, transparent: true, depthWrite: false, side: T.DoubleSide }));
    m.frustumCulled = false; m.visible = false; m.renderOrder = 10; sc.add(m);
    return { m, g, u, maxN: n };
  })() : null;

  const blk = FXK.rn > 0 ? (() => {
    const n = Math.round(FXK.rn * 1.4), seed = new Float32Array(n * 4);
    for (let i = 0; i < n * 4; i++) seed[i] = Math.random();
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('aSeed', new T.BufferAttribute(seed, 4));
    const u = { uT: { value: 0 }, uH: { value: H * UPH }, uDens: { value: 0 }, uAlpha: { value: 1 }, uPersp: { value: 0 }, uBase: { value: 0 },
      uPPU: { value: 40 }, uWind: { value: new T.Vector2() }, uC: { value: new T.Vector2() }, uW: { value: new T.Vector2(60, 60) } };
    const m = new T.Points(g, new T.ShaderMaterial({ uniforms: {...u,...roofUniforms,...receiverUniforms}, vertexShader: BLK_V, fragmentShader: BLK_F, transparent: true, depthWrite: false }));
    m.frustumCulled = false; m.visible = false; m.renderOrder = 11; sc.add(m);
    return { m, u };
  })() : null;

  const splash = FXK.sp > 0 ? (() => {
    const n = FXK.sp, pos = new Float32Array(n * 3), seed = new Float32Array(n * 4);
    for (let i = 0; i < n * 4; i++) seed[i] = Math.random();
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new T.BufferAttribute(seed, 4));
    const u = { uT: { value: 0 }, uPPU: { value: 40 }, uDens: { value: 0 }, uAlpha: { value: .58 }, uSize: { value: 1.38 },
      uPersp: { value: 0 }, uBase: { value: 0 }, uWind: {value:new T.Vector2()}, uSquash: { value: .577 }, uBlack: { value: 0 }, uClip: { value: new T.Vector4() },
      uC: { value: new T.Vector2() }, uW: { value: new T.Vector2(60, 40) }, uColor: { value: new T.Color(0xc0d6e8) },
      uLamp: { value: lampPos }, uLCol: { value: lampCol } };
    const m = new T.Points(g, new T.ShaderMaterial({ uniforms: {...u,...roofUniforms,...receiverUniforms}, vertexShader: SPL_V, fragmentShader: SPL_F, transparent: true, depthWrite: false }));
    m.frustumCulled = false; m.visible = false; m.renderOrder = 9; sc.add(m);
    return { m, u };
  })() : null;

  const debris = FXK.ff > 0 ? (() => {
    const n = MAX_DEBRIS;
    const base = new T.PlaneGeometry(1, 1);
    const g = new T.InstancedBufferGeometry();
    g.index = base.index;
    g.attributes.position = base.attributes.position;
    g.attributes.uv = base.attributes.uv;
    g.instanceCount = 0;
    const seed = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      seed[i * 4] = Math.random();
      seed[i * 4 + 1] = Math.random();
      seed[i * 4 + 2] = Math.random();
      // Each quality tier draws a prefix of this pool. A monotonic seed
      // would turn the entire low-tier prefix into ground spray.
      seed[i * 4 + 3] = ((i + 0.5) * 0.61803398875) % 1;
    }
    g.setAttribute('aSeed', new T.InstancedBufferAttribute(seed, 4));
    const defTrees = Array.from({ length: NTREE_SWIRL }, () => new T.Vector4(1e5, 1e5, 0, 0));
    const defShelters = Array.from({ length: NSHELTER }, () => new T.Vector4(1e5, 1e5, 1e5, 1e5));
    const defShelterF = new Float32Array(NSHELTER);
    const u = {
      uT: { value: 0 }, uStormTime: { value: 0 }, uWindS: { value: 1 }, uRain: { value: 0 }, uWet: { value: 0 },
      uStreak: { value: 0 }, uSprayFrac: { value: 0 }, uPersp: { value: 0 }, uBase: { value: 0 },
      uWindDir: { value: new T.Vector2(1, 0) }, uGustOrigin: windUniforms.uGustOrigin, uGustPhase: { value: 0 }, uGustEnv: { value: 0.25 }, uStorm: { value: 0 },
      uDrift: { value: new T.Vector2(0, 0) }, uC: { value: new T.Vector2() }, uW: { value: new T.Vector2(54, 48) },
      uCamR: { value: camRight }, uCamU: { value: camUp },
      uKinds: { value: new T.Vector4(0, 1, 4, 3) },
      uTint0: { value: new T.Vector3(.34, .28, .20) },
      uTint1: { value: new T.Vector3(.28, .34, .22) },
      uTint2: { value: new T.Vector3(.58, .56, .50) },
      uTrees: { value: defTrees },
      uShelters: { value: defShelters },
      uShelterF: { value: defShelterF },
      uAmb: { value: new T.Vector3(1, 1, 1) },
      uFlash: { value: 0 },
    };
    const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: {...u,...roofUniforms,uSiteBounds:groundUniforms.uSiteBounds,uRoofMask:groundUniforms.uRoofMask}, vertexShader: DEB_V, fragmentShader: DEB_F, transparent: true, depthWrite: false, side: T.DoubleSide }));
    m.frustumCulled = false; m.visible = false; m.renderOrder = 8; sc.add(m);
    return { m, g, u, maxN: n };
  })() : null;

  let stormSynced = false;
  W.stormHooks = {
    get maxDebris() { return debris ? debris.maxN : 0; },
    get activeDebris() { return debris ? debris.g.instanceCount : 0; },
    sync(p) {
      stormSynced = true;
      const pc = p.persp;
      // Sync rain ribbons & splashes with ENV.wind, traveling gust front, and quality tier 0 (30% cap)
      if (drops && drops.m.visible) {
        const u = drops.u;
        const slant = rainSlant(p.windSpeed, p.storm);
        u.uWind.value.set(-p.windDirX * slant, -p.windDirZ * slant);
        u.uWindDir.value.set(p.windDirX, p.windDirZ);
        u.uGustPhase.value = p.gustPhase;
        u.uGustEnv.value = p.gustEnv;
        u.uStorm.value = p.storm;
        if (p.tierScale <= 0.35) {
          drops.g.instanceCount = Math.max(1, Math.round(drops.maxN * p.tierScale));
        } else {
          drops.g.instanceCount = drops.maxN;
        }
      }
      if (blk && blk.m.visible) {
        const slant = rainSlant(p.windSpeed);
        blk.u.uWind.value.set(-p.windDirX * slant, -p.windDirZ * slant);
        if (p.tierScale <= 0.35) blk.u.uDens.value *= p.tierScale;
      }
      if (splash && splash.m.visible) {
        const slant = rainSlant(p.windSpeed, splash.u.uBlack.value ? 0 : p.storm);
        splash.u.uWind.value.set(-p.windDirX * slant, -p.windDirZ * slant);
        if (p.tierScale <= 0.35) splash.u.uDens.value *= p.tierScale;
      }
      // Sync extended windborne debris pool (zero per-frame allocations)
      if (debris) {
        const count = Math.min(debris.maxN, Math.max(0, p.activeCount | 0));
        debris.g.instanceCount = count;
        debris.m.visible = p.out && count > 0;
        if (debris.m.visible) {
          const u = debris.u;
          u.uT.value += p.dt;
          u.uStormTime.value += p.storm * p.dt;
          u.uWindS.value = p.windSpeed;
          u.uRain.value = p.rain;
          u.uWet.value = p.wet;
          u.uStreak.value = p.streak;
          u.uSprayFrac.value = p.sprayFrac;
          u.uPersp.value = pc ? 1 : 0;
          u.uBase.value = p.baseY;
          u.uWindDir.value.set(p.windDirX, p.windDirZ);
          u.uGustPhase.value = p.gustPhase;
          u.uGustEnv.value = p.gustEnv;
          u.uStorm.value = p.storm;
          u.uDrift.value.x += p.windDirX * p.speedMul * p.dt * 2.2;
          u.uDrift.value.y += p.windDirZ * p.speedMul * p.dt * 2.2;
          if (pc && pc.cam) {
            pc.cam.getWorldDirection(dir);
            const l = Math.hypot(dir.x, dir.z) || 1;
            u.uC.value.set(pc.cam.position.x + dir.x / l * 15, pc.cam.position.z + dir.z / l * 15);
            u.uW.value.set(38, 38);
          } else {
            u.uC.value.set(p.cx, p.cz);
            u.uW.value.set(Math.max(46, 2 * p.hw + 8), Math.max(46, 2 * p.hh + 14));
          }
          u.uCamR.value.copy(p.camR);
          u.uCamU.value.copy(p.camU);
          u.uKinds.value.copy(p.kinds);
          u.uTint0.value.copy(p.tints[0]);
          u.uTint1.value.copy(p.tints[1]);
          u.uTint2.value.copy(p.tints[2]);
          u.uTrees.value = p.trees;
          u.uShelters.value = p.shelterBoxes;
          u.uShelterF.value = p.shelterFactors;
          u.uAmb.value.set(p.ambR, p.ambG, p.ambB);
          u.uFlash.value = p.flash;
        }
      }
    }
  };

  W.fxMeshes = [drops?.m, blk?.m, splash?.m, debris?.m].filter(Boolean);

  // ---- sound: delegates rain & wall-filtered thunder to src/env/ambience.js (smooth fallback if standalone) ----
  let A = null, ambSink = null;
  W.audio = (AC, dest, ambience = null) => {
    if (ambience && typeof ambience.triggerThunder === 'function') { ambSink = ambience; return; }
    try {
      const nb = AC.createBuffer(1, AC.sampleRate * 3, AC.sampleRate), d = nb.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const mk = (type, f, Q) => {
        const s = AC.createBufferSource(); s.buffer = nb; s.loop = true;
        const fl = AC.createBiquadFilter(); fl.type = type; fl.frequency.value = f; if (Q) fl.Q.value = Q;
        const g = AC.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(dest); s.start(0, Math.random() * 2);
        return { g, fl };
      };
      A = { AC, dest, nb, hiss: mk('highpass', 2600), body: mk('bandpass', 900, .6), low: mk('lowpass', 260) };
    } catch (e) { console.warn('weather audio', e); }
  };
  function thunder(delay, dist) {
    if (ambSink) { ambSink.triggerThunder(delay, dist); return; }
    if (!A) return;
    try {
      const AC = A.AC, t0 = AC.currentTime + delay;
      let out = A.dest;
      if (AC.createStereoPanner) { const p = AC.createStereoPanner(); p.pan.value = (Math.random() * 2 - 1) * (.35 + .4 * dist); p.connect(A.dest); out = p; }
      const burst = (at, peak, f0, f1, len, rise) => {
        const s = AC.createBufferSource(); s.buffer = A.nb; s.loop = true; s.playbackRate.value = .6 + Math.random() * .6;
        const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(f0, at); lp.frequency.exponentialRampToValueAtTime(f1, at + len);
        const g = AC.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(peak, at + rise); g.gain.exponentialRampToValueAtTime(.001, at + len);
        s.connect(lp); lp.connect(g); g.connect(out); s.start(at, Math.random() * 2); s.stop(at + len + .1);
      };
      const near = 1 - dist;
      if (dist < .35) burst(t0, .5 * near, 3800, 500, .6, .012);
      burst(t0, .18 + .5 * near, 200 + 800 * near, 55, 3 + 2.5 * Math.random(), .08 + .7 * dist);
      const rolls = 1 + (Math.random() * 3 | 0);
      for (let i = 0; i < rolls; i++) burst(t0 + .4 + i * (.5 + Math.random() * .7), (.12 + .22 * near) * Math.random() + .05, 140 + 200 * near, 45, 1.6 + Math.random() * 2, .25);
    } catch (e) { /* audio is optional */ }
  }

  W.update = (dt, t, ctx) => {
    if (dt>0&&!hold) {
      timer -= dt;
      if (timer <= 0) {
        stellar = clearsToStars(name, ctx.sunY);
        name = stellar ? 'clear' : nextWeather(name);
        W.name = name; W.label = S[name].label; timer = weatherHold(name, stellar);
      }
    }
    const T0 = S[name], k = 1 - Math.exp(-dt / 5);
    stepRainOnset(rainEvent,dt,{rain:W.rain,targetRain:T0.rain,black:W.black,targetBlack:T0.black||0});
    for (const p of NUM) W[p] += (T0[p] - W[p]) * k;
    if(T0.rain>0)W.rain=Math.min(W.rain,rainOnsetCap(rainEvent));
    for (let i = 0; i < 3; i++) { W.fogT[i] += (T0.fogT[i] - W.fogT[i]) * k; W.amb[i] += (T0.amb[i] - W.amb[i]) * k; }
    W.wet += (T0.wet - W.wet) * (1 - Math.exp(-dt * (T0.wet > W.wet ? 1 / 45 : 1 / 150)));
    W.starlight = stellar ? clearingStrength(timer, W.rain, W.cloud, ctx.sunY ?? 1) : 0;
    // wind: organic multi-harmonic gusts + slow directional veer
    const gust = .74 + .24 * Math.sin(t * .37) + .17 * Math.sin(t * .91 + 1.3) + .11 * Math.sin(t * 2.3) + .08 * Math.max(0, Math.sin(t * .19 + .7)) ** 3 * 2.2;
    W.windNow = Math.max(.15, W.wind * gust);
    // Broad shifts over minutes, with smaller variations between gusts.
    const bearing = prevailing + 2.25 * Math.sin(t * .027)
      + .39 * Math.sin(t * .071) + .07 * Math.sin(t * .41);
    W.wdx = Math.cos(bearing);
    W.wdz = Math.sin(bearing);
    W.wa = .55 + .45 * Math.min(2.2, W.windNow);
    W.scatter = Math.max(0, Math.min(1.25, (W.fogM - 1) * 1.35 + W.rain * .6));

    // Lightning uses the same bounded simulation clock as the weather
    // state, so a slow render or tab pause cannot skip an entire strike.
    clockT += Math.max(0,Math.min(.10,Number.isFinite(dt)?dt:0));
    if (T0.bolt && W.rain > .55) { nextBolt -= dt * T0.bolt; if (nextBolt <= 0) { strike(clockT, T0.bolt >= 1 && Math.random() < .33); nextBolt = 8 + Math.random() * 22; } }
    let fl = 0; const age = clockT - boltAt;
    if (age < 2.5) for (const p of pulses) { const d = age - p.at; if (d >= 0) fl += p.a * Math.min(1, d / .025) * (.8 * Math.exp(-d / .09) + .2 * Math.exp(-d / .5)); }
    // Keep the physical sky strike intact. Existing weather consumers keep
    // their attenuated indoor value; architectural apertures use the exterior
    // source once, rather than guessing it by amplifying the indoor signal.
    W.flashExterior = opts.flashes ? Math.min(1, fl) : 0;
    W.flash = W.flashExterior * (ctx.out ? 1 : .25);

    const to = ctx.air || AIR, ka = 1 - Math.exp(-dt / .8);
    for (const p in AIR) W.air[p] += ((to[p] ?? AIR[p]) - W.air[p]) * ka;

    // Update closest active lamps around camera for raindrop & splash light scattering
    const power=l=>l.renderI??((l.I??1)*(l.dyn?(l.cur??0):(l.fm??1))*(ctx.lampFactor??1));
    const L = ctx.out&&W.rain>.001?(ctx.lamps||[]).filter(l=>l.cc&&power(l)>.001):[];
    const nearL = L.length <= NLAMP ? L : L.slice().sort((a, b) => ((a.x - ctx.cx) ** 2 + (a.z - ctx.cz) ** 2) - ((b.x - ctx.cx) ** 2 + (b.z - ctx.cz) ** 2));
    for (let i = 0; i < NLAMP; i++) {
      const l = nearL[i];
      if (l && l.cc) {
        const mul = power(l)*.92;
        lampPos[i].set(l.x, l.y ?? 2.5, l.z);
        lampCol[i].set(l.cc[0] * mul, l.cc[1] * mul, l.cc[2] * mul);
      } else {
        lampPos[i].set(1e5, -99, 1e5);
        lampCol[i].set(0, 0, 0);
      }
    }

    const swell = 1 + .14 * Math.sin(t * .17) + .08 * Math.sin(t * .47 + 2);
    const densOpt = Math.max(0, Math.min(1, opts.density));
    const rn = ctx.out && opts.rain ? W.rain * swell * densOpt : 0, on = rn > (rainEvent.normal&&rainEvent.age<6.5?.008:.03), pc = ctx.persp;
    let cu = (ctx.cx - ctx.cz) * .7071, cv = -(ctx.cx + ctx.cz) * .4082;
    if (pc) {
      pc.cam.getWorldDirection(dir); const l = Math.hypot(dir.x, dir.z) || 1;
      cu = pc.cam.position.x + dir.x / l * 17; cv = pc.cam.position.z + dir.z / l * 17;
      camRight.setFromMatrixColumn(pc.cam.matrixWorld, 0);
    } else {
      camRight.set(Math.SQRT1_2, 0, -Math.SQRT1_2);
    }
    const slant = rainSlant(opts.sway ? W.windNow : 0);
    const readable=experimentalRainReadability(ctx.map,!!pc,rn,ctx.daylight,W.black);
    if (drops) {
      drops.m.visible = on;
      if (on) {
        const u = drops.u, h = pc ? H : H * UPH;
        u.uT.value = t % 997; u.uH.value = h; u.uDens.value = Math.min(1, rn * 1.22);
        u.uAlpha.value = (pc ? .68 : .86) * (.48 + .52 * rn) * (1 + W.flash * .55)*readable.alpha;
        if(readable.pixels>0)u.uAlpha.value=Math.min(1,u.uAlpha.value);
        u.uReadPixels.value=readable.pixels;u.uRainPPU.value=pc?pc.ppu:ctx.ppu;
        u.uColor.value.setHex(readable.pixels>0?0xaabdd0:0xbfd4ea).lerp(oil, W.black);
        u.uWind.value.set(-W.wdx * slant, -W.wdz * slant); u.uLen.value = (1.85 + .95 * rn) * (pc ? .65 : 1)*readable.len;
        u.uPersp.value = pc ? 1 : 0; u.uBase.value = pc ? pc.cam.position.y - 12 : 0;
        u.uC.value.set(cu, pc ? cv : cv - h * .5);
        if (pc) u.uW.value.set(34, 34); else u.uW.value.set(2 * ctx.hw + 6, 2 * ctx.hh + h + 6);
        u.uAlpha.value *= 1 - .85 * W.black;
      }
    }
    if (blk) {
      blk.m.visible = on && W.black > .02;
      if (blk.m.visible) {
        const u = blk.u, h = pc ? H : H * UPH;
        u.uT.value = t % 997; u.uDens.value = Math.min(1, rn * (.85 + .2 * Math.sin(t * .53))); u.uAlpha.value = Math.min(1, W.black * 1.4);
        u.uWind.value.set(-W.wdx * slant, -W.wdz * slant); u.uH.value = h;
        u.uPersp.value = pc ? 1 : 0; u.uBase.value = pc ? pc.cam.position.y - 12 : 0;
        u.uPPU.value = pc ? pc.ppu : ctx.ppu;
        u.uC.value.set(cu, pc ? cv : cv - h * .5);
        if (pc) u.uW.value.set(30, 30); else u.uW.value.set(2 * ctx.hw + 6, 2 * ctx.hh + h + 6);
      }
    }
    if (splash) {
      const surfaceWet=Math.max(W.wet,readable.wetFloor);
      splash.m.visible = on && surfaceWet > .18 && !(pc && !pc.ground);
      if (splash.m.visible) {
        const u = splash.u, c = pc && to.splash;
        u.uT.value = t % 997; u.uDens.value = Math.min(1, rn * 1.12); u.uAlpha.value = Math.min(1,(pc ? .44 : .52)*Math.min(1,surfaceWet)*readable.splashAlpha);
        u.uColor.value.setHex(0xc4daf0).lerp(ink, W.black); u.uBlack.value = W.black; u.uAlpha.value = Math.min(1, u.uAlpha.value * (1 + W.black));
        u.uPersp.value = pc ? 1 : 0; u.uPPU.value = pc ? pc.ppu : ctx.ppu; u.uSquash.value = pc ? .34 : .577;
        u.uSize.value = pc ? .48 : 1.04; u.uC.value.set(cu, cv);
        if (c) u.uClip.value.set(c[0], c[1], c[2], c[3]); else u.uClip.value.set(-1e9, -1e9, 1e9, 1e9);
        if (pc) u.uW.value.set(26, 26); else u.uW.value.set(2 * ctx.hw + 4, 2 * ctx.hh + 4);
      }
    }
    if (debris && !stormSynced) {
      const showDeb = ctx.out && opts.sway !== false && densOpt > .05 && !(pc && !pc.ground);
      debris.m.visible = showDeb;
      if (showDeb) {
        const u = debris.u, effW = W.windNow * W.air.wind;
        debris.g.instanceCount = Math.min(debris.maxN, Math.round(96 * densOpt));
        u.uT.value = t % 997; u.uWindS.value = effW; u.uRain.value = W.rain; u.uWet.value = W.wet;
        u.uPersp.value = pc ? 1 : 0; u.uWindDir.value.set(W.wdx, W.wdz);
        u.uDrift.value.x += W.wdx * (.45 + 1.15 * effW) * dt;
        u.uDrift.value.y += W.wdz * (.45 + 1.15 * effW) * dt;
        u.uC.value.set(pc ? cu : ctx.cx, pc ? cv : ctx.cz);
        u.uAmb.value.set(W.amb[0] + W.flash * .4, W.amb[1] + W.flash * .42, W.amb[2] + W.flash * .5);
      } else {
        debris.g.instanceCount = 0;
      }
    }

    if (A && !ambSink) {
      const now = A.AC.currentTime;
      const m = W.air, r = W.rain * (ctx.out ? m.shelter : .22), mix = k => ctx.out ? m[k] : 1;
      A.hiss.g.gain.setTargetAtTime(.045 * r * mix('hiss'), now, .08);
      A.body.g.gain.setTargetAtTime(.05 * r * mix('patter'), now, .08);
      A.low.g.gain.setTargetAtTime(.07 * r * r * mix('roar'), now, .08);
      A.hiss.fl.frequency.setTargetAtTime(ctx.out ? 2600 : 700, now, .12);
    }
  };
  return W;
}
