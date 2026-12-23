// Painted 2D images on shallow curved forms, with native silhouettes and world anchors.
import {planDeepwoodVistaArt} from './deepwood_vista_art.js';
import {attachSolidDeepwoodTrees} from './deepwood_tree_mesh.js';
import {attachSolidDeepwoodKarst} from './deepwood_karst_mesh.js';
import {attachDeepwoodCanopyVolumes} from './deepwood_canopy_mesh.js';
import {dwElevation,dwLakeDistance,dwRand} from './deepwood_layout.js';
const BASE=new URL('../../assets/game/deepwood_art/',import.meta.url);
export function paintedRelief(T,depth=.1,segments=12,rows=14){
 const pos=[],uv=[],ix=[];
 for(let j=0;j<=rows;j++){const v=j/rows;for(let i=0;i<=segments;i++){
  const u=i/segments;pos.push(u-.5,v,depth*Math.sin(Math.PI*u)*(.58+.42*Math.sin(Math.PI*v)));uv.push(u,v);
  if(j<rows&&i<segments){const a=j*(segments+1)+i;ix.push(a,a+1,a+segments+1,a+1,a+segments+2,a+segments+1);}
 }}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();return g;
}
// Native source foliage PNGs have binary alpha but a neutral, opaque grey matte
// at many cutout edges. Large scene cards magnify those texels into halos. Remove
// that matte, then construct alpha-weighted mipmaps so transparent RGB never
// contaminates live leaves. This is NOT a screen tint or a scene exposure change.
const textureCache=new WeakMap();
export function cleanCutoutRGBA(source,w,h,{decontaminate=true}={}){
 const d=new Uint8Array(source),original=new Uint8Array(source);
 if(decontaminate)for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(y*w+x)*4;if(original[i+3]===0)continue;
  const r=original[i],g=original[i+1],b=original[i+2],max=Math.max(r,g,b),min=Math.min(r,g,b);
  // Only pale nearly neutral matte texels on a transparent perimeter; native
  // green foliage, brown bark highlights and authored black contours remain.
  if(max-min>16||(r+g+b)/3<48)continue;
  let empty=0,neighbors=0,weight=0,R=0,G=0,B=0;
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
   if(!dx&&!dy)continue;const X=x+dx,Y=y+dy;neighbors++;
   if(X<0||X>=w||Y<0||Y>=h){empty++;continue;}
   const j=(Y*w+X)*4;if(original[j+3]<70){empty++;continue;}
   const rr=original[j],gg=original[j+1],bb=original[j+2],spread=Math.max(rr,gg,bb)-Math.min(rr,gg,bb);
   if(spread>16||Math.max(rr,gg,bb)<48){
    const ww=dx&&dy?.7:1;R+=rr*ww;G+=gg*ww;B+=bb*ww;weight+=ww;
   }
  }
  if(empty===0)continue;
  if(empty>=5||weight===0){d[i+3]=0;continue;}
  // Replace the visible matte with a thin local, gently shaded contour rather
  // than a light gray fringe or a fully eroded leaf silhouette.
  d[i]=Math.round(R/weight*.78);d[i+1]=Math.round(G/weight*.78);d[i+2]=Math.round(B/weight*.78);
 }
 return d;
}
export function coverageMipRGBA(data,w,h){
 const W=Math.max(1,w>>1),H=Math.max(1,h>>1),out=new Uint8Array(W*H*4);
 // Area partition also honors odd dimensions; otherwise a 315px source loses
 // its far edge over a sequence of floor-half reductions.
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const x0=Math.floor(x*w/W),x1=Math.floor((x+1)*w/W),y0=Math.floor(y*h/H),y1=Math.floor((y+1)*h/H);
  let a=0,r=0,g=0,b=0,n=0;
  for(let yy=y0;yy<y1;yy++)for(let xx=x0;xx<x1;xx++){
   const k=(yy*w+xx)*4,v=data[k+3];a+=v;r+=v*data[k];g+=v*data[k+1];b+=v*data[k+2];n++;
  }
  const i=(y*W+x)*4;out[i+3]=Math.round(a/n);
  if(a){out[i]=Math.round(r/a);out[i+1]=Math.round(g/a);out[i+2]=Math.round(b/a);}
 }
 return {data:out,width:W,height:H};
}
function bleedRGBA(data,w,h){
 const d=new Uint8Array(data),s=new Uint8Array(data);
 // Dilation into the one-texel transparent region protects normal texture
 // sampling. Weighting mips by alpha does the same at every distance.
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(y*w+x)*4;if(s[i+3])continue;
  let r=0,g=0,b=0,a=0;
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
   const X=x+dx,Y=y+dy;if(X<0||X>=w||Y<0||Y>=h)continue;
   const j=(Y*w+X)*4,v=s[j+3];if(v){a+=v;r+=s[j]*v;g+=s[j+1]*v;b+=s[j+2]*v;}
  }
  if(a){d[i]=Math.round(r/a);d[i+1]=Math.round(g/a);d[i+2]=Math.round(b/a);}
 }
 return d;
}
export function nativeCutoutTexture(T,ren,im,{decontaminate=true}={}){
 let byMode=textureCache.get(im);if(!byMode){byMode=new Map();textureCache.set(im,byMode);}
 const mode=decontaminate?'leaf':'rock';if(byMode.has(mode))return byMode.get(mode);
 const w=im.naturalWidth||im.width,h=im.naturalHeight||im.height,c=document.createElement('canvas');c.width=w;c.height=h;
 const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,0,0,w,h);
 let data=cleanCutoutRGBA(ctx.getImageData(0,0,w,h).data,w,h,{decontaminate});
 // DataTexture has bottom-up UVs. Flip explicitly (also flips all custom mip
 // levels), avoiding DOM texture premultiply or UNPACK_FLIP_Y differences.
 const flipped=new Uint8Array(data.length);
 for(let y=0;y<h;y++)flipped.set(data.subarray(y*w*4,(y+1)*w*4),(h-1-y)*w*4);
 data=flipped;
 const levels=[{data:bleedRGBA(data,w,h),width:w,height:h}];
 let L={data,width:w,height:h};
 while(L.width>1||L.height>1){L=coverageMipRGBA(L.data,L.width,L.height);levels.push({data:bleedRGBA(L.data,L.width,L.height),width:L.width,height:L.height});}
 const t=new T.DataTexture(levels[0].data,w,h,T.RGBAFormat,T.UnsignedByteType);t.colorSpace=T.NoColorSpace;t.magFilter=T.NearestFilter;t.minFilter=T.NearestMipmapLinearFilter;t.generateMipmaps=false;t.mipmaps=levels;t.flipY=false;t.anisotropy=Math.min(2,ren.capabilities.getMaxAnisotropy());t.needsUpdate=true;byMode.set(mode,t);return t;
}
export async function attachNativeDeepwoodArt({T,group,IM,trees,pillars,stoneList,ren,naturalLight}){
 const loader=new T.TextureLoader(),images={},mountainKeys=['mountain_forested_ridge_0','mountain_forested_ridge_1','mountain_forested_ridge_2','mountain_erratic_detail_0'];
 const keys=[...mountainKeys];
 await Promise.all(keys.map(async k=>{images[k]=(await loader.loadAsync(new URL(k+'.png',BASE).href)).image;}));
 const groups=new Map(),batches=[],obj=new T.Object3D(),geo=paintedRelief(T,.13),foliageGeo=paintedRelief(T,.16,6,6);
 const add=(key,q,kind)=>{if(!groups.has(key))groups.set(key,{kind,list:[]});groups.get(key).list.push(q);};
 const solidTrees=await attachSolidDeepwoodTrees({T,group,trees,ren,naturalLight});
 // Actual rooted trees supply all visible branches. A few fixed native leaf
 // lobes fill canopy gaps above the tunnel, matching the overgrown track;
 // these never billboard with the camera or stand in place of a tree bole.
 for(const [i,z,x,w,h,base,angle] of [[0,1,-.2,8.8,3.65,6.2,.31],[1,-14,.9,9.5,3.5,6.4,-.21],[2,-29,-.7,8.8,3.4,6.10,.43],[0,-43,1.4,9.1,3.65,6.65,-.38]]){
  // Irregular, approximately round overlapping canopy lobes rather than a
  // stretched horizontal panel across the entire tunnel.
  for(let j=0;j<3;j++){
   const k=(i+j)%3,side=j-1,q={key:'ancient_crown_'+k,x:x+side*1.72,z:z+Math.sin(i*2.3+j*1.9)*.86,
    y:dwElevation(x,z)+base+.29*Math.cos(j*1.8+i),h:h*(.91+.12*Math.sin(j+i)),w:w*(.44+.05*Math.cos(i+j)),
    ry:angle+(j-1)*.94,rx:.12*Math.sin(i+j*2.3),fixed:true};
   solidTrees.crowns.push(q);
  }
 }
 const solidCanopy=await attachDeepwoodCanopyVolumes({T,group,ren,crowns:solidTrees.crowns,naturalLight,IM,cutoutTexture:nativeCutoutTexture});
 const vista=planDeepwoodVistaArt();
 const solidKarst=await attachSolidDeepwoodKarst({T,group,ren,naturalLight,pillars,stoneList,vista});
 const mossRand=dwRand(0x9921);
 for(let i=0;i<pillars.length;i++){
  const q=pillars[i];if(q.z<-260)continue;
  // Sprigs only occupy exposed natural ground around lake pillars: not water,
  // and not attached to an arbitrary high point on the painted rock face.
  for(let j=0;j<4;j++){
   if(mossRand()<.38)continue;
   const a=mossRand()*Math.PI*2,rad=q.sx*(.66+mossRand()*.29);
   const x=q.x+Math.sin(a)*rad,z=q.z+Math.cos(a)*rad;
   if(dwLakeDistance(x,z)<.6)continue;
   const h=.52+mossRand()*.64;
   add(j%2?'fol_fern_clump':'fol_creeping_groundcover',{x,z,y:dwElevation(x,z)-.06,w:h*(1.4+mossRand()*.8),h},'foliage');
  }
 }
 for(const q of vista)if(q.kind==='foliage'||q.tier==='horizon'||q.tier==='horizonWooded')add(q.key,q,q.kind);
 for(let i=0;i<stoneList.length;i++)for(let j=0;j<stoneList[i].length;j++){
  const q=stoneList[i][j];
  if(Math.hypot(q.x+43,q.z+168)<.4){
   if(i===2)add('mountain_erratic_detail_0',{x:q.x,z:q.z,y:q.y+.8,w:12.5,h:10.5},'rock');
   continue;
  }
  if(q.sy>=7)continue; // actual 3D native-wrapped ravine wall
  const key=['rok_01','rok_04','rok_31','rok_05','rok_03'][i%5];
  add(key,{x:q.x,z:q.z,y:q.y,w:q.sx*2,h:q.sy},'rock');
 }
 for(const [key,{kind,list}] of groups){
  const im=images[key]||IM[key];if(!im)continue;
  // The game's existing sprite pipeline uses authored display-value pixels in a linear output target.
  // Keep those values; sRGB decoding here alone would crush our dark painted leaves.
  const tex=nativeCutoutTexture(T,ren,im,{decontaminate:kind==='foliage'});
  const mat=new T.MeshBasicMaterial({map:tex,side:T.DoubleSide,alphaTest:.43,color:0xffffff,fog:true});
  naturalLight.bind(mat,{kind,wind:kind==='foliage',receiveCanopy:kind!=='foliage',gain:kind==='foliage'?.83:1});
  const mesh=new T.InstancedMesh(kind==='foliage'?foliageGeo:geo,mat,list.length);mesh.name='Painted Deepwood '+key;mesh.frustumCulled=false;group.add(mesh);
  batches.push({mesh,list,fixedOnly:list.every(q=>q.fixed),initialized:false}); 
 }
 function update(cam){
  const cx=cam.x-group.position.x,cz=cam.z-group.position.z;
  for(const batch of batches){
   const {mesh,list}=batch;if(batch.fixedOnly&&batch.initialized)continue;
   for(let i=0;i<list.length;i++){const q=list[i];obj.position.set(q.x,q.y,q.z);obj.rotation.set(q.fixed?(q.rx||0):0,q.fixed?q.ry:Math.atan2(cx-q.x,cz-q.z),0);obj.scale.set(q.w,q.h,Math.min(q.w,q.h)*.68);obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix);}
   mesh.instanceMatrix.needsUpdate=true;batch.initialized=true;
  }
 }
 update({x:group.position.x,z:group.position.z+20});return {update,batches,solidTrees,solidKarst,solidCanopy};
}
