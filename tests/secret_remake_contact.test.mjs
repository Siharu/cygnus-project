import test from 'node:test';import assert from 'node:assert/strict';import T from '../lib/three-r187/bootstrap.js';
import {createSecretGait} from '../src/station/secret_gait.js';import {createSecretCreature} from '../src/station/secret_creature_model.js';
import {createSecretVfx} from '../src/station/secret_vfx.js';import {createSecretRuntime} from '../src/station/secret_runtime.js';import {phaseOneContactPose} from '../src/station/secret_boss_fsm.js';import {createSecretFootDisturbance} from '../src/station/secret_foot_disturbance.js';
const slope=(x,z)=>.05*x+.02*z;
test('distance-driven gait keeps sole support fixed along slopes and pivots, and settles after stopping',()=>{
 const gait=createSecretGait();let last={},maxDrift=0,plantedSamples=0;
 for(let i=0;i<240;i++){
  const x=i*.022,z=i*.071,y=slope(x,z),heading=i<100?.32:.32+(i-100)*.008,all=gait.sample({x,z,y,elev:slope,heading});
  for(const [k,p] of Object.entries(all)){
   if(p.planted&&last[k]?.planted){maxDrift=Math.max(maxDrift,Math.hypot(p.worldX-last[k].worldX,p.worldZ-last[k].worldZ));plantedSamples++;}
   if(p.planted)assert.ok(Math.abs(y+p.y-(slope(p.worldX,p.worldZ)+(k.startsWith('hand')?1.04:.08)))<1e-9);
  }last=all;
 }
 assert.ok(plantedSamples>380);assert.ok(maxDrift<1e-8);
 for(let i=0;i<30;i++)last=gait.sample({x:239*.022,z:239*.071,y:slope(239*.022,239*.071),elev:slope,heading:.32+139*.008});
 assert.ok(Object.values(last).every(q=>q.planted));
});
test('turning in place takes real steps; paused pose remains still',()=>{
 const gait=createSecretGait();let old,moved=0;
 for(let i=0;i<120;i++){const p=gait.sample({x:0,z:0,heading:i*.009,elev:()=>0});if(old)for(const id in p)if(Math.hypot(old[id].worldX-p[id].worldX,old[id].worldZ-p[id].worldZ)>.0001)moved++;old=p;}
 assert.ok(moved>1);assert.deepEqual(gait.sample({x:0,z:0,heading:119*.009,paused:true,elev:()=>0}),old);
});
const sweep={id:1,physical:true,kind:'sweep',shape:'sector',x:0,z:0,angle:.3,side:1,radius:5.43,halfAngle:1.62,arcHalfAngle:1.15},charge={id:2,physical:true,kind:'lunge',shape:'line',x:0,z:0,tx:0,tz:4,angle:0,width:2.11,laneStartPad:1.45,laneEndPad:3.06},wave={id:3,physical:true,kind:'ground-pound',shape:'wave',x:0,z:0,angle:0,inner:2.7,radius:6,waveHalfWidth:.45};
test('actual rig wrists match shared physical contact active pose at sampled progress',()=>{
 const rig=createSecretCreature(T,{arena:{elev:()=>0}}),hands=rig.group.children.filter(x=>x.name==='Asymmetric hand');
 for(const a of [sweep,charge,wave])for(const u of [0,.12,.5,.86,1]){
  const p=phaseOneContactPose(a,u);rig.update({x:p.root.x,z:p.root.z,y:0,heading:a.angle,phase:1,visible:true,action:'strike',attackType:a.kind,attackData:a,progress:u,side:a.side});
  for(const arm of p.arms){const hand=hands[arm.side===-1?0:1];assert.ok(hand.position.distanceTo(new T.Vector3(arm.wrist.x,arm.wrist.y,arm.wrist.z))<1e-5);}
 }
 rig.dispose();
});
test('moving band matches exact shared physical wave radii and clears on exit',()=>{
 const sc=new T.Scene(),fx=createSecretVfx({T,sc,arena:{center:{x:0,z:0},elev:()=>0},sfx(){}});fx.setVisible(true);const f=fx.group.getObjectByName('physical moving contact front');
 for(const u of [0,.1,.6,1]){fx.update({x:0,z:0,phase:1,stage:'combat',mode:'active',progress:u,attack:wave,visible:true},.016,{calm:true});assert.ok(f.visible);const c=phaseOneContactPose(wave,u).wave,a=f.geometry.attributes.position;for(let i=0;i<f.geometry.drawRange.count;i++){const r=Math.hypot(a.getX(i),a.getZ(i));assert.ok(r>=c.inner-.0001&&r<=c.outer+.0001);}}
 fx.setVisible(false);assert.equal(f.visible,false);fx.dispose();
});
test('visible active claw projections agree with approximate physical capsule, fingertips stay above flat floor',()=>{
 const rig=createSecretCreature(T,{arena:{elev:()=>0}}),hands=rig.group.children.filter(x=>x.name==='Asymmetric hand'),point=new T.Vector3();
 const distance=(p,a,b)=>{const dx=b.x-a.x,dz=b.z-a.z,k=Math.min(1,Math.max(0,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz)));return Math.hypot(p.x-a.x-k*dx,p.z-a.z-k*dz);};
 for(const a of [{...sweep,angle:0},charge,wave]){
  let minY=Infinity,maxOverhang=0;for(let i=0;i<=60;i++){const u=i/60,c=phaseOneContactPose(a,u);rig.update({x:c.root.x,z:c.root.z,y:0,heading:0,phase:1,visible:true,action:'strike',attackType:a.kind,attackData:a,progress:u,side:a.side});
   for(const arm of c.arms)hands[arm.side===-1?0:1].traverse(o=>{if(!o.isMesh)return;const v=o.geometry.attributes.position;for(let j=0;j<v.count;j++){point.fromBufferAttribute(v,j).applyMatrix4(o.matrixWorld);minY=Math.min(minY,point.y);point.x-=c.root.x;point.z-=c.root.z;maxOverhang=Math.max(maxOverhang,distance(point,arm.elbow,arm.wrist)-arm.radius);}});
  }
  assert.ok(minY>=0,a.kind+' fingers below floor '+minY);if(a.kind!=='ground-pound')assert.ok(maxOverhang<=.12,a.kind+' overhang '+maxOverhang);
 }rig.dispose();
});
test('runtime applies real ground deformation only at authoritative landing and both pound hands',()=>{
 const calls=[],events=[],impacts=[],arena={center:{x:0,z:0},radius:15,anchors:[],trigger:{z:10},retreat:{z:20},elev:()=>0,fractureGround:e=>calls.push(e)};
 const rt=createSecretRuntime({T,sc:new T.Scene(),arena,document:null,onGroundImpact:e=>impacts.push(e),makeCreature:()=>({update(){}}),makeVfx:()=>({setVisible(){},update(){},event:e=>events.push(e)})});
 const p={x:0,z:6};rt.setVisible(true);let clock=0;const step=(paused=false)=>{clock+=1/60;rt.update(1/60,{P:p,clock,paused,hasCrowbar:true});};
 for(let i=0;i<242;i++)step();assert.equal(calls.filter(c=>c.kind==='landing').length,1);
 const s=rt.state;Object.assign(s,{stage:'combat',mode:'idle',modeT:.23,progress:0,attack:null,pattern:2,phase:1,x:0,z:0,faceAngle:0,observed:{x:0,z:3.5},observedAt:s.simTime});p.z=3.5;
 for(let i=0;i<170&&!calls.some(c=>c.kind==='pound');i++)step();const q=calls.filter(c=>c.kind==='pound');assert.equal(q.length,2);assert.ok(Math.hypot(q[0].x-q[1].x,q[0].z-q[1].z)>5);const n=calls.length;for(let i=0;i<20;i++)step(true);assert.equal(calls.length,n);assert.equal(events.filter(e=>e.type==='pound-land').length,1);assert.deepEqual(impacts.map(e=>e.kind),['landing','pound']);rt.dispose();
});
test('actual planted strokes leave limited terrain-conforming scuffs, no idle spam or pause drift',()=>{
 const g=new T.Group(),calls=[],a={elev:slope,groundRevision:0},soil=createSecretFootDisturbance(T,{group:g,arena:a,onPlant:p=>calls.push(p)}),mark=(x,planted)=>({'hand:1':{worldX:x,worldZ:1,heading:.4,planted}});
 soil.update(mark(0,true),.1);soil.update(mark(0,true),.1);assert.equal(soil.inspect().length,0);
 for(let i=1;i<=40;i++){soil.update(mark(i*.3,false),.05);soil.update(mark(i*.3,true),.05);}
 assert.equal(soil.inspect().length,24);assert.equal(calls.length,40);const arr=soil.mesh.geometry.attributes.position;
 for(let i=0;i<soil.mesh.geometry.drawRange.count;i++)assert.ok(Math.abs(arr.getY(i)-slope(arr.getX(i),arr.getZ(i))-.027)<.0001);
 const old=soil.inspect();soil.update(mark(99,true),.1,{paused:true});assert.deepEqual(soil.inspect(),old);soil.clear();assert.equal(soil.inspect().length,0);soil.dispose();
});
test('production scaled rig uses same local wrist and world contact scale in all physical limb families',()=>{
 const scale=1.32,rig=createSecretCreature(T,{scale,arena:{elev:()=>0}}),hands=rig.group.children.filter(q=>q.name==='Asymmetric hand'),q=new T.Vector3();
 for(const a of [{...sweep,scale,kind:'sweep'},{...sweep,scale,kind:'fold-sweep'},{...charge,scale,kind:'lunge'},{...charge,scale,kind:'false-lane'},{...wave,scale,kind:'ground-pound'},{...wave,scale,kind:'root-ring',gapHalfAngle:.72,gap:0}]){
  const phase=a.kind==='fold-sweep'?3:a.kind==='root-ring'||a.kind==='false-lane'?2:1;
  for(const u of [.02,.25,.5,.8,.98]){const c=phaseOneContactPose(a,u),heading=a.angle;rig.update({phase,x:c.root.x,z:c.root.z,y:0,heading,visible:true,action:'strike',attackData:a,attackType:a.kind,progress:u,side:a.side});
   for(const arm of c.arms){const h=hands[arm.side===-1?0:1];h.getWorldPosition(q);const cx=c.root.x+scale*(Math.cos(heading)*arm.wrist.x+Math.sin(heading)*arm.wrist.z),cz=c.root.z+scale*(-Math.sin(heading)*arm.wrist.x+Math.cos(heading)*arm.wrist.z);assert.ok(Math.hypot(q.x-cx,q.z-cz)<1e-5,a.kind);assert.ok(Math.abs(q.y-arm.wrist.y*scale)<1e-5);}
  }
 }rig.dispose();
});
test('production attack pattern forecast is never drawn by default; optional cue is active contact only',()=>{
 const sc=new T.Scene(),fx=createSecretVfx({T,sc,arena:{center:{x:0,z:0},elev:()=>0}});fx.setVisible(true);
 const fill=fx.group.getObjectByName('committed attack footprint'),band=fx.group.getObjectByName('physical moving contact front');
 const base={x:0,z:0,stage:'combat',phase:1,attack:{...sweep,scale:1.32},progress:.5,visible:true};
 fx.update({...base,mode:'tell'},.016);assert.equal(fill.visible,false);assert.equal(band.visible,false);
 fx.update({...base,mode:'tell'},.016,{combatCueContrast:true});assert.equal(fill.visible,false);assert.equal(band.visible,false);
 fx.update({...base,mode:'active'},.016);assert.equal(fill.visible,false);assert.equal(band.visible,false);
 fx.update({...base,mode:'active'},.016,{combatCueContrast:true});assert.equal(fill.visible,false);assert.equal(band.visible,true);
 fx.update({...base,mode:'active',attack:{...wave,scale:1.32}},.016);assert.equal(fill.visible,false);assert.equal(band.visible,true);
 fx.setVisible(false);fx.dispose();
});

test('actual trunk weight transfer stays phase-locked to landed travel at pursuit pace',()=>{
 const rig=createSecretCreature(T,{arena:{elev:()=>0}}),body=rig.group.getObjectByName('Articulated trunk'),gait=createSecretGait(),scale=rig.group.scale.x;
 for(const fps of [30,60,120]){
  rig.resetGait();gait.reset();
  for(let i=0;i<=fps;i++){
   const z=i*8/fps;
   gait.sample({z,x:0,dt:1/fps,scale});
   rig.update({x:0,z,y:0,heading:0,phase:1,time:100+i/fps,visible:true,action:'pursue',moving:true,motionZ:8,reducedMotion:true});
   assert.ok(Math.abs(body.rotation.y-.11*Math.sin(gait.stridePhase*2*Math.PI))<1e-8);
  }
  const phase=gait.stridePhase,rot=body.rotation.y;
  gait.sample({x:0,z:8,paused:true,scale});
  rig.update({x:0,z:8,y:0,heading:0,phase:1,time:105,visible:true,action:'pursue',moving:true,motionZ:8,reducedMotion:true,paused:true});
  assert.equal(gait.stridePhase,phase);assert.equal(body.rotation.y,rot);
 }
 rig.dispose();
});
