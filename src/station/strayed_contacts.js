// Ambient, optional real-time contact. No UI screen, time pause, input lock,
// hidden identity badge, or direct damage. The enemy system alone may attack.
import {clearContact} from './enemy_contact.js';
import {CITY_INTERIOR_DOORS} from './city_interiors.js';
import {CONTACT_LINES as L,contactOpening,talkGreetingReply,visibleRain} from './strayed_contact_lines.js';

const START_NEAR=4.3, START_FAR=8.5, APPROACH_NEAR=3.05;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const isActiveActor=a=>a?.visible===true&&typeof a.actorId==='string'&&
 Number.isFinite(a.x)&&Number.isFinite(a.z)&&!a.actualHuskThreat&&!a.stunned;
const isCandidate=a=>a?.eligible===true&&isActiveActor(a);
const canSpeak=a=>a?.seenPlayer===true||a?.heardPlayer===true;
const availableRole=a=>a?.kind==='infected_trick'||a?.kind==='infected_talk';
const choice=(id,label)=>({id,label});
const exitChoice=()=>choice('leave','Leave');
const empty=()=>({speaker:'',line:'',choices:[]});
const position=p=>({x:p.x,z:p.z});
const danger=a=>!!(a?.contactHostile||a?.contactWarning||a?.attacking);
const location='city';

// Nonsemantic, stable identity in a save; no subtype or spawn name in notes.
export function opaqueContactId(raw){
 let h=2166136261;
 for (const c of String(raw)) {h^=c.charCodeAt(0);h=Math.imul(h,16777619);}
 return 'contact-'+(h>>>0).toString(36);
}
export function actualContactDoor(a,P,world,doors=CITY_INTERIOR_DOORS){
 if(!world||!Array.isArray(world.boxes)||!Array.isArray(world.circles))return null;
 // A real, usable city doorway. Check both contact speaker and player have
 // clear approach to its existing trigger, not a painted facade.
 return Object.values(doors).find(d=>dist(a,d)<=3&&dist(P,d)<=11&&
   clearContact(a,d,world)&&clearContact(P,d,world))||null;
}
function inHearing(a,ctx,range=START_FAR){
 const warning=visibleRain(ctx.env);
 return dist(a,ctx.P)<=range-Math.max(0,Math.min(1,warning))*1.3;
}
function mutualContact(a,ctx,range=START_FAR){
 return isCandidate(a)&&ctx.isOnScreen?.(a)===true&&canSpeak(a)&&
   !!ctx.world&&Array.isArray(ctx.world.boxes)&&Array.isArray(ctx.world.circles)&&
   inHearing(a,ctx,range)&&clearContact(a,ctx.P,ctx.world);
}
function activeWorld(ctx){return ctx.eligible===true&&ctx.P&&Number.isFinite(ctx.P.x)&&Number.isFinite(ctx.P.z);}
function threat(ctx){return ctx.threatened===true||ctx.playerFighting===true;}
function initialChoices(a,flags){
 if(a.kind==='infected_talk')return [choice('hello',L.talkHello),choice('welfare',L.talkQuestion),exitChoice()];
 return [...(flags?.cityCall===true||flags?.survey===true?[choice('identify',L.operatorQuestion)]:[]),choice('question',L.otherQuestion),exitChoice()];
}
const idDirective=(s,mode)=>({actorId:s.actorId,mode});

