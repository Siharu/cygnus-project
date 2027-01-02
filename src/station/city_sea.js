import {WRONG_SKY,skyState} from './tide/sky.js';
import { buildDistantShip } from './city_distant_ship.js';
import { CITY_SEA_Y } from './aquatic_motion.js';
import { ENV, setCloudDensityFn } from '../env/env.js';
import { CLOUD_PARAMS, CLOUD_FIELD_GLSL, cloudDensity, octavesForTier } from '../env/cloud_field.js';
import { rotateDomeDir } from './day_night.js';
import { createWaterMotion,WATER_MOTION_GLSL } from './water_motion.js';
import { createOceanUniforms,OCEAN_SURFACE_GLSL } from './ocean_surface.js';
import { CITY_PIER_INLAND_METERS } from './city_shore_contact.js';

let gameClock;
export function bindGameSky(tod) {
  gameClock = tod;
  // Integrate drift once (ENV.cloud.offset) so gusts never jump the field
  // by multiplying a changing wind speed by the entire session's elapsed time.
  setCloudDensityFn((u, v) => {
    const c = ENV.cloud;
    return cloudDensity(u - c.offsetX, v - c.offsetZ, 0, c.coverage, 1, 0, 0, octavesForTier(ENV.quality.tier));
  });
}

// ===== DRIFTER — SHARED ATMOSPHERIC SKY, MOON PHASES & OCEAN =====
// One sky shader used by City Sea, Overlook, Meadow, Rain Road, Embankment and Title.
// Driven continuously by sun elevation (uSun.y), moon direction/phase (uMoonDir, uMoonPhase, uMoonLight),
// weather cloud/rain occlusion and black-rain override.
export const SKY_GLSL = `
uniform float uDay,uTwil,uMoonPhase,uMoonLight,uBlack,uStarAngle;
uniform vec3 uSun,uMoonDir;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.3;a*=.5;}return s;}
vec3 skyCol(vec3 d,vec3 fog,float rain,float t){
 vec3 v=normalize(d);
 float y=max(v.y,0.);
 vec3 sDir=normalize(uSun),mDir=normalize(uMoonDir);
 float se=sDir.y;
 float dayK=smoothstep(-.02,.30,se);
 float lowK=smoothstep(-.10,.03,se)*(1.-smoothstep(.08,.34,se));
 float blueK=smoothstep(-.16,-.06,se)*(1.-smoothstep(-.025,.05,se));
 float goldK=smoothstep(.00,.11,se)*(1.-smoothstep(.20,.44,se));
 float nightK=1.-smoothstep(-.14,.02,se);
 vec2 sHz=normalize(vec2(sDir.x,sDir.z)+vec2(1e-5,0.));
 vec2 vHz=normalize(vec2(v.x,v.z)+vec2(1e-5,0.));
 float sunSide=clamp(dot(vHz,sHz)*.5+.5,0.,1.);
 // Elevation-driven zenith / mid / horizon bands (muted, post-collapse palette; stays below bloom blowout; no mustard-yellow)
 vec3 nTop=mix(vec3(.012,.018,.044),vec3(.026,.042,.088),uMoonLight);
 vec3 nMid=mix(vec3(.032,.046,.088),vec3(.068,.090,.162),uMoonLight);
 vec3 nHor=mix(vec3(.068,.088,.142),vec3(.145,.160,.255),uMoonLight);
 vec3 bTop=vec3(.034,.064,.160),bMid=vec3(.082,.122,.250),bHor=mix(vec3(.13,.16,.28),vec3(.34,.21,.30),pow(sunSide,2.8));
 vec3 tTop=vec3(.078,.118,.255),tMid=mix(vec3(.16,.17,.30),vec3(.34,.23,.33),pow(sunSide,1.4));
 vec3 tHor=mix(vec3(.26,.27,.39),vec3(.60,.33,.27),pow(sunSide,2.0));
 vec3 gMid=mix(vec3(.24,.40,.60),vec3(.56,.46,.42),pow(sunSide,2.0));
 vec3 gHor=mix(vec3(.44,.55,.67),vec3(.74,.52,.38),pow(sunSide,1.8));
 vec3 dTop=vec3(.11,.28,.54),dMid=vec3(.28,.49,.69),dHor=vec3(.52,.65,.76);
 vec3 top=mix(nTop,dTop,dayK); top=mix(top,bTop,blueK*.76); top=mix(top,tTop,lowK*.80);
 vec3 mid=mix(nMid,dMid,dayK); mid=mix(mid,gMid,goldK*.58); mid=mix(mid,bMid,blueK*.78); mid=mix(mid,tMid,lowK*.84);
 vec3 hor=mix(nHor,dHor,dayK); hor=mix(hor,gHor,goldK*.68); hor=mix(hor,bHor,blueK*.80); hor=mix(hor,tHor,lowK*.88);
 vec3 c=mix(hor,mid,smoothstep(0.,.18,y));
 c=mix(c,top,smoothstep(.14,.62,y));
 // Localized directional horizon glow on the sun's side (never blows out the whole sky)
 float hBand=exp(-y*10.5)*pow(sunSide,4.0);
 vec3 glowCol=mix(vec3(.66,.26,.28),vec3(.82,.44,.28),smoothstep(-.09,.07,se));
 glowCol=mix(glowCol,vec3(.86,.64,.44),smoothstep(.08,.26,se));
 glowCol=mix(glowCol,vec3(.84,.76,.66),smoothstep(.26,.44,se));
 c+=glowCol*hBand*(lowK*.32+goldK*.24+blueK*.22+dayK*.05)*(1.-rain*.80);
 // Solar Mie forward scatter aura (focused around the sun direction)
 float sDot=max(dot(v,sDir),0.);
 float sAura=pow(sDot,8.5)*smoothstep(-.05,.08,se)*(1.-rain*.86);
 vec3 auraCol=mix(vec3(.86,.44,.26),vec3(.92,.68,.44),smoothstep(.04,.24,se));
 auraCol=mix(auraCol,vec3(.92,.86,.76),smoothstep(.24,.44,se));
 c+=auraCol*sAura*(.11*dayK+.24*lowK+.20*goldK);
 // Subtle moonlit atmospheric scatter around the moon when above horizon
 float mIllum=.5*(1.-cos(uMoonPhase*6.2831853));
 float mUp=smoothstep(-.02,.12,mDir.y);
 float mDot=max(dot(v,mDir),0.);
 c+=vec3(.30,.36,.54)*pow(mDot,7.0)*mIllum*mUp*nightK*.24*(1.-rain*.88);
 // Overcast / rain desaturation & fog pull
 vec3 wetFog=mix(fog*1.15+vec3(.025,.035,.05),fog*1.05,dayK);
 c=mix(c,mix(wetFog,fog*.88,smoothstep(0.,.55,y)),rain*.82);
 // Black rain override
 vec3 blk=mix(vec3(.048,.038,.075),vec3(.016,.014,.030),smoothstep(0.,.5,y));
 c=mix(c,blk,clamp(uBlack,0.,1.)*.92);
 return c;
}
`;

