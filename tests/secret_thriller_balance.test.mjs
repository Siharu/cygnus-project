// Independent kinematic acceptance test, not a live WebGL or human playtest.
// It exercises source-native eight-direction input axes, acceleration, collision,
// melee timing and stamina, roll displacement/invulnerability, and boss events.
// Decisions react to the visible committed tell, not a hidden next attack.
import test from 'node:test';
import {physicalPlan} from './secret_phase_one_policy.mjs';
import assert from 'node:assert/strict';
import * as B from '../src/station/secret_boss_fsm.js';
import * as M from '../src/station/combat_melee.js';
import {clampArenaWorld} from '../src/station/secret_arena.js';
import {rollEvadesAt} from '../src/station/enemy_contact.js';
import {secretBossDamage} from '../src/station/secret_runtime.js';
import {separateSecretBody,SECRET_CAMERA_YAW} from '../src/station/secret_camera.js';
const axes=(yaw=0)=>[{x:0,z:0},...Array.from({length:8},(_,i)=>({x:Math.sin(i*Math.PI/4-yaw),z:Math.cos(i*Math.PI/4-yaw)}))];
const D=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const normalized=(x,z)=>{const d=Math.hypot(x,z)||1;return {x:x/d,z:z/d};};
function play({strategy='roll',fps=60,walk=4.6,reaction=.24,regen=.83,heavy=false,maxTime=240}={}){
 const cfg=M.BOSS_MELEE_CFG;
 const s=B.createSecretBoss(),m=M.createMeleeState(),dirs=axes(SECRET_CAMERA_YAW);
 M.setMeleeConfig(m,cfg);
 const p={x:8000,z:8027,vx:0,vz:0,hx:0,hz:-1},dt=1/fps;
 let hp=100,clock=0,hitProtection=-1,swingDir={x:0,z:-1},rollStart=-999,rollEnd=-999,rollDir={x:0,z:0},rollFrom=null,hardRolls=0,rollCount=0,patterns=new Set(),attacks=0,hits=0,hurt=0,phaseTimes=[],rollCounters=0,planId=-1,rollPlanned=false,rollAim=null,moveTarget=null,firstHitAt=null,zeroStam=0;
 let physical=null,cueSeen={},pondEvents=[];
 const center=s.center,walkTo=(target)=>normalized(target.x-p.x,target.z-p.z); let anchor=s.anchors[0],anchorTime=[];const anchored=strategy.startsWith('anchor');
 const attackEnd=a=>a&&(a.shape==='line'||a.shape==='circle')?{x:a.tx,z:a.tz}:s;
 function faceBoss(){const d=normalized(s.x-p.x,s.z-p.z);p.hx=d.x;p.hz=d.z;}
 function release(){let e=M.releaseCharge(m);if(e)swingDir={x:p.hx,z:p.hz};return e;}
 function rollCheck(){const H=Math.hypot(p.vx,p.vz),dir=H>.8?normalized(p.vx,p.vz):normalized(p.hx,p.hz);return dir;}
 function roll(){if(clock<rollEnd+cfg.rollCooldown||m.stamina<cfg.rollCost)return false;if(!M.beginDefensiveRoll(m))return false;
   rollDir=rollCheck();rollStart=clock;rollEnd=clock+cfg.rollDuration;rollFrom={x:p.x,z:p.z};rollCount++;return true}
 function endpoint(dir,sec,speed,accel){let q={...p};for(let i=0;i<Math.ceil(sec/dt);i++){q.vx+=(dir.x*speed-q.vx)*Math.min(1,dt*accel);q.vz+=(dir.z*speed-q.vz)*Math.min(1,dt*accel);q.x+=q.vx*dt;q.z+=q.vz*dt;clampArenaWorld(q,.4)}return q}
 const hitFoot=(a,q)=>B.bossAttackHits(a,q);
 const marginSafe=(a,q)=>!hitFoot(a,q)&&[[-.18,0],[.18,0],[0,.18],[0,-.18]].every(([x,z])=>!hitFoot(a,{x:q.x+x,z:q.z+z}));
 function candidate(a,remaining,mode){
   const end=attackEnd(a);let best=null,bestScore=Infinity;const rollTime=Math.min(cfg.rollDuration,remaining+.25);
   for(const dir of dirs){if(mode==='roll'&&!Math.hypot(dir.x,dir.z))continue;
     const q=endpoint(dir,mode==='roll'?rollTime:remaining-.025,mode==='roll'?(cfg.rollSpeed||7.8):walk,mode==='roll'?18:12);
     const d=D(q,end);if(d<1.25)continue;
     if(mode==='walk'&&!marginSafe(a,q))continue;
     // Stay within quick-counter range while respecting the end of the committed movement.
     const cost=(anchored?D(q,anchor):Math.abs(d-2.7)+Math.max(0,d-3.5)*1.5)+.05*D(p,q)+.08*(q.z>8017?10:0);
     if(cost<bestScore){bestScore=cost;best={dir,q,cost};}
   }
   return best;
 }
 function steerToBoss(prefer=2.7){const d=D(p,s),v=normalized(s.x-p.x,s.z-p.z);if(d>prefer+.13)return v;if(d<prefer-.13)return {x:-v.x,z:-v.z};return {x:0,z:0}}
 const choose8=(dir)=>{let d0=dirs[0],score=-Infinity;for(const d of dirs){const q=d.x*dir.x+d.z*dir.z;if(q>score){score=q;d0=d}}return d0};
 for(let i=0;i<maxTime*fps&&!s.defeated&&hp>0;i++){
   clock+=dt;
   let dir=dirs[0],wantSwing=false,canHeavy=false;
   if(s.stage==='scenic'){dir=walkTo({x:8000,z:8005});}
   else if(s.stage==='omen'){dir=anchored?walkTo(anchor):walkTo({x:8000,z:8004});}
   else if(s.stage==='fall'){dir=strategy==='reckless'?steerToBoss(2.6):walkTo({x:s.introLeap.tx+4.5,z:s.introLeap.tz});}
   else if(s.stage==='combat'){
     const a=s.attack,mode=s.mode;
     if(anchored&&strategy==='anchor-smart'&&s.anchorReadyAt&&s.anchorReadyAt[s.anchors.indexOf(anchor)]>s.simTime+2.2&&s.anchorReadyAt[(s.anchors.indexOf(anchor)+1)%2]<=s.simTime){anchor=s.anchors[(s.anchors.indexOf(anchor)+1)%2]};
     const defaultMove=()=>anchored?(D(p,anchor)>.2?walkTo(anchor):dirs[0]):steerToBoss(2.65);
     if(mode==='tell'&&a.id!==planId){planId=a.id;rollPlanned=false;rollAim=null;moveTarget=null;physical=null;attacks++;patterns.add(a.kind);}
     if(strategy==='reckless'){
        dir=steerToBoss(1.7);wantSwing=D(p,s)<3.8;canHeavy=heavy;
     }else{
       if(strategy.startsWith('cue')&&a?.physical&&((mode==='tell'&&s.modeT>=reaction)||mode==='active')){
 const f={x:Math.sin(a.angle),z:Math.cos(a.angle)},side={x:f.z,z:-f.x},relative={x:p.x-a.x,z:p.z-a.z},cross=relative.x*side.x+relative.z*side.z,d=D(p,a),radial=normalized(relative.x,relative.z);
 const terrain=q=>{clampArenaWorld(q,.4);if(q.z>s.center.z+11.8)q.z=s.center.z+11.8;return q;};
 if(!physical){
   cueSeen[a.kind]=(cueSeen[a.kind]||0)+1;
   const sign=Math.abs(cross)>.15?(cross<0?-1:1):-a.side;
   let goal,counter=null;
   if(a.kind==='sweep'||a.kind==='fold-sweep')goal=terrain({x:a.x+side.x*sign*3.0-f.x*.9,z:a.z+side.z*sign*3.0-f.z*.9});
   else if(a.kind==='lunge'||a.kind==='false-lane'){
     const q=terrain({x:p.x+side.x*sign*3.4,z:p.z+side.z*sign*3.4}),q2=terrain({x:p.x-side.x*sign*3.4,z:p.z-side.z*sign*3.4});goal=D(q,p)>2.2?q:q2;
   }else if(a.kind==='ground-pound'||a.kind==='root-ring'){
     const outer=terrain({x:a.x+radial.x*7.2,z:a.z+radial.z*7.2}),inner=terrain({x:a.x+radial.x*2.1,z:a.z+radial.z*2.1});goal=d<4.8||D(outer,a)<6.8?inner:outer;
   }else{
     const axis=normalized(p.x-a.tx,p.z-a.tz);const candidates=[axis,{x:axis.z,z:-axis.x},{x:-axis.z,z:axis.x},{x:-axis.x,z:-axis.z}].map(v=>terrain({x:a.tx+v.x*4.2,z:a.tz+v.z*4.2}));candidates.sort((q,r)=>(D(q,{x:a.tx,z:a.tz})<3.8?20:0)+D(q,p)-(D(r,{x:a.tx,z:a.tz})<3.8?20:0)-D(r,p));goal=candidates[0];
   }
   if(strategy==='cue-roll'&&cueSeen[a.kind]>=2&&cueSeen[a.kind]%2===0&&mode==='tell'&&d<4.0&&m.stamina>=cfg.rollCost+.08&&Math.abs(cross)<1.3&&D(p,s.center)<11){
     if(a.kind==='sweep'||a.kind==='fold-sweep')counter=choose8({x:side.x*a.side,z:side.z*a.side});
     if(a.kind==='lunge'||a.kind==='false-lane')counter=choose8({x:-f.x,z:-f.z});
   }
   physical={goal,used:false,counter,prepUntil:clock+.12};
 }
 if(physical.counter){
   dir=clock<physical.prepUntil?physical.counter:dirs[0];
   const rollCue=(a.kind==='sweep'||a.kind==='fold-sweep')&&mode==='tell'&&s.progress>.95||(a.kind==='lunge'||a.kind==='false-lane')&&mode==='tell'&&s.progress>.88;
   if(!physical.used&&rollCue&&clock>=rollEnd+cfg.rollCooldown&&m.stamina>=cfg.rollCost){physical.used=true;if(roll())hardRolls++;}
   if(!physical.used&&mode==='active'){physical.counter=null;dir=walkTo(physical.goal);}
 }else{
   dir=D(p,physical.goal)>.22?walkTo(physical.goal):dirs[0];
   const nearLane=Math.abs(cross)<2.1,frontDot=relative.x*f.x+relative.z*f.z;
   const rollCue=(a.kind==='lunge'||a.kind==='false-lane')&&mode==='tell'&&s.progress>.84&&nearLane||
   (a.kind==='sweep'||a.kind==='fold-sweep')&&mode==='active'&&s.progress>.03&&frontDot>1.4&&d<5||
   a.kind==='phantom-leap'&&mode==='active'&&s.progress>.62&&D(p,{x:a.tx,z:a.tz})<3.8;
   if(!physical.used&&rollCue&&clock>=rollEnd+cfg.rollCooldown&&m.stamina>=cfg.rollCost){physical.used=true;if(roll())hardRolls++;}
 }
}else if(a?.physical&&((mode==='tell'&&s.modeT>=reaction)||mode==='active')){
         if(!physical){
           const v=physicalPlan(a,p,dirs,{elapsed:mode==='tell'?s.modeT:a.tell+s.modeT,dt,walk,rollSpeed:cfg.rollSpeed,rollDuration:cfg.rollDuration,allowRoll:(strategy==='roll'||strategy==='anchor-smart')&&clock>=rollEnd+cfg.rollCooldown&&m.stamina>=cfg.rollCost,goal:anchored?anchor:null,preferRoll:strategy==='roll'});
           if(v)physical={...v,at:clock+v.delay,preparedAt:clock+.12,started:false};
         }
         if(physical){const hold=physical.hold&&(physical.started?clock>=rollEnd:clock>=physical.preparedAt&&clock<physical.at);dir=hold?dirs[0]:physical.dir;if(clock+1e-8>=physical.at&&clock>=rollEnd+cfg.rollCooldown&&m.stamina>=cfg.rollCost){if(roll()){hardRolls++;physical.started=true;}physical.at=Infinity;}}
         else dir=normalized(p.x-s.x,p.z-s.z);
       }else if(mode==='tell'&&a&&s.modeT>=reaction){
         const rem=a.tell+a.active-s.modeT,walkBest=candidate(a,rem,'walk');
         const rollBest=(strategy==='roll'||strategy==='anchor-smart')?candidate(a,rem,'roll'):null;
         if((strategy==='roll'||strategy==='anchor-smart')&&!rollPlanned&&rollBest&&clock>=rollEnd+cfg.rollCooldown&&m.stamina>=cfg.rollCost+.08&&(!walkBest||walkBest.cost>rollBest.cost+.8)){
           rollPlanned=true;rollAim=rollBest.dir;
         }
         if(rollPlanned && rollAim){
           // Commit the direction before starting the native roll; aim to place
           // contact near the center of its real invulnerability window.
           dir=rollAim;
           if(rem<=.22&&clock>=rollEnd+cfg.rollCooldown && m.stamina>=cfg.rollCost){
             if(roll())hardRolls++;
             rollPlanned=false;rollAim=null;
           }
         }else if(walkBest){dir=walkBest.dir;moveTarget=walkBest.q;}
         else {dir=normalized(p.x-s.x,p.z-s.z);}
       }else if(mode==='active'&&a){
         const rem=a.active-s.modeT;
         if(rollPlanned&&rollAim){
           dir=rollAim;
           if(rem<=.22&&clock>=rollEnd+cfg.rollCooldown&&m.stamina>=cfg.rollCost){if(roll())hardRolls++;rollPlanned=false;rollAim=null;}
         }else if(moveTarget&&D(p,moveTarget)>.08)dir=walkTo(moveTarget);
         else if(hitFoot(a,p))dir=normalized(p.x-s.x,p.z-s.z);
       }else if(mode==='recovery'||mode==='idle'||mode==='reposition'||mode==='feint'||mode==='pond-retreat'||mode==='pond-drink'){dir=defaultMove();}
       if(!anchored&&s.vulnerable&&!s.spent&&D(p,s)<3.6&&(mode==='recovery'||mode==='pond-retreat'||mode==='pond-drink')){
         const remain=mode==='recovery'?s.recoverFor-s.modeT:mode==='pond-drink'?B.SECRET_BOSS_CFG.pondDrinkSeconds-s.modeT:.55,heavyT=cfg.heavy.windup+cfg.holdThreshold+.06;
         wantSwing=remain>=cfg.quick.windup+.07 && (!s.link || remain>=cfg.quick.windup+.12);
         canHeavy=heavy && !s.link && remain>=heavyT && m.stamina>=cfg.heavy.staminaCost+(strategy==='roll'?cfg.rollCost:0)+.02;
       }
     }
   }else if(s.stage==='transition'){dir=anchored?walkTo(anchor):steerToBoss(3.2);}
   const rolling=clock<rollEnd;
   if(!rolling&&rollFrom){if(D(p,rollFrom)>.25)B.recordSecretDodge(s,{dx:rollDir.x,dz:rollDir.z});rollFrom=null;}
   if(wantSwing&&!rolling&&m.phase==='idle'&&m.stamina>cfg.quick.staminaCost+(strategy==='roll'?cfg.rollCost*.5:0)){
     faceBoss();
     if(M.beginCharge(m,true)){if(!canHeavy)release();}
   }else if(m.phase==='charge'&&m.chargeT>=cfg.holdThreshold+.001)release();
   const committed=['windup','active','recovery'].includes(m.phase);
   // Match main's 8-direction motion and facing lock.
   dir=choose8(dir);
   if(!committed&&m.phase!=='charge'&&!rolling&&Math.hypot(dir.x,dir.z)>.2){p.hx=dir.x;p.hz=dir.z}
   if(rolling)dir=rollDir;
   const pace=M.playerCombatPace(m.phase,true,true);
   const speed=rolling?(cfg.rollSpeed||7.8):walk*pace;
   const px=p.x,pz=p.z;
   p.vx+=(dir.x*speed-p.vx)*Math.min(1,dt*(rolling?18:12));p.vz+=(dir.z*speed-p.vz)*Math.min(1,dt*(rolling?18:12));
   let slices=Math.max(1,Math.ceil(Math.hypot(p.vx,p.vz)*dt/.24));for(let i=0;i<slices;i++){p.x+=p.vx*dt/slices;p.z+=p.vz*dt/slices;clampArenaWorld(p,.4)}
   separateSecretBody(p,s,{evading:rolling&&!!rollFrom&&D(p,rollFrom)>.25&&rollEvadesAt(rollStart,rollEnd,clock),clampWorld:clampArenaWorld,before:{x:px,z:pz}});
   p.vx=(p.x-px)/dt;p.vz=(p.z-pz)/dt;
   const melee=M.stepMelee(m,dt,{running:false,rolling,moving:Math.hypot(p.vx,p.vz)>.15,coldPenalty:regen});
   if(melee.released){swingDir={x:p.hx,z:p.hz}}
   if(melee.enterActive){const e=B.strikeSecretBoss(s,{x:p.x,z:p.z,hx:swingDir.x,hz:swingDir.z,reach:melee.enterActive.spec.reachCrowbar,heavy:melee.enterActive.tier==='heavy',hasCrowbar:true});
      if(e?.damage){hits++;if(e.transition)phaseTimes.push(clock)}}
   if(melee.bufferedRoll)roll();
   const trigger=p.z<=8010&&D(p,s.center)<=s.radius+.5;
   for(const e of B.stepSecretBoss(s,dt,{player:{...p,evading:age=>!!rollFrom&&D(p,rollFrom)>.25&&rollEvadesAt(rollStart,rollEnd,clock-(age||0))},trigger,retreat:p.z>=8021&&s.stage==='combat'})){
    if(e.type==='roll-counter')rollCounters++;
    if(e.type.startsWith('pond-')||e.type==='parasite-release')pondEvents.push(e.type);
    if(e.type==='hurt' && clock>=hitProtection){const dmg=secretBossDamage(e);
       hp-=dmg;hurt++;const v=normalized(p.x-(e.attack?.x??s.x),p.z-(e.attack?.z??s.z));p.vx=v.x*4;p.vz=v.z*4;if(firstHitAt===null)firstHitAt=clock;hitProtection=clock+1.05;m.phase='idle';m.phaseT=0;rollEnd=-99;rollFrom=null;}
   }
   if(anchored&&B.secretAnchorPrompt(s,p)){const e=B.interactSecretAnchor(s,p);if(e?.damage){hits++;anchorTime.push([Math.round(clock*10)/10,e.anchor.x,e.anchor.z]);if(e.transition)phaseTimes.push(clock)}}
   if(m.stamina<.1)zeroStam+=dt;
 }
 return {strategy,fps,walk,reaction,regen,heavy,won:s.defeated,hp,hits,hurt,rollCount,rollCounters,hardRolls,time:Math.round(clock*10)/10,patterns:[...patterns],phaseTimes:phaseTimes.map(x=>Math.round(x*10)/10),health:s.health,zeroStam:Math.round(zeroStam*10)/10,firstHitAt,attacks,anchorTime,pondEvents};
}

