import test from 'node:test';
import assert from 'node:assert/strict';
import {SECRET_BOSS_CFG} from '../src/station/secret_boss_fsm.js';
import {createSecretRuntime,secretCreaturePose,secretHealthSegments,secretBossStatus,secretLandingPoint,secretBossDamage} from '../src/station/secret_runtime.js';
const box={center:{x:8000,z:8000},radius:17,trigger:{x:8000,z:8010},retreat:{x:8000,z:8021},
  anchors:[{x:7990,z:8004},{x:8010,z:8004}],elev:()=>.1};
function run({ko=false,armed=true}={}){
 const events=[],threat=[],thirdPhase=[],poses=[],toasts=[],hits=[],scene=[],effects=[],P={x:8000,z:8027};
 let defeated=0,retries=0,clock=0;
 const rt=createSecretRuntime({
  arena:{...box,setThreat:n=>threat.push(n),setPhase3:(n,opts)=>thirdPhase.push([n,opts])},
  sc:{add:o=>scene.push(o),remove:o=>scene.splice(scene.indexOf(o),1)},
  makeCreature:()=>({group:{visible:true},update:p=>poses.push(p),dispose(){}}),
  makeVfx:()=>({setVisible:v=>effects.push(v),event:e=>events.push(e),update(){},dispose(){}}),
  toast:t=>toasts.push(t),onPlayerHit:d=>(hits.push(d),ko),onDefeat:()=>defeated++,onRetry:()=>retries++,
  document:null,
 });
 const step=(dt=.05,ctx={})=>{clock+=dt;rt.update(dt,{P,clock,hasCrowbar:armed,...ctx})};
 const advance=(sec,ctx={})=>{for(let t=0;t<sec-1e-6;t+=.05)step(.05,ctx)};
 const begin=()=>{rt.setVisible(true);rt.reset({defeated:false});P.z=8010;advance(SECRET_BOSS_CFG.omen+.05);P.x+=3.4;advance(SECRET_BOSS_CFG.fall+.05)};
 return {rt,events,threat,thirdPhase,poses,toasts,hits,scene,effects,P,step,advance,begin,
  get defeated(){return defeated},get retries(){return retries}};
}
test('three health segments drain from first to third; hud uses no ominous hints in scenic entry',()=>{
 assert.deepEqual(secretHealthSegments(12,12),[1,1,1]);
 assert.deepEqual(secretHealthSegments(10,12),[.5,1,1]);
 assert.deepEqual(secretHealthSegments(4,12),[0,0,1]);
 assert.equal(secretBossStatus({stage:'scenic'},false),'');
});
test('lazy entry emerges from the real pond and leaps toward locked player position; stepping away avoids contact',()=>{
 const r=run();assert.equal(r.rt.active,false);assert.equal(r.scene[0].visible,false);
 r.rt.setVisible(true);r.advance(1);
 assert.equal(r.rt.state.stage,'scenic');assert.deepEqual(r.rt.objects,[]);assert.equal(r.events.length,0);
 r.P.z=8010;r.advance(1.4);
 const pond=r.rt.state.pond.water;
 assert.equal(r.rt.state.stage,'omen');assert.ok(r.events.some(e=>e.type==='pond-emerge'));
 assert.equal(r.rt.state.x,pond.x);assert.equal(r.rt.state.z,pond.z);
 r.advance(SECRET_BOSS_CFG.omen-1.4+.25);assert.equal(r.rt.state.stage,'fall');
 assert.ok(r.poses.at(-1).y>1);
 assert.equal(r.poses.at(-1).action,'leap');
 const a={...r.rt.state.introLeap};assert.ok(Math.hypot(a.tx-r.P.x,a.tz-r.P.z)<.01);
 assert.ok(Math.hypot(r.rt.state.x-a.x,r.rt.state.z-a.z)>0);
 r.P.x+=3.4;r.advance(SECRET_BOSS_CFG.fall);
 assert.equal(r.rt.state.stage,'combat');
 assert.ok(r.events.some(e=>e.type==='land'&&e.harmless));
 assert.equal(r.hits.length,0);assert.ok(r.toasts.includes('What…?'));
});
test('standing at the committed landing receives exactly one physical intro wound',()=>{
 const r=run();r.rt.setVisible(true);r.P.z=8010;r.advance(SECRET_BOSS_CFG.omen+SECRET_BOSS_CFG.fall+.05);
 assert.ok(r.events.some(e=>e.type==='land'&&e.hit&&!e.harmless));
 assert.deepEqual(r.hits,[secretBossDamage({type:'hurt',phase:1,attack:{kind:'pond-leap'}})]);
});
test('pause freezes simulation and preserves visible pose without training new dodge',()=>{
 const r=run();r.begin();
 const state=JSON.stringify(r.rt.state);r.advance(2,{paused:true,rolling:true,reducedMotion:true});
 assert.equal(JSON.stringify(r.rt.state),state);
 assert.equal(r.poses.at(-1).reducedMotion,true);
 assert.deepEqual(r.rt.objects,[]);
});
test('completed dodge history uses actual displacement and ending time; canceled roll ignored',()=>{
 const r=run();r.begin();
 Object.assign(r.P,{rollDx:1,rollDz:0,rollStart:2,rollUntil:4.1});
 r.step(.05,{rolling:true});r.P.x+=1;r.step(.15,{rolling:true});
 r.step(.3,{rolling:false});assert.equal(r.rt.state.dodges.length,1);
 Object.assign(r.P,{rollDx:0,rollDz:1,rollUntil:9});
 r.step(.05,{rolling:true});r.P.z+=.5;r.step(.1,{rolling:false});
 assert.equal(r.rt.state.dodges.length,1);
});
test('anchor only exposed in valid recovery and cannot be used from stale target or twice',()=>{
 const r=run({armed:false});r.begin();
 const s=r.rt.state,a=s.anchors[0];Object.assign(s,{x:a.x+1,z:a.z,mode:'recovery',vulnerable:true,spent:false,modeT:0,recoverFor:2});
 Object.assign(r.P,a);r.step(.01);
 assert.equal(r.rt.objects.length,1);const q=r.rt.objects[0];assert.equal(q.t,'x');
 r.P.x+=3;assert.equal(q.fn(),false);assert.equal(s.health,s.maxHealth);
 r.P.x-=3;assert.equal(q.fn(),true);assert.equal(s.health,s.maxHealth-SECRET_BOSS_CFG.anchorDamage);assert.equal(q.fn(),false);
 assert.deepEqual(r.rt.objects,[]);
});
test('real swing applies proper facing/reach, phase transition event only once',()=>{
 const r=run();r.begin();const s=r.rt.state;
 Object.assign(s,{x:r.P.x,z:r.P.z-2,vulnerable:true,spent:false,health:SECRET_BOSS_CFG.phaseThresholds[0]+2,mode:'recovery'});
 Object.assign(r.P,{hx:0,hz:1});
 assert.equal(r.rt.onPlayerSwing({P:r.P,tier:'heavy',hasCrowbar:true}),null);
 r.P.hz=-1;
 const hit=r.rt.onPlayerSwing({P:r.P,tier:'heavy',hasCrowbar:true});assert.ok(hit.hit);
 assert.equal(s.health,SECRET_BOSS_CFG.phaseThresholds[0]);assert.equal(s.phase,2);assert.equal(s.stage,'transition');
 assert.equal(r.events.filter(e=>e.type==='phase').length,1);
 r.advance(2.5);assert.equal(r.events.filter(e=>e.type==='phase').length,1);
});
test('defeat durable callback once, reset defeated leaves no stage, no stray HUD or actor',()=>{
 const r=run();r.begin();const s=r.rt.state;
 Object.assign(s,{phase:3,health:1,x:r.P.x,z:r.P.z-2,vulnerable:true,spent:false,mode:'recovery'});
 Object.assign(r.P,{hx:0,hz:-1});
 assert.ok(r.rt.onPlayerSwing({P:r.P,tier:'quick',hasCrowbar:true}).hit);
 assert.equal(r.defeated,1);assert.equal(r.rt.state.stage,'victory');
 r.advance(4);assert.equal(r.defeated,1);assert.equal(r.rt.state.stage,'defeated');
 r.rt.setVisible(false);assert.equal(r.scene[0].visible,false);
 r.rt.reset({defeated:true});r.rt.setVisible(true);r.advance(6);
 assert.equal(r.rt.active,false);assert.equal(r.defeated,1);assert.equal(r.threat.at(-1),0);
 r.rt.dispose();assert.equal(r.scene.length,0);
});
test('exact damage event invokes KO reset and one retry, no poisoned old frame',()=>{
 const r=run({ko:true});r.begin();const s=r.rt.state;
 Object.assign(r.P,{x:8000,z:8003.8});r.step(0);
 Object.assign(s,{x:8000,z:8000,stage:'combat',mode:'active',modeT:.12,progress:.43,contactResolved:false,
 attack:{shape:'sector',kind:'sweep',physical:true,x:8000,z:8000,angle:0,radius:5.43,halfAngle:1.62,arcHalfAngle:1.15,side:1,active:.28,recovery:2,id:999}});
 r.step(.04);
 assert.deepEqual(r.hits,[15]);assert.equal(r.retries,1);assert.equal(s.stage,'scenic');
 assert.equal(r.scene[0].visible,false);assert.equal(r.threat.at(-1),0);
});
test('retreat crossing aborts solely local phase, leaves entry retry possible',()=>{
 const r=run();r.begin();r.P.z=8022;r.step(.05);
 assert.equal(r.rt.state.stage,'scenic');assert.equal(r.rt.active,false);assert.equal(r.threat.at(-1),0);
 r.P.z=8010;r.advance(4);assert.equal(r.rt.state.stage,'combat');
});
test('model phase interpolation signal and true leap / landing poses',()=>{
 const base={x:1,z:2,y:3,phase:3,visible:true,faceAngle:1,progress:.4};
 let p=secretCreaturePose({...base,stage:'transition'},{elev:.1});assert.equal(p.transition,true);assert.equal(p.action,'stagger');
 p=secretCreaturePose({...base,stage:'combat',mode:'active',attack:{kind:'phantom-leap'}});
 assert.equal(p.action,'leap');assert.equal(p.y,3);
 p=secretCreaturePose({...base,stage:'combat',mode:'recovery'},{landTime:.25});assert.equal(p.action,'land');
});

