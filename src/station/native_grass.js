import {patchScale} from './grass_layers.js';
// Batch helper for the native hand-painted blade atlas and actual 3D grass.
// All roots are placed from the area's existing terrain/placement records.
import {nativeBladeMap,createGrassClumpGeometry} from './deepwood_grass_carpet.js';
import {bindRootedGrassWind} from './grass_motion.js';
// If a low-resolution/missing image cannot supply real blade pigment, keep
// the original painted grass cards instead of inventing a new palette.
const atlasCache=new WeakMap();
export function prepareNativeGrassMap(T,IM){
 const im=IM?.fol_tall_wild_grass;
 if(!im?.width||!im?.height||typeof document==='undefined')return null;
 if(atlasCache.has(im))return atlasCache.get(im);
 let map=null;
 try{map=nativeBladeMap(T,IM);}catch(err){if(!/native painted grass texture|no usable blade pixels|canvas|image/i.test(String(err)))throw err;}
 atlasCache.set(im,map);return map;
}
export function createNativeGrassBatch({T,group,IM,records,chunkSize=0,name='Rooted grass',fog=true,detail=true,map=prepareNativeGrassMap(T,IM)}){
 if(!records.length||!map)return {meshes:[],count:0,material:null,update(){}};
 const material=bindRootedGrassWind(new T.MeshBasicMaterial({map,side:T.DoubleSide,vertexColors:true,fog}));
 const high=createGrassClumpGeometry(T,{variant:0,detail,understory:detail?11:6}),low=chunkSize?createGrassClumpGeometry(T,{variant:1,detail:false}):null;
 const chunks=new Map(),dummy=new T.Object3D(),color=new T.Color(),meshes=[];
 function emit(geo,items,label){
  const m=new T.InstancedMesh(geo,material,items.length);
  m.name=name+' '+label;m.userData.rootedGrass=true;m.userData.grassRootOffset=0;
  for(let i=0;i<items.length;i++){
   const q=items[i];dummy.position.set(q.x,q.y??-.025,q.z);dummy.rotation.set(0,q.ry??0,0);
   dummy.scale.set(q.spread??q.h,q.h*patchScale(q.x,q.z),q.spread??q.h);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);
   const rgb=q.rgb??[q.tone??1,q.tone??1,q.tone??1];color.setRGB(...rgb);m.setColorAt(i,color);
  }
  m.computeBoundingSphere();if(m.boundingSphere)m.boundingSphere.radius+=2; // worst storm bend/camera edge
  group.add(m);meshes.push(m);return m;
 }
 if(chunkSize){
  for(const q of records){const ix=Math.floor(q.x/chunkSize),iz=Math.floor(q.z/chunkSize),id=ix+','+iz;
   if(!chunks.has(id))chunks.set(id,{x:(ix+.5)*chunkSize,z:(iz+.5)*chunkSize,items:[]});chunks.get(id).items.push(q);}
  for(const c of chunks.values()){
   c.near=emit(high,c.items,'near');c.far=emit(low,c.items,'far');c.far.visible=false;
  }
 }else emit(high,records,'single');
 const worldOrigin=new T.Vector3();
 function update(cam,tint,visible=true){
  if(tint)material.color.setRGB(...tint);
  if(chunkSize&&cam){
   group.getWorldPosition(worldOrigin);
   for(const c of chunks.values()){const d=Math.hypot(cam.x-worldOrigin.x-c.x,cam.z-worldOrigin.z-c.z);c.near.visible=visible&&d<48;c.far.visible=visible&&d>=48;}
  }else for(const m of meshes)m.visible=visible;
 }
 return {meshes,material,count:records.length,update};
}
