// Shared travelling height, gradient and crest field. Visual geometry only:
// gameplay collision remains at mean sea level.
export const MARINE_SWELL_WAVES=Object.freeze([[.08,.231,1.505,.49,.4],[.66,.383,1.938,.275,2.1],[-.47,.625,2.476,.158,4.4],[1.28,1.13,3.329,.064,1.2]].map(Object.freeze));
export function sampleMarineSwell(x,z,t,{windX=1,windZ=0,rough=0,travel=0}={}){
 let length=Math.hypot(windX,windZ)||1;windX/=length;windZ/=length;
 if(!windX&&!windZ)windX=1;
 const r=Math.max(0,Math.min(1,rough)),ampMul=.78+1.51*r;
 let height=0,dx=0,dz=0,crest=0;
 for(const [angle,k,speed,mag,phase0] of MARINE_SWELL_WAVES){
  const c=Math.cos(angle),s=Math.sin(angle),a=windX*c-windZ*s,b=windX*s+windZ*c;
  const along=(x+travel)*a+z*b,across=-(x+travel)*b+z*a;
  const w1=across*.115+t*.19+phase0,w2=across*.271+along*.071-t*.16+phase0*1.6;
  const phase=k*along-speed*t+phase0+.64*Math.sin(w1)+.36*Math.sin(w2);
  const gy=.64*.115*Math.cos(w1)+.36*.271*Math.cos(w2),gx=k+.36*.071*Math.cos(w2);
  const envelope=across*.083+along*.051-t*.21+phase0;
  const env=.76+.24*Math.sin(envelope),eDer=.24*Math.cos(envelope);
  const v=Math.sin(phase),h=.5+.5*v,shaped=2*h*h-.75,deriv=2*h*Math.cos(phase);
  const amp=mag*ampMul;
  height+=amp*env*shaped;
  const du=amp*(env*deriv*gx+shaped*eDer*.051),dv=amp*(env*deriv*gy+shaped*eDer*.083);
  dx+=du*a-dv*b;dz+=du*b+dv*a;
  crest+=mag*env*Math.max(0,(v-.48)/.52);
 }
 return {height,dx,dz,crest:Math.min(1,crest)};
}
export function createMarineSwellUniforms(T){
 return {uSailing:{value:new T.Vector2(0,0)},uMarineSwell:{value:1}};
}
export const MARINE_SWELL_GLSL=`
uniform vec2 uSailing;
uniform float uMarineSwell;
vec4 swellBand(vec2 p,float t,vec2 wind,float rough,float angle,float k,float speed,float mag,float phase0){
 float c=cos(angle),s=sin(angle);
 vec2 d=vec2(wind.x*c-wind.y*s,wind.x*s+wind.y*c);
 vec2 crossDir=vec2(-d.y,d.x);
 float along=dot(p,d),across=dot(p,crossDir);
 float w1=across*.115+t*.19+phase0,w2=across*.271+along*.071-t*.16+phase0*1.6;
 float ph=along*k-speed*t+phase0+.64*sin(w1)+.36*sin(w2);
 float gy=.64*.115*cos(w1)+.36*.271*cos(w2),gx=k+.36*.071*cos(w2);
 float envelope=across*.083+along*.051-t*.21+phase0;
 float env=.76+.24*sin(envelope),eDer=.24*cos(envelope);
 float v=sin(ph),h=.5+.5*v,shape=2.*h*h-.75,deriv=2.*h*cos(ph);
 float a=mag*(.78+1.51*rough);
 vec2 slope=a*((env*deriv*gx+shape*eDer*.051)*d+(env*deriv*gy+shape*eDer*.083)*crossDir);
 return vec4(a*env*shape,slope,mag*env*max(0.,(v-.48)/.52));
}
vec4 marineSwell(vec2 p,float t,vec2 wind,float rough){
 if(uMarineSwell<.001)return vec4(0.);
 vec2 base=normalize(wind+vec2(.000001,0.));p.x+=uSailing.x;
 return uMarineSwell*(swellBand(p,t,base,rough,.08,.231,1.505,.49,.4)
 +swellBand(p,t,base,rough,.66,.383,1.938,.275,2.1)
 +swellBand(p,t,base,rough,-.47,.625,2.476,.158,4.4)
 +swellBand(p,t,base,rough,1.28,1.13,3.329,.064,1.2));
}
float marineSwellFade(float offshore,float hull,float dist){
 float edge=mix(smoothstep(.5,5.,offshore),smoothstep(-.35,4.4,offshore),hull);
 return edge*(1.-smoothstep(175.,335.,dist));
}
float marineCrestFoam(vec4 s,vec4 optical,float rough,float offshore){
 float peak=smoothstep(.35-.14*rough,.67-.17*rough,s.w);
 float coverage=smoothstep(.33,.71,optical.w+.24*(optical.z-.5));
 return peak*coverage*(.24+.67*rough)*smoothstep(.7,5.,offshore);
}
// Stationary ships still have wave-driven lap. A nonzero travel speed
// enables bow wash and turbulent propeller trails.
float marineHullWash(vec2 p,float off,float t,float rough,vec4 s,vec4 optical){
 float travelMix=clamp(uSailing.y/4.,0.,1.);
 float lapDist=.65+.53*sin(t*2.1+p.x*.19)+.65*s.x;
 float contact=(1.-smoothstep(.18,1.65+rough*.85,abs(off-lapDist)))*smoothstep(-.9,.05,off);
 float fleck=smoothstep(.29,.69,optical.w+s.w*.36);
 float lap=contact*(.30+.48*rough+.22*travelMix)*(.45+.55*fleck);
 float bow=max(0.,60.-p.x);
 float bowLine=abs(abs(p.y)-(.9+bow*.35));
 float bowWash=(1.-smoothstep(.45,2.55,bowLine))*smoothstep(0.,4.,bow)*(1.-smoothstep(24.,46.,bow));
 bowWash*=smoothstep(.1,1.7,off)*travelMix*(.55+.45*fleck)*.68;
 float aft=max(0.,-p.x-57.);
 float entry=smoothstep(0.,1.7,aft),end=1.-smoothstep(85.,145.,aft);
 float spread=4.7+aft*.22;
 float band=abs(abs(p.y)-spread-.9*sin(aft*.42-t*2.0));
 float side=(1.-smoothstep(.5,3.4+aft*.012,band))*fleck*.76;
 float prop=exp(-pow(p.y/(3.5+aft*.11),2.))*smoothstep(.24,.64,optical.z+optical.w*.32)*.77;
 return clamp(lap+bowWash+entry*end*(side+prop)*travelMix,0.,1.);
}
`;
