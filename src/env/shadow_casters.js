// Shared caster/receiver capability contract for maps. No map ID or camera
// species is assumed. A real mesh projects its world geometry; a sprite/card
// uses its authored art anchor; a detached proxy can give a thin painted
// object a physical thickness so it doesn't vanish at an edge-on light angle.
export function shadowCasterKind(s) {
  if(!s)return 'none';
  if(s.shadowProxy)return 'proxy';
  if(s.isMesh&&!s.isSprite&&s.geometry?.attributes?.position)return 'mesh';
  return 'card';
}
// A static world root participates without name/map tests. Keep terrain,
// water and decorative VFX untagged. 'solid' means the geometry itself
// defines the silhouette; textured cutouts keep their real alpha map.
let tagRevision=0;
export const shadowTagRevision=()=>tagRevision;
export function tagStaticShadow(owner,{solid=false,range=43,extent=0}={}) {
  owner.userData.shadowStatic={solid:!!solid,range,extent};tagRevision++;
  return owner;
}
// Batch geometry reports its actual bounds, not an arbitrary map radius.
export function tagBatchShadow(owner,{solid=false}={}){
  if(owner.isInstancedMesh){owner.computeBoundingSphere?.();}
  else owner.geometry?.computeBoundingSphere?.();
  const b=owner.isInstancedMesh?owner.boundingSphere:owner.geometry?.boundingSphere;
  if(!b||!Number.isFinite(b.radius))return owner;
  tagStaticShadow(owner,{solid,range:38,extent:b.radius});
  owner.userData.shadowStatic.center=[b.center.x,b.center.y,b.center.z];
  return owner;
}
export function staticShadowDescriptor(owner) {
  if(owner?.userData?.shadowStatic)return owner.userData.shadowStatic;
  // Backward compatibility for older modular buildings and wrapped props.
  if(owner?.isMesh&&owner.userData?.modularType&&owner.geometry?.attributes?.position)return {solid:true,range:48,extent:Math.max(owner.userData.a||0,owner.userData.b||0)};
  if(owner?.userData?.cityPropWrap)return {solid:true,range:38,extent:0};
  return null;
}
export function flatGroundReceiver(mode) { return mode==='streamed-flat'; }
export function shadowReceiverWeights(options,castStrength) {
  const sat=x=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0));
  const cast=sat(castStrength),rain=sat(options?.rain),cloud=sat(options?.cloud);
  return {raised:.48*cast,ground:flatGroundReceiver(options?.groundReceiver)?.66*cast:0,soft:1+2.1*rain+1.3*cloud};
}
// Physical world-space caster for a cylindrical pole and curved narrow arm.
// Geometry and material are shared across all instances (light-only proxy),
// never added to the visible render/collision scene.
export function slenderLampShadowProxy(T,{dx,dz,reach,height},shared={}) {
  if(!Number.isFinite(dx+dz+reach+height)||height<=0)return null;
  const cylinder=shared.cylinder??(shared.cylinder=new T.CylinderGeometry(1,1,1,8,1,false));
  const material=shared.material??(shared.material=new T.MeshBasicMaterial());
  const cache=shared.lampShapes??(shared.lampShapes=new Map());
  const key=[dx,dz,reach,height].map(n=>n.toFixed(4)).join(':');
  if(cache.has(key))return new T.Mesh(cache.get(key),material);
  const vertices=[],indices=[],v=new T.Vector3(),matrix=new T.Matrix4(),rotation=new T.Quaternion(),up=new T.Vector3(0,1,0);
  const vec=(t,y)=>new T.Vector3(dx*t,y,dz*t);
  const positions=cylinder.attributes.position,index=cylinder.index;
  const rod=(a,b,r)=>{
    const delta=b.clone().sub(a),n=delta.length();
    if(n<.01)return;
    rotation.setFromUnitVectors(up,delta.clone().normalize());
    matrix.compose(a.clone().addScaledVector(delta,.5),rotation,new T.Vector3(r,n,r));
    const offset=vertices.length/3;
    for(let i=0;i<positions.count;i++){
      v.fromBufferAttribute(positions,i).applyMatrix4(matrix);vertices.push(v.x,v.y,v.z);
    }
    for(let i=0;i<index.count;i++)indices.push(index.getX(i)+offset);
  };
  const bend=height*.90,tip=height+Math.min(.16,height*.04);
  rod(vec(0,.02),vec(0,bend),.105);
  rod(vec(0,bend),vec(reach*.14,tip),.075);
  rod(vec(reach*.14,tip),vec(reach*.72,tip),.075);
  rod(vec(reach*.72,tip),vec(reach,height),.095);
  rod(vec(reach*.78,height),vec(reach*1.08,height-.08),.18);
  rod(vec(0,.025),vec(0,.24),.20);
  // Merge the six shapes so each lamp still costs exactly ONE fixed-depth
  // draw. Identical direction/size poles share the cached geometry.
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setIndex(indices);
  cache.set(key,geo);return new T.Mesh(geo,material);
}
