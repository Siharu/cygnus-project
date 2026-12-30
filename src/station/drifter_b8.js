// Approved authored eight-direction Drifter presentation. This module only
// samples pixels: the motor, interaction sockets and combat clocks stay authoritative.
import {crowbarMetal,crowbarPose,CROWBAR_SIDE_PAD} from './drifter_crowbar.js';
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
const mod=(n,m)=>((n%m)+m)%m;
const finite=Number.isFinite;
const isDefault=outfit=>outfit==null||outfit==='default'||(outfit.id==='default'&&!outfit.palette&&!outfit.hide?.length);
const CAP=96;
export const B8_RECEIVER_READ_FRAME=40;
export const B8_RECEIVER_DRAW_SECONDS=B8_RECEIVER_READ_FRAME/24;
export const B8_RECEIVER_STOW_SECONDS=(80-B8_RECEIVER_READ_FRAME)/24;
const SHEET_BYTES=96*1024*1024;
const GREETINGS={
 bimogreet:['BimoGreetingHuman','BimoGreetingDog','BimoGreetingHands'],
 shugreet:['ShuGreetingHuman','ShuGreetingCat','ShuGreetingHands']
};
const durationByGesture={reach:8/12,gather:10/12,eat:13/12,drink:14/12,pet:15/8};
const atTime=(age,m,duration)=>finite(age)&&age>=0?(finite(duration)&&duration>0?Math.floor(age/duration*m.frames):Math.floor(age*m.fps)):null;
const atPhase=(phase,m)=>finite(phase)?Math.floor(mod(phase,8)/8*m.frames):null;
const atNormalized=(age,duration,m)=>finite(age)&&finite(duration)&&duration>0&&age>=0?Math.floor(clamp(age/duration,0,1)*m.frames):null;

export function b8Geometry(meta,PH=2.215,IS=1){
 const {width,height,anchorY}=meta;
 const unit=PH*IS/96;
 return {scaleX:IS*width/64,scaleY:IS*height/96,centerY:(anchorY-height/2)*unit,shadowWidth:width/64,shadowLength:height/96,
 // Shadow geometry in main is translated 0.42*PH before its -90° X rotation.
 // To preserve that legacy ground start, this fractional displacement is
 // applied along local +Z, then multiplied by the current shadow's base length.
 shadowOffset:PH*(.08-(anchorY-.92*height)/96)};
}

const supported=(m)=>m&&m.directions===8&&Number.isInteger(m.frames)&&m.frames>0&&Number.isInteger(m.cols)&&m.cols>0&&Number.isInteger(m.rows)&&m.rows>0&&Number.isInteger(m.cellWidth)&&Number.isInteger(m.cellHeight)&&m.cellWidth>0&&m.cellHeight>0&&finite(m.anchorY)&&m.anchorY>=0&&m.anchorY<=m.cellHeight&&finite(m.fps)&&m.fps>0&&
 (m.directionPacked===false?Array.isArray(m.files)&&m.files.length===8&&m.rows*m.cols>=m.frames:typeof m.file==='string'&&m.rows*m.cols>=8*m.frames);

export function b8SocketInLegacySpace(socket,m){
 if(!Array.isArray(socket)||!socket.every(finite))return null;
 return {x:(socket[0]-m.cellWidth/2)*98/96,y:98+(socket[1]-m.anchorY)*98/96};
}
// A baked target pose is only suitable when its authored contact actually
// reaches near the live target; we never move the target or rewrite gameplay.
export function compatibleB8Target(target,sockets,m,dir,kind,tolerance=6){
 if(!m||!finite(target?.x)||!finite(target?.y)||!Array.isArray(sockets?.[kind]?.[dir]))return false;
 const row=sockets[kind][dir],sample=row[Math.floor((row.length-1)/2)];
 if(!sample)return false;
 const options=kind==='lift'||kind==='carry'?[sample.center]:[sample.left,sample.right,sample.center];
 return options.some(p=>{const q=b8SocketInLegacySpace(p,m);return q&&Math.hypot(q.x-target.x,q.y-target.y)<=tolerance;});
}