test('entry point landing commitment respects arena radius and is not retargeted',()=>{
 for(const p of [{x:8000,z:8010},{x:7992,z:8007},{x:8000,z:8000}]){
  const q=secretLandingPoint(box.center,p);
  assert.ok(Math.hypot(q.x-p.x,q.z-p.z)<=4.5*1.32+.001);
  assert.ok(Math.hypot(q.x-8000,q.z-8000)<=15);
 }
 const r=run();r.rt.setVisible(true);r.P.z=8010;r.advance(SECRET_BOSS_CFG.omen+.05);
 const a={...r.rt.state.introLeap};r.P.x+=3.4;r.advance(SECRET_BOSS_CFG.fall);
 assert.ok(Math.hypot(r.rt.state.x-a.tx,r.rt.state.z-a.tz)<.01);
 assert.equal(r.rt.state.introLeap.tx,a.tx);assert.equal(r.rt.state.introLeap.tz,a.tz);
});
test('production creature and VFX factory integrate with native three scene headlessly',async()=>{
 const T=await import('../lib/three-r187/build/three.module.js');const sc=new T.Scene();
 const rt=createSecretRuntime({T,sc,arena:{...box,setThreat(){}},document:null});
 assert.equal(sc.children.length,2);assert.ok(sc.children.every(c=>!c.visible));
 rt.setVisible(true);rt.reset({defeated:false});
 const P={x:8000,z:8010};for(let i=0;i<220;i++)rt.update(.05,{P,clock:i*.05,hasCrowbar:true});
 assert.equal(rt.state.stage,'combat');assert.ok(sc.children[0].visible);
 const state=rt.state,pose=secretCreaturePose(state);assert.ok(Number.isFinite(pose.x)&&Number.isFinite(pose.y));
 rt.setVisible(false);assert.ok(sc.children.every(c=>!c.visible));
 rt.dispose();assert.equal(sc.children.length,0);
});

