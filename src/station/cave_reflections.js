// One real planar capture for the cave's coplanar seep pools. The existing
// roughness/normal water and cave path mask remain authoritative; reflection
// is additional reflected radiance, not painted purple emission.
export const CAVE_WATER_Y=.013;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function caveMirrorBudget(quality,aspect=16/9){
 const tier=clamp(Math.floor(Number(quality)||0),0,2);
 if(!tier)return {enabled:false,width:0,height:0,interval:Infinity};
 const width=tier>1?768:512;
 return {enabled:true,width,height:Math.round(width/clamp(aspect,.8,2.4)),interval:tier>1?.10:.18};
}
export function cavePerspective(camera){
 return Math.abs(camera.projectionMatrix.elements[15])<1e-5 || !!camera.userData?.sea;
}
// Actual classroom/game camera object can be orthographic while its
// matrix is perspective during the mushroom reveal. Preserve that matrix
// while selecting the proper reflected-camera kind for Three's uniforms.
export function mirrorCaveCamera(T,camera,waterY=CAVE_WATER_Y,out=null,scratch=null){
 const perspective=cavePerspective(camera);
 const mirror=out||(perspective?new T.PerspectiveCamera():new T.OrthographicCamera());
 const q=scratch||{pos:new T.Vector3(),dir:new T.Vector3(),up:new T.Vector3(),target:new T.Vector3(),quat:new T.Quaternion()};
 camera.getWorldPosition(q.pos);camera.getWorldDirection(q.dir);camera.getWorldQuaternion(q.quat);
 q.up.set(0,1,0).applyQuaternion(q.quat);
 mirror.position.copy(q.pos);mirror.position.y=2*waterY-q.pos.y;
 q.dir.y*=-1;q.up.y*=-1;
 mirror.up.copy(q.up);mirror.lookAt(q.target.copy(mirror.position).add(q.dir));mirror.updateMatrixWorld(true);
 mirror.projectionMatrix.copy(camera.projectionMatrix);mirror.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
 mirror.layers.mask=camera.layers.mask;mirror.near=camera.near;mirror.far=camera.far;
 return mirror;
}
// Fan-shaped standing water is emitted as non-indexed triangles with a
// repeated first vertex at each basin centre. Culling per basin avoids a
// capture from a dark passage merely because the entire mesh bounds are big.
export function cavePoolBounds(T,mesh){
 const p=mesh?.geometry?.getAttribute('position');if(!p||p.count<3)return [];
 const g=mesh.geometry,bounds=new Map(),point=(i)=>g.index?g.index.getX(i):i,count=g.index?.count??p.count;
 for(let j=0;j+2<count;j+=3){
  const a=point(j),x=p.getX(a),y=p.getY(a),z=p.getZ(a),key=x.toFixed(3)+':'+z.toFixed(3);
  let b=bounds.get(key);if(!b){b={center:new T.Vector3(x,y,z),radius:0};bounds.set(key,b);}
  for(let k=1;k<3;k++){const i=point(j+k);b.radius=Math.max(b.radius,Math.hypot(p.getX(i)-x,p.getY(i)-y,p.getZ(i)-z));}
 }
 return [...bounds.values()].map(b=>new T.Sphere(b.center,Math.max(.10,b.radius)));
}
// Isolate the actual cave branch, never clone or simulate its dynamic
// material colors. The fungus, rock and roof lighting are sampled live.
// Pool material itself, co-planar decorative spills and expensive haze
// are omitted to prevent feedback or a second fake reflected surface.
export function withCaveReflectionObjects(scene,room,pools,include,draw){
 const changed=[];
 function hide(o){if(o&&o.visible){changed.push(o);o.visible=false;}}
 const branch=new Set();
 for(let n=room;n&&n!==scene;n=n.parent)branch.add(n);
 // Cave room is normally a direct scene child. Keep ancestors and any
 // explicitly requested actor, as well as the scene's visible lights.
 const wanted=new Set(include||[]);
 for(const obj of include||[])for(let n=obj?.parent;n&&n!==scene;n=n.parent)wanted.add(n);
 function isolate(node){
  for(const o of node.children){
   if(o===room||o.isLight||wanted.has(o))continue;
   if(branch.has(o)){isolate(o);continue;}
   hide(o);
  }
 }
 isolate(scene);
 room.traverse(o=>{
  if(o===pools||o.name==='low cavern moisture haze'||/droplet|ripples|splash rings|cave drips/i.test(o.name||''))hide(o);
  else if(o.geometry?.type==='PlaneGeometry'&&o.parent?.name==='cave-fungal-colonies')hide(o);
  // Other grounded additive light cards aren't a physical layer of water.
  else if(o.isMesh&&o.geometry?.type==='PlaneGeometry'&&o.material?.transparent&&o.parent?.name==='cavern skylights and seepages')hide(o);
 });
 try{return draw();}finally{for(let i=changed.length-1;i>=0;i--)changed[i].visible=true;}
}
// Keep all pre-existing material shader hooks. The cave's occlusion path
// shading runs after this insertion and therefore also dims reflected light.
export function attachCaveMirrorMaterial(material,uniforms){
 const previous=material.onBeforeCompile,key=material.customProgramCacheKey?.call(material)||'';
 material.onBeforeCompile=function(shader,renderer){
  Object.assign(shader.uniforms,uniforms);
  shader.vertexShader='varying vec3 vCaveMirrorWorld;\n'+shader.vertexShader.replace(
   '#include <begin_vertex>','#include <begin_vertex>\n vCaveMirrorWorld=(modelMatrix*vec4(position,1.)).xyz;');
  shader.fragmentShader=`
   uniform sampler2D uCaveMirror;
   uniform mat4 uCaveMirrorVP;
   uniform float uCaveMirrorReady,uCaveMirrorTime,uCaveMirrorPerspective;
   uniform vec2 uCaveMirrorPixel;
   uniform vec3 uCaveMirrorView;
   varying vec3 vCaveMirrorWorld;
  `+shader.fragmentShader.replace('#include <opaque_fragment>',`
   if(uCaveMirrorReady>.5){
     vec4 caveClip=uCaveMirrorVP*vec4(vCaveMirrorWorld,1.);
     vec2 caveUV=caveClip.xy/max(.0001,caveClip.w)*.5+.5;
     // Stationary, world-space phase; small crossed surface currents,
     // a shallow physical roughness blur and no screen-space swimming.
     vec2 q=vCaveMirrorWorld.xz;
     vec2 ripple=vec2(sin(dot(q,vec2(2.1,1.4))+uCaveMirrorTime*.72)+.35*sin(q.y*4.1-uCaveMirrorTime*.41),
       cos(dot(q,vec2(-1.2,2.7))-uCaveMirrorTime*.57)+.33*sin(q.x*3.7+uCaveMirrorTime*.56));
     vec3 V=normalize(mix(uCaveMirrorView,cameraPosition-vCaveMirrorWorld,uCaveMirrorPerspective));
     float nv=clamp(V.y,0.,1.),fres=.025+.975*pow(1.-nv,5.);
     caveUV+=ripple*(.0024+.0021*fres);
     vec2 blur=uCaveMirrorPixel*(1.2+1.5*fres);
     float edge=smoothstep(0.,.025,caveUV.x)*smoothstep(0.,.025,1.-caveUV.x)*smoothstep(0.,.025,caveUV.y)*smoothstep(0.,.025,1.-caveUV.y);
     if(caveClip.w>0.&&edge>.001){
       vec3 reflected=texture2D(uCaveMirror,caveUV).rgb*.58;
       reflected+=texture2D(uCaveMirror,caveUV+vec2(blur.x,blur.y*.38)).rgb*.21;
       reflected+=texture2D(uCaveMirror,caveUV-vec2(blur.x,blur.y*.38)).rgb*.21;
       // Shallow limestone seep absorbs red and slightly blurs the
       // reflected radiance. Preserve the existing dark wet substrate
       // and material lighting in face-on angles; stronger at grazing.
       float reflectance=(.27+.61*fres)*edge;
       outgoingLight=mix(outgoingLight,reflected*vec3(.86,.91,.94),reflectance);
       diffuseColor.a=max(diffuseColor.a,mix(diffuseColor.a,.82,reflectance));
     }
   }
   #include <opaque_fragment>
  `);
  previous?.call(this,shader,renderer);
 };
 material.customProgramCacheKey=()=>key+'|cave-water-planar-v1';
 material.needsUpdate=true;
 return material;
}
/** Capture BEFORE the primary render. No onBeforeRender nesting.
 * opts.time seconds (monotonic), quality 0/1/2, include optional actors. */
