// Species-specific readable attacks. All timers use simulation time; each
// commitment can resolve at most once and spends its cooldown even if evaded.
import { clearContact } from './enemy_contact.js';
import { playerFacingActor } from './enemy_senses.js';

export const POUND = Object.freeze({radius:4.35, trigger:3.8, windup:1.05, recovery:.82, cooldown:7.8, stagger:.72});
export const DESPERATION = Object.freeze({range:9.5, windup:.70, rush:1.2, speed:7.4, chaseSpeed:5.8, watchDistance:3.1, slice:.50, recovery:.55, cooldown:6.5});

export function tickSpecialCooldown(actor, dt) {
  actor.specialCool=Math.max(0,(actor.specialCool||0)-Math.max(0,dt));
}
export function cancelSpecial(actor) {
  if (!actor.specialMove) return;
  const cd=actor.specialMove.kind==='pound'?POUND.cooldown:DESPERATION.cooldown;
  actor.specialCool=Math.max(actor.specialCool||0,cd);
  actor.specialMove=null;
}

export function playerWatches(actor, player, world, cos=.788) {
  return clearContact(actor,player,world)&&playerFacingActor(player.x,player.z,player.hx??0,player.hz??1,actor.x,actor.z,cos);
}
export function noUsableGlowLight(env, light) {
  // Daylight supplies Glowbub even if all streetlamps are switched off.
  return env.daylight<.65 && !light;
}
export function poundChance(distance) {
  // Strongest near the point of impact, never a guaranteed knockdown.
  return distance>=POUND.radius?0:Math.max(.18,.82-.64*distance/POUND.radius);
}

export function stepPound(a,dt,{tracked, safe, calm, exposed, distance, evading, random=Math.random}) {
  let m=a.specialMove;
  if(m && m.kind!=='pound')return;
  if(m&&(safe||calm)){cancelSpecial(a);return 'cancel';}
  if(!(dt>0))return;
  if(!m){
    if(!tracked||safe||calm||!exposed||distance>POUND.trigger||a.specialCool>0||a.atkT>0||a.state==='scream')return;
    a.specialMove={kind:'pound',phase:'windup',left:POUND.windup};
    return 'tell';
  }
  const before=m.left;m.left=Math.max(0,before-dt);
  if(m.left>0)return;
  if(m.phase==='windup'){
    m.phase='recovery';m.left=POUND.recovery;
    a.specialCool=POUND.cooldown;
    if(distance>=POUND.radius||!exposed)return 'impact';
    if(evading?.(Math.max(0,dt-before)))return 'evaded';
    return random()<poundChance(distance)?'stagger':'impact';
  }
  a.specialMove=null;
  return 'done';
}

export function stepDesperation(a,dt,{desperate, chasing, watched, exposed, safe, calm, distance, attackRange, evading, aligned=true}) {
  let m=a.specialMove;
  if(m && m.kind!=='desperate')return;
  // A completed slice is already spent. Finish recovery even if the Drifter
  // turns toward it; do not grant a second contact by breaking the gaze.
  if(m&&m.phase!=='recovery'&&(!desperate||watched||!exposed||safe||calm)){
    cancelSpecial(a);return 'cancel';
  }
  if(!(dt>0))return;
  if(!m){
    if(!desperate||!chasing||watched||!exposed||safe||calm||distance>DESPERATION.range||a.specialCool>0||a.cool>0||a.atkT>0)return;
    a.specialMove={kind:'desperate',phase:'windup',left:DESPERATION.windup};
    return 'tell';
  }
  const before=m.left;m.left=Math.max(0,before-dt);
  if(m.phase==='rush' && distance<=attackRange+.03){m.phase='slice';m.left=DESPERATION.slice;return 'slice';}
  if(m.left>0)return;
  if(m.phase==='windup'){m.phase='rush';m.left=DESPERATION.rush;return 'rush';}
  if(m.phase==='rush'){cancelSpecial(a);return 'cancel';}
  if(m.phase==='slice'){
    m.phase='recovery';m.left=DESPERATION.recovery;
    a.specialCool=DESPERATION.cooldown;
    if(distance>attackRange+.12||!aligned)return 'miss';
    if(evading?.(Math.max(0,dt-before)))return 'evaded';
    return 'sliceHit';
  }
  a.specialMove=null;
  return 'done';
}

// Native Glowbub run and walk footfalls follow measured displacement. The
// longer frantic gait has a higher cadence, but collision still stops motion.
export function glowGaitFrame(actor,distance,dt,clip){
  const running=clip.cols>=8,stride=running?2.4:2.8,cap=running?24:18;
  actor.glowFoot=((actor.glowFoot||0)+Math.min(Math.max(0,distance)/stride,Math.max(0,dt)*cap/clip.cols))%1;
  return Math.floor(actor.glowFoot*clip.cols);
}

// Existing Bloater attack sheet includes a mouth-opening roar. For this
// different attack only use its closed-mouth braced postures (frames 0-2).
export function poundPose(move,reduced=false){
  const u=1-move.left/(move.phase==='windup'?POUND.windup:POUND.recovery);
  if(move.phase==='windup')return {frame:u<.35?0:1,compress:reduced?0:.04+.08*u};
  return {frame:u<.28?2:u<.65?1:0,compress:reduced?0:.23*Math.max(0,1-u)};
}


// Frames 0–5 unfold and propel the mouth. Frame 6 is the exact gameplay
// contact, then 7–9 physically retract the stalk and close the shutters.
export function glowLashFrame(move,cols=10){
  if(!move)return 0;
  const clamp=x=>Math.min(1,Math.max(0,x));
  const frame=move.phase==='recovery'?6+Math.floor(clamp(1-move.left/DESPERATION.recovery)*4):Math.floor(clamp(1-move.left/DESPERATION.slice)*6);
  return Math.min(cols-1,move.phase==='recovery'?Math.min(9,frame):Math.min(5,frame));
}

// Source cells have two pixels of shared bakeCell padding. Scale the padded
// mesh by the real atlas dimensions so the wider attack never shrinks the
// creature, moves its body/feet, or changes its actual collision radius.
export function glowSpriteScale(clip){return {x:((clip.cw??96)+2)/98,y:((clip.ch??96)+2)/98};}
