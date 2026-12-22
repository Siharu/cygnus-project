// Optional, deliberately restrained lens response to a visible solar disc.
// Visibility comes from the real sky shader and opaque depth, not brightness.
const clamp=x=>Math.min(1,Math.max(0,x));
const sm=(a,b,x)=>{const p=clamp((x-a)/(b-a));return p*p*(3-2*p)};
export function updateSunFlare(out,{env,cam,view=0,outdoors=false,hang=false,reduced=false,halos=true,quality=1}={}){
  out.set(0,0,0,0);
  if(!outdoors||hang||reduced||!halos||!(view>0||cam?.isPerspectiveCamera)||env?.key?.body!=='sun'||env?.events?.length||!(env?.quality?.tier>0)||quality<=0)return out;
  const dir=env.sun?.dir;
  if(!dir||dir.y<=.025||!cam?.matrixWorldInverse||!cam.projectionMatrix)return out;
  const mist=clamp(env.wx?.mist??0),rain=clamp(env.wx?.rain??0),storm=clamp(env.wx?.storm??0),black=clamp(env.wx?.black??0);
  let power=sm(.025,.13,dir.y)*(1-sm(.05,.60,mist))*(1-sm(.02,.38,rain))*(1-sm(.01,.40,storm))*(1-black)*clamp(quality);
  if(power<.003)return out;
  out.set(dir.x,dir.y,dir.z,0).applyMatrix4(cam.matrixWorldInverse).applyMatrix4(cam.projectionMatrix);
  if(out.w<=.15)return out.set(0,0,0,0);
  const x=.5+.5*out.x/out.w,y=.5+.5*out.y/out.w;
  const edge=Math.min(x,y,1-x,1-y);
  if(edge<=.025)return out.set(0,0,0,0);
  power*=sm(.025,.12,edge);
  return out.set(x,y,power,0);
}
export const SUN_FLARE_DECL_GLSL=`
uniform vec4 uSunFlare;
float sunMarker(vec2 p){
  float openSky=step(.99995,texture2D(uReceiverDepth,p).r);
  return openSky*clamp(1.-texture2D(t,p).a,0.,1.);
}
`;
export const SUN_FLARE_GLSL=`
if(uSunFlare.z>.003 && uAir.x==2. && uPer>.5 && uHasDepth){
  vec2 source=uSunFlare.xy, tap=px*2.;
  float center=sunMarker(source);
  float neighbours=(sunMarker(source+vec2(tap.x,0.))+sunMarker(source-vec2(tap.x,0.))+sunMarker(source+vec2(0.,tap.y))+sunMarker(source-vec2(0.,tap.y)))*.25;
  float visible=smoothstep(.62,.93,min(center,neighbours));
  // Restrained optical veiling light, no anamorphic streaks or fake ghosts.
  vec2 delta=(u-source)*vec2(px.y/max(.000001,px.x),1.);
  float d2=dot(delta,delta);
  float glow=.047*exp(-d2/.00085)+.020*exp(-d2/.013);
  c+=vec3(1.,.80,.56)*min(.067,glow)*visible*uSunFlare.z;
}
`;
