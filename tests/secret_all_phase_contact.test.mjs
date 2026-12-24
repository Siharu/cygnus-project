// Production geometry and direction regression. These are deterministic
// instrumented fixtures, not a human playtest or a visual approval.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createSecretBoss,stepSecretBoss,phaseOneContact,secretContactPose,secretPhysicalDistance,SECRET_BOSS_SCALE as S,SECRET_BOSS_CFG as C,bossAttackHits,strikeSecretBoss,recordSecretDodge,secretDodgeBias} from '../src/station/secret_boss_fsm.js';
const xy=(x,z)=>({x,z}),origin=xy(0,0);
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
const close=(x,y,t=1e-6)=>Math.abs(x-y)<=t;
const fixture=(phase,pattern=0)=>Object.assign(createSecretBoss({center:origin,spawn:origin,radius:15}),{stage:'combat',mode:'idle',modeT:.3,phase,pattern,visible:true,faceAngle:0});
function firstAttack(phase,pattern,p=xy(0,3)){
 const s=fixture(phase,pattern);
 for(let i=0;i<500;i++){
  const ev=stepSecretBoss(s,1/60,{player:p,previousPlayer:p});
  if(ev.some(e=>e.type==='tell'||e.type==='feint'))return s.attack;
 }
 assert.fail('no first attack');
}
test('all seven production families carry one central scale; contacts scale once, not player radius',()=>{
 assert.equal(S,1.32);assert.ok(close(C.bodyRadius,.85*S));
 const all=[firstAttack(1,0),firstAttack(1,1),firstAttack(1,2),firstAttack(2,0),firstAttack(2,1),firstAttack(3,0),firstAttack(3,1)];
 assert.deepEqual(new Set(all.map(a=>a.kind)),new Set(['sweep','lunge','ground-pound','root-ring','false-lane','phantom-leap','fold-sweep']));
 for(const a of all){assert.equal(a.physical,true);assert.equal(a.scale,S);const pose=secretContactPose(a,.5);assert.equal(pose.scale,S);}
 const a=all[0],pose=secretContactPose(a,.5),w=pose.arms[0].wrist;
 const point=xy(pose.root.x+Math.sin(a.angle)*w.z*S,pose.root.z+Math.cos(a.angle)*w.z*S);
 assert.ok(secretPhysicalDistance(a,.5,point)<0);
 // Same local point beyond the unscaled wrist is hit by scaled geometry, but
 // not when deliberately testing the legacy one-times fixture.
 assert.ok(secretPhysicalDistance({...a,scale:1},.5,point)>0);
});
test('false lane follows the scaled moving claws; fold sweep follows a real arc rather than a delayed sector',()=>{
 const l=firstAttack(2,1),f=firstAttack(3,1);
 const lp=secretContactPose(l,.5),fp=secretContactPose(f,.5);
 assert.equal(l.kind,'false-lane');assert.equal(f.kind,'fold-sweep');
 assert.ok(lp.root.z>l.z);assert.equal(lp.arms.length,2);
 assert.equal(fp.arms.length,1);assert.ok(close(fp.angle,f.angle));
 const old=xy(l.x,l.z+.3);
 assert.ok(phaseOneContact(l,0,.6,old,old)!==null);
 assert.equal(phaseOneContact(l,.9,1,old,old),null);
 const front=xy(f.x+Math.sin(f.angle)*3.6,f.z+Math.cos(f.angle)*3.6);
 assert.ok(phaseOneContact(f,0,1,front,front)!==null);
 assert.equal(phaseOneContact(f,.9,1,front,front),null);
});
test('root ring moves outward, keeps its fixed collision-free gap and uses no full static ring damage',()=>{
 const a=firstAttack(2,0),mid=(a.inner+a.radius)/2;
 const point=(ang,r)=>xy(a.x+Math.sin(ang)*r,a.z+Math.cos(ang)*r);
 const safe=point(a.gap,mid),unsafe=point(a.gap+Math.PI,mid);
 assert.equal(a.kind,'root-ring');assert.equal(bossAttackHits(a,safe),false);
 assert.equal(phaseOneContact(a,0,1,safe,safe),null);
 const hit=phaseOneContact(a,0,1,unsafe,unsafe);assert.ok(hit>.1&&hit<.9);
 assert.equal(phaseOneContact(a,.9,1,unsafe,unsafe),null);
 const pose=secretContactPose(a,.6);
 assert.equal(pose.wave.gap,a.gap);assert.equal(pose.wave.gapHalfAngle,a.gapHalfAngle);
});
test('leap is harmless while airborne and only contacts the shared landing shock and body; no early disk hit',()=>{
 const a=firstAttack(3,0),landing=xy(a.tx,a.tz),edge=xy(a.tx+2.5,a.tz);
 assert.equal(a.kind,'phantom-leap');
 assert.equal(phaseOneContact(a,0,.77,landing,landing),null);
 const hit=phaseOneContact(a,0,1,landing,landing);assert.ok(hit>=a.flightFraction-1e-6);
 assert.equal(secretContactPose(a,.5).leap.airborne,true);
 assert.ok(secretContactPose(a,.5).leap.height>0);
 assert.equal(secretContactPose(a,.9).leap.height,0);
 assert.ok(phaseOneContact(a,.78,1,edge,edge)!==null);
 const tooFar=xy(a.tx+3.6,a.tz);assert.equal(phaseOneContact(a,.78,1,tooFar,tooFar),null);
 const s=fixture(3,0);
 Object.assign(s,{attack:a,mode:'active',modeT:0,progress:0,combo:[a.kind],faceAngle:a.angle});
 const events=[];
 for(let i=0;i<75;i++)events.push(...stepSecretBoss(s,1/60,{player:landing,previousPlayer:landing}));
 assert.equal(events.filter(e=>e.type==='leap-land').length,1);assert.equal(events.filter(e=>e.type==='hurt').length,1);
 assert.ok(events.findIndex(e=>e.type==='leap-land')<events.findIndex(e=>e.type==='hurt'));
});
test('all phases turn continuously before commitment, including feint transitions and linked recovery',()=>{
 for(const fps of [30,60,120])for(const phase of [1,2,3]){
  const s=fixture(phase),dt=1/fps;
  let prior=xy(0,3),tellCount=0,orientCount=0,locked=null;
  for(let i=0;i<fps*30;i++){
   const t=i*dt,p=xy(Math.sin(t*1.25)*3.4,Math.cos(t*1.25)*3.4),heading=s.faceAngle;
   const ev=stepSecretBoss(s,dt,{player:p,previousPlayer:prior});prior=p;
   assert.ok(Math.abs(wrap(s.faceAngle-heading))<=Math.PI*1.65*dt+.035,JSON.stringify({phase,fps,mode:s.mode,t}));
   if(s.mode==='orient'){orientCount++;assert.ok(!ev.some(e=>e.type==='hurt'));}
   for(const e of ev)if(e.type==='tell'){locked=JSON.stringify(e.attack);tellCount++;}
   if(s.mode==='tell'||s.mode==='active')assert.equal(JSON.stringify(s.attack),locked);
  }
  assert.ok(tellCount>=3);assert.ok(orientCount>=1);
 }
});
test('the conditional scheduler is unchanged by hidden stamina/input flags and stale dodge trails expire',()=>{
 const a=fixture(3),b=fixture(3);
 for(let i=0;i<1800;i++){
  const p=xy(Math.sin(i*.021)*4,Math.cos(i*.021)*4);
  stepSecretBoss(a,1/60,{player:{...p,evading:false},previousPlayer:p});
  stepSecretBoss(b,1/60,{player:{...p,stamina:i%4/4,hp:i%99,hx:i%2,rollRequested:i%3===0,evading:false},previousPlayer:p});
  assert.equal(a.lastAttack,b.lastAttack);assert.equal(JSON.stringify(a.attack),JSON.stringify(b.attack));
 }
 recordSecretDodge(a,{dx:1,dz:0});recordSecretDodge(a,{dx:1,dz:0});
 assert.deepEqual(secretDodgeBias(a),xy(1,0));
 a.simTime+=19;assert.equal(secretDodgeBias(a),null);
});
test('actual timed evade breaks a queued chain and earns a longer real recovery counter without forced roll',()=>{
 const a=firstAttack(1,0),make=()=>Object.assign(fixture(1),{attack:a,mode:'active',modeT:0,combo:['sweep','lunge'],comboIndex:0,faceAngle:a.angle});
 const p=xy(a.x+Math.sin(a.angle)*3.5,a.z+Math.cos(a.angle)*3.5);
 const rolled=make(),ordinary=make();
 for(let i=0;i<Math.ceil(a.active*60)+1;i++){
   stepSecretBoss(rolled,1/60,{player:{...p,evading:true},previousPlayer:p});
   stepSecretBoss(ordinary,1/60,{player:p,previousPlayer:p});
 }
 assert.equal(rolled.rollCounterOpening,true);assert.equal(rolled.link,false);assert.equal(rolled.vulnerable,true);
 assert.equal(ordinary.link,true);assert.equal(ordinary.vulnerable,false);
 assert.ok(rolled.recoverFor>ordinary.recoverFor+.5);
 const counter=strikeSecretBoss(rolled,{x:rolled.x,z:rolled.z+2,reach:3,hasCrowbar:true});
 assert.equal(counter.counter,true);assert.equal(counter.damage,2);
});

