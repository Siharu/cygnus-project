// Human-like afflicted decision layer. The legacy "infected_*" keys are storage/
// asset aliases, not a claim about the nature or intelligence of these people.
// Pure, per-actor and independent of the animal alert/pack ladder. The caller
// remains responsible for real sensory queries, navigation, animation availability,
// attack contact, safe zones, scripted encounters and player-facing dialogue.
const ROLES = Object.freeze({
  infected_think: Object.freeze({routine:'survey', routineAnim:'idle', encounter:'observe', boundary:1.1, resolve:0.82, greet:false}),
  infected_talk:  Object.freeze({routine:'stand', routineAnim:'idle', encounter:'greet', boundary:.84, resolve:.58, greet:true}),
  infected_trick: Object.freeze({routine:'listen', routineAnim:'idle', encounter:'greet', boundary:.88, resolve:.74, greet:true}),
  infected_build: Object.freeze({routine:'work', routineAnim:'build_01', encounter:'observe', boundary:1.18, resolve:.68, greet:false}),
  infected_see:   Object.freeze({routine:'survey', routineAnim:'idle', encounter:'observe', boundary:1.14, resolve:.54, greet:false}),
  infected_glitch:Object.freeze({routine:'pause', routineAnim:'idle', encounter:'observe', boundary:1.02, resolve:.62, greet:false}),
});
const finite = Number.isFinite;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const point = v => v && finite(v.x) && finite(v.z) ? {x:v.x,z:v.z} : null;
const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
function hash(value) {
  let h=2166136261;
  for (const ch of String(value)) h=Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return (h>>>0)/4294967295;
}
function newMemory() { return {last:null,age:Infinity,aggression:0}; }

export function createAfflictedMind(kind, {id=kind}={}) {
  const role = ROLES[kind];
  if (!role) return null;
  const seed = hash(id);
  return {
    kind, id, role, seed, elapsed:0, mode:'idle', modeTime:0, cueCooldown:0,
    pressure:0, warnedFor:null, warningTime:0, socialTime:0, withdrawTime:0,
    boundaryScale:.9+hash(id+'|space')*.2,
    caution:role.resolve*.8+hash(id+'|resolve')*.2,
    phase:seed*9,
    player:newMemory(), husk:newMemory(),
  };
}

// Inputs include raw visible contact positions or, for hearing, an OPTIONAL
// separate estimate. Deliberately ignore raw x/z while merely hearing.
// Being struck conveys danger, but does not magically reveal an unseen actor.
function remember(mem, contact, dt) {
  mem.age += dt;
  mem.aggression = Math.max(0, mem.aggression-dt);
  const seen=contact?.seen===true;
  if (seen) {
    const where=point(contact);
    if (where) { mem.last=where; mem.age=0; }
  } else if (contact?.heard===true) {
    const approximate=point(contact.estimate);
    if (approximate && mem.age>.45) {mem.last=approximate;mem.age=0;}
  }
  if (contact?.attacked===true || (seen && contact?.threatening===true)) mem.aggression=5.5;
  if (mem.age>6) mem.last=null;
  return seen && point(contact)!==null;
}
function retreatGoal(self, threat, mind) {
  if (!point(self) || !point(threat)) return null;
  let dx=self.x-threat.x, dz=self.z-threat.z;
  if (Math.hypot(dx,dz)<.001) {
    dx=Math.cos(mind.phase); dz=Math.sin(mind.phase);
  }
  const d=Math.hypot(dx,dz), x=self.x+dx/d*3.8, z=self.z+dz/d*3.8;
  // Small bounded movement intent, not pathfinding or an exact hiding spot.
  const home=finite(self.homeX)&&finite(self.homeZ)?{x:self.homeX,z:self.homeZ}:null;
  if (home && distance(home,{x,z})>22 && distance(home,threat)>distance(self,threat)) return home;
  return {x,z};
}
function choose(mind,dt,mode,options={}) {
  const changed=mode!==mind.mode;
  mind.modeTime=changed?0:mind.modeTime+dt;
  mind.mode=mode;
  const want=options.cue??null;
  let cue=null;
  if (want && changed && mind.cueCooldown<=0) {cue=want;mind.cueCooldown=4.5;}
  return {
    mode, anim:options.anim??null, goal:options.goal??null, face:options.face??null,
    cue, hostile:options.hostile===true, target:options.target??null,
  };
}
function routine(mind,dt) {
  const phase=(mind.elapsed+mind.phase)%10;
  if (mind.role.routine==='work' && phase<6.5)
    return choose(mind,dt,'work',{anim:'build_01'});
  if (mind.role.routine==='survey' && phase<3.4)
    return choose(mind,dt,'watch',{anim:'idle'});
  if (mind.role.routine==='listen' && phase<2.2)
    return choose(mind,dt,'listen',{anim:'idle'});
  if (mind.role.routine==='pause' && phase<4.2)
    return choose(mind,dt,'idle',{anim:'idle'});
  // "routine" hands control back to the local route/patrol endpoint; the
  // stationary work/social pauses above stop everyone using identical loops.
  return choose(mind,dt,'routine');
}

