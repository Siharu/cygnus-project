// A single normalized reserve owned by the existing melee state, across all
// maps. This is short-term exertion, not a second food or warmth meter.
export const FIELD_STAMINA=Object.freeze({sprintCost:.065,climbCost:.023,idleRecovery:.34,walkMultiplier:.70,restMultiplier:1.18,sprintStart:.14,sprintStop:.025});
export const normalizeStamina=(v,fallback=1)=>Number.isFinite(v)?Math.min(1,Math.max(0,v)):fallback;
// Release the sprint key after reaching the reserve floor. Recover enough for
// another meaningful sprint; never oscillate run/walk each frame at zero.
export function permitFieldSprint(m,{wanted=false,held=wanted}={}){
 const amount=normalizeStamina(m.stamina);
 if(!held){m.sprintBlocked=false;m.sprintEngaged=false;return false;}
 if(!wanted){m.sprintEngaged=false;return false;}
 if(m.sprintBlocked)return false;
 if(amount<(m.sprintEngaged?FIELD_STAMINA.sprintStop:FIELD_STAMINA.sprintStart)){
  m.sprintBlocked=true;m.sprintEngaged=false;return false;
 }
 m.sprintEngaged=true;return true;
}
export function updateFieldStamina(m,dt,{sprinting=false,moving=false,resting=false,climbing=false,rolling=false,recoveryMul=1}={}){
 if(!Number.isFinite(dt)||dt<=0||rolling)return normalizeStamina(m.stamina);
 const condition=Number.isFinite(recoveryMul)?Math.max(.35,Math.min(1.3,recoveryMul)):1;
 const drain=FIELD_STAMINA.sprintCost;
 const extra=1+.45*Math.max(0,1-condition);
 const rate=sprinting?-drain*extra:climbing?-FIELD_STAMINA.climbCost*extra:FIELD_STAMINA.idleRecovery*condition*(resting?FIELD_STAMINA.restMultiplier:moving?FIELD_STAMINA.walkMultiplier:1);
 m.stamina=normalizeStamina(normalizeStamina(m.stamina)+rate*dt);
 return m.stamina;
}
export function restoreFieldStamina(m,saved){
 m.stamina=normalizeStamina(saved);m.sprintBlocked=false;m.sprintEngaged=false;
 return m.stamina;
}
