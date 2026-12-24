import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inflateSync} from 'node:zlib';
import T from '../lib/three-r187/bootstrap.js';
import {A} from '../src/station/assets.js';
import {buildSecretArena,SA_X,SA_Z,SA_RADIUS} from '../src/station/secret_arena.js';
import {SECRET_CAMERA_YAW,SECRET_CAMERA_ELEV,SECRET_REVEAL_ELEV,secretCameraShot} from '../src/station/secret_camera.js';

// Read the actual checked-in native artwork. A white image placeholder cannot
// detect lost pigment, missing silhouettes or untextured foreground geometry.
function png(path){
 const b=readFileSync(new URL(path));let pos=8,w,h,channels,parts=[];
 while(pos<b.length){const n=b.readUInt32BE(pos),kind=b.toString('ascii',pos+4,pos+8),d=b.subarray(pos+8,pos+8+n);pos+=12+n;
  if(kind==='IHDR'){w=d.readUInt32BE(0);h=d.readUInt32BE(4);assert.equal(d[8],8);assert.ok([2,6].includes(d[9]),path);channels=d[9]===2?3:4;assert.equal(d[12],0);}
  if(kind==='IDAT')parts.push(d);
 }
 const raw=inflateSync(Buffer.concat(parts)),stride=w*channels,pixels=new Uint8Array(stride*h);
 function paeth(a,b,c){const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);return pa<=pb&&pa<=pc?a:pb<=pc?b:c;}
 for(let y=0,src=0;y<h;y++){const filter=raw[src++];for(let x=0;x<stride;x++){const i=y*stride+x,a=x>=channels?pixels[i-channels]:0,b=y?pixels[i-stride]:0,c=y&&x>=channels?pixels[i-stride-channels]:0;
 pixels[i]=raw[src++]+(filter===0?0:filter===1?a:filter===2?b:filter===3?((a+b)>>1):paeth(a,b,c));}}
 const data=new Uint8ClampedArray(w*h*4);
 for(let i=0,j=0;i<pixels.length;i+=channels,j+=4){data[j]=pixels[i];data[j+1]=pixels[i+1];data[j+2]=pixels[i+2];data[j+3]=channels===4?pixels[i+3]:255;}
 return {width:w,height:h,data};
}
async function makeArena(){
 const old=T.TextureLoader.prototype.loadAsync,oldDocument=globalThis.document;
 T.TextureLoader.prototype.loadAsync=async function(url){return new T.Texture(png(url));};
 globalThis.document={createElement:()=>({width:1,height:1,getContext(){let im;return {drawImage(image){im=image;},getImageData(x,y,w,h){
   assert.equal(w,im.width);assert.equal(h,im.height);return{data:im.data};}};}})};
 try{
  const IM=Object.fromEntries(Object.entries(A).filter(([k])=>k.startsWith('fol_')||k.startsWith('rok_')).map(([k,v])=>[k,png(v)]));
  const scene=new T.Scene(),arena=await buildSecretArena({T,sc:scene,IM,ren:{capabilities:{getMaxAnisotropy:()=>1}}});
  scene.updateMatrixWorld(true);return{scene,arena};
 }finally{T.TextureLoader.prototype.loadAsync=old;globalThis.document=oldDocument;}
}
function pigmentStats(image,select){
 const {width:n,height,data}=image;let lmin=255,lmax=0,count=0,color=0,clust=0,rg=new Set(),gb=new Set();
 for(let y=0;y<height;y++)for(let x=0;x<n;x++){
  if(!select(x,y,n,height))continue;
  const i=(y*n+x)*4,r=data[i],g=data[i+1],b=data[i+2],l=(r+g+b)/3;
  lmin=Math.min(lmin,l);lmax=Math.max(lmax,l);count++;
  if(Math.max(r,g,b)-Math.min(r,g,b)>7)color++;
  rg.add(r-g);gb.add(g-b);
  if(x&&Math.abs(r-data[i-4])+Math.abs(g-data[i-3])+Math.abs(b-data[i-2])>12)clust++;
 }
 return{lmin,lmax,chromaFraction:color/count,localContrastFraction:clust/count,rg:rg.size,gb:gb.size};
}
function pickRegion(minRadius,maxRadius) {return (x,y,n,h)=>{const r=Math.hypot((x+.5)/n*68-34,(y+.5)/h*68-34);return r>=minRadius&&r<=maxRadius;};}

