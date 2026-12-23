// Real tapered grass ribbon geometry, planted densely in the Deepwood soil.
// The blade strip atlas samples existing, painted grass artwork; not a new
// global tint, fake ground decal, or camera-facing grass/bush sprite.
import {DW_X,DW_Z,DW_LAKE,dwElevation,dwLakeDistance,dwNearest,dwRand} from './deepwood_layout.js';

const TAU=Math.PI*2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=(a,b,x)=>{let t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
// One variant per spatial chunk rather than 3 separate draw calls.
const CHUNK=20;
function patches(x,z){
 return clamp(.54+.22*Math.sin(x*.27+z*.35+1.8)+.17*Math.cos(x*.64-z*.45)+
  .14*Math.sin(x*.85+z*.31)*Math.cos(z*.8-x*.53),0,1);
}
function index(records){
 const cell=5,map=new Map();
 for(const q of records){const k=Math.floor(q.x/cell)+','+Math.floor(q.z/cell);
  if(!map.has(k))map.set(k,[]);map.get(k).push(q);}
 return (x,z,fac)=>{
  const ix=Math.floor(x/cell),iz=Math.floor(z/cell);
  for(let i=ix-2;i<=ix+2;i++)for(let j=iz-2;j<=iz+2;j++)for(const q of map.get(i+','+j)||[])
   if(Math.hypot(x-q.x,z-q.z)<q.r*fac)return true;
  return false;
 };
}

/** Jittered but patch-correlated actual blade clumps. Centre of old route is
 * shorter, with irregular tongues of grass along shoulders and railway. */
export function planDeepwoodGrassCarpet({trees=[],rockSites=[],seed=0x118ac10,maxClumps=77000}={}){
 const R=dwRand(seed),rr=(a,b)=>a+(b-a)*R(),out=[],nearTree=index(trees),nearRock=index(rockSites);
 const woodedLake=(x,z,ld)=>ld>9.5&&ld<45.5&&((x<DW_LAKE.x+10&&z<DW_LAKE.z+22)||(z<DW_LAKE.z-12&&x<DW_LAKE.x+24));
 function emit(x,z,h,spread,zone){
  const ld=dwLakeDistance(x,z),ground=dwElevation(x,z);
  // All grass roots on dry land. For the lake itself, leave a sliver of
  // shallow bare shore instead of putting a solid fringe in the water.
  if(ld<.62||(ld<3.8&&ground<DW_LAKE.y+.14)||nearTree(x,z,.94)||nearRock(x,z,.86))return;
  out.push({x,z,y:ground-.060,h,spread,ry:rr(0,TAU),tone:rr(.88,1.10),zone,variant:Math.floor(R()*3)});
 }
 function scan(step,lo,hi){
  for(let z=-245;z<25;z+=step)for(let x=-105;x<109;x+=step){
   const xx=x+rr(0,step),zz=z+rr(0,step),q=dwNearest(xx,zz);
   if(q.d<lo||q.d>hi)continue;
   const ld=dwLakeDistance(xx,zz),isBank=ld<10&&ld>=.62;
   if(isBank||woodedLake(xx,zz,ld))continue; // slope & actual shore have their own denser passes
   const p=patches(xx,zz),lip=zz<-217&&Math.abs(xx-14)<36;
   let chance=.46+.51*p;
   if(lip)chance*=.45;else if(q.path.id==='ravine')chance*=.65;
   const ratio=q.d/q.path.width;
   // Keep the worn narrow core, reclaim the outer part of the broad walk
   // ribbon. Low track blades occur between sleepers, never a blocking wall.
   if(ratio<.66)chance*=q.path.id==='tunnel'?.44:.095;
   if(q.d<1.1)chance*=q.path.id==='tunnel'?.25:.06;
   if(R()>chance)continue;
   let h=rr(.32,.76)*(.68+.46*p);
   if(ratio<.84)h*=.3+.58*smooth(.22,.84,ratio);
   if(q.d<1.1)h=Math.min(h,.17);
   if(lip)h*=.64;
   const spread=rr(.77,1.40)*(ratio<.55?.71:1);
   emit(xx,zz,h,spread,lip?'rock':'forest');
  }
 }
 // Close terrain is carpeted with 4-7 clumps per square metre. More distant
 // woodland still has texture and geometry, rather than visibly empty lawns.
 scan(.43,0,19);
 scan(.82,19,42);
 scan(1.15,42,75);
 // Cover the irregular actual lake contour (not ellipse-shaped naked lawn).
 // More height and density on forested far bank, clearly lowered near the
 // overlook so lake and reflections stay legible.
 for(let a=0;a<TAU;a+=.011+R()*.008){
  for(let j=0;j<19;j++){
   const phi=a+rr(-.009,.009),off=.92+j*.46+rr(-.2,.25),
   x=DW_LAKE.x+Math.cos(phi)*(DW_LAKE.rx+off),z=DW_LAKE.z+Math.sin(phi)*(DW_LAKE.rz+off),
   ld=dwLakeDistance(x,z),q=dwNearest(x,z);
   if(ld<.64||ld>9.9||R()>.58+.4*patches(x,z)||q.d<1.2)continue;
   const front=Math.hypot(x-59,z+126)<13;
   let h=rr(.26,.72)*(ld<2.5?.86:1.1);
   if(front)h=Math.min(.47,h);
   if(q.d<q.path.width*.66)h=Math.min(h,.20);
   emit(x,z,h,rr(.84,1.35),'shore');
  }
 }
 // Up-slope forest beyond the waterline: fully rooted blades cover
 // the 10–45m woodland belt. Taller broader clumps stay visible at the
 // mid-distance LOD and fill between the larger ferns/sapling thickets.
 for(let z=-224;z<-87;z+=.72)for(let x=12;x<115;x+=.72){
  const xx=x+rr(0,.72),zz=z+rr(0,.72),ld=dwLakeDistance(xx,zz),q=dwNearest(xx,zz);
  if(!woodedLake(xx,zz,ld))continue;
  const p=patches(xx,zz),ratio=q.d/q.path.width;
  let chance=.65+.30*p;
  if(ratio<.66)chance*=.20;
  if(q.d<1.1)chance*=.08;
  if(R()>chance)continue;
  let h=rr(.40,.88)*(.85+.28*p);
  if(ratio<.84)h*=.3+.58*smooth(.22,.84,ratio);
  if(q.d<1.1)h=Math.min(h,.17);
  if(Math.hypot(xx-59,zz+126)<13)h=Math.min(h,.47);
  emit(xx,zz,h,rr(.98,1.53),'lakeslope');
 }
 // Budget applies uniformly across the forest, preserving the lake habitat. A fixed
 // scan-order cutoff would create a barren half-map as density increases.
 if(out.length<=maxClumps)return out;
 const shore=out.filter(q=>q.zone==='shore'||q.zone==='lakeslope'),rest=out.filter(q=>q.zone!=='shore'&&q.zone!=='lakeslope');
 for(let i=rest.length-1;i>0;i--){const j=Math.floor(R()*(i+1));[rest[i],rest[j]]=[rest[j],rest[i]];}
 return [...shore,...rest.slice(0,Math.max(0,maxClumps-shore.length))].slice(0,maxClumps);
}

// Paths trace actual leaf interiors in the native 253x189 fol_tall_wild_grass
// painting, bottom-to-tip. Reproject source pixels into narrow opaque strips
// used as UV maps on the true geometry. Tiny alpha/black matte pixels are
// excluded from the samples; no artificial RGB gradients or photo texture.
const PATHS=[
 [[100,169],[103,130],[101,100],[98,72],[91,45],[80,24],[65,9],[54,3]],
 [[124,168],[128,128],[135,99],[141,70],[147,41],[154,20],[163,4]],
 [[145,168],[148,135],[158,110],[168,87],[180,68],[195,52],[215,47]],
 [[84,164],[82,137],[77,109],[70,78],[58,55],[43,41],[33,36]]
];
export function extractNativeBladeAtlas(data,w,h,{strip=12,rows=64}={}){
 const width=strip*PATHS.length,bytes=new Uint8Array(width*rows*4);
 const at=(x,y)=>((clamp(y,0,h-1)*w+clamp(x,0,w-1))*4);
 // Matte outlines are not grass interiors. Preserve the existing artist's
 // olive/green palette, but choose a locally painted leaf, not black contour.
 const good=k=>data[k+3]>130&&data[k+1]>=46&&data[k+1]>data[k+2]+12&&data[k+1]>=data[k]*.93;
 const fallback=[];
 for(let k=0;k<data.length;k+=4)if(good(k))fallback.push(k);
 if(!fallback.length)throw new Error('Native grass painting has no usable blade pixels');
 for(let v=0;v<PATHS.length;v++)for(let y=0;y<rows;y++){
  const q=y/(rows-1)*(PATHS[v].length-1),j=Math.min(PATHS[v].length-2,Math.floor(q)),f=q-j;
  const [a,b]=[PATHS[v][j],PATHS[v][j+1]];
  const cx=(a[0]+(b[0]-a[0])*f)*w/253,cy=(a[1]+(b[1]-a[1])*f)*h/189;
  for(let x=0;x<strip;x++){
   const sx=Math.round(cx+(x/(strip-1)-.5)*4.8*w/253),sy=Math.round(cy);
   let k=at(sx,sy);
   if(!good(k)){
    let best=Infinity;
    for(let dx=-11;dx<=11;dx++)for(let dy=-7;dy<=7;dy++){
     const z=at(sx+dx,sy+dy),d=dx*dx+dy*dy;
     if(good(z)&&d<best){best=d;k=z;}
    }
    // Continuity at the same actual leaf edge; no per-texel random color.
    if(!good(k))for(const z of fallback){
     const px=(z/4)%w,py=Math.floor(z/4/w),d=(px-sx)**2+(py-sy)**2;
     if(d<best){best=d;k=z;}
    }
   }
   const dst=(y*width+v*strip+x)*4;
   bytes[dst]=data[k];bytes[dst+1]=data[k+1];bytes[dst+2]=data[k+2];bytes[dst+3]=255;
  }
 }
 return {width,height:rows,bytes};
}
function nativeBladeMap(T,IM){
 const im=IM.fol_tall_wild_grass;
 if(!im?.width||!im?.height)throw new Error('Deepwood requires the native painted grass texture');
 const cvs=document.createElement('canvas');cvs.width=im.width;cvs.height=im.height;
 const ctx=cvs.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,0,0);
 const a=extractNativeBladeAtlas(ctx.getImageData(0,0,cvs.width,cvs.height).data,cvs.width,cvs.height);
 const tex=new T.DataTexture(a.bytes,a.width,a.height,T.RGBAFormat,T.UnsignedByteType);
 tex.colorSpace=T.NoColorSpace;tex.magFilter=T.NearestFilter;
 // Native pixels remain crisp close up; filtered mips prevent thin distant
 // grass blades turning into a dark shimmering screen-space wire pattern.
 tex.minFilter=T.NearestMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
 return tex;
}

