// Three-dimensional understory of the mycelium cavern. All roots, flowers and
// fronds are geometry, batched by material; no scattered facing cards.
import {CAVE_LAYOUT,caveWalkable,CAVE_FUNGI,CAVE_SOLIDS} from './cave_layout.js';
import {caveFloorHeight} from './cave_terrain.js';
import {cavernRoofHeight} from './cave_cavern_fx.js';
import {CAVE_GROWTH_PATCHES,CAVE_ROOT_RUNS} from './cave_ecosystem.js';

const TAU=Math.PI*2,clamp=(a,lo,hi)=>Math.max(lo,Math.min(hi,a)),mix=(a,b,t)=>a+(b-a)*t;
const fract=x=>x-Math.floor(x),rnd=n=>fract(Math.sin(n*127.1+311.7)*43758.5453);
const hash2=(x,z)=>fract(Math.sin(x*127.1+z*311.7)*43758.5453),smooth=t=>t*t*(3-2*t);
const field=(x,z)=>{const a=Math.floor(x),b=Math.floor(z),u=smooth(x-a),v=smooth(z-b);return mix(mix(hash2(a,b),hash2(a+1,b),u),mix(hash2(a,b+1),hash2(a+1,b+1),u),v);};
const palette=(a,b,t)=>a.map((v,i)=>mix(v,b[i],clamp(t,0,1)));
const V=(a,b)=>a.map((x,i)=>x-b[i]),norm=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l);};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const radiusBand=(x,z,h)=>clamp(Math.floor(Math.hypot(x-h.x,z-h.z)/9),0,3);
const HERO=CAVE_FUNGI.find(f=>f.kind==='tower')||{x:69,z:-7};
const C={
 bark:[[.11,.095,.08],[.34,.26,.19]],
 root:[[.13,.105,.12],[.38,.26,.30]],
 vein:[[.18,.10,.25],[.47,.28,.55]],
 stem:[[.115,.17,.16],[.31,.38,.28]],
 frond:[[.12,.23,.24],[.28,.39,.34]],
 bell:[[.18,.11,.22],[.47,.30,.49]],
 rose:[[.20,.12,.21],[.53,.32,.44]],
 cup:[[.12,.26,.26],[.37,.47,.41]],
 ochre:[[.20,.14,.08],[.48,.36,.23]],
 gill:[[.16,.10,.19],[.43,.27,.37]],
};
const inside=(x,z)=>caveWalkable(x,z,.04);
function patchSafe(x,z){
  return inside(x,z)&&!CAVE_SOLIDS.some(s=>Math.hypot(s.x-x,s.z-z)<s.r+.19)
    && !CAVE_FUNGI.some(f=>f.kind!=='tower'&&Math.hypot(x-f.x,z-f.z)<Math.min(1.4,(f.size??1)*.45))
    && !CAVE_FUNGI.some(f=>f.inspect&&Math.hypot(x-f.inspect.x,z-f.inspect.z)<.7);
}
class Batch{
 constructor(detail=1){this.p=[];this.u=[];this.c=[];this.i=[];this.detail=detail;}
 grid(rows,cols,fn,flip=false){
  if(this.simplifyRows)rows=Math.max(1,Math.ceil(rows*this.detail));
  // Retain every terrain-sampled longitudinal root point; reduce only
  // circumferential tessellation for the small cross-sections.
  cols=Math.min(cols,Math.max(4,Math.ceil(cols*this.detail)));
  const start=this.p.length/3;
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
   const {p,c,u}=fn(j/rows,i/cols,j,i);this.p.push(...p);this.c.push(...c);this.u.push(...u);
   if(i<cols&&j<rows){const a=start+j*(cols+1)+i,b=a+1,d=a+cols+1,e=d+1;this.i.push(...(flip?[a,d,b,b,d,e]:[a,b,d,b,e,d]));}
  }
 }
 geometry(T){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('uv',new T.Float32BufferAttribute(this.u,2));g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));g.setIndex(this.i);g.computeVertexNormals();g.computeBoundingSphere();return g;}
}
// Resample controls with deterministic, gentle lateral wandering; every sample
// remains on the authored limestone floor. Ground contact follows the exact
// same floor height used by the player and the cavern renderer.
export function rootPath(points,width,seed,ground=caveFloorHeight,{height=0,wallNormal=null}={}){
 const path=[];
 let travel=0;
 for(let j=0;j<points.length-1;j++){
  const [ax,az]=points[j],[bx,bz]=points[j+1],dx=bx-ax,dz=bz-az,d=Math.hypot(dx,dz);
  if(d<.02)continue;
  const n=Math.max(2,Math.ceil(d/.48));
  for(let k=j?1:0;k<=n;k++){
   const t=k/n,xx=mix(ax,bx,t),zz=mix(az,bz,t),phase=travel+t*d;
   const bend=Math.sin(t*Math.PI)*(.16+.08*Math.sin(seed+phase*.75))*Math.sin(phase*1.22+seed);
   let x=xx-dz/d*bend,z=zz+dx/d*bend;
   if(!inside(x,z)){x=xx;z=zz;}if(!inside(x,z)){if(path.length)return path;continue;}
   const y=ground(x,z);
   path.push([x,y+Math.min(.045,width*.18),z]);
  }
  travel+=d;
 }
 if(height>0&&path.length>=2){
  const end=path.at(-1),prev=path.at(-2);
  const wall=wallNormal??norm([end[0]-prev[0],0,end[2]-prev[2]]).filter((_,i)=>i!==1);
  const [nx,nz]=wall,steps=Math.max(5,Math.ceil(height/.27));
  // At the toe the tendril becomes a low climbing runner and clings
  // to the stone, leaning outward rather than dangling inside the passage.
  // Follow the real lower cliff cross section, including its toe and
  // outward flare; the run touches the near wall before climbing it.
  let edge=.02;while(edge<2&&caveWalkable(end[0]+nx*edge,end[2]+nz*edge))edge+=.025;
  const ex=end[0]+nx*edge,ez=end[2]+nz*edge;
  const aa=field(ex*.088,ez*.083),bb=field(ex*.23,ez*.22);
  const top=cavernRoofHeight(ex,ez)+3.1*(aa-.5)+1.2*(bb-.5);
  const levels=[[-.55,-.03],[1.55,.24],[top*.15,.65+bb*.75],[top*.29,1.6+bb*1.3]].sort((a,b)=>a[0]-b[0]);
  function wallOffset(y){for(let i=1;i<levels.length;i++)if(y<=levels[i][0])return mix(levels[i-1][1],levels[i][1],clamp((y-levels[i-1][0])/Math.max(.05,levels[i][0]-levels[i-1][0]),0,1));return levels.at(-1)[1];}
  for(let i=1;i<=steps;i++){
   const t=i/steps,lateral=.13*Math.sin(t*6+seed)*Math.sin(Math.PI*t),y=end[1]+height*t;
   const connect=clamp(t*6,0,1),out=connect*(edge+wallOffset(y)-width*.55);
   path.push([end[0]+nx*out-nz*lateral,y,end[2]+nz*out+nx*lateral]);
  }
 }
 return path;
}
function pipe(dst,path,r,seed,pal,{squash=1,taper=.88,cols=7,taperStart=0}={}){
 if(path.length<2||r<=0)return;
 const n=path.length-1;
 dst.grid(n,cols,(v,aa,j,i)=>{
  const p=path[j],tangent=norm(V(path[Math.min(n,j+1)],path[Math.max(0,j-1)]));
  const axis=Math.abs(tangent[1])>.92?[1,0,0]:[0,1,0],u=norm(cross(axis,tangent)),w=norm(cross(tangent,u));
  const a=aa*TAU,rad=r*Math.max(.06,1-taper*v)*(taperStart?mix(taperStart,1,clamp(v*7,0,1)):1);
  const irregular=1+.13*Math.sin(a*3+v*9+seed)+.08*Math.sin(v*32+seed*.7);
  const d=rad*irregular,clr=palette(...pal,.24+.34*v+.16*Math.sin(a*3+v*6+seed)+.14*rnd(seed+j*31+i*17));
  return {p:p.map((x,k)=>x+u[k]*Math.cos(a)*d+w[k]*Math.sin(a)*d*squash),u:[aa,v*n*.24],c:clr};
 },true);
}
function rootForks(run,path,root,veins,hero,seed,ground){
 const width=(run.width??.12)*2.65;
 pipe(root,path,width,seed,C.root,{squash:run.height?.60:.32,taper:.85,cols:width>.12?9:7});
 // Fine side branches split naturally from mature roots, thinner and shorter
 // with each split, rather than straight purple radial spokes.
 const forks=Math.min(7,Math.max(2,Math.floor(path.length/9)));
 for(let j=0;j<forks;j++){
   const k=Math.min(path.length-2,Math.max(1,Math.floor(path.length*(.15+.68*(j+.5)/forks))));
   const [x,,z]=path[k],prev=path[k-1],a=Math.atan2(z-prev[2],x-prev[0])+(j%2?1:-1)*(.5+.65*rnd(seed+j*9));
   const len=1.3+3.9*rnd(seed+j*23),points=[[x,z]];
   for(let f=1;f<=3;f++){
    const t=f/3,ang=a+.37*Math.sin(f*1.13+seed);
    const xx=x+Math.cos(ang)*len*t,zz=z+Math.sin(ang)*len*t;
    if(!inside(xx,zz))break;points.push([xx,zz]);
   }
   const p=rootPath(points,width*.36,seed+j*13,ground);
   if(p.length<2)continue;
   pipe(root,p,width*.38,seed+j,C.bark,{squash:.34,taper:.97,cols:6});
   const b=radiusBand(x,z,hero);
   pipe(veins[b],p,width*.055,seed+j*11,C.vein,{squash:.65,taper:.82,cols:5});
 }
}
function veinRun(dst,run,path,seed,hero){
 if(path.length<2)return;
 // Split the run into short distance bands so the glow wave travels
 // from the trunk into the outer substrate, without a custom shader.
 let active=[],last=-1,total=0;
 function flush(){if(active.length>1){pipe(dst[last],active,run.width??.026,seed+total,C.vein,{squash:.62,taper:.35,cols:5});total++;}}
 for(const p of path){
  const b=radiusBand(p[0],p[2],hero),q=[p[0],p[1]+.014,p[2]];
  if(b!==last){const end=active.at(-1);flush();active=end?[end]:[];last=b;}
  active.push(q);
 }
 flush();
}
function texture(T,seed,fibrous=false){
 const N=96,data=new Uint8Array(N*N*4);
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  const fine=rnd(seed+x*17+y*37),block=rnd(seed+Math.floor(x/4)*29+Math.floor(y/5)*17);
  const rib=fibrous?Math.sin(x*.45+Math.sin(y*.10)*.7)*.10:Math.cos((x+y)*.17)*.04;
  const n=Math.round(clamp(.65+.12*block+.14*fine+rib,0,1)*255),i=(x+y*N)*4;
  data.set([n,n,n,255],i);
 }
 const tex=new T.DataTexture(data,N,N,T.RGBAFormat);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.NearestFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;return tex;
}
function stalk(batch,x,y,z,h,r,a,seed){
 const p=[];
 for(let i=0;i<=7;i++){
  const t=i/7,bend=h*.27*t*t;
  p.push([x+Math.cos(a)*bend,y+h*t,z+Math.sin(a)*bend]);
 }
 pipe(batch,p,r,seed,C.stem,{cols:6,taper:.57});
 return p.at(-1);
}
function bell(dst,stem,x,y,z,h,r,a,seed){
 const p=stalk(stem,x,y,z,h,r*.15,a,seed),len=r*.92,axis=norm([Math.cos(a)*.54,-.83,Math.sin(a)*.54]),u=norm(cross(axis,[0,0,1])),v=norm(cross(axis,u));
 // Flared pendent corolla with an uneven five-lobed lip and modeled hollow.
 for(const inner of [false,true])dst.grid(6,20,(t,aa)=>{
   const th=aa*TAU,rad=r*(.18+.82*t**.7)*(1+.1*Math.cos(th*5+seed)*t),lip=.15*r*Math.cos(th*5+seed)*t*t;
   const thick=inner?.87:1,dd=rad*thick;
   const c=palette(...(inner?C.gill:C.bell),.25+.39*t+.18*Math.cos(th*5+seed)+.1*rnd(seed+Math.round(aa*20)*13));
   return {p:p.map((n,k)=>n+axis[k]*(len*t+lip)+u[k]*dd*Math.cos(th)+v[k]*dd*Math.sin(th)),c,u:[aa,t]};
 },inner);
}
function rosette(dst,stem,x,y,z,s,a,seed,blades=false){
 const n=blades?5:7,rr=s*(blades?.56:.43);
 for(let i=0;i<n;i++){
  const ang=a+TAU*i/n+(rnd(seed+i*91)-.5)*.42,len=rr*(.72+.6*rnd(seed+i*17)),wide=len*(blades?.16:.31);
  const reach=blades?len*.62:len*.88,height=blades?len*1.45:len*.74;
  dst.grid(7,4,(t,aa)=>{
   const side=aa*2-1,rad=reach*t,hh=height*Math.sin(t*Math.PI*.68)*(blades?1:.78);
   const w=wide*Math.sin(t*Math.PI)**.75,curve=(1-side*side)*w*.35*Math.sin(t*Math.PI);
   return {p:[x+Math.cos(ang)*rad-Math.sin(ang)*w*side,y+hh+curve,z+Math.sin(ang)*rad+Math.cos(ang)*w*side],
     c:palette(...(blades?C.frond:C.rose),.19+.54*t+.19*(1-Math.abs(side))+.08*Math.sin(t*23+seed)),u:[aa,t]};
  });
 }
 // Raised pistil or clustered cartilage filaments in a low rosette.
 for(let j=0;j<(blades?2:4);j++){const ang=a+j*2.4,rr2=rr*.17;
  stalk(stem,x+Math.cos(ang)*rr2,y,z+Math.sin(ang)*rr2,s*(blades?.32:.24),rr*.035,ang,seed+j);
 }
}
function cup(dst,stem,x,y,z,h,r,a,seed){
 const p=stalk(stem,x,y,z,h*.5,r*.14,a,seed);
 for(const inner of [false,true])dst.grid(6,20,(t,aa)=>{
  const th=aa*TAU,rad=r*(.14+.86*t**.72)*(1+.075*Math.cos(th*6+seed)*t)*(inner?.89:1);
  const hh=h*.46*t*t+.024*Math.sin(th*7+seed)*t;
  return {p:[p[0]+Math.cos(th)*rad,p[1]+hh+(inner?.014:0),p[2]+Math.sin(th)*rad],c:palette(...C.cup,.24+.45*t+.17*Math.cos(th*9+seed)),u:[aa,t]};
 },inner);
}
function shelf(dst,x,y,z,s,a,seed){
 for(let j=0;j<3;j++){
  const r=s*(.27+.10*j),hh=s*(.12+j*.17),ang=a+.16*j;
  dst.grid(5,16,(t,aa)=>{
   const th=(aa-.5)*Math.PI*1.36+ang,rad=r*t,dy=hh+.10*s*Math.sin(t*Math.PI)+.025*s*Math.sin(th*9+seed)*t;
   return {p:[x+Math.cos(th)*rad,y+dy,z+Math.sin(th)*rad],c:palette(...C.ochre,.18+.53*t+.12*Math.cos(th*9+seed)),u:[aa,t]};
  });
 }
}
function tendrils(stem,x,y,z,s,a,seed){
 const h=s*(.4+.4*rnd(seed)),r=s*.035,tip=stalk(stem,x,y,z,h,r,a,seed);
 for(let j=0;j<4;j++){
  const ang=a+j*1.75,v=.27+j*.14,start=[mix(x,tip[0],v),mix(y,tip[1],v),mix(z,tip[2],v)];
  const len=h*(.3+.22*rnd(seed+j*7)),p=[];
  for(let i=0;i<=5;i++){const t=i/5;p.push([start[0]+Math.cos(ang)*len*t,start[1]+len*(.75*t-.28*t*t),start[2]+Math.sin(ang)*len*t]);}
  pipe(stem,p,r*.64,seed+j,C.stem,{taper:.85,cols:5});
 }
}