export function createCaveReflections(T,{room,pools,pathDistance=null}={}){
 if(!room||!pools||!pools.material)return {capture:()=>false,dispose:()=>{},ready:false};
 const bounds=cavePoolBounds(T,pools);
 const first=bounds[0],waterY=first?first.center.clone().applyMatrix4((pools.updateWorldMatrix(true,false),pools.matrixWorld)).y:CAVE_WATER_Y;
 const target=new T.WebGLRenderTarget(512,288,{format:T.RGBAFormat,minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false,depthBuffer:true});
 target.texture.name='cave-live-planar-water';
 const uniforms={
  uCaveMirror:{value:target.texture},uCaveMirrorVP:{value:new T.Matrix4()},
  uCaveMirrorReady:{value:0},uCaveMirrorTime:{value:0},uCaveMirrorPerspective:{value:0},
  uCaveMirrorPixel:{value:new T.Vector2(1/target.width,1/target.height)},uCaveMirrorView:{value:new T.Vector3(0,1,0)},
 };
 attachCaveMirrorMaterial(pools.material,uniforms);
 const perspCam=new T.PerspectiveCamera(),orthoCam=new T.OrthographicCamera(),clip=new T.Plane(new T.Vector3(0,1,0),-waterY-.004);
 const viewVP=new T.Matrix4(),captureVP=new T.Matrix4(),frustum=new T.Frustum(),sphere=new T.Sphere(),viewDir=new T.Vector3(),cameraPos=new T.Vector3(),oldClear=new T.Color(),oldVP=new T.Vector4(),oldScissor=new T.Vector4();
 const scratch={pos:new T.Vector3(),dir:new T.Vector3(),up:new T.Vector3(),target:new T.Vector3(),quat:new T.Quaternion()};
 const lastPos=new T.Vector3(Infinity,0,0),lastDir=new T.Vector3();
 let busy=false,last=-Infinity,retry=-Infinity,lastPerspective=null,captures=0;
 function capture(renderer,scene,camera,{time=0,quality=1,reducedMotion=false,include=[]}={}){
  const now=Number.isFinite(time)?time:0;
  if(busy)return false;
  uniforms.uCaveMirrorTime.value=reducedMotion?0:now;
  camera.updateWorldMatrix(true,false);camera.getWorldPosition(cameraPos);camera.getWorldDirection(viewDir);
  const perspective=cavePerspective(camera);
  uniforms.uCaveMirrorPerspective.value=perspective?1:0;uniforms.uCaveMirrorView.value.copy(viewDir).negate();
  const aspect=perspective?Math.abs(camera.projectionMatrix.elements[5]/camera.projectionMatrix.elements[0]):Math.abs(camera.projectionMatrix.elements[5]/camera.projectionMatrix.elements[0]);
  const budget=caveMirrorBudget(quality,aspect);
  if(!budget.enabled||!room.visible||!pools.visible||cameraPos.y<=waterY+.08||renderer.getContext?.()?.isContextLost?.()){
   uniforms.uCaveMirrorReady.value=0;last=-Infinity;return false;
  }
  pools.updateWorldMatrix(true,false);viewVP.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  frustum.setFromProjectionMatrix(viewVP);
  const anyVisible=bounds.some(local=>{
   if(pathDistance&&pathDistance(local.center.x,local.center.z)>64)return false;
   sphere.copy(local).applyMatrix4(pools.matrixWorld);
   return cameraPos.distanceTo(sphere.center)<85+sphere.radius&&frustum.intersectsSphere(sphere);
  });
  if(!anyVisible){uniforms.uCaveMirrorReady.value=0;return false;}
  // Refresh at a fixed maximum rate even with animated ripples/pulse.
  // A camera-mode switch invalidates the previous image immediately.
  if(lastPerspective!==perspective){uniforms.uCaveMirrorReady.value=0;last=-Infinity;lastPerspective=perspective;}
  if(cameraPos.distanceTo(lastPos)>2.3||lastDir.dot(viewDir)<.96)uniforms.uCaveMirrorReady.value=0;
  if(now<last)last=-Infinity;
  if(now<retry||now-last<budget.interval)return false;
  last=now;
  if(target.width!==budget.width||target.height!==budget.height){
   target.setSize(budget.width,budget.height);uniforms.uCaveMirrorPixel.value.set(1/target.width,1/target.height);uniforms.uCaveMirrorReady.value=0;
  }
  const mirror=mirrorCaveCamera(T,camera,waterY,perspective?perspCam:orthoCam,scratch);
  captureVP.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
  const previous=renderer.getRenderTarget(),face=renderer.getActiveCubeFace?.()??0,mip=renderer.getActiveMipmapLevel?.()??0;
  const alpha=renderer.getClearAlpha(),xr=renderer.xr?.enabled,shadowUpdate=renderer.shadowMap?.autoUpdate,shadowNeeds=renderer.shadowMap?.needsUpdate;
  const planes=renderer.clippingPlanes,localClip=renderer.localClippingEnabled,auto=renderer.autoClear;
  renderer.getClearColor(oldClear);
  renderer.getViewport?.(oldVP);renderer.getScissor?.(oldScissor);const scissorTest=renderer.getScissorTest?.();
  busy=true;
  try{
   withCaveReflectionObjects(scene,room,pools,include,()=>{
    if(renderer.xr)renderer.xr.enabled=false;
    if(renderer.shadowMap){renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=false;}
    renderer.clippingPlanes=[clip];renderer.localClippingEnabled=true;
    renderer.autoClear=true;
    renderer.setClearColor(0x080a0c,1);renderer.setRenderTarget(target);renderer.clear();
    renderer.render(scene,mirror);
   });
   uniforms.uCaveMirrorVP.value.copy(captureVP);uniforms.uCaveMirrorReady.value=1;lastPos.copy(cameraPos);lastDir.copy(viewDir);captures++;
   return true;
  }catch(error){
   uniforms.uCaveMirrorReady.value=0;retry=now+3;console.warn('Cave water reflection unavailable; using wet material.',error.message);return false;
  }finally{
   renderer.setRenderTarget(previous,face,mip);renderer.setClearColor(oldClear,alpha);
   renderer.clippingPlanes=planes;renderer.localClippingEnabled=localClip;renderer.autoClear=auto;
   if(renderer.xr)renderer.xr.enabled=xr;
   if(renderer.shadowMap){renderer.shadowMap.autoUpdate=shadowUpdate;renderer.shadowMap.needsUpdate=shadowNeeds;}
   // setRenderTarget restores the target viewport/scissor in r187. Only
   // restore explicit global viewport when the original target was canvas.
   if(previous===null){renderer.setViewport?.(oldVP);renderer.setScissor?.(oldScissor);if(scissorTest!==undefined)renderer.setScissorTest?.(scissorTest);}
   busy=false;
  }
 }
 return {capture,target,uniforms,get ready(){return uniforms.uCaveMirrorReady.value>.5;},get captures(){return captures;},dispose(){uniforms.uCaveMirrorReady.value=0;target.dispose();}};
}