/** Radially planted, individually curved blade ribbons: all vertices and
 * normals are genuine 3D. No rotation toward camera. y=0 is rooted; the
 * taper ends at a single pointed vertex. */
export function createGrassClumpGeometry(T,{variant=0,detail=true}={}){
 const R=dwRand(0x482d7+variant*971),vs=[],uv=[],idx=[],bend=[],cols=[];
 const n=detail?7:4,seg=detail?3:2;
 for(let i=0;i<n;i++){
  const a=i/n*TAU+R()*.60,dirX=Math.cos(a),dirZ=Math.sin(a),
   sideX=-dirZ,sideZ=dirX,root=R()*.24,
   x0=dirX*root,z0=dirZ*root,
   height=.63+R()*.46,lean=.24+R()*.35,width=.057+R()*.044,
   tex=(variant+i)%PATHS.length,uvA=(tex*12+.5)/48,uvB=(tex*12+11.5)/48,
   start=vs.length/3;
  for(let j=0;j<seg;j++){
   const f=j/seg,cy=height*f,cx=x0+dirX*lean*f*f,cz=z0+dirZ*lean*f*f,
    w=width*(1-f*.56)*.5,lit=.85+.15*smooth(0,.92,f);
   for(const k of [-1,1]){
    vs.push(cx+sideX*w*k,cy,cz+sideZ*w*k);uv.push(k<0?uvA:uvB,f);
    bend.push(f*f);cols.push(lit,lit,lit);
   }
   if(j>0){const k=start+j*2;idx.push(k-2,k-1,k,k,k-1,k+1);}
  }
  const tip=vs.length/3;
  vs.push(x0+dirX*lean,height,z0+dirZ*lean);
  uv.push((uvA+uvB)*.5,1);bend.push(1);cols.push(1,1,1);
  idx.push(tip-2,tip-1,tip);
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(vs,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geo.setAttribute('aGCBend',new T.Float32BufferAttribute(bend,1));
 geo.setAttribute('color',new T.Float32BufferAttribute(cols,3));
 geo.setIndex(idx);geo.computeVertexNormals();geo.computeBoundingSphere();
 return geo;
}

/** Chunked instances, nearby high detail and full-density, distant lower
 * blade count and thinned instances. Both share native textures/lighting.
 * Coordinates relative to Deepwood group. */
export function createDeepwoodGrassCarpet({T,group,IM,trees=[],rockSites=[],naturalLight,maxClumps=77000}={}){
 const records=planDeepwoodGrassCarpet({trees,rockSites,maxClumps}),map=nativeBladeMap(T,IM),
 clock={value:0},wind={value:0},dir={value:new T.Vector2(.82,-.57)};
 const mat=new T.MeshBasicMaterial({map,side:T.DoubleSide,vertexColors:true,fog:true});
 mat.onBeforeCompile=sh=>{
  sh.uniforms.uGCClock=clock;sh.uniforms.uGCWind=wind;sh.uniforms.uGCDir=dir;
  sh.vertexShader='attribute float aGCBend;uniform float uGCClock,uGCWind;uniform vec2 uGCDir;\n'+
   sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    // Coherent world-wide gusts plus soft high-frequency individual motion.
    // aGCBend is exactly zero at the actual root, so nothing floats/slides.
    vec2 gcP=instanceMatrix[3].xz;
    float gcAlong=dot(gcP,uGCDir);
    float gcWave=sin(uGCClock*1.20-gcAlong*.48)*.34
       +sin(uGCClock*2.26-gcAlong*.98+dot(gcP,vec2(.45,.27)))*.22;
    vec2 gcWorld=uGCDir*(.24+gcWave)*uGCWind;
    vec2 gcLocal=vec2(dot(gcWorld,normalize(instanceMatrix[0].xz)),dot(gcWorld,normalize(instanceMatrix[2].xz)));
    transformed.xz+=gcLocal*aGCBend*.18;
    transformed.y*=1.-min(.18,uGCWind*.045)*aGCBend;
   `);
 };
 mat.customProgramCacheKey=()=> 'deepwood-native-grass-ribbon-v1';
 naturalLight.bind(mat,{kind:'foliage',wind:false,receiveCanopy:true,gain:.92});
 const geos=[0,1,2].map(variant=>[createGrassClumpGeometry(T,{variant,detail:true}),createGrassClumpGeometry(T,{variant,detail:false})]);
 const chunks=new Map(),dummy=new T.Object3D(),color=new T.Color();
 for(const q of records){
  const ix=Math.floor(q.x/CHUNK),iz=Math.floor(q.z/CHUNK),key=ix+','+iz;
  if(!chunks.has(key))chunks.set(key,{ix,iz,list:[],variant:Math.abs((ix*73856093)^(iz*19349663))%3,near:[],far:[]});
  chunks.get(key).list.push(q);
 }
 function mesh(geo,list,name){
  const m=new T.InstancedMesh(geo,mat,list.length);m.name=name;
  for(let i=0;i<list.length;i++){
   const q=list[i];
   dummy.position.set(q.x,q.y,q.z);dummy.rotation.set(0,q.ry,0);
   dummy.scale.set(q.spread,q.h,q.spread);dummy.updateMatrix();
   m.setMatrixAt(i,dummy.matrix);color.setRGB(q.tone,q.tone,q.tone);m.setColorAt(i,color);
  }
  m.computeBoundingSphere();m.castShadow=false;m.receiveShadow=false;m.visible=false;group.add(m);return m;
 }
 for(const c of chunks.values()){
  const list=c.list,v=c.variant;if(!list.length)continue;
  c.near.push(mesh(geos[v][0],list,'Deepwood live grass near'));
  // Far LOD preserves broad green coverage with fewer actual blades.
  c.far.push(mesh(geos[v][1],list.filter((_,i)=>i%2===0),'Deepwood live grass far'));
 }
 let visibleNear=0,visibleFar=0;
 function update(t,cam,W={},opts={}){
  clock.value=t;wind.value=opts.sway===false?0:clamp(W.windNow||0,0,3.4);
  dir.value.set(Number.isFinite(W.wdx)?W.wdx:.82,Number.isFinite(W.wdz)?W.wdz:-.57);
  if(dir.value.lengthSq()<.01)dir.value.set(.82,-.57);else dir.value.normalize();
  const x=cam.x-DW_X,z=cam.z-DW_Z;visibleNear=visibleFar=0;
  for(const c of chunks.values()){
   const d=Math.hypot((c.ix+.5)*CHUNK-x,(c.iz+.5)*CHUNK-z),near=d<36,far=!near&&d<112;
   for(const m of c.near){m.visible=near;if(near)visibleNear+=m.count;}
   for(const m of c.far){m.visible=far;if(far)visibleFar+=m.count;}
  }
 }
 return {count:records.length,chunkCount:chunks.size,records,update,get visibleNear(){return visibleNear;},get visibleFar(){return visibleFar;}};
}
