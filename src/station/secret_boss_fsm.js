// Independent experimental encounter simulation. This module owns the actual
// attack geometry, recovery gates and phase state; renderer/audio only observe.
// No wall-clock timers, DOM, Three.js, random input, story or save dependencies.
import {secretPondSites} from './secret_pond_layout.js';
export const SECRET_BOSS_SCALE=1.32;
export const SECRET_BOSS_CFG=Object.freeze({
  center:Object.freeze({x:8000,z:8000}), radius:15,
  spawn:Object.freeze({x:8000,z:7991}),
  anchors:Object.freeze([Object.freeze({x:7990,z:8004}),Object.freeze({x:8010,z:8004})]),
  maxHealth:30, phaseThresholds:Object.freeze([20,10,0]),
  omen:2.4, fall:1.15, landingRadius:2.35, landingRecovery:1.22, transition:2.4, victory:3.8,
  poundWaveSpeed:13.5,dryRadius:17,pondDrinkSeconds:2.3,pondReleaseAt:.55,pondHeal:2,pondRetreatTimeout:6.5,
  idleMin:.09, pursuitSpeed:8.0, pursuitAccel:68, attackDistance:5.2, pursuitReach:10.2,
  bodyRadius:.85*SECRET_BOSS_SCALE, anchorPlayerRange:2.9, anchorBossRange:4.5, anchorRecharge:3.4, anchorDamage:2, anchorStrainRecover:40, anchorStrainCooldowns:Object.freeze([3.4,7.0,12.0,19.0]), hitGap:.24, rollOpeningBonus:.62,
  maxFrame:.25, maxStep:1/60, dodgeHistory:3,
});
// Timing is explicit for every individual commitment, including combo links.
// Short tells only occur at contact distance: safe flanks, lane edges, ring
// gaps and the actual roll window remain the player's tools. A fast fight is
// a succession of decisions, not a shortened unavoidable windup.
// Larger body, but attack reach is bounded independently of model scale.
// Numbers in shape envelopes describe player-center warning risk, not a
// static damage area. Local skeletal capsules are scaled exactly once.
const R=SECRET_BOSS_SCALE;
const sweepSpec=(overrides={})=>Object.freeze({physical:true,shape:'sector',tell:1.40,active:.36,recovery:.98,
  radius:3.85*R+.48*R+.40,halfAngle:1.66,arcHalfAngle:1.06,sweepReach:3.85,sweepStart:3.50,...overrides});
const lineSpec=(overrides={})=>Object.freeze({physical:true,shape:'line',tell:1.35,active:.48,recovery:.98,
  width:(1.25+.46)*R+.40,maxLength:5.2,laneStartPad:(.15+.90)*R+.40,laneEndPad:(2.20+.46)*R+.40,...overrides});
const ATTACKS=Object.freeze({
  sweep:sweepSpec(),
  lunge:lineSpec(),
  'ground-pound':Object.freeze({physical:true,shape:'wave',tell:1.35,active:.88,recovery:1.10,inner:3.55,radius:6.2,waveHalfWidth:.50}),
  'false-lane':lineSpec({tell:1.24,active:.44,recovery:.87,maxLength:5.5,feint:.30}),
  'root-ring':Object.freeze({physical:true,shape:'wave',tell:1.26,active:.92,recovery:.91,inner:3.5,radius:6.5,waveHalfWidth:.50,gapHalfAngle:.78}),
  'phantom-leap':Object.freeze({physical:true,shape:'circle',tell:1.34,active:1.02,recovery:1.03,radius:3.45,landingRadius:2.70,waveHalfWidth:.35,flightFraction:.78,maxLength:7.0}),
  'fold-sweep':sweepSpec({arcHalfAngle:1.15,halfAngle:1.75,tell:1.22,active:.34,recovery:.83,feint:.28}),
});
const PHASE_ONE_ATTACKS=ATTACKS;
const PHASE_FAMILIES=Object.freeze([
  ['sweep','lunge','ground-pound'],
  ['root-ring','false-lane','sweep'],
  ['phantom-leap','fold-sweep','false-lane','root-ring'],
]);
// Non-vulnerable transitions only; preserve the full readable tell and earned
// terminal/roll recovery. Later phases close this gap progressively.
const COMBO_LINK=[.27,.23,.20];
const EPS=1e-8, clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), unit=v=>clamp(v,0,1);
const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z);
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const angle=(x,z)=>Math.atan2(x,z);
const wrap=r=>Math.atan2(Math.sin(r),Math.cos(r));
const heading=(a,b)=>angle(b.x-a.x,b.z-a.z);
const copy=p=>({x:p.x,z:p.z});
const event=(s,type,extra={})=>({type,phase:s.phase,...extra});
const ease=v=>v*v*(3-2*v);

function bound(s,p){
  const d=dist(p,s.center),r=s.radius;
  if(d<=r||d===0)return copy(p);
  const k=r/d;return{x:s.center.x+(p.x-s.center.x)*k,z:s.center.z+(p.z-s.center.z)*k};
}
function config(opts){
  const center=valid(opts.center)?copy(opts.center):copy(SECRET_BOSS_CFG.center);
  const radius=Number.isFinite(opts.radius)?clamp(opts.radius,8,35):SECRET_BOSS_CFG.radius;
  const isDefault=dist(center,SECRET_BOSS_CFG.center)<EPS;
  const spawn=valid(opts.spawn)?copy(opts.spawn):isDefault?copy(SECRET_BOSS_CFG.spawn):{x:center.x,z:center.z-radius*.6};
  const anchors=Array.isArray(opts.anchors)?opts.anchors.filter(valid).map(copy):
    isDefault?SECRET_BOSS_CFG.anchors.map(copy):[{x:center.x-radius*.64,z:center.z+radius*.26},{x:center.x+radius*.64,z:center.z+radius*.26}];
  const sites=valid(opts.pond?.water)&&valid(opts.pond?.bank)?opts.pond:secretPondSites(center),cfg={center,radius,spawn,anchors,pond:{water:copy(sites.water),bank:copy(sites.bank)}};cfg.spawn=bound(cfg,spawn);cfg.pond.bank=bound(cfg,cfg.pond.bank);return cfg;
}

export function createSecretBoss(opts={}){
  const cfg=config(opts);const defeated=!!opts.defeated;
  return {...cfg,stage:defeated?'defeated':'scenic',stageT:0,mode:'idle',modeT:0,phase:defeated?3:1,
    health:defeated?0:SECRET_BOSS_CFG.maxHealth,maxHealth:SECRET_BOSS_CFG.maxHealth,defeated,
    x:cfg.spawn.x,z:cfg.spawn.z,y:0,faceAngle:0,visible:false,red:0,progress:0,
    attack:null,pursuitV:0,vulnerable:false,spent:false,seq:0,pattern:0,dodges:[],lastAttack:null,simTime:0,
    hitCount:0,attackCount:0,transition:null,resetCount:0,combo:[],comboIndex:0,link:false,openingHits:0,anchorSpent:false,nextStrikeAt:0,reposition:null,rollEvades:0,rollCounterOpening:false,anchorReadyAt:cfg.anchors.map(()=>0),anchorStrain:cfg.anchors.map(()=>0),anchorUsedAt:cfg.anchors.map(()=>-Infinity),anchorLast:-1,pendingAttack:null,orientation:null,contactResolved:false,contactEvaded:false,observed:null,observedAt:-Infinity,observedVelocity:{x:0,z:0},recentFamilies:[],lastFamilyAt:{},leapLanded:false,openingLimit:2,withdrawal:null,everEngaged:false,introLeap:null,pondChannel:null,pondAttempts:[false,false,false],pendingEvents:[],tacticStage:1,tacticDecision:0,tacticMemory:{},lastTacticOutcome:null,comboAdaptive:false};
}

