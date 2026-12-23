// Field notebook presentation over the existing story state. Never change save schema.
import {contactRecords} from './contact_review.js';
export const LOG_SECTIONS = ['Journal', 'Evidence', 'Radio', 'Contacts'];
const stamp = n => Number.isFinite(n) ? n : 0;
const order = (a,b) => b.at-a.at;
export function logEntries(S, section, questions = [], mysteries = []) {
  const note = n => ({key:'n:'+n.id, at:stamp(n.received), title:n.title, n});
  const notes = S.notes || [], messages = S.msgs || [];
  if(section==='Contacts')return contactRecords(S).map((c,i)=>({key:'c:'+c.id,at:stamp(c.at),title:'Contact '+String(i+1).padStart(2,'0'),c})).sort(order);
  if (section === 'Journal') return questions.map(id => mysteries.find(m=>m.id===id)).filter(Boolean).map(q=>({key:'q:'+q.id,at:0,title:q.title,q}));
  if (section === 'Radio') {
    const duplicates = new Set(messages.map(m=>(m.dir==='in'?'msg-':'tx-')+m.id));
    return [...messages.map(m=>({key:'m:'+m.id, at:stamp(m.received ?? m.created), title:m.title, m})),
      ...notes.filter(n=>['Reports','Transmissions'].includes(n.cat)&&!duplicates.has(n.id)).map(note)].sort(order);
  }
  return notes.filter(n=>!['Reports','Transmissions'].includes(n.cat)).map(note).sort((a,b)=>Number(!!b.n.pinned)-Number(!!a.n.pinned)||order(a,b));
}
export function logFilters(section,list) {
  if (section==='Journal'||section==='Contacts') return [];
  const filters=[['@all','All entries']];
  if(section==='Radio') {
    if(list.some(e=>e.m?.dir==='in')) filters.push(['@in','Received']);
    if(list.some(e=>e.m?.dir==='out')) filters.push(['@out','Sent / drafts']);
    if(list.some(e=>e.n)) filters.push(['@records','Filed reports']);
  }else{
    if(list.some(e=>e.n?.pinned)) filters.push(['@pinned','Pinned']);
    for(const cat of [...new Set(list.map(e=>e.n?.cat||'Field notes'))].sort()) filters.push(['cat:'+cat,cat]);
  }
  return filters;
}
export function visibleLogEntries(section,list,filter='@all') {
  if(filter==='@in') return list.filter(e=>e.m?.dir==='in');
  if(filter==='@out') return list.filter(e=>e.m?.dir==='out');
  if(filter==='@records') return list.filter(e=>e.n);
  if(filter==='@pinned') return list.filter(e=>e.n?.pinned);
  if(section==='Evidence'&&filter.startsWith('cat:')) return list.filter(e=>(e.n?.cat||'Field notes')===filter.slice(4));
  return list;
}
export const unreadLogMessage=(S,m)=>m.dir==='in'&&!m.read&&!S.read?.['m:'+m.id];
export function freshLogEntry(S,e) {return e.c?false:e.m?unreadLogMessage(S,e.m):!e.q&&!S.read?.[e.key];}
export function markLogEntry(S,e) {
  if(!e||e.c) return false;
  S.read ||= {};
  const changed=!S.read[e.key]||(e.m?.dir==='in'&&!e.m.read);
  S.read[e.key]=true;
  if(e.m?.dir==='in') e.m.read=true;
  return !!changed;
}
