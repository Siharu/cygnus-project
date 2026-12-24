import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../lib/three-r187/build/three.module.js';
import {SECRET_CAMERA_YAW,SECRET_CAMERA_ELEV,SECRET_REVEAL_ELEV,secretScreenMove,secretCameraShot,separateSecretBody,SECRET_TORSO_RADIUS,secretBodyFrame,secretCameraHazardPoints} from '../src/station/secret_camera.js';
import {SECRET_BOSS_SCALE,SECRET_BOSS_CFG,phaseOneContactPose,secretPhysicalDistance} from '../src/station/secret_boss_fsm.js';
import {createSecretCreature} from '../src/station/secret_creature_model.js';
import {secretCreaturePose} from '../src/station/secret_runtime.js';
import {BOSS_MELEE_CFG,MELEE_CFG,meleeConfigForScene,setMeleeConfig,createMeleeState,beginCharge,releaseCharge,stepMelee,beginDefensiveRoll,meleeVisualAge,playerCombatPace} from '../src/station/combat_melee.js';
import {rollEvadesAt} from '../src/station/enemy_contact.js';
import {clampArenaWorld} from '../src/station/secret_arena.js';
const p={x:8000,z:8003},boss={x:8002,z:7998,y:0,phase:1,stage:'combat',mode:'idle',visible:true};
function project(shot,aspect,point){const h=shot.halfHeight;const cam=new T.OrthographicCamera(-h*aspect,h*aspect,h,-h,.1,100);
 cam.position.set(shot.position.x,shot.position.y,shot.position.z);cam.lookAt(shot.x,shot.y,shot.z);cam.updateMatrixWorld();return new T.Vector3(point.x,point.y,point.z).project(cam);}