export function resetSecretBoss(s,{defeated=s.defeated}={}){
  const last=s.resetCount||0,seq=s.seq||0,everEngaged=!!s.everEngaged;
  Object.assign(s,createSecretBoss({center:s.center,radius:s.radius,spawn:s.spawn,anchors:s.anchors,pond:s.pond,defeated}));
  s.resetCount=last+1;s.seq=seq;s.everEngaged=everEngaged;
  return s;
}

// A completed roll only, never the key currently held or the direction the
// player will choose. Three coherent past rolls influence one visibly signalled
// commitment. Forget inconsistent directions rather than reading live input.
export function recordSecretDodge(s,{dx,dz}={}){
  if(s.stage!=='combat'||!Number.isFinite(dx)||!Number.isFinite(dz))return false;
  const n=Math.hypot(dx,dz);if(n<.25)return false;
  s.dodges.push({x:dx/n,z:dz/n,t:s.simTime});
  if(s.dodges.length>SECRET_BOSS_CFG.dodgeHistory)s.dodges.shift();
  return true;
}
export function secretDodgeBias(s){
  const seen=s.dodges.filter(d=>s.simTime-(d.t??s.simTime)<=18);
  if(seen.length<2)return null;
  const n=seen.length,v=seen.reduce((a,b)=>({x:a.x+b.x,z:a.z+b.z}),{x:0,z:0});
  const l=Math.hypot(v.x,v.z);return l/n>=.72?{x:v.x/l,z:v.z/l}:null;
}

// Exact hard geometric boundaries used by both renderer and damage. No hidden
// padding or damage outside the marked footprint. Ring gap is angular; inside
// its hollow center or outside the ring is safe too. Player center is sampled.
export function bossAttackHits(a,p){
  if(!a||!valid(p))return false;
  const dx=p.x-a.x,dz=p.z-a.z,r=Math.hypot(dx,dz);
  if(a.shape==='circle')return Math.hypot(p.x-a.tx,p.z-a.tz)<=a.radius+EPS;
  if(a.shape==='sector')return r<=a.radius+EPS&&(r<EPS||Math.abs(wrap(angle(dx,dz)-a.angle))<=a.halfAngle+EPS);
  if(a.shape==='wave'){
    if(r<Math.max(0,a.inner-a.waveHalfWidth-P1.playerRadius)-EPS||r>a.radius+a.waveHalfWidth+P1.playerRadius+EPS)return false;
    return !(a.gapHalfAngle>0&&Math.abs(wrap(angle(dx,dz)-a.gap))<a.gapHalfAngle-Math.asin(Math.min(1,P1.playerRadius/Math.max(EPS,r))));
  }
  if(a.shape==='ring')return r>=a.inner-EPS&&r<=a.radius+EPS&&Math.abs(wrap(angle(dx,dz)-a.gap))>a.halfAngle+EPS;
  if(a.shape==='line'){
    const vx=a.tx-a.x,vz=a.tz-a.z,l=Math.hypot(vx,vz);
    if(l<EPS)return false;
    const f=(dx*vx+dz*vz)/l,side=(dx*vz-dz*vx)/l;
    return f>=-(a.laneStartPad||0)-EPS&&f<=l+(a.laneEndPad||0)+EPS&&Math.abs(side)<=a.width+EPS;
  }
  return false;
}

// Phase-one physical contact contract: all positions except pose.root are in
// creature-local metres. Renderer must use these same arm/torso endpoints.
// A warning envelope is not a damaging volume; only the moving shape is.
const P1=Object.freeze({playerRadius:.40,armRadius:.48,chargeArmRadius:.46,bodyRadius:.90,turnRate:Math.PI*1.65});
export function phaseOneContactPose(a,progress=0){
  if(!a||!a.physical)return null;
  const u=unit(progress),v=ease(u),side=a.side===-1?-1:1,scale=a.scale||1;
  const root={x:a.x,z:a.z},local=(x,y,z)=>({x,y,z});
  const radial=(theta,r,y)=>local(Math.sin(theta)*r,y,Math.cos(theta)*r);
  if(a.kind==='sweep'||a.kind==='fold-sweep'){
    const theta=side*a.arcHalfAngle*(1-2*v),start=a.sweepStart??4.10,reach=a.sweepReach??4.55,r=start+(reach-start)*Math.sin(Math.PI*v);
    return {root,scale,angle:a.angle+theta,arms:[{side,elbow:radial(theta,r*.48,1.38),wrist:radial(theta,r,1.18),radius:P1.armRadius}],sweep:{inner:r*.48,outer:r,radius:P1.armRadius}};
  }
  if(a.kind==='lunge'||a.kind==='false-lane'){
    root.x+=(a.tx-a.x)*v;root.z+=(a.tz-a.z)*v;
    const arms=[-1,1].map(side=>({side,elbow:local(side*1.25,1.35,.70),wrist:local(side*.82,1.13,2.20),radius:P1.chargeArmRadius}));
    return {root,scale,angle:a.angle,arms,torso:{from:local(0,1.0,-.15),to:local(0,1.0,.85),radius:P1.bodyRadius}};
  }
  if(a.kind==='ground-pound'||a.kind==='root-ring'){
    const radius=a.inner+(a.radius-a.inner)*u;
    return {root,scale,angle:a.angle,arms:[-1,1].map(side=>({side,elbow:local(side*2.12,1.19,.90),wrist:local(side*2.66,.30,1.72),radius:P1.armRadius})),wave:{radius,halfWidth:a.waveHalfWidth,inner:Math.max(0,radius-a.waveHalfWidth),outer:radius+a.waveHalfWidth,gap:a.gap,gapHalfAngle:a.gapHalfAngle||0}};
  }
  if(a.kind==='phantom-leap'){
    const flight=a.flightFraction??.78,f=unit(u/flight),travel=ease(f),land=u>=flight-EPS,progress=unit((u-flight)/(1-flight));
    root.x+=(a.tx-a.x)*travel;root.z+=(a.tz-a.z)*travel;
    const height=land?0:Math.sin(Math.PI*f)*6.3;
    const leap={height,airborne:!land,landing:land,progress};
    if(!land)return {root,scale,angle:a.angle,arms:[],leap};
    const radius=1.35+(a.landingRadius-1.35)*progress,halfWidth=a.waveHalfWidth;
    return {root,scale,angle:a.angle,arms:[],leap,torso:{from:local(0,1,-.15),to:local(0,1,.85),radius:P1.bodyRadius},wave:{radius,halfWidth,inner:Math.max(0,radius-halfWidth),outer:radius+halfWidth}};
  }
  return null;
}
export const phaseOneContactShape=phaseOneContactPose;
export const secretContactPose=phaseOneContactPose;
function worldLocal(root,yaw,p,scale=1){
  return {x:root.x+scale*(Math.cos(yaw)*p.x+Math.sin(yaw)*p.z),z:root.z+scale*(-Math.sin(yaw)*p.x+Math.cos(yaw)*p.z)};
}
function pointSegmentDistance(p,a,b){
  const dx=b.x-a.x,dz=b.z-a.z,len=dx*dx+dz*dz;
  const v=len>EPS?unit(((p.x-a.x)*dx+(p.z-a.z)*dz)/len):0;
  return Math.hypot(p.x-a.x-v*dx,p.z-a.z-v*dz);
}
export function secretPhysicalDistance(a,u,p){
  const pose=phaseOneContactPose(a,u);if(!pose||pose.leap?.airborne)return Infinity;
  const k=pose.scale||1;let d=Infinity;
  if(pose.wave){
    const r=dist(p,pose.root),w=pose.wave;
    let wave=Math.abs(r-w.radius)-w.halfWidth-P1.playerRadius;
    if(w.gapHalfAngle>0){
      const off=Math.abs(wrap(heading(pose.root,p)-w.gap));
      // Positive clearance inside the physically absent sector, accounting
      // for the player's unscaled collision radius near either edge.
      const gapDist=r*Math.sin(clamp(w.gapHalfAngle-off,-Math.PI/2,Math.PI/2))-P1.playerRadius;
      wave=Math.max(wave,gapDist);
    }
    d=wave;
  }
  for(const arm of pose.wave?[]:pose.arms)d=Math.min(d,pointSegmentDistance(p,worldLocal(pose.root,a.angle,arm.elbow,k),worldLocal(pose.root,a.angle,arm.wrist,k))-arm.radius*k-P1.playerRadius);
  if(pose.torso)d=Math.min(d,pointSegmentDistance(p,worldLocal(pose.root,a.angle,pose.torso.from,k),worldLocal(pose.root,a.angle,pose.torso.to,k))-pose.torso.radius*k-P1.playerRadius);
  return d;
}
// Adaptive interval search finds earliest physical overlap to <=1/4096 of
// each 60Hz simulation slice. The distance bound includes an upper bound on
// attack shape motion plus player travel, so fast crossing cannot simply
// disappear between samples. Tangential epsilon is conservative (millimetres).
export function phaseOneContact(a,from,to,p0,p1){
  if(!a?.physical||!valid(p0)||!valid(p1))return null;
  const span=Math.abs(to-from);
  const maxMotion=a.kind==='sweep'||a.kind==='fold-sweep'?25*(a.scale||1):a.shape==='line'?Math.max(1,dist(a,{x:a.tx,z:a.tz})*1.5):a.kind==='phantom-leap'?25:Math.abs(a.radius-a.inner);
  const speed=maxMotion*span+dist(p0,p1)*(a.gapHalfAngle>0?3:1);
  const at=t=>secretPhysicalDistance(a,from+(to-from)*t,{x:p0.x+(p1.x-p0.x)*t,z:p0.z+(p1.z-p0.z)*t});
  const search=(lo,hi,dlo,dhi,depth)=>{
    if(dlo<=EPS)return lo;
    const m=(lo+hi)*.5,dm=at(m);
    if(Math.min(dlo,dhi,dm)>speed*(hi-lo)*.25+EPS)return null;
    if(depth>=12)return dm<=.001?m:dhi<=.001?hi:null;
    const left=search(lo,m,dlo,dm,depth+1);
    return left===null?search(m,hi,dm,dhi,depth+1):left;
  };
  // Airborne leap body cannot damage the grounded player. Split at
  // touchdown so the discontinuous landing contact is never missed.
  if(a.kind==='phantom-leap'){
    const landing=a.flightFraction??.78;
    if(to<landing-EPS)return null;
    if(from<landing&&to>from){
      const k=unit((landing-from)/(to-from));
      return search(k,1,at(k),at(1),0);
    }
  }
  return search(0,1,at(0),at(1),0);
}