test('secret arena retains native pixel pigment, contrast, varied rooted silhouettes and a clear combat floor',async(t)=>{
 const {scene,arena}=await makeArena();
 try{
  const tex=arena.ground.material.map,img=tex.image;
  assert.ok(img.width/68>=14&&img.height/68>=14,'native terrain density; not coarse pixel wash');
  assert.equal(tex.magFilter,T.NearestFilter,'near camera preserves deliberate pixel clusters');
  const central=pigmentStats(img,pickRegion(0,9)),outer=pigmentStats(img,pickRegion(17,26));
  t.diagnostic(JSON.stringify({central,outer}));
  for(const s of [central,outer]){
   assert.ok(s.chromaFraction>.5,'terrain pigment must be predominantly chromatic, not a gray recolor');
   assert.ok(s.rg>=14&&s.gb>=14,'preserve varied native RGB pigment, not only source luminance');
   assert.ok(s.lmax-s.lmin>=35&&s.localContrastFraction>.025,'local pixel texture survives area sampling');
  }
  const trees=arena._debug.trees;
  assert.ok(trees.length>20);
  assert.ok(Math.max(...trees.map(s=>s.h))>10&&Math.min(...trees.map(s=>s.h))<6,'near/far tree height variation');
  const down=new T.Raycaster();down.far=100;const terrain=[arena.ground];arena.group.traverse(o=>{if(o.name==='Continuous wooded valley terrain')terrain.push(o);});
  const deltas=[];
  for(const q of trees){
   down.set(new T.Vector3(q.x+SA_X,30,q.z+SA_Z),new T.Vector3(0,-1,0));
   const hit=down.intersectObjects(terrain,false)[0];
   assert.ok(hit,'native root must be supported by the actual terrain mesh, not merely its infinite height function: '+q.x+','+q.z);
   deltas.push({x:q.x,z:q.z,delta:q.y-hit.point.y});
  }
  const badRoots=deltas.filter(q=>q.delta>.32||q.delta<-.45);
  t.diagnostic(JSON.stringify({rootCount:deltas.length,rootMin:Math.min(...deltas.map(q=>q.delta)),rootMax:Math.max(...deltas.map(q=>q.delta)),badRoots}));
  assert.equal(badRoots.length,0,'tree bases may be partially rooted but must not float or be buried substantially');
  const kinds=new Set();let cards=0,tallInCore=0;
  arena.group.traverse(o=>{
   if(!o.isInstancedMesh||!o.name.startsWith('fol_'))return;
   kinds.add(o.name);cards+=o.count;
   const m=new T.Matrix4(),p=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3();
   for(let i=0;i<o.count;i++){o.getMatrixAt(i,m);m.decompose(p,q,s);if(Math.hypot(p.x,p.z)<14&&s.y>.35)tallInCore++;}
  });
  assert.ok(kinds.size>=10&&cards>=500,'native layered silhouette diversity and mid/foreground detail');
  assert.equal(tallInCore,0,'no new tall foliage in dodge area');
  for(const a of arena.anchors) assert.ok(Math.hypot(a.x-SA_X,a.z-SA_Z)<SA_RADIUS-4);
 }finally{arena.dispose();}
});