test('reckless spam loses; paid timed rolls earn materially better counters than a perfect walk oracle',()=>{
 for(const fps of [30,60]){
  const reckless=play({strategy:'reckless',fps,heavy:true});
  assert.equal(reckless.won,false,JSON.stringify(reckless));assert.equal(reckless.phaseTimes.length,0,JSON.stringify(reckless));
  const walk=play({strategy:'walk',fps});
  assert.equal(walk.rollCount,0);assert.ok(walk.phaseTimes.length>=1,JSON.stringify(walk));
  const timed=play({strategy:'roll',fps});
  assert.equal(timed.won,true,JSON.stringify(timed));assert.equal(timed.phaseTimes.length,3,JSON.stringify(timed));
  assert.ok(timed.rollCount>=8&&timed.rollCounters>=3,JSON.stringify(timed));
  assert.ok(timed.patterns.length>=5&&timed.time>=35,JSON.stringify(timed));
  // Approved change: a flawless geometric walker is allowed to win; rolling
  // must produce a material payoff instead of requiring an artificial hit.
  if(walk.won)assert.ok(timed.time<=walk.time*.88||timed.hits<=walk.hits*.80,JSON.stringify({walk,timed}));
 }
});
test('camping a single plate is punishable but the unarmed route can be won by using both plates and rolling',()=>{
 for(const fps of [30,60]){
  const camp=play({strategy:'anchor-camp',fps});
  assert.equal(camp.won,false,JSON.stringify(camp));assert.ok(camp.hits>=3,JSON.stringify(camp));
  const adaptive=play({strategy:'anchor-smart',fps});
  assert.equal(adaptive.won,true,JSON.stringify(adaptive));assert.equal(adaptive.phaseTimes.length,3);
  assert.equal(new Set(adaptive.anchorTime.map(([,x,z])=>x+','+z)).size,2,JSON.stringify(adaptive));
  assert.ok(adaptive.rollCount>=6&&adaptive.time>=60,JSON.stringify(adaptive));
  assert.ok(adaptive.anchorTime.length>=12,JSON.stringify(adaptive));
  // Plate reuse must obey the per-plate recharge, including the transition.
  const last=new Map();for(const [t,x,z] of adaptive.anchorTime){const k=x+','+z;if(last.has(k))assert.ok(t-last.get(k)>=B.SECRET_BOSS_CFG.anchorRecharge-.11);last.set(k,t)}
 }
});

// This cue-only controller is trained on the visible attack family and body
// posture, not the physical solver. The landing shadow is a perceived cue.
// It is still a synthetic recognition proxy, not evidence of human skill.
test('learned family cues give a non-oracle route with actual counters',()=>{
 for(const fps of [30,60])for(const reaction of [.25,.45]){
  const r=play({strategy:'cue-roll',fps,reaction});
  assert.equal(r.won,true,JSON.stringify(r));assert.ok(r.rollCounters>=2,JSON.stringify(r));
 }
 // Under a deliberately late and weakened profile, require learning and
 // phase progress, not guaranteed victory. Preserve the existing independent
 // cold walking/unarmed ceiling and actual defeat/HP tests above.
 for(const fps of [30,60]){
  const r=play({strategy:'cue-roll',fps,reaction:.60,walk:3.13,regen:.40});
  assert.ok(r.phaseTimes.length>=2&&r.rollCounters>=2,JSON.stringify(r));
 }
});
