// Shared energy split for art already carrying its own painted exposure.
// The key adds energy only on visible, sun-facing surfaces. Ambient sky fill
// is independent of that direct key; don't multiply a second dark shadow mask.
const clamp=x=>Math.max(0,Math.min(1,x));
export function directIrradiance(incidence,visibility,power,dusk=0){
 const d=clamp(incidence)*clamp(visibility),p=clamp(power),t=clamp(dusk);
 const sky=[.72,.83,.99],sun=[1.24,1.04,.53],gold=[1.48,.76,.30];
 return sky.map((s,i)=>1+(s+(sun[i]+(gold[i]-sun[i])*t)*d-1)*p);
}
export function authoredSurfaceIrradiance(incidence,visibility,power,dusk=0){
 const p=clamp(power),t=clamp(dusk),x=clamp((p-.10)/.56),envelope=x*x*(3-2*x);
 const sun=[1.05,.91,.68],gold=[1.67,.81,.28],ambient=[.48,.585,.695];
 const direct=clamp(incidence)*clamp(visibility)*p;
 return ambient.map((v,i)=>1+(v-1)*envelope+(sun[i]+(gold[i]-sun[i])*t)*direct);
}
export const DIRECT_IRRADIANCE_GLSL=`
vec3 worldIrradiance(float incidence,float visibility,float power,float dusk){
  float direct=clamp(incidence,0.,1.)*clamp(visibility,0.,1.);
  // A shaded face still receives substantial cool sky energy. The sunlit
  // face adds a separate warm key, rather than toning down the entire art.
  vec3 sky=vec3(.72,.83,.99);
  vec3 key=mix(vec3(1.24,1.04,.53),vec3(1.48,.76,.30),clamp(dusk,0.,1.));
  return mix(vec3(1.),sky+key*direct,clamp(power,0.,1.));
}
// Reference-tested surface lighting: sky remains a cool source while
// the low-frequency warm key is separately shadowed at the material.
vec3 authoredSurfaceIrradiance(float incidence,float visibility,float power,float dusk){
  float envelope=smoothstep(.10,.66,clamp(power,0.,1.));
  vec3 sky=mix(vec3(1.),vec3(.48,.585,.695),envelope);
  vec3 key=mix(vec3(1.05,.91,.68),vec3(1.67,.81,.28),clamp(dusk,0.,1.));
  return sky+key*clamp(incidence,0.,1.)*clamp(visibility,0.,1.)*power;
}
float directSunPower(float sunHeight,float day,float rain,float cloud){
  float solarGate=smoothstep(.012,.13,sunHeight);
  float available=max(clamp(day,0.,1.),.72*smoothstep(.022,.16,sunHeight));
  return solarGate*available*
    (1.-.81*clamp(rain,0.,1.))*(1.-.74*smoothstep(.34,.94,cloud));
}
`;