export function selectB8Frame(input,manifest,sockets=null,grips=null){
 const {dir,an,weaponId,cinematic,unsupported,gestureAction,gestureAge,gestureDuration,pet,meleePhase,meleeTier}=input;
 if(!isDefault(input.outfit)||!Number.isInteger(dir)||dir<0||dir>7||cinematic||unsupported||!manifest?.motions)return null;
 // Only the built-in weapon attack sheet contains the crowbar; all other
 // carried weapons and weapon/draw/socket states keep their existing rig.
 if(weaponId&&weaponId!=='crowbar')return null;
 let kind,sample,composite=null;
 const motion=k=>manifest.motions[k];
 const receiver=gestureAction==='receiver'||gestureAction==='recv';
 if(receiver&&(an!=='idle'||input.staggered||meleePhase&&meleePhase!=='idle'||input.crouch>.12||input.greeting||input.pairView))return null;
 if(an==='rolling'){
  kind='roll';sample=m=>atNormalized(input.clock-input.rollStart,input.rollUntil-input.rollStart,m);
 }else if(an==='swinging'){
  if(meleePhase==='charge')return null;
  kind=weaponId==='crowbar'?(meleeTier==='heavy'?'heavy':'quick'):'bare';
  if(!weaponId&&meleeTier==='heavy')return null;
  sample=m=>atTime(input.visualAge,m);
 }else if(an!=='walking'&&an!=='running'&&an!=='idle')return null;
 else if(meleePhase==='charge'||(weaponId&&(input.staggered||input.greeting||(gestureAction&&gestureAction!=='look'&&!receiver)||input.crouch>.12)))return null;
 else if(input.staggered){
  kind='stagger';sample=m=>atNormalized(input.staggerAge,input.staggerDuration,m);
 }else if(input.greeting&&an==='idle'){
  composite=GREETINGS[input.greeting];
  if(!composite||!input.allowGreeting)return null;
  kind=composite[0];sample=m=>atTime(input.greetingAge,m);
 }else if(gestureAction&&gestureAction!=='look'){
  kind=receiver?'recv':gestureAction==='pet'?(pet==='Bimo'?'petbimo':pet==='Shu'?'petshu':null):gestureAction==='hold'?'carry':gestureAction==='lower'?'lift':gestureAction;
  if(!['reach','gather','eat','drink','petbimo','petshu','lift','carry','recv'].includes(kind))return null;
  if(!['eat','drink','recv'].includes(kind)&&(!input.allowTargetPose||!compatibleB8Target(input.target,sockets,motion(kind),dir,kind)))return null;
  if(input.pairView)return null; // existing paired dynamic contact remains intact
  sample=m=>{
   if(receiver){
    const hold=Math.min(B8_RECEIVER_READ_FRAME,m.frames-1),phase=input.receiverPhase;
    if(phase==='read')return hold;
    if(!finite(gestureAge)||gestureAge<0)return null;
    if(phase==='draw')return Math.min(hold,Math.floor(gestureAge*m.fps));
    if(phase==='stow')return Math.min(m.frames-1,hold+Math.floor(gestureAge*m.fps));
    if(phase!=null)return null;
    return gestureAge<m.frames/m.fps?Math.floor(gestureAge*m.fps):null;
   }
   let f=kind==='carry'?0:atTime(gestureAge,m,gestureDuration??durationByGesture[gestureAction]);
   if(f==null)return null;
   return gestureAction==='lower'?m.frames-1-f:f;
  };
 }else if(input.crouch>.12){
  if(input.crouch<.8){kind='enter';sample=m=>Math.round(clamp(input.crouch,0,1)*(m.frames-1));}
  else if(an==='walking'){kind='sneak';sample=m=>atPhase(input.phase,m);}
  else {kind='crouch';sample=()=>0;}
 }else if(an==='running'||an==='walking'){
  kind=an==='running'?'run':'walk';sample=m=>atPhase(input.phase,m);
 }else{kind='idle';sample=()=>0;}
 const m=motion(kind);
 if(!supported(m)||composite?.some(k=>!supported(motion(k))||['frames','cellWidth','cellHeight','anchorY'].some(p=>motion(k)[p]!==m[p])))return null;
 const f=sample(m);
 if(!finite(f))return null;
 // Non-looping greetings must release companion visibility at their end.
 if(composite&&(f<0||f>=m.frames))return null;
 const frame=clamp(f,0,m.frames-1);
 const grip=weaponId&&['idle','walk','run'].includes(kind)?grips?.[kind]?.[dir]?.[frame]?.right:null;
 if(weaponId&&['idle','walk','run'].includes(kind)&&(!Array.isArray(grip)||grip.length!==2||!grip.every(finite)||grip[0]<0||grip[0]>=m.cellWidth||grip[1]<0||grip[1]>=m.cellHeight))return null;
 return {kind,dir,frame,grip,bakedWeapon:!!grip||kind==='quick'||kind==='heavy',composite,companion:composite?(input.greeting==='bimogreet'?'Bimo':'Shu'):null};
}

