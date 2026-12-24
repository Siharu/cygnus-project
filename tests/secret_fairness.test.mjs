// Headless control-level play model: real encounter attack geometry, arena
// collisions, player acceleration, stamina charges, roll window and melee
// state. An expert policy has access to the visible warning, never to future
// commitments. This measures mechanical viability, NOT a human clear rate.
import test from 'node:test';
import {physicalPlan} from './secret_phase_one_policy.mjs';
import assert from 'node:assert/strict';
import {createSecretBoss,stepSecretBoss,strikeSecretBoss,secretAnchorPrompt,interactSecretAnchor,bossAttackHits,recordSecretDodge,SECRET_BOSS_CFG as B} from '../src/station/secret_boss_fsm.js';
import {clampArenaWorld} from '../src/station/secret_arena.js';
import {createMeleeState,beginCharge,releaseCharge,stepMelee,beginDefensiveRoll,playerCombatPace,BOSS_MELEE_CFG as C,setMeleeConfig} from '../src/station/combat_melee.js';
import {rollEvadesAt} from '../src/station/enemy_contact.js';
import {separateSecretBody} from '../src/station/secret_camera.js';
import {secretBossDamage} from '../src/station/secret_runtime.js';

const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const safe=(q)=>{const v={...q};clampArenaWorld(v);return dist(v,q)<1e-4};
const endPoint=a=>a.shape==='circle'||a.shape==='line'?{x:a.tx,z:a.tz}:{x:a.x,z:a.z};
const offset=(p,c,n=2.3)=>{let d=dist(p,c);return d>1e-5?{x:c.x+(p.x-c.x)*n/d,z:c.z+(p.z-c.z)*n/d}:{x:c.x+n,z:c.z};};
function safeWalk(p,a,reach,goal){
 let score=Infinity,best=null;const n=Math.ceil(reach*4);
 for(let j=-n;j<=n;j++)for(let k=-n;k<=n;k++){
  const q={x:p.x+j/4,z:p.z+k/4};
  if(dist(q,p)>reach||!safe(q)||bossAttackHits(a,q))continue;
  if([{x:.16,z:0},{x:-.16,z:0},{x:0,z:.16},{x:0,z:-.16}].some(o=>bossAttackHits(a,{x:q.x+o.x,z:q.z+o.z})))continue;
  const cost=dist(q,goal)+.12*dist(q,p);if(cost<score){score=cost;best=q}
 }
 return best;
}
// Predict only the player's own committed roll using the same acceleration
// as the game. Select a path that actually crosses still-dangerous ground
// during contact and ends in countermove range; no free roll reward.
function rollDirection(p,a,timeToHit,goal){
 let best=null,score=Infinity;
 for(let i=0;i<8;i++){
  const x=Math.sin(i*Math.PI/4),z=Math.cos(i*Math.PI/4);
  const q={x:p.x,z:p.z,vx:p.vx,vz:p.vz};let actual=null;
  for(let t=0;t<C.rollDuration-1e-6;t+=1/120){
   q.vx+=(x*C.rollSpeed-q.vx)*.15;q.vz+=(z*C.rollSpeed-q.vz)*.15;
   q.x+=q.vx/120;q.z+=q.vz/120;clampArenaWorld(q);
   if(actual===null&&t>=timeToHit)actual={x:q.x,z:q.z};
  }
  if(!actual||!bossAttackHits(a,actual)||dist(q,p)<.7)continue;
  const cost=dist(q,goal);if(cost<score){score=cost;best={x,z}}
 }
 return best;
}
function play({mode,fps,walk=4.6,reaction=.22,regen=.62}){
 const s=createSecretBoss(),p={x:8000,z:8027,vx:0,vz:0,hx:0,hz:-1},m=setMeleeConfig(createMeleeState(),C),dt=1/fps;let anchor=s.anchors[0];
 let target={x:8000,z:8000},last=-1,clock=0,rollStart=-1e3,rollEnd=-1e3,rollDir={x:0,z:0},rollFrom=null,planned=null;
 let hp=100,safeUntil=-1,attacks=0,hits=0,hurt=0,rolls=0,phaseChanges=[],patterns=new Set(),rollEvades=0,pondEvents=[];
 let swingHx=0,swingHz=-1,physical=null;
 const strike=()=>{const rel=releaseCharge(m);if(rel){swingHx=p.hx;swingHz=p.hz}return rel};
 const canRoll=()=>clock>=rollEnd+C.rollCooldown&&m.stamina>=C.rollCost;
 const beginRoll=d=>{if(!beginDefensiveRoll(m))return false;rollDir=d;rollStart=clock;rollEnd=clock+C.rollDuration;rollFrom={x:p.x,z:p.z};rolls++;return true};
 for(let i=0;i<fps*240&&!s.defeated&&hp>0;i++){
  clock+=dt;
  const goal=mode==='anchor'?anchor:offset(p,s);
  if(s.stage==='scenic')target={x:8000,z:8006};
  else if(s.stage==='omen')target=mode==='anchor'?anchor:{x:8000,z:8004};
  else if(s.stage==='fall')target=mode==='naive'?goal:{x:s.introLeap.tx+4.5,z:s.introLeap.tz};
  else if(s.mode==='idle'||s.mode==='recovery'||s.mode==='reposition'||s.mode==='pond-retreat'||s.mode==='pond-drink'||s.stage==='transition'){target=goal;planned=null;}
  if(s.stage==='combat'&&s.attack?.physical&&((s.mode==='tell'&&s.modeT>=reaction)||s.mode==='active')&&mode!=='naive'){
   const a=s.attack;
   if(a.id!==last){last=a.id;attacks++;patterns.add(a.kind);planned=null;physical=null;}
   if(!physical){
    const nextGoal=mode==='anchor'?anchor:offset(p,endPoint(a));
    const dirs=[{x:0,z:0},...Array.from({length:8},(_,i)=>({x:Math.sin(i*Math.PI/4),z:Math.cos(i*Math.PI/4)}))];
    const v=physicalPlan(a,p,dirs,{elapsed:s.mode==='tell'?s.modeT:a.tell+s.modeT,dt,walk,rollSpeed:C.rollSpeed,rollDuration:C.rollDuration,allowRoll:mode!=='walk'&&canRoll(),goal:nextGoal,preferRoll:mode==='adaptive'});
    if(v)physical={...v,at:clock+v.delay,preparedAt:clock+.12,started:false};
   }
   if(physical){
    const hold=physical.hold&&(physical.started?clock>=rollEnd:clock>=physical.preparedAt&&clock<physical.at);
    target=hold?{x:p.x,z:p.z}:{x:p.x+physical.dir.x*20,z:p.z+physical.dir.z*20};
    if(clock+1e-8>=physical.at&&canRoll()){beginRoll(physical.dir);physical.started=true;physical.at=Infinity;}
   }else target=offset(p,s,6);
  }else if(s.stage==='combat'&&s.mode==='tell'&&s.modeT>=reaction){
   const a=s.attack,remaining=a.tell+a.active-s.modeT;
   const nextGoal=mode==='anchor'?anchor:offset(p,endPoint(a));
   if(a.id!==last){
    last=a.id;attacks++;patterns.add(a.kind);
    planned=null;
    if(mode!=='naive'){
     const maxDist=walk*Math.max(0,remaining-.08);
     const best=safeWalk(p,a,maxDist,nextGoal);
     if(mode!=='walk'&&canRoll()&&bossAttackHits(a,p)){
      const d=rollDirection(p,a,.25,nextGoal);
      // Only plan a timed roll when the actual predicted roll can stay
      // near its target and use the i-frames; otherwise take safe walk.
      if(d)planned={id:a.id,dir:d};
     }
     if(!planned)target=best||offset(p,s,6);
    }
   }
   if(planned?.id===a.id){
    // Stop moving while setting up the roll; then execute on the true
    // contact time, not on the start of a warning.
    if(remaining>.28)target={x:p.x,z:p.z};
    else if(canRoll()&&remaining>=.12){
     const d=rollDirection(p,a,remaining,nextGoal);
     if(d&&beginRoll(d)){target=nextGoal;planned=null;}
     else{target=safeWalk(p,a,Math.max(0,remaining*walk),nextGoal)||nextGoal;planned=null;}
    }else if(!canRoll()){target=safeWalk(p,a,Math.max(0,remaining*walk),nextGoal)||nextGoal;planned=null;}
   }
  }else if(s.stage==='combat'&&s.mode==='active'&&planned?.id===s.attack.id){
   const a=s.attack,remaining=a.active-s.modeT,nextGoal=mode==='anchor'?anchor:offset(p,endPoint(a));
   if(canRoll()&&remaining<=.28&&remaining>=.12){
    const d=rollDirection(p,a,remaining,nextGoal);
    if(d)beginRoll(d);target=nextGoal;planned=null;
   }
  }
  const rolling=clock<rollEnd;
  if(!rolling&&rollFrom){if(dist(rollFrom,p)>.25)recordSecretDodge(s,{dx:rollDir.x,dz:rollDir.z});rollFrom=null;}
  const ready=s.stage==='combat'&&s.vulnerable&&!s.spent&&s.simTime>=s.nextStrikeAt;
  if(mode!=='anchor'&&m.phase==='idle'&&clock>=rollEnd&&dist(p,s)<3.65&&(ready||mode==='naive')){
   const d=dist(p,s)||1;p.hx=(s.x-p.x)/d;p.hz=(s.z-p.z)/d;
   const heavy=mode==='naive'||(mode==='adaptive'&&ready&&!s.link&&s.recoverFor-s.modeT>.68&&m.stamina>.66);
   if(beginCharge(m,true)&&!heavy)strike();
  }else if(m.phase==='charge'&&m.chargeT>=C.holdThreshold+.001)strike();
  const d=dist(p,target),moving=d>.17&&!(mode!=='anchor'&&ready&&dist(p,s)<2.6)&&m.phase==='idle';
  const pace=playerCombatPace(m.phase,true,true),sp=rolling?C.rollSpeed:walk*pace,ix=rolling?rollDir.x:moving?(target.x-p.x)/(d||1):0,iz=rolling?rollDir.z:moving?(target.z-p.z)/(d||1):0;
  if(moving&&!rolling){p.hx=ix;p.hz=iz}
  p.vx+=(ix*sp-p.vx)*Math.min(1,dt*(rolling?18:12));p.vz+=(iz*sp-p.vz)*Math.min(1,dt*(rolling?18:12));
  const px=p.x,pz=p.z;p.x+=p.vx*dt;p.z+=p.vz*dt;clampArenaWorld(p);
  separateSecretBody(p,s,{evading:rolling&&rollEvadesAt(rollStart,rollEnd,clock),clampWorld:clampArenaWorld,before:{x:px,z:pz}});
  p.vx=(p.x-px)/dt;p.vz=(p.z-pz)/dt;
  const melee=stepMelee(m,dt,{running:false,rolling,moving,coldPenalty:regen});
  if(melee.enterActive){
   const e=strikeSecretBoss(s,{x:p.x,z:p.z,hx:swingHx,hz:swingHz,reach:melee.enterActive.spec.reachCrowbar,heavy:melee.enterActive.tier==='heavy',hasCrowbar:true});
   if(e?.damage){hits++;if(e.transition)phaseChanges.push(clock)}
  }
  const trigger=p.z<=8010&&dist(p,s.center)<=s.radius+.5;
  for(const e of stepSecretBoss(s,dt,{previousPlayer:{x:px,z:pz},player:{...p,evading:age=>rollEvadesAt(rollStart,rollEnd,clock-age)&&!!rollFrom&&dist(rollFrom,p)>.25},trigger,retreat:p.z>=8021})){
   if(e.type==='roll-counter')rollEvades++;
   if(e.type.startsWith('pond-')||e.type==='parasite-release')pondEvents.push(e.type);
   if(e.type==='hurt'&&clock>=safeUntil){hurt++;hp-=secretBossDamage(e);safeUntil=clock+1.05;m.phase='idle';rollEnd=-99;rollFrom=null;}
  }
  if(mode==='anchor'&&secretAnchorPrompt(s,p)){const e=interactSecretAnchor(s,p);if(e){hits++;if(e.tier>=2){anchor=s.anchors[(e.anchorIndex+1)%s.anchors.length];target=anchor;}if(e.transition)phaseChanges.push(clock)}}
 }
 return {mode,fps,walk,regen,hp,hurt,hits,attacks,rolls,rollEvades,phaseChanges,patterns:[...patterns],defeated:s.defeated,health:s.health,sec:clock,pondEvents};
}