function attackFor(s,kind,p){
  const spec=s.phase===1?(PHASE_ONE_ATTACKS[kind]||ATTACKS[kind]):ATTACKS[kind],direct=heading(s,p),d=dist(s,p);
  let aim=copy(p),predicted=false;
  const bias=kind==='false-lane'||kind==='phantom-leap'?secretDodgeBias(s):null;
  if(bias){aim=bound(s,{x:p.x+bias.x*1.4,z:p.z+bias.z*1.4});predicted=true;}
  const at={id:++s.seq,kind,scale:SECRET_BOSS_SCALE,physical:!!spec.physical,sweepReach:spec.sweepReach,sweepStart:spec.sweepStart,gapHalfAngle:spec.gapHalfAngle||0,flightFraction:spec.flightFraction,landingRadius:spec.landingRadius,arcHalfAngle:spec.arcHalfAngle||0,laneStartPad:spec.laneStartPad||0,laneEndPad:spec.laneEndPad||0,waveHalfWidth:spec.waveHalfWidth||0,shape:spec.shape,x:s.x,z:s.z,tx:s.x,tz:s.z,angle:heading(s,aim),
    radius:spec.radius||0,width:spec.width||0,inner:spec.inner||0,halfAngle:spec.halfAngle||0,
    gap:0,feintAngle:direct,predicted,feint:spec.feint||0,tell:spec.tell,active:spec.active,recovery:spec.recovery,
    decoys:[],side:s.seq%2?1:-1};
  if(kind==='ground-pound'){
    // Radius covers the farthest point of the dry arena, not a filled disk.
    // The authored windup is unchanged; front speed stays constant.
    at.radius=s.radius+2+dist(s,s.center)+at.waveHalfWidth+P1.playerRadius;
    at.active=(at.radius-at.inner)/SECRET_BOSS_CFG.poundWaveSpeed;
  }
  if(kind==='false-lane'||kind==='fold-sweep'){
    // Visible feint distinct from the final geometry; it is always harmless.
    const side=predicted?Math.sign(wrap(at.angle-direct))||1:(s.seq%2?1:-1);
    at.feintAngle=direct-side*.82;
  }
  if(at.shape==='line'){
    const travel=clamp(dist(s,aim)+1.05,2.1,spec.maxLength);
    const end=bound(s,{x:s.x+Math.sin(at.angle)*travel,z:s.z+Math.cos(at.angle)*travel});
    at.tx=end.x;at.tz=end.z;
    if(dist(s,end)<.2){
      // A near-edge target pointing outward is converted to a visible sweep;
      // never create a zero-length invisible damaging stripe.
      return {...at,...(s.phase===1?PHASE_ONE_ATTACKS.sweep:ATTACKS.sweep),kind:'sweep',shape:'sector',x:s.x,z:s.z,tx:s.x,tz:s.z,angle:direct,feint:0,predicted:false};
    }
    at.angle=heading(s,end);
  }else if(at.shape==='circle'){
    const length=dist(s,aim),k=length>spec.maxLength?spec.maxLength/length:1;const end=bound(s,{x:s.x+(aim.x-s.x)*k,z:s.z+(aim.z-s.z)*k});at.tx=end.x;at.tz=end.z;
    const sx=Math.sin(direct+Math.PI/2),sz=Math.cos(direct+Math.PI/2);
    at.decoys=[-1,1].map(k=>bound(s,{x:end.x+k*sx*5.1,z:end.z+k*sz*5.1}));
  }else if(at.shape==='ring'||at.gapHalfAngle>0){
    // Mark a stable broad opening; no follow-player or rotate-after-tell.
    at.gap=wrap(direct+(s.seq%2?1:-1)*.78);
  }
  if(d<EPS&&at.shape==='sector')at.angle=s.faceAngle;
  return at;
}

