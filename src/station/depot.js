import {tagStaticShadow} from '../env/shadow_casters.js';
// The GLB contains geometry only. Share the original pixel atlas and yard lighting.
export async function loadDepot(T, building) {
  const url = new URL('../../assets/game/maintenance_depot.glb', import.meta.url);
  const {scene} = await new T.GLTFLoader().loadAsync(url.href);
  const mesh = scene.children[0];
  const {map, color} = building.s.material;
  // glTF stores top-down UVs. The shared sprite atlas uses WebGL's flipped upload.
  const uv = mesh.geometry.attributes.uv;
  if (map.flipY) for (let i=0;i<uv.count;i++) uv.setY(i,1-uv.getY(i));
  mesh.material.dispose();
  mesh.material = new T.MeshBasicMaterial({map, side:T.DoubleSide, alphaTest:.4,
    stencilWrite:true, stencilRef:1, stencilZPass:T.ReplaceStencilOp});
  mesh.material.color = color;
  mesh.position.copy(building.s.position);tagStaticShadow(mesh,{range:43,extent:12});building.s.shadowModel=mesh;
  return mesh;
}
