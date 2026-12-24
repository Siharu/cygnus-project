import {tagStaticShadow} from '../env/shadow_casters.js';
import {installDepotFinish,buildDepotGrowth} from './depot_finish.js';
import {loadImage} from './safe_img.js';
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
  installDepotFinish(mesh.material,map.flipY);
  // Original painted creepers, as a single world-space mesh. Geometry-only
  // callers (Node tests/exporters) still use the exact shell without loading DOM art.
  if(typeof document!=='undefined' && typeof Image!=='undefined'){
    const image=await loadImage(new URL('../../assets/game/fol_creeping_groundcover.png',import.meta.url).href,
      {label:'depot groundcover',w:301,h:194});
    if(!image.missing){
      const foliage=new T.Texture(image);foliage.magFilter=foliage.minFilter=T.NearestFilter;
      foliage.generateMipmaps=false;foliage.needsUpdate=true;
      mesh.add(buildDepotGrowth(T,foliage,color));
    }
  }
  mesh.position.copy(building.s.position);tagStaticShadow(mesh,{range:43,extent:12});building.s.shadowModel=mesh;
  return mesh;
}
