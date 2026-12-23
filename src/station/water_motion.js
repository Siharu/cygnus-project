// Water-only weather adapter. Wind direction is world X/Z, rain is actual
// precipitation, never cloud cover. Dry still water adds no extra waves.
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const finite=(x,f)=>Number.isFinite(x)?x:f;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
export function waterWeatherState(w={},out={}){
 const speed=clamp(finite(w.windNow,finite(w.wind,1)),0,5);
 let dx=finite(w.wdx,1),dz=finite(w.wdz,0),len=Math.hypot(dx,dz);
 if(len<1e-6){dx=1;dz=0;len=1;}
 const rain=clamp(finite(w.rain,0),0,1),wind=smooth(.80,2.8,speed);
 out.speed=speed;out.dx=dx/len;out.dz=dz/len;out.rain=rain;
 out.wind=wind;out.rough=clamp(.79*wind+.21*rain,0,1);out.black=clamp(finite(w.black,0),0,1);
 return out;
}
export function createWaterMotion(T){
 const uniforms={uWaterWind:{value:new T.Vector2(1,0)},uWaterDrift:{value:new T.Vector2()},uWaterMotion:{value:new T.Vector4()}};
 const w={};let last=null;
 return {uniforms,update(weather,t){
   waterWeatherState(weather,w);
   const dt=last===null||!Number.isFinite(t)?0:clamp(t-last,0,.15);
   if(Number.isFinite(t))last=t;
   const drift=uniforms.uWaterDrift.value,adv=(.34+.62*w.speed)*dt;
   drift.x+=w.dx*adv;drift.y+=w.dz*adv;
   uniforms.uWaterWind.value.set(w.dx,w.dz);
   uniforms.uWaterMotion.value.set(w.wind,w.rain,w.rough,w.black);
 }};
}
// A positive offshore distance ALWAYS means deeper water, regardless of map orientation.
// For a constant swell phase off*frequency + seconds*rate, matching crests
// have d(off)/dt=-rate/frequency. Wind does not enter this dominant phase.
export function shoreOffshoreDistance(z,coastZ,seaSign){
 return (z-coastZ)*seaSign;
}
export function shoreSwellPhase(off,frequency,rate,seconds){
 return off*frequency+rate*seconds;
}
export function shoreBreakerDistance(roll,range,shoreOffset=1){
 return shoreOffset+(1-roll)*range;
}
// x/y = surface slopes in world-space X/Z, z = sparse crest strength.
export const WATER_MOTION_GLSL=`
uniform vec2 uWaterWind,uWaterDrift;
uniform vec4 uWaterMotion;
// Coast-local phase frame: the first coordinate runs along the waterline,
// the second is signed offshore distance. Advancing clock moves the large
// swell toward land; wind only supplies fine capillary waves in waterChop.
float shoreOffshore(float z,float coastZ,float seaSign){
 return (z-coastZ)*seaSign;
}
vec2 shoreSwellUV(float along,float off,vec2 frequency,float rate,float clock){
 return vec2(along*frequency.x,off*frequency.y+clock*rate);
}
vec2 shoreLandward(float coastSlope,float seaSign){
 return normalize(vec2(seaSign*coastSlope,-seaSign));
}
float shoreBreaker(float roll,float range,float shoreOffset){
 return shoreOffset+(1.-roll)*range;
}

vec3 waterChop(vec2 p,float scale){
 float rough=uWaterMotion.z;
 if(rough<.0001)return vec3(0.);
 vec2 d=uWaterWind,c=vec2(-d.y,d.x),q=(p-uWaterDrift)*scale;
 vec2 k=normalize(d+.43*c),l=normalize(d-.67*c);
 float f0=dot(q,d)*2.15+.42*sin(dot(q,c)*.85);
 float f1=dot(q,k)*4.55+1.1+.28*sin(dot(q,l)*1.23);
 float f2=dot(q,l)*7.35+2.3+.21*sin(dot(q,d)*1.82);
 vec2 slope=d*cos(f0)*.48+k*cos(f1)*.29+l*cos(f2)*.15;
 float crest=smoothstep(.72,.94,.5+.5*(sin(f0)*.58+sin(f1)*.27+sin(f2)*.15));
 return vec3(slope,crest)*rough;
}
float waterHash(vec2 p){p=fract(p*vec2(127.1,311.7));p+=dot(p,p+37.13);return fract(p.x*p.y);}
vec3 waterRain(vec2 p,float clock,float fade){
 float rain=uWaterMotion.y;
 if(rain<.012||fade<.001)return vec3(0.);
 vec3 drops=vec3(0.);vec2 base=p*2.3;
 for(int i=0;i<2;i++){
   vec2 g=base+float(i)*vec2(.43,.67),cell=floor(g);
   float seed=waterHash(cell+float(i)*13.17),seed2=waterHash(cell+vec2(17.4,8.1));
   float live=step(seed,.07+.62*rain),age=fract(clock*(1.00+.25*seed2)+seed*11.7);
   vec2 rel=fract(g)-.5+vec2(seed-.5,seed2-.5)*.17;
   float r=max(.001,length(rel)),band=r-age*.35;
   float edge=exp(-abs(band)*39.)*(1.-age)*smoothstep(.025,.115,age)*live;
   drops.xy+=(rel/r)*sin(band*80.)*edge;
   drops.z+=edge;
 }
 return drops*(rain*fade);
}
`;
