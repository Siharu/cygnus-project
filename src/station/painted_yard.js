// UV-baked yard surfaces. Source buildYard owns placement/collision.
const root=new URL('../../assets/game/locations/painted_yard/',import.meta.url);
export const YARD_MODEL_KEYS=Object.freeze(['truck_covered','truck_open','guard_post','watchtower','barrier','signal_mast','generator']);
const close=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<.003;
export function yardPlacementMatches(manifest,key,x,z,turn){
 return manifest?.schema===1&&Array.isArray(manifest.placements)&&manifest.placements.some(p=>p?.model===key&&Array.isArray(p.position)&&p.position.length===3&&close(p.position[0],x)&&close(p.position[1],0)&&close(p.position[2],z)&&close(p.rotationY,turn));
}
export function validateYardModel(T,obj,meta){
 if(!obj?.isObject3D||!Array.isArray(meta?.bounds)||meta.bounds.length!==2||!meta.bounds.every(v=>Array.isArray(v)&&v.length===3))return false;
 let meshCount=0,glazing=false,bad=false;
 obj.traverse(o=>{if(!o.isMesh)return;meshCount++;const a=o.geometry?.attributes;if(!a?.position||!a?.uv||a.uv.count!==a.position.count)bad=true;for(const m of (Array.isArray(o.material)?o.material:[o.material])){if(!m?.map)bad=true;if(m?.transmission>0)glazing=true;}});
 if(!meshCount||bad||glazing!==Boolean(meta.glass_material))return false;
 const box=new T.Box3().setFromObject(obj);return !box.isEmpty()&&[box.min.toArray(),box.max.toArray()].every((v,i)=>v.every((n,j)=>close(n,meta.bounds[i][j])));
}
export function opaqueYardMaterial(m,cache){
 if(!(m?.transmission>0))return m;
 if(!cache.has(m)){const q=m.clone();q.name=(m.name||'yard_glazing')+'_opaque';q.transmission=0;q.transmissionMap=null;q.thickness=0;cache.set(m,q);}
 return cache.get(m);
}
export async function loadPaintedYard(T,{readManifest=async()=>{const r=await fetch(new URL('manifest.json',root));if(!r.ok)throw Error('yard manifest unavailable');return r.json();},loadModel=url=>new T.GLTFLoader().loadAsync(url),warn=(...a)=>console.warn(...a)}={}){
 let manifest;try{manifest=await readManifest();if(manifest?.schema!==1||!manifest.models)throw Error('unsupported yard manifest');}catch(e){warn('Painted yard unavailable; using procedural yard',e?.message??String(e));return null;}
 const models=new Map(),opaque=new Map(),switches=[];let low=false;
 await Promise.all(YARD_MODEL_KEYS.map(async key=>{try{
   const meta=manifest.models[key];if(meta?.file!==key+'/model.glb')throw Error('missing or unexpected local model path');
   const {scene}=await loadModel(new URL(meta.file,root).href);
   if(!validateYardModel(T,scene,meta))throw Error('model geometry, texture or glazing mismatch');
   scene.traverse(o=>{if(!o.isMesh)return;for(const m of Array.isArray(o.material)?o.material:[o.material]){
     // Match the existing numeric RGB paint workflow.
     if(m?.map){m.map.colorSpace=T.NoColorSpace;m.map.magFilter=T.NearestFilter;m.map.needsUpdate=true;}
   }});models.set(key,scene);
 }catch(e){warn('Painted yard '+key+' unavailable; using procedural fallback',e?.message??String(e));}}));
 return {get loadedCount(){return models.size;},model(key,x,z,turn){
   const source=models.get(key);if(!source||!yardPlacementMatches(manifest,key,x,z,turn))return null;
   const obj=source.clone(true);obj.name='painted_yard_'+key;obj.userData.paintedYardModel=key;
   obj.traverse(o=>{if(!o.isMesh)return;const high=o.material,lowMat=Array.isArray(high)?high.map(m=>opaqueYardMaterial(m,opaque)):opaqueYardMaterial(high,opaque);
     if(Array.isArray(high)?high.some((m,i)=>m!==lowMat[i]):high!==lowMat){switches.push([o,high,lowMat]);if(low)o.material=lowMat;}
   });return obj;
 },setLowQuality(value){value=Boolean(value);if(value===low)return;low=value;for(const [o,high,lowMat] of switches)o.material=low?lowMat:high;}};
}