test('reactive timed rolls and disciplined close counters win across frame rates',()=>{
 for(const fps of [30,60]){
  const r=play({mode:'adaptive',fps});
  console.log('adaptive',r);
  assert.equal(r.defeated,true,JSON.stringify(r));assert.equal(r.phaseChanges.length,3,JSON.stringify(r));
  assert.ok(r.rolls>=3&&r.rollEvades>=2,JSON.stringify(r));
  assert.ok(r.hits>=15&&r.sec>=32,JSON.stringify(r));
  assert.ok(r.patterns.length>=5,JSON.stringify(r));
  assert.equal(r.pondEvents.filter(x=>x==='pond-retreat').length,2,JSON.stringify(r));
  assert.equal(r.pondEvents.filter(x=>x==='pond-interrupted').length,2,JSON.stringify(r));
 }
});
test('a passive heavy attack spam fails and timing is consequential',()=>{
 for(const fps of [30,60]){
  const r=play({mode:'naive',fps});
  console.log('naive',r);
  assert.equal(r.defeated,false,JSON.stringify(r));assert.ok(r.hp<=0,JSON.stringify(r));assert.equal(r.rollEvades,0,JSON.stringify(r));
 }
});
test('resource-constrained, no-weapon reactive route remains mechanically possible',()=>{
 for(const fps of [30,60]){
  const r=play({mode:'anchor',fps,regen:.5});
  console.log('anchor',r);
  assert.equal(r.defeated,true,JSON.stringify(r));assert.equal(r.phaseChanges.length,3,JSON.stringify(r));
  assert.ok(r.hits>=15,JSON.stringify(r));
  assert.equal(r.pondEvents.filter(x=>x==='pond-heal').length,2,JSON.stringify(r));
  assert.equal(r.pondEvents.filter(x=>x==='parasite-release').length,2,JSON.stringify(r));
 }
});
test('low stamina and slow movement never require roll on every commitment',()=>{
 for(const fps of [30,60]){
  const r=play({mode:'anchor',fps,regen:.40,walk:2.8});
  console.log('slow anchor',r);
  assert.equal(r.defeated,true,JSON.stringify(r));assert.ok(r.hits>=15,JSON.stringify(r));
  assert.equal(r.pondEvents.filter(x=>x==='pond-heal').length,2,JSON.stringify(r));
  assert.equal(r.pondEvents.filter(x=>x==='parasite-release').length,2,JSON.stringify(r));
 }
});
