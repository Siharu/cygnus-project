import {PAGE_DESIGN,PAGE_LINKS,selectArchive,archiveRunKey} from './scattered_pages.js';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const asset=id=>new URL('../../../assets/game/scattered_pages/'+id+'.webp',import.meta.url).href;
function wire(a,b){const dx=b.x-a.x,dy=b.y-a.y,l=Math.hypot(dx,dy)||1;
 return `<path d="M${a.x} ${a.y} C${a.x+dx*.34-dy*.09} ${a.y+dy*.34+dx*.09},${b.x-dx*.34-dy*.09} ${b.y-dy*.34+dx*.09},${b.x} ${b.y}" />`;}
export function renderScatteredPages(view,{route='all',page=null,fit=false}={}){
 if(!view?.unlocked)return '';
 const data=selectArchive(view,route),seen=new Set(data.pages.map(p=>p.id));
 let links=PAGE_LINKS.filter(([a,b])=>seen.has(a)&&seen.has(b));
 // Don't imply a shortcut occurred where the intermediate page is known.
 if(seen.has('door'))links=links.filter(([a,b])=>a!=='pad'||b!=='report');
 if(seen.has('prints'))links=links.filter(([a,b])=>a!=='cat'||b!=='watchtower');
 if(seen.has('line'))links=links.filter(([a,b])=>a!=='lost'||b!=='call');
 const cards=data.pages.map(p=>{const d=PAGE_DESIGN[p.id];return `<button class="scatter-card" type="button" data-a="archive-page:${esc(p.id)}" style="--x:${d.x/19.2}%;--y:${d.y/10.8}%;--r:${d.rot}deg" aria-label="${esc(d.title)}" aria-pressed="${page===p.id}"><span class="scatter-tape"></span><img src="${asset(p.id)}" alt="" loading="lazy" decoding="async"><span class="scatter-name">${esc(d.title)}</span><small>${esc(d.place)}</small><i></i></button>`;}).join('');
 const sealed=seen.has('street')?['hail','watch'].filter(k=>!seen.has(k)).map(k=>{const d=PAGE_DESIGN[k];return `<div class="scatter-card sealed" style="--x:${d.x/19.2}%;--y:${d.y/10.8}%;--r:${d.rot}deg" aria-label="Unrecorded route"><span class="sealed-mark">?</span><span class="scatter-name">Unrecorded</span><small>Nothing written here</small></div>`;}).join(''):'';
 const dotted=seen.has('street')?['hail','watch'].filter(k=>!seen.has(k)).map(k=>wire(PAGE_DESIGN.street,PAGE_DESIGN[k])).join(''):'';
 const index=fit&&data.pages.length?`<div class="scatter-index" aria-label="Recorded page index"><b>Recorded pages</b>${data.pages.map(p=>`<button type="button" data-a="archive-page:${esc(p.id)}"><span>${esc(PAGE_DESIGN[p.id].title)}</span><small>${esc(PAGE_DESIGN[p.id].place)}</small></button>`).join('')}</div>`:'';
 const selected=data.pages.find(p=>p.id===page);
 const detail=selected? `<aside class="scatter-detail" role="region" aria-label="Recorded evidence"><button type="button" class="scatter-detail-close" data-a="archive-page-close" aria-label="Close page">×</button><div class="scatter-paper"><small>FIELD RECORD · ${esc(PAGE_DESIGN[selected.id].place)}</small><h2>${esc(PAGE_DESIGN[selected.id].title)}</h2><img src="${asset(selected.id)}" alt="Illustrated scene" decoding="async"><div class="scatter-caption">Illustrated recollection · not a field photograph</div>${selected.records.filter((p,i,a)=>a.findIndex(q=>q.text===p.text)===i).map((p,i)=>`<p>${esc(p.text||'This moment was recorded.')}</p>`).join('')}</div></aside>`:'';
 const controls=`<button type="button" data-a="archive-route:all" aria-pressed="${route==='all'}">All records</button>`+view.runs.map((r,i)=>`<button type="button" data-a="archive-route:${esc(archiveRunKey(r))}" aria-pressed="${route===archiveRunKey(r)}">Record ${i+1}${r.complete?' · Chapter 1':''}${r.ending?' · Ending':''}${r.current?' · Current':''}</button>`).join('');
 const endings=data.endings.length?`<section class="scatter-endings"><h3>Witnessed endings</h3>${data.endings.map(e=>`<article><b>${esc(e.title)}</b><p>${esc(e.summary)}</p></article>`).join('')}</section>`:'';
 return `<section class="scattered-shell ${fit?'scatter-fit':''}" aria-label="Scattered Pages"><header class="scatter-header"><div><span>CYGNUS SIGNAL SERIES</span><h1>Scattered Pages</h1></div><div class="scatter-signal" aria-hidden="true"><svg viewBox="0 0 100 24"><path d="M0 12H14L20 7L26 18L31 5L37 20L44 9L50 12H63L68 6L74 18L79 11H100"/></svg><span>FIELD ARCHIVE</span></div><button data-a="close" type="button" aria-label="Close Scattered Pages">Close ×</button></header><div class="scatter-route" aria-label="Recorded routes"><button type="button" class="scatter-fit-btn" data-a="archive-fit" aria-pressed="${fit}">${fit?'Full size':'Fit board'}</button>${controls}</div><p class="scatter-hint">Recorded threads only. Red lines connect related events, not an exact timeline. Other paths remain blank until witnessed.</p><div class="scatter-scroll" tabindex="0" aria-label="Scroll to explore the flowchart"><div class="scatter-board"><svg class="scatter-wires" viewBox="0 0 1920 1080" preserveAspectRatio="none" aria-hidden="true">${links.map(([a,b])=>wire(PAGE_DESIGN[a],PAGE_DESIGN[b])).join('')}<g class="unseen-wire">${dotted}</g></svg>${cards}${sealed}</div>${index}</div>${endings}${detail}</section>`;
}
export function openTitleArchive(view,onClose){
 if(!view?.unlocked)return null;
 const d=document.createElement('dialog');d.className='scatter-dialog';d.setAttribute('aria-label','Scattered Pages');
 document.body.append(d);let state={route:'all',page:null,fit:false};
 function draw(){const sc=d.querySelector('.scatter-scroll'),x=sc?.scrollLeft??0,y=sc?.scrollTop??0;d.innerHTML=renderScatteredPages(view,state);d.querySelector('.scatter-scroll')?.scrollTo(x,y);}
 function close(){if(d.open)d.close();else d.remove();}
 d.addEventListener('click',e=>{const a=e.target.closest('button[data-a]')?.dataset.a;if(!a)return;if(a==='close')return close();if(a.startsWith('archive-route:')){state.route=a.slice(14);state.page=null;}else if(a.startsWith('archive-page:'))state.page=a.slice(13);else if(a==='archive-page-close')state.page=null;else if(a==='archive-fit')state.fit=!state.fit;draw();if(state.page)d.querySelector('.scatter-detail-close')?.focus();});
 d.addEventListener('cancel',e=>{e.preventDefault();close()});d.addEventListener('close',()=>{d.remove();onClose?.()},{once:true});
 draw();d.showModal();d.querySelector('[data-a=close]')?.focus();return d;
}