// Learnable opening families, then contingent tactics. Only the result of
// completed physical contact or a genuinely obstructed commitment is learned.
// No player stamina, HP, input, or future movement participates in scoring.
function tacticalStage(s,n=s.pattern){
  const phase=s.phase,first=PHASE_FAMILIES[phase-1].length;
  if(n<first)return 1;
  return phase===3&&(n>=6||s.health<=4)?3:2;
}
function tacticalPool(s){
  const opening=PHASE_FAMILIES[s.phase-1];
  if(s.tacticStage===1||s.phase===1)return [...opening];
  if(s.phase===2)return [...opening,'lunge'];
  return [...opening,'sweep','lunge'];
}
function rememberTactic(s,a,result,events){
  if(!a?.kind||s.lastTacticOutcome?.id===a.id)return;
  const m=s.tacticMemory[a.kind]??{streak:0,retryAt:0,last:[]};
  m.last=[...m.last,result].slice(-4);m.streak=result==='hit'?0:m.streak+1;
  if(result==='hit')m.retryAt=0;
  if(m.streak>=2){m.retryAt=s.tacticDecision+3;m.streak=0;}
  s.tacticMemory[a.kind]=m;s.lastTacticOutcome={id:a.id,kind:a.kind,result,decision:s.tacticDecision};
  events.push(event(s,'tactic-result',{attack:a,result,benchedUntil:m.retryAt}));
}
function rankedFamily(s,p,{exclude=[]}={}){
  const n=s.pattern,d=dist(s,p),h=s.recentFamilies.slice(-3),v=s.observedVelocity||{x:0,z:0},speed=Math.hypot(v.x,v.z);
  const radial=d>EPS?((p.x-s.x)*v.x+(p.z-s.z)*v.z)/d:0;
  let families=tacticalPool(s).filter(k=>!exclude.includes(k)&&(s.tacticMemory[k]?.retryAt??0)<=s.tacticDecision);
  // Prefer a different ready tactic; never bypass a bench to avoid a repeat.
  if(families.length>1&&families.includes(s.lastAttack))families=families.filter(k=>k!==s.lastAttack);
  if(h.length>=2&&h.at(-1)===h.at(-2))families=families.filter(k=>k!==h.at(-1));
  const score=kind=>{
    const age=Math.min(8,n-(s.lastFamilyAt[kind]??-8)),rec=s.tacticMemory[kind];
    let value=age*.24-(h.filter(x=>x===kind).length*.48)-(rec?.streak??0)*.65;
    if(rec?.last.at(-1)==='hit')value+=.32;
    if(kind==='lunge'||kind==='false-lane')value+=Math.max(0,radial)*.12+Math.max(0,d-3.2)*.22;
    if(kind==='sweep'||kind==='fold-sweep')value+=Math.max(0,4.3-d)*.24+Math.max(0,speed-Math.abs(radial))*.11;
    if(kind==='root-ring'||kind==='ground-pound')value+=Math.max(0,3.8-d)*.24;
    if(kind==='phantom-leap')value+=Math.max(0,d-4.0)*.28;
    return value;
  };
  return [...families].sort((a,b)=>score(b)-score(a)||a.localeCompare(b))[0];
}
function chooseFamily(s,p){
  const families=PHASE_FAMILIES[s.phase-1],n=s.pattern++;
  s.tacticStage=tacticalStage(s,n);
  if(n<families.length){
    const lesson=families[n],resting=(s.tacticMemory[lesson]?.retryAt??0)>s.tacticDecision;
    const repeating=s.recentFamilies.length>=2&&s.recentFamilies.slice(-2).every(k=>k===lesson);
    // A genuine new family still receives its recognisable teaching beat.
    // An unsuccessful family learned earlier is not magically unlearned
    // when a phase transition advances the opening lesson schedule.
    if(!resting&&!repeating)return lesson;

  }
  return rankedFamily(s,p);
}
function canCommitPath(s,a,canMove){
  if(!canMove)return true;
  if(a.shape==='line')return canMove(s,{x:a.tx,z:a.tz},SECRET_BOSS_CFG.bodyRadius);
  if(a.kind==='phantom-leap')return canMove({x:a.tx,z:a.tz},{x:a.tx,z:a.tz},SECRET_BOSS_CFG.bodyRadius);
  return true;
}
function abortPlan(s,events,planned=s.pendingAttack){
  rememberTactic(s,planned,'blocked',events);
  s.pendingAttack=null;s.orientation=null;s.mode='idle';s.modeT=0;s.progress=0;s.attack=null;s.combo=[];s.comboIndex=0;s.link=false;
  events.push(event(s,'cancel',{reason:'blocked-lane'}));
}
function orientTo(s,planned,events,finalTell=false){
  const target=finalTell?planned.angle:planned.feint>0?planned.feintAngle:planned.angle;
  const turn=wrap(target-s.faceAngle);
  if(Math.abs(turn)<=.015)return false;
  s.pendingAttack=planned;s.orientation={from:s.faceAngle,turn,duration:Math.abs(turn)/P1.turnRate,finalTell};
  s.mode='orient';s.modeT=0;s.progress=0;s.attack=null;s.vulnerable=false;s.spent=false;s.link=false;
  events.push(event(s,'orient',{heading:target,duration:s.orientation.duration,finalTell}));return true;
}
function beginAttack(s,p,events,{continuation=false,canMove}={}){
  s.pursuitV=0;
  if(!continuation){
    const kind=chooseFamily(s,p);
    if(!kind){
      // Every available family is resting, or a third consecutive repeat
      // would be required. Reassess briefly instead of violating the bench.
      s.tacticDecision++;s.mode='idle';s.modeT=-.18;s.progress=0;
      events.push(event(s,'tactic-reassess'));return;
    }
    s.combo=[kind];s.comboIndex=0;s.comboAdaptive=true;
    // A string that repeatedly whiffs does not justify another long
    // commitment immediately; use an individual alternative first. Contact
    // or an actual evade preserves the more aggressive late-phase cadence.
    const missed=s.lastTacticOutcome?.result==='miss';
    const stride=s.phase===1?4:s.phase===2?(missed?4:3):(missed?3:2);
    const lateTriplet=s.phase===3&&s.tacticStage===3&&s.pattern%4===0&&dist(s,p)<3.5;
    if(s.pattern>=4&&(s.pattern%stride===0||lateTriplet)&&dist(s,p)<4.8){
      // Phase 1 teaches pairs. Phase 2 and early phase 3 combine distinct
      // families. Late phase 3 can chain three visible beats, not overlapping
      // hitboxes; a paid evade still breaks the remainder immediately.
      const next=rankedFamily(s,p,{exclude:s.combo});
      if(next)s.combo.push(next);
      if(s.phase===3&&s.tacticStage===3&&s.pattern%4===0&&dist(s,p)<3.5){
        const last=rankedFamily(s,p,{exclude:s.combo});if(last)s.combo.push(last);
      }
    }
  }else{
    s.comboIndex++;
    // Re-evaluate only after the previous commitment resolved. This abandons
    // a benched tactic even if it was queued in the original chain.
    if(s.comboAdaptive){const next=rankedFamily(s,p,{exclude:s.combo.slice(0,s.comboIndex)});if(next)s.combo[s.comboIndex]=next;else{
      s.comboIndex=s.combo.length-1;beginRecovery(s,events,s.attack?.recovery);return;
    }}
  }
  const kind=s.combo[s.comboIndex]||'sweep';s.tacticDecision++;
  const planned=attackFor(s,kind,p);
  // A near-edge lunge may geometrically fall back to a sweep. That fallback
  // must obey the same cooldown and no-repeat rule as a deliberate choice.
  if(planned.kind!==kind&&(
    (s.tacticMemory[planned.kind]?.retryAt??0)>s.tacticDecision-1||
    s.combo.slice(0,s.comboIndex).includes(planned.kind)||
    s.recentFamilies.slice(-2).every(k=>k===planned.kind)&&s.recentFamilies.length>=2
  )){abortPlan(s,events,{...planned,kind});return;}
  if(!canCommitPath(s,planned,canMove)){abortPlan(s,events,planned);return;}
  s.combo[s.comboIndex]=planned.kind;
  if(orientTo(s,planned,events))return;
  commitAttack(s,planned,events);
}
function commitAttack(s,planned,events){
  s.attack=planned;s.pendingAttack=null;s.orientation=null;s.contactResolved=false;s.contactEvaded=false;s.leapLanded=false;
  s.lastAttack=s.attack.kind;s.attackCount++;
  s.recentFamilies.push(planned.kind);if(s.recentFamilies.length>5)s.recentFamilies.shift();
  s.lastFamilyAt[planned.kind]=s.pattern;
  s.mode=s.attack.feint>0?'feint':'tell';s.modeT=0;s.progress=0;
  s.faceAngle=s.mode==='feint'?s.attack.feintAngle:s.attack.angle;
  s.vulnerable=false;s.spent=false;s.link=false;s.rollCounterOpening=false;s.openingHits=0;s.anchorSpent=false;s.reposition=null;
  events.push(event(s,s.mode,{attack:s.attack,comboIndex:s.comboIndex,comboLength:s.combo.length}));
}
function commitFinalTell(s,a,events){
  s.attack=a;s.pendingAttack=null;s.orientation=null;s.mode='tell';s.modeT=0;s.progress=0;s.faceAngle=a.angle;events.push(event(s,'tell',{attack:a}));
}
function beginRecovery(s,events,duration,{evaded=false}={}){
  s.pursuitV=0;
  const plannedNext=!!s.attack&&s.comboIndex+1<s.combo.length;
  const chainBroken=plannedNext&&evaded,hasNext=plannedNext&&!chainBroken;
  if(chainBroken)s.comboIndex=s.combo.length-1;
  s.link=hasNext;s.rollCounterOpening=!!evaded;
  s.mode='recovery';s.modeT=0;s.progress=0;s.y=0;s.vulnerable=!hasNext||evaded;s.spent=false;
  s.openingHits=0;s.anchorSpent=false;s.openingLimit=s.phase===1||evaded?2:1;
  s.recoverFor=hasNext?COMBO_LINK[s.phase-1]+(evaded?.30:0):
    (duration??s.attack?.recovery??SECRET_BOSS_CFG.landingRecovery)+(evaded?SECRET_BOSS_CFG.rollOpeningBonus:0);
  events.push(event(s,'recover',{attack:s.attack,duration:s.recoverFor,link:hasNext,evaded,chainBroken}));
}

