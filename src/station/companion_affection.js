// Visual candidate; keep existing companion approach/contact and paired-lift
// authority. No save changes. Use independent timer for a short pet reaction.
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
export function affectionPetFrame(animal,age,duration=2){
 const f=Math.floor(clamp(Number.isFinite(age)?age:0,0,duration)*24);
 if(animal==='Bimo'){
  if(f<10)return {row:7,frame:0};
  const seq=[0,1,2,3,4,3,2,1];return {row:7,frame:seq[Math.floor(f*.66)%seq.length]};
 }
 if(animal==='Shu'){
  if(f<8)return {row:8,frame:0};
  if(f>=39)return {row:5,frame:clamp(Math.round((f-39)/9*4),0,4)};
  return {row:8,frame:[0,1,2,3,4,3,2,1][Math.floor(f*.4)%8]};
 }
 return null;
}
export const GREETING_SECONDS=Object.freeze({Bimo:2.5,Shu:2});
export function greetingFrame(animal,age){
 if(!Object.hasOwn(GREETING_SECONDS,animal))return null;const duration=GREETING_SECONDS[animal];
 return Math.min(Math.round(duration*24)-1,Math.floor(clamp(Number.isFinite(age)?age:0,0,duration)*24));
}
// Deliberate affectionate greeting should only be staged safely. Host game
// owns navigation, interaction locks/interruptions, and cooldown persistence.
export function canOfferGreeting({animal,near=false,calm=false,busy=false,pursuit=false,combat=false,safeGround=false,cooldown=0}={}){
 return Object.hasOwn(GREETING_SECONDS,animal)&&near&&calm&&safeGround&&!busy&&!pursuit&&!combat&&cooldown<=0;
}

// Candidate selector for existing paired-lift state machine; pure presentation.
const FPS=24;
const LIFT=["r8f1", "r8f1", "r8f1", "r8f1", "r8f2", "r8f2", "r8f2", "r1f4", "r1f4", "r1f4", "r1f3", "r1f3", "r9f1", "r9f1", "r9f1", "r9f2", "r9f2", "r9f2", "r9f3", "r9f3", "r9f3", "r9f4", "r9f4", "r9f4", "r3f2", "r3f2", "r3f2", "r6f2", "r6f2", "r6f2", "r6f3", "r6f3", "r6f3", "r6f4", "r6f4", "r6f4"], HOLD=["r6f4", "r6f4", "r6f4", "r6f4", "r6f4", "r6f4", "r6f4", "r6f4", "r6f5", "r6f5", "r6f5", "r6f5", "r6f5", "r6f5", "r6f4", "r6f4", "r6f4", "r6f4", "r6f4", "r6f4", "r6f4", "r6f4", "r6f4", "r6f3", "r6f3", "r6f3", "r6f3", "r6f3", "r6f3", "r6f4", "r6f4", "r6f4", "r6f4", "r6f4", "r6f4", "r6f4"], LOWER=["r6f4", "r6f4", "r6f4", "r6f4", "r6f4", "r6f4", "r6f4", "r6f4", "r6f3", "r6f3", "r6f3", "r6f3", "r6f3", "r6f2", "r6f2", "r6f2", "r6f2", "r3f2", "r3f2", "r3f2", "r3f2", "r3f3", "r3f3", "r3f3", "r3f3", "r3f4", "r3f4", "r3f4", "r3f1", "r3f1", "r3f1", "r3f1", "r1f3", "r1f3", "r1f3", "r1f3"], SETTLE=["r1f4", "r1f4", "r1f4", "r1f4", "r1f4", "r1f5", "r1f5", "r1f5", "r1f5", "r1f5", "r8f2", "r8f2", "r8f2", "r8f2", "r8f1", "r8f1", "r8f1", "r8f1"];
export function shuPickupReaction({phase,amount=0,holdAge=0,settleAge=0}={}){
 if(!['lifting','held','lowering','done'].includes(phase))return null;
 const p=clamp(Number.isFinite(amount)?amount:0,0,1);
 let id;
 if(phase==='lifting')id=LIFT[Math.min(LIFT.length-1,Math.floor(p*LIFT.length))];
 else if(phase==='held')id=HOLD[Math.floor(Math.max(0,Number.isFinite(holdAge)?holdAge:0)*FPS)%HOLD.length];
 else if(phase==='lowering')id=LOWER[Math.min(LOWER.length-1,Math.floor((1-p)*LOWER.length))];
 else id=SETTLE[Math.min(SETTLE.length-1,Math.floor(Math.max(0,Number.isFinite(settleAge)?settleAge:0)*FPS))];
 const m=/^r(\d+)f(\d+)$/.exec(id);
 return {row:+m[1],frame:+m[2]-1,id};
}

