// Porous fixed world-space leaf masses using native painted alpha sprites.
// A radial volume anchors staggered overlapping sprays, never the camera.
import {tagBatchShadow} from '../env/shadow_casters.js';
import {dwNearest,dwRand} from './deepwood_layout.js';
const BASE=new URL('../../assets/game/deepwood_art/',import.meta.url),TAU=Math.PI*2;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));

/** Irregular radial lobe envelope: y is normalized 0..1, horizontal half-
 * extent ~0.5. Low-frequency bulges form overlapping natural leaf masses.
 * The same sample positions anchor every native silhouette tuft. */
export function canopySurface(t,a,v=0){
 const p=v*2.147,sa=Math.sin(Math.PI*t),s=Math.pow(Math.max(0,sa),.72);
 const lobe=1+.13*Math.sin(a*3+p+t*5)+.10*Math.cos(a*5-p+t*8)+.063*Math.sin(a*9+p-t*13)+.06*Math.cos(t*13+a*2+p);
 const xoff=.045*Math.sin(t*TAU+p)*sa,zoff=.045*Math.cos(t*TAU-p)*sa;
 const rad=.5*s*lobe;
 return [xoff+Math.cos(a)*rad,t+.045*Math.sin(a*5+p+t*9)*sa,zoff+Math.sin(a)*rad*(.91+.08*Math.sin(p+t*7))];
}
export function createCanopyVolumeGeometry(T,{variant=0,detail=true}={}){
 const sectors=detail?18:11,rings=detail?12:8,positions=[],uv=[],indices=[];
 const add=(x,y,z,u,v)=>(positions.push(x,y,z),uv.push(u,v),positions.length/3-1);
 for(let r=0;r<rings;r++){
  const t=.055+.89*r/(rings-1);
  for(let i=0;i<=sectors;i++){
   const a=i/sectors*TAU,p=canopySurface(t,a,variant);
   add(...p,i/sectors*2,t);
   if(r<rings-1&&i<sectors){
    const q=r*(sectors+1)+i,b=q+sectors+1;
    indices.push(q,b,q+1,q+1,b,b+1);
   }
  }
 }
 // Actual closed volume: lower and upper fan share each ring's positions.
 const bottom=add(0,0,0,1,0),top=add(0,1,0,1,1);
 for(let i=0;i<sectors;i++){
  indices.push(bottom,i,i+1);
  const q=(rings-1)*(sectors+1)+i;indices.push(top,q+1,q);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setIndex(indices);g.computeVertexNormals();
 // UV seam has duplicated vertices, blend their normals to avoid a visible
 // light stripe down the side of the otherwise seamless native wrap.
 const n=g.attributes.normal,d=new T.Vector3();
 for(let r=0;r<rings;r++){
  const a=r*(sectors+1),b=a+sectors;
  d.set(n.getX(a)+n.getX(b),n.getY(a)+n.getY(b),n.getZ(a)+n.getZ(b)).normalize();
  n.setXYZ(a,d.x,d.y,d.z);n.setXYZ(b,d.x,d.y,d.z);
 }
 n.needsUpdate=true;g.computeBoundingSphere();return g;
}
export function planCanopyVolumeTufts(q,i,{detail=true}={}){
 const R=dwRand(0x83f112+i*3197),variant=Number(q.key?.slice(-1))%3||0;
 // Staggered silhouette clusters at varied heights and yaw, not coplanar
 // sheets. Each intersects the envelope, so no detached floating leaves.
 const out=[],n=detail?5:2,origin=R()*TAU;
 for(let j=0;j<n;j++){
  const a=origin+j*TAU/n+(R()-.5)*.46,t=.34+R()*.45;
  const p=canopySurface(t,a,variant);p[0]*=.91;p[2]*=.91;
  out.push({p,a,key:R()<.52?'fol_low_wide_bush':'fol_creeping_groundcover',
   w:q.w*(.29+R()*.105),h:q.h*(.25+R()*.11),tilt:(R()-.5)*.42});
 }
 return out;
}
/** Populate the whole lobe with little individual painted sprays. The radial
 * shell is only a layout envelope, NOT a rendered opaque skin. Stagger the
 * depths/tiers, slope the sprays differently and leave negative silhouette. */
export function planYoungCrown(q,i,{detail=true}={}){
 const R=dwRand(0xb144bd+i*1079),base=R()*TAU,kind=q.youngVariant===3?3:q.youngVariant===1?1:0;
 const aspect=[270/262,315/246,317/240,194/156][kind];
 // Three fixed views of one coherent native canopy. Their edge-on
 // portions are suppressed by a view-angle coverage test below, rather
 // than drawing a narrow vertical ribbon through another silhouette.
 const n=3,out=[];
 for(let j=0;j<n;j++){
  const a=base+j*Math.PI/n,scale=.96+R()*.04;
  const h=q.h*scale,w=h*aspect;
  out.push({p:[.015*Math.cos(a),.50+(R()-.5)*.028,.015*Math.sin(a)],a,young:true,
   key:'deepwood_native_bough_'+kind,w,h,yaw:a,tilt:0,
   roll:0,shade:.94+R()*.04});
 }
 return out;
}
export function planCanopySprays(q,i,{detail=true}={}){
 if(q.young)return planYoungCrown(q,i,{detail});
 const R=dwRand(0xd51c23+i*7823),v=Number(q.key?.slice(-1))%3||0,origin=R()*TAU,out=[];
 // Distinct boughs, not sets of pre-composited full crown sprites.
 // A pair of lower side boughs, one raised back bough and a modest top
 // bough are spaced around the actual branch anchor, with air between.
 const n=detail?4:3,aspects=[270/262,315/246,317/240,194/156];
 for(let j=0;j<n;j++){
  const a=origin+j*TAU/n+(R()-.5)*.45;
  const t=j===n-1?.75+(R()-.5)*.14:.39+(R()-.5)*.26;
  const p=canopySurface(t,a,v),depth=j===n-1?.43:.80+R()*.24;
  p[0]*=depth;p[2]*=depth;
  const k=(i+j+Math.floor(R()*3))%4,key='deepwood_native_bough_'+k,
    aspect=aspects[k],scale=(j===n-1?.44:.49)+R()*.12,
    size=Math.sqrt(q.w*q.h)*scale;
  out.push({p,a,key,w:size*Math.sqrt(aspect),h:size/Math.sqrt(aspect),
    yaw:a+(R()-.5)*.65,tilt:(R()-.5)*.44,roll:(R()-.5)*.46,
    shade:.86+.14*R()});
 }
 return out;
}
/** The dominant view remains painted and porous. Use angular alpha
 * coverage to hide perpendicular views; transforms stay fixed in world
 * space and the baked shadow footprint never turns with the camera. */
export function youngCrownViewCoverage(facing){
 const t=clamp((Math.abs(facing)-.60)/.20,0,1);return t*t*(3-2*t);
}
function bindYoungCrownCoverage(material){
 const prior=material.onBeforeCompile,priorKey=material.customProgramCacheKey;
 material.onBeforeCompile=function(shader,renderer){
  prior.call(this,shader,renderer);
  shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>',`
    vec2 dwYoungView=cameraPosition.xz-vDWNLWorld.xz;
    float dwYoungFacing=abs(dot(normalize(vDWNLNormal.xz),normalize(dwYoungView+vec2(0.00001))));
    diffuseColor.a*=smoothstep(.60,.80,dwYoungFacing);
    #include <alphatest_fragment>
  `);
 };
 material.customProgramCacheKey=function(){return priorKey.call(this)+'|young-crown-view-alpha';};
 material.needsUpdate=true;
}
export async function attachDeepwoodCanopyVolumes({T,group,ren,crowns,naturalLight,IM,cutoutTexture}){
 const loader=new T.TextureLoader(),keys=Array.from({length:4},(_,i)=>'deepwood_native_bough_'+i);
 const sources={};
 await Promise.all(keys.filter(k=>!IM[k]).map(async k=>{
  sources[k]=(await loader.loadAsync(new URL(k+'.png',BASE).href)).image;
 }));
 const mats=Object.fromEntries(keys.map(k=>{
  const map=cutoutTexture(T,ren,IM[k]||sources[k],{decontaminate:true});
  const material=new T.MeshBasicMaterial({map,side:T.DoubleSide,alphaTest:.40,color:0xffffff,fog:true});
  naturalLight.bind(material,{kind:'foliage',wind:false,receiveCanopy:false,gain:.88});
  return [k,material];
 }));
 // A little native spray wraps over a curved relief. Multiple such sprays
 // have free-standing depth and genuinely different world orientations; none
 // are attached to the viewer. No stretched solid surface or broad leaf plane.
 const geo=new T.PlaneGeometry(1,1,2,2),pos=geo.attributes.position;
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i);
  pos.setZ(i,.065*Math.cos(x*Math.PI)*Math.cos(y*Math.PI));
 }
 pos.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingSphere();
 const youngMats=Object.fromEntries(keys.map(k=>{
  const mat=new T.MeshBasicMaterial({map:mats[k].map,side:T.DoubleSide,alphaTest:.40,color:0xffffff,fog:true});
  naturalLight.bind(mat,{kind:'foliage',wind:false,receiveCanopy:false,gain:.88});bindYoungCrownCoverage(mat);return [k,mat];
 }));
 const obj=new T.Object3D(),local=new T.Vector3(),batches=new Map(),size=72;let totalTufts=0;
 for(let i=0;i<crowns.length;i++){
  const q=crowns[i],dist=dwNearest(q.x,q.z).d,detail=dist<21;
  obj.position.set(q.x,q.y,q.z);obj.rotation.set(q.rx||0,q.ry||0,0);
  obj.scale.set(q.w*.95,q.h,Math.min(q.w,q.h)*(.88+.10*Math.sin(i*1.81)));
  obj.updateMatrix();const body=obj.matrix.clone();
  for(const t of planCanopySprays(q,i,{detail})){
   local.set(...t.p).applyMatrix4(body);
   obj.position.copy(local);
   obj.rotation.set(t.tilt,q.ry+t.yaw,t.roll,'YXZ');
   obj.scale.set(t.w,t.h,Math.min(t.w,t.h));obj.updateMatrix();
   const id=Math.floor(q.x/size)+','+Math.floor(q.z/size)+':'+t.key+(t.young?':young':'');
   if(!batches.has(id))batches.set(id,{key:t.key,list:[],young:!!t.young});
   batches.get(id).list.push({matrix:obj.matrix.clone(),shade:t.shade});totalTufts++;
  }
 }
 const color=new T.Color();
 for(const b of batches.values()){
  const mesh=new T.InstancedMesh(geo,b.young?youngMats[b.key]:mats[b.key],b.list.length);
  mesh.name=b.young?'Deepwood compact native young crown':'Deepwood porous native leaf sprays';
  for(let i=0;i<b.list.length;i++){
   const q=b.list[i];mesh.setMatrixAt(i,q.matrix);
   color.setRGB(q.shade,q.shade,q.shade);mesh.setColorAt(i,color);
  }
  mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();mesh.frustumCulled=true;
  mesh.castShadow=false;mesh.receiveShadow=false;group.add(mesh);tagBatchShadow(mesh);
 }
 return {count:crowns.length,tuftCount:totalTufts,meshes:batches.size};
}
