// Encounter-local deterministic deformation of the actual native ground mesh.
// No decal pretending to be a hole. The height lattice remains the authority
// for walk elevation, rig support, impact particles and the rendered surface.
const TAU=Math.PI*2;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const mix=(a,b,t)=>a+(b-a)*t;
const valid=(x,z)=>Number.isFinite(x)&&Number.isFinite(z);
export const FRACTURE_LIMITS=Object.freeze({depth:.56,rise:.24,grade:.58,pieces:48,chipHeight:.19,scarSites:16});
const PROFILES=Object.freeze({
 landing:Object.freeze({radius:3.8,depth:.46,rim:.18,pieces:14,spokes:7}),
 pound:Object.freeze({radius:1.9,depth:.16,rim:.075,pieces:5,spokes:5}),
});
function random(seed){let s=seed|0;return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};}
export function fractureProfile({x,z,kind='landing',seed=1}={}){
 if(!valid(x,z))return null;
 const p=PROFILES[kind];if(!p)return null;
 const rnd=random(Number.isFinite(seed)?seed:1),phase=rnd()*TAU;
 const spokes=Array.from({length:p.spokes},(_,i)=>({angle:phase+i*TAU/p.spokes+(rnd()-.5)*.38,length:mix(.77,1.13,rnd())}));
 return {...p,x,z,kind,phase,spokes,seed:seed|0};
}
// The native grid is coarse enough that a broad displaced lip is preferable
// to hairline fragments invisible between vertices. The jagged spokes are
// shallow actual fissures; no holes, trap collision or extra damage.
export function fractureDisplacement(x,z,p){
 if(!p||!valid(x,z))return 0;
 const dx=x-p.x,dz=z-p.z,r=Math.hypot(dx,dz),a=Math.atan2(dz,dx);
 const edge=p.radius*(1+.095*Math.sin(a*5+p.phase)+.045*Math.cos(a*9-p.phase));
 const q=r/edge;if(q>=1.24)return 0;
 const bowl=-p.depth*(1-smooth(.10,.88,q));
 const ridge=p.rim*smooth(.57,.86,q)*(1-smooth(.94,1.24,q));
 const fissure=fractureSeam(x,z,p);
 return bowl+ridge-fissure*p.depth*.24;
}
export function fractureSeam(x,z,p){
 if(!p||!valid(x,z))return 0;
 const dx=x-p.x,dz=z-p.z,r=Math.hypot(dx,dz),a=Math.atan2(dz,dx),edge=p.radius*(1+.095*Math.sin(a*5+p.phase)+.045*Math.cos(a*9-p.phase)),q=r/edge;
 let fissure=0;
 for(const s of p.spokes){
  const width=1-smooth(.12,.42,r*Math.abs(Math.sin(wrap(a-s.angle))));
  if(Math.cos(wrap(a-s.angle))>0)fissure=Math.max(fissure,width*smooth(.26,.44,q)*(1-smooth(s.length,s.length+.12,q)));
 }
 return fissure;
}
// Keep all deformation on the dry, reachable bed. Protect static anchors and
// the original terrain/water interface; do not quietly move puzzle colliders.
export function fractureMask(x,z,protectedSites=[]){
 if(!valid(x,z))return 0;
 let k=1-smooth(13.8,16.0,Math.hypot(x,z));
 for(const p of protectedSites){if(valid(p.x,p.z))k*=smooth(p.clear??1.15,(p.clear??1.15)+.85,Math.hypot(x-p.x,z-p.z));}
 return k;
}
export function triangleGroundHeight(array,x,z,{x0=-34,x1=34,z0=-34,z1=34,cols,rows}){
 if(!valid(x,z)||x<x0||x>x1||z<z0||z>z1)return NaN;
 const u=(x-x0)/(x1-x0)*cols,v=(z-z0)/(z1-z0)*rows;
 const i=Math.min(cols-1,Math.floor(u)),j=Math.min(rows-1,Math.floor(v)),fx=u-i,fz=v-j;
 const stride=cols+1,h=(a,b)=>array[(b*stride+a)*3+1],a=h(i,j),b=h(i,j+1),c=h(i+1,j),d=h(i+1,j+1);
 return fx+fz<=1?a+(c-a)*fx+(b-a)*fz:d+(b-d)*(1-fx)+(c-d)*(1-fz);
}
function triangleSurface(x,z,a,b,c){
 const den=(b.z-c.z)*(a.x-c.x)+(c.x-b.x)*(a.z-c.z);
 if(Math.abs(den)<1e-9)return NaN;
 const u=((b.z-c.z)*(x-c.x)+(c.x-b.x)*(z-c.z))/den;
 const v=((c.z-a.z)*(x-c.x)+(a.x-c.x)*(z-c.z))/den,w=1-u-v;
 return u>=-1e-7&&v>=-1e-7&&w>=-1e-7?u*a.y+v*b.y+w*c.y:NaN;
}
export function createSecretGroundFracture(T,{geometry,material,chipMaterial=material,scarMaterial=material,group,grid,protectedSites=[]}){
 const pos=geometry.attributes.position,col=geometry.attributes.color;
 const baseY=Float32Array.from({length:pos.count},(_,i)=>pos.getY(i));
 const baseColor=col?new Float32Array(col.array):null,delta=new Float32Array(pos.count),seam=new Float32Array(pos.count);
 const stride=grid.cols+1,dx=(grid.x1-grid.x0)/grid.cols,dz=(grid.z1-grid.z0)/grid.rows;
 const chips=[],scarSites=[],seen=new Set();let count=0,disposed=false,mesh=null,scarMesh=null;
 const height=(x,z)=>triangleGroundHeight(pos.array,x,z,grid);
 function sample(x,z){
  let y=height(x,z);if(!Number.isFinite(y))return y;
  for(const p of chips){
   if(!p.top||Math.abs(x-p.x)>p.rx||Math.abs(z-p.z)>p.rz)continue;
   for(let i=0;i<p.top.length;i++){
    const h=triangleSurface(x,z,p.center,p.top[i],p.top[(i+1)%p.top.length]);
    if(Number.isFinite(h))y=Math.max(y,h);
   }
  }
  return y;
 }
 function finishGround(){
  pos.needsUpdate=true;if(col)col.needsUpdate=true;
  geometry.computeVertexNormals();geometry.computeBoundingBox();geometry.computeBoundingSphere();
 }
 function rebuildChips(){
  if(mesh){group.remove(mesh);mesh.geometry.dispose();mesh=null;}
  if(!chips.length)return;
  const verts=[],uvs=[],colors=[];
  const push=(p,shade)=>{verts.push(p.x,p.y,p.z);
   if(chipMaterial===material)uvs.push((p.x-grid.x0)/(grid.x1-grid.x0),(p.z-grid.z0)/(grid.z1-grid.z0));
   else uvs.push(p.x/2.2,p.z/2.2);
   colors.push(shade,shade*.96,shade*.89);};
  const triangle=(a,b,c,shade)=>{push(a,shade);push(b,shade);push(c,shade);};
  for(const p of chips){
   p.center={x:p.x,z:p.z,y:height(p.x,p.z)+p.h};
   p.top=p.corners.map(q=>({x:q.x,z:q.z,y:height(q.x,q.z)+p.h*q.lift}));
   const bottom=p.top.map(q=>({...q,y:height(q.x,q.z)-.018}));
   for(let i=0;i<p.top.length;i++){
    const j=(i+1)%p.top.length;
    // Clockwise X/Z polygons give upward-facing top triangles.
    triangle(p.center,p.top[j],p.top[i],.97);
    triangle(p.top[i],p.top[j],bottom[j],.67);triangle(p.top[i],bottom[j],bottom[i],.61);
   }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.computeVertexNormals();g.computeBoundingSphere();
  mesh=new T.Mesh(g,chipMaterial);mesh.name='Physically displaced native ground fragments';group.add(mesh);
 }
 // Clip every exposed dark seam polygon to the exact rendered terrain
 // triangles, then inherit their height. No floating disc, false hole or
 // extra physical barrier. Polygon offset belongs to the separate material.
 function rebuildScars(){
  // The X/Z clipping topology does not change when an existing scar is
  // lowered by another impact. Once the site budget is full, refresh only
  // heights/normals in place instead of allocating and clipping it again.
  if(scarMesh&&scarSites.length&&scarMesh.userData.siteCount===scarSites.length){
   const q=scarMesh.geometry.attributes.position;
   for(let i=0;i<q.count;i++)q.setY(i,height(q.getX(i),q.getZ(i)));
   q.needsUpdate=true;scarMesh.geometry.computeVertexNormals();scarMesh.geometry.computeBoundingSphere();
   return;
  }
  if(scarMesh){group.remove(scarMesh);scarMesh.geometry.dispose();scarMesh=null;}
  if(!scarSites.length)return;
  const verts=[],uvs=[],colors=[];
  const cross=(a,b,p)=>(b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x);
  function clip(poly,a,b,side){
   if(!poly.length)return poly;
   const out=[];let prev=poly[poly.length-1],pd=side*cross(a,b,prev);
   for(const cur of poly){
    const cd=side*cross(a,b,cur);
    if((cd>=-1e-8)!==(pd>=-1e-8)){
     const t=pd/(pd-cd);out.push({x:mix(prev.x,cur.x,t),z:mix(prev.z,cur.z,t)});
    }
    if(cd>=-1e-8)out.push(cur);prev=cur;pd=cd;
   }
   return out;
  }
  const push=(q,a,b,w)=>{
   const t=clamp(((q.x-a.x)*(b.x-a.x)+(q.z-a.z)*(b.z-a.z))/((b.x-a.x)**2+(b.z-a.z)**2||1),0,1);
   const dist=Math.hypot(q.x-mix(a.x,b.x,t),q.z-mix(a.z,b.z,t));
   const shade=mix(.22,.46,smooth(w*.18,w,dist));
   verts.push(q.x,height(q.x,q.z),q.z);uvs.push((q.x-grid.x0)/(grid.x1-grid.x0),(q.z-grid.z0)/(grid.z1-grid.z0));
   colors.push(shade,shade*.86,shade*.72);
  };
  function segment(a,b,w){
   const len=Math.hypot(b.x-a.x,b.z-a.z);if(len<.02)return;
   const nx=-(b.z-a.z)*w/len,nz=(b.x-a.x)*w/len;
   const poly=[{x:a.x+nx,z:a.z+nz},{x:b.x+nx,z:b.z+nz},{x:b.x-nx,z:b.z-nz},{x:a.x-nx,z:a.z-nz}];
   const ix0=clamp(Math.floor((Math.min(...poly.map(q=>q.x))-grid.x0)/dx),0,grid.cols-1),ix1=clamp(Math.floor((Math.max(...poly.map(q=>q.x))-grid.x0)/dx),0,grid.cols-1);
   const iz0=clamp(Math.floor((Math.min(...poly.map(q=>q.z))-grid.z0)/dz),0,grid.rows-1),iz1=clamp(Math.floor((Math.max(...poly.map(q=>q.z))-grid.z0)/dz),0,grid.rows-1);
   for(let iz=iz0;iz<=iz1;iz++)for(let ix=ix0;ix<=ix1;ix++){
    const x=grid.x0+ix*dx,z=grid.z0+iz*dz,A={x,z},B={x,z:z+dz},C={x:x+dx,z},D={x:x+dx,z:z+dz};
    for(const tri of [[A,B,C],[C,B,D]]){
     const side=Math.sign(cross(tri[0],tri[1],tri[2]));let q=poly;
     for(let j=0;j<3;j++)q=clip(q,tri[j],tri[(j+1)%3],side);
     if(q.length<3)continue;
     for(let j=1;j<q.length-1;j++){const b1=q[j],c1=q[j+1];push(q[0],a,b,w);if(cross(q[0],b1,c1)<0){push(b1,a,b,w);push(c1,a,b,w);}else{push(c1,a,b,w);push(b1,a,b,w);}}
    }
   }
  }
  for(const p of scarSites){
   const rnd=random(p.seed^0x56da9b);
   for(const s of p.spokes){
    let prev=null;
    const n=Math.max(5,Math.ceil(p.radius*1.2/.28));
    for(let i=0;i<=n;i++){
     const t=i/n,r=p.radius*mix(.29,s.length*1.13,t);
     const a=s.angle+Math.sin(i*2.49+p.phase)*mix(.025,.07,t)+(rnd()-.5)*.025;
     const cur={x:p.x+Math.cos(a)*r,z:p.z+Math.sin(a)*r};
     if(prev&&fractureMask(cur.x,cur.z,protectedSites)>.5&&fractureMask(prev.x,prev.z,protectedSites)>.5){
      const w=(p.kind==='landing'?.15:.095)*(.82+.28*Math.sin(i*1.71+p.phase))*(1-.57*t);
      segment(prev,cur,w);
      // Fine secondary branches follow the same ground triangles.
      if(i===Math.floor(n*.60)&&p.kind==='landing'){
       const b=a+(rnd()>.5?1:-1)*.51,end={x:cur.x+Math.cos(b)*.55,z:cur.z+Math.sin(b)*.55};
       if(fractureMask(end.x,end.z,protectedSites)>.5)segment(cur,end,w*.48);
      }
     }
     prev=cur;
    }
   }
  }
  if(!verts.length)return;
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();g.computeBoundingSphere();
  scarMesh=new T.Mesh(g,scarMaterial);scarMesh.name='Texture-aligned exposed fissure cuts';scarMesh.userData.siteCount=scarSites.length;group.add(scarMesh);
 }
 function fracture({x,z,kind='landing',seed,id}={}){
  if(disposed||!valid(x,z)||Math.hypot(x,z)>16||id!=null&&seen.has(id))return {applied:false,pieces:0};
  const p=fractureProfile({x,z,kind,seed:Number.isFinite(seed)?seed:Math.imul(Math.floor(x*97),19349663)^Math.imul(Math.floor(z*101),73856093)^count});
  if(!p)return {applied:false,pieces:0};
  const goals=[];
  for(let i=0;i<pos.count;i++){
   const vx=pos.getX(i),vz=pos.getZ(i);
   if(Math.abs(vx-x)>p.radius*1.5||Math.abs(vz-z)>p.radius*1.5)continue;
   const mask=fractureMask(vx,vz,protectedSites),d=fractureDisplacement(vx,vz,p)*mask;
   if(Math.abs(d)<1e-5)continue;
   const next=clamp(delta[i]+d,-FRACTURE_LIMITS.depth,FRACTURE_LIMITS.rise);
   if(Math.abs(next-delta[i])>=1e-5)goals.push({i,next,seam:Math.max(seam[i],fractureSeam(vx,vz,p)*mask)});
  }
  // Preserve continuous stepable slopes even when repeated fists land at
  // opposite edges of an old crater. Two deterministic opposing passes
  // constrain the added displacement along every lattice edge, including
  // the triangle diagonal. The native slope underneath remains unchanged.
  function boundedGoal(i,goal){
   const ix=i%stride,iz=Math.floor(i/stride);
   let lo=-FRACTURE_LIMITS.depth,hi=FRACTURE_LIMITS.rise;
   for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++){
    if(!j&&!k||ix+k<0||ix+k>grid.cols||iz+j<0||iz+j>grid.rows)continue;
    const max=FRACTURE_LIMITS.grade*Math.hypot(dx*k,dz*j),v=delta[i+j*stride+k];
    lo=Math.max(lo,v-max);hi=Math.min(hi,v+max);
   }
   return clamp(goal,Math.min(lo,hi),Math.max(lo,hi));
  }
  for(const q of goals)delta[q.i]=boundedGoal(q.i,q.next);
  for(let i=goals.length-1;i>=0;i--){const q=goals[i];delta[q.i]=boundedGoal(q.i,q.next);}
  let changed=0;
  for(const {i,seam:cut} of goals){
   const next=delta[i];if(Math.abs(pos.getY(i)-baseY[i]-next)<1e-5)continue;
   pos.setY(i,baseY[i]+next);
   seam[i]=cut;
   if(col&&baseColor){
    const dip=clamp(-next/FRACTURE_LIMITS.depth,0,1),lift=clamp(next/FRACTURE_LIMITS.rise,0,1),shade=(1-.32*dip+.08*lift)*(1-.32*cut);
    col.setXYZ(i,baseColor[i*3]*shade,baseColor[i*3+1]*shade,baseColor[i*3+2]*shade);
   }
   changed++;
  }
  if(!changed)return {applied:false,pieces:0};
  count++;if(id!=null){seen.add(id);if(seen.size>128)seen.delete(seen.values().next().value);}
  if(scarSites.length<FRACTURE_LIMITS.scarSites)scarSites.push(p);
  const rnd=random(p.seed^0x58dc13),before=chips.length;
  for(let i=0;i<p.pieces&&chips.length<FRACTURE_LIMITS.pieces;i++){
   const a=(i+.2+.6*rnd())*TAU/p.pieces+p.phase,d=p.radius*mix(.64,1.12,rnd());
   const px=x+Math.cos(a)*d,pz=z+Math.sin(a)*d;
   if(fractureMask(px,pz,protectedSites)<.85||chips.some(q=>Math.hypot(px-q.x,pz-q.z)<.50))continue;
   const size=mix(.26,p.kind==='landing'?.62:.44,rnd()),n=4+Math.floor(rnd()*3),corners=[],theta=rnd()*TAU;
   for(let j=0;j<n;j++){
    const angle=theta+j*TAU/n,r=size*mix(.75,1.15,rnd());
    corners.push({x:px+Math.cos(angle)*r,z:pz+Math.sin(angle)*r*.76,lift:mix(.52,.88,rnd())});
   }
   const h=mix(.065,FRACTURE_LIMITS.chipHeight,rnd());
   if(corners.some(q=>fractureMask(q.x,q.z,protectedSites)<.75))continue;
   chips.push({x:px,z:pz,h,corners,rx:Math.max(...corners.map(q=>Math.abs(q.x-px))),rz:Math.max(...corners.map(q=>Math.abs(q.z-pz)))});
  }
  finishGround();rebuildChips();rebuildScars();
  return {applied:true,center:{x,z},radius:p.radius,depth:p.depth,pieces:chips.length-before,vertices:changed};
 }
 function reset(){
  if(disposed||!count)return false;
  for(let i=0;i<pos.count;i++)pos.setY(i,baseY[i]);if(col&&baseColor)col.array.set(baseColor);
  delta.fill(0);seam.fill(0);chips.length=0;scarSites.length=0;seen.clear();count=0;finishGround();rebuildChips();rebuildScars();return true;
 }
 return {fracture,sample,height,reset,dispose(){if(disposed)return;disposed=true;for(const o of [mesh,scarMesh])if(o){group.remove(o);o.geometry.dispose();}mesh=scarMesh=null;chips.length=0;scarSites.length=0;seen.clear();},
  stats:()=>({impacts:count,pieces:chips.length,scarSites:scarSites.length,draws:(mesh?1:0)+(scarMesh?1:0),scarTriangles:scarMesh?scarMesh.geometry.attributes.position.count/3:0})};
}
