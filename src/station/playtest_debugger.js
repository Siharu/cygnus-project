// Opt-in, read-only playtest trace. Never receives a save writer, world mutator,
// or raw save object; all context is supplied as a small public-field snapshot.
export const PLAYTEST_KEY='cygnus.playtest.trace.v1';
const LIMIT=320, DEDUPE_MS=15000, MAX_TEXT=420;
const LEVELS=['error','review','info','note'];
const PUBLIC_MAPS={0:'Station',1:'Silvan',2:'City',3:'Overlook',4:'Meadow',5:'Rain Road',6:'Embankment',7:'Base',8:'Deepwood',10:'Overgrown Village'};
const FLAG_KEYS=['chapterOne','chapterExpanded','arrived','stationReport','barking','bimoOut','bimoScoutDemo','bimoOutside','shuMet','wtower','wtch','perimeterTracksObserved','survey','relayChecked','mapSeen','ridgeRoadObserved','ridgeFootAccess','cliffRopePlanned','cliffRopeTaken','cliffRopeTied','cityVisited','beyond','sighted','encounter','chase','escaped','cityCall','signalTraced'];
const clean=(v,n=MAX_TEXT)=>String(v??'').replace(/https?:\/\/[^\s?#"'<>]+[?#][^\s"'<>]*/g,a=>a.split(/[?#]/)[0]).replace(/(?:_vercel_share|token|password|secret|api[_-]?key)=[^&\s]+/gi,'[redacted]').replace(/[^\x20-\x7e\u00a0-\uffff\n]/g,' ').slice(0,n);
const safeResource=v=>{try{const u=new URL(String(v), 'https://local.invalid');const p=u.pathname;return /secret|optional.encounter/i.test(p)?'[optional area asset]':clean(p,180);}catch{return clean(v,180);}};
const n=(v,p=1)=>Number.isFinite(v)?Number(v.toFixed(p)):null;
function cleanDetail(d){
 if(!d||typeof d!=='object')return {};
 const out={};for(const [k,v] of Object.entries(d).slice(0,12)){
  if(!/^[a-zA-Z0-9_-]{1,40}$/.test(k)||/token|password|rawSave|credentials/i.test(k))continue;
  if(typeof v==='boolean'||Number.isFinite(v)||v===null)out[k]=v;
  else if(typeof v==='string')out[k]=clean(v,200);
 }
 return out;
}
export function publicSnapshot(s={}){
 const area=!s.started?'Title':PUBLIC_MAPS[s.map]??'Optional area (redacted)';
 const privateArea=s.started&&!Object.hasOwn(PUBLIC_MAPS,s.map);
 const flags={};for(const k of FLAG_KEYS)flags[k]=!!s.flags?.[k];
 return {area,map:privateArea?null:(Number.isInteger(s.map)?s.map:null),room:privateArea?null:(Number.isInteger(s.room)?s.room:null),
   building:privateArea?null:clean(s.building||'',60),x:privateArea?null:n(s.x),z:privateArea?null:n(s.z),privateArea,
   started:!!s.started,begun:!!s.begun,beginning:!!s.beginning,loading:!!s.loading,restoreFailed:!!s.restoreFailed,intro:!!s.intro,
   sandbox:!!s.sandbox,busy:!!s.busy,fainted:!!s.fainted,rope:!!s.rope,pursuit:!!s.pursuit,worldOpen:!!s.worldOpen,paused:!!s.paused,
   objective:privateArea?'[optional area]':clean(s.objective||'',120),assignment:privateArea?'':clean(s.assignment||'',50),
   time:clean(s.time||'',32),weather:clean(s.weather||'',40),hp:n(s.hp),fps:n(s.fps,0),drawCalls:n(s.drawCalls,0),frames:s.frames?{samples:n(s.frames.samples,0),long:n(s.frames.long,0),maxMs:n(s.frames.maxMs,0)}:null,
   chartEligible:!!s.chartEligible&&!privateArea,chartRecorded:typeof s.chartRecorded==='boolean'?s.chartRecorded:null,
   flags:privateArea?{}:flags};
}
export function createTraceRecorder({now=()=>Date.now(),storage=null,key=PLAYTEST_KEY,onChange=()=>{}}={}){
 let enabled=false,loaded=false,entries=[],seq=0,dropped=0,storageFailed=!storage,lastSnapshot=null;const seen=new Map();
 function load(){
  if(loaded)return;loaded=true;if(!storage)return;
  try{const prev=JSON.parse(storage.getItem(key)||'null');if(prev?.schema!==1||!Array.isArray(prev.events))return;
   entries=prev.events.slice(-LIMIT).map(e=>({id:++seq,at:Number.isFinite(e.at)?e.at:now(),level:LEVELS.includes(e.level)?e.level:'info',code:clean(e.code,60),message:clean(e.message),
    repeats:Math.max(1,Math.min(9999,e.repeats|0)),context:e.context?publicSnapshot(e.context):null,detail:cleanDetail(e.detail)}));dropped=Math.max(0,prev.dropped|0);
  }catch{storageFailed=true;}
 }
 function flush(){if(!storage||!loaded)return false;try{storage.setItem(key,JSON.stringify({schema:1,dropped,events:entries}));return true;}catch{storageFailed=true;return false;}}
 function add(level,code,message,detail={},snapshot=lastSnapshot){
  if(!enabled)return false;
  const at=now(),lev=LEVELS.includes(level)?level:'info',c=clean(code,60),hidden=!!snapshot?.privateArea||(snapshot?.started&&!Object.hasOwn(PUBLIC_MAPS,snapshot.map));
  const msg=hidden&&lev!=='note'?'Optional-area event (details hidden).':clean(message),safe=hidden?{}:cleanDetail(detail);
  const sig=lev+'|'+c+'|'+msg+'|'+JSON.stringify(safe),prior=seen.get(sig);
  if(lev!=='note'&&prior&&at-prior.at<DEDUPE_MS&&entries.includes(prior)){prior.repeats++;prior.at=at;onChange();return true;}
  const event={id:++seq,at,level:lev,code:c,message:msg,repeats:1,context:snapshot?publicSnapshot(snapshot):null,detail:safe};
  entries.push(event);seen.set(sig,event);
  if(entries.length>LIMIT){const i=entries.findIndex(e=>e.level==='info');const removed=entries.splice(i>=0?i:0,1)[0];if(removed){dropped++;for(const [k,v] of seen)if(v===removed)seen.delete(k);}}
  if(seen.size>LIMIT*2)seen.clear();
  onChange();return true;
 }
 return {get enabled(){return enabled;},get storageFailed(){return storageFailed;},get entries(){return entries.slice();},get dropped(){return dropped;},
  setEnabled(v){v=!!v;if(v===enabled)return;if(v){load();enabled=true;add('info','trace-enabled','Playtest diagnostics enabled. No gameplay state is modified.');}
   else{add('info','trace-disabled','Playtest diagnostics disabled.');flush();enabled=false;onChange();}},
  context(s){if(enabled)lastSnapshot=publicSnapshot(s);},get contextNow(){return lastSnapshot;},add,flush,
  clear(){if(!enabled)return;entries=[];seen.clear();dropped=0;seq=0;lastSnapshot=null;flush();onChange();},
  report(){return {schema:'cygnus-playtest-report/1',build:'Chapter1 debugger v1',exportedAt:new Date(now()).toISOString(),storageFailed,dropped,context:lastSnapshot,events:entries.map(e=>({...e}))};}
 };
}
export function createTraceMonitor(recorder,{clock=()=>Date.now()}={}){
 let prior=null,missingChart=0,slow=0,stall=null,noted=new Set();
 function review(code,msg,detail){if(noted.has(code))return;noted.add(code);recorder.add('review',code,msg,detail);}
 function reset(){prior=null;missingChart=0;slow=0;stall=null;noted.clear();}
 return {reset,sample(input){
  if(!recorder.enabled)return;const s=publicSnapshot(input);recorder.context(s);
  if(!prior||prior.area!==s.area||prior.room!==s.room||prior.building!==s.building)recorder.add('info','scene','Scene changed: '+s.area+(s.room>=0?' · room '+s.room:' · exterior'),{area:s.area,room:s.room});
  if(!prior||prior.sandbox!==s.sandbox)recorder.add('info','session-mode',s.sandbox?'Explicit non-saving sandbox':'Normal session (no sandbox)');
  if(!prior||prior.objective!==s.objective||prior.assignment!==s.assignment)recorder.add('info','objective',s.objective||'No visible objective at this instant.',{assignment:s.assignment});
  if(prior&&!s.privateArea&&!prior.privateArea){const changes=FLAG_KEYS.filter(k=>prior.flags[k]!==s.flags[k]);if(changes.length)recorder.add('info','story-flags','Tracked Chapter 1 flags changed.',{changes:changes.map(k=>k+':'+Number(s.flags[k])).join(', ')});}
  if(!prior||prior.weather!==s.weather)recorder.add('info','weather','Weather: '+(s.weather||'not initialized'));
  if(s.restoreFailed&&!prior?.restoreFailed)recorder.add('error','restore-failed-state','Restore failed and checkpoint safety guard is active.');
  const eligible=s.started&&s.begun&&!s.intro&&!s.loading&&!s.restoreFailed&&!s.sandbox&&!s.privateArea&&!s.busy&&!s.fainted&&!s.rope&&!s.paused&&!s.worldOpen;
  if(eligible&&s.map===2&&s.flags.chapterOne&&!s.flags.cliffRopeTied)review('city-rope-state','City is active without a tied-rope flag. A legacy save may explain this; verify route history.');
  if(eligible&&s.chartEligible&&s.chartRecorded===false){if(++missingChart>=3)review('chart-unrecorded','Current eligible survey cell remained unrecorded across three samples. Check exploration history.');}else missingChart=0;
  if(eligible&&s.frames&&s.frames.samples>=3&&(s.frames.long>=3||s.frames.maxMs>=250)){if(++slow>=3)review('sustained-long-frames','Several observation intervals had long frames. This may be device or loading related.',{maxMs:s.frames.maxMs,approxFps:s.fps});}else slow=0;
  if(eligible&&s.objective&&s.room<0){
   const key=s.area+'|'+s.objective;
   if(!stall||stall.key!==key)stall={key,at:clock(),walk:0,x:s.x,z:s.z};
   else{
    if(s.x!==null&&stall.x!==null&&s.z!==null&&stall.z!==null){const d=Math.hypot(s.x-stall.x,s.z-stall.z);if(d<10)stall.walk+=d;}
    stall.x=s.x;stall.z=s.z;
    if(stall.walk>80&&clock()-stall.at>180000)review('long-objective-'+s.area,'Same objective after substantial movement. Could be intentional exploration; check route or trigger.',{distance:Math.round(stall.walk),objective:s.objective});
   }
  }else stall=null;
  prior=s;
 }};
}
function textReport(report){
 const lines=['A Different Sky — playtest diagnostic report','Build: '+report.build,'Exported: '+report.exportedAt,'Read-only evidence. ERROR = observed failure; REVIEW = uncertain, investigate; INFO = timeline; NOTE = player observation.','Dropped older entries: '+report.dropped,'Session storage unavailable: '+report.storageFailed,''];
 for(const e of report.events){
  const c=e.context;lines.push(new Date(e.at).toISOString()+' ['+e.level.toUpperCase()+'] '+e.code+(e.repeats>1?' ×'+e.repeats:'')+' — '+e.message);
  if(c)lines.push('  '+c.area+(c.x!==null?' ('+c.x+', '+c.z+')':'')+' | room '+(c.room??'—')+' | '+(c.objective||'—')+' | '+(c.weather||'—')+' '+(c.time||'')+' | '+(c.sandbox?'sandbox':'normal')+' | '+(c.fps??'—')+' fps');
  if(Object.keys(e.detail).length)lines.push('  '+JSON.stringify(e.detail));
 }
 lines.push('','Current context: '+JSON.stringify(report.context,null,2));
 return lines.join('\n');
}
export function createPlaytestDebugger({doc=globalThis.document,win=globalThis.window,now=()=>Date.now(),monotonic=()=>performance.now()}={}){
 let storage=null;try{storage=win?.sessionStorage??null;}catch{}
 let active=false,root=null,panel=null,toggle=null,badge=null,list=null,status=null,filter='all',note=null,copyFallback=null,flushTimer=null,renderTimer=null;
 let lastPoll=-Infinity,frames={samples:0,long:0,maxMs:0};
 const schedule=()=>{
  if(!active)return;
  if(flushTimer===null)flushTimer=win.setTimeout(()=>{flushTimer=null;recorder.flush();},500);
  if(renderTimer===null)renderTimer=win.setTimeout(()=>{renderTimer=null;draw();},120);
 };
 const recorder=createTraceRecorder({now,storage,onChange:schedule});
 const monitor=createTraceMonitor(recorder,{clock:monotonic});
 const errorHandler=e=>{try{
  const tag=e.target?.tagName;
  if(tag&&e.target!==win&&e.target!==doc){const path=safeResource(e.target.currentSrc||e.target.src||e.target.href||'');recorder.add('error','resource-load-failed','Browser reported a resource-load failure.',{tag,path});}
  else recorder.add('error','javascript-error',clean(e.message||'Uncaught browser error'),{file:safeResource(e.filename),line:e.lineno??0,column:e.colno??0});
 }catch{}};
 const rejectHandler=e=>{try{recorder.add('error','unhandled-rejection',clean(e.reason?.message??e.reason??'Unhandled promise rejection'));}catch{}};
 const onHide=()=>{if(recorder.enabled)recorder.flush();};
 const mk=(tag,text,cls)=>{const e=doc.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e;};
 function make(){
  root=mk('aside');root.id='playtest-debugger';root.setAttribute('aria-label','Playtest debugger');
  toggle=mk('button','PLAYTEST DEBUG','ptd-toggle');toggle.type='button';toggle.setAttribute('aria-expanded','false');
  badge=mk('span','0 errors · 0 review','ptd-count');toggle.append(badge);root.append(toggle);
  panel=mk('section');panel.className='ptd-panel';panel.hidden=true;
  const h=mk('div',null,'ptd-head');h.append(mk('strong','PLAYTEST DEBUGGER'),mk('small','Read-only · local report'));
  const close=mk('button','Close');close.type='button';close.onclick=()=>setOpen(false);h.append(close);panel.append(h);
  const controls=mk('div',null,'ptd-actions');
  const button=(text,run)=>{let b=mk('button',text);b.type='button';b.onclick=run;controls.append(b);return b;};
  button('Copy report',async()=>{const text=textReport(recorder.report());try{await win.navigator.clipboard.writeText(text);status.textContent='Report copied.';}catch{copyFallback.value=text;copyFallback.hidden=false;copyFallback.focus();copyFallback.select();status.textContent='Clipboard unavailable. Select and copy report below.';}});
  button('Download JSON',()=>{const text=JSON.stringify(recorder.report(),null,2);const url=win.URL.createObjectURL(new Blob([text],{type:'application/json'}));const a=mk('a');a.href=url;a.download='different-sky-playtest-'+new Date(now()).toISOString().replace(/[:.]/g,'-')+'.json';doc.body.append(a);a.click();a.remove();win.setTimeout(()=>win.URL.revokeObjectURL(url),1000);status.textContent='Report downloaded.';});
  let armed=false;const clear=button('Clear report',()=>{if(!armed){armed=true;clear.textContent='Confirm clear';win.setTimeout(()=>{armed=false;clear.textContent='Clear report';},3000);return;}armed=false;clear.textContent='Clear report';recorder.clear();monitor.reset();status.textContent='Report cleared.';draw();});panel.append(controls);
  const noteRow=mk('div',null,'ptd-note');note=mk('textarea');note.placeholder='What seems wrong? (optional)';note.rows=2;note.maxLength=240;note.setAttribute('aria-label','Playtester note');const mark=mk('button','Mark issue here');mark.type='button';mark.onclick=()=>{recorder.add('note','player-witness',note.value.trim()||'Player marked a possible issue at the current position.');note.value='';status.textContent='Observation recorded.';recorder.flush();draw();};noteRow.append(note,mark);panel.append(noteRow);
  const filters=mk('div',null,'ptd-filters');for(const [k,label] of [['all','All'],['error','Errors'],['review','Review'],['info','Timeline'],['note','Notes']]){const b=mk('button',label);b.type='button';b.dataset.filter=k;b.setAttribute('aria-pressed',String(k===filter));b.onclick=()=>{filter=k;for(const x of filters.children)x.setAttribute('aria-pressed',String(x.dataset.filter===k));draw();};filters.append(b);}panel.append(filters);
  status=mk('p','Errors are observed failures. Review means uncertain, not a confirmed bug.','ptd-status');panel.append(status);
  list=mk('ol',null,'ptd-list');list.setAttribute('aria-label','Recorded diagnostic events');panel.append(list);
  copyFallback=mk('textarea');copyFallback.readOnly=true;copyFallback.hidden=true;copyFallback.rows=5;copyFallback.setAttribute('aria-label','Report text for manual copying');panel.append(copyFallback);
  root.append(panel);doc.body.append(root);toggle.onclick=()=>setOpen(panel.hidden);
  root.addEventListener('keydown',e=>{e.stopPropagation();if(e.code==='Escape'&&!panel.hidden){e.preventDefault();setOpen(false);toggle.focus();}});
  root.addEventListener('pointerdown',e=>e.stopPropagation());root.addEventListener('touchstart',e=>e.stopPropagation(),{passive:true});
 }
 function setOpen(v){if(!panel)return;panel.hidden=!v;toggle.setAttribute('aria-expanded',String(v));if(v)draw();}
 function draw(){
  if(!root||!active)return;const all=recorder.entries;
  badge.textContent=all.filter(e=>e.level==='error').length+' errors · '+all.filter(e=>e.level==='review').length+' review';
  if(panel.hidden)return;
  const entries=all.filter(e=>filter==='all'||e.level===filter).slice(-70).reverse(),frag=doc.createDocumentFragment();
  for(const e of entries){const li=mk('li',null,'ptd-'+e.level);li.append(mk('b',e.level.toUpperCase()+' · '+e.code+(e.repeats>1?' ×'+e.repeats:'')),mk('span',e.message),mk('small',new Date(e.at).toLocaleTimeString()+' · '+(e.context?.area||'pre-initialization')+(e.context?.x!==null&&e.context?.x!==undefined?' ('+e.context.x+', '+e.context.z+')':'')));frag.append(li);}
  if(!entries.length)frag.append(mk('li','No matching events yet.'));
  const top=list.scrollTop;list.replaceChildren(frag);list.scrollTop=top;
  if(recorder.storageFailed)status.textContent='Session buffering unavailable; copy or download before reload.';
 }
 function setEnabled(v){
  v=!!v;if(v===active)return;active=v;frames={samples:0,long:0,maxMs:0};
  if(v){if(!root)make();root.hidden=false;recorder.setEnabled(true);monitor.reset();lastPoll=-Infinity;
   win.addEventListener('error',errorHandler,true);win.addEventListener('unhandledrejection',rejectHandler);win.addEventListener('pagehide',onHide);draw();}
  else{recorder.setEnabled(false);win.removeEventListener('error',errorHandler,true);win.removeEventListener('unhandledrejection',rejectHandler);win.removeEventListener('pagehide',onHide);
   if(root)root.hidden=true;if(flushTimer!==null)win.clearTimeout(flushTimer);if(renderTimer!==null)win.clearTimeout(renderTimer);flushTimer=renderTimer=null;monitor.reset();}
 }
 return {get enabled(){return active;},setEnabled,report:(level,code,msg,detail)=>{try{recorder.add(level,code,msg,detail);}catch{}},
   frame(ms){if(!active||doc.hidden||!Number.isFinite(ms))return;frames.samples++;frames.long+=ms>=100?1:0;frames.maxMs=Math.max(frames.maxMs,ms);},
   sample(getSnapshot){if(!active||doc.hidden)return;const t=monotonic();if(t-lastPoll<1250)return;lastPoll=t;try{const s=getSnapshot();monitor.sample({...s,frames:{...frames}});}catch(e){recorder.add('review','diagnostic-sampling','Diagnostic sampler unavailable; gameplay is unaffected.',{reason:clean(e?.message??e,100)});}frames={samples:0,long:0,maxMs:0};},
   inspect:()=>active?recorder.report():null};
}