// Support anchor is frame-specific, using source-art pixels, not a stretched
// standing silhouette. x is relative to visible crop; y is above sole line.
export const SHU_BELLY_ANCHORS=Object.freeze({
 r8f1:[.50,24],r8f2:[.50,24],r8f3:[.50,24],r8f4:[.50,24],
 r1f3:[.50,26],r1f4:[.48,26],r1f5:[.50,25],r1f6:[.50,25],
 r9f1:[.51,27],r9f2:[.51,27],r9f3:[.51,26],r9f4:[.51,27],r9f5:[.51,26],
 r3f1:[.51,26],r3f2:[.51,27],r3f3:[.51,27],r3f4:[.51,27],r3f5:[.51,26],
 r6f1:[.51,27],r6f2:[.51,27],r6f3:[.51,27],r6f4:[.50,27],r6f5:[.51,21]
});

// Scene voice and action voice are separate events. A pet/lift invitation should
// not cause the pen's arrival whimper/hiding cue to play again as it finishes.
// The caller resets this transient state when the actor is no longer present.
export function updateCompanionVoice(state,animal,{pen=null,action=null,token=null,range=Infinity}={},play){
 if(state.pen!==pen){state.pen=pen;state.penPlayed=false;}
 if(state.action!==action||state.token!==token){
  state.action=action;state.token=token;state.actionPlayed=false;
 }
 const cue=action==='greeting'||action==='pet'&&animal==='Bimo'?animal+'_greeting':
  animal==='Shu'&&(action==='pet'||action==='lift')?'Shu_soft_reply':null;
 if(action){
  if(cue&&!state.actionPlayed&&range<7&&play?.(cue,range,6)){
   state.actionPlayed=true;
   // A completed affection cue itself acknowledges the animal, so do not
   // emit a stale introductory pen voice immediately afterwards.
   if(pen)state.penPlayed=true;
  }
  return;
 }
 if(pen&&!state.penPlayed&&range<7&&play?.(pen,range,6))state.penPlayed=true;
}

// After the *successful* first collar inspection, the story releases Shu to
// the exterior base. Keep her physical ground pose until this depot visit
// ends instead of removing her at the next render frame. Transient only:
// there is deliberately no save flag, no companion choice and no new quest.
const SHU_RELEASE_SCENE='0:9:depot';
export function createShuReleasePresence(){
 let ground=null;
 return {
  remember({scene,animal,wasMet,met,recruited,at}={}){
   if(scene!==SHU_RELEASE_SCENE||animal!=='Shu'||wasMet||met!==true||recruited||!Number.isFinite(at?.x)||!Number.isFinite(at?.z))return false;
   ground=Object.freeze({x:at.x,z:at.z});
   return true;
  },
  at({scene,met,recruited}={}){
   if(scene!==SHU_RELEASE_SCENE||met!==true||recruited)ground=null;
   return ground;
  },
  clear(){ground=null;}
 };
}
export function companionPenVoice({animal,building,pinned,released}={}){
 if(!pinned||released)return null;
 return animal==='Bimo'&&building==='shed'?'Bimo_shed_whimper':
  animal==='Shu'&&building==='depot'?'Shu_hiding':null;
}