export function createContactSession({onRecord=()=>{},isResolved=()=>false,onResolve=()=>{}}={}){
 let session=null, display=empty(), queued=null, cooldown=0, rev=0;
 const setDisplay=(line,speaker='A voice',choices=[])=>{display={line,speaker,choices};rev++;};
 const clearDisplay=()=>{if(display.line||display.choices.length)setDisplay('','',[]);};
 function record(s,kind,text){return onRecord({contactId:s.id,kind,text,location});}
 function resolve(){session=null;queued=null;cooldown=3;clearDisplay();}
 function endWithWithdrawal(s,a,ctx,line=''){
  s.phase='withdraw';s.age=0;s.withdrawFrom=position(a);s.withdrawPlayer=position(ctx.P);
  queued=null;
  if(line)setDisplay(line);
  else clearDisplay();
  return idDirective(s,'withdraw');
 }
 function setResponse(s,phase,line){
  s.phase=phase;s.age=0;queued=null;setDisplay(line,'010');
 }
 function npcLine(s,line,choices=[],phase='reply'){
  s.phase=phase;s.age=0;queued=null;setDisplay(line,'A voice',choices);
 }
 function start(a,ctx){
  const id=opaqueContactId(a.actorId);
  // Consume on the audible first line. Save/reload cannot replay the same
  // greeting; later genuine observations may still append to this contact.
  const next={id,actorId:a.actorId,role:a.kind==='infected_talk'?'talk':'operator',
    phase:'opening',age:0,elapsed:0,invitation:null,lastPos:position(ctx.P)};
  const line=contactOpening(a,ctx.env);
  // A still-loading or malformed legacy state may reject the observation.
  // Fail closed: do not consume that actor or emit a dialogue without a
  // place to retain the real first line. The normal log gate owns eligibility.
  if(record(next,'greeting',line)===false){cooldown=1;return null;}
  onResolve(id);session=next;
  npcLine(session,line,initialChoices(a,ctx.flags),'opening');
  return idDirective(session,'hold');
 }
 function step(rawDt,ctx={}){
  const dt=clamp(Number.isFinite(rawDt)?rawDt:0,0,.25);
  if(!activeWorld(ctx)){if(session)resolve();return null;}
  cooldown=Math.max(0,cooldown-dt);
  const actors=Array.isArray(ctx.actors)?ctx.actors:[];
  if(!session){
    if(dt<=0||cooldown>0||threat(ctx))return null;
    const a=actors.filter(a=>availableRole(a)&&!isResolved(opaqueContactId(a.actorId))&&
      !danger(a)&&dist(a,ctx.P)>=START_NEAR&&dist(a,ctx.P)<=START_FAR&&
      a.seenPlayer===true&&mutualContact(a,ctx)).sort((a,b)=>dist(a,ctx.P)-dist(b,ctx.P)||a.actorId.localeCompare(b.actorId))[0];
    return a?start(a,ctx):null;
  }
  const s=session,a=actors.find(a=>a.actorId===s.actorId);
  if(!isActiveActor(a)||ctx.threatened===true){
    resolve();return null;
  }
  s.elapsed+=dt;s.age+=dt;
  // These phases authorize no speech or new player choices. Only the normal
  // enemy animation and physical movement can produce witness observations.
  if(s.phase==='attack'){
    if(a.attacking&&ctx.isOnScreen?.(a)===true&&dist(a,ctx.P)<7&&clearContact(a,ctx.P,ctx.world)){
      record(s,'attack','The stranger moved to strike when I came closer.');
      resolve();return null;
    }
    if(dist(a,ctx.P)>9.4||s.age>7||!clearContact(a,ctx.P,ctx.world)){
      resolve();return null;
    }
    return idDirective(s,'attack');
  }
  if(s.phase==='withdraw'){
    if(s.role==='talk'&&!s.withdrawalRecorded&&ctx.isOnScreen?.(a)===true&&dist(a,ctx.P)<10&&
       clearContact(a,ctx.P,ctx.world)&&dist(a,s.withdrawFrom)>.7&&
       dist(a,s.withdrawPlayer)>dist(s.withdrawFrom,s.withdrawPlayer)+.45){
      s.withdrawalRecorded=true;record(s,'withdrawal','The person moved away after our exchange.');
    }
    if(s.age>2.5)clearDisplay();
    if(s.age>4.5||dist(a,ctx.P)>13){resolve();return null;}
    return idDirective(s,'withdraw');
  }
  // Conversation can be broken by a real danger or player attack. No queued
  // answer gets delivered if its local sensory conditions no longer hold.
  if(threat(ctx)||danger(a)||!mutualContact(a,ctx,START_FAR+1.5)){
    if(!threat(ctx)&&!danger(a)&&isCandidate(a)&&dist(a,ctx.P)<13)
      return endWithWithdrawal(s,a,ctx);
    resolve();return null;
  }
  if(dt<=0)return idDirective(s,'hold');
  const button=queued;queued=null;
  if(button==='leave')return endWithWithdrawal(s,a,ctx,s.role==='talk'?L.talkLeave:'');
  if(button==='keepDistance'&&s.role==='operator'){
    // Explicit distance choice never consents to approaching. No invitation
    // state survives the choice and the actor must withdraw normally.
    s.invitation=null;
    return endWithWithdrawal(s,a,ctx,L.distanceReply);
  }
  if(s.role==='talk'&&dist(a,ctx.P)<3.2)
    return endWithWithdrawal(s,a,ctx,L.talkFarewell);
  // Only approaching *after hearing* an invitation commits this encounter
  // to the AI lane. Geometry, animation and contact damage remain separate.
  if(s.invitation&&dist(a,ctx.P)<=APPROACH_NEAR&&
     dist(ctx.P,s.invitation.player)>.65&&dist(a,ctx.P)<s.invitation.distance-.7&&
     dist(a,s.invitation.actor)<.85){
    s.phase='attack';s.age=0;clearDisplay();return idDirective(s,'attack');
  }
  if(s.phase==='opening'){
    if(button==='identify'&&s.role==='operator'&&(ctx.flags?.cityCall===true||ctx.flags?.survey===true))
      setResponse(s,'identifyWait',L.operatorQuestion);
    else if(button==='question'&&s.role==='operator')setResponse(s,'otherWait',L.otherQuestion);
    else if((button==='hello'||button==='welfare')&&s.role==='talk')
      setResponse(s,button==='hello'?'talkHelloWait':'talkQuestionWait',button==='hello'?L.talkHello:L.talkQuestion);
    else if(s.age>12)return endWithWithdrawal(s,a,ctx);
  } else if(s.phase==='identifyWait'&&s.age>=1.35){
    // Exact branch when a real doorway is actually present. The existing
    // north-west alley actor is often far from a modeled interior, so say
    // 'Come over here' instead of offering a fabricated entrance.
    const door=actualContactDoor(a,ctx.P,ctx.world,ctx.doors||CITY_INTERIOR_DOORS);
    const invite=door?L.doorwayInvite:L.publicInvite;
    npcLine(s,L.operatorClaim+' '+invite,[choice('followup',L.operatorFollowup),exitChoice()],'claim');
    s.invitation={player:position(ctx.P),actor:position(a),distance:dist(a,ctx.P)};
    record(s,'claim',L.operatorClaim);
    record(s,'invitation',invite);
  } else if(s.phase==='otherWait'&&s.age>=1.1){
    // The non-identifying route is a distinct encounter: 010 needn't
    // disclose the operator assignment to ask for wayfinding or rain cover.
    const shelter=visibleRain(ctx.env)>.25&&actualContactDoor(a,ctx.P,ctx.world,ctx.doors||CITY_INTERIOR_DOORS);
    npcLine(s,L.otherReply,[shelter?choice('shelter',L.shelterQuestion):choice('route',L.routeQuestion),exitChoice()],'otherReply');
  } else if(s.phase==='otherReply'){
    if(button==='route')setResponse(s,'routeWait',L.routeQuestion);
    else if(button==='shelter')setResponse(s,'shelterWait',L.shelterQuestion);
    else if(s.age>10)return endWithWithdrawal(s,a,ctx);
  } else if((s.phase==='routeWait'||s.phase==='shelterWait')&&s.age>=1.1){
    // Context is re-checked at the actual answer, not when the player
    // clicked the question. A painted/blocked door or ceased rain cannot
    // be sold as shelter. Offers are claims, not true navigation facts.
    if(s.phase==='shelterWait'&&!(visibleRain(ctx.env)>.25&&actualContactDoor(a,ctx.P,ctx.world,ctx.doors||CITY_INTERIOR_DOORS))){
      npcLine(s,L.operatorEvasion,[exitChoice()],'evasion');
    } else {
      const shelter=s.phase==='shelterWait';
      const offer=shelter?L.shelterOffer:L.routeOffer,invite=shelter?L.shelterInvite:L.routeInvite;
      npcLine(s,offer+' '+invite,[choice('keepDistance',L.distanceChoice),exitChoice()],'helpInvite');
      s.invitation={player:position(ctx.P),actor:position(a),distance:dist(a,ctx.P)};
      record(s,'help',offer);
      record(s,'invitation',invite);
    }
  } else if(s.phase==='helpInvite'){
    if(s.age>12)return endWithWithdrawal(s,a,ctx);
  } else if(s.phase==='claim'){
    if(button==='followup')setResponse(s,'followupWait',L.operatorFollowup);
    else if(s.age>14)return endWithWithdrawal(s,a,ctx);
  } else if(s.phase==='followupWait'&&s.age>=1.1){
    npcLine(s,L.operatorEvasion,[exitChoice()],'evasion');
    record(s,'unanswered',L.operatorFollowup+' — '+L.operatorEvasion);
  } else if(s.phase==='evasion'){
    if(s.age>10)return endWithWithdrawal(s,a,ctx);
  } else if((s.phase==='talkHelloWait'||s.phase==='talkQuestionWait')&&s.age>=1.05){
    npcLine(s,s.phase==='talkHelloWait'?talkGreetingReply(ctx.env):L.talkQuestionReply,
      [choice('continueTalk',L.talkContinue),exitChoice()],'talkReply');
  } else if(s.phase==='talkReply'){
    if(button==='continueTalk')setResponse(s,'talkContinueWait',L.talkContinue);
    else if(s.age>=3.5)return endWithWithdrawal(s,a,ctx,L.talkFarewell);
  } else if(s.phase==='talkContinueWait'&&s.age>=1.1){
    npcLine(s,L.talkContinueReply,[exitChoice()],'talkFarewell');
    record(s,'unanswered',L.talkContinue+' — '+L.talkContinueReply);
  } else if(s.phase==='talkFarewell'&&s.age>=2.5){
    return endWithWithdrawal(s,a,ctx,L.talkFarewell);
  }
  if(s.elapsed>45)return endWithWithdrawal(s,a,ctx);
  return idDirective(s,'hold');
 }
 return {
  step,
  choose(id){if(!session||!display.choices.some(c=>c.id===id)||queued)return false;queued=id;return true;},
  reset(){session=null;queued=null;cooldown=0;clearDisplay();},
  get revision(){return rev;},
  get display(){return display;},
  get phase(){return session?.phase||null;}
 };
}