export const SKY_FRAG = `
precision highp float;

uniform float uT;
uniform float uCov;
uniform float uLensSunMask;
uniform float uTitleOptics;
uniform vec2 uWindDir;
uniform float uWindSpeed;
uniform float uOctaves;
uniform vec3 uSun;
uniform vec3 uMoonDir;
uniform float uMoonPhase;
uniform float uMoonLight;
uniform float uStarAngle, uStarlight;
uniform float uBands;
uniform float uPixScale;
uniform float uShowHorizon;
uniform float uBlack, uFlash, uEvent, uMistAir, uStormAir;
uniform vec3 uMoonTint, uSunTint, uZenith, uHorizon;
uniform vec2 uCloudOffset;
uniform float uYaw;

varying vec3 vDir;

${CLOUD_FIELD_GLSL}
${WRONG_SKY}

// The dome is already rotated by the map. Only the cloud sheet is world-space.
vec2 skyUV(vec3 ray) {
  float c = cos(uYaw), s = sin(uYaw);
  return mat2(c, -s, s, c) * cfProjectSkyUV(ray) - uCloudOffset;
}

// Branchless 4x4 ordered Bayer dithering for HD-2D tonal banding (GLSL ES 1.00)
float bayer2(vec2 a) {
  a = floor(a);
  return fract(a.x * 0.5 + a.y * a.y * 0.75);
}
float bayer4(vec2 p) {
  return bayer2(p * 0.5) * 0.25 + bayer2(p);
}

// High-entropy 2D hash for organic starfield scattering (no lattice diagonals)
float starHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}
vec2 starHash2(vec2 p) {
  return vec2(
    fract(sin(dot(p, vec2(269.5, 183.3))) * 43758.5453),
    fract(sin(dot(p, vec2(113.5, 271.9))) * 43758.5453)
  );
}

// Base atmospheric gradient: muted post-collapse palette with teal zenith at sunset
vec3 skyBase(vec3 v, vec3 sDir, float cov) {
  float y = max(v.y, 0.0);
  float se = sDir.y;

  float dayK   = smoothstep(-0.02, 0.28, se);
  float lowK   = smoothstep(-0.11, 0.03, se) * (1.0 - smoothstep(0.08, 0.32, se));
  float blueK  = smoothstep(-0.16, -0.055, se) * (1.0 - smoothstep(-0.025, 0.045, se));
  float goldK  = smoothstep(0.01, 0.12, se) * (1.0 - smoothstep(0.20, 0.42, se));

  vec2 sHz = normalize(vec2(sDir.x, sDir.z) + vec2(0.00001, 0.0));
  vec2 vHz = normalize(vec2(v.x, v.z) + vec2(0.00001, 0.0));
  float sunSide = clamp(dot(vHz, sHz) * 0.5 + 0.5, 0.0, 1.0);

  // Night (deep indigo-navy, gently lifted by moonlight)
  vec3 nTop = mix(vec3(0.010, 0.018, 0.038), vec3(0.020, 0.038, 0.074), uMoonLight);
  vec3 nMid = mix(vec3(0.024, 0.038, 0.074), vec3(0.050, 0.076, 0.132), uMoonLight);
  vec3 nHor = mix(vec3(0.050, 0.072, 0.116), vec3(0.104, 0.134, 0.202), uMoonLight);

  // Blue hour (deep slate-teal to dusty rose-amber horizon)
  vec3 bTop = vec3(0.026, 0.076, 0.145);
  vec3 bMid = vec3(0.068, 0.145, 0.232);
  vec3 bHor = mix(vec3(0.12, 0.18, 0.26), vec3(0.46, 0.23, 0.22), pow(sunSide, 2.5));

  // Sunset / sunrise: deep TEAL zenith grading into warm burnt-orange sun horizon
  vec3 tTop = vec3(0.035, 0.205, 0.275);
  vec3 tMid = mix(vec3(0.095, 0.305, 0.365), vec3(0.38, 0.33, 0.36), pow(sunSide, 2.7));
  vec3 tHor = mix(vec3(0.19, 0.33, 0.38), vec3(0.86, 0.41, 0.18), pow(sunSide, 1.75));

  // Golden hour (teal-cerulean zenith to warm amber horizon)
  vec3 gTop = vec3(0.075, 0.265, 0.395);
  vec3 gMid = mix(vec3(0.20, 0.41, 0.52), vec3(0.60, 0.47, 0.35), pow(sunSide, 1.8));
  vec3 gHor = mix(vec3(0.42, 0.55, 0.63), vec3(0.84, 0.55, 0.31), pow(sunSide, 1.6));

  // Daytime (weathered sky matching Overlook / Embankment)
  vec3 dTop = vec3(0.10, 0.27, 0.50);
  vec3 dMid = vec3(0.27, 0.48, 0.66);
  vec3 dHor = vec3(0.54, 0.66, 0.75);

  vec3 top = mix(nTop, dTop, dayK);
  top = mix(top, gTop, goldK * 0.55);
  top = mix(top, bTop, blueK * 0.78);
  top = mix(top, tTop, lowK * 0.90);

  vec3 mid = mix(nMid, dMid, dayK);
  mid = mix(mid, gMid, goldK * 0.62);
  mid = mix(mid, bMid, blueK * 0.80);
  mid = mix(mid, tMid, lowK * 0.90);

  vec3 hor = mix(nHor, dHor, dayK);
  hor = mix(hor, gHor, goldK * 0.68);
  hor = mix(hor, bHor, blueK * 0.82);
  hor = mix(hor, tHor, lowK * 0.92);

  vec3 c = mix(hor, mid, smoothstep(0.0, 0.19, y));
  c = mix(c, top, smoothstep(0.14, 0.60, y));

  // Directional low-horizon sunset glow (no circular halo)
  float hBand = exp(-y * 9.5) * pow(sunSide, 3.2);
  vec3 glowCol = mix(vec3(0.76, 0.28, 0.18), vec3(0.95, 0.46, 0.17), smoothstep(-0.08, 0.05, se));
  glowCol = mix(glowCol, vec3(0.92, 0.66, 0.38), smoothstep(0.06, 0.24, se));
  c += glowCol * hBand * (lowK * 0.38 + goldK * 0.24 + blueK * 0.18) * (1.0 - cov * 0.58);

  // Subtle overcast ambient desaturation of background sky
  float ovK = smoothstep(0.65, 1.0, cov);
  vec3 ovSky = mix(vec3(0.042, 0.056, 0.084), vec3(0.32, 0.39, 0.46), dayK);
  ovSky = mix(ovSky, vec3(0.26, 0.22, 0.25), lowK * 0.55);
  c = mix(c, ovSky, ovK * 0.58);

  return c;
}

void main() {
  vec3 v = normalize(vDir);
  vec3 sDir = normalize(uSun);
  vec3 mDir = normalize(uMoonDir);
  float se = sDir.y;

  float dayK   = smoothstep(-0.02, 0.28, se);
  float lowK   = smoothstep(-0.11, 0.03, se) * (1.0 - smoothstep(0.08, 0.32, se));
  float goldK  = smoothstep(0.01, 0.12, se) * (1.0 - smoothstep(0.20, 0.42, se));
  float nightK = 1.0 - smoothstep(-0.14, 0.02, se);
  // Daytime-only cloud refinement, leaving the approved golden/blue hour
  // and lunar passes untouched. Fade in across higher sun elevations.
  float dayClouds = smoothstep(.24,.50,se);
  float titleClouds=uTitleOptics*smoothstep(-.11,.025,se)*(1.-uBlack)*(1.-.68*uStormAir);
  // Once the solar disk is well above the horizon, use broad vapor rather
  // than the twilight-only comb-like cirrus strands. Keep actual cloud shapes.
  float daylightDetail=smoothstep(.095,.225,se);
  float cloudRefine=max(max(dayClouds,titleClouds),daylightDetail);

  vec2 sHz = normalize(vec2(sDir.x, sDir.z) + vec2(0.00001, 0.0));
  vec2 vHz = normalize(vec2(v.x, v.z) + vec2(0.00001, 0.0));
  float sunSide = clamp(dot(vHz, sHz) * 0.5 + 0.5, 0.0, 1.0);

  // ---- 1. Sample shared cloud density field along view ray ----
  vec2 uv = skyUV(v);
  float dRaw = cfCloudDensity(uv, uT, uCov, uWindDir, uWindSpeed, uOctaves);
  float clHoriz = smoothstep(0.002, mix(0.105, 0.035, uStormAir), v.y);
  // Both light sources share a shallower shell so their vertical profile survives
  // foreshortening. Both scales advect with the map's world-space wind.
  float banks = smoothstep(.0,.055,v.y);
  float opening=0., mass = 0., crest = 0., relief = 0.;
  float bodyDepth=0., bodySlope=.5;
  float dEff = dRaw * clHoriz;
  float cirrus=0., sheet=0., lift=0.;
  float brokenSky=smoothstep(.32,.56,uCov)*(1.-smoothstep(.72,.94,uCov));
  float windowLight=brokenSky*smoothstep(-.025,.055,se)*(1.-uMistAir)*(1.-uStormAir);
  float updraft=0.;
  // High ice catches sunlight after the lower decks fall into shadow.
  float afterglow=smoothstep(-.145,-.075,se)*(1.-smoothstep(-.025,.14,se));
  if(banks>.001){
    float cy=cos(uYaw), sy=sin(uYaw);
    vec2 radial=mat2(cy,-sy,sy,cy)*v.xz;
    vec2 plane=radial*(3.25/(.49+v.y));
    // The standalone dome supplies speed. The game integrates offset and sets speed to zero.
    vec2 drift=uCloudOffset+uWindDir*(uT*uWindSpeed*${CLOUD_PARAMS.DRIFT_RATE});
    // Different shell heights and wind speeds separate the three decks.
    // Let the edges evolve in the moving air mass. Offset noise inputs
    // rather than scaling elapsed travel by height, which stretches long sessions.
    vec2 shear=vec2(.006,-.0035)*uT;
    vec2 p=plane-drift*2.1;
    if(nightK<1. && uOctaves>1.){
      vec2 high=radial*(4.8/(.80+v.y))-drift*.74;
      vec2 mid=radial*(4.1/(.63+v.y))-drift*1.31;
      float iceCover=(1.-smoothstep(.48,.92,uCov))*smoothstep(0.,.1,uCov)*banks;
      float middleCover=smoothstep(.05,.42,uCov)*banks;
      // Retain the thin sunset filaments; never replace the established
      // twilight silhouette with new daytime noise.
      if(cloudRefine<.999){
        float belt=cfFbm(high*1.4+8.,3.);
        vec2 strand=vec2(high.x+.34*high.y,high.y-.34*high.x);
        strand.y+=.16*belt+.04*cfNoise(high*4.+shear);
        float ice=cfFbm(strand*vec2(2.1,22.),3.);
        cirrus=smoothstep(.31,.76,ice)*smoothstep(.3,.69,belt)*iceCover;
        float middle=cfFbm(mid*vec2(1.6,4.7)+vec2(3.,belt)-shear*.65,3.);
        sheet=smoothstep(.69-.33*uCov,.82-.33*uCov,middle)*middleCover;
      }
      if(cloudRefine>.001){
        // Broad, slowly deforming high-altitude vapor, not repeated
        // horizontal combs. An irregular patch envelope and low anisotropy
        // leave open sky between thin translucent veils.
        float envelope=cfFbm(high*.82+vec2(8.1,4.2)+shear*.40,3.);
        vec2 bend=vec2(envelope-.5,cfNoise(high*1.8+vec2(17.,2.)-shear)-.5);
        vec2 veilP=high+bend*.68;
        float vapor=cfFbm(veilP*vec2(1.42,2.65)+vec2(7.,-4.),3.);
        float hazeCloud=smoothstep(.41,.76,.70*vapor+.30*envelope)
                        *smoothstep(.38,.67,envelope)*iceCover*.82;
        // Mid-altitude sheets advance independently, with softened,
        // rounded gaps rather than narrow aligned bands.
        float middle=cfFbm((mid+bend*.3)*vec2(1.42,2.24)+vec2(3.,5.)-shear*.65,3.);
        float softSheet=smoothstep(.70-.34*uCov,.87-.34*uCov,middle)*middleCover;
        cirrus=mix(cirrus,hazeCloud,cloudRefine);
        sheet=mix(sheet,softSheet,cloudRefine);
      }
    }
    // Local updrafts evolve more slowly than the passing cloud fragments.
    float cell=cfNoise(p*.68+vec2(.004,-.002)*uT);
    lift=smoothstep(.39,.76,cell)*smoothstep(.14,.58,uCov);
    p+=radial*(.40*lift*(1.-nightK)*smoothstep(.02,.3,v.y));
    float oct=clamp(uOctaves+1.,2.,4.);
    vec2 warp=vec2(cfFbm(p*1.46+3.5+shear,3.),cfFbm(p*1.62-9.2-shear.yx,3.))-.5;
    // Differential drift softens the advancing edge as the bank changes shape.
    vec2 q=p+warp*.18;
    float base=cfFbm(q,oct);
    float cells=cfFbm(q*3.6+warp*.21,oct);
    float detail=cfFbm(q*15.7+warp*.7+shear*2.,clamp(uOctaves,2.,4.));
    float billow=1.-abs(2.*cells-1.);
    float shape=base*.72+.10*billow+.12*cells+.06*detail+.055*(dRaw-.5);
    float threshold=.625-.205*uCov-.045*smoothstep(.67,.98,uCov);
    opening=1.-smoothstep(.32,.59,shape);
    mass=smoothstep(threshold-.072,threshold+.106,shape);
    mass=mix(mass,.76+.24*mass,smoothstep(.78,.96,uCov));
    relief=clamp(.53+1.2*(detail-.5)+.65*(billow-.74),0.,1.);
    // Fine erosion cuts pockets into the sunlit banks. Keep the same
    // coordinates through twilight so the silhouette never jumps.
    if(nightK<1.){
      float erosion=cfFbm(q*39.+warp*2.+shear*4.,min(3.,uOctaves));
      float towers=base*.56+.20*cells+.10*billow+.11*detail+.03*erosion
                   +.10*(dRaw-.5);
      float cut=.566-.155*uCov;
      float crown=smoothstep(.04,.29,v.y);
      // Dry overcast spreads into sheets. Storm cells rise above a low shelf.
      float layer=smoothstep(.62,.97,uCov)*(1.-uStormAir);
      towers+=lift*(.055+.095*crown)-.035*crown*(1.-lift);
      towers=mix(towers,.12+.72*base+.14*(cells-.5)+.09*(detail-.5),layer);
      // Broader daylight cloud lobes with a slowly varying shared
      // density envelope. Fine noise erodes the contour but no longer
      // dominates the body. Clear skies keep sparse, small cumulus.
      float daylightBody=.70*base+.16*cells+.08*billow+.06*detail
                         +.10*(dRaw-.5)+.018;
      daylightBody+=lift*(.045+.070*crown)-.025*crown*(1.-lift);
      float sharedDeck=smoothstep(.28,.62,uCov);
      // Preserve the shared CPU/GPU cloud shadow field and its advection;
      // use it to guide visible low cloud masses rather than retime it.
      daylightBody=mix(daylightBody,.78*daylightBody+.22*dRaw,sharedDeck*.70);
      daylightBody=mix(daylightBody,.12+.72*base+.14*(cells-.5)+.09*(detail-.5),layer);
      towers=mix(towers,daylightBody,cloudRefine);
      float titleBody=.82*base+.14*cells+.04*detail+.04*(dRaw-.5)+.03*lift;
      towers=mix(towers,titleBody,titleClouds*.74);
      cut+=titleClouds*(1.-smoothstep(.70,.99,uCov))*.025;
      // Distant rising heads share a low base. Sample along the horizontal
      // direction so the lobes stand upright instead of receding overhead.
      if(windowLight>.001 && v.y<.55 && uOctaves>1.){
        vec2 column=normalize(radial)*6.4-drift*1.42;
        float towerSeed=cfNoise(column*.84+vec2(4.3,2.1));
        float head=cfNoise(column*2.8+warp*.34);
        float height=.04+.28*towerSeed+.115*head+.055*(billow-.5)+.084*(detail-.5);
        height=mix(height,.035+.18*towerSeed+.07*head+.02*(billow-.5),titleClouds);
        updraft=windowLight*smoothstep(.26,.72,towerSeed)*smoothstep(.018,.092,v.y)
                *(1.-smoothstep(.37,.55,v.y));
        float stack=cut+height-v.y+mix(.035,.012,titleClouds)*(erosion-.5);
        towers=mix(towers,max(towers,stack),updraft);
      }
      float puff=smoothstep(cut-mix(.042,.063,cloudRefine),cut+mix(.101,.115,cloudRefine),towers);
      float deck=smoothstep(.69,.96,uCov);
      puff=mix(puff,.72+.28*puff,deck);
      mass=mix(puff*smoothstep(0.,.09,uCov),mass,nightK);
      opening=mix(1.-smoothstep(.32,.69,towers),opening,nightK);
      relief=mix(clamp(.5+.85*(detail-.5)+.48*(erosion-.5),0.,1.),relief,nightK);
    }
    // Sample across the contour at two scales for directional rim light.
    vec3 key=mix(sDir,mDir,nightK);
    vec2 keyPlane=mat2(cy,-sy,sy,cy)*key.xz*(3.25/(.49+max(0.,key.y)));
    vec2 lightDir=normalize(keyPlane-plane-radial*.86+vec2(.0001));
    float ledge=base-cfFbm(q+lightDir*.14,3.);
    // Low-frequency optical thickness and broad directional form. Don't use
    // fine erosion/relief to shade an entire cumulus interior.
    float bodyCut=.566-.155*uCov;
    float optical=.82*base+.18*cells+.05*lift;
    bodyDepth=smoothstep(bodyCut-.115,bodyCut+.175,optical);
    bodyDepth=mix(bodyDepth,smoothstep(.03,.76,dRaw),.13*smoothstep(.28,.62,uCov));
    bodySlope=clamp(.52+2.8*ledge,0.,1.);
    float lip=cells-cfFbm(q*3.6+warp*.21+lightDir*.13,2.);
    crest=clamp(.29+4.8*ledge+2.3*lip,0.,1.)*(.60+.40*relief);
    dEff=mix(dEff,mass,banks);
  }

  vec3 c = skyBase(v, sDir, uCov);
  c = mix(c, mix(uHorizon, uZenith, smoothstep(0.0, 0.7, v.y)), uEvent * 0.6);

  // ---- 2. Stars (fade naturally by sun elevation and local cloud density) ----
  float mDist = distance(v, mDir);
  float mIllum = 0.5 * (1.0 - cos(uMoonPhase * 6.2831853));
  float mHoriz = smoothstep(-0.018, 0.025, mDir.y) * smoothstep(-0.006, 0.012, v.y);

  // Broad atmospheric gradient behind the banks. No radial sprite or bloom.
  c+=vec3(.028,.064,.108)*nightK*mIllum*mHoriz*exp(-mDist*2.8)*(1.-uStormAir);
  float starCloudTrans = exp(-dEff * 8.) * (1.-smoothstep(.06,.32,dEff))
      * (1.-smoothstep(.001,.075,uStormAir)) * (1.-smoothstep(.68,.91,uCov));
  float starBase = (1.0 - smoothstep(-0.14, -0.015, se)) * starCloudTrans;
  if (starBase > 0.004 && v.y > 0.012) {
    float ca = cos(uStarAngle), sa = sin(uStarAngle);
    vec3 sv = vec3(v.x * ca - v.z * sa, v.y, v.x * sa + v.z * ca);
    sv = normalize(vec3(sv.x, sv.y * 0.92 + sv.z * 0.39, -sv.y * 0.39 + sv.z * 0.92));
    float sAz = atan(sv.x, sv.z);
    float sEl = asin(clamp(sv.y, -1.0, 1.0));

    // Two independent magnitude populations. Position, hue and scintillation
    // use different seeds so the brightest stars never pulse in unison.
    vec2 angles=vec2(sAz,sEl);
    vec2 sp1=angles*48.0648, sp2=angles*91.0366+vec2(3.1,7.4);
    vec2 id1=floor(sp1), id2=floor(sp2)+41.;
    vec2 a=starHash2(id1), b=starHash2(id2);
    float r1=starHash(id1), r2=starHash(id2);
    float d1=length(fract(sp1)-.2-.6*a);
    float d2=length(fract(sp2)-.2-.6*b);
    float p1=step(.925,r1)*(1.-smoothstep(.034,.14,d1))*(.58+.38*a.x);
    float band=exp(-abs(sv.y+.25*sv.x)*6.);
    float p2=step(.942-.075*band,r2)*(1.-smoothstep(.02,.17,d2))*(.23+.36*b.x);
    float tw1=.96+.04*sin(uT*(.45+a.x)+a.y*51.);
    float tw2=.94+.06*sin(uT*(.51+b.y)+b.x*73.);
    vec3 stTint=mix(vec3(.58,.78,1.),vec3(1.,.81,.59),starHash(id1+93.));
    // Gently dim stars right next to a bright moon disc (not a ring, just natural glare mask)
    float mGlare = exp(-mDist * 11.0) * mIllum * mHoriz;
    float starMask = smoothstep(0.02, 0.16, v.y) * (1.0 - mGlare * 0.72);
    c += (stTint*p1*tw1+vec3(.72,.86,1.)*p2*tw2) * starMask * starBase * (.95 + .48*uStarlight);
    if (uStarlight > .001) {
      // A tilted star belt interrupted by turbulent foreground dust.
      vec2 p = vec2(v.x+.31*v.z, v.y-.17+.16*v.x);
      float drift = cfFbm(p*5.+18.,4.)-.5;
      float dust = cfFbm(p*22.+drift*2.,5.);
      float fine = cfFbm(p*87.+dust,3.);
      float y = p.y + .21*drift + .085*(dust-.5);
      float belt = exp(-abs(y)*11.);
      float core = exp(-abs(y)*36.);
      float lane = smoothstep(.28,.68,dust+.22*(fine-.5));
      float rose = smoothstep(.32,.76,cfNoise(p*3.+5.)+.23*drift);
      vec3 tint = mix(vec3(.29,.35,.86),vec3(1.,.34,.57),rose);
      vec3 haze = tint*(.14+.83*lane)*belt*(.45+fine)
                + vec3(.67,.62,.88)*core*lane*fine
                + vec3(.07,.07,.19)*smoothstep(.01,.36,v.y);
      vec2 field = vec2(atan(v.x,v.z),asin(v.y))*310.;
      vec2 cellId = floor(field);
      vec2 delta = fract(field)-starHash2(cellId);
      float sparks = step(.79,starHash(cellId+47.))*exp(-31.*dot(delta,delta));
      c += uStarlight*starBase*smoothstep(.006,.115,v.y)*(1.-.65*mGlare)
         * (haze + vec3(.86,.84,1.)*sparks*(.18+.85*belt));
    }
  }

  // ---- 3. Phased Moon Disc (16-day terminator + maria + earthshine, NO rings/halos) ----
  // Transmittance through cloud:
  //   thin (d ~ 0.18..0.32): disc clearly visible through cloud veil
  //   medium (d ~ 0.44..0.60): disc dissolves into asymmetric cloud-shaped smear
  //   thick (d >= 0.72): disc fully occluded -> diffused glow only
  float moonDiscTrans = exp(-pow(dEff * 2.75, 2.1)) * (1.0 - smoothstep(0.50, 0.66, dEff));
  float mRad = 0.033;
  vec3 mRight = normalize(cross(mDir, vec3(0.0, 1.0, 0.0)));
  vec3 mUp = cross(mRight, mDir);
  vec3 dvM = v - mDir;
  vec2 mp = vec2(dot(dvM, mRight), dot(dvM, mUp)) / mRad;
  float r2m = dot(mp, mp);

  if (dot(v, mDir) > 0.0 && r2m < 1.25 && mHoriz > 0.001 && moonDiscTrans > 0.005) {
    // Edge softens progressively as cloud density enters medium veil
    float edgeBlur = mix(0.14, 0.62, smoothstep(0.18, 0.52, dEff));
    float disc = 1.0 - smoothstep(1.0 - edgeBlur, 1.0 + edgeBlur * 0.42, r2m);
    vec3 nM = vec3(mp.x, mp.y, sqrt(max(0.0, 1.0 - min(1.0, r2m))));
    float pa = uMoonPhase * 6.2831853;
    vec3 lM = normalize(vec3(sin(pa), 0.16 * sin(pa), -cos(pa)));
    float ndl = dot(nM, lM);
    float term = smoothstep(-0.06, 0.14, ndl);

    float maria = 0.78 + 0.30 * cfFbm(mp * 3.1 + vec2(1.4, 2.8), 3.0)
                       - 0.16 * smoothstep(0.45, 0.75, cfFbm(mp * 1.5 - vec2(0.6, 1.1), 2.0));
    float basins=cfFbm(mp*2.6+vec2(7.2,4.6),4.);
    maria *= .96-.30*smoothstep(.42,.62,basins)+.13*(cfFbm(mp*14.,2.)-.5);
    maria = mix(.98,maria,.50);
    float limb = (.58+.42*nM.z)*(.68+.32*sqrt(max(0.,ndl)));

    vec3 litCol = mix(vec3(0.95, 0.84, 0.72), vec3(0.92, 0.94, 0.97), smoothstep(0.0, 0.18, mDir.y)) * maria * limb;
    vec3 earthshine = mix(vec3(0.045, 0.064, 0.112), vec3(0.105, 0.132, 0.192), maria) * limb * (1.0 - dayK * 0.90);
    vec3 mFace = mix(earthshine, litCol * mix(vec3(1.0), uMoonTint, uEvent), term);

    // In daytime, dark side blends into bright sky so only lit crescent shows
    float dayAlpha = mix(1.0, term * 0.50, dayK);
    vec3 behindSky = max(c * dayK * 0.72, mFace);
    c = mix(c, behindSky, disc * mHoriz * moonDiscTrans * dayAlpha);
  }

  // Render distant layers behind the lower banks. At dusk the horizon
  // stays peach while the upper sky cools to violet.
  float horizon=exp(-max(v.y,0.)*5.);
  float sunset=afterglow*sunSide*(1.-.83*uStormAir);
  vec3 evening=mix(vec3(.22,.24,.43),vec3(.99,.52,.31),horizon);
  c=mix(c,evening,.64*sunset*(1.-.7*uCov));
  float highLight=smoothstep(-.14,-.025,se);
  vec3 iceTint=mix(vec3(.84,.91,1.),vec3(1.,.46,.43),max(afterglow,lowK*.67));
  vec3 midTint=mix(vec3(.59,.68,.79),vec3(.53,.33,.45),max(afterglow,lowK));
  c=mix(c,iceTint,.36*cirrus*highLight);
  c=mix(c,midTint,.56*sheet*smoothstep(-.105,.05,se));

  // ---- 4. Sun Disc (also sits behind clouds, NO hard halo rings) ----
  float sDist = distance(v, sDir);
  float sHoriz = smoothstep(-0.022, 0.020, sDir.y) * smoothstep(-0.006, 0.010, v.y);
  float sunDiscTrans = (1.-.28*cirrus-.52*sheet)*exp(-pow(dEff * 2.6, 2.0)) * (1.0 - smoothstep(0.54, 0.72, dEff));
  float solarMask=0.;
  if (sHoriz > 0.001) {
    float sRad = 0.028;
    float sCore = 1.0 - smoothstep(sRad * 0.78, sRad * 1.15, sDist);
    solarMask=sCore*sHoriz*smoothstep(.82,.97,sunDiscTrans)*(1.-smoothstep(.02,.24,uMistAir))*(1.-smoothstep(.04,.32,uStormAir))*(1.-uBlack)*(1.-uEvent);
    // Stretch forward haze along the horizon and let cloud folds break it up.
    // A smooth centre avoids a bright lip where the disc meets the sky.
    vec3 hazeDelta = (v - sDir) * vec3(4.8, 8.5, 4.8);
    float sBroad = (.18 + .08 * lowK) / (1. + dot(hazeDelta, hazeDelta)) * (1. - .9 * dEff);
    vec3 sCoreCol = mix(vec3(1.0, 0.66, 0.36), vec3(1.0, 0.88, 0.68), smoothstep(0.02, 0.24, se));
    sCoreCol = mix(sCoreCol, vec3(1.0, 0.96, 0.88), smoothstep(0.24, 0.44, se));
    vec3 sHazeCol = mix(vec3(0.95, 0.44, 0.18), vec3(0.95, 0.74, 0.46), smoothstep(0.02, 0.24, se));
    c += sHazeCol * sBroad * sHoriz;
    c = mix(c, sCoreCol * mix(vec3(1.0), uSunTint, uEvent), sCore * sHoriz * sunDiscTrans * (1.0 - uMistAir));
  }

  // ---- 5. Cloud lighting ----
  if (dEff > 0.003) {
    vec3 clCol=vec3(0.);
    float ovC = smoothstep(0.45, 1.0, uCov);
    float sAng = acos(clamp(dot(v, sDir), -1.0, 1.0));
    if (nightK < 1.) {
      // The sun reaches the exposed lobes first. Thick cores retain cool
      // skylight even when the thin edges transmit orange evening light.
      float warm=clamp(lowK+.46*goldK,0.,1.);
      float exposure=clamp(.12+.62*crest+.44*relief-.32*mass,0.,1.);
      float veil=1.-smoothstep(.18,.95,mass);
      float facing=exp(-sAng*3.6);
      vec3 shade=mix(vec3(.43,.53,.66),vec3(.245,.225,.305),warm);
      vec3 lit=mix(vec3(.97,.98,1.),vec3(.96,.49,.29),warm);
      clCol=mix(shade,lit,exposure);
      vec3 rim=mix(vec3(1.,.98,.92),vec3(1.,.71,.36),warm);
      clCol+=rim*veil*(.14+.54*crest)*(.5+facing);
      vec3 slate=mix(vec3(.30,.37,.46),vec3(.66,.73,.8),.65*opening+.35*relief);
      // Backlit storm towers rise behind a dark rain shelf. Only the
      // thinner seams transmit daylight through the turbulent lower deck.
      float shelf=smoothstep(.15,.7,opening+.25*relief-.14*lift);
      vec3 storm=mix(vec3(.075,.108,.15),vec3(.39,.46,.52),shelf);
      storm+=vec3(.18,.21,.24)*crest*opening;
      slate=mix(slate,storm,uStormAir);
      clCol=mix(clCol,slate,smoothstep(.7,.97,uCov));
      float hotTop=lift*crest*smoothstep(.04,.25,v.y)*lowK*(1.-uStormAir);
      clCol+=vec3(.46,.19,.04)*hotTop;
      clCol=mix(clCol,vec3(.21,.17,.29)+vec3(.64,.18,.17)*crest*veil,
                afterglow*.78);
      // Daytime clouds are volumes, not white cutouts: gently shaded
      // blue-grey undersides and brighter crests near the light. Limit
      // silver lining to thin illuminated contour pockets near the sun.
      float softDay=dayClouds*(1.-smoothstep(.64,.96,uCov))*(1.-uStormAir);
      float litBody=clamp(.18+.58*crest+.30*relief-.45*mass,0.,1.);
      vec3 bodyWarm=mix(vec3(.54,.63,.73),vec3(.92,.94,.95),litBody);
      float sunLip=smoothstep(.08,.38,mass)*(1.-smoothstep(.48,.88,mass))
                   *smoothstep(.20,.72,crest)*exp(-sAng*3.2);
      bodyWarm+=vec3(.17,.16,.14)*sunLip;
      clCol=mix(clCol,bodyWarm,softDay*.84);
      clCol*=mix(vec3(1.),uSunTint,uEvent);
    }

    // Thick banks absorb light. Thin folds facing the moon transmit it.
    float moonKey=mHoriz*mIllum*(1.-dayK);
    float backlight=moonKey*exp(-mDist*2.5);
    float broken=1.-smoothstep(.69,.96,uCov);
    float silver=crest*(1.-smoothstep(.27,.98,mass))*(.25*moonKey+backlight);
    vec3 under=mix(vec3(.012,.024,.048),vec3(.046,.076,.123),relief*(.3+.7*moonKey));
    vec3 edge=vec3(.46,.62,.80)*silver;
    vec3 bank=under+edge+vec3(.05,.08,.13)*backlight*relief;
    // Rain closes the gaps. Diffuse light collects in thinner parts of
    // the deck while the dense cores remain dark.
    vec3 deckHue=mix(vec3(.48,.60,.74),vec3(.24,.59,.64),uStormAir);
    float seam=opening*(.32+.68*relief)*(.35+.65*crest);
    vec3 deckLight=under+deckHue*(.18+backlight*.85)*seam;
    vec3 lunar=mix(deckLight,bank,broken)*mix(vec3(1.),uMoonTint,uEvent);
    clCol=mix(clCol,mix(vec3(.025,.05,.09),lunar,banks),nightK);

    // ---- Sun-behind-cloud silver/orange forward lining ----
    vec3 sunScatter = vec3(0.0);
    float sActive = smoothstep(-0.08, 0.06, se);
    if (sActive > 0.005) {
      float sMed = smoothstep(0.04, 0.34, dEff) * exp(-max(0.0, dEff - 0.34) * 2.6);
      float sThick = smoothstep(0.45, 0.80, dEff) * clamp(1.15 - 0.65 * dEff, 0.2, 1.0);
      vec3 sEdgeCol = mix(vec3(1.0, 0.54, 0.20), vec3(1.0, 0.88, 0.70), smoothstep(0.04, 0.28, se));
      sunScatter = sEdgeCol * (sMed * exp(-sAng * 4.2) * 0.42 + sThick * exp(-sAng * 2.4) * 0.10) * sActive;
    }

    // Sun breaking through a moving bank. The same cloud contour that
    // obscures the disc gates the hot seams. Let the cold shelf stay dark.
    float nearSun=exp(-2.35*sAng);
    float thinLip=smoothstep(.04,.34,mass)*(1.-smoothstep(.42,.89,mass));
    float scallop=smoothstep(.19,.82,crest+.28*(relief-.5));
    float amber=1.-smoothstep(.105,.37,se);
    vec3 corona=mix(vec3(1.,.93,.76),vec3(1.,.52,.105),amber);
    vec3 umbra=mix(vec3(.065,.091,.125),vec3(.115,.083,.076),amber);
    float transmission=thinLip*(.04+.84*scallop)+.44*scallop*opening+.31*updraft*scallop*relief;
    float drama=windowLight*banks*sunSide*sunSide;
    // High-day broken clouds are backlit volumes, with smooth blue-grey
    // optical-depth gradients. Keep the original low-sun drama, but don't
    // paint a charcoal wash over the entire sunward half of the sky.
    float brokenDay=dayClouds*smoothstep(.24,.43,uCov)
                    *(1.-smoothstep(.70,.91,uCov))*(1.-uStormAir)*(1.-.7*uMistAir);
    clCol=mix(clCol,umbra+clCol*(.16+.38*relief),drama*.92*(1.-brokenDay));
    sunScatter+=corona*drama*transmission*(.16+1.45*nearSun)*mix(1.,.40+.44*nearSun,dayClouds)*(1.-brokenDay);
    // The shadow follows sun elevation AND azimuth (sAng), unlike the
    // old sunSide term. Thick water droplets scatter skylight into the
    // smooth core while the thinner sun-facing folds transmit more light.
    float angularBacklight=exp(-sAng*sAng/.43);
    float depthShade=smoothstep(.08,.72,bodyDepth);
    vec3 core=mix(vec3(.36,.44,.53),vec3(.51,.59,.67),bodySlope);
    vec3 daylightFace=mix(vec3(.58,.66,.74),vec3(.86,.90,.93),
                          clamp(.21+.56*bodySlope+.23*(1.-bodyDepth),0.,1.));
    vec3 volume=mix(daylightFace,core,depthShade*(.68+.32*angularBacklight));
    // The silver edge belongs to the thinner contour, not the noisy body.
    float contour=smoothstep(.045,.19,mass)*(1.-smoothstep(.25,.56,mass));
    float edgeLight=contour*(.20+.80*bodySlope)*pow(angularBacklight,.60);
    volume=mix(volume,vec3(.99,.975,.92),edgeLight*.72);
    vec3 forwardGlow=vec3(.99,.96,.88)*edgeLight*(.09+.16*nearSun);
    clCol=mix(clCol,volume,brokenDay);
    sunScatter=mix(sunScatter,forwardGlow,brokenDay);
    float titleDusk=titleClouds*(1.-dayClouds);
    float shellLight=clamp(.22+.48*bodySlope+.30*(1.-bodyDepth),0.,1.);
    vec3 titleCore=mix(vec3(.19,.26,.34),vec3(.39,.43,.48),bodySlope);
    vec3 titleFace=mix(vec3(.43,.52,.63),vec3(.76,.74,.68),shellLight);
    vec3 titleVolume=mix(titleFace,titleCore,depthShade*(.67+.33*angularBacklight));
    float rimPower=contour*(.30+.70*bodySlope)*pow(angularBacklight,.75);
    vec3 titleRim=mix(vec3(.97,.87,.72),vec3(1.,.96,.87),smoothstep(.12,.32,se));
    titleVolume=mix(titleVolume,titleRim,rimPower*.78);
    float titleWet=smoothstep(.74,1.,uCov)*(.4+.6*uStormAir);
    titleVolume=mix(titleVolume,vec3(.18,.23,.30)+opening*.10,titleWet);
    clCol=mix(clCol,titleVolume,titleDusk);
    sunScatter=mix(sunScatter,titleRim*rimPower*(.055+.10*nearSun),titleDusk);
    // Beer-Lambert cloud opacity: thin clouds let sky & phased moon shine through cleanly
    float clAlpha = clamp(1.0 - exp(-dEff * (3.1 + 2.2 * ovC)), 0.0, 0.97) * smoothstep(0.003, 0.04, dEff);
    // Preserve transmitted crisp moon disc where thin cloud overlays it
    float onMoonDisc = (1.0 - smoothstep(0.75, 1.05, r2m)) * mHoriz;
    float effAlpha = clAlpha * mix(1.0, 1.0 - moonDiscTrans * 0.75, onMoonDisc);

    c = mix(c, clCol, effAlpha) + sunScatter;
  }

  // ---- 6. Atmospheric horizon haze & optional distant ridge silhouette ----
  vec3 horFog = skyBase(normalize(vec3(v.x, 0.015, v.z)), sDir, uCov);
  c = mix(c, horFog, (1.0 - smoothstep(0.0, 0.055, v.y)) * 0.50);

  // Loss of contrast along shallow paths through damp air. Keep the
  // horizon continuous, even when the sun is behind a small break.
  float deck = smoothstep(0.66, 0.96, uCov) * (1.0 - uStormAir);
  float lowAir = exp(-max(v.y, 0.0) * 5.5);
  vec3 air = mix(vec3(0.072, 0.10, 0.15), vec3(0.57, 0.65, 0.71), dayK);
  air = mix(air, horFog, 0.23 + 0.25 * lowK);
  c = mix(c, air, deck * (0.14 + 0.48 * lowAir));
  float diffusion = exp(-distance(v,sDir) * 3.5) * dayK;
  c = mix(c, air + diffusion * vec3(0.12,0.087,0.044), uMistAir * (0.73 + 0.21 * lowAir) * (1.-mix(.46,.68,nightK)*uStormAir));

  c=wrongSky(c,v);
  if (uShowHorizon > 0.5) {
    float az = atan(v.x, v.z);
    // Layered distant mountain silhouette (dark backlit ridge matching A Different Sky tone)
    float ridge = -0.010 + 0.034 * pow(cfFbm(vec2(az * 2.1 + 2.8, 1.7), 3.0), 1.35)
                         + 0.011 * cfFbm(vec2(az * 6.8 + 9.2, 4.3), 2.0);
    if (v.y < ridge) {
      float depth = clamp((ridge - v.y) / 0.12, 0.0, 1.0);
      vec3 darkRidge = mix(vec3(0.015, 0.022, 0.034), vec3(0.055, 0.068, 0.088), dayK);
      darkRidge = mix(darkRidge, vec3(0.048, 0.042, 0.058), lowK * 0.7);
      vec3 sillCol = mix(mix(darkRidge, horFog * 0.24, 0.35), darkRidge * 0.45, smoothstep(0.0, 0.50, depth));
      c = mix(c, sillCol, 1.0 - smoothstep(ridge - 0.003, ridge, v.y));
    }
  }

  // ---- 7. HD-2D Stylisation: Perceptual Tonal Banding + 4x4 Ordered Bayer Dithering ----
  c = mix(c, vec3(0.024, 0.017, 0.042) + c * 0.09, uBlack);
  c += uFlash * vec3(0.35, 0.38, 0.50) * (0.4 + dEff);
  c = max(c, vec3(0.0));
  if (uBands >= 4.0) {
    vec2 px = floor(gl_FragCoord.xy / max(1.0, uPixScale));
    float dither = bayer4(px) - 0.46875;
    // Work in perceptual gamma space (~sqrt) so dark night tones & bright sunset bands step evenly
    vec3 g = sqrt(clamp(c, 0.0, 1.0));
    vec3 q = floor(g * uBands + dither * mix(.85,.65,cloudRefine) + 0.5) / uBands;
    // Keep nighttime pixel texture, while softening strong checker patterns
    // across luminous daylight haze (not the opaque world art).
    g = mix(g, clamp(q, 0.0, 1.0), mix(.86,.12,cloudRefine));
    c = g * g;
  } else {
    // Minimal 8-bit anti-banding dither when smooth mode is selected
    c += (bayer4(gl_FragCoord.xy) - 0.5) / 255.0;
  }

  gl_FragColor = vec4(c, 1.0-uLensSunMask*solarMask);
}
`;

