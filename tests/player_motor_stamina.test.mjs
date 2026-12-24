import test from 'node:test';import assert from 'node:assert/strict';
import {integratePlayerMotor,playerMotorSlices} from '../src/station/player_motor.js';
import {permitFieldSprint,updateFieldStamina,restoreFieldStamina} from '../src/station/player_stamina.js';
import {createMeleeState,beginDefensiveRoll,stepMelee,beginCharge,releaseCharge,setMeleeConfig,BOSS_MELEE_CFG,MELEE_CFG} from '../src/station/combat_melee.js';
import {ensureV4,fresh} from '../src/station/story/core.js';
const approx=(a,b,t=1e-7)=>assert.ok(Math.abs(a-b)<t,a+' vs '+b);
test('exact integrated walk and stopping distance are identical across frame rates',()=>{
 const results=[];for(const fps of [20,30,60,120]){let v={vx:0,vz:0},x=0;for(let i=0;i<fps*.5;i++){const s=integratePlayerMotor(v.vx,v.vz,4.6,0,1/fps);x+=s.dx;v=s;}const walk=x;for(let i=0;i<fps;i++){const s=integratePlayerMotor(v.vx,v.vz,0,0,1/fps);x+=s.dx;v=s;}results.push({walk,x});}for(const r of results){approx(r.walk,results[0].walk);approx(r.x,results[0].x);}assert.ok(results[0].x-results[0].walk<.28);
});
test('roll motion splits at exact end independent of frame rate',()=>{
 let all=[];for(const fps of [20,30,60,120]){let v={vx:0,vz:0},dx=0;for(let i=1;i<=fps;i++){const q=playerMotorSlices({...v,tx:0,tz:0,dt:1/fps,clock:i/fps,rollStart:0,rollUntil:.48,rollDx:1,rollDz:0,rollSpeed:10});dx+=q.dx;v=q;}all.push(dx);}for(const d of all)approx(d,all[0],1e-6);
});
test('universal field reserve drains actual sprint, not walking or paused or rolling, and preserves paid attacks',()=>{
 const m=createMeleeState();assert.ok(permitFieldSprint(m,{wanted:true,held:true}));
 stepMelee(m,4,{running:true,moving:true});approx(m.stamina,1-.065*4);
 const after=m.stamina;stepMelee(m,1,{rolling:true});approx(m.stamina,after);
 assert.ok(beginDefensiveRoll(m));approx(m.stamina,after-MELEE_CFG.rollCost);
 stepMelee(m,1,{moving:true});approx(m.stamina,after-MELEE_CFG.rollCost+.34*.70);
 const walking=m.stamina;stepMelee(m,0,{running:true});approx(m.stamina,walking);assert.ok(beginCharge(m,true));assert.ok(releaseCharge(m));assert.ok(m.stamina<walking);
 setMeleeConfig(m,BOSS_MELEE_CFG);const retained=m.stamina;setMeleeConfig(m,MELEE_CFG);approx(m.stamina,retained);
});
test('exhaustion prevents sprint cycling while held, release and recovery restore permission',()=>{
 const m=createMeleeState();restoreFieldStamina(m,.03);assert.equal(permitFieldSprint(m,{wanted:true,held:true}),false);updateFieldStamina(m,2,{moving:true});assert.ok(m.stamina>.14);assert.equal(permitFieldSprint(m,{wanted:true,held:true}),false);permitFieldSprint(m,{wanted:false,held:false});assert.equal(permitFieldSprint(m,{wanted:true,held:true}),true);
});
test('cold and exhaustion slow genuine recovery and climbing exerts effort; save normalization',()=>{
 const a=createMeleeState(),b=createMeleeState();restoreFieldStamina(a,.2);restoreFieldStamina(b,.2);updateFieldStamina(a,1,{resting:true});updateFieldStamina(b,1,{resting:true,recoveryMul:.55});assert.ok(a.stamina>b.stamina);
 const before=b.stamina;updateFieldStamina(b,2,{climbing:true,recoveryMul:.55});assert.ok(b.stamina<before);
 const s=fresh();s.vit.stamina=.42;ensureV4(s);approx(s.vit.stamina,.42);s.vit.stamina=-2;ensureV4(s);approx(s.vit.stamina,0);
 restoreFieldStamina(a,undefined);approx(a.stamina,1);
});

test('shorter field and boss rolls keep their original timing, finite stopping distance and frame-rate independence',()=>{
 function distance(cfg,fps,oldSpeed=cfg.rollSpeed){
   let v={vx:0,vz:0},dx=0,atEnd=0;
   for(let i=1;i<=fps*2;i++){
     const q=playerMotorSlices({...v,tx:0,tz:0,dt:1/fps,clock:i/fps,rollStart:0,rollUntil:cfg.rollDuration,rollDx:1,rollDz:0,rollSpeed:oldSpeed});
     dx+=q.dx;v=q;
     if(i/fps<=cfg.rollDuration)atEnd=dx;
   }
   return {dx,atEnd};
 }
 for(const [cfg,oldSpeed,oldTime] of [[MELEE_CFG,7.8,.56],[BOSS_MELEE_CFG,10,.48]]){
   assert.equal(cfg.rollDuration,oldTime);
   const old=distance(cfg,120,oldSpeed).dx,actual=distance(cfg,120).dx;
   assert.ok(actual>=3&&actual<=3.6,actual);
   assert.ok(actual/old<=.8);
   for(const fps of [20,30,60])approx(distance(cfg,fps).dx,actual,1e-6);
 }
});