// Orthographic viewing rays are parallel. Project from the actor toward
// the actual authored camera angle, testing physical terrain meshes and
// alpha-tested sprite silhouettes (transparent pixels are not occlusion).
function blockerSampler(arena,elevation=SECRET_CAMERA_ELEV) {
 const rockMeshes=[],cards=[],m=new T.Matrix4(),pos=new T.Vector3(),rot=new T.Quaternion(),scale=new T.Vector3();
 arena.group.traverse(o=>{
  if(o.name==='Mossy exposed bedrock')rockMeshes.push(o);
  if(!o.isInstancedMesh||!o.material?.map?.image?.data||(!o.name.startsWith('fol_')&&!o.name.startsWith('rok_')&&!o.name.startsWith('ancient_tree')&&!o.name.startsWith('mountain_erratic')))return;
  const {width,height,data}=o.material.map.image;
  for(let i=0;i<o.count;i++){
   o.getMatrixAt(i,m);m.decompose(pos,rot,scale);
   const right=new T.Vector3(1,0,0).applyQuaternion(rot),normal=new T.Vector3(0,0,1).applyQuaternion(rot);
   cards.push({name:o.name,pos:pos.clone(),right,normal,w:scale.x,h:scale.y,width,height,data,alpha:o.material.alphaTest});
  }
 });
 const dir=new T.Vector3(Math.sin(SECRET_CAMERA_YAW)*Math.cos(elevation),Math.sin(elevation),Math.cos(SECRET_CAMERA_YAW)*Math.cos(elevation));
 const ray=new T.Raycaster(),delta=new T.Vector3(),at=new T.Vector3();
 return (x,y,z)=>{
  const from=new T.Vector3(x,y,z);
  for(const c of cards){
   // Most cards cannot obscure a body at any relevant height; early reject.
   if(c.pos.y+c.h*.5<y||Math.hypot(x-c.pos.x,z-c.pos.z)>30)continue;
   delta.copy(c.pos).sub(from);const d=dir.dot(c.normal);
   if(Math.abs(d)<1e-6)continue;
   const t=delta.dot(c.normal)/d;if(t<.12||t>36)continue;
   at.copy(from).addScaledVector(dir,t).sub(c.pos);
   const u=at.dot(c.right)/c.w+.5,v=at.y/c.h+.5;if(u<0||u>=1||v<0||v>=1)continue;
   const i=(Math.floor(v*c.height)*c.width+Math.floor(u*c.width))*4;
   if(c.data[i+3]/255>=c.alpha)return c.name+"@"+[c.pos.x,c.pos.z].map(v=>v.toFixed(1)).join(",");
  }
  ray.set(new T.Vector3(x+SA_X,y,z+SA_Z),dir);ray.far=36;
  return ray.intersectObjects(rockMeshes,false)[0]?.object.name||null;
 };
}

test('native scenic dressing leaves the Drifter visible during ordinary movement at the authored duel angle',async(t)=>{
 const{arena}=await makeArena();
 try{
  const sample=blockerSampler(arena),failures=[],heel=[],occlusionByKind={};
  let n=0;
  function spot(x,z){
   const y=arena.elev(x+SA_X,z+SA_Z),upper=sample(x,y+1.65,z),torso=sample(x,y+1.05,z),low=sample(x,y+.35,z);
   n++;
   if(upper||torso){const kind=upper||torso;occlusionByKind[kind]=(occlusionByKind[kind]||0)+1;failures.push({x,z,upper,torso,low});}
   else if(low)heel.push({x,z,low});
  }
  for(let z=-16;z<=16;z++)for(let x=-16;x<=16;x++)if(Math.hypot(x,z)<=SA_RADIUS-.65)spot(x,z);
  for(let z=17;z<=29;z++)for(let x=-2;x<=2;x++)spot(x,z);
  t.diagnostic(JSON.stringify({n,upperOccluded:failures.length,heelOccluded:heel.length,occlusionByKind,examples:failures.slice(0,15)}));
  assert.equal(failures.length,0,'walkable duel camera rays must keep torso and head unobscured');
  const scenic=blockerSampler(arena,SECRET_REVEAL_ELEV),sceneFail=[];
  for(let z=10;z<=29;z++)for(let x=-2;x<=2;x++){
   const y=arena.elev(x+SA_X,z+SA_Z);
   const upper=scenic(x,y+1.65,z),torso=scenic(x,y+1.05,z);
   if(upper||torso)sceneFail.push({x,z,upper,torso});
  }
  t.diagnostic(JSON.stringify({scenicApproachChecks:100,scenicOccluded:sceneFail.length,examples:sceneFail.slice(0,8)}));
  assert.equal(sceneFail.length,0,'the scenic arrival path must show Drifter throughout');
  let postWin=0,postWinOccluded=0;const postWinKinds={};
  for(let z=-16;z<=16;z++)for(let x=-16;x<=16;x++)if(Math.hypot(x,z)<=SA_RADIUS-.65){
   const y=arena.elev(x+SA_X,z+SA_Z);postWin++;
   const blocker=scenic(x,y+1.65,z)||scenic(x,y+1.05,z);if(blocker){postWinOccluded++;postWinKinds[blocker]=(postWinKinds[blocker]||0)+1;}
  }
  t.diagnostic(JSON.stringify({postWin,postWinOccluded,postWinKinds}));
 }finally{arena.dispose();}
});

