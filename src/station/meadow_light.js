import {MEADOW_CANOPY_GLSL} from './meadow_canopy_light.js';
import {WORLD_IRRADIANCE_GLSL} from '../env/world_irradiance.js';
import {SURFACE_OCCLUSION_GLSL} from '../env/surface_occlusion.js';
// Local gradient and pigment are static. Only solar and weather uniforms change.
export function meadowSlopeTexture(T,height){
 const w=384,h=240,data=new Uint8Array(w*h*4);
 const encode=x=>Math.round(Math.min(1,Math.max(0,.5+.5*x))*255);
 for(let j=0,k=0;j<h;j++)for(let i=0;i<w;i++){
   const x=63+(i+.5)/6,z=5+(j+.5)/6,d=1/6;
   data[k++]=encode((height(x-d,z)-height(x+d,z))/(2*d));
   data[k++]=encode((height(x,z-d)-height(x,z+d))/(2*d));
   data[k++]=0;data[k++]=255;
 }
 const tex=new T.DataTexture(data,w,h,T.RGBAFormat);
 tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true;
 return tex;
}
export const FIELD_LIGHT=`
uniform sampler2D fieldSlope,fieldTurf;
uniform vec3 fieldSun;
uniform vec2 fieldOrigin;
${SURFACE_OCCLUSION_GLSL}
${WORLD_IRRADIANCE_GLSL}
${MEADOW_CANOPY_GLSL}
uniform float fieldDay,fieldDirect,fieldWarm,fieldFlash,fieldMoon;
vec3 rootNormal(vec2 xz){
 vec2 uv=(xz-vec2(63.,5.))/vec2(64.,40.);
 vec2 g=texture2D(fieldSlope,uv).rg*2.-1.;
 g*=1.-smoothstep(.45,.50,max(abs(uv.x-.5),abs(uv.y-.5)));
 return normalize(vec3(g.x,1.,g.y));
}
float fieldVisibility(vec3 localPoint){
 vec3 worldPoint=localPoint+vec3(fieldOrigin.x,0.,fieldOrigin.y);
 float coverage=surfaceCoverage(worldPoint);
 float nearVisibility=1.-coverage*surfaceOcclusion(worldPoint,1.-smoothstep(.12,.58,fieldSun.y));
 return min(nearVisibility,meadowCanopyVisibility(localPoint,fieldSun));
}
float fieldReceiver(){return step(.025,fieldDirect)*step(.005,uSurfaceShadow);}
vec3 fieldLightWithTransmission(vec3 normal,vec3 localPoint,float transmission){
 return worldIrradiance(normal,fieldSun,fieldDay,fieldDirect,fieldWarm,fieldVisibility(localPoint),transmission,fieldFlash,fieldMoon);
}
vec3 fieldLight(vec3 normal,vec3 localPoint){
 return fieldLightWithTransmission(normal,localPoint,0.);
}
vec3 pasture(vec2 xz){
 vec2 uv=xz/3.9;
 return mix(texture2D(fieldTurf,uv).rgb,texture2D(fieldTurf,mat2(.8,.6,-.6,.8)*uv*.68).rgb,.26);
}
vec3 leafTone(vec2 xz,float tone){
 vec3 grass=mix(pasture(xz),vec3(.43,.45,.235),.28)*vec3(.82,.80,.88);
 return grass*clamp(tone,.48,1.58);
}
`;
