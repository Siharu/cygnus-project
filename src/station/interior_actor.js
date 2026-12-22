// Authored isometric room art is diffuse, pre-lit. Characters in that same
// art layer should be shaded by the same room mood, not by a camera-facing
// Lambert normal that makes them look pasted over the furniture.
const clamp=x=>Math.max(0,Math.min(1,x));
export function interiorActorTint(base,mood,windowLight=[0,0,0]){
 return [0,1,2].map(i=>{const bounce=Array.isArray(windowLight)?windowLight[i]||0:(windowLight?.strength||0)*.20*(.65+.35*(windowLight.color?.[i]??1))*base[i]*mood[i];return clamp(base[i]*mood[i]*1.10+.025+bounce);});
}
export function createInteriorActorMaterial(T,map){
 const mat=new T.MeshBasicMaterial({map,color:0xffffff,alphaTest:.5,transparent:false,depthWrite:true,side:T.DoubleSide,fog:false});
 mat.stencilWrite=true;mat.stencilRef=1;mat.stencilZPass=T.ReplaceStencilOp;return mat;
}
export function applyInteriorActorMaterial(mat,base,mood,map,windowLight){
 mat.map=map;const tint=interiorActorTint(base,mood,windowLight);mat.color.setRGB(...tint);return tint;
}