function beginReposition(s,p,events){
  // A visibly moving reset, not a teleport or prediction of live input.
  // Skip at range and after a leaping commitment. Sometimes backstep, sometimes
  // circle a quarter turn to stop the boss following a stationary attack loop.
  const d=dist(s,p);
  if(!s.attack||s.attack.shape==='circle'||d>4.8||s.attackCount%3!==0)return false;
  const dir=d>EPS?heading(s,p):s.faceAngle;
  const angle0=dir+(s.attackCount%2?1:-1)*(Math.PI*.72);
  const len=s.phase===1?1.7:2.4;
  const end=bound(s,{x:s.x+Math.sin(angle0)*len,z:s.z+Math.cos(angle0)*len});
  if(dist(s,end)<.4)return false;
  s.mode='reposition';s.modeT=0;s.progress=0;s.vulnerable=false;s.spent=false;
  s.reposition={x:s.x,z:s.z,tx:end.x,tz:end.z,duration:.30};
  events.push(event(s,'reposition',{...s.reposition}));return true;
}

function pursuit(s,p,dt,canMove){
  const d=dist(s,p);if(d>EPS){const turn=wrap(heading(s,p)-s.faceAngle);s.faceAngle=wrap(s.faceAngle+clamp(turn,-P1.turnRate*dt,P1.turnRate*dt));}
  if(d<=2.7||Math.abs(wrap(heading(s,p)-s.faceAngle))>.72){s.pursuitV=0;return;}
  // A quick grounded acceleration, not an arbitrary multiplier on model time.
  // The next deliberate tell plants the body; this never extends attack reach
  // or reads the future player path. Gait consumes realized displacement.
  const cap=SECRET_BOSS_CFG.pursuitSpeed*(1+(s.phase-1)*.085);
  const from=Math.max(0,s.pursuitV||0),to=Math.min(cap,from+SECRET_BOSS_CFG.pursuitAccel*dt);
  const v=Math.min(d-2.7,(from+to)*.5*dt);
  const next=bound(s,{x:s.x+(p.x-s.x)/d*v,z:s.z+(p.z-s.z)/d*v});
  if(!canMove||canMove(s,next,SECRET_BOSS_CFG.bodyRadius)){
    s.x=next.x;s.z=next.z;s.pursuitV=v+EPS<d-2.7?to:0;
  }else s.pursuitV=0;
}

// A curious surveyor may leave a discovered threat before engaging. This
// is NPC behavior, not player immunity or a hidden HP modifier. Progress
// comes from the caller's real corridor axis, never input intent.
export function engageSecretBoss(s){
  if(!s||!['omen','fall','combat','transition'].includes(s.stage))return false;
  s.everEngaged=true;
  if(s.withdrawal)s.withdrawal.eligible=false;
  return true;
}
function trackWithdrawal(s,progress){
  const w=s.withdrawal;if(!w?.eligible||s.everEngaged||!Number.isFinite(progress))return;
  if(progress<w.furthest-.28){engageSecretBoss(s);return;}
  if(progress>w.furthest+.025){w.furthest=progress;w.lastAdvance=s.simTime;}
}
function activelyWithdrawing(s){
  const w=s.withdrawal;
  return !!(w?.eligible&&!s.everEngaged&&w.furthest-w.start>=.08&&s.simTime-w.lastAdvance<=.9);
}
function enterCombat(s){
  s.stage='combat';s.stageT=0;s.mode='idle';s.modeT=0;s.y=0;s.progress=0;
  s.attack=null;s.pursuitV=0;s.spent=false;s.vulnerable=false;s.transition=null;s.visible=true;s.red=1;s.combo=[];s.comboIndex=0;s.link=false;s.rollCounterOpening=false;s.reposition=null;s.openingHits=0;s.anchorSpent=false;
}

