import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import * as T from '../lib/three-r187/build/three.module.js'
import {layout} from '../src/station/tide/layout.js'
import {sites,portFixtures} from '../src/station/tide/low_water_plan.js'
import {waterfront} from '../src/station/tide/low_water_art.js'
import {frames} from '../src/station/tide/port_atlas.js'
import {PORT_SOLIDS,PORT_TEXELS_PER_METRE,portGeometry,addPortShells,projectShell} from '../src/station/tide/port_shells.js'
import {buildings} from '../src/station/tide/native.js'

const game=new URL('../assets/game/',import.meta.url)
function readPNG(path){
 const b=readFileSync(new URL(path,game));let p=8,w,h,parts=[]
 while(p<b.length){
  const n=b.readUInt32BE(p),tag=b.toString('ascii',p+4,p+8),d=b.subarray(p+8,p+8+n)
  if(tag==='IHDR'){w=d.readUInt32BE(0);h=d.readUInt32BE(4);assert.equal(d[8],8);assert.equal(d[9],6);assert.equal(d[12],0)}
  if(tag==='IDAT')parts.push(d);p+=12+n
 }
 const raw=inflateSync(Buffer.concat(parts)),stride=w*4,data=new Uint8Array(stride*h)
 const paeth=(a,b,c)=>{const q=a+b-c,pa=Math.abs(q-a),pb=Math.abs(q-b),pc=Math.abs(q-c);return pa<=pb&&pa<=pc?a:pb<=pc?b:c}
 for(let y=0,s=0;y<h;y++){
  const filter=raw[s++]
  for(let x=0;x<stride;x++){const i=y*stride+x,a=x>=4?data[i-4]:0,b=y?data[i-stride]:0,c=y&&x>=4?data[i-stride-4]:0
   data[i]=(raw[s++]+(filter===0?0:filter===1?a:filter===2?b:filter===3?Math.floor((a+b)/2):paeth(a,b,c)))&255}
 }
 return {w,h,data}
}
const faceNames=['front','back','left','right','roof','iso']
test('six authored building families share no more than 96 opaque palette colors; all alpha masks remain binary',()=>{
 for(const [,key] of waterfront){
  const colours=new Set()
  for(const face of faceNames){
   const {data}=readPNG('architecture/'+key+'/'+face+'.png')
   let opaque=0,transparent=0
   for(let i=0;i<data.length;i+=4){
    assert.ok(data[i+3]===255||data[i+3]===0)
    if(data[i+3]===255){colours.add(data[i]*65536+data[i+1]*256+data[i+2]);opaque++}
    else transparent++
   }
   assert.ok(opaque>50&&transparent>0,key+'/'+face)
  }
  assert.ok(colours.size>32&&colours.size<=96,key+' '+colours.size)
 }
})
test('nearest atlas has exact source pixels, preserving pixel-centred coordinates and extruded 3px padding',()=>{
 const atlas=readPNG('low_water/shells.png')
 assert.deepEqual([atlas.w,atlas.h],[1024,1024]);assert.equal(Object.keys(frames).length,54)
 const cmp=(x,y,pixels,i)=>{const d=(y*1024+x)*4;for(let k=0;k<4;k++)assert.equal(atlas.data[d+k],pixels[i+k])}
 for(const [key,[u,v,w,h]] of Object.entries(frames)){
  assert.equal(u%1,.5);assert.equal(v%1,.5)
  const dir=/_front$|_back$|_left$|_right$|_roof$/.test(key)
   ?'architecture/lw_'+key.slice(0,key.lastIndexOf('_'))+'/'+key.slice(key.lastIndexOf('_')+1)+'.png'
   :'low_water/'+key+'.png'
  const src=readPNG(dir)
  assert.deepEqual([src.w,src.h],[w+1,h+1])
  const ox=Math.floor(u),oy=Math.floor(v)
  for(let y=-3;y<src.h+3;y++)for(let x=-3;x<src.w+3;x++){
   const ix=Math.max(0,Math.min(src.w-1,x)),iy=Math.max(0,Math.min(src.h-1,y))
   cmp(ox+x,oy+y,src.data,(iy*src.w+ix)*4)
  }
 }
})
test('20 real mesh families have finite vertices, normals, cropped atlas UVs and modest geometry',()=>{
 const list=[...Object.keys(PORT_SOLIDS),...Object.keys(portFixtures),'crate_stack','crate_wood_closed','pallet','barrel_metal_rust','transmitter_cabinet']
 assert.equal(list.length,20);assert.equal(PORT_TEXELS_PER_METRE,16)
 for(const name of list){
  const g=portGeometry(T,name)
  for(const attr of ['position','normal','uv','color'])assert.ok(g.attributes[attr].array.every(Number.isFinite),name)
  assert.ok(g.attributes.uv.array.every(n=>n>=0&&n<=1))
  const size=g.boundingBox.getSize(new T.Vector3());assert.ok(size.x>.1&&size.y>.1&&size.z>.1,name)
  assert.ok(g.attributes.position.count/3<1000,name)
 }
 // A tiny .075m rail/post should never map a full 64px tile per side.
 const g=portGeometry(T,'lw_bench'),uv=g.attributes.uv
 assert.ok(Math.abs(uv.getX(0)-uv.getX(1))*1024<=2.001)
})
test('real shell render receives existing shared depth and source uniforms and fallback remains available',()=>{
 const L=layout(12),group=new T.Group(),focus=new T.Vector2(),batches={}
 for(const [,name] of waterfront)batches['bld_'+name]=[{x:0,y:0,z:0,w:8,h:8}]
 const uniforms={uLamps:{value:.5},uSunWorld:{value:new T.Vector3(0,1,0)},uSunActive:{value:1},surfaceShadowUniforms:{uObjectShade:{value:.8},uFixedDepth:{value:new T.Texture()},uFixedVP:{value:new T.Matrix4()},uGroundShadowSoft:{value:.5}}}
 assert.equal(addPortShells(T,group,L,{},batches,uniforms,focus).size,0)
 assert.equal(addPortShells(T,new T.Group(),layout(13),{lw_shells:{width:1024,height:1024}},batches,uniforms,focus).size,0)
 assert.equal(addPortShells(T,group,L,{lw_shells:{width:1024,height:1024}},batches,uniforms,focus).size,6)
 assert.equal(group.children.length,6)
 const mesh=group.children[0],mat=mesh.material
 assert.equal(mat.map.magFilter,T.NearestFilter);assert.equal(mat.map.minFilter,T.NearestFilter);assert.equal(mat.map.generateMipmaps,false)
 assert.ok(mesh.receiveShadow&&mesh.userData.shadowStatic.solid)
 const shader={uniforms:{},vertexShader:T.ShaderLib.lambert.vertexShader,fragmentShader:T.ShaderLib.lambert.fragmentShader}
 mat.onBeforeCompile(shader)
 assert.equal(shader.uniforms.uSurfaceDepth,uniforms.surfaceShadowUniforms.uFixedDepth)
 assert.equal(shader.uniforms.portSun,uniforms.uSunWorld)
 assert.match(shader.fragmentShader,/reflectedLight\.directDiffuse\*=1\.-\.83\*portShadow\*portCoverage/)
 assert.match(shader.fragmentShader,/gl_FragColor\.a=mix\(1\.,\.125/)
 const project=(dx,dz)=>{const pts=[],g={setTransform(){},beginPath(){},lineTo(x,z){pts.push([x,z])},fill(){}};projectShell(g,mesh,1,dx,dz,128);assert.ok(pts.length>=4);return pts.reduce((a,v)=>a+v[0],0)/pts.length}
 assert.ok(project(1,0)>project(-1,0), 'cast tracks current light')
})
test('harbour plan connects six dry approaches and three story nodes without weakening map 13 gate',()=>{
 const L=layout(12),{O}=L
 assert.ok(L.port);assert.ok(layout(13).locked);assert.equal(layout(13).port,false);assert.ok(!layout(13).props.some(([k])=>k.startsWith('lw_')))
 const free=(x,z)=>{let p={x:x+O,z:z+O};L.col(p,.48);return Math.hypot(p.x-O-x,p.z-O-z)<1e-5&&L.distance(x,z)<-.65}
 const queue=[[0,45]],seen=new Set(['0,45'])
 for(let i=0;i<queue.length;i++){const [x,z]=queue[i];for(const [u,v] of [[x+.25,z],[x-.25,z],[x,z+.25],[x,z-.25]]){const k=u+','+v;if(!seen.has(k)&&free(u,v)){seen.add(k);queue.push([u,v])}}}
 const reachable=(x,z)=>assert.ok(free(x,z)&&seen.has(Math.round(x*4)/4+','+Math.round(z*4)/4),x+','+z)
 assert.ok(queue.length>41000)
 for(const [key,x,z,px,pz,jx,jz] of sites){
  reachable(px,pz)
  const [w,d]=buildings[key]
  for(const u of [x-w,x+w])for(const v of [z-d,z+d])assert.ok(L.distance(u,v)<-.65)
  for(const [a,b,c,d] of [[px,pz,px,jz],[px,jz,jx,jz]])for(let i=0;i<=48;i++)assert.ok(free(a+(c-a)*i/48,b+(d-b)*i/48))
 }
 for(const [x,z] of L.nodes)reachable(x,z+.6)
 for(const [x,z] of [[0,48],[0,-48],[-6,31],[-20,0],[20,5],[0,33]])reachable(x,z)
 for(const [,x,z] of L.props)assert.ok(L.distance(x,z)<-.35)
 const post={x:O+22.7,z:O-16.28},p={...post};L.col(p,.48);assert.ok(Math.hypot(post.x-p.x,post.z-p.z)>.48)
})
