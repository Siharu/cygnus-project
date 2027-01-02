// 8 rows × 8 native 160px cells. A single lazy image on the two offshore maps.
export async function shorePlates(T,IM,makeCanvas){
 if(IM.shore_plates)return IM.shore_plates
 if(makeCanvas)return makeCanvas(1280,1280)
 const tex=await new T.TextureLoader().loadAsync(new URL('../../../assets/game/drift/shore_plates.png',import.meta.url).href)
 const im=tex.image;tex.dispose();IM.shore_plates=im;return im
}
// Paired actual depth / local height payload from Codex's editable art bake.
export async function shoreDepth(T,IM,makeCanvas){
 if(IM.shore_depth)return IM.shore_depth
 if(makeCanvas)return makeCanvas(1280,1280)
 const tex=await new T.TextureLoader().loadAsync(new URL('../../../assets/game/drift/shore_depth.png',import.meta.url).href)
 const im=tex.image;tex.dispose();IM.shore_depth=im;return im
}
export async function shoreNormalData(T,IM,makeCanvas){
 if(makeCanvas)return {normals:null,shapes:[]};
 if(IM.shore_normalData)return IM.shore_normalData;
 try{
 const tex=await new T.TextureLoader().loadAsync(new URL('../../../assets/game/drift/shore_normals.png',import.meta.url).href);
 const normals=tex.image;tex.dispose();
 const response=await fetch(new URL('../../../assets/game/drift/shore_shapes.json',import.meta.url));
 if(!response.ok)throw new Error('Missing authored shore geometry');
 return IM.shore_normalData={normals,shapes:await response.json()};
 }catch(error){console.warn("Optional authored relief unavailable, retaining original depth art",error);return {normals:null,shapes:[]};}
}
export function cutPlate(im,k,make,face=0){
 const c=make?make(160,160):Object.assign(document.createElement('canvas'),{width:160,height:160})
 c.getContext('2d').drawImage(im,(face&7)*160,k*160,160,160,0,0,160,160)
 return c
}
// Columns are clockwise object turns in world space. Keep the UV origin at
// the lower edge of the correct row even on devices without mipmapping.
export function plateUV(geometry,row,face){
 const a=geometry.attributes.uv
 const corner=geometry.userData.baseUV??=a.array.slice()
 for(let i=0;i<a.count;i++)a.setXY(i,((face&7)+.004+.992*corner[2*i])/8,(7-row+.004+.992*corner[2*i+1])/8)
 a.needsUpdate=true
}

// Project the alpha cutout away from the dominant light and keep it on the
// local terrain. Only the sparse hero props need individual shadow meshes.
export function castPlate(T,group,im,k,face,x,z,width,height,floor,make){
 const tex=new T.CanvasTexture(cutPlate(im,k,make,face))
 const mat=new T.MeshBasicMaterial({map:tex,color:0x061524,transparent:true,opacity:.38,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})
 const geo=new T.PlaneGeometry(1,1,12,12),pos=geo.attributes.position,uv=geo.attributes.uv
 const mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;mesh.renderOrder=1;mesh.name='Projected shadow'
 group.add(mesh)
 let lastX=NaN,lastZ=NaN
 return function update(sx,sz,amount,turn=0){
  const next=(face+turn)&7
  if((tex.userData.face??face)!==next){
   tex.image=cutPlate(im,k,make,next);tex.needsUpdate=true;tex.userData.face=next
  }
  mesh.visible=amount>.005;mat.opacity=amount
  if(!mesh.visible||Math.abs(lastX-sx)+Math.abs(lastZ-sz)<.008)return
  lastX=sx;lastZ=sz
  for(let i=0;i<pos.count;i++){
   const u=(uv.getX(i)-.5)*width*.7071,v=(uv.getY(i)-.2625)*height
   const a=x+u+v*sx,b=z-u+v*sz
   pos.setXYZ(i,a,floor(a,b)+.064,b)
  }
  pos.needsUpdate=true
 }
}