function pondEligible(s){
  return s.phase>1&&s.health<=SECRET_BOSS_CFG.phaseThresholds[s.phase-2]-2&&!s.pondAttempts[s.phase-1];
}
function startPondRetreat(s,events){
  if(!pondEligible(s))return false;
  s.pondAttempts[s.phase-1]=true;s.mode='pond-retreat';s.modeT=0;s.progress=0;s.link=false;s.attack=null;s.combo=[];s.comboIndex=0;s.vulnerable=true;s.spent=false;s.openingHits=0;s.openingLimit=1;s.anchorSpent=false;s.rollCounterOpening=false;s.pursuitV=0;
  s.pondChannel={released:false,bank:copy(s.pond.bank)};
  events.push(event(s,'pond-retreat',{x:s.x,z:s.z,bank:copy(s.pond.bank)}));return true;
}
function stopPond(s,events,reason){
  if(!s.pondChannel)return;
  s.pondChannel=null;s.mode='idle';s.modeT=0;s.progress=0;s.vulnerable=false;s.spent=false;s.rollCounterOpening=false;s.pursuitV=0;
  events.push(event(s,'pond-interrupted',{x:s.x,z:s.z,reason}));
}
function stepPond(s,p,dt,canMove,events){
  const bank=s.pond.bank;
  if(s.mode==='pond-retreat'){
    const d=dist(s,bank);s.modeT+=dt;s.progress=unit(s.modeT/SECRET_BOSS_CFG.pondRetreatTimeout);
    if(d<=.12){s.mode='pond-drink';s.modeT=0;s.progress=0;s.pursuitV=0;events.push(event(s,'pond-drink',{x:s.x,z:s.z}));return;}
    const turn=wrap(heading(s,bank)-s.faceAngle);s.faceAngle=wrap(s.faceAngle+clamp(turn,-P1.turnRate*dt,P1.turnRate*dt));
    if(Math.abs(wrap(heading(s,bank)-s.faceAngle))<.72){
      const v=Math.min(d,SECRET_BOSS_CFG.pursuitSpeed*.85*dt),next=bound(s,{x:s.x+(bank.x-s.x)/d*v,z:s.z+(bank.z-s.z)/d*v});
      if(!canMove||canMove(s,next,SECRET_BOSS_CFG.bodyRadius)){s.x=next.x;s.z=next.z;}
    }
    if(s.modeT>=SECRET_BOSS_CFG.pondRetreatTimeout)stopPond(s,events,'blocked-or-timeout');
    return;
  }
  const turn=wrap(heading(s,s.pond.water)-s.faceAngle);s.faceAngle=wrap(s.faceAngle+clamp(turn,-P1.turnRate*dt,P1.turnRate*dt));
  s.modeT+=dt;s.progress=unit(s.modeT/SECRET_BOSS_CFG.pondDrinkSeconds);
  if(!s.pondChannel.released&&s.modeT>=SECRET_BOSS_CFG.pondReleaseAt&&Math.abs(wrap(heading(s,s.pond.water)-s.faceAngle))<=.08){
    s.pondChannel.released=true;events.push(event(s,'parasite-release',{x:s.x,z:s.z,count:5}));
  }
  if(s.modeT>=SECRET_BOSS_CFG.pondDrinkSeconds){
    const before=s.health,ceiling=SECRET_BOSS_CFG.phaseThresholds[s.phase-2];
    s.health=Math.min(ceiling,s.health+SECRET_BOSS_CFG.pondHeal);
    events.push(event(s,'pond-heal',{x:s.x,z:s.z,amount:s.health-before,health:s.health}));
    s.pondChannel=null;beginRecovery(s,events,SECRET_BOSS_CFG.landingRecovery);
  }
}

