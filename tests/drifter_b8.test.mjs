import test from 'node:test';
import assert from 'node:assert/strict';
import {createDrifterB8,selectB8Frame,b8Geometry,compatibleB8Target,b8SocketInLegacySpace} from '../src/station/drifter_b8.js';
const spec=(kind,frames,w=128,h=128,anchorY=110)=>({file:kind+'.webp',cols:16,rows:Math.ceil(8*frames/16),frames,directions:8,fps:24,cellWidth:w,cellHeight:h,anchorY});
const motions=Object.fromEntries([['idle',1,64,96,94],['walk',28,64,96,94],['run',16,104,104,98],['roll',24],['crouch',1],['enter',8],['sneak',28],['quick',17],['heavy',26],['bare',17],['stagger',16],['reach',16],['eat',26],['drink',28],['petbimo',48]].map(([k,...args])=>[k,spec(k,...args)]));
for(const [name,n] of [['BimoGreetingHuman',60],['BimoGreetingDog',60],['BimoGreetingHands',60],['ShuGreetingHuman',48],['ShuGreetingCat',48],['ShuGreetingHands',48]])motions[name]={...spec(name,n,192,192,142),file:undefined,cols:8,rows:Math.ceil(n/8),files:Array.from({length:8},(_,i)=>name+i+'.webp'),directionPacked:false};
const manifest={version:1,motions};
const pick=(input)=>selectB8Frame({dir:2,an:'idle',...input},manifest);
test('distance gait, crouch transition and nonlooping combat use existing clocks',()=>{
 assert.equal(pick({an:'walking',phase:7.99}).frame,27);
 assert.equal(pick({an:'running',phase:4}).frame,8);
 assert.equal(pick({an:'walking',phase:0,crouch:.9}).kind,'sneak');
 assert.equal(pick({crouch:.5}).kind,'enter');
 assert.equal(pick({crouch:1}).kind,'crouch');
 assert.equal(pick({an:'rolling',clock:10.25,rollStart:10,rollUntil:10.5}).frame,12);
 assert.equal(pick({an:'swinging',weaponId:'crowbar',meleeTier:'heavy',visualAge:.5}).frame,12);
 assert.equal(pick({an:'swinging',weaponId:'crowbar',meleeTier:'heavy',visualAge:.5}).bakedWeapon,true);
 assert.equal(pick({an:'swinging',visualAge:.14}).kind,'bare');
 assert.equal(pick({staggered:true,staggerAge:.25,staggerDuration:.5}).frame,8);
 assert.equal(pick({gestureAction:'eat',gestureAge:.5}).kind,'eat');
 assert.equal(pick({gestureAction:'drink',gestureAge:.5}).kind,'drink');
});
test('uncertain poses, alternate or unregistered weapon, non-default outfit keep old presentation',()=>{
 for(const input of [{an:'climbing'},{outfit:{id:'winter-test'}},{outfit:{id:'default',palette:{}}},{weaponId:'crown-shard'},{weaponId:'crowbar'},{cinematic:true},{unsupported:true},{an:'swinging',visualAge:0,meleePhase:'charge'},{gestureAction:'pet',pet:'Bimo',gestureAge:.3},{gestureAction:'gather',gestureAge:.3,allowTargetPose:true},{gestureAction:'reach',gestureAge:.3,allowTargetPose:true,target:{x:0,y:40}}])assert.equal(pick(input),null,JSON.stringify(input));
});
test('native dimensions and projected ground anchor are preserved, including oversize cells',()=>{
 for(const m of Object.values(motions)){
  const PH=2.215,IS=1.4,w=m.cellWidth,h=m.cellHeight,a=m.anchorY,g=b8Geometry({width:w,height:h,anchorY:a},PH,IS);
  assert.ok(Math.abs(g.centerY+(h/2-a)*PH*IS/96)<1e-8);
  assert.ok(Math.abs(g.scaleX*(PH*64/96)-w*PH*IS/96)<1e-8);
  assert.ok(Math.abs(PH*(a-.92*h)/96+g.shadowOffset-.08*PH)<1e-8);
 }
});
test('authored target tolerance uses true projected palms only',()=>{
 const m=motions.reach,sample={left:[64,70],right:[72,72],center:[68,71]};
 const sockets={reach:Array.from({length:8},()=>Array.from({length:16},()=>sample))};
 const target=b8SocketInLegacySpace(sample.left,m);
 assert.ok(compatibleB8Target(target,sockets,m,2,'reach'));
 assert.equal(compatibleB8Target({x:40,y:10},sockets,m,2,'reach'),false);
 assert.equal(selectB8Frame({dir:2,an:'idle',gestureAction:'reach',gestureAge:.2,allowTargetPose:true,target},manifest,sockets).kind,'reach');
});
const calls=[];
const createCanvas=(w,h)=>({width:w,height:h,getContext:()=>({drawImage(im,...args){calls.push([im.path,...args]);}})});
class CanvasTexture{constructor(image){this.image=image;this.userData={};this.disposed=false;}dispose(){this.disposed=true;}}
const T={CanvasTexture,NearestFilter:123};
const loadImage=async url=>{
 const file=url.split('/').pop();
 const m=Object.values(motions).find(x=>x.file===file||x.files?.includes(file));
 if(!m)throw Error('not found');
 return {width:m.cols*m.cellWidth,height:m.rows*m.cellHeight,path:file};
};
const settle=()=>new Promise(resolve=>setTimeout(resolve,0));
test('lazy atlas loading, direction-major indexing, bounded LRU and disposal',async()=>{
 const b8=createDrifterB8(T,{manifest,createCanvas,loadImage,cacheLimit:2});
 assert.equal(b8.inspect().sheets,0);
 assert.equal(b8.frame({dir:2,an:'walking',phase:4}),null);
 await settle();
 const t=b8.frame({dir:2,an:'walking',phase:4});
 assert.equal(t.userData.b8.frame,14);assert.equal(t.magFilter,T.NearestFilter);assert.equal(t.generateMipmaps,false);
 assert.deepEqual(calls.at(-1),['walk.webp',6*64,4*96,64,96,0,0,64,96]);
 assert.equal(b8.frame({dir:2,an:'walking',phase:4}),t);
 b8.frame({dir:2,an:'walking',phase:1});b8.frame({dir:2,an:'walking',phase:3});
 assert.equal(b8.inspect().cache,2);assert.ok(t.disposed);
 b8.dispose();assert.equal(b8.inspect().cache,0);assert.equal(b8.frame({dir:2,an:'walking',phase:4}),null);
});
test('greeting layers exactly follow approved front/rear order; no premature companion hide',async()=>{
 const b8=createDrifterB8(T,{manifest,createCanvas,loadImage});
 assert.equal(b8.greetingFrame('bimogreet',2,.7),null);
 assert.ok(await b8.preloadGreeting('bimogreet',2));
 let t=b8.greetingFrame('bimogreet',2,.7);
 assert.equal(t.userData.b8.companion,'Bimo');
 assert.deepEqual(calls.slice(-3).map(a=>a[0]),['BimoGreetingHuman2.webp','BimoGreetingDog2.webp','BimoGreetingHands2.webp']);
 t=b8.greetingFrame('bimogreet',2,0);
 assert.deepEqual(calls.slice(-2).map(a=>a[0]),['BimoGreetingDog2.webp','BimoGreetingHuman2.webp']);
 assert.equal(b8.greetingFrame('bimogreet',2,2.5),null);
 await b8.preloadGreeting('shugreet',0);t=b8.greetingFrame('shugreet',0,1.1);
 assert.deepEqual(calls.slice(-2).map(a=>a[0]),['ShuGreetingCat0.webp','ShuGreetingHuman0.webp']);
 assert.equal(t.userData.b8.companion,'Shu');
});
test('bad manifest/asset dimensions fail closed without repeated requests',async()=>{
 let n=0;const b8=createDrifterB8(T,{manifest,createCanvas,loadImage:async()=>{n++;return {width:1,height:1};}});
 assert.equal(b8.frame({dir:0,an:'idle'}),null);await settle();
 for(let i=0;i<5;i++)assert.equal(b8.frame({dir:0,an:'idle'}),null);
 assert.equal(n,1);
});

