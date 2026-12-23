// Private field contact memory. Not a creature-identification system.
// The world/encounter controller supplies only genuinely observed facts.
import { profile } from '../progression.js';
const FACTS=Object.freeze({
  greeting:['A voice','Someone spoke to me.'],
  claim:['An affiliation claim','They claimed to be connected to the station. I did not verify it.'],
  unanswered:['No clear answer','I asked a question and heard no clear answer.'],
  invitation:['An invitation','They invited me closer.'],
  attack:['An attack','I saw someone move to attack.'],
  withdrawal:['They left','I saw them withdraw.'],
  help:['Help offered','They offered help.'],
  'husk-clash':['A clash','I saw a person-like figure fighting a creature.'],
  contradiction:['Inconsistent statements','I observed a contradiction.']
});
const ID=/^[A-Za-z0-9._:-]{1,120}$/;
const cleanText=(x,max=240)=>typeof x==='string'?x.trim().replace(/\s+/g,' ').slice(0,max):'';
const time=x=>Number.isFinite(x)&&x>=0?x:0;
const validId=id=>typeof id==='string'&&ID.test(id);
const validKind=k=>Object.hasOwn(FACTS,k);
const keyKinds=c=>new Set(c?.facts?.map(f=>f.kind)||[]);
const has=(c,k)=>keyKinds(c).has(k);
const meaningfulKinds=c=>[...keyKinds(c)].filter(k=>['claim','unanswered','attack','withdrawal','help','husk-clash','contradiction'].includes(k)).sort();
const pattern=c=>meaningfulKinds(c).join('+');
const newContact=(id,at,location='')=>({id,at,location,facts:[],resolved:false,assessment:null});

