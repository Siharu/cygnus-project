import {creatureSurface} from '../enemy_light.js'
import {poseFor} from './poses.js'
const files=new Map()
export async function readRig(kind,read=async path=>{
 const r=await fetch(new URL('../../../assets/game/tide/'+path,import.meta.url))
 if(!r.ok)throw Error('Missing '+path)
 return path.endsWith('.bin')?r.arrayBuffer():r.json()
}){
 if(files.has(kind))return files.get(kind)
 const [[joints,parts],buffer]=await Promise.all(['json','bin'].map(ext=>read('rig'+kind+'.'+ext)))
 let offset=0
 const groups=parts.map(([name,n,m,palette])=>{
  const coords=new Int16Array(buffer,offset,n*3);offset+=n*6
  const indices=new Uint16Array(buffer,offset,m*4);offset+=m*8
  const p=new Float32Array(m*9),col=new Float32Array(m*9)
  for(let i=0;i<m;i++){
   const paint=palette[indices[i*4+3]]
   for(let j=0;j<3;j++){
    const a=indices[i*4+j]*3
    for(let c=0;c<3;c++){p[i*9+j*3+c]=coords[a+c]/3500;col[i*9+j*3+c]=paint[c]/255*(paint[3]?1.54:1)}
   }
  }
  return {name,p,col}
 })
 if(offset!==buffer.byteLength)throw Error('Wrong rig length')
 const actor={joints,groups};files.set(kind,actor);return actor
}
export function puppet(T,actor,kind){
 const root=new T.Group(),bones=[]
 const material=creatureSurface(T)
 root.userData.tideRig=true
 for(const {name,p,col} of actor.groups){
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(p,3));geo.setAttribute('color',new T.BufferAttribute(col,3))
  geo.computeVertexNormals()
  const mesh=new T.Mesh(geo,material);mesh.name=name;mesh.matrixAutoUpdate=false;bones.push(mesh);root.add(mesh)
 }
 root.rotation.x=-Math.PI/2
 function update(s,scale,style){
  const pose=poseFor(kind,actor,s,scale)
  root.position.set(s.e.x,s.height,s.e.y);root.scale.setScalar(scale)
  material.uniforms.hit.value=s.flashE*3;material.uniforms.style.value=style
  for(const b of bones){
   const m=pose[b.name]
   b.visible=!!m&&m.some((v,i)=>i%4!==3&&Math.abs(v)>.0001)
   if(!b.visible)continue
   b.matrix.set(...m,0,0,0,1);b.matrixWorldNeedsUpdate=true
  }
 }
 return {root,update,bones}
}