test('armed locomotion uses source-projected grip and no duplicate hand',async()=>{
 const {readFile}=await import('node:fs/promises');
 const {composeB8CrowbarPixels}=await import('../src/station/drifter_b8.js');
 const realManifest=JSON.parse(await readFile(new URL('../assets/game/drifter_b8/manifest.json',import.meta.url),'utf8'));
 const grips=JSON.parse(await readFile(new URL('../assets/game/drifter_b8/locomotion-grips.json',import.meta.url),'utf8'));
 for(let dir=0;dir<8;dir++)for(const [an,kind] of [['idle','idle'],['walking','walk'],['running','run']]){
  for(const phase of [0,2,4,6,7.9]){
   const chosen=selectB8Frame({dir,an,phase,weaponId:'crowbar'},realManifest,null,grips);
   assert.equal(chosen.kind,kind);assert.deepEqual(chosen.grip,grips[kind][dir][chosen.frame].right);
   assert.equal(chosen.bakedWeapon,true);
   const m=realManifest.motions[kind],{cellWidth:w,cellHeight:h}=m;
   const src=new Uint8ClampedArray(w*h*4);
   const x=Math.round(chosen.grip[0]),y=Math.round(chosen.grip[1]);
   src.set([190,140,110,255],(y*w+x)*4);
   const out=composeB8CrowbarPixels(src,w,h,chosen,m);
   assert.equal(out.width,w+56);
   assert.deepEqual([...out.pixels.subarray((y*out.width+x+28)*4,(y*out.width+x+28)*4+4)],[190,140,110,255]);
   assert.ok(out.pixels.some((v,i)=>i%4===3&&v===255));
  }
 }
});