test('duel camera uses fixed near-side composition and keeps both actors inside desktop and portrait framing',()=>{
 for(const aspect of [16/9,4/3,9/16,360/800])for(const zoom of [1,1.5]){
  const b={...boss,x:8008,z:7996,phase:3},shot=secretCameraShot(p,b,{aspect,zoom});
  assert.equal(shot.yaw,SECRET_CAMERA_YAW);assert.equal(shot.elevation,SECRET_CAMERA_ELEV);
  for(const [o,h] of [[p,2.4],[b,7.1]]) for(const y of [0,h]){
   const v=project(shot,aspect,{...o,y});assert.ok(Math.abs(v.x)<.92&&Math.abs(v.y)<.92,`actor clipped: ${aspect} ${zoom} ${v.x} ${v.y}`);
  }
 }
});
test('camera magnifies nearby duel under accessibility zoom and expands immediately for committed long-range leap',()=>{
 const near={...boss,x:8001,z:8003},a=secretCameraShot(p,near,{aspect:16/9,zoom:1});
 const b=secretCameraShot(p,near,{aspect:16/9,zoom:1.5});
 assert.ok(b.halfHeight<a.halfHeight);
 const far={...near,x:8014,z:7990,y:4,phase:3};
 const c=secretCameraShot(p,far,{aspect:9/16,zoom:1.5,previous:b,dt:1/60});
 assert.ok(c.halfHeight>b.halfHeight);const v=project(c,9/16,{...far,y:7.1+4});
 assert.ok(Math.abs(v.x)<1&&Math.abs(v.y)<1);
});
test('scenic camera does not frame a hidden boss; screen controls retain stable fixed yaw',()=>{
 const hidden={...boss,visible:false,stage:'scenic',x:8100,z:8003};const shot=secretCameraShot(p,hidden);
 assert.equal(shot.x,p.x);assert.equal(shot.z,p.z-7.5);assert.ok(shot.y>=6);assert.equal(shot.elevation,SECRET_REVEAL_ELEV);
 const up=secretScreenMove({up:true}),r=secretScreenMove({right:true});
 assert.ok(Math.abs(Math.hypot(up.x,up.z)-1)<1e-9);
 assert.ok(Math.abs(up.x*r.x+up.z*r.z)<1e-9);
 assert.ok(Math.abs(r.x-Math.cos(SECRET_CAMERA_YAW))<1e-9);
});
test('grounded body separation avoids overlap without hidden damage, active/tell/airborne and actual rolls exempt',()=>{
 const b={...boss,x:8000,z:8000};
 let q={x:8000,z:8000};assert.ok(separateSecretBody(q,b,{clampWorld:clampArenaWorld}));
 assert.ok(Math.hypot(q.x-8000,q.z-8000)<=1.05);
 separateSecretBody(q,b,{clampWorld:clampArenaWorld});assert.ok(Math.hypot(q.x-8000,q.z-8000)>SECRET_TORSO_RADIUS-.05);
 for(const state of [{...b,mode:'tell'},{...b,mode:'active'},{...b,y:3}]){
  const q={x:8000,z:8000};assert.equal(separateSecretBody(q,state,{clampWorld:clampArenaWorld}),false);assert.deepEqual(q,{x:8000,z:8000});
 }
 const r={x:8000,z:8000};assert.equal(separateSecretBody(r,b,{evading:true,clampWorld:clampArenaWorld}),false);
});
test('boss edge separation never forces player beyond walkable clamp or teleports through scenery',()=>{
 const b={...boss,x:8014.5,z:8000},q={x:8015,z:8000};
 separateSecretBody(q,b,{clampWorld:clampArenaWorld,before:{...q}});
 const v={...q};clampArenaWorld(v,.4);
 assert.ok(Math.hypot(v.x-q.x,v.z-q.z)<.001);
 assert.ok(Math.hypot(q.x-8015,q.z-8000)<1.06);
});
test('boss melee profile enables two quick hits but leaves ordinary city timings unchanged',()=>{
 assert.equal(meleeConfigForScene(2,false),MELEE_CFG);assert.equal(meleeConfigForScene(9,false),BOSS_MELEE_CFG);
 const m=createMeleeState();setMeleeConfig(m,BOSS_MELEE_CFG);let t=0,n=0;
 while(t<1.08){
  if(m.phase==='idle'){assert.ok(beginCharge(m,true));releaseCharge(m);}
  if(stepMelee(m,.02).enterActive)n++;t+=.02;
 }
 assert.ok(n>=2);
 assert.ok(playerCombatPace('recovery',true,true)>playerCombatPace('recovery',true));
 assert.equal(MELEE_CFG.quick.windup,.22);
});
test('timed boss roll spends stamina, can evade only committed middle and leaves a vulnerable launch/landing',()=>{
 const m=createMeleeState();setMeleeConfig(m,BOSS_MELEE_CFG);
 assert.ok(beginDefensiveRoll(m));assert.equal(m.stamina,.77);stepMelee(m,.48,{rolling:true});assert.equal(m.stamina,.77);
 assert.equal(rollEvadesAt(0,BOSS_MELEE_CFG.rollDuration,.02),false);
 assert.equal(rollEvadesAt(0,BOSS_MELEE_CFG.rollDuration,.22),true);
 assert.equal(rollEvadesAt(0,BOSS_MELEE_CFG.rollDuration,.44),false);
 assert.ok(BOSS_MELEE_CFG.rollSpeed*BOSS_MELEE_CFG.rollDuration>=3.2);
 assert.ok(BOSS_MELEE_CFG.rollSpeed*BOSS_MELEE_CFG.rollDuration<=3.6);
 assert.equal(meleeVisualAge(BOSS_MELEE_CFG.quick.windup,BOSS_MELEE_CFG.quick,MELEE_CFG.quick),MELEE_CFG.quick.windup);
});

