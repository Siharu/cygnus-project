// Scene art tuning. Placement parameters are read at scene construction;
// atmosphere parameters are live uniforms. No gameplay or collision changes.
export const MEADOW_LOOK={flowerNoiseScale:.115,flowerThreshold:.43,grassDensity:.83,
 fogStart:38,fogEnd:270,fogColor:0x9eb8c9};
const clamp=v=>Math.max(0,Math.min(1,v));
const smooth=(a,b,v)=>{let t=clamp((v-a)/(b-a));return t*t*(3-2*t)};
const hash=(x,z,k)=>{let h=Math.imul(x+317,374761393)^Math.imul(z+911,668265263)^Math.imul(k+23,2246822519);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295};
export function meadowNoise(x,z,k=0){const i=Math.floor(x),j=Math.floor(z),u=smooth(0,1,x-i),v=smooth(0,1,z-j);
 const a=hash(i,j,k)*(1-u)+hash(i+1,j,k)*u,b=hash(i,j+1,k)*(1-u)+hash(i+1,j+1,k)*u;return a*(1-v)+b*v}
export function meadowClearing(x,z){const w=(z-25.1-.85*Math.sin((x-91)*.15))/1.85,d=(x-90.8)/4.0;return (1-smooth(.68,1.25,Math.hypot(w,d)))*.94}
const colors=['blue','white','yellow','pink','red','lavender','orange','lupine','cream'];
export function meadowDrift(x,z,look=MEADOW_LOOK){
 const k=look.flowerNoiseScale, n=.75*meadowNoise(x*k,z*k,19)+.25*meadowNoise(x*k*2.4,z*k*2.4,71);
 const cover=smooth(look.flowerThreshold-.14,look.flowerThreshold+.15,n+.07*meadowNoise(x*.53,z*.53,49))*(1-meadowClearing(x,z));
 // Separate low frequency fields, with dominant species selected per drift.
 let best=-1,color='yellow';for(let i=0;i<colors.length;i++){
  const score=meadowNoise(x*k*.74,z*k*.74,109+i*13)+.14*meadowNoise(x*k*1.5,z*k*1.5,211+i*17);
  if(score>best){best=score;color=colors[i]}}
 // Small coherent companion-species colonies, rather than random confetti.
 const lavender=meadowNoise(x*k*2.1,z*k*2.1,503);
 const cream=meadowNoise(x*k*2.1,z*k*2.1,509);
 if(lavender>.74)color='lavender';else if(cream>.76)color='cream';
 // Smaller companion colonies along the edges of the worn turf.
 const patch=meadowNoise(x*.36,z*.36,114);
 if(patch>.67)color='white';
 else if(patch<.28)color='yellow';
 return {cover,color};
}
export const MEADOW_AIR_GLSL=`
uniform vec3 uMeadowAirColor;
uniform vec2 uMeadowAirRange;
float meadowAir(float depth){return smoothstep(uMeadowAirRange.x,max(uMeadowAirRange.x+1.,uMeadowAirRange.y),depth);}
vec3 meadowAerial(vec3 c,float depth,float day,float obscure){float d=meadowAir(depth)*day*(1.-obscure);float l=dot(c,vec3(.25,.65,.10));return mix(mix(c,vec3(l),d*.24),uMeadowAirColor,d*.76);}
`;
