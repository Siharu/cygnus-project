// A local colour+depth impostor is rendered FROM THE LIVE animated 3D limbs.
// The render grid uses the same authored texels/metre as Drifter's 64x96 plane.
// Only this rig is pixelated, never the camera, terrain, UI or warning rings.
// Its true projected depth is restored, so foliage, enemies and solid geometry
// can occlude individual silhouette pixels instead of a flat billboard depth.
export const DRIFTER_RIG_PPM=96/2.215;
export const RIG_PIXEL_LIMIT=512;
const CAPTURE_LAYER=30;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));

export function rigPixelCapture(T,group,root){
 const source=root.children.filter(m=>m.isMesh);
 const scene=new T.Scene(),camera=new T.Camera();
 camera.matrixAutoUpdate=false;camera.matrixWorldAutoUpdate=false;
 const siblings=source.map(m=>{
  m.geometry.computeBoundingBox();
  const q=new T.Mesh(m.geometry,m.material);
  q.matrixAutoUpdate=false;q.frustumCulled=false;scene.add(q);return q;
 });
 const box=new T.Vector4(),center=new T.Vector3(),right=new T.Vector3(),up=new T.Vector3(),
       vertex=new T.Vector3(),v=new T.Vector4(),matrix=new T.Matrix4(),clip=new T.Matrix4(),
       viewProj=new T.Matrix4(),clear=new T.Color();
 let target=null,proxy=null,last=null;
 const uniforms={rect:{value:box},used:{value:new T.Vector2(1,1)},
  image:{value:null},depthImage:{value:null}};
 function restore(){
  // The original 3D limbs remain available to reflection passes and to
  // software/headless diagnostics. They are excluded from beauty only.
  for(const m of source)m.layers.enable(0);
  if(proxy)proxy.visible=false;
 }
 function init(){
  if(target)return;
  target=new T.WebGLRenderTarget(RIG_PIXEL_LIMIT,RIG_PIXEL_LIMIT,{
   minFilter:T.NearestFilter,magFilter:T.NearestFilter,generateMipmaps:false,
   depthBuffer:true,stencilBuffer:false,samples:0});
  target.texture.name='Creature live pixel colour';
  target.depthTexture=new T.DepthTexture(RIG_PIXEL_LIMIT,RIG_PIXEL_LIMIT,T.UnsignedIntType);
  target.depthTexture.minFilter=target.depthTexture.magFilter=T.NearestFilter;
  uniforms.image.value=target.texture;uniforms.depthImage.value=target.depthTexture;
  const material=new T.ShaderMaterial({uniforms,toneMapped:false,transparent:false,depthTest:true,depthWrite:true,
   vertexShader:`uniform vec4 rect;varying vec2 pixelUV;
   void main(){pixelUV=uv;gl_Position=vec4(mix(rect.xy,rect.zw,uv),0.,1.);}`,
   fragmentShader:`uniform sampler2D image,depthImage;uniform vec2 used;varying vec2 pixelUV;
   void main(){vec2 sampleUV=clamp(pixelUV,0.,.999999)*used;
   vec4 c=texture2D(image,sampleUV);if(c.a<.5)discard;
   gl_FragDepth=texture2D(depthImage,sampleUV).r;// Native source irradiance + local cover have already been applied.
   gl_FragColor=vec4(c.rgb,.125);}`});
  proxy=new T.Mesh(new T.PlaneGeometry(2,2),material);proxy.visible=false;proxy.name='Live rig pixel silhouette';
  proxy.frustumCulled=false;proxy.renderOrder=2;group.add(proxy);
 }
 function bounds(cam){
  root.updateWorldMatrix(true,true);
  viewProj.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
  center.setFromMatrixPosition(root.matrixWorld);
  const anchor=vertex.copy(center).project(cam),ax=anchor.x,ay=anchor.y;
  right.setFromMatrixColumn(cam.matrixWorld,0).normalize().divideScalar(DRIFTER_RIG_PPM);
  up.setFromMatrixColumn(cam.matrixWorld,1).normalize().divideScalar(DRIFTER_RIG_PPM);
  const dx=Math.abs(vertex.copy(center).add(right).project(cam).x-ax);
  const dy=Math.abs(vertex.copy(center).add(up).project(cam).y-ay);
  if(![ax,ay,dx,dy].every(Number.isFinite)||dx<1e-7||dy<1e-7)return null;
  let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity,count=0;
  for(let i=0;i<source.length;i++){
   const m=source[i],clone=siblings[i];clone.visible=m.visible;
   if(!m.visible)continue;
   clone.matrix.copy(m.matrixWorld);clone.matrixWorldNeedsUpdate=true;
   const {min,max}=m.geometry.boundingBox;
   matrix.multiplyMatrices(viewProj,m.matrixWorld);
   for(let c=0;c<8;c++){
    v.set(c&1?max.x:min.x,c&2?max.y:min.y,c&4?max.z:min.z,1).applyMatrix4(matrix);
    // A perspective near-plane crossing is better handled by native geometry
    // than by an unbounded projection. Ordinary overhead shots don't cross.
    if(!Number.isFinite(v.w)||v.w<=1e-6)return null;
    const x=v.x/v.w,y=v.y/v.w;
    if(!Number.isFinite(x)||!Number.isFinite(y))return null;
    l=Math.min(l,x);r=Math.max(r,x);b=Math.min(b,y);t=Math.max(t,y);
   }
   count++;
  }
  if(!count||r< -1||l>1||t< -1||b>1)return null;
  const div=Math.max(1,Math.ceil(Math.max((r-l)/dx,(t-b)/dy)/(RIG_PIXEL_LIMIT-6)));
  const sx=dx*div,sy=dy*div;
  const ix=Math.floor((l-ax)/sx)-2,iy=Math.floor((b-ay)/sy)-2;
  const w=clamp(Math.ceil((r-ax)/sx)+2-ix,1,RIG_PIXEL_LIMIT),
        h=clamp(Math.ceil((t-ay)/sy)+2-iy,1,RIG_PIXEL_LIMIT);
  const left=ax+ix*sx,bottom=ay+iy*sy;
  return {left,bottom,right:left+w*sx,top:bottom+h*sy,w,h,div,count};
 }
 function render(renderer,cam){
  restore();last=null;
  if(!root.visible||!group.visible||!renderer||!cam)return;
  cam.updateMatrixWorld(true);
  const p=bounds(cam);if(!p)return;
  init();
  box.set(p.left,p.bottom,p.right,p.top);
  uniforms.used.value.set(p.w/RIG_PIXEL_LIMIT,p.h/RIG_PIXEL_LIMIT);
  const sx=2/(p.right-p.left),sy=2/(p.top-p.bottom);
  clip.set(sx,0,0,-(p.right+p.left)/(p.right-p.left),
   0,sy,0,-(p.top+p.bottom)/(p.top-p.bottom),0,0,1,0,0,0,0,1);
  camera.matrixWorld.copy(cam.matrixWorld);camera.matrixWorldInverse.copy(cam.matrixWorldInverse);
  camera.projectionMatrix.multiplyMatrices(clip,cam.projectionMatrix);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  camera.near=cam.near;camera.far=cam.far;
  const previous=renderer.getRenderTarget(),face=renderer.getActiveCubeFace?.()??0,mip=renderer.getActiveMipmapLevel?.()??0,
   alpha=renderer.getClearAlpha(),auto=renderer.autoClear;
  renderer.getClearColor(clear);
  target.viewport.set(0,0,p.w,p.h);
  // Target-local scissor; no global renderer viewport changes.
  target.scissorTest=false;
  try{
   renderer.setRenderTarget(target);renderer.setClearColor(0x000000,0);renderer.autoClear=true;
   renderer.render(scene,camera);
  }finally{
   renderer.setRenderTarget(previous,face,mip);renderer.setClearColor(clear,alpha);renderer.autoClear=auto;
  }
  for(const m of source){m.layers.disable(0);m.layers.enable(CAPTURE_LAYER);}
  proxy.visible=true;last=p;
 }
 return {restore,render,bounds,inspect:()=>last&&{...last},get texture(){return target?.texture??null;},
  dispose(){restore();target?.dispose();target?.depthTexture?.dispose();if(proxy){group.remove(proxy);proxy.geometry.dispose();proxy.material.dispose();}}};
}