function stepSlice(s,dt,input,events,elapsed,total){
  let left=dt;
  const consume=n=>{n=clamp(n,0,left);left-=n;elapsed+=n;s.simTime+=n;};
  const pAt=t=>{const a=input.previousPlayer,b=input.player,k=total>EPS?unit(t/total):1;return {...b,x:a.x+(b.x-a.x)*k,z:a.z+(b.z-a.z)*k};};
  // Timed boundaries carry leftover substep time, exact hit age from the outer
  // frame. Use small slices for pursuit so a huge frame cannot snap across.
  let guard=0;
  while(left>EPS&&++guard<12){
    const p=pAt(elapsed);
    if(s.stage==='scenic'||s.stage==='defeated'){consume(left);return;}
    if(s.stage!=='combat'){
      const duration={omen:SECRET_BOSS_CFG.omen,fall:SECRET_BOSS_CFG.fall,
        transition:SECRET_BOSS_CFG.transition,victory:SECRET_BOSS_CFG.victory}[s.stage];
      const n=Math.min(left,Math.max(0,duration-s.stageT));
      s.stageT+=n;consume(n);s.progress=unit(s.stageT/duration);
      if(s.stage==='omen'){
        s.red=ease(s.progress);
        if(s.progress>=.42){
          if(!s.visible){s.visible=true;events.push(event(s,'pond-emerge',{x:s.x,z:s.z}));}
          s.y=-2.5+2.5*ease(unit((s.progress-.42)/.58));
        }
      }
      if(s.stage==='fall'){
        const a=s.introLeap,u=s.progress;s.x=a.x+(a.tx-a.x)*ease(u);s.z=a.z+(a.tz-a.z)*ease(u);s.y=Math.sin(Math.PI*u)*8.0;s.red=1;
      }
      if(s.stage==='victory'){s.red=1-ease(s.progress);s.y=0;}
      if(s.stageT<duration-EPS)return;
      if(s.stage==='omen'){
        const target=bound(s,activelyWithdrawing(s)?s.pond.bank:pAt(elapsed));
        // An airborne path may cross water, but landing must be on walkable ground.
        const end=input.canMove&&!input.canMove(target,target,SECRET_BOSS_CFG.bodyRadius)?s.pond.bank:target;
        const a=s.introLeap={kind:'pond-leap',x:s.x,z:s.z,tx:end.x,tz:end.z,duration:SECRET_BOSS_CFG.fall,radius:SECRET_BOSS_CFG.landingRadius};
        s.faceAngle=heading(s,end);s.stage='fall';s.stageT=0;s.progress=0;s.y=0;s.visible=true;s.red=1;
        events.push(event(s,'fall',{x:s.x,z:s.z,attack:a,tx:a.tx,tz:a.tz}));
      }else if(s.stage==='fall'){
        const a=s.introLeap,q=pAt(elapsed),age=Math.max(0,total-elapsed),overlap=dist(s,q)<=a.radius+P1.playerRadius;
        const evaded=overlap&&(typeof q.evading==='function'?!!q.evading(age):!!q.evading);
        enterCombat(s);events.push(event(s,'land',{x:s.x,z:s.z,attack:a,harmless:!overlap||evaded,hit:overlap&&!evaded,evaded}));
        if(overlap&&!evaded)events.push(event(s,'hurt',{attack:a,damage:1,x:s.x,z:s.z,age}));
        if(evaded){s.rollEvades++;events.push(event(s,'roll-counter',{attack:a}));}
        beginRecovery(s,events,SECRET_BOSS_CFG.landingRecovery,{evaded});
      }else if(s.stage==='transition'){
        enterCombat(s);s.pattern=0;s.tacticStage=1;s.recentFamilies=[];s.lastFamilyAt={};
      }else if(s.stage==='victory'){
        s.stage='defeated';s.stageT=0;s.progress=1;s.visible=false;s.red=0;
      }
      continue;
    }
    if(s.mode==='pond-retreat'||s.mode==='pond-drink'){stepPond(s,p,left,input.canMove,events);consume(left);return;}
    if(s.mode==='watch'){
      if(!activelyWithdrawing(s)){
        engageSecretBoss(s);s.mode='idle';s.modeT=0;s.progress=0;s.attack=null;
        events.push(event(s,'watch-end'));continue;
      }
      // Follow only with attention. No path pursuit, attack or vulnerable
      // opening while the non-engaged visitor is actually leaving.
      const d=dist(s,p);if(d>EPS)s.faceAngle=wrap(s.faceAngle+clamp(wrap(heading(s,p)-s.faceAngle),-P1.turnRate*left,P1.turnRate*left));
      s.modeT+=left;s.progress=0;consume(left);return;
    }
    if(s.mode==='idle'){
      const d=dist(s,p);
      // Wait briefly after every recovery. If distant, show actual pursuit
      // rather than teleporting to an attack position.
      pursuit(s,s.observed||p,left,input.canMove);s.modeT+=left;s.progress=unit(s.modeT/SECRET_BOSS_CFG.idleMin);consume(left);
      const nd=dist(s,p);
      if(s.modeT>=SECRET_BOSS_CFG.idleMin-EPS&&(nd<=SECRET_BOSS_CFG.attackDistance||
        (s.phase===3&&s.modeT>=.70&&nd<=7.0&&d>SECRET_BOSS_CFG.attackDistance)))beginAttack(s,s.observed||p,events,{canMove:input.canMove});
      return;
    }
    if(s.mode==='recovery'){
      const n=Math.min(left,Math.max(0,s.recoverFor-s.modeT));
      s.modeT+=n;consume(n);s.progress=unit(s.modeT/s.recoverFor);
      if(s.modeT<s.recoverFor-EPS)return;
      if(!s.attack&&!s.everEngaged&&activelyWithdrawing(s)){
        s.mode='watch';s.modeT=0;s.progress=0;s.vulnerable=false;s.spent=false;s.rollCounterOpening=false;
        events.push(event(s,'watch',{reason:'initial-withdrawal'}));continue;
      }
      if(!s.attack)engageSecretBoss(s);
      if(s.link){beginAttack(s,s.observed||p,events,{continuation:true,canMove:input.canMove});continue;}
      if(startPondRetreat(s,events)||beginReposition(s,p,events))continue;
      s.mode='idle';s.modeT=0;s.progress=0;s.attack=null;s.vulnerable=false;s.spent=false;
      continue;
    }
    if(s.mode==='orient'){
      const r=s.orientation,n=Math.min(left,Math.max(0,r.duration-s.modeT));
      s.modeT+=n;consume(n);s.progress=unit(s.modeT/r.duration);s.faceAngle=wrap(r.from+r.turn*s.progress);
      if(s.modeT<r.duration-EPS)return;
      const planned=s.pendingAttack;
      if(!canCommitPath(s,planned,input.canMove)){abortPlan(s,events);continue;}
      if(r.finalTell)commitFinalTell(s,planned,events);else commitAttack(s,planned,events);
      continue;
    }
    if(s.mode==='reposition'){
      const r=s.reposition,n=Math.min(left,Math.max(0,r.duration-s.modeT));
      s.modeT+=n;consume(n);s.progress=unit(s.modeT/r.duration);
      const u=ease(s.progress),next={x:r.x+(r.tx-r.x)*u,z:r.z+(r.tz-r.z)*u};
      if(input.canMove&&!input.canMove(s,next,SECRET_BOSS_CFG.bodyRadius)){s.mode='idle';s.modeT=0;s.progress=0;s.reposition=null;s.attack=null;return;}
      s.x=next.x;s.z=next.z;
      if(s.modeT<r.duration-EPS)return;
      s.mode='idle';s.modeT=0;s.progress=0;s.attack=null;s.reposition=null;continue;
    }
    const a=s.attack,duration=a[s.mode];
    const n=Math.min(left,Math.max(0,duration-s.modeT)),before=unit(s.modeT/duration),beforeTime=elapsed;
    s.modeT+=n;consume(n);s.progress=unit(s.modeT/duration);
    if(s.mode==='active'){
      // Body displacement follows only the preannounced target, no read of live
      // movement after the commitment. The leap keeps its endpoint marked.
      if(a.kind==='phantom-leap'&&a.physical&&s.progress>=(a.flightFraction??.78)&&!s.leapLanded){
        s.leapLanded=true;events.push(event(s,'leap-land',{attack:a,x:a.tx,z:a.tz}));
      }
      if(a.physical&&!s.contactResolved){
        const u=phaseOneContact(a,before,s.progress,p,pAt(elapsed));
        if(u!==null){
          const age=Math.max(0,total-(beforeTime+n*u));
          const contact=phaseOneContactPose(a,before+(s.progress-before)*u);
          s.contactResolved=true;s.contactEvaded=typeof p.evading==='function'?!!p.evading(age):!!p.evading;
          events.push(event(s,'impact',{attack:a,hit:!s.contactEvaded,evaded:s.contactEvaded,x:contact.root.x,z:contact.root.z,age,contactProgress:before+(s.progress-before)*u}));
          if(s.contactEvaded){s.rollEvades++;events.push(event(s,'roll-counter',{attack:a}));}
          else events.push(event(s,'hurt',{attack:a,damage:1,x:contact.root.x,z:contact.root.z,age}));
        }
      }
      if(a.physical){
        const pose=phaseOneContactPose(a,s.progress);s.x=pose.root.x;s.z=pose.root.z;s.y=pose.leap?.height??0;

      }else if(a.shape==='line'||a.shape==='circle'){
        const u=ease(s.progress);s.x=a.x+(a.tx-a.x)*u;s.z=a.z+(a.tz-a.z)*u;
        if(a.shape==='circle')s.y=Math.sin(Math.PI*s.progress)*5.35;
      }
    }
    if(s.modeT<duration-EPS)return;
    if(s.mode==='feint'){
      if(orientTo(s,a,events,true))continue;
      commitFinalTell(s,a,events);
    }else if(s.mode==='tell'){
      if(!canCommitPath(s,a,input.canMove)){rememberTactic(s,a,'blocked',events);s.comboIndex=s.combo.length-1;beginRecovery(s,events,a.recovery);events.push(event(s,'cancel',{reason:'blocked-after-tell'}));continue;}
      s.mode='active';s.modeT=0;s.progress=0;
      events.push(event(s,'commit',{attack:a}));
      if(a.kind==='ground-pound'||a.kind==='root-ring')events.push(event(s,'pound-land',{attack:a,x:a.x,z:a.z}));
    }else if(s.mode==='active'){
      s.y=0;
      // Every production family resolves physical contact continuously above.
      // Unscaled nonphysical fixtures retain the historical boundary path.
      if(a.physical){
        if(!s.contactResolved)events.push(event(s,'impact',{attack:a,hit:false,evaded:false,age:Math.max(0,total-elapsed)}));
        rememberTactic(s,a,s.contactEvaded?'evaded':s.contactResolved?'hit':'miss',events);
        beginRecovery(s,events,a.recovery,{evaded:s.contactEvaded});continue;
      }
      const age=Math.max(0,total-elapsed);
      const hit=bossAttackHits(a,pAt(elapsed));
      const evading=hit&&(typeof p.evading==='function'?!!p.evading(age):!!p.evading);
      events.push(event(s,'impact',{attack:a,hit:hit&&!evading,evaded:evading}));
      if(hit&&!evading)events.push(event(s,'hurt',{attack:a,damage:1,x:s.x,z:s.z,age}));
      if(evading){s.rollEvades++;events.push(event(s,'roll-counter',{attack:a}));}
      rememberTactic(s,a,evading?'evaded':hit?'hit':'miss',events);
      beginRecovery(s,events,a.recovery,{evaded:evading});
    }
  }
}