test('first discovery retreat is genuine watch behavior for slow movement, not invulnerability or damage',()=>{
 const s=createSecretBoss({center:origin,spawn:xy(0,-5),radius:15});
 let p=xy(0,0),prev=p,all=[],dt=1/60;
 for(let i=0;i<900&&s.stage!=='scenic'||i===0;i++){
   const t=i*dt;
   prev=p;p=xy(0,Math.max(0,t-1.2)*.75);
   const ev=stepSecretBoss(s,dt,{player:p,previousPlayer:prev,trigger:i===0,withdrawalProgress:p.z,retreat:p.z>=6.0});
   all.push(...ev);
   if(s.stage==='scenic'&&i>0)break;
 }
 assert.ok(all.some(e=>e.type==='watch'));assert.ok(all.some(e=>e.type==='reset'&&e.reason==='retreat'));
 assert.equal(all.some(e=>['hurt','tell','commit'].includes(e.type)),false);
 assert.equal(s.health,s.maxHealth);assert.equal(s.everEngaged,false);
});
test('initial watching cannot be used after advancing, stalling, attacking, or after an engaged reset',async()=>{
 const {engageSecretBoss,resetSecretBoss}=await import('../src/station/secret_boss_fsm.js');
 function watch(){
   const s=createSecretBoss({center:origin,spawn:xy(0,-5),radius:15});
   for(let i=0;i<400;i++){
     const p=xy(0,i/60*.40);
     stepSecretBoss(s,1/60,{player:p,previousPlayer:xy(0,Math.max(0,i-1)/60*.40),trigger:i===0,withdrawalProgress:p.z});
     if(s.mode==='watch')return {s,p};
   }
   assert.fail('watch did not start');
 }
 for(const action of ['reverse','stall','attack']){
   const {s,p}=watch();
   if(action==='attack')engageSecretBoss(s);
   const q=action==='reverse'?xy(0,p.z-.45):p;
   let all=[];
   for(let i=0;i<100;i++)all.push(...stepSecretBoss(s,1/60,{player:q,previousPlayer:i===0?p:q,withdrawalProgress:q.z}));
   assert.ok(s.everEngaged);assert.notEqual(s.mode,'watch');assert.ok(all.some(e=>e.type==='watch-end'),action);
   resetSecretBoss(s);assert.ok(s.everEngaged);
   const r=stepSecretBoss(s,1/60,{player:q,previousPlayer:q,trigger:true,withdrawalProgress:q.z});
   assert.ok(r.some(e=>e.type==='omen'));assert.equal(s.withdrawal,null);
 }
 const s=createSecretBoss({center:origin,spawn:xy(0,-5)});
 stepSecretBoss(s,1/60,{player:origin,trigger:true,withdrawalProgress:0});
 stepSecretBoss(s,1/60,{player:xy(0,-.4),previousPlayer:origin,withdrawalProgress:-.4});
 assert.equal(s.everEngaged,true);
});