test('boss-only final-roll quick input queues one paid strike, never during invulnerability or after cancelled roll',async()=>{
 const {queueRollStrike,consumeRollStrike,clearRollStrike}=await import('../src/station/combat_melee.js');
 const m=createMeleeState();setMeleeConfig(m,BOSS_MELEE_CFG);
 assert.ok(beginDefensiveRoll(m));
 assert.equal(queueRollStrike(m,{boss:false,clock:.36,rollUntil:.48}),false);
 assert.equal(queueRollStrike(m,{boss:true,clock:.10,rollUntil:.48}),false);
 assert.ok(queueRollStrike(m,{boss:true,clock:.35,rollUntil:.48}));
 assert.equal(queueRollStrike(m,{boss:true,clock:.37,rollUntil:.48}),false);
 assert.equal(consumeRollStrike(m,{boss:true,clock:.38,rollUntil:.48,armed:true}),null);
 assert.equal(m.phase,'idle');
 const q=consumeRollStrike(m,{boss:true,clock:.49,rollUntil:.48,armed:true});
 assert.equal(q.tier,'quick');assert.equal(m.phase,'windup');assert.ok(Math.abs(m.stamina-(1-BOSS_MELEE_CFG.rollCost-BOSS_MELEE_CFG.quick.staminaCost))<1e-9);
 assert.equal(consumeRollStrike(m,{boss:true,clock:.51,rollUntil:.48,armed:true}),null);
 const n=createMeleeState();setMeleeConfig(n,BOSS_MELEE_CFG);
 assert.ok(queueRollStrike(n,{boss:true,clock:.35,rollUntil:.48}));
 assert.equal(consumeRollStrike(n,{boss:true,clock:.49,rollUntil:.48,blocked:true}),null);assert.equal(n.rollStrikeEnd,null);
 assert.ok(queueRollStrike(n,{boss:true,clock:.35,rollUntil:.48}));clearRollStrike(n);
 assert.equal(consumeRollStrike(n,{boss:true,clock:.49,rollUntil:.48}),null);
});

test('scenic reveal fits Drifter on approach and arena edge in landscape and portrait, at both accessibility zooms',()=>{
 for(const aspect of [16/9,4/3,9/16,360/800])for(const zoom of [1,1.5]){
  for(const [x,z] of [[8000,8027],[8000,8010],[8000,8000],[8014,8000],[7985,8000]]){
   const p={x,z},shot=secretCameraShot(p,null,{aspect,zoom});
   assert.equal(shot.yaw,SECRET_CAMERA_YAW);
   assert.equal(shot.elevation,SECRET_REVEAL_ELEV);
   for(const y of [0,2.4]){
    const v=project(shot,aspect,{...p,y});
    assert.ok(Math.abs(v.x)<.9&&Math.abs(v.y)<.9,`player clipped: ${aspect} ${zoom} ${v.x} ${v.y}`);
   }
  }
 }
});
test('omen eases upward without tracking dormant boss; retreat restores reveal while controls stay fixed',()=>{
 let shot=secretCameraShot(p,null,{aspect:16/9,dt:1/60});
 const first=shot.elevation,far={...boss,x:8099,z:8004,visible:false,stage:'omen'};
 for(let i=0;i<=144;i++){
  const next=secretCameraShot(p,{...far,progress:i/144},{previous:shot,dt:1/60});
  assert.ok(next.elevation>=shot.elevation-1e-8);
  assert.ok(next.elevation-shot.elevation<.028); // no abrupt framing tilt
  assert.ok(Math.abs(next.x-p.x)<1e-8);
  assert.equal(next.yaw,SECRET_CAMERA_YAW);
  shot=next;
 }
 assert.ok(shot.elevation>first+.16&&shot.elevation<=SECRET_CAMERA_ELEV);
 const duel=secretCameraShot(p,boss,{previous:shot,dt:1/60});
 for(let i=0;i<180;i++)shot=secretCameraShot(p,null,{previous:i?shot:duel,dt:1/60});
 assert.ok(Math.abs(shot.elevation-SECRET_REVEAL_ELEV)<1e-5);
 assert.ok(Math.abs(shot.z-(p.z-7.5))<1e-3);
 const reduced=secretCameraShot(p,far,{previous:shot,dt:1/60,calm:true});
 assert.equal(reduced.elevation,SECRET_CAMERA_ELEV);
 const calmRetreat=secretCameraShot(p,null,{previous:reduced,dt:1/60,calm:true});
 assert.equal(calmRetreat.elevation,SECRET_REVEAL_ELEV);
});

