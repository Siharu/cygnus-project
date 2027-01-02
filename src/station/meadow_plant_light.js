// Grounded instanced foliage lighting; shares the same solar vector and
// weather state as the native scene, never a painted screen-side shadow.
import {readWorldLight,directionArray} from '../env/world_lighting.js';
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export function sampleMeadowPlantLight(tod={},w={},lighting={}){
 const frame=readWorldLight(tod,w,lighting),key=frame.key,dir=directionArray(key);
 // Special sky may explicitly suppress the ordinary source; the event-owned
 // world frame remains the authority when supplied by the live scene.
 const suppressed=lighting.specialSky&&!lighting.worldLight;
 const direct=suppressed?0:key.direct;
 return {dir,direct,warmth:key.warmth,moon:key.body==='moon'?1:0,nightGlow:lighting.specialSky?0:frame.nightGlow,
   shadow:lighting.shadows===false?0:direct,day:frame.skyDay,stretch:clamp(Math.hypot(dir[0],dir[2])/Math.max(.12,dir[1]),.4,4.2)};
}
export function buildMeadowPlantShadows({T,group,sites,elevLocal,bloom}){
 const selected=sites.filter(s=>(s.planting==='meadow_horizon'&&s.x<158)||['wildflower_meadow','meadow_recovery'].some(k=>s.planting.includes(k))||/^wildflower_/.test(s.planting));
 const g=new T.InstancedBufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3));
 g.setIndex([0,1,2,2,1,3]);
 const loc=[],params=[],normal=[];
 for(const p of selected){
  const x=p.x,z=p.z,dy=elevLocal(x,z);
  loc.push(x,dy,z);params.push(p.h,p.w,p.recovery??0);
  normal.push((elevLocal(x+.25,z)-elevLocal(x-.25,z))/.5,(elevLocal(x,z+.25)-elevLocal(x,z-.25))/.5);
 }
 g.setAttribute('plantGround',new T.InstancedBufferAttribute(new Float32Array(loc),3));
 g.setAttribute('plantShape',new T.InstancedBufferAttribute(new Float32Array(params),3));
 g.setAttribute('plantSlope',new T.InstancedBufferAttribute(new Float32Array(normal),2));
 g.instanceCount=selected.length;
 const uniforms={uDir:{value:new T.Vector3(1,.2,0)},uDirect:{value:0},uStretch:{value:1},uBloom:bloom};
 const material=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,depthTest:true,side:T.DoubleSide,
 vertexShader:`attribute vec3 plantGround,plantShape;attribute vec2 plantSlope;
 uniform vec3 uDir;uniform float uDirect,uStretch,uBloom;varying vec2 vUv;varying float vGrowth,vDepth;
 void main(){
  float grow=plantShape.z<=0.?1.:smoothstep(plantShape.z-.045,plantShape.z+.045,uBloom);
  vec2 d=-normalize(uDir.xz+vec2(.0001)); vec2 side=vec2(-d.y,d.x);
  float len=plantShape.x*(.60+uStretch*.67)*grow;
  float width=max(.09,plantShape.y*.35)*grow;
  vec2 delta=d*(position.y*.5+.5)*len+side*position.x*width;
  vec3 p=plantGround+vec3(delta.x,.023+dot(plantSlope,delta),delta.y);
  vec4 eye=modelViewMatrix*vec4(p,1.);vDepth=max(0.,-eye.z);
  vUv=position.xy;vGrowth=grow;gl_Position=projectionMatrix*eye;
 }`,
 fragmentShader:`uniform float uDirect;varying vec2 vUv;varying float vGrowth,vDepth;
 void main(){float base=(1.-smoothstep(.2,1.,abs(vUv.x)))*(1.-smoothstep(.05,1.,vUv.y));
 float stem=(1.-smoothstep(.08,.42,abs(vUv.x)))*.20;
 float alpha=(base*.31+stem)*uDirect*vGrowth*(1.-smoothstep(23.,74.,vDepth));
 if(alpha<.008)discard;gl_FragColor=vec4(.018,.028,.026,min(.48,alpha));}`
 });
 const mesh=new T.Mesh(g,material);mesh.name='Meadow instanced projected plant shadows';mesh.frustumCulled=false;mesh.renderOrder=-80;group.add(mesh);
 return {mesh,count:selected.length,update(s){uniforms.uDir.value.set(...s.dir);uniforms.uDirect.value=s.shadow;uniforms.uStretch.value=s.stretch;mesh.visible=s.shadow>.008;},dispose(){mesh.removeFromParent();g.dispose();material.dispose();}};
}
