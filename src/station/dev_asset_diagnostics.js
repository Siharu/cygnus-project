// Opt-in, read-only asset placement review. Not a collision solver or mesh-intersection proof.
// World-space evidence and visual anchors are intentionally separate.
export const DEV_ASSET_COLORS={placement:0x42d8f0,overlap:0xff5757,oversize:0xffc04d};
const finite=(...v)=>v.every(Number.isFinite);
const AREA_LIMIT=100,SPAN_LIMIT=12;
const MAX=3500,MAX_PAIRS=45000,CELL=6,MAX_BUCKET=160,MAX_CELLS=100;
const landscape=/fol_|flora|foliage|canop|leaf|leaves|undergrowth|understory|vegetation|tree|trunk|birch|root|branch|limb|grass|moss|reed|cattail|fern|flower|bush|forest floor|cliff|limestone|rock|rok_|boulder|stone|pillar/i;
const intentional=/terrain|ground|soil|floor|wall|ceiling|roof|sky|cloud|mist|fog|water|lake|ocean|shoreline|puddle|light|glow|beam|shadow|decal|glint|particle|impact|wire|road|railway|sleeper|fence|barrier|walkway|bridge|signpost|distant|backdrop|reflection|screen|helper|drifter|enemy|wildlife|bird|fish|companion|critter|parasite|weapon|boss/i;
const architectural=/^bld_|building|cottage|depot|modular|warehouse|tower|station|house|shop|apartment|facility|office|fuel|garage/i;
const anchorKey=(x,z)=>Math.round(x*2)+':'+Math.round(z*2);
export function footprintOverlap(a,b){
 if(!a||!b||!a.physical||!b.physical)return false;
 const dx=Math.abs(a.x-b.x),dz=Math.abs(a.z-b.z);
 if(Math.min(a.y1,b.y1)-Math.max(a.y0,b.y0)<.05)return false;
 if(a.r&&b.r)return a.r+b.r-Math.hypot(dx,dz)>Math.max(.08,.13*Math.min(a.r,b.r));
 if(a.r||b.r){
  const c=a.r?a:b,q=a.r?b:a;
  const d=Math.hypot(Math.max(0,Math.abs(c.x-q.x)-q.rx),Math.max(0,Math.abs(c.z-q.z)-q.rz));
  return c.r-d>Math.max(.08,.16*c.r);
 }
 const ix=Math.min(a.x+a.rx,b.x+b.rx)-Math.max(a.x-a.rx,b.x-b.rx);
 const iz=Math.min(a.z+a.rz,b.z+b.rz)-Math.max(a.z-a.rz,b.z-b.rz);
 return ix>.08&&iz>.08&&ix*iz>.08*Math.min(4*a.rx*a.rz,4*b.rx*b.rz);
}
export function analyzeAssetCandidates(candidates,limits={}){
 const cell=limits.cell||CELL,maxPairs=limits.maxPairs||MAX_PAIRS,maxBucket=limits.maxBucket||MAX_BUCKET;
 const grid=new Map(),overlap=new Set(),large=new Set();let pairs=0,checks=0,truncated=false;
 for(let i=0;i<candidates.length;i++){
  const a=candidates[i];if(!a.physical||!finite(a.x,a.z,a.rx,a.rz,a.y0,a.y1)||!(a.rx>0&&a.rz>0))continue;
  if(a.reviewSize!==false&&(4*a.rx*a.rz>(a.kind==='architecture'?350:AREA_LIMIT)||Math.max(a.rx,a.rz)*2>(a.kind==='architecture'?24:SPAN_LIMIT)))large.add(i);
  if(a.reviewOverlap===false)continue;
  const x0=Math.floor((a.x-a.rx)/cell),x1=Math.floor((a.x+a.rx)/cell);
  const z0=Math.floor((a.z-a.rz)/cell),z1=Math.floor((a.z+a.rz)/cell);
  if((x1-x0+1)*(z1-z0+1)>MAX_CELLS){truncated=true;continue;}
  const seen=new Set();
  for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
   const key=x+':'+z,bucket=grid.get(key)||[];
   for(const j of bucket){
    if(seen.has(j))continue;seen.add(j);
    if(checks>=maxPairs){truncated=true;break;}
    checks++;
    const b=candidates[j];
    if(a.owner!=null&&a.owner===b.owner||a.overlapGroup!=null&&a.overlapGroup===b.overlapGroup)continue;
    if(footprintOverlap(a,b)){overlap.add(i);overlap.add(j);pairs++;}
   }
   if(bucket.length<maxBucket){bucket.push(i);grid.set(key,bucket);}
   else truncated=true;
  }
  if(checks>=maxPairs){truncated=true;break;}
 }
 return {overlap,large,pairs,checks,truncated};
}
function classify(name){
 if(landscape.test(name))return 'landscape';
 if(intentional.test(name))return 'component';
 if(architectural.test(name))return 'architecture';
 return 'prop';
}
function eligibleLayer(o){return !o.layers||!!(o.layers.mask&1);}
function shapeFromBox(b,name,owner,kind){
 const x=(b.min.x+b.max.x)*.5,z=(b.min.z+b.max.z)*.5,rx=(b.max.x-b.min.x)*.5,rz=(b.max.z-b.min.z)*.5;
 if(!finite(x,z,rx,rz,b.min.y,b.max.y)||Math.max(rx,rz)<.015||b.max.y-b.min.y<.01)return null;
 const physical=rx>.035&&rz>.035&&b.max.y-b.min.y>.07;
 return {name,x,z,rx,rz,y0:b.min.y,y1:b.max.y,physical,owner,kind,reviewOverlap:physical&&(kind==='prop'||kind==='architecture'),reviewSize:physical&&(kind==='prop'||kind==='architecture')};
}
export function collectAssetCandidates(T,{scene,sprites=[],footprints=null,sol=[],circ=[],player=null,elev=null,mapKey='',max=MAX,boundsCache=new WeakMap()}={}){
 const candidates=[],used=new Set(),anchors=new Map(),colliderByCell=new Map(),colliderByOwner=new Map();let truncated=false,meshCount=0,instanceCount=0,textureBytes=0,geometryBytes=0;
 const textures=new Set(),geometry=new Set(),attributeArrays=new Set();
 // Current-map solid rectangles/circles are authoritative for ground footprints.
 // Interior solids are appended to the same arrays; keep only active room.
 const indoors=String(mapKey).split(':')[1]!==undefined&&String(mapKey).split(':')[1]!=='-1';
 const local=(x,z)=>!player||!finite(player.x,player.z)||Math.abs(x-player.x)<=72&&Math.abs(z-player.z)<=72;
 const base=(x,z)=>{try{const y=elev?.(x,z);return Number.isFinite(y)?y:0;}catch{return 0;}};
 function push(a){if(!a||!local(a.x,a.z)||Math.max(a.rx,a.rz)>48)return false;if(candidates.length>=max){truncated=true;return false;}candidates.push(a);return true;}
 function addAnchor(a){const k=anchorKey(a.x,a.z);(anchors.get(k)||anchors.set(k,[]).get(k)).push(a);}
 function addColliders(list,isCircle){for(const c of list||[]){
   if(!!c.interior!==indoors||c.edge||!finite(c.x,c.z)||!local(c.x,c.z))continue;
   const r=isCircle?c.r:0,rx=isCircle?r:c.rx,rz=isCircle?r:c.rz;
   if(!(rx>.02&&rz>.02)||!finite(rx,rz)||Math.max(rx,rz)>48)continue; // boundary walls and water blockers aren't asset errors
   const row={c,isCircle,r,rx,rz};const k=anchorKey(c.x,c.z);
   if(c.owner!=null)(colliderByOwner.get(c.owner)||colliderByOwner.set(c.owner,[]).get(c.owner)).push(row);
   (colliderByCell.get(k)||colliderByCell.set(k,[]).get(k)).push(row);
 }}
 addColliders(sol,false);addColliders(circ,true);
 function explicitCollider(c){
  if(!c||!finite(c.x,c.z)||!!c.interior!==indoors)return null;
  const r=finite(c.r)&&c.r>0?c.r:0,rx=r||c.rx,rz=r||c.rz;
  return finite(rx,rz)&&rx>0&&rz>0?{c,r,rx,rz}:null;
 }
 function nearestCollider(x,z,own,owner){
  const explicit=explicitCollider(own);if(explicit)return explicit;
  const owned=colliderByOwner.get(owner)?.find(q=>!used.has(q.c));
  if(owned)return owned;
  let winner=null,best=.55;
  const ix=Math.round(x*2),iz=Math.round(z*2);
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const q of colliderByCell.get((ix+i)+':'+(iz+j))||[]){
   const d=Math.hypot(q.c.x-x,q.c.z-z);
   if(!used.has(q.c)&&d<best){winner=q;best=d;}
  }
  return winner;
 }
 function auditResources(o){
  if(o.geometry&&!geometry.has(o.geometry)){
   geometry.add(o.geometry);
   for(const a of [...Object.values(o.geometry.attributes||{}),o.geometry.index]){
    const arr=a?.array||a?.data?.array;if(arr&&!attributeArrays.has(arr)){attributeArrays.add(arr);geometryBytes+=arr.byteLength||0;}
   }
  }
  for(const m of [].concat(o.material||[]))for(const value of Object.values(m||{}))if(value?.isTexture&&!textures.has(value)){
   textures.add(value);const im=value.image;
   if(finite(im?.width,im?.height)&&im.width>0&&im.height>0)textureBytes+=im.width*im.height*4; // base-level RGBA estimate, not actual GPU allocation
  }
 }
 function spriteAnchor(s,graph=false){
  const u=s.userData||{},name=u.key||s.name||(graph&&s.parent?.isGroup&&s.material?.alphaTest>.1?'unnamed grouped sprite':'');
  if(!name||!eligibleLayer(s)||u.hide||u.hidden||u.flat||(!graph&&u.swing))return;
  const kind=classify(name);if(kind==='component'&&!u.collider&&!u.colliders?.length&&!u.collisionOwner)return;
  // Sprite width/height describe billboard art, never physical XZ footprint.
  let x=u.x,z=u.z,w=u.w,h=u.h,y=0;
  if(!finite(x,z,w,h)){
   s.updateWorldMatrix(true,false);
   const p=new T.Vector3(),sz=new T.Vector3();s.getWorldPosition(p);s.getWorldScale(sz);
   x=p.x;z=p.z;w=Math.abs(sz.x);h=Math.abs(sz.y);y=p.y;
  }else y=base(x,z);
  if(!finite(x,z,w,h,y)||w<=0||h<=0||!local(x,z))return;
  const explicit=(u.colliders||[]).map(explicitCollider).filter(Boolean);
  const owned=colliderByOwner.get(u.collisionOwner)||[];
  const matches=explicit.length?explicit:owned.length?owned:[nearestCollider(x,z,u.collider)].filter(Boolean);
  let backed=false;
  for(const c of matches){
   if(used.has(c.c))continue;used.add(c.c);backed=true;
   const yy=base(c.c.x,c.c.z),q=c.c;
   const a={name:q.name||name,x:q.x,z:q.z,rx:c.rx,rz:c.rz,r:c.r,y0:yy,y1:yy+Math.max(.2,q.height||h),physical:true,owner:q.owner??s.uuid,overlapGroup:q.overlapGroup,kind,
    reviewOverlap:q.reviewOverlap??(kind!=='landscape'&&kind!=='component'),reviewSize:q.reviewSize??(kind==='prop'||kind==='architecture')};
   if(push(a)){addAnchor(a);auditResources(s);}
  }
  // If its assembly was already reconciled, don't add another guessed footprint.
  if(!backed&&!matches.length){const a={name,x,z,y0:y,y1:y+Math.max(.25,h),rx:.12,rz:.12,physical:false,owner:s.uuid,kind,reviewOverlap:false,reviewSize:false};if(push(a)){addAnchor(a);auditResources(s);}}

 }
 for(const s of sprites||[]){used.add(s);spriteAnchor(s);}
 const box=new T.Box3(),mat=new T.Matrix4(),instance=new T.Matrix4();
 function meshShape(o,name,owner,kind,isInstance=false){
  if(!o.geometry?.boundingBox){
   // Local bounds cache is private to the diagnostic; no live geometry edits.
   const pos=o.geometry?.attributes?.position;
   if(!pos||pos.count===0)return false;
   let entry=boundsCache.get(o.geometry);
   if(!entry||entry.attribute!==pos||entry.version!==pos.version){
    entry={attribute:pos,version:pos.version,bounds:new T.Box3().setFromBufferAttribute(pos)};
    boundsCache.set(o.geometry,entry);
   }
   box.copy(entry.bounds);
  }else box.copy(o.geometry.boundingBox);
  if(isInstance)box.applyMatrix4(mat);else box.applyMatrix4(o.matrixWorld);
  const a=shapeFromBox(box,name,owner,kind);if(!a||!local(a.x,a.z))return false;
  // Do not duplicate a collider-backed sprite or a mesh part attached to it.
  const nearby=anchors.get(anchorKey(a.x,a.z))||[];
  if(nearby.some(q=>q.physical&&Math.abs(q.x-a.x)<.35&&Math.abs(q.z-a.z)<.35))return false;
  // Unknown geometry has actual world-space bounds but no guaranteed semantic
  // ownership. Only explicit independent model + props participate in warnings.
  const collider=nearestCollider(a.x,a.z,null,o.userData?.collisionOwner);
  if(collider&&!used.has(collider.c)&&kind!=='landscape'&&kind!=='component'){
   // Reconcile a real mesh and its authoritative ground footprint as one
   // candidate instead of drawing two colliding representations.
   used.add(collider.c);
   a.x=collider.c.x;a.z=collider.c.z;a.rx=collider.rx;a.rz=collider.rz;a.r=collider.r;
   a.physical=true;a.name=collider.c.name||a.name;a.owner=collider.c.owner??a.owner;a.overlapGroup=collider.c.overlapGroup;a.reviewOverlap=collider.c.reviewOverlap??true;a.reviewSize=collider.c.reviewSize??(kind==='prop'||kind==='architecture');
  }else if(kind!=='prop'||!o.userData?.modularType&&!o.userData?.devAsset){a.reviewOverlap=false;a.reviewSize=false;}
  return push(a);
 }
 function graph(o){
  if(!o||!o.visible||!eligibleLayer(o)||o.userData?.hide||o.userData?.hidden||o.userData?.devDiagnostic)return;
  if(candidates.length>=max){truncated=true;return;}
  if(used.has(o))return;
  const u=o.userData||{},name=u.key||u.modularType||o.name||'';
  if(o.isSprite){spriteAnchor(o,true);return;}
  if(o.isMesh&&o.geometry){
   const kind=name?classify(name):'unknown';
   if((name&&kind==='component')||u.utilityWires||o.material?.depthWrite===false||o.material?.transparent===true&&!(o.material?.alphaTest>0))return;
   if(!name&&!u.modularType&&!u.devAsset&&!o.isInstancedMesh&&!o.parent?.isGroup)return;
   o.updateWorldMatrix(true,false);
   if(o.isInstancedMesh){
    // Instance bounds: geometry-local -> instance-local -> actual world matrix.
    // Sample with a deterministic stride, so dense foliage cannot swamp the overlay.
    const stride=Math.max(1,Math.ceil(o.count/440));
    if(stride>1)truncated=true;
    for(let i=0;i<o.count&&candidates.length<max;i+=stride){
     o.getMatrixAt(i,instance);mat.multiplyMatrices(o.matrixWorld,instance);
     if(meshShape(o,name||'unnamed instance',o.uuid+':'+i,kind,true))instanceCount++;
    }
   }else if(meshShape(o,name||'unnamed mesh component',o.uuid,kind)){meshCount++;}
   auditResources(o);
  }
  for(const child of o.children||[])graph(child);
 }
 graph(scene);
 // Existing Station placement owners provide precise full building footprint
 // metadata even when painted fallback is replaced with a grouped 3D asset.
 for(const [name,b] of Object.entries(footprints||{})){
  if(!finite(b.x,b.z,b.rx,b.rz,b.h)||!local(b.x,b.z))continue;
  const near=anchors.get(anchorKey(b.x,b.z))||[];
  if(near.some(a=>a.physical))continue;
  const c=nearestCollider(b.x,b.z);
  if(c&&!used.has(c.c)){
   used.add(c.c);const y=base(b.x,b.z);
   push({name,x:b.x,z:b.z,rx:b.rx,rz:b.rz,y0:y,y1:y+b.h,physical:true,owner:'station:'+name,kind:'architecture',reviewOverlap:!indoors,reviewSize:true});
  }
 }
 // Remaining collision metadata is still useful for reviewing placement.
 // Authoritative tagged furniture/yard rows participate even indoors.
 // Unknown compact exterior obstacles retain their historical review behavior;
 // unknown indoor components and explicit wall/fence joins do not.
 for(const bucket of colliderByCell.values())for(const q of bucket){
  if(used.has(q.c))continue;const c=q.c,y=base(c.x,c.z);
  const compact=Math.min(q.rx,q.rz)>=.25&&Math.max(q.rx,q.rz)/Math.min(q.rx,q.rz)<5;
  push({name:c.name||'unassigned collision footprint',x:c.x,z:c.z,rx:q.rx,rz:q.rz,r:q.r,y0:y,y1:y+(c.height||.28),physical:true,owner:c.owner,overlapGroup:c.overlapGroup,kind:c.name?'prop':'unknown',reviewOverlap:c.reviewOverlap??(!indoors&&compact),reviewSize:c.reviewSize??(!indoors&&compact)});
 }
 return {candidates,truncated,meshCount,instanceCount,textureBytes,geometryBytes,textures:textures.size,geometries:geometry.size};
}
function addOutline(out,a){
 const y=a.y0+.045,x=a.x,z=a.z;
 function line(ax,ay,az,bx,by,bz){out.push(ax,ay,az,bx,by,bz);}
 if(!a.physical){
  line(x-.19,y,z,x+.19,y,z);line(x,y,z-.19,x,y,z+.19);line(x,y,z,x,y+.45,z);return;
 }
 const x0=x-a.rx,x1=x+a.rx,z0=z-a.rz,z1=z+a.rz,top=a.y1;
 if(a.r){
  for(let i=0;i<16;i++){const a0=i*Math.PI/8,a1=(i+1)*Math.PI/8;
   line(x+Math.cos(a0)*a.r,y,z+Math.sin(a0)*a.r,x+Math.cos(a1)*a.r,y,z+Math.sin(a1)*a.r);}
 }else{
  line(x0,y,z0,x1,y,z0);line(x1,y,z0,x1,y,z1);line(x1,y,z1,x0,y,z1);line(x0,y,z1,x0,y,z0);
  // True mesh/collider bounding extent; vertical guides remain modest on
  // collision-only records whose height wasn't authored.
  for(const [xx,zz] of [[x0,z0],[x1,z0],[x1,z1],[x0,z1]])line(xx,y,zz,xx,top,zz);
  line(x0,top,z0,x1,top,z0);line(x1,top,z0,x1,top,z1);line(x1,top,z1,x0,top,z1);line(x0,top,z1,x0,top,z0);
 }
}
export function createAssetDiagnostics(T){
 const boundsCache=new WeakMap();
 let overlay=null,lines=null,enabled=false,last=-Infinity,lastKey='',lastFlags='',refreshes=0;
 let report={enabled:false,candidates:0,overlap:0,oversize:0,refreshes:0,truncated:false};
 function ensure(){
  if(overlay)return;
  overlay=new T.Scene();overlay.name='DEV · asset placement evidence';
  lines={};
  for(const [k,color] of Object.entries(DEV_ASSET_COLORS)){
   const m=new T.LineBasicMaterial({color,depthTest:false,depthWrite:false,transparent:true,opacity:k==='placement'?.73:1,toneMapped:false});
   const g=new T.BufferGeometry();
   const l=new T.LineSegments(g,m);l.name='devDiagnostic:'+k;l.userData.devDiagnostic=true;l.frustumCulled=false;l.raycast=()=>{};l.visible=false;l.renderOrder=k==='placement'?0:k==='oversize'?1:2;overlay.add(l);lines[k]=l;
  }
 }
 function update(opts={}){
  if(opts.enabled!==true){if(enabled){enabled=false;lastKey='';if(lines)for(const l of Object.values(lines))l.visible=false;report={...report,enabled:false};}return;}
  enabled=true;ensure();
  const now=Number.isFinite(opts.now)?opts.now:Date.now(),key=opts.mapKey??'',flags=[opts.placement!==false,opts.overlap!==false,opts.oversize!==false].join(':');
  if(key===lastKey&&flags===lastFlags&&now-last<900)return;
  last=now;lastKey=key;lastFlags=flags;
  const c=collectAssetCandidates(T,{...opts,boundsCache}),a=analyzeAssetCandidates(c.candidates);
  const groups={placement:[],overlap:[],oversize:[]};
  for(let i=0;i<c.candidates.length;i++){
   const k=a.overlap.has(i)&&opts.overlap!==false?'overlap':a.large.has(i)&&opts.oversize!==false?'oversize':opts.placement!==false?'placement':null;
   if(k)addOutline(groups[k],c.candidates[i]);
  }
  for(const k of Object.keys(lines)){
   const l=lines[k],g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(groups[k],3));l.geometry.dispose();l.geometry=g;l.visible=groups[k].length>0;
  }
  const issues=c.candidates.map((q,i)=>({q,category:a.overlap.has(i)&&opts.overlap!==false?'overlap':a.large.has(i)&&opts.oversize!==false?'oversize':null})).filter(v=>v.category).sort((a,b)=>opts.player?Math.hypot(a.q.x-opts.player.x,a.q.z-opts.player.z)-Math.hypot(b.q.x-opts.player.x,b.q.z-opts.player.z):0).slice(0,8).map(({q,category})=>({category,name:String(q.name||'unnamed asset').slice(0,64),x:Math.round(q.x*10)/10,z:Math.round(q.z*10)/10}));
  report={enabled:true,mapKey:key,issues,candidates:c.candidates.length,physical:c.candidates.filter(q=>q.physical).length,overlap:a.overlap.size,oversize:a.large.size,pairs:a.pairs,pairChecks:a.checks,refreshes:++refreshes,truncated:c.truncated||a.truncated,meshCount:c.meshCount,instanceCount:c.instanceCount,estimatedRgbaBaseBytes:c.textureBytes,geometryAttributeBytes:c.geometryBytes};
 }
 function render(ren,cam){
  if(!enabled||!overlay||!lines||!Object.values(lines).some(l=>l.visible))return;
  const clear=ren.autoClear;
  try{ren.autoClear=false;ren.render(overlay,cam);}finally{ren.autoClear=clear;}
 }
 function dispose(){
  if(lines)for(const l of Object.values(lines)){l.geometry.dispose();l.material.dispose();}
  overlay=null;lines=null;enabled=false;lastKey='';last=-Infinity;
  report={enabled:false,candidates:0,overlap:0,oversize:0,refreshes,truncated:false};
 }
 return {update,render,dispose,inspect:()=>({...report})};
}
