// Rasterize the UNION of the current projected limb geometry into a small
// top-down world mask, then draw exactly one translucent ground receiver.
// This avoids dark triangle stacks from coplanar transparent limb copies,
// and does not consume the scene's receiver stencil or shadow-map layers.
const LIMIT=384,PPM=24;
export function rigCastMask(T,group,layer,material){
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,30);
 camera.up.set(0,0,-1);
 const source=layer.children.slice(),solid=new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide,
  depthTest:false,depthWrite:false,toneMapped:false});
 solid.forceSinglePass=true;
 const copies=source.map(m=>{m.geometry.computeBoundingBox();const c=new T.Mesh(m.geometry,solid);
  c.matrixAutoUpdate=false;c.frustumCulled=false;scene.add(c);return c;});
 const v=new T.Vector3(),clear=new T.Color();let target=null,plane=null,last=null;
 function init(){if(target)return;
  target=new T.WebGLRenderTarget(LIMIT,LIMIT,{minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false,
   depthBuffer:false,stencilBuffer:false,samples:0});
  target.texture.name='Creature cast union';
  const mat=new T.MeshBasicMaterial({map:target.texture,color:material.color,transparent:true,side:T.FrontSide,
   depthWrite:false,depthTest:true,toneMapped:false,opacity:material.opacity,
   // Native receiver ownership lives in scene alpha. Blend RGB only so a
   // cast never replaces that marker with its own opacity.
   blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,
   blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,blendEquationAlpha:T.AddEquation});
  plane=new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),mat);
  plane.name='Creature cast union';plane.renderOrder=1;plane.visible=false;group.add(plane);
 }
 function restore(){if(plane)plane.visible=false;}
 function render(renderer){
  restore();last=null;
  if(!layer.visible||!group.visible||!renderer)return;
  let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity;
  for(let i=0;i<source.length;i++){
   const m=source[i],c=copies[i];c.visible=m.visible;
   if(!m.visible)continue;
   c.matrix.copy(m.matrix);c.matrixWorldNeedsUpdate=true;
   const {min,max}=m.geometry.boundingBox;
   for(let j=0;j<8;j++){
    v.set(j&1?max.x:min.x,j&2?max.y:min.y,j&4?max.z:min.z).applyMatrix4(m.matrix);
    l=Math.min(l,v.x);r=Math.max(r,v.x);b=Math.min(b,v.z);t=Math.max(t,v.z);
   }
  }
  if(![l,r,b,t].every(Number.isFinite))return;
  const cell=1/PPM*Math.max(1,Math.ceil(Math.max(r-l,t-b)*PPM/(LIMIT-6)));
  l=Math.floor(l/cell)*cell-2*cell;b=Math.floor(b/cell)*cell-2*cell;
  const w=Math.min(LIMIT,Math.ceil((r-l)/cell)+2),h=Math.min(LIMIT,Math.ceil((t-b)/cell)+2);
  const width=w*cell,height=h*cell,cx=l+width*.5,cz=b+height*.5;
  init();
  // Original matrices are local to shore, so both camera and receiver plane
  // operate in the same local coordinates. World translation is inherited.
  camera.left=-width*.5;camera.right=width*.5;camera.top=height*.5;camera.bottom=-height*.5;
  camera.position.set(cx,10,cz);camera.lookAt(cx,0,cz);camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  target.viewport.set(0,0,w,h);target.scissorTest=false;
  const previous=renderer.getRenderTarget(),face=renderer.getActiveCubeFace?.()??0,mip=renderer.getActiveMipmapLevel?.()??0,
   alpha=renderer.getClearAlpha(),auto=renderer.autoClear;
  renderer.getClearColor(clear);
  try{renderer.setRenderTarget(target);renderer.setClearColor(0x000000,0);renderer.autoClear=true;renderer.render(scene,camera);}
  finally{renderer.setRenderTarget(previous,face,mip);renderer.setClearColor(clear,alpha);renderer.autoClear=auto;}
  target.texture.repeat.set(w/LIMIT,h/LIMIT);
  plane.position.set(cx,.028,cz);plane.scale.set(width,1,height);plane.material.opacity=material.opacity;
  plane.visible=true;layer.visible=false;last={w,h,cx,cz,cell};
 }
 return {render,restore,inspect:()=>last&&{...last}};
}