export function createSkyUniforms(T, extra = {}) {
  return Object.assign({
    uT: { value: 0 },
    uTitleOptics: { value: 0 },
    uMistAir: { value: 0 }, uStormAir: { value: 0 },
    uCov: { value: 0 }, uYaw: { value: 0 },
    uWindDir: { value: new T.Vector2(1, 0) }, uWindSpeed: { value: 1 },
    uCloudOffset: { value: new T.Vector2() }, uOctaves: { value: 3 },
    uBands: { value: 24 }, uPixScale: { value: 2 }, uShowHorizon: { value: 0 },
    uWrong:{value:new T.Vector4()},
    uEvent: { value: 0 }, uMoonTint: { value: new T.Vector3() },
    uSunTint: { value: new T.Vector3() }, uZenith: { value: new T.Vector3() },
    uHorizon: { value: new T.Vector3() },
    uFog: { value: new T.Color(0x0c1520) },
    uRain: { value: 0 },
    uFlash: { value: 0 },
    uCloud: { value: 0 },
    uBlack: { value: 0 },
    uDay: { value: 0 },
    uTwil: { value: 0 },
    uSun: { value: new T.Vector3(0.42, 0.20, 0.88).normalize() },
    uMoonDir: { value: new T.Vector3(-0.20, 0.22, 0.95).normalize() },
    uMoonPhase: { value: 0.44 },
    uMoonLight: { value: 0.8 },
    uStarAngle: { value: 0 }, uStarlight: { value: 0 },
  }, extra);
}

