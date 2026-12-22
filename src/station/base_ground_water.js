// Map7 view of shared moisture; updateGroundAir remains the only clock.
import {groundUniforms,AIR_COVER_GLSL} from '../env/ground_air.js';
import {moisture} from '../env/moisture.js';
import {SKY_GLSL,createSkyUniforms,syncSkyUniforms} from './city_sea.js';
import {createWaterMotion,WATER_MOTION_GLSL} from './water_motion.js';
const unit=x=>Number.isFinite(x)?Math.max(0,Math.min(1,x)):0;
export function readGroundHydrology(state){return {film:unit(state?.open?.[0]),soil:unit(state?.open?.[1]),pond:unit(state?.pond)};}
const smooth=(a,b,x)=>{const v=unit((x-a)/(b-a));return v*v*(3-2*v);};
// CPU counterpart of the basin mask, for regression tests.
export function basePoolMask({film,pond,concrete,basin,drain=0,eave=0,cover=0}){
 const exposure=1-unit(cover),p=unit(pond)*exposure,f=unit(film)*exposure,hard=unit(concrete);
 const level=Math.max(f*.57,p),threshold=.83-.195*smooth(.09,.89,level)+(1-hard)*.11,low=basin+unit(drain)*.10;
 let pool=smooth(threshold,threshold+.048,low)*smooth(.12,.58,level)*(.15+.85*hard);
 pool=Math.max(pool,unit(eave)*smooth(.11,.62,Math.max(f,p))*.44*exposure);return pool*exposure;
}
export function createBaseGroundWater(T,PUD=null,origin=6000){
 const hydrology={value:new T.Vector3()},sky=createSkyUniforms(T),motion=createWaterMotion(T);
 const fallback=new T.DataTexture(new Uint8Array([0,0,0,0]),1,1,T.RGBAFormat);fallback.needsUpdate=true;
 const uniforms={...groundUniforms,...sky,...motion.uniforms,uBaseHydrology:hydrology,uBaseOrigin:{value:new T.Vector2(origin,origin)},
  uBaseRefl:PUD?.uniforms?.uRefl??{value:fallback},uBaseReflRes:PUD?.uniforms?.uRes??{value:new T.Vector2(1,1)},uBaseReflOn:PUD?.uniforms?.uReflOn??{value:0}};
 return {uniforms,get state(){const v=hydrology.value;return{film:v.x,soil:v.y,pond:v.z};},update(t,W,tod,fog,options){
  const state=readGroundHydrology(moisture.state(7));hydrology.value.set(state.film,state.soil,state.pond);syncSkyUniforms(sky,tod,W,t,fog);motion.update(options?.rainFx===false?{...W,rain:0}:W,t);
 }};
}
export const BASE_GROUND_WATER_GLSL=`
${SKY_GLSL}${AIR_COVER_GLSL}${WATER_MOTION_GLSL}
uniform vec3 uBaseHydrology,uFog;
uniform vec2 uBaseOrigin,uBaseReflRes;
uniform sampler2D uBaseRefl;
uniform float uBaseReflOn,uRain,uT,uFlash;
vec3 baseGroundWater(vec3 c,vec2 p,float hard,float basin,float drains,float eaves){
 vec2 world=p+uBaseOrigin;
 float cover=max(siteCover(world),step(.01,roofHeight(world))),exposure=1.-cover;
 float film=uBaseHydrology.x*exposure,soil=uBaseHydrology.y*exposure,pond=uBaseHydrology.z*exposure;
 float level=max(film*.57,pond);if(max(level,soil)<.0001)return c;
 float threshold=mix(.83,.635,smoothstep(.09,.89,level))+(1.-hard)*.11,low=basin+drains*.10;
 float pool=smoothstep(threshold,threshold+.048,low)*smoothstep(.12,.58,level)*(.15+.85*hard);
 float eaveWet=eaves*smoothstep(.11,.62,max(film,pond))*exposure;pool=max(pool,eaveWet*.44)*exposure;
 float shore=smoothstep(threshold-.072,threshold-.008,low)*(1.-smoothstep(threshold+.01,threshold+.07,low))*smoothstep(.12,.53,level)*exposure;
 c*=1.-soil*.13*(1.-hard*.52)-film*(.15+.12*hard)-shore*.19-eaveWet*.11;
 float depth=smoothstep(threshold,threshold+.16,low);
 if(pool>.001){
   vec3 chop=waterChop(p,.67),impact=waterRain(p,uT,exposure);vec2 normal=chop.xy*.12+impact.xy*.30;
   vec3 ray=normalize(vec3(-viewMatrix[0][2],viewMatrix[1][2],-viewMatrix[2][2])+vec3(normal.x*.14,0.,normal.y*.14));
   vec3 sky=skyCol(ray,uFog,uRain,uT);
   if(uBaseReflOn>.5){vec2 uv=clamp(gl_FragCoord.xy/max(uBaseReflRes,vec2(1.))+normal*vec2(.004,.006),.002,.998);vec4 mr=texture2D(uBaseRefl,uv);sky=mix(sky,mr.rgb*vec3(.83,.90,.96),clamp(mr.a*1.2,0.,1.)*(1.-uBlack*.68)*mix(.45,.89,hard));}
   sky=mix(sky,sky*vec3(.66,.65,.59)+vec3(.035,.027,.015),(1.-hard)*.72);
   // A shallow asphalt pool still shows the cracked aggregate below it.
   // Diffuse sky transmission is muted so depressions do not read as lakes.
   sky=mix(c*.70,sky,mix(.55,.78,depth));
   sky+=impact.z*mix(vec3(.15,.20,.28),vec3(.37,.43,.49),uDay)*(1.-.74*uBlack)+uFlash*.11;
   c=mix(c,sky,pool*mix(.51,.75,hard)*(.82+.18*depth));
   float rim=pool*(1.-smoothstep(threshold+.016,threshold+.061,low));c+=rim*mix(vec3(.043,.058,.078),vec3(.075,.088,.095),uDay)*(1.-uBlack*.70);
 }
 return c;
}
`;