test('worst 360×800 portrait lunge sample keeps boss silhouette in view at 150% zoom',()=>{
 const p={x:7984.874206827606,z:7994.783642946848};
 const b={x:8002.018792630277,z:7985.136471606111,y:0,phase:1,stage:'combat',visible:true};
 const aspect=.45,shot=secretCameraShot(p,b,{aspect,zoom:1.5});
 assert.ok(shot.halfHeight>24&&shot.halfHeight<=38);
 const f=secretBodyFrame(b.phase);
 for(const x of [b.x-f.radius,b.x+f.radius])for(const y of [0,f.height]){
  const v=project(shot,aspect,{x,y,z:b.z});assert.ok(Math.abs(v.x)<1&&Math.abs(v.y)<1,`boss silhouette clipped: ${v.x}, ${v.y}`);
 }
});
test('defeated disk keeps visible reward framing but scenic tilt returns down approach corridor',()=>{
 const defeated={...boss,stage:'defeated',visible:false,center:{x:8000,z:8000}};
 const disk=secretCameraShot({x:8014,z:8004},defeated);
 assert.equal(disk.elevation,SECRET_CAMERA_ELEV);
 const retreat=secretCameraShot({x:8000,z:8027},defeated);
 assert.equal(retreat.elevation,SECRET_REVEAL_ELEV);
 const mid=secretCameraShot({x:8000,z:8019.5},defeated);
 assert.ok(mid.elevation>SECRET_REVEAL_ELEV&&mid.elevation<SECRET_CAMERA_ELEV);
});

test('larger silhouette fits the actual close-combat geometry on eight approach headings and accessible viewports',()=>{
 assert.equal(SECRET_BOSS_SCALE,1.32);
 assert.ok(Math.abs(SECRET_TORSO_RADIUS-(SECRET_BOSS_CFG.bodyRadius+.4+.11))<1e-10);
 const views=[[960,540],[800,600],[390,844],[360,800],[320,568]],arena={center:{x:8000,z:8000},radius:17,col:clampArenaWorld};
 let minDrifter=Infinity,checks=0;
 for(const [width,height] of views)for(const zoom of [1,1.5])for(let i=0;i<8;i++){
  const t=i*Math.PI/4,bx=8000+14.5*Math.cos(t),bz=8000+14.5*Math.sin(t);
  for(const distance of [1.8,4.5,7.5,10])for(const phase of [1,2,3]){
   const b={...boss,x:bx,z:bz,phase,faceAngle:t};
   const p={x:bx-Math.cos(t)*distance,z:bz-Math.sin(t)*distance};clampArenaWorld(p,.4);
   const shot=secretCameraShot(p,b,{aspect:width/height,zoom,arena}),f=secretBodyFrame(phase);
   assert.equal(shot.yaw,SECRET_CAMERA_YAW);
   for(const y of [0,f.height])for(let j=0;j<8;j++){
    const a=j*Math.PI/4,v=project(shot,width/height,{x:bx+Math.cos(a)*f.radius,y,z:bz+Math.sin(a)*f.radius});
    assert.ok(Math.abs(v.x)<.96&&Math.abs(v.y)<.96,`scaled body crop: ${width} ${phase} ${i} ${distance} ${v.x},${v.y}`);
   }
   const low=project(shot,width/height,{...p,y:0}),high=project(shot,width/height,{...p,y:2.4});
   assert.ok(Math.abs(low.x)<.92&&Math.abs(low.y)<.92&&Math.abs(high.y)<.92);
   minDrifter=Math.min(minDrifter,Math.abs(high.y-low.y)*height/2);checks++;
  }
 }
 // Actual near engagement, not the remote opposite edges during retreat.
 assert.ok(minDrifter>=38,`ordinary actor readability ${minDrifter}px`);
 console.log({largeActorChecks:checks,minDrifterPx:minDrifter});
});