export function syncSkyUniforms(u, tod, W, t, fog = null) {
  u.uT.value = t;
  if(u.uWrong)u.uWrong.value.set(tod && tod===gameClock?skyState.mode:0,skyState.weight,skyState.t,skyState.reduced?1:0);
  if (fog && u.uFog) u.uFog.value.copy(fog);
  const rain = W ? (W.rain || 0) : 0;
  const cloud = W ? (W.cloud || 0) : 0;
  const black = W ? (W.black || 0) : 0;
  const flash = W ? (W.flash || 0) : 0;
  u.uRain.value = Math.max(Math.min(1, rain), cloud * 0.82);
  u.uCloud.value = u.uCov.value = cloud;
  u.uBlack.value = black;
  u.uFlash.value = flash;
  // Coverage and optical thickness are independent. A dry grey day has
  // high cloud cover but lacks the low, dark shelf of a thunderstorm.
  if (u.uStarlight) u.uStarlight.value = W?.starlight || 0;
  u.uStormAir.value = Math.min(1, rain * rain + black);
  u.uMistAir.value = Math.max(0, Math.min(1, ((W?.mist ?? 1) - 1.35) / 0.6));
  if (tod) {
    u.uDay.value = tod.daylight;
    u.uTwil.value = tod.twilight;
    if (tod.sunDir) u.uSun.value.copy(tod.sunDir);
    if (tod.moonDir) u.uMoonDir.value.copy(tod.moonDir);
    u.uMoonPhase.value = tod.moonPhase;
    u.uMoonLight.value = tod.moonLight;
    // The title runs before ENV is updated. During play read post-event state,
    // undoing the mesh yaw exactly once for celestial directions.
    if (tod === gameClock) {
      const { sky, cloud, sun, moon, events, quality } = ENV;
      rotateDomeDir(sun.dir, -sky.yaw, u.uSun.value);
      rotateDomeDir(moon.dir, -sky.yaw, u.uMoonDir.value);
      u.uMoonPhase.value = moon.phase;
      u.uYaw.value = sky.yaw;
      u.uCloud.value = u.uCov.value = cloud.coverage;
      u.uWindSpeed.value = 0;
      u.uMistAir.value = Math.max(0, (ENV.wx.mist - 0.37) / 0.63);
      u.uCloudOffset.value.set(cloud.offsetX, cloud.offsetZ);
      u.uOctaves.value = octavesForTier(quality.tier);
      u.uEvent.value = events.length ? 1 : 0;
      if (events.length) {
        u.uMoonTint.value.fromArray(moon.color);
        u.uSunTint.value.fromArray(sun.color);
        u.uHorizon.value.fromArray(sky.horizon);
        u.uZenith.value.fromArray(sky.zenith);
      }
    }
    u.uStarAngle.value = (tod.day * 0.25 + tod.hour * 0.261799) + t * 0.0018;
  }
}

