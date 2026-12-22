// Individual instincts: deterministic per spawn ID, not a random dice roll
// every animation frame. Species rules and the scripted pursuit remain
// authoritative; these modest differences apply inside normal city AI.
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
function seedOf(key){
 let state=2166136261;
 for(const c of String(key||'husk'))state=Math.imul(state^c.charCodeAt(0),16777619)>>>0;
 return state||1;
}
function random(seed,step=0){
 let n=Math.imul((seed+Math.imul(step+1,0x9e3779b9))>>>0,0x85ebca6b);
 n=Math.imul(n^(n>>>13),0xc2b2ae35);return ((n^(n>>>16))>>>0)/4294967296;
}
const INSTINCTS={
 watchful:{reaction:.32,patience:1.03,pace:.97,recovery:1.10,stalkFor:.62,stalkGap:2.8},
 wary:{reaction:.65,patience:.87,pace:.91,recovery:1.24,stalkFor:1.05,stalkGap:3.5},
 stalker:{reaction:.46,patience:1.18,pace:.95,recovery:1.14,stalkFor:.92,stalkGap:3.1},
 impulsive:{reaction:.10,patience:.92,pace:1.025,recovery:.93,stalkFor:.12,stalkGap:2.25}
};
const KINDS={
 skoth:['stalker','watchful','wary','stalker'],
 jawie:['impulsive','impulsive','watchful','stalker'],
 white:['wary','stalker','watchful'],
 noire:['watchful','stalker','impulsive','wary'],
 bloater:['wary','watchful','impulsive'],
 disabled_blind:['watchful','wary','stalker'],
 disabled_deaf:['watchful','stalker','impulsive'],
 disabled_crippled:['stalker','wary','watchful'],
 glowbub:['watchful','wary','impulsive'],
};
export function createTemperament(id,kind=''){
 const seed=seedOf(kind+':'+id),choices=KINDS[kind]||Object.keys(INSTINCTS),mode=choices[Math.min(choices.length-1,Math.floor(random(seed,0)*choices.length))];
 const v=INSTINCTS[mode],j=(i,k)=>(random(seed,i)-.5)*k;
 return Object.freeze({
  mode,seed,side:random(seed,1)<.5?-1:1,
  reaction:Math.max(.04,v.reaction+j(2,.20)),
  patience:clamp(v.patience+j(3,.15),.82,1.25),
  pace:clamp(v.pace+j(4,.07),.86,1.07),
  recovery:clamp(v.recovery+j(5,.16),.88,1.32),
  noiseAngle:.14+random(seed,6)*.20,
  noiseRange:.12+random(seed,7)*.16,
  listenEvery:.64+random(seed,8)*.55,
  stalkFor:Math.max(.06,v.stalkFor+j(9,.20)),
  stalkGap:Math.max(1.9,v.stalkGap+j(10,.65)),
  searchAngle:(random(seed,11)-.5)*.6,
 });
}
// Deliberately do not modify damage, health, contact distances, special
// species senses or hit frames. A tell can be longer, never shorter.
export function individualProfile(profile,trait){
 if(!trait)return profile;
 const p={...profile};
 p.tellSec=Math.max(1.5,profile.tellSec??1.6)+trait.reaction;
 if(Number.isFinite(profile.patrolSpeed))p.patrolSpeed=profile.patrolSpeed*trait.pace;
 if(Number.isFinite(profile.searchSpeed))p.searchSpeed=profile.searchSpeed*(.94+.06*trait.pace);
 if(Number.isFinite(profile.chaseSpeed))p.chaseSpeed=profile.chaseSpeed*trait.pace;
 if(Number.isFinite(profile.returnSpeed))p.returnSpeed=profile.returnSpeed*(.90+.10*trait.pace);
 p.loseSightSec=Math.max(.8,(profile.loseSightSec??1.8)*trait.patience);
 p.searchSec=Math.max(3.5,(profile.searchSec??8)*trait.patience);
 if(Number.isFinite(profile.attackCool))p.attackCool=Math.max(.8,profile.attackCool*trait.recovery);
 // Jawie's species burst stays distinct, but its breathing space varies.
 if(Number.isFinite(profile.restDur))p.restDur=Math.max(.6,profile.restDur*trait.recovery);
 return p;
}
// Inaccurate sound bearing inferred once per listening interval. Error
// grows with range/weakness/obstruction; the blind Husk can still locate
// a noise very close to it but never magically knows a hidden exact X/Z.
export function heardEstimate(trait,serial,actorX,actorZ,soundX,soundZ,confidence=1,covered=false,out={}){
 const dx=soundX-actorX,dz=soundZ-actorZ,d=Math.hypot(dx,dz);
 const seed=trait?.seed??17321,strength=1-clamp(confidence,0,1);
 const uncertainty=(.55+strength*.80)*(covered?1.52:1);
 const close=clamp(d/4,.14,1);
 const ang=(Math.atan2(dz,dx)+(trait?.side??1)*.035+
   (random(seed,serial*3+51)-.5)*2*(trait?.noiseAngle??.25)*uncertainty*close);
 const radial=(random(seed,serial*3+52)-.5)*2*(trait?.noiseRange??.18)*uncertainty*close;
 // At close range retain a small bounded error, never a distant phantom.
 const r=Math.max(.05,d*(1+radial));
 out.x=actorX+Math.cos(ang)*r;out.z=actorZ+Math.sin(ang)*r;
 return out;
}
// A close pursuit is not a single button held down. Each animal can slow,
// pause to assess a visible victim and then advance again. The existing
// attack-range telegraph and scripted pursuit rules always take priority.
export function chaseCadence(trait,mem,dt,{distance=Infinity,visible=false,attackRange=2,scripted=false,calm=false}={}){
 const q=mem.cadence||(mem.cadence={clock:0,hold:false,speedMul:1});
 q.hold=false;q.speedMul=1;
 if(!trait||scripted||calm||!visible||!Number.isFinite(distance)||distance<=attackRange+.45){
  q.clock=0;return q;
 }
 q.clock+=clamp(Number.isFinite(dt)?dt:0,0,.25);
 // Distant hunters approach naturally. Within a few body lengths the
 // stalkers and cautious ones have time to hesitate before crossing.
 const zone=distance<=Math.max(attackRange+1.7,6.3);
 if(!zone){q.speedMul=.94+.06*Math.sin(q.clock*2+trait.seed%31);return q;}
 const cycle=trait.stalkGap+trait.stalkFor,offset=random(trait.seed,16)*cycle;
 const phase=(q.clock+offset)%cycle;
 if(trait.mode!=='impulsive'&&phase<trait.stalkFor){
  q.hold=true;q.speedMul=0;
 }else{
  q.speedMul=(trait.mode==='stalker'?.78:trait.mode==='wary'?.84:trait.mode==='watchful'?.92:1)*(.94+.06*Math.sin(q.clock*2.4+trait.seed%31));
 }
 return q;
}