test('large solid bedrock cannot protrude into walkable arena or retreat corridor',async(t)=>{
 const{arena}=await makeArena();
 try{
  const failures=[],p=new T.Vector3(),sites=[];
  arena.group.traverse(o=>{
   if(o.name!=='Mossy exposed bedrock')return;
   const pos=o.geometry.attributes.position;let min=Infinity;
   for(let i=0;i<pos.count;i++){
    p.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);
    const x=p.x-SA_X,z=p.z-SA_Z,r=Math.hypot(x,z),y=arena.elev(p.x,p.z);
    if(p.y<y+.18)continue;
    min=Math.min(min,r);
    if(r<SA_RADIUS-.45||z>15&&z<30&&Math.abs(x)<2.7)failures.push({x,z,y:p.y-y,site:o.position.toArray()});
   }
   sites.push({site:o.position.toArray(),min});
  });
  t.diagnostic(JSON.stringify({minObstructionRadius:Math.min(...sites.map(s=>s.min)),intrudingVertices:failures.length,examples:failures.slice(0,5)}));
  assert.equal(failures.length,0,'solid scenery must not visually overlap the unobstructed walkable core/corridor');
 }finally{arena.dispose();}
});


// The arrival camera is shallow enough to expose a bare apron boundary.
// The lower screen must raycast to real terrain, including ultrawide or
// accessibility zoom, rather than rendering a triangular sky tear.
test('arrival camera lower screen is covered by physical valley terrain at all supported aspect ratios',async(t)=>{
 const{arena}=await makeArena();
 try{
  const terrain=[arena.ground];arena.group.traverse(o=>{if(o.name==='Continuous wooded valley terrain')terrain.push(o);});
  const ray=new T.Raycaster(),misses=[];let n=0;
  for(const aspect of [16/9,2.4,3.2,9/16,.45,.37])for(const zoom of [1,1.5])for(const z of [10,21,27,30]){
   const shot=secretCameraShot({x:SA_X,z:SA_Z+z},null,{aspect,zoom,arena,elev:arena.elev});
   const h=shot.halfHeight,cam=new T.OrthographicCamera(-h*aspect,h*aspect,h,-h,.1,400);
   cam.position.set(shot.position.x,shot.position.y,shot.position.z);cam.lookAt(shot.x,shot.y,shot.z);cam.updateMatrixWorld();
   for(const x of [-.999,-.75,-.5,0,.5,.75,.999])for(const y of [-.999,-.9]){
    n++;ray.setFromCamera(new T.Vector2(x,y),cam);ray.far=400;
    if(!ray.intersectObjects(terrain,false).length)misses.push({aspect,zoom,z,x,y});
   }
  }
  t.diagnostic(JSON.stringify({lowerScreenRays:n,misses:misses.length,examples:misses.slice(0,8)}));
  assert.equal(misses.length,0,'arrival composition must not expose a sky-coloured lower terrain gap');
 }finally{arena.dispose();}
});