/**
 * Evaluate one afflicted individual's locally known circumstances.
 * contact: {seen, heard, x, z, estimate?, threatening?, attacked?, safe?};
 * `threatening` MUST represent an actually witnessed hostile act, not proximity.
 * actor: {x,z,homeX,homeZ,health,maxHealth,canWithdraw?}
 * output: {mode, anim, goal, face, cue, hostile, target}
 * cue is a semantic one-shot request for a future NPC channel; not narration,
 * an audio event, proof of identity, or authorization to invent remembered words.
 */
export function stepAfflictedMind(mind,input={},dt=0) {
  if (!mind || !mind.role) return {mode:'idle',anim:'idle',goal:null,face:null,cue:null,hostile:false,target:null};
  dt=finite(dt)?clamp(dt,0,.5):0;
  const self=input.actor || {};
  const from=point(self);
  const p=input.player, h=input.husk;
  const seeP=remember(mind.player,p,dt), seeH=remember(mind.husk,h,dt);
  mind.elapsed+=dt; mind.cueCooldown=Math.max(0,mind.cueCooldown-dt);
  const near=clamp((input.crowdDist??3.7)*mind.role.boundary*mind.boundaryScale,2.0,5.0);
  const range=clamp(input.attackRange??2,1.0,3.0);
  const tell=clamp(input.tellSec??1.7,1.5,4);
  const pHere=seeP?point(p):null, hHere=seeH?point(h):null;
  const dp=from&&pHere?distance(from,pHere):Infinity;
  const dh=from&&hHere?distance(from,hHere):Infinity;
  // Health matters to a decision, but not lore or intelligence. Runtime owns
  // the actual damage and route checks.
  const healthRatio=finite(self.health)&&finite(self.maxHealth)&&self.maxHealth>0?
    clamp(self.health/self.maxHealth,0,1):1;
  const canWithdraw=self.canWithdraw!==false;
  if (input.calm) {
    mind.pressure=0;mind.warnedFor=null;mind.warningTime=0;
    return choose(mind,dt,'idle',{anim:'idle'});
  }
  const talk=mind.kind==='infected_talk', trick=mind.kind==='infected_trick';
  const directive=input.contactMode==='retreat'?'withdraw':input.contactMode;
  const resetWarning=()=>{mind.warnedFor=null;mind.warningTime=0;};
  const retreatFrom=(known,target,cue)=>{
    resetWarning();mind.pressure=0;mind.socialTime=0;
    mind.withdrawTime=Math.max(mind.withdrawTime,3);
    if(known)return choose(mind,dt,'withdraw',{face:known,goal:retreatGoal(self,known,mind),target,cue});
    return choose(mind,dt,'routine');
  };
  const pursue=(known,target='player')=>{
    if(mind.warnedFor!==target){mind.warnedFor=target;mind.warningTime=0;}
    mind.warningTime+=dt;
    if(mind.warningTime>=tell)return choose(mind,dt,target==='husk'?'defend':'hunt',{
      face:known,hostile:true,target,cue:target==='husk'?'brace_against_husk':'commit_to_human'});
    return choose(mind,dt,'warn',{face:known,anim:'idle',hostile:false,target,cue:'visible_warning'});
  };
  // Human prey normally takes priority. A directly perceived near Husk is
  // a real immediate danger, not a magically transmitted species alarm.
  const immediateHusk=hHere&&dh<=range+1.3;
  if (talk && (hHere&&dh<11 || mind.husk.last&&mind.husk.age<2.4)) {
    return retreatFrom(hHere||mind.husk.last,'husk','withdraw_from_husk');
  }
  if (immediateHusk || (!pHere && hHere && dh<6)) {
    if (healthRatio>.45 && (immediateHusk || !canWithdraw))return pursue(hHere,'husk');
    return retreatFrom(hHere,'husk','withdraw_from_husk');
  }
  if (p?.safe===true) {
    resetWarning();mind.pressure=0;mind.socialTime=0;
    return routine(mind,dt);
  }
  mind.withdrawTime=Math.max(0,mind.withdrawTime-dt);
  // Explicit withdrawal from an ended or rejected social exchange does not
  // turn the person into a persistent pursuer. Real sight/last sight only.
  // This never overrides immediate Husk danger (above).
  if ((talk||trick)&&directive==='withdraw') {
    mind.withdrawTime=5;
    return retreatFrom(pHere||mind.player.last,'player','conversation_ended');
  }
  if ((talk||trick)&&mind.withdrawTime>0) {
    resetWarning();
    const known=pHere||mind.player.last;
    if(known)return choose(mind,dt,'withdraw',{face:known,goal:retreatGoal(self,known,mind),target:'player'});
    return routine(mind,dt);
  }
  if (!pHere) {
    mind.pressure=Math.max(0,mind.pressure-dt*1.3);
    // Hearing never provides exact x/z, and loss of sight cannot commit
    // a new swing. Observe a briefly remembered threat, then return.
    resetWarning();mind.socialTime=0;
    if(mind.player.aggression>0&&mind.player.last&&mind.player.age<3) {
      if(talk)return retreatFrom(mind.player.last,'player','back_away_from_aggressor');
      return choose(mind,dt,'cautious',{face:mind.player.last,anim:'idle'});
    }
    if(p?.heard===true)return choose(mind,dt,'listen',{anim:'idle'});
    return routine(mind,dt);
  }

  // Talk tries to speak as a person, but never strikes—even when crowded,
  // injured, deliberately hit, or unable to find a clear escape path.
  if(talk){
    resetWarning();
    if(mind.player.aggression>0||healthRatio<.52)return retreatFrom(pHere,'player','back_away_from_aggressor');
    if(directive==='hold') {
      // Dialogue controller may present genuine attempts at conversation;
      // this does NOT cancel the need to flee an unsafe close contact.
      if(dp<near*.5)return retreatFrom(pHere,'player','request_space');
      return choose(mind,dt,'greet',{face:pHere,anim:'talk',cue:'greeting'});
    }
    if(dp<near) {
      mind.pressure+=dt;
      if(dp<near*.6&&mind.pressure>.45 || mind.pressure>1.8)return retreatFrom(pHere,'player','request_space');
      return choose(mind,dt,'warn',{face:pHere,anim:'talk',cue:'request_space'});
    }
    mind.pressure=Math.max(0,mind.pressure-dt*1.4);
    // A failed exchange has a finite social window; do not stand forever
    // calling after an uninterested stranger.
    if(dp<7.8){
      mind.socialTime+=dt;
      if(mind.socialTime>6)return retreatFrom(pHere,'player','conversation_ended');
      return choose(mind,dt,'greet',{face:pHere,anim:'talk',cue:'greeting'});
    }
    mind.socialTime=0;
    return choose(mind,dt,'watch',{face:pHere,anim:'idle'});
  }

  if(mind.player.aggression>0&&healthRatio<.52&&canWithdraw)
    return retreatFrom(pHere,'player','back_away_from_aggressor');
  // A controlled social encounter takes priority over a predatory approach
  // only for Trick; getting struck cancels the pretense. No luring line is
  // invented here. The separate encounter controller owns every spoken fact.
  if(trick && directive==='hold' && mind.player.aggression<=0) {
    resetWarning();mind.socialTime=0;
    return choose(mind,dt,'greet',{face:pHere,anim:'idle',cue:'ambiguous_greeting'});
  }
  if(trick && directive!=='attack' && mind.player.aggression<=0 && mind.warnedFor!=='player') {
    // A short non-hostile greeting window gives the real-time encounter
    // system a chance to claim this actor. A dialogue cannot be guaranteed
    // everywhere; an unclaimed encounter falls back to a normal telegraph.
    mind.socialTime+=dt;
    if(mind.socialTime<6&&dp>range+.2)
      return choose(mind,dt,'greet',{face:pHere,anim:'idle',cue:'ambiguous_greeting'});
  }
  // All other existing human-looking predators prefer perceived living
  // human prey. The wind-up, collision and actual damage remain separate.
  // No automatic identity note, speech, or secret knowledge.
  return pursue(pHere,'player');
}
