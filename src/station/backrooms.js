import {BACKROOM_MAP,BACKROOM_ORIGIN,BACKROOM_SPAWN,BACKROOM_CELL,BACKROOM_CHUNK,backroomCollide,visibleBackroomChunks,edgeWalls,wallsAtCell,hash,key} from './backrooms_layout.js';
import {backroomCameraState,backroomCameraPose} from './backrooms_camera.js';
const B=BACKROOM_CELL, CH=BACKROOM_CHUNK, H=2.95;
export const BACKROOM_ART=Object.freeze({
 wallpaper:'wallpaper.png',carpet:'carpet.png',ceiling:'ceiling.png',on:'fluorescent-on.png',off:'fluorescent-off.png'
});
export async function loadBackroomArt(T){
 const loader=new T.TextureLoader();
 return Object.fromEntries(await Promise.all(Object.entries(BACKROOM_ART).map(async ([k,name])=>{
  const t=await loader.loadAsync(new URL('../../assets/game/backrooms/'+name,import.meta.url).href);
  t.colorSpace=T.SRGBColorSpace;t.magFilter=T.NearestFilter;t.minFilter=T.NearestMipmapLinearFilter;
  if(k!=='on'&&k!=='off')t.wrapS=t.wrapT=T.RepeatWrapping;
  t.needsUpdate=true;return [k,t];
 })));
}
function batch(T,mat,group,d,name){
 if(!d.p.length)return null;
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(d.p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(d.u,2));geo.setAttribute('color',new T.Float32BufferAttribute(d.c,3));
 geo.computeBoundingSphere();const mesh=new T.Mesh(geo,mat);mesh.name=name;group.add(mesh);return mesh;
}
const data=()=>({p:[],u:[],c:[]});
function quad(d,q,uv,colors){
 for(const j of [0,1,2,2,3,0]){d.p.push(...q[j]);d.u.push(...uv[j]);d.c.push(...(Array.isArray(colors[j])?colors[j]:colors));}
}
const uv=(u,v)=>[[0,0],[u,0],[u,v],[0,v]];
function box(d,x,y,z,wx,hy,dz,c){
 const a=x-wx/2,b=x+wx/2,n=z-dz/2,s=z+dz/2,l=y-hy/2,h=y+hy/2,
 q=(P,k)=>quad(d,P,uv(1,1),[c[0]*k,c[1]*k,c[2]*k]);
 q([[a,h,n],[b,h,n],[b,h,s],[a,h,s]],1);
 q([[a,l,n],[a,l,s],[a,h,s],[a,h,n]],.74);q([[b,l,s],[b,l,n],[b,h,n],[b,h,s]],.83);
 q([[a,l,s],[b,l,s],[b,h,s],[a,h,s]],.87);q([[b,l,n],[a,l,n],[a,h,n],[b,h,n]],.71);
 q([[b,l,s],[a,l,s],[a,l,n],[b,l,n]],.83);
}
const roomTone=(x,z)=>hash(x,z,77)>.91?.40:.88+.12*hash(x,z,8);
// Continuous world-space lamp pools. They don't jump at the arbitrary
// procedural cell line; actual partition edges supply the localized dark AO.
function lampPool(x,z){
 const cx=Math.floor(x/B),cz=Math.floor(z/B);let sum=0,weight=0;
 for(let i=cx-1;i<=cx+1;i++)for(let j=cz-1;j<=cz+1;j++){
  const dx=x/B-i-.5,dz=z/B-j-.5,r2=dx*dx+dz*dz,w=Math.exp(-r2*4.2);
  sum+=roomTone(i,j)*w;weight+=w;
 }
 return .32+.70*sum/Math.max(.001,weight)+.18*Math.min(1,weight);
}
function floorColor(x,z,u,v){
 const ax=(x+u)*B,az=(z+v)*B,k=lampPool(ax,az);let near=2;
 const cx=Math.floor(ax/B),cz=Math.floor(az/B);
 for(const w of wallsAtCell(cx,cz)){
  const dx=Math.max(0,Math.abs(ax-w.x)-w.rx),dz=Math.max(0,Math.abs(az-w.z)-w.rz);
  near=Math.min(near,Math.hypot(dx,dz));
 }
 const t=Math.min(1,near/.90),ao=.63+.37*t;
 return [k*ao*1.10,k*ao*1.06,k*ao*.86];
}
function localLight(x,z,y){
 const k=lampPool(x,z)*(.76+.24*Math.min(1,y/2.1));
 return [k*1.10,k*1.05,k*.89];
}
export function buildBackrooms({T,sc,art}){
 // Runtime always supplies the asynchronously loaded authored sprite textures.
 // Geometry-only unit tests can omit the GPU images.
 const group=new T.Group();group.name='Unsurveyed endless interior';group.position.set(BACKROOM_ORIGIN,0,BACKROOM_ORIGIN);group.visible=false;sc.add(group);
 const make=(map=null,alpha=false)=>new T.MeshBasicMaterial({map,vertexColors:true,side:T.DoubleSide,fog:true,alphaTest:alpha?.5:0});
 const floorMat=make(art?.carpet),wallMat=make(art?.wallpaper),ceilingMat=make(art?.ceiling),trimMat=make(),
  fixtureMat=make(),litMat=make(art?.on,true),unlitMat=make(art?.off,true);
 const chunks=new Map(),camera=backroomCameraState();
 function generate(cx,cz){
  const c=new T.Group();c.name='Endless rooms '+cx+' '+cz;group.add(c);
  const floors=data(),walls=data(),ceilings=data(),trims=data(),fixtures=data(),lit=data(),unlit=data();
  const wall=w=>{
   const a=w.x-w.rx,b=w.x+w.rx,n=w.z-w.rz,s=w.z+w.rz;
   // No cutaway. Actual full-height wallpaper surfaces meet the ceiling.
   // Broken-up vertex pools shade each wall face toward its own room.
   const face=(x1,z1,x2,z2,ox,oz)=>{
    const len=Math.hypot(x2-x1,z2-z1),count=Math.max(1,Math.ceil(len/.85));
    for(let i=0;i<count;i++){
     const u=i/count,v=(i+1)/count,ax=x1+(x2-x1)*u,az=z1+(z2-z1)*u,bx=x1+(x2-x1)*v,bz=z1+(z2-z1)*v;
     const U=u*len/1.8,V=v*len/1.8;
     const l=(x,z,y)=>localLight(x+ox,z+oz,y);
     quad(walls,[[ax,0,az],[bx,0,bz],[bx,H,bz],[ax,H,az]],[[U,0],[V,0],[V,1],[U,1]],
      [l(ax,az,0),l(bx,bz,0),l(bx,bz,H),l(ax,az,H)]);
    }
   };
   face(a,n,b,n,0,-.07);face(b,s,a,s,0,.07);face(a,s,a,n,-.07,0);face(b,n,b,s,.07,0);
   box(trims,w.x,.06,w.z,w.rx*2+.026,.12,w.rz*2+.026,[.18,.145,.09]);
   box(trims,w.x,.13,w.z,w.rx*2+.035,.025,w.rz*2+.035,[.29,.24,.15]);
  };
  for(let x=cx*CH;x<(cx+1)*CH;x++)for(let z=cz*CH;z<(cz+1)*CH;z++){
   const x0=x*B,z0=z*B,N=6;
   for(let i=0;i<N;i++)for(let j=0;j<N;j++){
    const P=[[i/N,j/N],[(i+1)/N,j/N],[(i+1)/N,(j+1)/N],[i/N,(j+1)/N]];
    const points=P.map(([u,v])=>[x0+u*B,-.015,z0+v*B]);
    // World anchored texture prevents seams at procedural chunk edges.
    quad(floors,points,points.map(([a,_,b])=>[a/1.8,b/1.8]),P.map(([u,v])=>floorColor(x,z,u,v)));
    const ceil=points.map(([a,_,b])=>[a,H,b]);
    // Acoustic panels have a cooler, slightly dirtier diffuse colour than carpet.
    const cc=P.map(([u,v])=>{const f=.87*lampPool((x+u)*B,(z+v)*B);return [f*1.06,f*1.05,f*.91]});
    quad(ceilings,ceil,ceil.map(([a,_,b])=>[a/2.4,b/2.4]),cc);
   }
   for(const axis of [0,1])for(const w of edgeWalls(x,z,axis))wall(w);
   // Recessed fixture: its original pixel-art underside sits on a shallow
   // steel housing below a continuous ceiling. Lit and dead sprites differ.
   const fx=x0+B*.5,fz=z0+B*.5,on=hash(x,z,77)<.91,turned=hash(x,z,75)>.5;
   const [wx,dz]=turned?[.61,1.92]:[1.92,.61];
   box(fixtures,fx,H-.035,fz,wx,.07,dz,[.48,.45,.36]);
   const Y=H-.074,a=fx-wx/2,b=fx+wx/2,n=fz-dz/2,s=fz+dz/2;
   quad(on?lit:unlit,[[a,Y,n],[b,Y,n],[b,Y,s],[a,Y,s]],turned?[[0,0],[0,1],[1,1],[1,0]]:uv(1,1),on?[1.45,1.39,1.12]:[.84,.8,.71]);
  }
  batch(T,floorMat,c,floors,'Sprite carpet and fluorescent pools');
  batch(T,wallMat,c,walls,'Full-height sprite wallpaper');
  batch(T,ceilingMat,c,ceilings,'Continuous acoustic sprite ceiling');
  batch(T,trimMat,c,trims,'Commercial baseboard');
  batch(T,fixtureMat,c,fixtures,'Recessed ceiling housing');
  batch(T,litMat,c,lit,'Lit fluorescent sprites');
  batch(T,unlitMat,c,unlit,'Dead fluorescent sprites');
  chunks.set(key(cx,cz),c);
 }
 function stream(x,z){
  const coords=visibleBackroomChunks(x,z),wanted=new Set(coords.map(([a,b])=>key(a,b)));
  for(const [k,c] of chunks)if(!wanted.has(k)){
   c.traverse(n=>n.geometry?.dispose());group.remove(c);chunks.delete(k);
  }
  for(const [a,b] of coords)if(!chunks.has(key(a,b)))generate(a,b);
 }
 const bounds={x0:-Infinity,x1:Infinity,z0:-Infinity,z1:Infinity};
 const update=(t,cam,P,reduce=false)=>{
  stream(P.x,P.z);
  litMat.color.setScalar(reduce?1:.96+.04*Math.sin(t*17.3)*Math.sin(t*1.08));
 };
 return {id:BACKROOM_MAP,O:BACKROOM_ORIGIN,group,objects:[],spawn:{...BACKROOM_SPAWN},bounds,
  elev:()=>0,col:backroomCollide,reset(x,z){Object.assign(camera,backroomCameraState());stream(x,z)},update,
  pose(P,pos,tgt,dt=0,quiet=false,aspect=1.78){const q=backroomCameraPose(P,camera,{dt,quiet,aspect});pos.set(q.position.x,q.position.y,q.position.z);tgt.set(q.target.x,q.target.y,q.target.z);return q.yaw},
  get insideActor(){return camera.close},
  setVisible(v){group.visible=v;if(v&&!chunks.size)stream(BACKROOM_SPAWN.x,BACKROOM_SPAWN.z);},
  shelteredAt:()=>true,surfaceAt:()=> 'board',waterAt:()=>null,
  air:{shelter:1,hiss:0,patter:0,roar:0,wind:0},amb:[.9,.86,.68],fog:0x554b30,fogD:.025,skyMode:0,
  get chunkCount(){return chunks.size;},get chunkKeys(){return [...chunks.keys()];}
 };
}
