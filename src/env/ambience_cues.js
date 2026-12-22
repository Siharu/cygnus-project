// Authored quiet moments; never alter story flags, weather, AI perception or saves.
const cue=(peak,attack,hold,release,cooldown=12)=>Object.freeze({peak,attack,hold,release,cooldown});
export const AMBIENCE_CUES=Object.freeze({
 emptyPosts:cue(.63,.65,1.7,2.1),overlook:cue(.36,.9,1.8,2.2),unmarkedCompound:cue(.58,.8,1.8,2.4),
 stranger:cue(.73,.42,2.2,1.9),streetStill:cue(.39,.75,1.3,1.7),streetSteps:cue(.65,.30,1.45,1.85),
 streetDoor:cue(.61,.32,1.2,1.8),cornerLook:cue(.85,.42,1.65,1.65),behind:cue(.86,.22,.95,1.15),
 treeLine:cue(.76,.40,1.7,2.7),erina:cue(.85,.65,1.85,1.7),receiverKnock:cue(.65,.36,1.65,1.7),
 blackRain:cue(.50,.80,2.0,2.4,40),undergroundFall:cue(.88,.35,2.4,2.5,25),mushroomReveal:cue(.64,.75,2.0,2.6,30),cavePresence:cue(.46,.42,1.55,2.1,45),
});
const clamp=x=>Number.isFinite(x)?Math.max(0,Math.min(1,x)):0;
const smooth=x=>{const k=clamp(x);return k*k*(3-2*k);};
export function withdrawalEnvelope(profile,elapsed){
 if(!profile||!Number.isFinite(elapsed)||elapsed<=0)return 0;
 const {peak,attack,hold,release}=profile;
 if(elapsed<attack)return peak*smooth(elapsed/attack);
 if(elapsed<attack+hold)return peak;
 if(elapsed>=attack+hold+release)return 0;
 return peak*(1-smooth((elapsed-attack-hold)/release));
}
export function createWithdrawalDirector(){
 const running=new Map(),lastCue=new Map();let scope=null;
 function clear(){running.clear();scope=null;}
 function cue(name,at,context){
  const p=Object.hasOwn(AMBIENCE_CUES,name)?AMBIENCE_CUES[name]:null;
  if(!p||!Number.isFinite(at)||context==null)return false;
  if(scope!==context){running.clear();scope=context;}
  if(at-(lastCue.get(name)??-Infinity)<p.cooldown)return false;
  lastCue.set(name,at);running.set(name,{at,p});return true;
 }
 function weight(now,context,blocked=false){
  if(blocked||!Number.isFinite(now)||scope!==context){clear();return 0;}
  let level=0;for(const [name,e] of running){const age=now-e.at;if(age>=e.p.attack+e.p.hold+e.p.release){running.delete(name);continue;}level=Math.max(level,withdrawalEnvelope(e.p,age));}return level;
 }
 return {cue,weight,clear};
}
export function withdrawalMix(weight,out={}){
 const w=clamp(weight);
 out.nature=1-.94*w;out.air=1-.72*w;out.presence=1-.36*w;
 out.airLP=18000*Math.pow(3800/18000,w);return out;
}
