// One sun/sky irradiance contract for native source-lit meadow surfaces.
// Inputs are the actual world-space unit sun direction and surface normal.
// No direct-light floor: the back of an opaque surface receives only sky fill.
export const WORLD_IRRADIANCE_GLSL=`
vec3 worldIrradiance(vec3 normal,vec3 sun,float day,float direct,float warmth,float visibility,float transmission,float flash){
 vec3 n=normalize(normal);
 float ndl=dot(n,sun);
 float cosine=max(0.,ndl)+max(0.,-ndl)*transmission;
 float skyWeight=clamp(day,0.,1.);
 float hemi=.80+.20*clamp(n.y,0.,1.);
 vec3 sky=mix(vec3(.14,.20,.31),vec3(.51,.57,.64),skyWeight)*hemi;
 vec3 key=mix(vec3(1.02,.94,.80),vec3(1.25,.87,.55),warmth);
 return sky+key*direct*cosine*clamp(visibility,0.,1.)+vec3(.48*flash);
}
// Thin foliage is lit from either side; back transmission is deliberately
// weaker. Orient the normal toward the viewer, not toward the sun.
vec3 paintedReliefNormal(vec3 right,vec3 front,vec2 uv,float roundness){
 float x=clamp((uv.x-.5)*2.,-.96,.96);
 float y=clamp((uv.y-.50)*1.45,-.55,.86);
 return normalize(front*sqrt(max(.08,1.-x*x))*roundness+right*x+vec3(0.,y+.20,0.));
}
`;
