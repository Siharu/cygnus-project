// Directional articulated creature shadow, local to the optional encounter.
// The silhouette is a bounded max-union of actual world-space rig capsules,
// projected onto the existing dry ground. One blended receiver; no dark
// overlap stacking, cloned rig mesh, screen-space filter or city light system.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const finite=(x)=>Number.isFinite(x);
function xyz(p){
 if(!p)return null;const x=p.x??p[0],y=p.y??p[1],z=p.z??p[2];
 return [x,y,z].every(finite)?{x,y,z}:null;
}
export const CREATURE_SHADOW_BUDGET=Object.freeze({
 sizes:Object.freeze([48,64,96]),sources:Object.freeze([10,14,18]),
 castMeters:Object.freeze([8,10,12]),gridCells:48,
 maxRadius:2.5,opacity:.62,
});
export function shadowLightDirection(v){
 const p=xyz(v);if(!p||p.y<=.025)return null;
 const len=Math.hypot(p.x,p.y,p.z);if(len<1e-6)return null;
 return {x:p.x/len,y:p.y/len,z:p.z/len};
}
// Find the FIRST terrain intersection along the light ray. Coarse scan then
// bisection handles a sloped/deformed floor; a low sun cannot cast an infinitely
// long or unstable shadow. Source already touching the terrain projects in
// place. The physical shadow direction is always away from the celestial light.
export function shadowProjectPoint(source,light,elev,maxCast=12){
 const p=xyz(source),d=shadowLightDirection(light);
 if(!p||!d||typeof elev!=='function'||!(maxCast>0))return null;
 const ground=elev(p.x,p.z);if(!finite(ground))return null;
 if(p.y<=ground+.01)return {x:p.x,z:p.z,height:0,limited:false};
 const horizontal=Math.hypot(d.x,d.z),limit=horizontal>1e-5?maxCast/horizontal:Math.max(16,(p.y-ground+4)/d.y);
 const signed=t=>{const x=p.x-d.x*t,z=p.z-d.z*t,y=elev(x,z);return finite(y)?p.y-d.y*t-y:NaN;};
 const n=Math.min(28,Math.max(4,Math.ceil(limit*Math.max(horizontal,.35)/.75)));
 let lo=0,hi=0,hit=false;
 for(let i=1;i<=n;i++){
  hi=limit*i/n;const f=signed(hi);
  if(!finite(f))return null;
  if(f<=0){hit=true;break;}lo=hi;
 }
 if(hit)for(let i=0;i<8;i++){const m=(lo+hi)/2,f=signed(m);if(!finite(f))return null;if(f>0)lo=m;else hi=m;}
 const t=hit?(lo+hi)/2:limit;
 return {x:p.x-d.x*t,z:p.z-d.z*t,height:Math.max(0,p.y-ground),limited:!hit};
}
// Capsules can be spheres (from==to). A projected sphere is elongated along
// the shadow direction at lower solar angles; keep aspect and penumbra bounded.
export function projectShadowCapsules(sources,light,elev,{quality=2}={}){
 const q=clamp(Math.floor(quality),0,2),d=shadowLightDirection(light);
 if(!d||!Array.isArray(sources))return [];
 const h=Math.hypot(d.x,d.z),ax=h>1e-5?d.x/h:1,az=h>1e-5?d.z/h:0;
 const stretch=clamp(1/d.y,1,2.15),out=[];
 for(const s of sources){
  if(out.length>=CREATURE_SHADOW_BUDGET.sources[q])break;
  if(!finite(s?.radius)||s.radius<=0)continue;
  const a=shadowProjectPoint(s.from,d,elev,CREATURE_SHADOW_BUDGET.castMeters[q]),b=shadowProjectPoint(s.to??s.from,d,elev,CREATURE_SHADOW_BUDGET.castMeters[q]);
  if(!a||!b)continue;
  const r=clamp(s.radius,.07,CREATURE_SHADOW_BUDGET.maxRadius),height=(a.height+b.height)/2;
  const blur=clamp(.10+height*.065,.12,.55),weight=clamp(finite(s.weight)?s.weight:1,0,1)*((a.limited||b.limited)?.68:1);
  if(weight<=0)continue;
  out.push({a,b,r,blur,weight,stretch,ax,az});
 }
 return out;
}
export function shadowCapsuleBounds(capsules,{maxExtent=26}={}){
 if(!capsules?.length)return null;
 let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
 for(const c of capsules){
  const pad=(c.r+c.blur)*c.stretch+.22;
  x0=Math.min(x0,c.a.x-pad,c.b.x-pad);x1=Math.max(x1,c.a.x+pad,c.b.x+pad);
  z0=Math.min(z0,c.a.z-pad,c.b.z-pad);z1=Math.max(z1,c.a.z+pad,c.b.z+pad);
 }
 if(![x0,x1,z0,z1].every(finite))return null;
 if(x1-x0>maxExtent){const c=(x0+x1)/2;x0=c-maxExtent/2;x1=c+maxExtent/2;}
 if(z1-z0>maxExtent){const c=(z0+z1)/2;z0=c-maxExtent/2;z1=c+maxExtent/2;}
 return {x0,x1,z0,z1};
}
// Rasterize a max-union, not normal alpha composition. A single soft shadow
// cannot darken twice because the creature's ribs and thigh overlap.
export function rasterShadowUnion(capsules,bounds,size,rgba=null){
 const out=rgba??new Uint8Array(size*size*4);out.fill(0);
 if(!bounds||!(size>1))return out;
 const dx=(bounds.x1-bounds.x0)/size,dz=(bounds.z1-bounds.z0)/size;
 if(!(dx>0&&dz>0))return out;
 for(const c of capsules){
  const pad=(c.r+c.blur)*c.stretch;
  const i0=clamp(Math.floor((Math.min(c.a.x,c.b.x)-pad-bounds.x0)/dx),0,size-1),i1=clamp(Math.ceil((Math.max(c.a.x,c.b.x)+pad-bounds.x0)/dx),0,size-1);
  const j0=clamp(Math.floor((Math.min(c.a.z,c.b.z)-pad-bounds.z0)/dz),0,size-1),j1=clamp(Math.ceil((Math.max(c.a.z,c.b.z)+pad-bounds.z0)/dz),0,size-1);
  const ex=c.b.x-c.a.x,ez=c.b.z-c.a.z,px=(ex*c.ax+ez*c.az)/c.stretch,pz=-ex*c.az+ez*c.ax,den=px*px+pz*pz;
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
   const vx=bounds.x0+(i+.5)*dx-c.a.x,vz=bounds.z0+(j+.5)*dz-c.a.z;
   const ux=(vx*c.ax+vz*c.az)/c.stretch,uz=-vx*c.az+vz*c.ax;
   const t=den>1e-8?clamp((ux*px+uz*pz)/den,0,1):0;
   const r=Math.hypot(ux-px*t,uz-pz*t);
   const edgeFade=smooth(0,2,Math.min(i,j,size-1-i,size-1-j));
   const alpha=Math.round(255*c.weight*(1-smooth(Math.max(0,c.r-c.blur*.22),c.r+c.blur,r))*edgeFade);
   const idx=(j*size+i)*4+3;if(alpha>out[idx])out[idx]=alpha;
  }
 }
 return out;
}
// Detect the arena's actual regular terrain lattice once. Its translated
// local coordinates and triangle diagonals are retained exactly. We copy
// ONLY the covered rectangle into a reused small receiver, not the whole
// model/terrain, avoiding borrowed GPU attributes or duplicate disposal.
function terrainLattice(arena){
 const g=arena?.ground,attr=g?.geometry?.attributes?.position;
 if(!attr||attr.count<4)return null;
 const z=attr.getZ(0);let stride=1;
 while(stride<attr.count&&Math.abs(attr.getZ(stride)-z)<1e-5)stride++;
 if(stride<2||attr.count%stride!==0)return null;
 const rows=attr.count/stride,dx=attr.getX(1)-attr.getX(0),dz=attr.getZ(stride)-z;
 if(rows<2||dx<=0||dz<=0)return null;
 // The native arena and ground are translation-only. If a future map rotates
 // the mesh, reject this fast receiver rather than cast onto the wrong plane.
 const gr=arena.group,rot=g.rotation,gs=g.scale,rs=gr?.rotation,ss=gr?.scale;
 if([rot,rs].some(r=>r&&(Math.abs(r.x)+Math.abs(r.y)+Math.abs(r.z)>1e-4))||[gs,ss].some(s=>s&&(Math.abs(s.x-1)+Math.abs(s.y-1)+Math.abs(s.z-1)>1e-4)))return null;
 const ox=(gr?.position?.x??0)+(g.position?.x??0),oy=(gr?.position?.y??0)+(g.position?.y??0),oz=(gr?.position?.z??0)+(g.position?.z??0);
 return {attr,stride,rows,dx,dz,x0:attr.getX(0)+ox,z0:z+oz,ox,oy,oz};
}
export function createSecretCreatureShadow(T,{scene,arena}){
 if(!scene||typeof arena?.elev!=='function')throw Error('Secret creature shadow requires scene and arena elevation');
 const max=CREATURE_SHADOW_BUDGET.gridCells,verts=new Float32Array((max+1)*(max+1)*3),uvs=new Float32Array((max+1)*(max+1)*2),indices=new Uint16Array(max*max*6);
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.BufferAttribute(verts,3).setUsage(T.DynamicDrawUsage));
 geometry.setAttribute('uv',new T.BufferAttribute(uvs,2).setUsage(T.DynamicDrawUsage));
 geometry.setIndex(new T.BufferAttribute(indices,1).setUsage(T.DynamicDrawUsage));geometry.setDrawRange(0,0);
 let size=CREATURE_SHADOW_BUDGET.sizes[2],data=new Uint8Array(size*size*4);
 const texture=new T.DataTexture(data,size,size,T.RGBAFormat);texture.magFilter=texture.minFilter=T.LinearFilter;texture.generateMipmaps=false;texture.colorSpace=T.NoColorSpace;texture.needsUpdate=true;
 const material=new T.MeshBasicMaterial({map:texture,color:0x000000,transparent:true,opacity:0,depthWrite:false,depthTest:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,side:T.DoubleSide});
 const mesh=new T.Mesh(geometry,material);mesh.name='Articulated celestial creature ground shadow';mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=6;scene.add(mesh);
 let disposed=false,elapsed=0,lastQuality=-1,lastRevision=-1,lastStrength=-1,last=null,frame=null,updates=0,receiverCount=0;
 const lattice=terrainLattice(arena);
 function hide(){
  mesh.visible=false;geometry.setDrawRange(0,0);material.opacity=0;frame=null;last=null;elapsed=1;receiverCount=0;lastStrength=-1;
 }
 function receiver(rect){
  let nx,nz,x0,z0,stepX,stepZ,ix0=0,iz0=0;
  if(lattice){
   if(rect.x1<lattice.x0||rect.z1<lattice.z0||rect.x0>lattice.x0+(lattice.stride-1)*lattice.dx||rect.z0>lattice.z0+(lattice.rows-1)*lattice.dz)return false;
   ix0=clamp(Math.floor((rect.x0-lattice.x0)/lattice.dx),0,lattice.stride-2);
   iz0=clamp(Math.floor((rect.z0-lattice.z0)/lattice.dz),0,lattice.rows-2);
   const ix1=clamp(Math.ceil((rect.x1-lattice.x0)/lattice.dx),ix0+1,lattice.stride-1),iz1=clamp(Math.ceil((rect.z1-lattice.z0)/lattice.dz),iz0+1,lattice.rows-1);
   nx=Math.min(max,ix1-ix0);nz=Math.min(max,iz1-iz0);x0=lattice.x0+ix0*lattice.dx;z0=lattice.z0+iz0*lattice.dz;stepX=lattice.dx;stepZ=lattice.dz;
  }else{
   // Geometryless unit fixtures may use a conservative sampled receiver.
   // Production uses the exact lattice above; never claim raised receivers.
   nx=clamp(Math.ceil((rect.x1-rect.x0)/.5),2,max);nz=clamp(Math.ceil((rect.z1-rect.z0)/.5),2,max);
   x0=rect.x0;z0=rect.z0;stepX=(rect.x1-x0)/nx;stepZ=(rect.z1-z0)/nz;
  }
  let n=0,k=0;
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
   const idx=lattice?(iz0+j)*lattice.stride+ix0+i:0;
   const x=lattice?lattice.attr.getX(idx)+lattice.ox:x0+i*stepX,z=lattice?lattice.attr.getZ(idx)+lattice.oz:z0+j*stepZ;
   const y=lattice?lattice.attr.getY(idx)+lattice.oy:arena.elev(x,z);
   if(!finite(y))return false;
   verts.set([x,y,z],n*3);uvs.set([(x-rect.x0)/(rect.x1-rect.x0),(z-rect.z0)/(rect.z1-rect.z0)],n*2);n++;
   if(i<nx&&j<nz){const a=j*(nx+1)+i;indices.set([a,a+nx+1,a+1,a+1,a+nx+1,a+nx+2],k);k+=6;}
  }
  geometry.attributes.position.needsUpdate=geometry.attributes.uv.needsUpdate=geometry.index.needsUpdate=true;
  geometry.setDrawRange(0,k);receiverCount=k/3;return true;
 }
 function update({sources=[],lightDir,strength=1,dt=1/60,visible=true,calm=false,quality=2}={}){
  if(disposed)return false;
  const q=clamp(Math.floor(finite(quality)?quality:2),0,2),dir=shadowLightDirection(lightDir),w=clamp(finite(strength)?strength:0,0,1);
  if(!visible||!dir||!Array.isArray(sources)||!sources.some(s=>finite(s?.radius)&&s.radius>0&&xyz(s.from))||w<=.001){hide();return false;}
  // Low light is deliberately soft and subtle, not a giant clipped noon
  // silhouette. Calm mode keeps directional geometry, without extra motion.
  const fade=smooth(.025,.16,dir.y),opacity=CREATURE_SHADOW_BUDGET.opacity*w*fade;
  if(opacity<=.001){hide();return false;}
  elapsed+=clamp(finite(dt)?dt:0,0,.25);
  const revision=arena.groundRevision??0,force=!mesh.visible||lastQuality!==q||lastRevision!==revision||Math.abs(lastStrength-w)>.04||!last;
  // At low quality update to actual motion at 30Hz; medium/high follow every
  // ordinary game frame. A direction or surface change invalidates the cache.
  const changedDir=!last||Math.hypot(dir.x-last.x,dir.y-last.y,dir.z-last.z)>.025;
  if(!force&&!changedDir&&q===0&&elapsed<1/30){material.opacity=opacity;return true;}
  elapsed=0;lastQuality=q;lastRevision=revision;lastStrength=w;last=dir;
  const projected=projectShadowCapsules(sources,dir,arena.elev,{quality:q});
  const rect=shadowCapsuleBounds(projected,{maxExtent:lattice?Math.min(26,lattice.dx*max,lattice.dz*max):24});
  if(!rect||!receiver(rect)){hide();return false;}
  const nextSize=CREATURE_SHADOW_BUDGET.sizes[q];
  if(nextSize!==size){size=nextSize;data=new Uint8Array(size*size*4);texture.image={data,width:size,height:size};}
  rasterShadowUnion(projected,rect,size,data);texture.needsUpdate=true;
  material.opacity=opacity;mesh.visible=true;updates++;frame={rect,projected,calm:!!calm};
  return true;
 }
 return {mesh,update,reset:hide,dispose(){if(disposed)return;disposed=true;hide();mesh.removeFromParent();geometry.dispose();material.dispose();texture.dispose();},
  stats:()=>({visible:mesh.visible,updates,receiverTriangles:receiverCount,size,capsules:frame?.projected.length??0,receiver:lattice?'native-lattice':'sampled',draws:mesh.visible?1:0}),
  debugFrame:()=>frame?{...frame,data,size}:null};
}
