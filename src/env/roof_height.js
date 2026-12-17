// Rasterize the roof material group once. Geometry can be indexed (box) or
// unindexed (gable). Heights are world Y in quarter units, zero is open air.
export const roofUniforms = {
  uRoofHeight: {value:null}, uRoofRegion: {value:new Float32Array(4)}
};
export const ROOF_HEIGHT_GLSL = `
uniform sampler2D uRoofHeight;
uniform vec4 uRoofRegion;
float roofHeight(vec2 xz){
  vec2 uv=(xz-uRoofRegion.xy)*uRoofRegion.zw;
  if(uRoofRegion.z<=0. || any(lessThan(uv,vec2(0.))) || any(greaterThanEqual(uv,vec2(1.)))) return 0.;
  return texture2D(uRoofHeight,uv).r*63.75;
}
`;

export function bakeRoofs(T,root,bounds,width=1536,height=2048,format=T.RedFormat) {
  const data=new Uint8Array(width*height);
  const {x0,x1,z0,z1}=bounds;
  const sx=width/(x1-x0), sz=height/(z1-z0);
  const region=new Float32Array([x0,z0,sx/width,sz/height]);
  root.updateWorldMatrix(true,true);
  root.traverse(mesh=>{
    if(!mesh.isMesh || !mesh.userData.modularType) return;
    const g=mesh.geometry;
    function point(i){
      const v=new T.Vector3().fromBufferAttribute(g.attributes.position,g.index?g.index.getX(i):i);
      v.applyMatrix4(mesh.matrixWorld);
      v.x=(v.x-x0)*sx-.5;
      v.z=(v.z-z0)*sz-.5;
      return v;
    }
    for(const group of g.groups){
      if(group.materialIndex!==2) continue;
      for(let i=group.start;i<group.start+group.count;i+=3){
        const a=point(i),b=point(i+1),c=point(i+2);
        const bx=b.x-a.x,bz=b.z-a.z,cx=c.x-a.x,cz=c.z-a.z;
        const det=bx*cz-bz*cx;
        if(Math.abs(det)<1e-6) continue;
        const left=Math.max(0,Math.ceil(Math.min(a.x,b.x,c.x)));
        const right=Math.min(width-1,Math.max(a.x,b.x,c.x));
        const top=Math.max(0,Math.ceil(Math.min(a.z,b.z,c.z)));
        const bottom=Math.min(height-1,Math.max(a.z,b.z,c.z));
        for(let z=top;z<=bottom;z++) for(let x=left;x<=right;x++){
          const u=((x-a.x)*cz-(z-a.z)*cx)/det;
          const v=((z-a.z)*bx-(x-a.x)*bz)/det;
          if(u<-.00001 || v<-.00001 || u+v>1.00001) continue;
          const y=a.y+u*(b.y-a.y)+v*(c.y-a.y);
          const k=z*width+x;
          data[k]=Math.max(data[k],Math.min(255,Math.round(y*4)));
        }
      }
    }
  });
  const texture=new T.DataTexture(data,width,height,format);
  texture.unpackAlignment=1;
  texture.needsUpdate=true;
  return {texture,region};
}

export function showRoofs(atlas,visible){
  if(visible){
    roofUniforms.uRoofHeight.value=atlas.texture;
    roofUniforms.uRoofRegion.value.set(atlas.region);
  } else if(roofUniforms.uRoofHeight.value===atlas.texture){
    roofUniforms.uRoofRegion.value.fill(0);
    roofUniforms.uRoofHeight.value=null;
  }
}
