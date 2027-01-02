// Local grass strokes at the terrain's pixel pitch. Run once per cached
// source tile, before terrain splatting, so every transition masks the detail.
const tau=2*Math.PI
export function grassPigment(bytes,w,h){
 if(w<12||h<12)return bytes
 const src=bytes.slice()
 let state=0x41eb1^w^src[0]^src[(w*h>>1)*4]<<8
 function random(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}
 function touch(x,y,gain,warm){
  const i=4*(((y+h)%h)*w+(x+w)%w)
  for(let c=0;c<3;c++)bytes[i+c]=src[i+c]*gain+warm*[1,.78,.21][c]
 }
 for(let j=0;j<w*h*.057;j++){
  const x=Math.floor(random()*w),y=Math.floor(random()*h)
  const a=x*tau/w,b=y*tau/h
  const clump=.55+.22*Math.cos(a*3+Math.sin(b*4))+.2*Math.sin(2*b-a)
  if(random()>clump)continue
  const lean=Math.round(1.2*Math.sin(a*2+b))
  for(let k=-1;k<=1;k++){
   const n=1+Math.floor(3*random()),tip=3+random()*12
   touch(x+k,y,.78,0)
   for(let s=1;s<=n;s++)touch(x+k+Math.round((k+lean)*s/n),y-s,.92+.24*s/n,tip*s/n)
  }
 }
 return bytes
}
// Separate from the placement RNG. Each instance keeps the authored footprint.
export function patchScale(x,z){
 return .82+.12*Math.sin(.77*x+.22*z)+.11*Math.sin(.57*z-.18*x)+.05*Math.cos(3.14*x+z)
}
// Single triangles for the short layer. Same native leaf strips as the tall
// ribbons. Bending scales with height to keep small tufts out of the soil.
export function addUnderstory({vs,idx,cols,uv,bend},variant,count){
 for(let i=0;i<count;i++){
  const a=i*2.39996+variant*.81,dx=Math.cos(a),dz=Math.sin(a)
  const r=.15+.26*((i*7+variant)%13)/12
  const h=.17+.24*(.5+.5*Math.sin(4.1*i+variant))
  const x=dx*r,z=dz*r,w=.032+.012*Math.cos(i*3.72)
  const k=vs.length/3,u=((variant+i)%4+.5)/4
  vs.push(x+w*dz,0,z-w*dx,x-w*dz,0,z+w*dx,x+dx*h*.43,h,z+dz*h*.43)
  uv.push(u-.081,0,u+.081,0,u,.87)
  cols.push(.65,.61,.52,.72,.67,.58,1.04,1.05,.93)
  bend.push(0,0,h*h);idx.push(k,k+1,k+2)
 }
}

// Optional fill around approved sites. Use a dedicated random stream and
// check the full shoulder against the map's own land and path constraints.
export function grassShoulders(records,clear,elev,limit=850){
 const rows=[]
 let state=433247
 function rand(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}
 for(const q of records){
  if(rows.length>=limit)break
  if(q.h<.36)continue
  const angle=rand()*tau,r=.23+.41*rand()
  const x=q.x+r*Math.cos(angle),z=q.z+r*Math.sin(angle)
  if(!clear(x,z))continue
  let edge=false
  for(const [u,v] of [[.22,0],[-.22,0],[0,.22],[0,-.22]])if(!clear(x+u,z+v))edge=true
  const y=elev(x,z)
  if(!Number.isFinite(y)||Math.abs(y-q.y)>.18)continue
  const h=(edge?.17:.22)+rand()*(edge?.05:.18)
  rows.push({...q,x,z,y,h,spread:edge?.25:.47+rand()*.23,ry:rand()*tau})
 }
 return rows
}

// Work within individual painted leaf strips. Sample the soil once per
// texture build, never per frame. Preserve the alpha channel and mip policy.
export function blendBladeAtlas(atlas,soil){
 const {bytes,width,height}=atlas,src=bytes.slice()
 const avg=[0,0,0]
 let samples=0
 for(let i=0;soil&&i<soil.length;i+=4){
  if(!soil[i+3])continue
  for(let k=0;k<3;k++)avg[k]+=soil[i+k]
  samples++
 }
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const h=y/(height-1),band=width/4,left=Math.floor(x/band)*band
  const target=4*(y*width+x),root=samples?.58*(1-h)**2:0
  const channels=[0,0,0]
  for(let dy=-2;dy<=2;dy++)for(let dx=-1;dx<=1;dx++){
   const sx=Math.max(left,Math.min(left+band-1,x+dx))
   const sy=Math.max(0,Math.min(height-1,y+dy))
   for(let k=0;k<3;k++)channels[k]+=src[(sy*width+sx)*4+k]/15
  }
  const gain=.89+.13*h
  for(let k=0;k<3;k++){
   const pigment=channels[k]*(k===0?.92:1)*gain
   const soft=pigment>142?142+(pigment-142)*.4:pigment
   bytes[target+k]=Math.round(soft*(1-root)+root*avg[k]/(samples||1))
  }
 }
 return atlas
}
