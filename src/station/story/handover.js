import {hqHandoverState} from './core.js';
import { morningReport } from './morning.js';
import { relayFeed } from './relay_feed.js';

// The filed report stays intact. Perform the first exchange at the terminal.
const script = [
  ['poker', 'Drifter, this is WNCORE. How’s the handover?'],
  ['poker', 'There wasn’t one.', true],
  ['confused', 'I checked the cottage. All three floors of the tower, too.', true],
  ['confused', 'And the crew?'],
  ['confused', 'All four are missing.', true],
  ['surprised', '…All four?'],
  ['serious', 'Hold on. Let me pull up the shift log.'],
  ['confused', 'That can’t be right. We spoke to them three hours before your scheduled arrival.'],
  ['serious', 'They were supposed to meet you at the station.'],
  ['serious', 'Check the surrounding buildings and report back.']
].map(([pose,text,local=false],i)=>({pose,text,local,check:i===6}));

const concise = [
  ['poker','Drifter, this is WNCORE. How’s the handover?'],
  ['poker','There wasn’t one. I checked the cottage and all three floors. Nobody’s here.',true],
  ['confused','All four?'],
  ['confused','All four posts empty. The arrival sheet marked my time, but nobody’s here.',true],
  ['serious','Hold on. Let me pull up the shift log.'],
  ['confused','We spoke to them about three hours before your scheduled arrival. They were supposed to meet you.'],
  ['serious','Check the rest of the grounds. Report what you actually find. Keep the relay online. We still need your field survey.']
].map(([pose,text,local=false],i)=>({pose,text,local,check:i===4}));

export function buildHandoverLines(message, observation, legacy=false){
  if(Array.isArray(message.handoverLines)&&message.handoverLines.length)return message.handoverLines;
  const opening=(legacy?script:concise).slice();
  if(observation){
    const check=opening.findIndex(line=>line.check);
    opening.splice(check,1,{pose:'surprised',text:observation.report,local:true},{...opening[check],text:observation.reply});
  }
  message.handoverLines=opening;message.handoverVersion=legacy?1:2;
  return opening;
}

