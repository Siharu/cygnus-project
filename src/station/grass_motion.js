// Rooted grass motion for actual instanced ribbon blades. Same world gust
// clock/direction as canopy, rain and storm, no per-instance CPU animation.
// Root displacement is strictly zero, even under footsteps or rotor wash.
import {windUniforms,GUST_GLSL,wash,WASH_GLSL} from './wind.js';
export const ROOTED_GRASS_GLSL=GUST_GLSL+WASH_GLSL+`
uniform vec4 uWalker;
uniform float uSwayT,uSwayW;
uniform vec2 uWindDir;
vec3 rootedGrass(vec3 pos, float weight, mat4 plant){
 if(weight<=0.||(uSwayW<=.001&&uWalker.x>90000.))return pos;
 vec2 root=plant[3].xz;
 vec2 p=root-uGustOrigin;
 float height=max(.01,length(plant[1].xyz));
 float gust=gustWaveAt(root,uWindDir,uGustPhase,uGustEnv);
 float along=dot(p,uWindDir);
 float broad=sin(uSwayT*1.18-along*.42);
 float fine=sin(uSwayT*3.05-dot(p,vec2(.81,.62))+pos.x*11.+pos.z*9.);
 float amp=clamp(uSwayW,0.,4.2);
 // Stems curve with an advecting spatial wind front. Individual blade
 // flutter decorrelates tips, without jittering their anchors.
 float forward=(.27+.58*gust+.19*broad+.065*fine)*amp*(1.+.30*uStorm);
 vec2 crossWind=vec2(-uWindDir.y,uWindDir.x)*fine*.065*amp;
 vec2 shift=(uWindDir*forward+crossWind)*height*.20;
 vec2 trail=uWalker.zw-uWalker.xy;
 float k=clamp(dot(root-uWalker.xy,trail)/max(.001,dot(trail,trail)),0.,1.);
 vec2 away=root-(uWalker.xy+trail*k);
 float press=(1.-smoothstep(.10,1.32,length(away)))*(1.-.48*k);
 vec2 outward=away/max(.22,length(away));
 shift+=outward*height*press*.48;
 float down=min(.37,length(shift)/height*.19)+press*.36;
 vec2 blast=washBend(root,uSwayT,pos.x*5.+pos.z*3.);
 shift+=blast.x*height*vec2(.7071,-.7071)*.30;
 down+=max(0.,blast.y)*.48;
 // Convert the physical world-space motion into the rotated and scaled
 // instance coordinates; the modelMatrix includes map-origin transforms.
 vec3 wx=plant[0].xyz,wz=plant[2].xyz;
 vec3 delta=vec3(shift.x,0.,shift.y);
 pos.x+=dot(delta,wx)/max(.0001,dot(wx,wx))*weight;
 pos.z+=dot(delta,wz)/max(.0001,dot(wz,wz))*weight;
 pos.y*=1.-min(.66,down)*weight;
 return pos;
}
`;
export function bindRootedGrassWind(material){
 const prior=material.onBeforeCompile,oldKey=material.customProgramCacheKey.bind(material);
 material.onBeforeCompile=function(sh,ren){
  prior.call(this,sh,ren);
  Object.assign(sh.uniforms,windUniforms,{uWash:wash});
  sh.vertexShader='attribute float aGCBend;\n'+ROOTED_GRASS_GLSL+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
#ifdef USE_INSTANCING
 transformed=rootedGrass(transformed,aGCBend,modelMatrix*instanceMatrix);
#endif
`);
 };
 material.customProgramCacheKey=()=>oldKey()+'|rooted-native-grass-v2';
 return material;
}
// Native strip cards (reeds, flowers, broadleaf) keep their painted frames,
// but use a segmented mesh and physical wind along their own local right.
// Unlike the old frame shuffle, the root and transparent bottom stay fixed.
export function createHerbCardGeometry(T,w,h){
 const g=new T.PlaneGeometry(w,h,2,5);
 g.translate(0,h*.5,0);
 return g;
}
export function grassPoseFrame(t,speed=1,phase=0,wind=1){
 if(wind<=0)return ((Math.floor(phase)%4)+4)%4;
 const n=((Math.floor(t*speed/.82+phase)%6)+6)%6;
 return n<=3?n:6-n;
}

export function bindHerbGrassWind(material,{height=1,dew=null,fadeNearCamera=false}={}){
 const prior=material.onBeforeCompile,baseKey=material.customProgramCacheKey.bind(material);
 material.onBeforeCompile=function(sh,ren){
  prior.call(this,sh,ren);
  Object.assign(sh.uniforms,windUniforms,{uWash:wash,uHerbHeight:{value:height}});
  if(dew)sh.uniforms.uHerbDew=dew;
  sh.vertexShader=`attribute float aPhase;attribute float aSpeed;uniform float uSwayT,uSwayW,uHerbHeight;uniform vec4 uWalker;uniform vec2 uWindDir;
 varying float vHerbDew;
 `+GUST_GLSL+WASH_GLSL+sh.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
 float framePhase=mod(floor(uSwayT*aSpeed/.82+aPhase),6.);
 float frameIndex=framePhase<=3.?framePhase:6.-framePhase;
 if(uSwayW<=.001)frameIndex=mod(floor(aPhase),4.);
 vMapUv.x=(frameIndex*192.+.5+vMapUv.x*191.)/768.;
 `).replace('#include <begin_vertex>',`#include <begin_vertex>
 vec4 root=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
 vec2 right=normalize((modelMatrix*instanceMatrix)[0].xz);
 vec2 p=root.xz-uGustOrigin;
 float f=clamp(position.y/uHerbHeight,0.,1.);float weight=f*f;
 float gw=gustWaveAt(root.xz,uWindDir,uGustPhase,uGustEnv);
 float osc=.26*sin(uSwayT*1.18-dot(p,uWindDir)*.42)+.12*sin(uSwayT*3.1+dot(p,vec2(.81,.62))+aPhase*1.57);
 float lean=clamp((dot(uWindDir,right)*(.30+.55*gw)+osc)*uSwayW*(1.+.4*uStorm),-2.6,2.6);
 vec2 tail=uWalker.zw-uWalker.xy;
 float k=clamp(dot(root.xz-uWalker.xy,tail)/max(.001,dot(tail,tail)),0.,1.);
 vec2 away=root.xz-uWalker.xy-tail*k;
 float press=(1.-smoothstep(.12,1.45,length(away)))*(1.-.48*k);
 vec2 blast=(uSwayW<=.001&&uWalker.x>90000.)?vec2(0.):washBend(root.xz,uSwayT,aPhase*5.);
 transformed.x+=(lean*.24+dot(away/max(.22,length(away)),right)*press*.30+blast.x*.55)*uHerbHeight*weight;
 transformed.y*=1.-min(.68,abs(lean)*.08+press*.51+max(0.,blast.y)*.55)*weight;
 ${fadeNearCamera?'float heroGap=distance(root.xz,uWalker.xy); transformed.y*=mix(.42,1.,smoothstep(.8,3.6,heroGap)); transformed.y*=mix(.12,1.,smoothstep(2.8,7.0,distance(root.xz,cameraPosition.xz)));':''}
 vHerbDew=(.12+.88*(1.-smoothstep(.025,.18,abs(fract(aPhase*.7563)-.5+.19*lean))))*(1.-smoothstep(16.,54.,distance(root.xz,cameraPosition.xz)));
 `);
 if(dew)sh.fragmentShader='varying float vHerbDew;uniform vec3 uHerbDew;\n'+sh.fragmentShader.replace('#include <fog_fragment>',`
 gl_FragColor.rgb+=uHerbDew*vHerbDew*smoothstep(.36,.87,vMapUv.y)*smoothstep(.085,.32,gl_FragColor.g);
 #include <fog_fragment>`);
 };
 material.customProgramCacheKey=()=>baseKey()+'|segmented-herb-v2|'+Number(!!dew)+'|'+Number(fadeNearCamera);
 return material;
}