export function stepSecretBoss(s,dt,{player,previousPlayer,canMove,withdrawalProgress,active=true,trigger=false,retreat=false,dead=false,paused=false}={}){
  const events=[];
  if(!active||paused||!valid(player)||!Number.isFinite(dt)||dt<0)return events;
  if((retreat||dead)&&!s.defeated&&s.stage!=='scenic'){
    resetSecretBoss(s);events.push(event(s,'reset',{reason:dead?'down':'retreat'}));return events;
  }
  if(s.stage==='scenic'&&trigger&&dt>0){
    s.x=s.pond.water.x;s.z=s.pond.water.z;s.y=-2.5;s.stage='omen';s.stageT=0;s.progress=0;s.faceAngle=heading(s,player);
    if(!s.everEngaged&&Number.isFinite(withdrawalProgress))s.withdrawal={start:withdrawalProgress,furthest:withdrawalProgress,lastAdvance:s.simTime,eligible:true};
    events.push(event(s,'omen',{x:s.x,z:s.z}));
  }
  if(s.pendingEvents.length)events.push(...s.pendingEvents.splice(0));
  const total=Math.min(dt,SECRET_BOSS_CFG.maxFrame);
  if(total>0)trackWithdrawal(s,withdrawalProgress);
  previousPlayer=valid(previousPlayer)?previousPlayer:player;
  if(s.stage==='combat'&&total>0&&s.simTime-s.observedAt>=.20){
    if(s.observed&&Number.isFinite(s.observedAt)){
      const age=s.simTime-s.observedAt,dx=(previousPlayer.x-s.observed.x)/age,dz=(previousPlayer.z-s.observed.z)/age,len=Math.hypot(dx,dz),k=len>10?10/len:1;
      s.observedVelocity={x:dx*k,z:dz*k};
    }
    s.observed=copy(previousPlayer);s.observedAt=s.simTime;
  }
  let elapsed=0;
  while(elapsed<total-EPS){
    const n=Math.min(SECRET_BOSS_CFG.maxStep,total-elapsed);
    stepSlice(s,n,{player,previousPlayer,canMove},events,elapsed,total);
    elapsed+=n;
  }
  return events;
}

function applyBossDamage(s,base,type,extra={}){
  const threshold=SECRET_BOSS_CFG.phaseThresholds[s.phase-1];
  const before=s.health;s.health=Math.max(threshold,s.health-base);s.hitCount++;
  s.nextStrikeAt=s.simTime+SECRET_BOSS_CFG.hitGap;
  s.openingHits++;
  // Only distinct hits during the window get credit. An anchor still spends
  // one terminal opening, even if a keyboard/mouse press repeats in place.
  if(type==='anchor'){s.anchorSpent=true;s.spent=true;s.vulnerable=false;}
  else if(s.openingHits>=(s.openingLimit||2)){s.spent=true;s.vulnerable=false;}
  if(s.pondChannel)stopPond(s,s.pendingEvents,type);
  let transition=null;
  if(s.health===threshold){
    s.attack=null;s.mode='idle';s.modeT=0;s.y=0;s.stageT=0;s.progress=0;s.link=false;s.combo=[];s.comboIndex=0;s.reposition=null;s.rollCounterOpening=false;s.vulnerable=false;
    if(s.phase===3){
      s.defeated=true;s.stage='victory';transition='defeated';
    }else{
      s.phase++;s.stage='transition';transition='phase';s.pattern=0;
    }
    s.pendingAttack=null;s.orientation=null;s.contactResolved=false;s.contactEvaded=false;s.transition=transition;
  }
  return event(s,type,{damage:before-s.health,health:s.health,transition,defeated:s.defeated,...extra});
}

export function strikeSecretBoss(s,{x,z,reach,heavy=false,hasCrowbar=false,hx,hz}={}){
  const p={x,z};if(s.stage!=='combat'||!valid(p)||!Number.isFinite(reach)||reach<=0)return null;
  engageSecretBoss(s);
  // Actual melee radius + silhouette contact allowance. No hits out of range
  // or backwards from a held direction. The defensive bare repel has no HP
  // damage: use the environmental counter (same recovery window) instead.
  if(dist(s,p)>reach+SECRET_BOSS_CFG.bodyRadius)return null;
  if(Number.isFinite(hx)&&Number.isFinite(hz)){
    const q=Math.hypot(hx,hz),d=dist(s,p);
    if(q>EPS&&d>EPS&&((s.x-x)*hx+(s.z-z)*hz)/(q*d)<.18)return null;
  }
  // Rear/side quick attacks during a committed tell reward risky footwork;
  // no stun, no invulnerability and no strike during the damaging active beat.
  const flank=!heavy&&s.mode==='tell'&&s.attack&&!bossAttackHits(s.attack,p)&&
    Math.abs(wrap(heading(s,p)-s.faceAngle))>1.0&&s.openingHits===0;
  if((!s.vulnerable&&!flank)||s.spent||!hasCrowbar||s.simTime+EPS<s.nextStrikeAt)
    return event(s,'block',{reason:!hasCrowbar?'bare':'guarded'});
  // Timed evasion creates one tangible quick riposte opportunity. This flag
  // comes only from the actual contact resolver, never from a roll key press,
  // an ordinary sidestep or a missed attack. No heavy stacking.
  const counter=!heavy&&s.rollCounterOpening&&s.mode==='recovery'&&s.openingHits===0;
  const ev=applyBossDamage(s,heavy||counter?2:1,'strike',{heavy:!!heavy,flank:!!flank,counter:!!counter});
  s.rollCounterOpening=false;return ev;
}

// Repeated pulses leave stored resonance strain in one stone. Waiting long
// enough clears it naturally. The opposing stone grounds residual charge;
// no special weapon or damage penalty is applied to the Drifter.
function anchorTier(s,index){
  const age=Math.max(0,s.simTime-(s.anchorUsedAt?.[index]??-Infinity));
  return Math.max(0,(s.anchorStrain?.[index]??0)-Math.floor(age/SECRET_BOSS_CFG.anchorStrainRecover));
}
export function secretAnchorStatus(s,index){
  const tier=anchorTier(s,index),remaining=Math.max(0,(s.anchorReadyAt?.[index]??0)-s.simTime);
  return {index,ready:remaining<=EPS,remaining,tier,strain:tier/SECRET_BOSS_CFG.anchorStrainCooldowns.length,lastUsed:s.anchorLast===index,nextYield:s.anchorLast===index&&tier>=2?1:SECRET_BOSS_CFG.anchorDamage};
}
export function secretAnchorPrompt(s,player){
  if(s.stage!=='combat'||!s.vulnerable||s.link||s.anchorSpent||s.spent||!valid(player))return null;
  return s.anchors.filter((a,i)=>s.simTime+EPS>=(s.anchorReadyAt[i]??0)&&dist(a,player)<=SECRET_BOSS_CFG.anchorPlayerRange+EPS&&dist(a,s)<=SECRET_BOSS_CFG.anchorBossRange+EPS)
    .sort((a,b)=>dist(a,player)-dist(b,player))[0]??null;
}

export function interactSecretAnchor(s,player){
  const a=secretAnchorPrompt(s,player);
  if(!a)return null;
  engageSecretBoss(s);
  const i=s.anchors.indexOf(a),alternating=s.anchorLast>=0&&s.anchorLast!==i;
  const tiers=SECRET_BOSS_CFG.anchorStrainCooldowns;
  if(alternating){
    for(let j=0;j<s.anchors.length;j++)if(j!==i){
      s.anchorStrain[j]=Math.max(0,anchorTier(s,j)-1);
      // Grounding helps the other stone vent the excess but never skips
      // the standard physical recharge time earned by the previous strike.
      s.anchorReadyAt[j]=Math.max((s.anchorUsedAt[j]??-Infinity)+SECRET_BOSS_CFG.anchorRecharge,
        Math.min(s.anchorReadyAt[j],s.simTime+SECRET_BOSS_CFG.anchorRecharge));
    }
  }
  const tier=Math.min(tiers.length,Math.max(0,anchorTier(s,i)-(alternating?1:0))+1);
  const cooldown=tiers[tier-1];
  s.anchorStrain[i]=tier;s.anchorUsedAt[i]=s.simTime;s.anchorLast=i;s.anchorReadyAt[i]=s.simTime+cooldown;
  return applyBossDamage(s,tier>=3?1:SECRET_BOSS_CFG.anchorDamage,'anchor',{anchor:copy(a),anchorIndex:i,strain:tier/tiers.length,tier,cooldown,alternating});
}