// Draw the same native iron used by the existing game at the newly authored
// right-hand joint. Hidden far-side hands keep the metal behind the body;
// never paint a second hand over it. Symmetric side padding preserves pivot.
export function composeB8CrowbarPixels(source,width,height,chosen,m){
 const grip=chosen.grip;if(!grip)return null;
 const state=chosen.kind==='run'?'running':chosen.kind==='walk'?'walking':'idle';
 const original=crowbarPose(state,chosen.dir,Math.floor(chosen.frame/m.frames*8));
 if(!original)return null;
 const pad=CROWBAR_SIDE_PAD,w=width+pad*2;
 const pose={...original,x:Math.round(grip[0])+pad,y:Math.round(grip[1]),behind:[0,1,2,7].includes(chosen.dir)};
 const out=crowbarMetal(w,height,pose);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const i=(y*width+x)*4,j=(y*w+x+pad)*4;
  if(!source[i+3])continue;
  const palm=Math.abs(x+pad-pose.x)<=3&&Math.abs(y-pose.y)<=4;
  const head=y<height*.38&&Math.abs(x-width/2)<width*.3;
  if(!out[j+3]||((pose.behind||palm||head)&&source[i+3]>=128))out.set(source.subarray(i,i+4),j);
 }
 return {pixels:out,width:w,height};
}
// The signature outfit is a separate, versioned pack. Keep the earlier V4.1 manifest
// intact for rollback, and avoid a day-old cached manifest after deployment.
const defaultManifestURL=new URL('../../assets/game/drifter_b8/manifest-signature-v4.json',import.meta.url).href;
function browserLoadImage(url){
 return new Promise((resolve,reject)=>{
  const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(new Error('Cannot load '+url));im.src=url;
 });
}
function browserCanvas(w,h){const cv=document.createElement('canvas');cv.width=w;cv.height=h;return cv;}