export function handover({box, story, message, conversation, calm, signal, tone, close, connected, onChange, open}) {
  const previousFind=message.shiftFind,hadLines=!!message.handoverLines;
  const legacy=message.handoverVersion!==2&&(message.callLine!==undefined||message.read||message.answered||previousFind!==undefined);
  const observation=message.id==='hq_missing' && morningReport(story,message);
  const opening=message.id==='hq_missing'?buildHandoverLines(message,observation,legacy):script;
  if(message.shiftFind!==previousFind || message.id==='hq_missing'&&!hadLines)onChange();
  box.innerHTML = `<section class="field-set" role="dialog" aria-modal="true" aria-label="WNCORE relay">
    <div class="plate"><b>WNCORE</b><i></i> RELAY / 07 <button aria-label="Close link">×</button></div>
    <div class="monitor"><canvas aria-hidden="true"></canvas><span></span><time></time></div>
    <div class="comms"><div class="channel"></div><p aria-live="polite"></p><div class="answers"></div></div>
  </section>`;
  const get = selector => box.querySelector(selector);
  const draw = relayFeed(get('canvas'),calm());
  const actions=get('.answers'), status=get('.monitor span'), clock=get('time');
  const start=performance.now();
  let since=start, line, index=0, waiting, raf, last=-Infinity;
  const button=(label,action,{parent=actions,cls='',key,disabled=false}={})=>{
    const b=document.createElement('button');
    b.type='button';b.className=cls;
    b.textContent=label;
    if(key)b.dataset.question=key;
    b.disabled=disabled;
    b.onclick=action;
    parent.append(b);
    return b;
  };
  const focusFirst=()=> {
    const actionable=actions.querySelector('.hq-inquiry:enabled')||actions.querySelector('.hq-confirm:enabled')||actions.querySelector('button:not([disabled])');
    actionable?.focus({preventScroll:actions.dataset.mode!=='inquiries'});
  };
  get('.plate button').onclick=close;

  function say(next) {
    line=next;
    since=performance.now();
    get('.channel').textContent=line.local?'DRIFTER   /   FIELD':'RELAY OPERATOR   /   HQ';
    get('.channel').classList.toggle('local',line.local);
    get('p').textContent=line.text;
    tone(line.local?410:740,0,.08,.026,'triangle');
    actions.dataset.mode='line';actions.replaceChildren();
  }
  function exchange(i) {
    const [speaker,text]=conversation.lines[i];
    const local=speaker==='Drifter';
    const pose=i===0 && message.type==='cityCall'?'surprised':local?'poker':'serious';
    say({local,text,pose});
    const end=i+1===conversation.lines.length;
    button(end?'End transmission':'Continue ▸',()=>{
      if(end)close();
      conversation.advance(i);
      if(!end)exchange(i+1);
    });
    focusFirst();
  }
  function present() {
    say(opening[index]);
    if(index<opening.length-1){
      button('Continue ▸',()=>{
        index++;
        if(!hqHandoverState(story.S).complete){message.callLine=index;onChange()}
        present();
      },{cls:'hq-line-next'});
      focusFirst();
      return;
    }
    inquiryMenu();
  }
  function inquiryMenu() {
    const thread=hqHandoverState(story.S);
    if(!message.read){message.read=true;onChange();}
    if(thread.pending){
      if(thread.pending.response)return answer(thread.pending.response);
      return waitFor(thread.pending);
    }
    say(opening[opening.length-1]);
    if(thread.complete){
      if(thread.grandfathered) {
        // Preserve a legacy call's actual saved choice, not three invented answers.
        const legacyReply=thread.rows.concat(thread.confirmation).find(r=>r.key===message.answered&&r.response);
        if(legacyReply)button('Replay saved reply',()=>answer(legacyReply.response));
      }else {
        // Read-only transcript access on completed handovers.
        for(const row of thread.rows)if(row.response)button(row.label,()=>answer(row.response),{cls:'hq-replay'});
        if(thread.confirmation.response)button('Replay final acknowledgment',()=>answer(thread.confirmation.response),{cls:'hq-replay'});
      }
      button('Close link',close,{cls:'hq-line-next'});
      focusFirst();return;
    }
    actions.dataset.mode='inquiries';
    const heading=document.createElement('div');
    heading.className='hq-inquiry-heading';heading.setAttribute('aria-live','polite');
    const title=document.createElement('span');title.textContent='Clarify last contact';
    const count=document.createElement('span');count.textContent=thread.answeredCount+' / 3 answered';
    heading.append(title,count);actions.append(heading);
    const list=document.createElement('div');list.className='hq-inquiry-list';list.setAttribute('role','group');list.setAttribute('aria-label','Questions for WNCORE');
    for(const [i,row] of thread.rows.entries()){
      const answered=row.status==='read';
      const b=button('',()=>send(row),{parent:list,cls:'hq-inquiry'+(answered?' answered':''),key:row.key,disabled:answered});
      const num=document.createElement('span');num.className='hq-question-num';num.textContent=answered?'✓':String(i+1).padStart(2,'0');num.setAttribute('aria-hidden','true');
      const label=document.createElement('span');label.className='hq-question-text';label.textContent=row.label;
      const state=document.createElement('span');state.className='hq-question-state';state.textContent=answered?'Answered':'Ask';
      b.setAttribute('aria-label',row.label+(answered?' · Answered':''));
      b.append(num,label,state);
    }
    actions.append(list);
    const footer=document.createElement('div');footer.className='hq-footer';
    const hint=document.createElement('p');hint.className='hq-confirm-hint';hint.textContent=thread.ready?'All questions answered. Finish the handover.':'Hear all three replies before acknowledging the assignment.';
    hint.id='hq-confirm-hint';footer.append(hint);
    button('Close link',close,{parent:footer,cls:'hq-close'});
    const confirm=button('Understood.',()=>send(thread.confirmation),{parent:footer,cls:'hq-confirm',key:'copy',disabled:!thread.ready});
    confirm.setAttribute('aria-describedby','hq-confirm-hint');
    actions.append(footer);
    focusFirst();
  }
  function send(row) {
    const sent=story.reply(message.id,row.key,connected());
    if(!sent)return;
    onChange();
    const current=hqHandoverState(story.S);
    const updated=current.rows.concat(current.confirmation).find(r=>r.key===row.key);
    // A legacy confirmation already in the log does not send twice.
    if(current.complete)return close();
    if(updated.response)return answer(updated.response);
    waitFor(updated);
  }
  function waitFor(row) {
    waiting='hq_missing_'+row.key;
    // A queued / failed draft restored from a save resumes when the real relay
    // is available; do not require a hidden outbox action behind this dialogue.
    if(row.outgoing&&['Draft','Failed','Queued'].includes(row.outgoing.state)&&connected())
      story.transmit(row.outgoing.id,true);
    say({pose:'poker',local:true,text:row.label});
    const state=document.createElement('div');state.className='hq-wait';state.setAttribute('role','status');actions.append(state);
    const queued=row.outgoing?.state==='Queued'||row.outgoing?.state==='Draft'||row.outgoing?.state==='Failed';
    state.textContent=queued?'Reply queued · Return to the relay terminal.':'Waiting for WNCORE…';
    button(queued?'Return to terminal':'Close link',close,{cls:'hq-line-next'});
    focusFirst();
  }
  function answer(m) {
    waiting=null;
    const parts=m.body.split(/(?<=\.) (?=We sent supplies)/);
    const key=m.id.replace(/^hq_missing_/,'').split('#')[0], replay=!!m.read;
    function done(){
      if(!m.read){m.read=true;delete m.responseLine;onChange()}
      // Resume the unfinished question thread even if the answer arrived while
      // the radio was closed or was reopened from the terminal/logbook.
      if(key==='copy'||hqHandoverState(story.S).complete||replay&&message.id==='hq_missing')return close();
      if(message.id==='hq_missing')return inquiryMenu();
      open('hq_missing');
    }
    function show(i) {
      say({pose:'serious',text:parts[i]});
      if(i+1<parts.length)button('Continue ▸',()=>{
        if(!m.read){m.responseLine=i+1;onChange()}
        show(i+1);
      },{cls:'hq-line-next'});
      else button(key==='copy'||hqHandoverState(story.S).complete||replay&&message.id==='hq_missing'?'End transmission':'Back to questions',done,{cls:'hq-line-next'});
      focusFirst();
    }
    show(replay?0:Math.min(m.responseLine||0,parts.length-1));
  }
  function frame(now){
    if(now-last>=60 && !document.hidden){
      last=now;
      const m=waiting && story.S.msgs.find(m=>m.id===waiting);
      if(m && now-since>850)answer(m);
      else if(waiting){
        const row=hqHandoverState(story.S).pending, wait=get('.hq-wait');
        if(wait&&row){
          const queued=['Queued','Draft','Failed'].includes(row.outgoing?.state);
          const next=queued?'Reply queued · Return to the relay terminal.':'Waiting for WNCORE…';
          if(wait.textContent!==next)wait.textContent=next;
        }
      }
      const t=(now-start)/1000;
      status.textContent=draw(t,Math.max(0,now-since)/1000,line,signal().bars);
      clock.textContent=[Math.floor(t/60),Math.floor(t%60)].map(n=>String(n).padStart(2,'0')).join(':');
    }
    raf=requestAnimationFrame(frame);
  }
  if(conversation)exchange(conversation.index);
  else if(message.id==='hq_missing'){
    const thread=hqHandoverState(story.S);
    index=thread.complete?0:message.read?opening.length-1:Math.min(message.callLine || 0,opening.length-1);
    present();
  }else answer(message);
  frame(start);
  return ()=>cancelAnimationFrame(raf);
}
