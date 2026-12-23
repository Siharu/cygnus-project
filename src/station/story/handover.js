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
  const button=(label,action)=>{
    const b=document.createElement('button');
    b.textContent=label;
    b.onclick=action;
    actions.append(b);
  };
  get('.plate button').onclick=close;

  function say(next) {
    line=next;
    since=performance.now();
    get('.channel').textContent=line.local?'DRIFTER   /   FIELD':'RELAY OPERATOR   /   HQ';
    get('.channel').classList.toggle('local',line.local);
    get('p').textContent=line.text;
    tone(line.local?410:740,0,.08,.026,'triangle');
    actions.replaceChildren();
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
    actions.firstChild.focus({preventScroll:true});
  }
  function present() {
    say(opening[index]);
    if(index<opening.length-1){
      button('Continue ▸',()=>{
        index++;
        if(!message.answered){message.callLine=index;onChange()}
        present();
      });
    } else if (message.answered) {
      // A replay follows the saved choice and never sends another reply.
      const chosen=message.replies?.find(([key])=>key===message.answered);
      const reply=story.S.msgs.find(m=>m.id==='hq_missing_'+message.answered);
      if(chosen && reply)button('Continue ▸',()=>{
        say({pose:'poker',local:true,text:chosen[1]});
        button('Continue ▸',()=>answer(reply));
        actions.firstChild.focus({preventScroll:true});
      });
      else button('Close link',close);
    } else {
      message.read=true;
      onChange();
      for(const [key,label] of message.replies || [])button(label,()=>{
        const sent=story.reply(message.id,key,connected());
        if(!sent)return;
        onChange();
        if(sent.state==='Queued')return open(sent.id);
        waiting='hq_missing_'+key;
        say({pose:'poker',local:true,text:label});
        button('Close link',close);
      });
      button('Answer later',close);
    }
    actions.firstChild.focus({preventScroll:true});
  }
  function answer(m) {
    waiting=null;
    const parts=m.body.split(/(?<=\.) (?=We sent supplies)/);
    function show(i) {
      say({pose:'serious',text:parts[i]});
      if(i+1<parts.length)button('Continue ▸',()=>show(i+1));
      else {
        if(!m.read){m.read=true;onChange()}
        button('End transmission',close);
      }
      actions.firstChild.focus({preventScroll:true});
    }
    show(0);
  }
  function frame(now){
    if(now-last>=60 && !document.hidden){
      last=now;
      const m=waiting && story.S.msgs.find(m=>m.id===waiting);
      if(m && now-since>1500)answer(m);
      const t=(now-start)/1000;
      status.textContent=draw(t,Math.max(0,now-since)/1000,line,signal().bars);
      clock.textContent=[Math.floor(t/60),Math.floor(t%60)].map(n=>String(n).padStart(2,'0')).join(':');
    }
    raf=requestAnimationFrame(frame);
  }
  if(conversation)exchange(conversation.index);
  else if(message.id==='hq_missing'){
    index=message.answered?0:Math.min(message.callLine || 0,opening.length-1);
    present();
  }else answer(message);
  frame(start);
  return ()=>cancelAnimationFrame(raf);
}
