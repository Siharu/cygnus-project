// Terrain-conforming native woodland water. The same painted bed survives
// through the translucent littoral, and actual mirror + celestial/weather
// optics supply depth rather than an opaque blue/teal ellipse.
import {SKY_GLSL} from './city_sea.js';
import {createWaterMotion,WATER_MOTION_GLSL} from './water_motion.js';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const BED_MIN=-2,BED_SPAN=4;
export function createSecretBedField(T,terrain,cols,rows,waterY){
 const pos=terrain.attributes.position,gridX=cols+1,gridZ=rows+1;
 if(pos.count!==gridX*gridZ)throw new Error('Water depth lattice must match rendered terrain vertices');
 const start=new T.Vector2(pos.getX(0),pos.getZ(0));
 const span=new T.Vector2(pos.getX(gridX-1)-start.x,pos.getZ(pos.count-1)-start.y);
 if(span.x<=0||span.y<=0)throw new Error('Water depth lattice must run from southwest to northeast in row-major order');
 const data=new Uint8Array(pos.count);
 for(let i=0;i<pos.count;i++)data[i]=Math.round(clamp((waterY-pos.getY(i)-BED_MIN)/BED_SPAN,0,1)*255);
 const texture=new T.DataTexture(data,gridX,gridZ,T.RedFormat,T.UnsignedByteType);
 texture.colorSpace=T.NoColorSpace;texture.flipY=false;texture.minFilter=texture.magFilter=T.LinearFilter;texture.generateMipmaps=false;texture.needsUpdate=true;
 function sampleVertex(i){return data[i]/255*BED_SPAN+BED_MIN;}
 return {texture,start,span,grid:new T.Vector2(gridX,gridZ),sampleVertex,dispose:()=>texture.dispose()};
}
export const SECRET_WATER_VERTEX=`varying vec3 vWorld;void main(){vec4 w=modelMatrix*vec4(position,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
export const SECRET_WATER_FRAGMENT=`varying vec3 vWorld;
uniform vec2 uOrigin,uBedStart,uBedSpan,uBedGrid;uniform vec4 uPool;
uniform float uWaterTime,uRain,uEvent,uBloodPool,uPondThreat;uniform vec4 uPondPulse;uniform vec3 uFog,uZenith,uHorizon,uSunTint,uMoonTint;
uniform sampler2D uBed,uMirror;uniform mat4 uMirrorVP;uniform float uMirrorReady;
${SKY_GLSL}${WATER_MOTION_GLSL}
void main(){
 vec2 local=vWorld.xz-uOrigin,q=local-uPool.xy,e=q/uPool.zw;float a=atan(e.y,e.x);
 // Identical shape to arenaPoolMetric: the terrain itself decides wet depth.
 float metric=length(e)-.045*sin(a*3.+.7)-.025*cos(a*7.);
 float shore=(metric-1.)*min(uPool.z,uPool.w);if(shore>.45)discard;
 vec2 bedUV=((local-uBedStart)/uBedSpan*(uBedGrid-1.)+.5)/uBedGrid;
 float signedDepth=texture2D(uBed,clamp(bedUV,.001,.999)).r*4.-2.;
 float depth=max(0.,signedDepth),wetEdge=smoothstep(.012,.19,depth)*(1.-smoothstep(.025,.40,shore));
 if(wetEdge<.003)discard;
 float deep=smoothstep(.08,.71,depth),dist=length(cameraPosition-vWorld);
 vec3 eye=normalize(cameraPosition-vWorld);
 vec3 chop=waterChop(local,.62),rain=waterRain(local,uWaterTime,1.-smoothstep(18.,70.,dist));
 vec2 calm=vec2(sin(local.y*1.31+local.x*.27+uWaterTime*.48)+.35*cos(local.x*2.4-local.y*.75-uWaterTime*.33),
                cos(local.y*1.65-local.x*.24+uWaterTime*.53)+.33*sin(local.x*2.15+local.y*.56+uWaterTime*.39))*.48;
 float shoalWave=sin(shore*10.7+uWaterTime*1.25+sin(a*13.))*exp(-abs(shore+.65)*1.0);
 vec2 outward=normalize(e+vec2(.001));
 float blood=uBloodPool*smoothstep(.05,.85,uPondThreat);
 float pulseDist=length(local-uPondPulse.xy),pulseAge=uPondPulse.z;
 vec2 radial=normalize(local-uPondPulse.xy+vec2(.001));
 float waveDist=pulseDist-pulseAge*4.6;
 float impulse=uBloodPool*uPondPulse.w*exp(-pulseAge*.87)*sin(waveDist*5.8)*exp(-waveDist*waveDist*.8);
 vec2 slopes=(calm*.027+chop.xy*.12+rain.xy*.095+outward*.009*shoalWave)*mix(1.,.43,blood)+radial*impulse*.075;
 vec3 N=normalize(vec3(slopes.x,1.,slopes.y)),refl=reflect(-eye,N);
 // This clearing uses yaw=0 (unlike Deepwood's pi); celestial reflection
 // direction remains aligned with the dome and material-local sun.
 vec3 csky=skyCol(refl,uFog,uRain,uWaterTime);
 csky=mix(csky,mix(uHorizon,uZenith,smoothstep(0.,.7,refl.y)),uEvent*.60);
 vec4 m=uMirrorVP*vec4(vWorld,1.);
 vec2 uv=m.xy/max(.001,m.w)*.5+.5+calm*vec2(.003,.007)+chop.xy*.020+rain.xy*.010;
 float inside=smoothstep(0.,.025,uv.x)*smoothstep(0.,.025,uv.y)*(1.-smoothstep(.975,1.,uv.x))*(1.-smoothstep(.975,1.,uv.y))*step(.001,m.w);
 vec3 mirror=texture2D(uMirror,clamp(uv,.001,.999)).rgb;
 csky=mix(csky,mirror,inside*uMirrorReady*(1.-.24*uWaterMotion.z));
 float fres=pow(1.-clamp(dot(eye,N),0.,1.),3.);
 // Muted dark minerals rather than a colored water mask. The warm red event
 // appears in actual reflections and sky light, not a uniform hue wash.
 vec3 deepWater=mix(vec3(.018,.030,.035),vec3(.065,.083,.074),uDay);
 vec3 mineral=mix(vec3(.045,.044,.037),vec3(.18,.164,.124),uDay);
 // Only the rear tarn changes absorption. Dark blood keeps the native bed
 // depth and the physically reflected sky rather than painting an opaque disk.
 float density=.5+.5*sin(local.x*.76+local.y*.53+sin(local.y*1.35-uWaterTime*.22));
 mineral=mix(mineral,mix(vec3(.12,.026,.020),vec3(.22,.048,.029),density),blood);
 deepWater=mix(deepWater,mix(vec3(.034,.005,.009),vec3(.083,.010,.012),density),blood);
 vec3 waterColour=mix(mineral,deepWater,deep);
 float reflectance=(.26+.70*fres)*mix(.36,1.,deep)*(1.-.19*uWaterMotion.z);
 vec3 c=mix(waterColour,csky,reflectance*mix(1.,.78,blood));
 c+=abs(impulse)*vec3(.12,.035,.024)*(.15+.85*blood);
 float rippleBand=sin(local.y*4.3+local.x*.73+uWaterTime*.9+sin(local.x*.51+local.y*.17));
 c*=1.+rippleBand*.027*deep*(.38+uDay)*(1.+uWaterMotion.z*.6);
 float sunGlint=pow(max(0.,dot(refl,normalize(uSun))),100.)*uDay*(1.-uRain)*(1.-.75*uWaterMotion.z);
 float moonGlint=pow(max(0.,dot(refl,normalize(uMoonDir))),125.)*(1.-uDay)*uMoonLight*(1.-uRain);
 c+=mix(vec3(.26,.235,.18),uSunTint*.17,uEvent)*sunGlint*deep+mix(vec3(.10,.13,.18),uMoonTint*.14,uEvent)*moonGlint*deep;
 c+=rain.z*vec3(.021,.027,.026)*(1.-.65*wetEdge+deep*.65);
 c=mix(c,uFog,1.-exp(-dist*dist*.000009));
 float opacity=wetEdge*mix(.13+.13*fres,1.,smoothstep(.07,.79,depth));
 gl_FragColor=vec4(c,mix(opacity,wetEdge*mix(.50,.99,smoothstep(.02,.55,depth)),blood));
}`;
export function createSecretWater(T,{skyU,terrain,cols,rows,waterY,origin=[0,0],mirrorTexture,mirrorVP,mirrorReady}){
 const bed=createSecretBedField(T,terrain,cols,rows,waterY),motion=createWaterMotion(T),waterTime={value:0};
 const threat={value:0},pulse={value:new T.Vector4(0,0,99,0)};let currentTime=0,pulseStart=-99;
 const shared={...skyU,...motion.uniforms,uWaterTime:waterTime,uOrigin:{value:new T.Vector2(...origin)},
  uBed:{value:bed.texture},uBedStart:{value:bed.start},uBedSpan:{value:bed.span},uBedGrid:{value:bed.grid},
  uMirror:{value:mirrorTexture},uMirrorVP:{value:mirrorVP},uMirrorReady:mirrorReady,uPondThreat:threat,uPondPulse:pulse};
 return {bed,uniforms:shared,
  material(p){return new T.ShaderMaterial({uniforms:{...shared,uPool:{value:new T.Vector4(p.x,p.z,p.rx,p.rz)},uBloodPool:{value:p.blood?1:0}},side:T.FrontSide,transparent:true,depthWrite:false,vertexShader:SECRET_WATER_VERTEX,fragmentShader:SECRET_WATER_FRAGMENT});},
  setThreat(value){threat.value=clamp(value,0,1);},
  disturb(kind,x,z){
   if(!Number.isFinite(x)||!Number.isFinite(z))return;
   const strength={'pond-emerge':1,'fall':.72,'pond-retreat':.26,'pond-drink':.55,'parasite-release':.82,'pond-heal':.65,'pond-interrupted':.72}[kind];
   if(!strength)return;pulseStart=currentTime;pulse.value.set(x,z,0,strength);
  },
  clearDisturbance(){pulseStart=-99;pulse.value.set(0,0,99,0);},
  update(weather,time,{sway=true,eventRain=0}={}){
   currentTime=time;waterTime.value=sway?time:0;
   pulse.value.z=Math.max(0,time-pulseStart);if(!sway)pulse.value.w=0;
   // The local anomaly can rain independently of ordinary climate. Surface
   // impacts use that real visual rain intensity without mutating W or ENV.
   const effective={...weather,rain:Math.max(weather?.rain||0,clamp(eventRain,0,1))};
   if(!sway)effective.windNow=0;
   motion.update(effective,waterTime.value);
  },
  dispose(){bed.dispose();}
 };
}
