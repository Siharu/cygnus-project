// Read-only metanarrative archive. Live story flags and witnessed evidence are authoritative.
// It never alters objectives, routes, clocks, inventory, or checkpoints.
export const SCATTERED_KEY='drifter.scattered-pages.v1';
const VERSION=1, LIMIT=24;
const REPLY_PLACEHOLDER='I received and read a reply over the local network.';
const F=(s,k)=>!!s?.flags?.[k], note=(s,k)=>s?.notes?.find(n=>n?.id===k), msg=(s,k)=>s?.msgs?.find(m=>m?.id===k&&m?.read);
const text=(v,max=900)=>typeof v==='string'?v.slice(0,max):'';
const validId=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,96}$/.test(v);
const hasNote=(s,k)=>!!note(s,k);
const noteText=(s,k,fallback='')=>text(note(s,k)?.text)||fallback;
const rows=[
 ['pad','No handover','Front gate',147,288,-6,s=>F(s,'arrived'),()=> 'The helicopter brought me to the station grounds. Nobody came to meet me.'],
 ['door','The first knock','Operators’ cottage',462,269,5,s=>F(s,'knocked')||F(s,'searched')&&s.flags.searched.cottage,s=>noteText(s,'cottage',F(s,'knocked')?'I knocked at the cottage. Nobody answered.':'I checked the operators’ cottage.')],
 ['report','Missing crew','Control room',764,294,-4,s=>F(s,'stationReport'),()=> 'I reported the missing operators to WNCORE.'],
 ['dog','Bimo','Utility shed',1089,265,6,s=>F(s,'bimoOut'),s=>noteText(s,'bimo','I found Bimo at the utility shed.')],
 ['cat','Shu','Maintenance depot',1406,291,-6,s=>F(s,'shuMet'),s=>noteText(s,'shu','I met Shu at maintenance.')],
 ['prints','Boot tracks','Station perimeter',1731,269,5,s=>F(s,'perimeterTracksObserved')||hasNote(s,'perimeter-tracks'),s=>noteText(s,'perimeter-tracks','Two sets of boot prints lead southwest. I can’t say who left them or when.')],
 ['watchtower','The binoculars','Ranger tower',1748,590,-3,s=>F(s,'wtch'),s=>noteText(s,'wtch','I investigated the ranger tower.')],
 ['racks','Still online','Relay station',1455,595,5,s=>F(s,'relayChecked')||hasNote(s,'relay'),s=>noteText(s,'relay','I checked the relay racks.')],
 ['ridge','Beyond the ridge','Overlook',1173,567,-5,s=>hasNote(s,'sighting'),s=>noteText(s,'sighting')],
 ['street','The figure sighted','City avenue',865,608,4,s=>F(s,'sighted'),()=> 'I saw a person-sized figure in the city. I could not identify him.'],
 ['hail','Call out','City avenue',561,510,-6,s=>s?.flags?.figureApproach==='hail',()=> 'I hailed the figure and asked if he was one of the operators.'],
 ['watch','Watch from cover','City avenue',553,752,5,s=>s?.flags?.figureApproach==='watch',()=> 'I watched from a distance without calling out.'],
 ['lost','Out of sight','City avenue',219,574,-5,s=>F(s,'encounter')&&hasNote(s,'figure'),s=>noteText(s,'figure')],
 ['line','The tree line','Wooded approach',161,878,6,s=>F(s,'treeLine')||hasNote(s,'husk-tree-line'),s=>noteText(s,'husk-tree-line','I lost the pack near the trees. I kept running.')],
 ['call','The city report','Control room',865,880,-5,s=>F(s,'cityCall'),()=> 'I reported the city to WNCORE.'],
 ['reply','The local reply','Local channel',1156,867,5,s=>!!msg(s,'erina_where'),s=>text(msg(s,'erina_where')?.body)||text(msg(s,'erina_where')?.text)||REPLY_PLACEHOLDER],
 ['radio','Two knocks','Control room',1450,882,-4,s=>F(s,'receiverChecked')&&hasNote(s,'local-carrier'),s=>noteText(s,'local-carrier')],
 ['chair','An empty chair','Equipment room',1754,866,5,s=>F(s,'signalTraced')&&hasNote(s,'local-signin'),s=>noteText(s,'local-signin')]
];
export const PAGE_DESIGN=Object.freeze(Object.fromEntries(rows.map(([id,title,place,x,y,rot])=>[id,{id,title,place,x,y,rot}])));
export const PAGE_LINKS=Object.freeze([
 ['pad','door'],['door','report'],['pad','report'],['report','dog'],['dog','cat'],['cat','prints'],['prints','watchtower'],['cat','watchtower'],['watchtower','racks'],['racks','ridge'],['ridge','street'],['street','hail'],['street','watch'],['hail','lost'],['watch','lost'],['lost','line'],['line','call'],['lost','call'],['call','reply'],['reply','radio'],['radio','chair']
]);
export const chapterFinished=s=>F(s,'chapterOne')&&F(s,'signalTraced');
// Diagnostics are a display preference; only a latched test session is noncanonical.
const genuine=(s,sandbox=false)=>!!s&&!sandbox&&s.developerSandbox!==true;
const endingValid=x=>x&&validId(x.id)&&!!text(x.title,80)&&x.witnessed===true;
// This is an explicit bridge for the future ending controller. Nothing calls it for
// a preview, secret boss victory, ordinary death, or a chapter completion.
export function recordWitnessedEnding(s,{id,title,summary}={},sandbox=false){
 if(!genuine(s,sandbox)||!validId(id)||!text(title,80))return false;
 s.scatteredEnding={id,title:text(title,80),summary:text(summary),witnessed:true};return true;
}
export const qualified=(s,sandbox=false)=>genuine(s,sandbox)&&(chapterFinished(s)||endingValid(s.scatteredEnding));
export function observedPages(s){
 if(!s)return [];
 return rows.filter(r=>r[6](s)).map(r=>({id:r[0],text:text(r[7](s))}));
}
function safePages(p){
 if(!Array.isArray(p))return [];
 const seen=new Set(),out=[];
 for(const row of p){if(!row||!Object.hasOwn(PAGE_DESIGN,row.id)||seen.has(row.id))continue;seen.add(row.id);out.push({id:row.id,text:text(row.text)});}
 return out;
}
function safeEnding(e){return endingValid(e)?{id:e.id,title:text(e.title,80),summary:text(e.summary),witnessed:true}:null;}
function cleanRun(r){
 if(!r||!validId(r.id)||!Array.isArray(r.pages))return null;
 const pages=safePages(r.pages),ending=safeEnding(r.ending),choice=['hail','watch'].includes(r.choice)?r.choice:'none';
 // Reject impossible double-approach records; never join evidence from both approaches in one path.
 return {id:r.id,choice,complete:r.complete===true,ending,pages:pages.filter(p=>p.id!=='hail'&&p.id!=='watch'||p.id===choice),stamp:Number.isFinite(r.stamp)?r.stamp:0};
}
const runKey=r=>r.id+'_'+r.choice+(r.ending?'_'+r.ending.id:'');
// A previous release stored a generic placeholder instead of the production
// message body. Repair that placeholder only with a genuinely read saved reply.
const mergePage=(pages,p)=>{const old=pages.get(p.id);if(!old||p.id==='reply'&&old.text===REPLY_PLACEHOLDER&&p.text&&p.text!==REPLY_PLACEHOLDER)pages.set(p.id,p);};
function legacyId(s){
 // Legacy checkpoints may predate explicit run identity. Deterministic snapshot
 // key keeps repeated reads of one saved checkpoint from creating duplicates.
 const seed=String(s?.savedAt||'legacy')+'|'+String(s?.flags?.figureApproach||'none');
 let h=2166136261;for(const c of seed)h=Math.imul(h^c.charCodeAt(0),16777619);
 return 'legacy-'+(h>>>0).toString(16);
}
export function ensureArchiveRun(s,{fresh=false,idFactory}={}){
 if(!genuine(s))return null;
 if(validId(s.archiveRunId))return s.archiveRunId;
 s.archiveRunId=fresh?(idFactory?.()||globalThis.crypto?.randomUUID?.()||'run-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)):legacyId(s);
 return s.archiveRunId;
}
function snapshot(s){return cleanRun({id:validId(s.archiveRunId)?s.archiveRunId:legacyId(s),choice:s.flags?.figureApproach,complete:chapterFinished(s),ending:s.scatteredEnding,pages:observedPages(s),stamp:Number.isFinite(s.play)?s.play:0});}
function read(storage){
 try{const data=JSON.parse(storage.getItem(SCATTERED_KEY)||'null');
 if(data?.version!==VERSION||!Array.isArray(data.runs))return [];
 return data.runs.slice(-LIMIT).map(cleanRun).filter(Boolean);
 }catch{return [];}
}
const unlock=runs=>runs.some(r=>r.complete||r.ending);
export function createScatteredPages(storage){
 let runs=read(storage);
 function refresh(){
  // Another open game tab may have completed a different path. Merge its
  // witnessed pages without overwriting the already recorded texts.
  const merged=new Map(runs.map(r=>[runKey(r),r]));
  for(const r of read(storage)){
   const k=runKey(r),old=merged.get(k);
   if(!old)merged.set(k,r);
   else{const pages=new Map(old.pages.map(p=>[p.id,p]));for(const p of r.pages)mergePage(pages,p);merged.set(k,{...old,complete:old.complete||r.complete,ending:old.ending||r.ending,pages:[...pages.values()],stamp:Math.max(old.stamp,r.stamp)});}
  }
  runs=[...merged.values()];
 }
 function capture(s,{sandbox=false}={}){
  refresh();
  if(!genuine(s,sandbox)||!qualified(s,sandbox)&&!unlock(runs))return false;
  const r=snapshot(s);if(!r||!r.pages.length&&!r.ending)return false;
  // A different choice after loading an earlier checkpoint is a separate path,
  // not a rewrite of a past path. An incomplete prefix is replaced only by a
  // longer path from the same run.
  const key=runKey(r),at=runs.findIndex(p=>runKey(p)===key);
  if(at>=0){
   const prev=runs[at],pages=new Map(prev.pages.map(p=>[p.id,p]));
   for(const p of r.pages)mergePage(pages,p);
   runs[at]={...r,complete:prev.complete||r.complete,ending:r.ending||prev.ending,pages:[...pages.values()],stamp:Math.max(prev.stamp,r.stamp)};
  } else{
   if(r.choice!=='none')runs=runs.filter(p=>p.id!==r.id||p.choice!=='none'||p.complete||p.ending);
   runs.push(r);
  }
  // Retain completed paths preferentially if the archive is full.
  while(runs.length>LIMIT){const i=runs.findIndex(p=>!p.complete&&!p.ending);runs.splice(i<0?0:i,1);}
  const serialized=JSON.stringify({version:VERSION,runs});
  try{if(storage.getItem(SCATTERED_KEY)!==serialized)storage.setItem(SCATTERED_KEY,serialized);}catch{}
  return true;
 }
 function view(s,{sandbox=false}={}){
  refresh();
  if(sandbox||s?.developerSandbox===true)return {unlocked:false,runs:[]};
  if(qualified(s))capture(s);
  if(!unlock(runs))return {unlocked:false,runs:[]};
  const current=s&&genuine(s)?snapshot(s):null;
  const list=runs.map(r=>({...r,pages:r.pages.map(p=>({...p}))}));
  if(current&&current.pages.length){
   // Keep current-save observations separate from historical records; loading
   // an earlier checkpoint never grants Drifter past-branch gameplay knowledge.
   const index=list.findIndex(p=>runKey(p)===runKey(current));
   if(index<0)list.push({...current,current:true});
   else list[index]={...list[index],current:true};
  }
  return {unlocked:true,runs:list,selected:current?runKey(current):null};
 }
 return {capture,view};
}
export function selectArchive(view,key='all'){
 const runs=view?.unlocked?view.runs:[];
 const picked=key==='all'?runs:runs.filter(r=>runKey(r)===key);
 const all=new Map(),ends=new Map();
 for(const r of picked){for(const p of r.pages){const v=all.get(p.id)||{...p,records:[]};v.records.push({run:runKey(r),text:p.text});all.set(p.id,v);}if(r.ending)ends.set(r.ending.id,r.ending);}
 return {pages:[...all.values()],endings:[...ends.values()],runs:picked};
}
export const archiveRunKey=runKey;