// The shared sky dome (canonical +Z horizon; rotate mesh around Y only so y=0 stays level)
export function createSky(T, u) {
  if (!u.uDay) u.uDay = { value: 0 };
  if (!u.uTwil) u.uTwil = { value: 0 };
  if (!u.uSun) u.uSun = { value: new T.Vector3(0.42, 0.20, 0.88).normalize() };
  if (!u.uMoonDir) u.uMoonDir = { value: new T.Vector3(-0.20, 0.22, 0.95).normalize() };
  if (!u.uMoonPhase) u.uMoonPhase = { value: 0.44 };
  if (!u.uMoonLight) u.uMoonLight = { value: 0.8 };
  if (!u.uBlack) u.uBlack = { value: 0 };
  if (!u.uStarlight) u.uStarlight = { value: 0 };
  if (!u.uStarAngle) u.uStarAngle = { value: 0 };
  if(!u.uLensSunMask)u.uLensSunMask={value:0};
  if(!u.uTitleOptics)u.uTitleOptics={value:0};
  const sky = new T.Mesh(new T.SphereGeometry(500, 48, 28), new T.ShaderMaterial({
    uniforms: u, side: T.BackSide, depthWrite: false, depthTest: false,
    vertexShader: 'varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: SKY_FRAG,
  }));
  sky.onBeforeRender=renderer=>{u.uLensSunMask.value=renderer.getRenderTarget?.()?.texture?.userData?.sunFlareMask?1:0;};
  sky.renderOrder = -200; sky.frustumCulled = false; return sky;
}