test('encounter wounds have meaningful, distinct HP costs with no extra contact events',()=>{
 assert.equal(secretBossDamage({type:'hurt',phase:1,attack:{kind:'sweep'}}),15);
 assert.equal(secretBossDamage({type:'hurt',phase:2,attack:{kind:'false-lane'}}),20);
 assert.equal(secretBossDamage({type:'hurt',phase:3,attack:{kind:'phantom-leap'}}),25);
 assert.equal(secretBossDamage({type:'land'}),0);
 assert.deepEqual(secretHealthSegments(13,18,[13,7,0]),[0,1,1]);
 assert.deepEqual(secretHealthSegments(7,18,[13,7,0]),[0,0,1]);
});
test('lingering impact effect does not restart another swing in recovery',()=>{
 const state={stage:'combat',mode:'recovery',phase:1,progress:.10,x:0,z:0,attack:{kind:'sweep'},visible:true};
 const pose=secretCreaturePose(state,{impactTime:.15});assert.equal(pose.action,'recover');assert.equal(pose.progress,.10);
});

test('final-phase atmosphere ramps, stays local, freezes while paused, and clears on hide',()=>{
 const r=run();r.begin();assert.equal(r.thirdPhase.at(-1)[0],0);
 Object.assign(r.rt.state,{phase:3,stage:'transition',progress:.3,red:1});
 r.step(.1,{paused:true,calm:true});assert.equal(r.thirdPhase.at(-1)[0],.3);assert.equal(r.thirdPhase.at(-1)[1].calm,true);
 const t=r.thirdPhase.at(-1)[1].time;r.step(.1,{paused:true});assert.equal(r.thirdPhase.at(-1)[1].time,t);
 Object.assign(r.rt.state,{stage:'combat',red:1});r.step(0,{paused:true});assert.equal(r.thirdPhase.at(-1)[0],1);
 Object.assign(r.rt.state,{stage:'victory',red:.4});r.step(0,{paused:true});assert.equal(r.thirdPhase.at(-1)[0],.4);
 r.rt.setVisible(false);assert.equal(r.thirdPhase.at(-1)[0],0);r.rt.dispose();
});

