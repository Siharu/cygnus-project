// Authoritative collision rows for the shared building-interior origin.
// Billboard art is not a floor footprint. Allow a single painted assembly to
// own several measured collision boxes without calling its own joins overlaps.
export function interiorItemColliders(item,{ix=0,iz=0,owner='interior:'+item.k+':'+item.x+':'+item.z}={}){
 const parts=item.collisionParts|| (item.solid?[{dx:0,dz:0,solid:item.solid}]:[]);
 return parts.map(part=>({
  x:ix+item.x+(part.dx||0),z:iz+item.z+(part.dz||0),
  rx:part.solid[0],rz:part.solid[1],interior:true,
  name:item.k+(part.name?' / '+part.name:''),owner,
  overlapGroup:item.overlapGroup,
  reviewOverlap:item.reviewOverlap!==false&&item.layer!=='wall'&&item.layer!=='floor'&&item.layer!=='decal',
 }));
}
export function interiorPartitionCollider(wall,{ix=0,iz=0,owner='partition:'+wall.x+':'+wall.z}={}){
 return {x:ix+wall.x,z:iz+wall.z,rx:wall.solid[0],rz:wall.solid[1],interior:true,name:'interior wall partition',owner,reviewOverlap:false,reviewSize:false};
}
