// Encounter-local parasite toxin. Only confirmed damaging bites contribute.
// Gameplay time is the sole clock; all presentation hints are optional and
// bounded. No damage over time, input lock, stun, camera command or RNG.
export const SECRET_TOXIN_CFG=Object.freeze({
 threshold:3,maxStacks:6,decaySeconds:5.5,
 onsetSeconds:.9,sustainSeconds:5.2,extraBiteSeconds:1.1,
 fadeSeconds:2,episodeHardCap:10.4,immunitySeconds:3.2,
 baseSeverity:.58,extraSeverity:.14,minMoveMul:.85
});
const C=SECRET_TOXIN_CFG;
const clamp=(v,min=0,max=1)=>Math.min(max,Math.max(min,v));
const smooth=n=>{const t=clamp(n);return t*t*(3-2*t);};
export function createSecretToxin(){
 return {time:0,stacks:0,nextDecay:Infinity,startedAt:null,fadeAt:0,endsAt:0,immuneUntil:0,severity:0};
}
export function resetSecretToxin(state){Object.assign(state,createSecretToxin());return state;}

function expire(state){
 if(state.startedAt!==null&&state.time>=state.endsAt){
  state.immuneUntil=state.endsAt+C.immunitySeconds;
  state.startedAt=null;state.stacks=0;state.severity=0;state.nextDecay=Infinity;
 }
 if(state.startedAt===null&&state.stacks>0&&state.time>=state.nextDecay){
  const lost=Math.floor((state.time-state.nextDecay)/C.decaySeconds)+1;
  state.stacks=Math.max(0,state.stacks-lost);
  state.nextDecay=state.stacks?state.nextDecay+lost*C.decaySeconds:Infinity;
 }
}
export function getSecretToxinEffects(state,{reducedMotion=false}={}){
 const active=state.startedAt!==null&&state.time<state.endsAt;
 const age=active?state.time-state.startedAt:0;
 const ramp=active?smooth(age/C.onsetSeconds):0;
 const fade=active?smooth((state.endsAt-state.time)/C.fadeSeconds):0;
 const intensity=active?clamp(state.severity*Math.min(ramp,fade)):0;
 const phase=active?(state.time>=state.fadeAt?'recovering':age<C.onsetSeconds?'onset':'dizzy'):state.time<state.immuneUntil?'cooldown':state.stacks?'exposed':'clear';
 return {
  active,phase,stacks:state.stacks,intensity,
  // Use this only for ordinary walking/running, NOT roll displacement, input,
  // attack windup, recovery or dodge/invulnerability timing.
  movementMul:1-(1-C.minMoveMul)*intensity,
  vignette:intensity*.20,
  blurPx:reducedMotion?0:intensity*.85,
  dizziness:reducedMotion?0:intensity,
  remaining:active?Math.max(0,state.endsAt-state.time):0
 };
}
export function noteSecretToxinBite(state,{successful=true,paused=false,evading=false}={}){
 if(!successful||paused||evading)return {accepted:false,onset:false,escalated:false,effects:getSecretToxinEffects(state)};
 expire(state);
 // A bite still deals its ordinary damage elsewhere during cooldown. Toxin
 // recovery cannot be extended forever by parasites surrounding the player.
 if(state.time<state.immuneUntil)return {accepted:false,onset:false,escalated:false,effects:getSecretToxinEffects(state)};
 const before=state.startedAt!==null,previousSeverity=state.severity;
 state.stacks=Math.min(C.maxStacks,state.stacks+1);
 state.nextDecay=state.time+C.decaySeconds;
 if(state.stacks===C.threshold&&!before){
  state.startedAt=state.time;
  state.fadeAt=state.time+C.onsetSeconds+C.sustainSeconds;
  state.endsAt=state.fadeAt+C.fadeSeconds;
  state.severity=C.baseSeverity;
 }else if(before){
  // Do not repeatedly rejuvenate or intensify the effect once fade has begun.
  if(state.time<state.fadeAt){
   state.severity=Math.max(state.severity,clamp(C.baseSeverity+(state.stacks-C.threshold)*C.extraSeverity));
   state.endsAt=Math.min(state.startedAt+C.episodeHardCap,state.endsAt+C.extraBiteSeconds);
   state.fadeAt=state.endsAt-C.fadeSeconds;
  }
 }
 return {accepted:true,onset:!before&&state.startedAt!==null,escalated:before&&state.severity>previousSeverity,effects:getSecretToxinEffects(state)};
}
export function stepSecretToxin(state,dt,{paused=false,reducedMotion=false}={}){
 if(!paused&&Number.isFinite(dt)&&dt>0){state.time+=dt;expire(state);}
 return getSecretToxinEffects(state,{reducedMotion});
}
