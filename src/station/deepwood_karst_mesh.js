// Fixed, closed irregular limestone solids. Native painted stone/moss UV
// wraps carry detail at the texel density of the original game artwork.
// Neither peak shape, shading nor orientation depends on camera position.
import {dwRand,dwElevation} from './deepwood_layout.js';
const BASE=new URL('../../assets/game/deepwood_art/',import.meta.url);
const TAU=2*Math.PI;
const clip=(v,a,b)=>Math.max(a,Math.min(b,v));
export function createKarstGeometry(T,{variant=0,detail=true,kind='tower',aspect=4.6}={}){
 const R=dwRand(0x6b731+variant*149+(kind==='skirt'?231:kind==='cliff'?491:0)),rr=(a,b)=>a+(b-a)*R();
 const N=detail?26:16,M=detail?20:12,pos=[],uv=[],ix=[],centers=[];
 const phase=rr(0,TAU),bendX=rr(-.14,.14),bendZ=rr(-.17,.17);
 const skirt=kind==='skirt',cliff=kind==='cliff';
 const v=variant%6;
 const crestLoss=[.28,.45,.22,.52,.34,.36][v],crestPower=[10,7,14,6,9,8][v];
 const crestLean=[.069,.041,.092,.053,.087,.062][v],shoulderAt=[.58,.71,.51,.79,.61,.67][v];
 const crestCenter=[.971,.994,.973,.985,.953,.977][v];
 // Cohesive angular sectors are real buttresses and fissures; neighbouring
 // dark creases remain narrow instead of a uniformly round smooth column.
 const radial=Array.from({length:N},(_,i)=>{
  const a=i/N*TAU;
  const flutes=.17*Math.cos(a*(5+variant%3)+phase)+.085*Math.sin(a*9-phase);
  const split=i%4===1?.74:1.04;
  return clip((.94+flutes+rr(-.11,.11))*split,.66,1.16);
 });
 const capShape=Array.from({length:N},(_,i)=>{
  const a=i/N*TAU;
  return crestLean*Math.cos(a+phase)+.038*Math.sin(a*3-phase)+rr(-.050,.028);
 });
 for(let j=0;j<M;j++){
  const t=j/(M-1),x=bendX*(t*t)+.035*Math.sin(t*7+phase)*t,z=bendZ*t+.045*Math.sin(t*4.9-phase)*t;
  centers.push([x,t,z]);
  // Broad fissured base sunk into terrain, narrowing broken shoulders. No
  // flat lid: last rings taper to an asymmetric jagged narrow crest.
  const shoulder=.98-.095*t+.042*Math.sin(t*8+phase)*t;
  const taper=skirt?Math.max(.29,shoulder*(1-.41*Math.pow(t,4))):cliff?Math.max(.42,shoulder*(1-(crestLoss*.72)*Math.pow(t,5))):Math.max(.32,shoulder*(1-crestLoss*Math.pow(t,crestPower)));
  const buttress=.16*Math.exp(-t*14);
  for(let k=0;k<=N;k++){
   const i=k%N,a=i/N*TAU;
   const ripple=.035*Math.sin(t*20+i*1.67+phase)+.022*Math.cos(t*40+i*2.3);
   const crack=.075*Math.sin(t*11+i*3.2+phase)*(i%4===1?1:.42);
   // One eroded shoulder breaks at a different elevation on every
   // formation rather than all narrowing into the same spindle.
   const ledge=.17*Math.max(0,Math.sin(a+phase))*clip((t-shoulderAt)*25,0,1);
   const r=(taper+buttress)*radial[i]*(1+ripple+crack-ledge);
   const f=a+.045*Math.sin(t*6+phase);
   const height=t===0?0:t+capShape[i]*Math.pow(t,5)+.009*Math.sin(a*11+phase+t*23)*Math.sin(t*Math.PI);
   pos.push(x+Math.cos(f)*r,height,z+Math.sin(f)*r*(.92+.06*Math.sin(phase)));
   // Preserve texel detail over very large bodies: native 768×1024 texture
   // wraps twice around a solid and across several vertical fault beds.
   // UV V repetition scales with the actual height/circumference ratio,
   // preserving proportions of native vertical texels on every body.
   uv.push(k/N*2,t*clip(aspect*.24,.46,2.10));
   if(j<M-1&&k<N){const q=j*(N+1)+k,b=q+N+1;ix.push(q,b,q+1,q+1,b,b+1);}
  }
 }
 // Real caps (separate UVs from cylinders); angled side-independent
 // summit normals carry daylight across rough fractured tips.
 for(const top of [false,true]){
  const j=top?M-1:0,c=centers[j],start=pos.length/3;
  pos.push(c[0]+(top?.018:0),top?crestCenter:0,c[2]-(top?.025:0));uv.push(.5,.5);
  for(let k=0;k<=N;k++){
   const n=(j*(N+1)+k)*3,X=pos[n],Y=pos[n+1],Z=pos[n+2];
   pos.push(X,Y,Z);uv.push(.5+X*.53,.5+Z*.53);
   if(k<N){if(top)ix.push(start,start+k+2,start+k+1);else ix.push(start,start+k+1,start+k+2);}
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);
 g.computeVertexNormals();
 const n=g.attributes.normal;
 for(let j=0;j<M;j++){
  const a=j*(N+1),b=a+N,normal=new T.Vector3(n.getX(a)+n.getX(b),n.getY(a)+n.getY(b),n.getZ(a)+n.getZ(b)).normalize();
  n.setXYZ(a,normal.x,normal.y,normal.z);n.setXYZ(b,normal.x,normal.y,normal.z);
 }
 n.needsUpdate=true;g.computeBoundingSphere();g.userData={radials:N,rings:M,kind};return g;
}
export function planSolidDeepwoodKarst({pillars=[],stoneList=[],vista=[]}={}){
 const R=dwRand(0xd773ad),rr=(a,b)=>a+(b-a)*R(),solids=[];
 function add({x,y,z,rx,rz,h,ry=rr(0,TAU),kind='tower',variant=Math.floor(R()*6),detail=true,source}){
  solids.push({x,y,z,rx,rz,h,ry,kind,variant,detail,source});
 }
 // Lake pillars already know the original real 3D footprint and sunk base;
 // that existing authored data now determines the actual bodies.
 for(let i=0;i<pillars.length;i++){
  const q=pillars[i];if(q.z<-260)continue;
  add({x:q.x,y:q.y-.13,z:q.z,rx:q.sx*.93,rz:q.sz*.91,h:q.sy*(.84+(i%6)*.026),ry:q.ry,variant:i%6,source:'lake'});
  // Occasional adjacent offset shoulder in the existing footprint; the
  // paired uneven crest and the mossy crevice read as a fractured bedrock
  // mass, never a single repeated tower silhouette.
  if(i%2===1){
   const a=q.ry+(i%3===0?-.58:1.42);
   add({x:q.x+Math.cos(a)*q.sx*.52,y:q.y-.2,z:q.z+Math.sin(a)*q.sz*.47,
    rx:q.sx*rr(.38,.48),rz:q.sz*rr(.36,.49),h:q.sy*rr(.53,.74),ry:a,
    kind:'cliff',variant:(i+3)%6,source:'lakeShoulder'});
  }
 }
 // Broad fractured walls in the ravine. Existing collision centres and
 // dimensions are preserved; decorative skirts stay seated under the walls.
 for(let i=0;i<stoneList.length;i++)for(const q of stoneList[i]){
  if(q.sy<7||Math.hypot(q.x+43,q.z+168)<.4)continue;
  add({x:q.x,y:q.y-.25,z:q.z,rx:q.sx*.96,rz:q.sz*.96,h:q.sy+.22,ry:q.ry,kind:'cliff',source:'ravine'});
 }
 const anchor=(x,z,rx,rz,ry,y)=>{
  const c=Math.cos(ry),s=Math.sin(ry);
  for(let i=0;i<9;i++){const a=i/9*TAU,dx=Math.cos(a)*rx,dz=Math.sin(a)*rz;
   y=Math.min(y,dwElevation(x+dx*c+dz*s,z-dx*s+dz*c)-.5);}
  return y;
 };
 function fromVista(x,z,rx,rz,h,y,ry,kind,source){
  const bottom=anchor(x,z,rx,rz,ry,y);
  add({x,z,y:bottom,rx,rz,h:h+y-bottom,ry,kind,source,detail:z>-318});
 }
 for(const q of vista){
  if(q.kind!=='rock'||q.tier==='horizon'||q.tier==='horizonWooded')continue;
  if(q.tier==='blade'){
   fromVista(q.x,q.z,q.w*.44,q.w*rr(.27,.43),q.h,q.y,rr(0,TAU),'tower','vistaBlade');
  }else if(q.tier==='ridge'){
   // One contiguous broken skirt and a few offset tall pinnacles, sharing
   // the original ridge envelope but now wrapping around in three axes.
   fromVista(q.x,q.z-3,q.w*.47,q.w*.23,q.h*.45,q.y,rr(-.22,.22),'skirt','vistaRidge');
   for(let j=0;j<3;j++){
    const x=q.x+(j-1)*q.w*.27+rr(-2,2),z=q.z+rr(-11,3),rx=q.w*rr(.125,.20),rz=rx*rr(.65,1.15);
    const h=q.h*rr(.63,.98),y=dwElevation(x,z)-1.6;
    fromVista(x,z,rx,rz,h,y,rr(-.5,.5),'tower','vistaRidge');
   }
  }else if(q.tier==='skirt'){
   fromVista(q.x,q.z,q.w*.47,q.w*.25,q.h,q.y,rr(-.45,.45),'cliff','vistaSkirt');
  }
 }
 return solids;
}
export async function attachSolidDeepwoodKarst({T,group,ren,naturalLight,pillars,stoneList,vista}){
 const loader=new T.TextureLoader();
 const mats=await Promise.all(Array.from({length:3},async(_,i)=>{
  const map=await loader.loadAsync(new URL('deepwood_karst_wrap_'+i+'.png',BASE).href);
  map.colorSpace=T.NoColorSpace;map.magFilter=T.NearestFilter;map.minFilter=T.NearestMipmapLinearFilter;
  map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=Math.min(8,ren.capabilities.getMaxAnisotropy());map.needsUpdate=true;
  const mat=new T.MeshBasicMaterial({map,fog:true,color:0xffffff});
  naturalLight.bind(mat,{kind:'rock',receiveCanopy:true,gain:.78});return mat;
 }));
 const records=planSolidDeepwoodKarst({pillars,stoneList,vista}),geos=new Map(),sets=new Map(),obj=new T.Object3D();
 for(const q of records){
  const aspect=Math.round(clip(q.h/Math.max(.1,(q.rx+q.rz)*.5),1.9,8.8)*2)/2;
  const k=[q.variant,q.kind,q.detail,aspect].join('|');
  if(!geos.has(k))geos.set(k,createKarstGeometry(T,{...q,aspect}));
  const g=geos.get(k),v=q.variant%3,key=[k,Math.floor(q.x/100),Math.floor(q.z/100)].join('/');
  if(!sets.has(key))sets.set(key,{g,mat:mats[v],list:[]});
  sets.get(key).list.push(q);
 }
 let meshes=0,triangles=0;
 for(const {g,mat,list} of sets.values()){
  const m=new T.InstancedMesh(g,mat,list.length);m.name='Solid painted Deepwood limestone';m.frustumCulled=true;
  for(let i=0;i<list.length;i++){
   const q=list[i];obj.position.set(q.x,q.y,q.z);obj.rotation.set(0,q.ry,0);obj.scale.set(q.rx,q.h,q.rz);obj.updateMatrix();m.setMatrixAt(i,obj.matrix);
  }
  m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();group.add(m);meshes++;triangles+=g.index.count/3*list.length;
 }
 return {records:records.length,meshes,triangles};
}