test('combo link, safe roll counter, and reposition expose distinct pose/status without replay',()=>{
 const a={id:7,kind:'fold-sweep',shape:'sector',radius:5,halfAngle:1.4,side:-1};
 const base={stage:'combat',phase:3,x:1,z:2,y:0,visible:true,attack:a,faceAngle:.8,progress:.25};
 let pose=secretCreaturePose({...base,mode:'recovery',link:true});
 assert.equal(pose.action,'chain');assert.equal(pose.side,-1);assert.equal(pose.attackRadius,5);
 assert.equal(secretBossStatus({...base,mode:'recovery',link:true,vulnerable:false},true),'Its body draws back.');
 assert.equal(secretBossStatus({...base,mode:'recovery',link:true,vulnerable:true,rollCounterOpening:true},true),'Its body draws back.');
 pose=secretCreaturePose({...base,mode:'reposition'},{moving:true,motionX:-.1,motionZ:.14});
 assert.equal(pose.action,'reposition');assert.equal(pose.motionX,-.1);
});

test('spoken creature cues describe the observed pose without exposing tactics or future state',()=>{
 const base={stage:'combat',phase:2,mode:'tell',progress:.5,attack:{kind:'lunge'}};
 assert.equal(secretBossStatus(base),'Claws coil by its shoulders.');
 assert.equal(secretBossStatus({...base,mode:'feint',attack:{kind:'false-lane'}}),secretBossStatus(base));
 assert.equal(secretBossStatus({...base,progress:0}),'');
 assert.equal(secretBossStatus({...base,mode:'idle'}),'');
 assert.equal(secretBossStatus({...base,mode:'recovery',link:true,vulnerable:true,rollCounterOpening:true},false),secretBossStatus({...base,mode:'recovery'},true));
 assert.equal(secretBossStatus({...base,stage:'transition'}),'Its shape changes.');
});