export function createDrifterB8(T,{
 manifestURL=defaultManifestURL,manifest=null,sockets=null,grips=null,
 loadJSON=async url=>{const r=await fetch(url);if(!r.ok)throw Error('B8 manifest: '+r.status);return r.json();},
 loadImage=browserLoadImage,createCanvas=browserCanvas,cacheLimit=CAP,sheetByteLimit=SHEET_BYTES
}={}){
 let disposed=false,manifestTask=null,socketTask=null,gripTask=null,manifestFailed=false;
 const sheets=new Map(),cache=new Map(),failed=new Set(),limit=clamp(Math.floor(cacheLimit)||CAP,1,CAP);
 const url=f=>new URL(f,manifestURL).href;
 let decodedBytes=0;
 const trimSheets=()=>{
  for(const [key,record] of sheets){
   if(decodedBytes<=sheetByteLimit)break;
   if(!record.image)continue;
   // A single oversized sheet must be usable; do not drop the latest.
   if(record===Array.from(sheets.values()).at(-1))break;
   decodedBytes-=record.bytes;record.image=null;sheets.delete(key);
  }
 };
 const safeFile=f=>typeof f==='string'&&!f.includes('..')&&!f.includes(':')&&!f.startsWith('/');
 function startManifest(){
  if(!manifest&&!manifestTask&&!manifestFailed&&!disposed)manifestTask=Promise.resolve().then(()=>loadJSON(manifestURL)).then(data=>{
   if(!disposed){if(data?.version!==1||!data.motions)throw Error('B8 manifest invalid');manifest=data;}
  }).catch(()=>{manifestFailed=true;});
  return manifestTask||Promise.resolve();
 }
 function startSockets(){
  if(!sockets&&!socketTask&&!disposed)socketTask=Promise.resolve().then(()=>loadJSON(url(manifest.interactionSockets||'interaction-sockets.json'))).then(data=>{if(!disposed)sockets=data;}).catch(()=>{});
  return socketTask||Promise.resolve();
 }
 function startGrips(){
  if(!grips&&!gripTask&&!disposed)gripTask=Promise.resolve().then(()=>loadJSON(url(manifest.locomotionGrips||'locomotion-grips.json'))).then(data=>{if(!disposed)grips=data;}).catch(()=>{});
  return gripTask||Promise.resolve();
 }
 function sheet(m,dir){
  const path=m.directionPacked===false?m.files[dir]:m.file;
  if(!safeFile(path)||disposed||failed.has(path))return null;
  if(!sheets.has(path)){
   const rec={image:null,task:null,bytes:0};sheets.set(path,rec);
   rec.task=Promise.resolve().then(()=>loadImage(url(path))).then(im=>{
    const w=im.naturalWidth||im.width,h=im.naturalHeight||im.height;
    if(w!==m.cols*m.cellWidth||h!==m.rows*m.cellHeight)throw Error('B8 dimensions mismatch: '+path);
    if(!disposed){
     rec.image=im;rec.bytes=w*h*4;decodedBytes+=rec.bytes;trimSheets();
    }
   }).catch(()=>{failed.add(path);sheets.delete(path);});
  }
  const record=sheets.get(path);
  if(record){sheets.delete(path);sheets.set(path,record);}
  return record;
 }
 function hasPickupSockets(kind,dir){
  const m=manifest?.motions[kind],row=sockets?.[kind]?.[dir];
  return ['reach','gather'].includes(kind)&&!!m&&Array.isArray(row)&&row.length===m.frames;
 }
 function canPickupTarget(kind,dir,target,tolerance=6){
  if(!hasPickupSockets(kind,dir)||!compatibleB8Target(target,sockets,manifest.motions[kind],dir,kind,tolerance))return false;
  const m=manifest.motions[kind],row=sockets[kind][dir],duration=durationByGesture[kind];
  const begin=(kind==='gather'?4:3)/12,end=(kind==='gather'?6:5)/12;
  const first=Math.floor(begin/duration*m.frames),last=Math.floor(end/duration*m.frames);
  for(let f=first;f<=last;f++)for(const p of [row[f]?.left,row[f]?.right]){
   const hand=b8SocketInLegacySpace(p,m);
   if(hand&&Math.hypot(hand.x-target.x,hand.y-target.y)<=tolerance)return true;
  }
  return false;
 }
 function pickupHands(meta){
  if(!meta||!hasPickupSockets(meta.kind,meta.dir))return null;
  const m=manifest?.motions[meta.kind],row=sockets?.[meta.kind]?.[meta.dir];
  const sample=row?.[meta.frame];
  return m&&sample?{left:b8SocketInLegacySpace(sample.left,m),right:b8SocketInLegacySpace(sample.right,m)}:null;
 }
 function frame(input){
  if(disposed)return null;
  if(!manifest){startManifest();return null;}
  if(input.allowTargetPose&&!sockets)startSockets();
  if(input.weaponId==='crowbar'&&!grips)startGrips();
  const chosen=selectB8Frame(input,manifest,sockets,grips);
  if(!chosen)return null;
  const {kind,dir,frame}=chosen,m=manifest.motions[kind],key=kind+':'+dir+':'+frame+(chosen.grip?':crowbar':'');
  if(failed.has(key))return null;
  if(cache.has(key)){const hit=cache.get(key);cache.delete(key);cache.set(key,hit);return hit;}
  let order=chosen.composite||[kind];
  if(chosen.composite){
   const [human,animal,hands]=order,front=dir>=2&&dir<=6&&(chosen.companion==='Bimo'?frame>=13&&frame<=45:frame>=20);
   order=chosen.companion==='Bimo'&&dir===4?(front?[human,animal,hands]:[human,animal]):front?[human,animal,hands]:[animal,human];
  }
  const layers=order.map(k=>{const spec=manifest.motions[k];return {spec,im:sheet(spec,dir)?.image};});
  // All greeting layers must already be available before starting the
  // staged animation, including hands which enter only after contact.
  if(chosen.composite?.some(k=>!sheet(manifest.motions[k],dir)?.image)||layers.some(l=>!l.im))return null;
  try{
   let cv=createCanvas(m.cellWidth,m.cellHeight),g=cv.getContext('2d');g.imageSmoothingEnabled=false;
   for(const {spec,im} of layers){
    const index=spec.directionPacked===false?frame:dir*spec.frames+frame;
    g.drawImage(im,index%spec.cols*spec.cellWidth,Math.floor(index/spec.cols)*spec.cellHeight,spec.cellWidth,spec.cellHeight,0,0,spec.cellWidth,spec.cellHeight);
   }
   let outputWidth=m.cellWidth;
   if(chosen.grip){
    const result=composeB8CrowbarPixels(g.getImageData(0,0,m.cellWidth,m.cellHeight).data,m.cellWidth,m.cellHeight,chosen,m);
    if(!result)return null;
    outputWidth=result.width;cv=createCanvas(result.width,result.height);
    const ctx=cv.getContext('2d'),id=ctx.createImageData(result.width,result.height);
    id.data.set(result.pixels);ctx.putImageData(id,0,0);
   }
   const tex=new T.CanvasTexture(cv);
   tex.magFilter=tex.minFilter=T.NearestFilter;tex.generateMipmaps=false;
   const metadata={width:outputWidth,height:m.cellHeight,anchorY:m.anchorY,kind,frame,dir,bakedWeapon:chosen.bakedWeapon,companion:chosen.companion};
   tex.userData.b8=metadata;
   cache.set(key,tex);
   // The texture returned this frame is newest, never evicted in this call.
   while(cache.size>limit){const old=cache.keys().next().value;cache.get(old).dispose();cache.delete(old);}
   return tex;
  }catch{failed.add(key);return null;}
 }
 async function preload(keys=['idle','walk']){
  if(disposed)return;await startManifest();if(!manifest||disposed)return;
  const needsSockets=keys.some(k=>['reach','gather','petbimo','petshu','lift','carry'].includes(k));
  const tasks=keys.flatMap(k=>{const m=manifest.motions[k];if(!supported(m))return [];return (m.directionPacked===false?Array.from({length:8},(_,i)=>i):[0]).map(dir=>sheet(m,dir)?.task);});
  // Load the real authored contact table before the first target-aware pose;
  // otherwise the first pickup latches the legacy model while JSON loads.
  if(needsSockets)tasks.push(startSockets());
  // Equip can happen immediately after the first item contact; prewarm the
  // small real locomotion grip table with its native movement atlas.
  if(keys.some(k=>['idle','walk','run'].includes(k)))tasks.push(startGrips());
  await Promise.all(tasks);
 }
 async function preloadGreeting(name,dir){
  await startManifest();if(disposed||!manifest||!Number.isInteger(dir)||dir<0||dir>7)return false;
  const keys=GREETINGS[String(name).toLowerCase()];
  if(!keys||keys.some(k=>!supported(manifest.motions[k])))return false;
  await Promise.all(keys.map(k=>sheet(manifest.motions[k],dir)?.task));
  return keys.every(k=>!!sheet(manifest.motions[k],dir)?.image);
 }
 function greetingFrame(name,dir,age){
  return frame({dir,an:'idle',greeting:String(name).toLowerCase(),greetingAge:age,allowGreeting:true});
 }
 function dispose(){
  disposed=true;for(const tex of cache.values())tex.dispose();cache.clear();sheets.clear();decodedBytes=0;
 }
 return {frame,hasPickupSockets,canPickupTarget,pickupHands,preload,preloadGreeting,greetingFrame,dispose,inspect:()=>({manifest:!!manifest,manifestFailed,sheets:sheets.size,cache:cache.size,decodedBytes,failed:[...failed]})};
}