test('two real failed contacts bench a family; active combo picks cannot bypass that bench',()=>{
 const source=firstAttack(1,0),s=fixture(2,4);
 // This fixture represents two completed attempts at the same physical sweep,
 // not arbitrary flags from the player. One is spatially missed, one evaded.
 const miss={...source,id:100},rolled={...source,id:101};
 const finish=(a,p)=>{
   Object.assign(s,{attack:a,mode:'active',modeT:0,progress:0,combo:[a.kind],comboIndex:0,contactResolved:false,contactEvaded:false});
   const ev=[];for(let i=0;i<Math.ceil(a.active*60)+1;i++)ev.push(...stepSecretBoss(s,1/60,{player:p,previousPlayer:p}));return ev;
 };
 s.tacticDecision=4;
 assert.ok(finish(miss,xy(miss.x,miss.z+10)).some(e=>e.type==='tactic-result'&&e.result==='miss'));
 s.tacticDecision=5;
 const evade=xy(rolled.x+Math.sin(rolled.angle)*3.5,rolled.z+Math.cos(rolled.angle)*3.5);
 const ev=finish(rolled,{...evade,evading:true});assert.ok(ev.some(e=>e.type==='tactic-result'&&e.result==='evaded'&&e.benchedUntil===8));
 assert.equal(s.tacticMemory.sweep.retryAt,8);
 // Explicitly enter a queued continuation with sweep in the old planned slot.
 Object.assign(s,{mode:'recovery',modeT:0,recoverFor:.01,link:true,combo:['root-ring','sweep'],comboAdaptive:true,comboIndex:0});
 for(let i=0;i<120&&!['tell','feint'].includes(s.mode);i++)stepSecretBoss(s,1/60,{player:xy(s.x,s.z+3)});
 assert.ok(s.attack&&s.attack.kind!=='sweep');assert.equal(s.tacticDecision,6);
 // Hidden player buttons never change the observed failure record.
 assert.deepEqual(s.tacticMemory.sweep.last,['miss','evaded']);
});

