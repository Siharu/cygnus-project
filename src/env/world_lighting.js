// Canonical celestial sources for the entire world. ENV owns one reusable
// frame; scene modules consume it and never rotate or attenuate it again.
// Palette/calibration of authored art is a material concern, not a source.
import {rotateDomeDir} from '../station/day_night.js';
const sat=x=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0));
const smooth=(a,b,x)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t);};
const mix=(a,b,t)=>a+(b-a)*t;
const objectDir=()=>({x:0,y:1,z:0});
const source=()=>({dir:objectDir(),color:[1,1,1],intensity:0,direct:0,up:false,elev:0});
const scratch=[0,1,0];
function rotateUnit(input,yaw,out){
 rotateDomeDir(input,yaw,scratch);const len=Math.hypot(...scratch)||1;
 out.x=scratch[0]/len;out.y=scratch[1]/len;out.z=scratch[2]/len;return out;
}
function rgb(hex,out){out[0]=((hex>>16)&255)/255;out[1]=((hex>>8)&255)/255;out[2]=(hex&255)/255;}
function assignDir(a,b){a.x=b.x;a.y=b.y;a.z=b.z;}
export function createWorldLightFrame(){
 return {sun:source(),moon:{...source(),phase:0,illum:0},key:{...source(),body:'sun',shadowStrength:0,warmth:0},
   day:0,twilight:0,skyDay:0,skyFill:0,cloud:0,rain:0,black:0,flash:0,transmission:1,nightGlow:0,yaw:0,ready:false};
}
// Solar and lunar powers are independent. A single active shadow atlas uses
// the old body handoff, with its ENERGY fading to zero, not a fake zenith dir.
export function updateWorldLightFrame(frame,tod={},weather={},yaw=0){
 tod=tod||{};weather=weather||{};
 const a=frame.sun,m=frame.moon,k=frame.key;
 rotateUnit(tod.sunDir??[.45,.2,.87],yaw,a.dir);
 rotateUnit(tod.moonDir??[0,-1,0],yaw,m.dir);
 const sy=a.dir.y,my=m.dir.y;
 a.up=sy>0;m.up=my>0;a.elev=Math.asin(sat((sy+1)*.5)*2-1);m.elev=Math.asin(sat((my+1)*.5)*2-1);
 m.phase=Number.isFinite(tod.moonPhase)?tod.moonPhase:0;
 m.illum=sat(Number.isFinite(tod.moonIllum)?tod.moonIllum:.5*(1-Math.cos(m.phase*Math.PI*2)));
 frame.yaw=yaw;frame.day=sat(tod.daylight??smooth(-.04,.28,sy));frame.twilight=sat(tod.twilight??0);
 frame.cloud=sat(weather.cloud??0);frame.rain=sat(weather.rain??0);frame.black=sat(weather.black??0);frame.flash=sat(weather.flash??0);
 // Direct weather transmittance defined ONCE, intentionally matching the
 // established meadow calibration. Never multiply the already weathered WX.sun.
 frame.transmission=(1-.82*frame.cloud)*(1-.9*frame.rain)*(1-frame.black);
 frame.skyDay=frame.day*(1-.12*frame.cloud-.20*frame.rain-.45*frame.black);
 const moonUp=smooth(0,.09,my);
 frame.skyFill=(.095+.085*m.illum*moonUp)*(1-frame.day)+frame.skyDay;
 a.direct=smooth(0,.14,sy)*frame.transmission;
 m.direct=(.37/.92)*m.illum*moonUp*(1-smooth(-.08,-.03,sy))*frame.transmission;
 a.intensity=.92*a.direct;m.intensity=.92*m.direct;
 rgb(tod.solarHex??tod.sunHex??0xfaf0dc,a.color);
 // Low lunar altitude warms naturally; no phase-independent lunar key.
 const moonHigh=smooth(0,.18,my);
 m.color[0]=mix(.92,.65,moonHigh);m.color[1]=mix(.78,.80,moonHigh);m.color[2]=mix(.64,1,moonHigh);
 k.body=tod.activeBody==='moon'||(tod.activeBody==null&&sy<=-.03)?'moon':'sun';
 const selected=k.body==='moon'?m:a;
 assignDir(k.dir,selected.dir);k.color[0]=selected.color[0];k.color[1]=selected.color[1];k.color[2]=selected.color[2];
 k.direct=selected.direct;k.intensity=selected.intensity;k.up=selected.up;k.elev=selected.elev;
 k.shadowStrength=sat(tod.shadowStrength??1)*smooth(0,.025,k.direct)*Number(k.up);
 k.warmth=k.body==='sun'?(1-smooth(.10,.46,sy))*a.direct:0;
 delete k.shaftScale;
 frame.nightGlow=(1-smooth(-.21,-.065,sy))*(1-frame.black);
 frame.ready=true;
 return frame;
}
// Existing event hooks may change key or individual source. Preserve explicit
// key overrides, and derive normalized direct gain from the final intensity.
export function finalizeWorldLightFrame(frame,before=null){
 const k=frame.key;
 if(before&&k.intensity===before.intensity&&k.body===before.body&&k.dir.x===before.x&&k.dir.y===before.y&&k.dir.z===before.z){
  const s=k.body==='moon'?frame.moon:frame.sun;
  k.intensity=s.intensity;assignDir(k.dir,s.dir);
  if(k.color[0]===before.r&&k.color[1]===before.g&&k.color[2]===before.b)k.color.splice(0,3,...s.color);
 }
 k.direct=Math.max(0,k.intensity/.92);k.up=k.dir.y>0;k.elev=Math.asin(Math.max(-1,Math.min(1,k.dir.y)));
 k.shadowStrength=sat(k.shadowStrength)*Number(k.up&&k.direct>.001);
 return frame;
}
export function readWorldLight(tod,weather,options={}){
 return options.worldLight?.ready?options.worldLight:updateWorldLightFrame(createWorldLightFrame(),tod,weather,options.skyYaw??0);
}
export const directionArray=s=>[s.dir.x,s.dir.y,s.dir.z];