test('receiver alias uses actual approved 80-cell atlas with draw/read/stow phases, not a gameplay tool state',async()=>{
 const {readFile}=await import('node:fs/promises');
 const {B8_RECEIVER_DRAW_SECONDS,B8_RECEIVER_STOW_SECONDS}=await import('../src/station/drifter_b8.js');
 const m=JSON.parse(await readFile(new URL('../assets/game/drifter_b8/manifest.json',import.meta.url),'utf8'));
 const input={dir:4,an:'idle',gestureAction:'receiver',weaponId:'crowbar',meleePhase:'idle'};
 const ref=(age,receiverPhase,extra={})=>selectB8Frame({...input,gestureAge:age,receiverPhase,...extra},m);
 assert.equal(m.motions.recv.frames,80);assert.equal(m.motions.recv.fps,24);
 assert.equal(ref(0,'draw').kind,'recv');assert.equal(ref(.5,'draw').frame,12);
 assert.equal(ref(99,'draw').frame,40);assert.equal(ref(99,'read').frame,40);
 assert.equal(ref(0,'stow').frame,40);assert.equal(ref(.5,'stow').frame,52);
 assert.equal(ref(B8_RECEIVER_STOW_SECONDS,'stow').frame,79);
 assert.equal(ref(1,undefined).frame,24);assert.equal(ref(80/24,undefined),null);
 assert.equal(B8_RECEIVER_DRAW_SECONDS+B8_RECEIVER_STOW_SECONDS,80/24);
 assert.equal(ref(0,'read').bakedWeapon,false);
 assert.equal(ref(0,'read',{gestureAction:'recv'}).kind,'recv');
 for(const extra of [{weaponId:'crown-shard'},{staggered:true},{an:'walking'},{meleePhase:'charge'},{meleePhase:'recovery'},{cinematic:true},{crouch:.5}])assert.equal(ref(0,'read',extra),null);
});

test('cold first target gesture preloads the actual contact table with both native pickup sheets',async()=>{
 const {readFile}=await import('node:fs/promises');
 const root=new URL('../assets/game/drifter_b8/',import.meta.url);
 const m=JSON.parse(await readFile(new URL('manifest-signature-v4.json',root),'utf8'));
 const socketData=JSON.parse(await readFile(new URL(m.interactionSockets,root),'utf8'));
 const jsonRequests=[],imageRequests=[];
 const b8=createDrifterB8(T,{manifestURL:new URL('manifest-signature-v4.json',root).href,createCanvas,
  loadJSON:async url=>{jsonRequests.push(url.split('/').pop());return url.endsWith(m.interactionSockets)?socketData:m;},
  loadImage:async url=>{const f=url.split('/').pop(),row=Object.values(m.motions).find(x=>x.file===f);imageRequests.push(f);return {width:row.cols*row.cellWidth,height:row.rows*row.cellHeight};}});
 assert.equal(b8.hasPickupSockets('reach',2),false);
 await Promise.all([b8.preload(['gather','reach']),b8.preload(['reach'])]);
 assert.deepEqual(jsonRequests,['manifest-signature-v4.json',m.interactionSockets]);
 assert.ok(imageRequests.includes(m.motions.reach.file)&&imageRequests.includes(m.motions.gather.file));
 assert.ok(b8.hasPickupSockets('reach',2)&&b8.hasPickupSockets('gather',2));
 const row=socketData.gather[2],target=b8SocketInLegacySpace(row[Math.floor((row.length-1)/2)].left,m.motions.gather);
 const tex=b8.frame({dir:2,an:'idle',gestureAction:'gather',gestureAge:.4,allowTargetPose:true,target});
 assert.equal(tex?.userData.b8.kind,'gather');
 b8.dispose();
});

test('initial locomotion preloads the actual crowbar grip table before first equip',async()=>{
 const {readFile}=await import('node:fs/promises');
 const root=new URL('../assets/game/drifter_b8/',import.meta.url);
 const m=JSON.parse(await readFile(new URL('manifest-signature-v4.json',root),'utf8'));
 const grips=JSON.parse(await readFile(new URL(m.locomotionGrips,root),'utf8'));
 const requested=[];
 const b8=createDrifterB8(T,{manifest:m,manifestURL:new URL('manifest-signature-v4.json',root).href,createCanvas,
 loadJSON:async url=>{requested.push(url.split('/').pop());return grips;},
 loadImage:async url=>{const r=Object.values(m.motions).find(x=>x.file===url.split('/').pop());return {width:r.cols*r.cellWidth,height:r.rows*r.cellHeight};}});
 await Promise.all([b8.preload(['idle','walk']),b8.preload(['run'])]);
 assert.deepEqual(requested,[m.locomotionGrips]); b8.dispose();
});