test('articulated active attack contact and local hazard edges remain in frame as combat widens on the tell',()=>{
 const arena={center:{x:8000,z:8000},radius:17,col:clampArenaWorld},views=[[960,540],[390,844],[320,568]];
 let count=0,maxOnset=0,localWarnings=0,warningCrop=0,framesAllWarningsCropped=0,safeFrames=0,safeFramesMissing=0;
 for(const [w,h] of views)for(const zoom of [1,1.5])for(let i=0;i<8;i++){
  const theta=i*Math.PI/4,x=8000+8*Math.sin(theta),z=8000+8*Math.cos(theta);
  const p={x:x-Math.sin(theta)*4.5,z:z-Math.cos(theta)*4.5},angle=theta+Math.PI;
  for(const kind of ['sweep','lunge','ground-pound','root-ring','false-lane','phantom-leap','fold-sweep']){
   const shape=kind.includes('sweep')?'sector':kind.includes('lane')||kind==='lunge'?'line':kind==='phantom-leap'?'circle':'wave';
   const a={kind,shape,x,z,tx:x+Math.sin(angle)*5.2,tz:z+Math.cos(angle)*5.2,angle,scale:SECRET_BOSS_SCALE,
    physical:true,side:i%2?1:-1,radius:6.2,width:2.66,inner:3.55,waveHalfWidth:.5,halfAngle:1.66,arcHalfAngle:1.06,sweepStart:3.5,sweepReach:3.85,
    laneStartPad:1.79,laneEndPad:3.91,gap:angle+1.3,gapHalfAngle:kind==='root-ring'?.78:0,landingRadius:2.7,flightFraction:.78};
   let prev=secretCameraShot(p,{...boss,x,z,phase:kind==='root-ring'?2:1,mode:'idle'},{aspect:w/h,zoom,arena});
   for(let k=0;k<72;k++)prev=secretCameraShot(p,{...boss,x,z,phase:1,mode:'tell',attack:a,progress:k/72},{aspect:w/h,zoom,arena,previous:prev,dt:1/60});
   for(const u of [0,.25,.5,.75,1]){
    const c=phaseOneContactPose(a,u);assert.ok(c);
    const b={...boss,x:c.root.x,z:c.root.z,y:c.leap?.height||0,phase:kind==='root-ring'?2:1,mode:'active',attack:a,progress:u};
    const shot=secretCameraShot(p,b,{aspect:w/h,zoom,arena,previous:prev,dt:1/60});
    if(u===0)maxOnset=Math.max(maxOnset,shot.halfHeight/prev.halfHeight);
    for(const arm of c.arms||[])for(const q of [arm.elbow,arm.wrist]){
     const wx=c.root.x+c.scale*(Math.cos(angle)*q.x+Math.sin(angle)*q.z),wz=c.root.z+c.scale*(-Math.sin(angle)*q.x+Math.cos(angle)*q.z);
     const v=project(shot,w/h,{x:wx,y:q.y*c.scale+(b.y||0),z:wz});
     assert.ok(Math.abs(v.x)<.97&&Math.abs(v.y)<.97,`active limb crop: ${kind} ${i} ${u}`);
    }
    const v=project(shot,w/h,{...p,y:1.2});
    assert.ok(Math.abs(v.x)<.91&&Math.abs(v.y)<.91);
    let local=0,cropped=0,available=0,visible=0;
    for(const q0 of secretCameraHazardPoints(a)){
     const q=clampArenaWorld({...q0},.4);
     if(Math.hypot(q.x-p.x,q.z-p.z)>5.8)continue;
     const v=project(shot,w/h,{...q,y:.12});local++;if(Math.abs(v.x)>1||Math.abs(v.y)>1)cropped++;
    }
    localWarnings+=local;warningCrop+=cropped;if(local&&local===cropped)framesAllWarningsCropped++;
    for(let j=0;j<8;j++){
     const ang=j*Math.PI/4,q={x:p.x+Math.cos(ang)*3,z:p.z+Math.sin(ang)*3},old={...q};clampArenaWorld(q,.4);
     if(Math.hypot(q.x-old.x,q.z-old.z)>.05||secretPhysicalDistance(a,u,q)<=0)continue;
     available++;const v=project(shot,w/h,{...q,y:.12});if(Math.abs(v.x)<1&&Math.abs(v.y)<1)visible++;
    }
    if(available){safeFrames++;if(!visible)safeFramesMissing++;}
    count++;prev=shot;
   }
   assert.ok(secretCameraHazardPoints(a).length>0);
  }
 }
 assert.ok(maxOnset<1.28,`tell failed to preframe committed motion: ${maxOnset}`);
 assert.equal(framesAllWarningsCropped,0);
 assert.equal(safeFramesMissing,0,'at least one local physically clear point should be visible if available');
 console.log({largeAttackFrames:count,maxInstantActiveWiden:maxOnset,localWarningCrop:warningCrop,localWarnings,safeSpatialFrames:safeFrames,safeSpatialFramesMissing:safeFramesMissing});
});