export function createSea({ T, grp, ox, oz, water, pierW, pierEnd, aniso = 8 }) {
  const waterMotion=createWaterMotion(T);
  const u = createSkyUniforms(T, { uShore: { value: oz + water }, ...waterMotion.uniforms,...createOceanUniforms(T) });
  const sky = createSky(T, u);
  grp.add(sky);

  const sea = new T.Mesh(new T.PlaneGeometry(1800, 900).rotateX(-Math.PI / 2), new T.ShaderMaterial({
    uniforms: u, depthWrite: false, depthTest: false,
    vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `uniform float uT,uRain,uFlash,uCloud,uShore,uCov,uOctaves;uniform vec2 uCloudOffset;uniform vec3 uFog;varying vec3 w;${SKY_GLSL}${WATER_MOTION_GLSL}${CLOUD_FIELD_GLSL}${OCEAN_SURFACE_GLSL}
float cityCoast(float x){
 return uShore+.9+sin(x*.13)*.75+sin(x*.047+2.)*.55+(n(vec2(x*.31,3.))-.5)*1.3;
}
void main(){
 float coast=cityCoast(w.x);  // actual southern shoreline: sea is +Z
 float tide=sin(uT*.62+n(vec2(w.x*.05,7.))*5.)*.5+.5;                                      // the wash running up and back
 float rough=uWaterMotion.z;
 float offshore=shoreOffshore(w.z,coast,1.);
 float off=offshore+tide*(1.5+.72*rough);
 vec3 v=normalize(w-cameraPosition);float dist=length(w-cameraPosition);
 float fade=1./(1.+dist*.012);
 vec2 p=w.xz;
 // Refraction follows the curved waterline in the shallows, relaxing
 // toward broad offshore fronts. No temporal offset along the coast.
 float bend=1.-smoothstep(24.,130.,abs(offshore));
 float swellOff=mix(shoreOffshore(w.z,uShore,1.),offshore,bend);
 float a=n(shoreSwellUV(p.x,swellOff,vec2(.13,.52),.55,uT));
 float b=n(shoreSwellUV(p.x,swellOff,vec2(.32,1.1),.80,uT));
 float s=n(shoreSwellUV(p.x,swellOff,vec2(.045,.15),.17,uT));
 float crest=sin(swellOff*.48+uT*.52+(n(vec2(p.x*.035,9.))-.5)*1.8);
 float wave=((a-.5)*.9+(b-.5)*.55+(s-.5)+crest*.19)*(.25+fade);
 vec2 landward=shoreLandward((cityCoast(p.x+.3)-cityCoast(p.x-.3))/.6*bend,1.);
 vec2 along=vec2(-landward.y,landward.x);
 vec2 broadSlope=landward*((a+b-1.)*.20+crest*.035)+along*(a-.5)*.055;
 vec2 local=p-vec2(${Number(ox).toFixed(4)},${Number(oz).toFixed(4)});
 vec3 chop=waterChop(local,.58)*(1.-smoothstep(140.,550.,dist));
 vec3 impact=waterRain(local,uT,1.-smoothstep(16.,72.,dist));
 float detail=1.-smoothstep(65.,350.,dist);
 vec4 ocean=oceanSample(local,uT,.83,detail,uOctaves);
 vec2 slope=broadSlope*fade+chop.xy*.16+impact.xy*.12-ocean.xy;
 vec3 normal=normalize(vec3(slope.x,1.,slope.y));
 vec3 r=reflect(v,normal);r.y=abs(r.y);
 vec3 sDir=normalize(uSun),mDir=normalize(uMoonDir);
 float se=sDir.y;
 float dayK=smoothstep(-.04,.28,se);
 float lowK=smoothstep(-.15,.02,se)*(1.-smoothstep(.06,.32,se));
 float cv=clamp(max(uCloud,uRain)*1.25,0.,1.);
 float cloudLight=oceanCloudTransmission(w,sDir,uCov,uCloudOffset,uOctaves);
 vec3 deep=oceanBody(max(0.,off),12.,dayK,uCloud,ocean.z,uMoonLight);
 deep=mix(deep,vec3(.06,.08,.14),lowK*.36);
 deep=mix(deep,vec3(.015,.012,.025),uBlack*.8);
 float fr=.07+.93*pow(1.-clamp(-v.y,0.,1.),4.);
 vec3 c=mix(deep,skyCol(r,uFog,uRain,uT),fr*.48);
 c+=(wave*.38+(ocean.z-.5)*.52+dot(chop.xy,vec2(.38,.62))*.09)*mix(vec3(.034,.045,.069),vec3(.068,.089,.112),dayK);
 c*=mix(.63,1.,cloudLight);
 c+=impact.z*mix(vec3(.035,.047,.06),vec3(.055,.075,.082),dayK)*(1.-.80*uWaterMotion.w);
 float gl=smoothstep(.45,.82,n(shoreSwellUV(p.x,swellOff,vec2(.66,2.6),1.3,uT))*.25+ocean.w*.52+a*.23);
 float mIllum=.5*(1.-cos(uMoonPhase*6.2831853));
 float mUp=mIllum*(1.-dayK*.88)*(1.-cv*.9)*(1.-uBlack*.9);
 c+=vec3(.60,.71,.94)*oceanSpecular(normal,-v,mDir,rough,gl)*mUp*cloudLight;
 float sUp=(1.-cv*.88)*(1.-uBlack*.92);
 vec3 sPathCol=mix(vec3(.98,.58,.36),vec3(1.,.95,.84),smoothstep(.02,.30,se));
 c+=sPathCol*oceanSpecular(normal,-v,sDir,rough,gl)*sUp*cloudLight;
 // Broad directional reflected sky texture remains visible when the sun
 // is not at the exact mirror angle; only the direct glitter is directional.
 c+=vec3(.060,.089,.11)*smoothstep(.52,.82,ocean.w+(ocean.z-.5)*.46)*dayK*(1.-uBlack)*cloudLight;
 float edge=off+(ocean.w-.5)*1.1;
 float roll=fract(uT*.085+n(vec2(w.x*.04,1.))*.5);
 float breaker=(1.-smoothstep(.08,.9+.35*rough,abs(edge-shoreBreaker(roll,12.,1.))))*
   smoothstep(.08,.24,roll)*smoothstep(.36,.74,ocean.w);
 float foam=clamp(oceanWash(off,p.x,uT,rough,a,ocean.w,2.2)+breaker*.52,0.,1.);
 float cap=max(chop.z,smoothstep(.68,.88,ocean.w)*smoothstep(.55,.82,ocean.z))*smoothstep(.62,.98,uWaterMotion.x)*smoothstep(7.,20.,off)*(1.-uWaterMotion.w);
 c+=mix(vec3(.085,.095,.12),vec3(.26,.29,.30),dayK)*cap*.64;
 c=mix(c,mix(vec3(.48,.52,.64),vec3(.82,.89,.92),dayK),foam*cloudLight);
 c=mix(c,skyCol(vec3(v.x,.008,v.z),uFog,uRain,uT),smoothstep(90.,520.,dist));
 c+=uFlash*.12;
 float alpha=smoothstep(-.1,5.5,off);
 float sheet=smoothstep(-.25,.25,off)*.34;                         // the thin film at the leading edge
 float wet=smoothstep(-2.8,-.2,w.z-coast)*(1.-step(0.,off))*.34;   // sand the last wave left dark
 alpha=max(max(alpha,sheet),foam*.9*step(-.35,edge));
 if(off<0.&&foam<.01){c=vec3(.025,.03,.065);alpha=wet;}
 gl_FragColor=vec4(c,alpha);}`,
    blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor,
  }));
  // drawn after the painted sand (-100) and before the pier, starting a little way up the beach
  sea.position.set(ox, CITY_SEA_Y, oz + water - 5 + 450); sea.renderOrder = -99.5; sea.frustumCulled = false; grp.add(sea);

  const ship = buildDistantShip(T, grp, {ox,oz,water,skyUniforms:u,skyGLSL:SKY_GLSL});
  const pierObj = pier({ T, grp, ox, oz, water, pierW, pierEnd, aniso });
  return {
    update(t, cam, view, fog, rain, flash, cloud = 0, tod = null, black = 0, starlight = 0) {
      sky.visible = view > .001; sky.position.copy(cam);
      syncSkyUniforms(u, tod, { rain, cloud, flash, black, starlight }, t, fog);
      waterMotion.update({rain,black,windNow:ENV.wind.speed,wdx:ENV.wind.dirx,wdz:ENV.wind.dirz},t);
      ship.update(t, cam, view, waterMotion.uniforms);
      pierObj.update(t, tod, rain, cloud, black);
    },
  };
}