test('actual pond channel releases five testable parasites, pause freezes, physical swing removes one and reset clears',()=>{
 const r=run();r.begin();const s=r.rt.state;
 const bank=s.pond.bank;
 Object.assign(s,{stage:'combat',mode:'pond-drink',modeT:0,progress:0,phase:2,health:18,x:bank.x,z:bank.z,faceAngle:Math.atan2(s.pond.water.x-bank.x,s.pond.water.z-bank.z),vulnerable:true,spent:false,pondChannel:{released:false,bank:{...bank}}});
 s.pondAttempts[1]=true;r.P.x=s.center.x;r.P.z=s.center.z+7;
 r.advance(2.45);
 assert.equal(r.events.filter(e=>e.type==='parasite-release').length,1);
 assert.equal(r.rt.parasiteState.alive+r.rt.parasiteState.pending,5);
 assert.equal(s.health,20);
 const held=JSON.stringify(r.rt.parasiteState);r.advance(.5,{paused:true});assert.equal(JSON.stringify(r.rt.parasiteState),held);
 r.advance(.65);
 const small=r.rt.parasiteState.members.find(m=>m.mode!=='emerge');assert.ok(small);
 Object.assign(r.P,{x:small.x,z:small.z+.8,hx:0,hz:-1});r.step(0);
 let hit;
 for(let i=0;i<4;i++){
   const target=r.rt.parasiteState.members.find(m=>m.id===small.id);assert.ok(target);
   Object.assign(r.P,{x:target.x,z:target.z+.8,hx:0,hz:-1});
   hit=r.rt.onPlayerSwing({P:r.P,tier:'heavy',hasCrowbar:true});
   assert.ok(hit?.hit);assert.equal(hit.event.type,'parasite-strike');assert.equal(hit.event.id,small.id);
   if(i===2){assert.equal(hit.event.staggered,true);assert.equal(hit.event.dead,false);}
   if(i<3){assert.equal(r.rt.parasiteState.alive+r.rt.parasiteState.pending,5);r.advance(.21,{evading:true});}
 }
 assert.equal(hit.event.dead,true);assert.equal(r.rt.parasiteState.alive+r.rt.parasiteState.pending,4);
 r.rt.reset({defeated:false});assert.equal(r.rt.parasiteState.alive+r.rt.parasiteState.pending,0);
 r.rt.dispose();
});

test('parasite toxin counts only confirmed HP wounds, pauses, respects reduced motion, and clears on reset',()=>{
 let bite,accepted=false;
 const P={x:8000,z:8008};const notices=[];
 const rt=createSecretRuntime({
  arena:{...box,setThreat(){},setPhase3(){}},sc:{add(){},remove(){}},
  makeCreature:()=>({group:{visible:false},update(){},dispose(){}}),
  makeVfx:()=>({setVisible(){},event(){},update(){},dispose(){}}),
  makeParasites:opts=>{
   bite=(kind='bite')=>opts.onPlayerHit(9,{kind,type:'parasite-hurt',point:{x:P.x,z:P.z-1}});
   return {state:{alive:0,pending:0},setVisible(){},release(){},update(){},clear(){},dispose(){}};
  },
  onPlayerHit:()=>accepted?'hit':false,toast:t=>notices.push(t),document:null
 });
 rt.setVisible(true);Object.assign(rt.state,{stage:'combat',mode:'idle',visible:true});
 // Rejected invulnerability contacts never accumulate poison.
 for(let i=0;i<5;i++)bite();
 assert.equal(rt.toxinState.stacks,0);
 accepted=true;for(let i=0;i<5;i++)bite('swipe');assert.equal(rt.toxinState.stacks,0);bite();bite();assert.equal(rt.toxinState.active,false);bite();
 assert.equal(rt.toxinState.active,true);assert.equal(rt.toxinState.stacks,3);
 assert.equal(notices.filter(t=>t.includes('those bites')).length,1);
 let clock=0;for(let i=0;i<20;i++){clock+=.05;rt.update(.05,{P,clock,calm:false});}
 const q=rt.toxinState;assert.ok(q.intensity>0);assert.ok(q.movementMul<1&&q.movementMul>=.85);
 rt.update(1,{P,clock,paused:true,calm:false});assert.equal(rt.toxinState.time,q.time);
 rt.update(0,{P,clock,calm:true});assert.equal(rt.toxinState.dizziness,0);assert.equal(rt.toxinState.intensity,q.intensity);
 rt.reset();assert.equal(rt.toxinState.active,false);assert.equal(rt.toxinState.movementMul,1);rt.dispose();
});
