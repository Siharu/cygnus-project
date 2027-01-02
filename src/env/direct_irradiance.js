// Shared energy split for art already carrying its own painted exposure.
// The key adds energy only on visible, sun-facing surfaces. Ambient sky fill
// is independent of that direct key; don't multiply a second dark shadow mask.
const clamp=x=>Math.max(0,Math.min(1,x));
export function directIrradiance(incidence,visibility,power,dusk=0){
 const d=clamp(incidence)*clamp(visibility),p=clamp(power),t=clamp(dusk);
 const sky=[.72,.83,.99],sun=[1.24,1.04,.53],gold=[1.48,.76,.30];
 return sky.map((s,i)=>1+(s+(sun[i]+(gold[i]-sun[i])*t)*d-1)*p);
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
float directSunPower(float sunHeight,float day,float rain,float cloud){
  float solarGate=smoothstep(.012,.13,sunHeight);
  float available=max(clamp(day,0.,1.),.72*smoothstep(.022,.16,sunHeight));
  return solarGate*available*
    (1.-.81*clamp(rain,0.,1.))*(1.-.74*smoothstep(.34,.94,cloud));
}
`;