export function buildCaveGrowth(T,parent,{layout=CAVE_LAYOUT,ground=caveFloorHeight,patches=CAVE_GROWTH_PATCHES,runs=CAVE_ROOT_RUNS,hero=HERO}={}){
 const group=new T.Group();group.name='rootbound mycelial understory';parent.add(group);
 const roots=new Batch(.7),stems=new Batch(.65),flora=new Batch(.64),veins=Array.from({length:4},()=>new Batch(.75));
 flora.simplifyRows=true;
 const stats={rootRuns:0,veinRuns:0,colonies:0,plants:0,kinds:{},vertices:0,triangles:0};
 const sites=[];
 for(let i=0;i<runs.length;i++){
  const run=runs[i],seed=17+i*9.87,path=rootPath(run.points,run.width??.08,seed,ground,run);
  if(path.length<2)continue;
  if(run.kind==='vein'){veinRun(veins,run,path,seed,hero);stats.veinRuns++;}
  else {rootForks(run,path,roots,veins,hero,seed,ground);stats.rootRuns++;}
 }
 // Low fern/flower colonies are individually seated on the terrain;
 // seed phase and distribution vary so patches do not look like copy stamps.
 for(let i=0;i<patches.length;i++){
  const patch=patches[i],seed=i*31.7+13,count=clamp(Math.round(patch.count??8),1,20),kind=patch.kind??'bells';
  let planted=0;
  for(let j=0;j<count;j++){
   const angle=rnd(seed+j*79)*TAU,dist=(patch.r??1.0)*Math.sqrt(rnd(seed+j*19+1)),x=patch.x+Math.cos(angle)*dist,z=patch.z+Math.sin(angle)*dist;
   if(!patchSafe(x,z))continue;
   const y=ground(x,z),s=(patch.scale??1)*(.72+.67*rnd(seed+j*11)),a=(patch.angle??angle)+rnd(seed+j*13)*1.2,ss=seed+j*53;
   if(kind==='bells')bell(flora,stems,x,y,z,s*(.55+.45*rnd(ss)),s*.22,a,ss);
   else if(kind==='cups')cup(flora,stems,x,y,z,s*.64,s*.22,a,ss);
   else if(kind==='blades')rosette(flora,stems,x,y,z,s,a,ss,true);
   else if(kind==='rosettes')rosette(flora,stems,x,y,z,s,a,ss,false);
   else if(kind==='shelf')shelf(flora,x,y,z,s,a,ss);
   else tendrils(stems,x,y,z,s,a,ss);
   planted++;stats.plants++;stats.kinds[kind]=(stats.kinds[kind]??0)+1;
   sites.push({x,y,z,kind});
  }
  if(planted)stats.colonies++;
 }
 const mats=[],vm=[];const barkMap=texture(T,52,true),petalMap=texture(T,73,false);
 function mat(map,color,em,level){const m=new T.MeshStandardMaterial({map,vertexColors:true,roughness:.71,bumpMap:map,bumpScale:.045,metalness:.035,side:T.DoubleSide,emissive:color,emissiveIntensity:level,fog:false});mats.push(m);return m;}
 function mesh(batch,material,name){if(!batch.p.length)return null;const geo=batch.geometry(T);stats.vertices+=geo.attributes.position.count;stats.triangles+=geo.index.count/3;const m=new T.Mesh(geo,material);m.name=name;group.add(m);return m;}
 mesh(roots,mat(barkMap,0x3e2732,.1,.18),'winding textured roots');
 mesh(stems,mat(barkMap,0x30403c,.1,.15),'wet stems and tapered branches');
 mesh(flora,mat(petalMap,0x5a4659,.1,.17),'curled cave flowers and fronds');
 for(let i=0;i<veins.length;i++){const m=mat(barkMap,0x8c53a5,.1,.20);vm.push(m);mesh(veins[i],m,'root-signal vein band '+i);}
 function update(t,player,quality=1,reducedMotion=false){
  // Slow weak propagation across the cavern's substrate, not a neon
  // chase light. Reduced motion keeps the same grounded vein silhouette.
  const pulseTime=Number.isFinite(t)?t:0;
  for(let i=0;i<vm.length;i++){
   const wave=reducedMotion||quality===0?.4:Math.pow(.5+.5*Math.sin(pulseTime*.72-i*.93),3);
   vm[i].emissiveIntensity=.10+.23*wave*(1-i*.12);
  }
 }
 update(0,null);
 return {group,update,stats,materials:mats,sites,veinMaterials:vm};
}