test('late final-stage three-beat commitment is three distinct fully signalled physical attacks',()=>{
 const s=fixture(3,7);s.health=4;s.pondAttempts[2]=true;
 const seen=[];let firstId=null;for(let i=0;i<60*20;i++){
   const p=xy(s.x,s.z+3);
   const events=stepSecretBoss(s,1/60,{player:p,previousPlayer:p});
   for(const e of events)if(e.type==='tell'){
     if(firstId===null)firstId=e.attack.id;
     if(seen.length<3)seen.push(e.attack);
   }
   if(seen.length>=3)break;
 }
 assert.equal(s.tacticStage,3);assert.equal(s.combo.length,3);
 assert.equal(new Set(seen.map(a=>a.kind)).size,3);
 assert.ok(seen.every(a=>a.physical&&a.tell>=1.22&&a.active>0));
});

test('blocked commitments enter learning without inventing damage',()=>{
 const s=fixture(1,1),p=xy(0,3),ev=stepSecretBoss(s,1/60,{player:p,previousPlayer:p,canMove:()=>false});
 assert.ok(ev.some(e=>e.type==='tactic-result'&&e.result==='blocked'));
 assert.ok(ev.some(e=>e.type==='cancel'));assert.equal(ev.some(e=>e.type==='hurt'),false);
 assert.equal(s.tacticMemory.lunge.streak,1);
});

test('repeated failures in a long encounter never bypass resting families after the opening lessons',()=>{
 const s=fixture(3,4);s.health=9;s.pondAttempts[2]=true;
 let benches=0,commitments=0,chains=0;
 for(let i=0;i<60*85;i++){
   // Deliberate controlled opponent: within range while the next move is
   // selected, outside the physical footprint during the committed move.
   const p=s.mode==='active'?xy(s.x,s.z+14):xy(s.x,s.z+3);
   for(const e of stepSecretBoss(s,1/60,{player:p,previousPlayer:p})){
     if(e.type==='tactic-result'&&e.benchedUntil>s.tacticDecision)benches++;
     if(e.type==='tell'||e.type==='feint'){
       commitments++;
       assert.ok((s.tacticMemory[e.attack.kind]?.retryAt??0)<=s.tacticDecision-1,JSON.stringify({kind:e.attack.kind,decision:s.tacticDecision,m:s.tacticMemory[e.attack.kind]}));
       if(e.comboLength===3)chains++;
     }
   }
 }
 assert.ok(benches>=3&&commitments>=16&&chains>=1,JSON.stringify({benches,commitments,chains}));
});

test('phase teaching introduces new families but never resurrects a benched old family',()=>{
 const old=fixture(2,2);old.tacticDecision=7;old.tacticMemory.sweep={streak:0,retryAt:9,last:['miss','evaded']};
 for(let i=0;i<120&&!['tell','feint'].includes(old.mode);i++)stepSecretBoss(old,1/60,{player:xy(old.x,old.z+3)});
 assert.ok(old.attack);assert.notEqual(old.attack.kind,'sweep');assert.equal(old.tacticMemory.sweep.retryAt,9);
 const fresh=fixture(2,0);fresh.tacticDecision=7;fresh.tacticMemory.sweep={streak:0,retryAt:9,last:['miss','evaded']};
 for(let i=0;i<120&&!['tell','feint'].includes(fresh.mode);i++)stepSecretBoss(fresh,1/60,{player:xy(fresh.x,fresh.z+3)});
 assert.equal(fresh.attack.kind,'root-ring');assert.equal(fresh.tacticStage,1);
});