test('larger grounded torso preserves local tangential escape for every dry rim heading without teleport',()=>{
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4,x=8000+Math.cos(a)*SECRET_BOSS_CFG.radius,z=8000+Math.sin(a)*SECRET_BOSS_CFG.radius;
  const b={...boss,x,z},p={x:x+Math.cos(a)*.4,z:z+Math.sin(a)*.4};
  for(let n=0;n<8;n++){
   const prev={...p};separateSecretBody(p,b,{clampWorld:clampArenaWorld,before:prev});
   assert.ok(Math.hypot(p.x-prev.x,p.z-prev.z)<=1.051);
   const c={...p};clampArenaWorld(c,.4);assert.ok(Math.hypot(c.x-p.x,c.z-p.z)<.002);
  }
  assert.ok(Math.hypot(p.x-x,p.z-z)>SECRET_TORSO_RADIUS-.05,'larger body must not trap the player against dry rim');
 }
});

test('actual scaled visible creature mesh fits the combat projection across eight headings, including airborne phase III',()=>{
 const model=createSecretCreature(T,{scale:SECRET_BOSS_SCALE,arena:{elev:()=>0}}),cam=new T.OrthographicCamera(-1,1,1,-1,.1,400),v=new T.Vector3();
 let checks=0,clip=0,worst=0;
 try{
  for(const kind of ['sweep','lunge','ground-pound','root-ring','false-lane','phantom-leap','fold-sweep'])for(let i=0;i<8;i++){
   const theta=i*Math.PI/4,x=8000+8*Math.sin(theta),z=8000+8*Math.cos(theta),p={x:x-Math.sin(theta)*4.5,z:z-Math.cos(theta)*4.5},angle=theta+Math.PI;
   const shape=kind.includes('sweep')?'sector':kind.includes('lane')||kind==='lunge'?'line':kind==='phantom-leap'?'circle':'wave';
   const a={kind,shape,x,z,tx:x+Math.sin(angle)*5.2,tz:z+Math.cos(angle)*5.2,angle,scale:SECRET_BOSS_SCALE,physical:true,side:i%2?1:-1,radius:6.2,width:2.66,inner:3.55,waveHalfWidth:.5,halfAngle:1.66,arcHalfAngle:1.06,sweepStart:3.5,sweepReach:3.85,laneStartPad:1.79,laneEndPad:3.91,gap:angle+1.3,gapHalfAngle:kind==='root-ring'?.78:0,landingRadius:2.7,flightFraction:.78};
   for(const u of [0,.25,.5,.75,1]){
    const c=phaseOneContactPose(a,u),s={...boss,x:c.root.x,z:c.root.z,y:c.leap?.height||0,phase:kind==='root-ring'||kind==='false-lane'?2:kind==='phantom-leap'||kind==='fold-sweep'?3:1,mode:'active',attack:a,progress:u,faceAngle:angle};
    model.update(secretCreaturePose(s,{time:1+u,moving:false,elev:0}));model.group.updateMatrixWorld(true);
    const points=[];model.group.traverseVisible(o=>{
     if(!o.isMesh)return;const g=o.geometry;if(!g.boundingBox)g.computeBoundingBox();const bb=g.boundingBox;
     for(const x of [bb.min.x,bb.max.x])for(const y of [bb.min.y,bb.max.y])for(const z of [bb.min.z,bb.max.z])points.push(new T.Vector3(x,y,z).applyMatrix4(o.matrixWorld));
    });
    for(const aspect of [16/9,.45,320/568])for(const zoom of [1,1.5]){
     const sh=secretCameraShot(p,s,{aspect,zoom});cam.left=-sh.halfHeight*aspect;cam.right=sh.halfHeight*aspect;cam.top=sh.halfHeight;cam.bottom=-sh.halfHeight;
     cam.position.set(sh.position.x,sh.position.y,sh.position.z);cam.lookAt(sh.x,sh.y,sh.z);cam.updateProjectionMatrix();cam.updateMatrixWorld();
     let m=0;for(const q of points){v.copy(q).project(cam);m=Math.max(m,Math.abs(v.x),Math.abs(v.y));}
     checks++;if(m>1)clip++;worst=Math.max(worst,m);
    }
   }
  }
  assert.equal(clip,0,'actual visible mesh bounds should not leave the combat frame');
  console.log({actualRigProjectionChecks:checks,actualRigCrop:clip,worstNdc:worst});
 }finally{model.dispose();}
});
