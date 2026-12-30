import {isTide} from './layout.js'
import {registerSkyEvent,unregisterSkyEvent} from '../../env/env.js'
export const skyNames=['Survey','Second dusk','Four carriers','Upper city','Upfall','The opening','Undertide','Maelstrom','Woodcut','Redout']
const ID='tide.sky'
export const skyState={mode:0,weight:0,t:0,reduced:false}
export function selectSky(map,zone){
 return isTide(map)?zone?.skyMode||0:0
}
export function advanceSky(dt,want,calm=false){
 const s=skyState
 s.t+=dt*(calm?.12:1);s.reduced=calm
 if(!want){if(s.mode)unregisterSkyEvent(ID);s.weight=0;s.mode=0;return}
 if(s.mode!==want&&s.weight>0){s.weight=Math.max(0,s.weight-1.45*dt);return}
 if(!s.mode)registerSkyEvent({id:ID,apply(env){
  const tint=s.mode===2||s.mode===6?[.11,.34,.39]:s.mode===8?[.76,.61,.38]:s.mode>=4?[.49,.048,.061]:[.46,.23,.19]
  for(let k=0;k<3;k++){
   env.sky.horizon[k]+=(tint[k]-env.sky.horizon[k])*.43*s.weight
   env.sky.zenith[k]+=(.22*tint[k]-env.sky.zenith[k])*.52*s.weight
  }
 }})
 s.mode=want;s.weight=Math.min(1,s.weight+dt*.64)
}
export const WRONG_SKY=`
uniform vec4 uWrong;
vec3 wrongSky(vec3 original,vec3 v){
 float mode=uWrong.x,t=uWrong.z;
 if(mode<.5||v.y<-.02||uWrong.y<=0.)return original;
 vec2 p=vec2(atan(v.x,v.z),asin(clamp(v.y,-1.,1.)));
 float n=cfFbm(p*vec2(3.,7.)+vec2(.09*t,3.),3.)-.5;
 float rip=cfFbm(p*vec2(8.,13.)+vec2(-.071*t,n*3.),3.)-.5;
 vec3 c=original;
 if(mode<1.5){
  for(int i=0;i<2;i++){
   float j=float(i);
   float d=length(p-vec2(-.23+.44*j,.115+.13*j+.019*sin(.31*t+3.*j)));
   c+=vec3(1.,.52,.17)*(.77+.25*n)*(1.-smoothstep(.029,.034,d)+.48/(1.+d*d*186.));
  }
 }else if(mode<2.5){
  c=c*.32+vec3(.003,.016,.047);
  for(int i=0;i<4;i++){
   float j=float(i);
   float d=p.y-.1-j*.071-.04*sin(6.*p.x+.63*t+j*.7)-.019*cos(18.*p.x+j*.6-t*.29)-.048*n;
   float beat=pow(max(0.,cos(t*1.9635-j*1.12)),12.);
   float veil=(1./(1.+d*d*5700.)+.58*smoothstep(-.08,.0,d)*(1.-smoothstep(.0,.02,d)))*(.52+beat);
   c+=vec3(.09,.65,.52)*veil*(.6+.44*cfNoise(vec2(117.*p.x+t,2.+j)));
  }
 }else if(mode<3.5){
  c*=vec3(.57,.6,.91);
  for(int i=0;i<3;i++){
   float h=float(i);
   vec2 uv=vec2(p.x+.024*sin(t*.23+h),p.y)*vec2(22.+8.*h,1.);
   float x=floor(uv.x),r=fract(sin(x*23.47+h*71.1)*5821.23);
   float edge=.098+r*.19+h*.041+.026*sin(t*.32+x*.1);
   float inBlock=step(edge,uv.y)*step(.04,fract(uv.x));
   if(r>.82&&abs(fract(uv.x)-.5)<.021)inBlock=step(edge-.07,uv.y);
   float lit=step(.83,fract(sin(floor(uv.x*6.)*31.+floor(uv.y*105.)*97.)*851.));
   lit*=step(.46,fract(uv.x*6.))*step(.41,fract(uv.y*105.));
   c=mix(c,vec3(.016,.018,.044)+vec3(.81,.33,.09)*lit,inBlock*(.5+.11*h));
  }
  c+=vec3(.12,.105,.17)*smoothstep(-.12,.36,rip+n);
 }else if(mode<5.5){
  float edge=p.y-.21-.14*n-.08*rip;
  if(mode>4.5)edge=p.y+abs(p.x+.073*sin(p.y*19.+t*.7))*.46-.155-.11*n-.095*rip;
  c=vec3(.285,.011,.019)*(1.04+1.5*n)+original*.16;
  float veins=sin(119.*p.y+12.*sin(11.*p.x+.33*t)+rip*8.+t*1.4);
  vec3 depth=vec3(.009,.003,.015)+vec3(.19,.014,.031)*smoothstep(.77,1.,veins)*(.4+n);
  c=mix(c,depth,smoothstep(-.004,.01,edge))+vec3(.94,.22,.052)/(1.+edge*edge*12038.);
  if(mode<4.5){
   vec2 drops=vec2(p.x*351.,(p.y-t*.18)*18.);
   c*=1.-.77*step(.87,cfNoise(floor(drops)))*step(.68,fract(drops.x))*step(.33,fract(drops.y));
  }
 }else{
  vec2 q=(p-vec2(.06*sin(.45*t),.155+.02*cos(t*.63)))*vec2(1.,1.72);
  float r=length(q),a=atan(q.y,q.x),w=2.7/(.24+r);
  vec2 flow=vec2(a+w+.49*t,r*8.-t*.33);
  float fold=cfFbm(vec2(2.*cos(flow.x),2.*sin(flow.x))+flow.y*.33,3.);
  float strand=sin(5.*a+5.*w+2.2*t+fold*6.+rip*3.);
  float band=abs(strand+.37*sin(3.*a-w-t*1.3)+n*.38);
  float light=(.26+fold*.5+.53/(1.+band*band*141.)+.34*rip)*smoothstep(.03,.44,r);
  c=vec3(.012,.009,.036)+vec3(.37,.062,.038)*light+vec3(1.,.38,.08)*pow(max(0.,light),4.);
  if(mode<6.5)c=vec3(.006,.016,.048)+vec3(.12,.7,.57)*light*light*(.67+.33*cos(a*15.+rip));
  else if(mode<8.5&&mode>7.5){
   float cut=step(.39,fold+.21*strand+.4*rip)*step(.052,band);
   c=mix(vec3(.021,.016,.02),vec3(.81,.64,.41),cut);
   if(r<.18+.02*rip)c=vec3(.68,.021,.024);
  }else if(mode>8.5){
   float d=r-.49-.086*n-.06*rip-.01*sin(p.y*205.+t);
   c=vec3(.008,.001,.009)+vec3(.72,.015,.024)*(1./(1.+970.*d*d)+smoothstep(.0,.1,d)*light);
  }
 }
 return mix(original,c,uWrong.y*smoothstep(-.013,.052,v.y));
}
`
