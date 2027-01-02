// Grounded instanced foliage lighting; shares the same solar vector and
// weather state as the native scene, never a painted screen-side shadow.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
export function sampleMeadowPlantLight(tod={},w={},lighting={}){
 const d=tod.sunDir??[1,0,0],x=d.x??d[0]??1,y=d.y??d[1]??0,z=d.z??d[2]??0,mag=Math.hypot(x,y,z)||1;
 const dir=[x/mag,y/mag,z/mag], sunY=dir[1];
 const cloud=clamp(w.cloud??0),rain=clamp(w.rain??0),black=clamp(w.black??0);
 const direct=smooth(-.01,.14,sunY)*(1-cloud*.82)*(1-rain*.90)*(1-black)*(lighting.specialSky?0:1);
 const warmth=(1-smooth(.10,.46,sunY))*direct;
 // Emission ramps up naturally after dusk and fades at dawn; black
 // rain and the special sky suppress the benign bioluminescence.
 const nightGlow=(1-smooth(-.21,-.065,sunY))*(1-black)*(lighting.specialSky?0:1);
 return {dir,direct,warmth,nightGlow,shadow:lighting.shadows===false?0:direct,day:clamp(tod.daylight??0),stretch:clamp(Math.sqrt(dir[0]**2+dir[2]**2)/Math.max(.12,sunY),.4,4.2)};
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