// ---------- the pier ----------
// Weathered planks with static contact AO, plus a dynamic shadow overlay re-baked when the active body moves >= ~3 deg.
function pier({ T, grp, ox, oz, water, pierW, pierEnd, aniso }) {
  let a = 0x91E7;
  const R = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const rr = (p, q) => p + R() * (q - p);
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  const texture = c => { const t = new T.CanvasTexture(c); t.anisotropy = aniso; t.minFilter = T.LinearMipmapLinearFilter; return t; };
  const grain = (g, x, y, w, h, n) => {            // fibres running along x
    for (let i = 0; i < n; i++) {
      const gy = y + rr(1, h - 1), gx = x + rr(-20, w), len = rr(w * .12, w * .7), bend = rr(-2.5, 2.5);
      g.strokeStyle = R() < .62 ? `rgba(14,8,8,${rr(.18, .55)})` : `rgba(214,188,164,${rr(.07, .22)})`; g.lineWidth = rr(.6, 2);
      g.beginPath(); g.moveTo(gx, gy); g.bezierCurveTo(gx + len * .33, gy + bend, gx + len * .66, gy - bend, gx + len, gy + rr(-1.5, 1.5)); g.stroke();
    }
  };

  // deck: canvas top = north end, one canvas for the whole length
  const z0 = water - CITY_PIER_INLAND_METERS, len = pierEnd - z0, W = 512, H = 2048, sx = W / (pierW * 2), sz = H / len;
  const [dc, g] = canvas(W, H);
  const X = x => (x + pierW) * sx, Z = z => (z - z0) * sz;
  g.fillStyle = '#070508'; g.fillRect(0, 0, W, H);
  for (let y = 0; y < H;) {
    const d = rr(.55, .82) * sz, gap = rr(2.5, 5.5), l = rr(.78, 1.16), warm = rr(-7, 10);
    const joint = R() < .38 ? rr(.28, .72) * W : 0;                        // some boards are two shorter ones
    for (const [bx, bw] of joint ? [[0, joint - 2], [joint + 2, W - joint - 2]] : [[0, W]]) {
      const x = bx + rr(0, 5), w = bw - rr(4, 9), k = l * rr(.9, 1.1);
      g.save(); g.beginPath(); g.moveTo(x, y + rr(0, 2)); g.lineTo(x + w, y + rr(0, 2)); g.lineTo(x + w - rr(0, 4), y + d - gap); g.lineTo(x + rr(0, 4), y + d - gap - rr(0, 2)); g.closePath(); g.clip();
      const base = g.createLinearGradient(0, y, 0, y + d - gap);          // a slightly cupped board
      const c = v => `rgb(${(96 + warm) * k * v | 0},${78 * k * v | 0},${(70 - warm * .4) * k * v | 0})`;
      base.addColorStop(0, c(.72)); base.addColorStop(.5, c(1)); base.addColorStop(.86, c(1.08)); base.addColorStop(1, c(.9));
      g.fillStyle = base; g.fillRect(x - 4, y - 4, w + 8, d + 8);
      grain(g, x, y, w, d - gap, 34);
      if (R() < .45) {                                                     // knot, with the grain going round it
        const kx = x + rr(20, w - 20), ky = y + rr(6, d - gap - 6);
        for (let i = 4; i >= 0; i--) { g.strokeStyle = `rgba(16,9,8,${.5 - i * .08})`; g.lineWidth = 1.3; g.beginPath(); g.ellipse(kx, ky, 4 + i * 5, 2 + i * 1.7, 0, 0, 7); g.stroke(); }
        g.fillStyle = '#1b100e'; g.beginPath(); g.ellipse(kx, ky, 4, 2.4, 0, 0, 7); g.fill();
      }
      for (let i = 0; i < 2; i++) if (R() < .5) {                          // split running in from an end
        let cx = i ? x + w : x, cy = y + rr(5, d - gap - 5); g.strokeStyle = 'rgba(5,3,4,.85)'; g.lineWidth = rr(1.4, 3); g.beginPath(); g.moveTo(cx, cy);
        for (let j = 0; j < 4; j++) { cx += (i ? -1 : 1) * rr(8, 28); cy += rr(-2.5, 2.5); g.lineTo(cx, cy); } g.stroke();
      }
      g.fillStyle = 'rgba(206,196,226,.22)'; g.fillRect(x, y + d - gap - 3.5, w, 2.5);
      g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x, y, w, 4);
      for (const nx of [x + 14, x + w - 14]) for (const ny of [y + d * .24, y + d * .64]) {   // nails and their rust
        g.fillStyle = 'rgba(92,38,22,.38)'; g.beginPath(); g.ellipse(nx, ny + 4, 4, 8, 0, 0, 7); g.fill();
        g.fillStyle = '#0d0a0c'; g.beginPath(); g.arc(nx, ny, 3.2, 0, 7); g.fill();
        g.fillStyle = 'rgba(214,200,214,.45)'; g.fillRect(nx - 1, ny + .6, 2.4, 1.6);
      }
      g.restore();
    }
    y += d;
  }
  const spot = (x, y, rx, ry, c) => { g.save(); g.translate(x, y); g.scale(rx, ry); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, c); q.addColorStop(1, c.replace(/[\d.]+\)$/, '0)')); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); };
  for (let i = 0; i < 90; i++) spot(rr(0, W), rr(0, H), rr(25, 110), rr(14, 60), 'rgba(8,10,16,.42)');          // damp and grime
  for (let i = 0; i < 45; i++) spot(rr(0, W), rr(H * .15, H), rr(20, 80), rr(6, 20), 'rgba(122,118,170,.24)');   // wet patches holding the sky
  for (let i = 0; i < 50; i++) spot(R() < .5 ? rr(0, 60) : rr(W - 60, W), rr(0, H), rr(14, 46), rr(10, 40), 'rgba(52,72,46,.4)');   // moss along the edges
  const posts = []; for (let z = water; z <= pierEnd; z += 4.1) posts.push(z);
  for (const side of [-1, 1]) {                    // static contact occlusion gathered right under the rails & post bases
    const edge = g.createLinearGradient(X(side * pierW), 0, X(side * (pierW - 1.0)), 0);
    edge.addColorStop(0, 'rgba(2,2,8,.42)'); edge.addColorStop(1, 'rgba(2,2,8,0)'); g.fillStyle = edge; g.fillRect(side < 0 ? 0 : W - 1.0 * sx, Z(water), 1.0 * sx, H);
    for (const z of posts) spot(X(side * (pierW - .05)), Z(z), .70 * sx, .70 * sz, 'rgba(0,0,0,.75)');
  }
  g.globalCompositeOperation = 'destination-in';   // the landward end sinks into the sand
  const into = g.createLinearGradient(0, 0, 0, Z(water - 5)); into.addColorStop(0, 'rgba(0,0,0,0)'); into.addColorStop(1, '#000');
  g.fillStyle = into; g.fillRect(0, 0, W, H);

  const deckMat = new T.MeshBasicMaterial({ map: texture(dc), alphaTest: .35, fog: true });
  const deck = new T.Mesh(new T.PlaneGeometry(pierW * 2, len).rotateX(-Math.PI / 2), deckMat);
  deck.position.set(ox, 0, oz + z0 + len / 2); deck.renderOrder = -97; deck.frustumCulled = false; grp.add(deck);

  // Dynamic directional cast shadows across the pier deck (re-baked only when active light moves >= ~3 deg)
  const SW = 256, SH = 1024, ssx = SW / (pierW * 2), ssz = SH / len;
  const SX = x => (x + pierW) * ssx, SZ = z => (z - z0) * ssz;
  const [shC, sg] = canvas(SW, SH);
  const shTex = new T.CanvasTexture(shC); shTex.minFilter = shTex.magFilter = T.LinearFilter; shTex.generateMipmaps = false;
  const deckShMat = new T.MeshBasicMaterial({ map: shTex, transparent: true, opacity: 0.72, depthWrite: false, fog: true });
  const deckSh = new T.Mesh(new T.PlaneGeometry(pierW * 2, len).rotateX(-Math.PI / 2), deckShMat);
  deckSh.position.set(ox, .018, oz + z0 + len / 2); deckSh.renderOrder = -96.8; deckSh.frustumCulled = false; grp.add(deckSh);

  let lastLX = 0, lastLY = 1, lastLZ = 0, lastBakeT = -999, hasBaked = false;
  function bakeDeckShadows(lx, ly, lz, soft = 0.5, shRGB = [5, 8, 18]) {
    sg.clearRect(0, 0, SW, SH);
    const invY = Math.min(3.2, 0.78 / Math.max(0.18, ly));
    const dx = -lx * invY, dz = -lz * invY;
    const cast = (x, z, h) => [SX(x + h * dx), SZ(z + h * dz)];
    const line = (p, q, w) => { sg.lineWidth = w; sg.beginPath(); sg.moveTo(p[0], p[1]); sg.lineTo(q[0], q[1]); sg.stroke(); };
    sg.save();
    sg.filter = `blur(${(1.6 + soft * 2.4).toFixed(1)}px)`;
    sg.strokeStyle = `rgba(${shRGB[0]},${shRGB[1]},${shRGB[2]},.72)`;
    sg.lineCap = 'butt';
    for (const side of [-1, 1]) {
      const x = side * (pierW - .12);
      for (const z of posts) line([SX(x), SZ(z)], cast(x, z, 1.45), .38 * ssx);
      line(cast(x, water + .5, 1.05), cast(x, pierEnd, 1.05), .15 * ssx);
    }
    line(cast(-pierW, pierEnd, 1.0), cast(pierW, pierEnd, 1.0), .15 * ssx);
    for (let x = -pierW; x <= pierW + .1; x += pierW / 2) line([SX(x), SZ(pierEnd)], cast(x, pierEnd, 1.35), .32 * ssx);
    sg.restore();
    // Fade shadow out smoothly where deck sinks into beach sand
    sg.save();
    sg.globalCompositeOperation = 'destination-in';
    const fadeIn = sg.createLinearGradient(0, 0, 0, SZ(water - 4)); fadeIn.addColorStop(0, 'rgba(0,0,0,0)'); fadeIn.addColorStop(1, '#000');
    sg.fillStyle = fadeIn; sg.fillRect(0, 0, SW, SH);
    sg.restore();
    shTex.needsUpdate = true;
    lastLX = lx; lastLY = ly; lastLZ = lz; hasBaked = true;
  }

  // shadow and broken reflection on the water: wider than the deck, shifted dynamically away from active light
  const [sc2, s] = canvas(256, 1024), wide = pierW * 2 + 8, long = pierEnd - water + 4;
  for (let y = 0; y < 1024; y += 3) {
    const wob = Math.sin(y * .09) * 5 + Math.sin(y * .031) * 7, l = 256 / wide;
    const x0 = (wide / 2 - pierW - 1.5) * l + wob + rr(-5, 5), x1 = (wide / 2 + pierW + 1.5) * l + wob * .6 + rr(-5, 5);
    const q = s.createLinearGradient(x0 - 22, 0, x1 + 22, 0);
    q.addColorStop(0, 'rgba(1,3,10,0)'); q.addColorStop(.18, 'rgba(1,3,10,.68)'); q.addColorStop(.82, 'rgba(1,3,10,.68)'); q.addColorStop(1, 'rgba(1,3,10,0)');
    s.fillStyle = q; s.fillRect(x0 - 22, y, x1 - x0 + 44, y > 940 ? 2 : 3);
  }
  const shadeMat = new T.MeshBasicMaterial({ map: texture(sc2), fog: false, depthWrite: false, depthTest: false,
    blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor });
  const shade = new T.Mesh(new T.PlaneGeometry(wide, long).rotateX(-Math.PI / 2), shadeMat);
  shade.position.set(ox, -.01, oz + water + long / 2); shade.renderOrder = -98; shade.frustumCulled = false; grp.add(shade);

  // timber: one grain texture, tinted per face so every beam has a lit side, a dim side and a bright top
  const [wc, w] = canvas(256, 64); w.fillStyle = '#75605a'; w.fillRect(0, 0, 256, 64); grain(w, 0, 0, 256, 64, 90);
  for (let i = 0; i < 26; i++) { w.fillStyle = `rgba(6,4,6,${rr(.2, .5)})`; w.fillRect(rr(0, 250), rr(0, 62), rr(6, 40), rr(1, 3)); }
  const along = texture(wc), up = texture(wc); up.center.set(.5, .5); up.rotation = Math.PI / 2;   // posts: grain runs upright
  const baseFaceHex = [0xb0a6c4, 0x4a4452, 0xe6dcf6, 0x241f28, 0xf2e8ff, 0x6a6070];
  const faces = map => baseFaceHex.map(color => {
    const m = new T.MeshBasicMaterial({ map, color, fog: true });
    m.userData.base = new T.Color(color);
    return m;
  });
  const beam = faces(along), pile = faces(up);
  const box = (bw, bh, bd, x, y, z, m, lean = 0) => { const o = new T.Mesh(new T.BoxGeometry(bw, bh, bd), m); o.position.set(ox + x, y, oz + z); o.rotation.z = lean; grp.add(o); return o; };
  const foam = new T.MeshBasicMaterial({ color: 0x4d5478, fog: true });
  const L = pierEnd - water, mid = (water + pierEnd) / 2;
  for (const side of [-1, 1]) {
    const x = side * (pierW + .12);
    box(.22, .42, L, side * (pierW + .06), -.22, mid, beam);                                  // fascia under the edge
    for (const z of posts) {
      const lean = rr(-.045, .045), h = rr(1.22, 1.42);
      box(.36, h + 1.5, .36, x, (h - 1.5) / 2, z, pile, lean);                                // post, carried down as a pile
      box(.46, .09, .46, x - Math.sin(lean) * (h + 1.5) / 2, h + .02, z, beam, lean);         // cap
      box(.46, .16, .46, x, 1.02, z, beam);                                                   // lashing at the rail
      box(.42, .04, .42, x, -1.43, z, foam);  // foam at the waterline
    }
    for (let i = 0; i + 1 < posts.length; i++) {  // rails sag a little between posts
      const za = posts[i], zb = posts[i + 1];
      box(.15, .13, zb - za, x, 1.05 + rr(-.035, .035), (za + zb) / 2, beam);
      if (R() < .8) box(.09, .09, zb - za, x, .56 + rr(-.04, .04), (za + zb) / 2, beam);
    }
    box(.15, .13, pierEnd - posts[posts.length - 1], x, 1.05, (pierEnd + posts[posts.length - 1]) / 2, beam);
  }
  box(pierW * 2 + .5, .42, .22, 0, -.22, pierEnd + .06, beam);
  for (let x = -pierW; x <= pierW + .1; x += pierW / 2) { box(.34, 2.7, .34, x, -.2, pierEnd + .24, pile); box(.44, .09, .44, x, 1.18, pierEnd + .24, beam); }
  box(pierW * 2 + .3, .13, .15, 0, .98, pierEnd + .24, beam);

  const allTimber = [...beam, ...pile];
  return {
    update(t, tod, rain, cloud, black) {
      const day = tod ? tod.daylight : 0;
      const tw = tod ? tod.twilight : 0;
      const ml = tod ? tod.moonLight : 0.8;
      const l = tod && tod.lightDir ? tod.lightDir : { x: 0.25, y: 0.35, z: 0.90 };
      const str = tod ? tod.shadowStrength : 0.8;
      const wxCover = Math.min(1, Math.max(rain * 0.85, Math.max(0, cloud - 0.35) * 0.9, black));
      // Re-bake deck cast shadows only when active light moves >= ~3 degrees (throttled)
      const lenL = Math.hypot(l.x, l.y, l.z) || 1;
      const nx = l.x / lenL, ny = l.y / lenL, nz = l.z / lenL;
      const dot = Math.max(-1, Math.min(1, nx * lastLX + ny * lastLY + nz * lastLZ));
      const ang = Math.acos(dot);
      if (!hasBaked || (ang >= 0.052 && (t - lastBakeT >= 0.25 || t < lastBakeT))) {
        lastBakeT = t;
        bakeDeckShadows(nx, ny, nz, tod ? tod.shadowSoftness : 0.5, tod ? tod.shadowRGB : [5, 8, 18]);
      }
      const shOp = str * (1 - wxCover * 0.78);
      deckSh.visible = shOp > 0.015;
      deckShMat.opacity = shOp;
      // Water shadow beneath pier drifts slightly away from active light
      shade.position.x = ox - nx * 1.6 * shOp;
      shadeMat.opacity = Math.max(0.28, 0.32 + 0.55 * shOp);
      // Harmonize deck & timber brightness with day / twilight / moon phase
      const nMul = 0.72 + 0.34 * ml;
      const r = (nMul * (1 - day) + 1.38 * day + tw * 0.28) * (1 - black * 0.45);
      const g2 = (nMul * (1 - day) + 1.32 * day + tw * 0.08) * (1 - black * 0.48);
      const b = (nMul * (1 - day) + 1.22 * day + tw * 0.04) * (1 - black * 0.38);
      deckMat.color.setRGB(r, g2, b);
      for (const m of allTimber) {
        const c0 = m.userData.base;
        m.color.setRGB(c0.r * r, c0.g * g2, c0.b * b);
      }
    },
  };
}