export function createStrayedContacts({document:doc=globalThis.document,onRecord,isResolved,onResolve,getBindings=()=>({})}={}){
 const model=createContactSession({onRecord,isResolved,onResolve});
 if(!doc?.createElement)return model;
 const css=doc.createElement('link');css.rel='stylesheet';css.href=new URL('./strayed_contacts.css',import.meta.url).href;doc.head.appendChild(css);
 const root=doc.createElement('aside');root.id='ambient-contact';root.hidden=true;root.setAttribute('aria-label','Nearby conversation');
 const speech=doc.createElement('div');speech.className='ambient-contact-speech';speech.setAttribute('role','status');speech.setAttribute('aria-live','polite');speech.setAttribute('aria-atomic','true');
 const who=doc.createElement('span');who.className='ambient-contact-who';
 const text=doc.createElement('span');text.className='ambient-contact-line';
 speech.append(who,text);
 const options=doc.createElement('div');options.className='ambient-contact-options';options.setAttribute('role','group');options.setAttribute('aria-label','Optional replies');
 root.append(speech,options);doc.body.append(root);
 let lastRev=-1,keyOptions=[];
 function keyFree(code){return !Object.values(getBindings()||{}).includes(code);}
 // Even players who rebind all three usual response digits get keyboard
 // alternatives without stealing any held world control.
 const replyCodes=['Digit1','Digit2','Digit3','Digit4','Digit5','Digit6','Digit7','Digit8','Digit9',
  'KeyJ','KeyK','KeyL','KeyU','KeyI','KeyY','KeyP'];
 const keyText=code=>code?.startsWith('Digit')?code.slice(5):code?.slice(3);
 function render(){
  if(lastRev===model.revision)return;
  lastRev=model.revision;
  const d=model.display;root.hidden=!d.line&&!d.choices.length;
  who.textContent=d.speaker;text.textContent=d.line;
  options.replaceChildren();keyOptions=[];
  const keys=replyCodes.filter(keyFree);
  for(const [i,c] of d.choices.entries()){
   const code=keys[i];
   const b=doc.createElement('button');b.type='button';b.className='ambient-contact-choice';
   b.dataset.contactChoice=c.id;b.textContent=c.label;
   if(code){
    const k=doc.createElement('kbd');k.textContent=keyText(code);k.setAttribute('aria-hidden','true');b.prepend(k);
    b.setAttribute('aria-keyshortcuts',keyText(code));keyOptions.push({code,id:c.id});
   }
   b.addEventListener('pointerdown',e=>e.stopPropagation());
   b.addEventListener('click',e=>{e.stopPropagation();model.choose(c.id);b.blur();});
   options.append(b);
  }
 }
 function keyDown(e){
  if(root.hidden||e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
  const selected=keyOptions.find(k=>k.code===e.code&&keyFree(k.code));
  if(selected&&model.choose(selected.id)){e.preventDefault();e.stopImmediatePropagation();}
 }
 // World bindings always win. Optional digit shortcuts only when unbound.
 doc.addEventListener('keydown',keyDown,true);
 return {
  step(dt,ctx){const d=model.step(dt,ctx);render();return d;},
  choose(id){return model.choose(id);},
  reset(){model.reset();render();},
  destroy(){model.reset();doc.removeEventListener('keydown',keyDown,true);root.remove();css.remove();},
  get display(){return model.display;},
  get phase(){return model.phase;}
 };
}