// One sun/sky irradiance contract for native source-lit meadow surfaces.
// Inputs are the actual world-space unit sun direction and surface normal.
// No direct-light floor: the back of an opaque surface receives only sky fill.
export const WORLD_IRRADIANCE_GLSL=`
vec3 worldIrradiance(vec3 normal,vec3 sun,float day,float direct,float warmth,float visibility,float transmission,float flash,float moon){
 vec3 n=normalize(normal);
 float ndl=dot(n,sun);
 float cosine=max(0.,ndl)+max(0.,-ndl)*transmission;
 float skyWeight=clamp(day,0.,1.);
 float hemi=.80+.20*clamp(n.y,0.,1.);
 vec3 sky=mix(vec3(.14,.20,.31),vec3(.51,.57,.64),skyWeight)*hemi;
 vec3 key=mix(mix(vec3(1.02,.94,.80),vec3(1.25,.87,.55),warmth),vec3(.65,.80,1.10),moon);
 return sky+key*direct*cosine*clamp(visibility,0.,1.)+vec3(.48*flash);
}
vec3 worldIrradiance(vec3 normal,vec3 sun,float day,float direct,float warmth,float visibility,float transmission,float flash){
 return worldIrradiance(normal,sun,day,direct,warmth,visibility,transmission,flash,0.);
}
// Thin foliage is lit from either side; back transmission is deliberately
// weaker. Orient the normal toward the viewer, not toward the sun.
vec3 paintedReliefNormal(vec3 right,vec3 front,vec2 uv,float roundness){
 float x=clamp((uv.x-.5)*2.,-.96,.96);
 float y=clamp((uv.y-.50)*1.45,-.55,.86);
 return normalize(front*sqrt(max(.08,1.-x*x))*roundness+right*x+vec3(0.,y+.20,0.));
}
`;