export function normalizeContacts(value) {
  const records=[];
  if(!Array.isArray(value))return records;
  for(const c of value) {
    if(!c||!validId(c.id)||records.some(r=>r.id===c.id))continue;
    const out=newContact(c.id,time(c.at),cleanText(c.location,80));
    out.resolved=c.resolved===true;
    for(const f of Array.isArray(c.facts)?c.facts:[]) {
      if(!f||!validKind(f.kind)||out.facts.some(x=>x.kind===f.kind))continue;
      out.facts.push({kind:f.kind,text:cleanText(f.text),at:time(f.at)});
    }
    const a=c.assessment;
    if(a&&typeof a.id==='string'&&Number.isInteger(a.factCount)&&a.factCount>0&&a.factCount<=out.facts.length) {
      // Validate against facts available when it was saved, not hindsight.
      const prior={...out,facts:out.facts.slice(0,a.factCount)};
      if(conclusions(prior).some(x=>x.id===a.id))out.assessment={id:a.id,factCount:a.factCount,at:time(a.at),...(a.compact===true&&a.id==='avoid'&&canMergePrecautions(prior)?{compact:true}:{})};
    }
    records.push(out);
  }
  return records;
}
export const contactRecords=S=>Array.isArray(S.contacts)?S.contacts.filter(c=>c?.facts?.length):[];
const getContact=(S,id)=>Array.isArray(S.contacts)&&S.contacts.find(c=>c.id===id);
export function contactResolved(S,id) { return validId(id)&&getContact(S,id)?.resolved===true; }
export function finishContact(S,id) {
  if(!validId(id))return false;
  S.contacts ||= [];
  let c=getContact(S,id);
  if(!c){c=newContact(id,time(S.play));S.contacts.push(c);}
  if(c.resolved)return false;
  c.resolved=true;return true;
}
export function recordContact(S,observation) {
  const {contactId,kind,text,location}=observation||{};
  if(!validId(contactId)||!validKind(kind))return false;
  S.contacts ||= [];
  let c=getContact(S,contactId);
  if(!c){c=newContact(contactId,time(S.play),cleanText(location,80));S.contacts.push(c);}
  if(c.facts.some(f=>f.kind===kind))return false;
  if(!c.location)c.location=cleanText(location,80);
  c.facts.push({kind,text:cleanText(text),at:time(S.play)});
  return true;
}
// Distinct observed encounters, never a hidden identity counter. A second
// independently witnessed real danger, departure or unanswered claim can
// teach familiarity, even if it resembles an earlier encounter. Cap each
// outcome pattern at two distinct contacts (bare claims/offers only one);
// stable contact IDs and facts cannot farm credit by repeating the same scene.
// Only observations from contacts prior to the reviewed one count.
export function contactExperience(S,id=null) {
  const byPattern=new Map(),seenIds=new Set();let total=0;
  for(const c of contactRecords(S)) {
    if(c.id===id)break;
    if(seenIds.has(c.id))continue;
    seenIds.add(c.id);
    const p=pattern(c);if(!p)continue;
    const substantive=['attack','withdrawal','husk-clash','contradiction','unanswered'].some(k=>has(c,k));
    const cap=substantive?2:1,n=byPattern.get(p)||0;
    if(n<cap){byPattern.set(p,n+1);total++;}
  }
  return total;
}
export const contactSurvivalRank=S=>profile({flags:{},places:{},notes:[],...S})[1].rank;
export function contactPresentation(S,c) {
  const n=contactExperience(S,c.id),rank=contactSurvivalRank(S);
  const now=keyKinds(c);
  const conflict=now.has('contradiction')||(now.has('attack')&&(now.has('claim')||now.has('invitation')||now.has('help')));
  const previously=contactRecords(S).slice(0,contactRecords(S).findIndex(x=>x.id===c.id)).some(x=>{
    const k=keyKinds(x);
    return conflict&&['claim','invitation','help','contradiction','attack'].filter(y=>now.has(y)).every(y=>k.has(y));
  });
  if(conflict&&!previously)return 'full';
  // Single claims, greetings and uncomplicated departures belong in plain notes.
  const substantive=now.has('attack')||now.has('contradiction')||now.has('husk-clash')||
    (now.has('claim')&&now.has('unanswered'))||
    meaningfulKinds(c).length>=2;
  if(!substantive)return 'brief';
  if(n>=5&&rank>=3)return 'brief';
  if(n>=3&&rank>=2)return 'compact';
  return 'full';
}
const conclusions=c=>{
  const out=[];
  if(has(c,'claim'))out.push({id:'verify',title:'Check the claim',text:'They gave me a possible lead. It needs independent confirmation before I act on it.'});
  if(has(c,'invitation')||has(c,'unanswered')||has(c,'contradiction'))out.push({id:'caution',title:'Keep a little distance',text:'I can ask from where I stand and keep a way out. I do not know their intentions.'});
  if(has(c,'attack'))out.push({id:'avoid',title:'That approach was unsafe',text:'I witnessed an attack. I should keep clear of that spot, without guessing who they were.'});
  if(has(c,'husk-clash'))out.push({id:'observe',title:'Watch the situation',text:'They fought the creature. That alone does not tell me whether they would help me.'});
  if(has(c,'help'))out.push({id:'possible-help',title:'A possible offer',text:'An offer of help is only that. I can decide what to do without assuming who they are.'});
  out.push({id:'unresolved',title:'Not enough to know',text:'I have a few observations. They do not establish who this person was.'});
  return out.map(c=>({...c,report:c.text}));
};
const canMergePrecautions=c=>has(c,'attack')&&(has(c,'invitation')||has(c,'unanswered')||has(c,'contradiction'));
const compactAvoid=x=>({...x,text:'I witnessed an attack. Keep clear of that spot and make sure I have a way out, without guessing who they were.',report:'I witnessed an attack. Keep clear of that spot and make sure I have a way out, without guessing who they were.'});
export function contactAssessment(c) {
  if(!c.assessment)return null;
  const prior={...c,facts:c.facts.slice(0,c.assessment.factCount)},answer=conclusions(prior).find(x=>x.id===c.assessment.id);
  return answer&&c.assessment.compact===true&&answer.id==='avoid'&&canMergePrecautions(prior)?compactAvoid(answer):answer||null;
}
export function contactScene(S,id,{all=false}={}) {
  const c=getContact(S,id);if(!c?.facts.length)return null;
  const mode=all?'full':contactPresentation(S,c);
  const facts=c.facts.map(f=>{
    const quote=f.text&&['greeting','claim','invitation'].includes(f.kind);
    return {id:f.kind,phrase:FACTS[f.kind][0],text:quote?FACTS[f.kind][1]+' “'+f.text+'”':f.text||FACTS[f.kind][1],source:'My own observation'};
  });
  // Compact only redundant recollection, not viable conclusions. Full view
  // remains selectable (including harmless contacts or any survival rank).
  const words=facts.filter(f=>['greeting','claim','unanswered','invitation'].includes(f.id));
  const thoughts=mode==='compact'&&words.length>1?
    [{id:'words',phrase:'The exchange',text:words.map(f=>f.text).join(' '),source:'My own observations'},...facts.filter(f=>!words.includes(f))]:facts;
  let answers=conclusions(c);
  // After prior witnessed experience a known attack already justifies keeping
  // distance. Combine the overlapping precaution, not any possible identity
  // or viable alternative. Expanded review restores both individual thoughts.
  if(mode==='compact'&&answers.some(x=>x.id==='avoid')&&answers.some(x=>x.id==='caution')){
    answers=answers.filter(x=>x.id!=='caution').map(x=>x.id==='avoid'?compactAvoid(x):x);
  }
  return { key:'private-contact',title:'Unverified contact',intro:'What did I actually hear or see?',thoughts,conclusions:answers,
    privateReview:true, contactId:c.id,mode,all:all||mode==='full',factCount:c.facts.length };
}
export function saveContactThought(S,id,selected,factCount,{compact=false}={}) {
  const c=getContact(S,id);
  if(!c||c.facts.length!==factCount||!conclusions(c).some(x=>x.id===selected))return false;
  const concise=compact===true&&selected==='avoid'&&canMergePrecautions(c)&&contactPresentation(S,c)==='compact';
  if(c.assessment?.id===selected&&c.assessment.factCount===factCount&&!!c.assessment.compact===concise)return true;
  c.assessment={id:selected,factCount,at:time(S.play),...(concise?{compact:true}:{})};return true;
}
export function safeContactReview({worldSafe,state,danger,radio,pursuit,intro}={}) {
  const a=state||{};
  return worldSafe===true&&a.started===true&&a.room>=0&&!a.busy&&!a.open&&!a.fainted&&!a.rope&&!a.rolling&&!a.swinging&&!danger&&!radio&&!pursuit&&!intro;
}
