import {hqHandoverState} from './core.js';
import { prepareThoughtDraft, setThoughtDraftView, submitThoughtDraft } from './thinkthunk_state.js';
import { recordRouteCaution } from './field_observations.js';
// First assignment. The terminal saves each outgoing report in the regular outbox.
// Reopening a closed call resumes at the last acknowledged line.
const reports = {
  survey: [
    'Station perimeter search',
    'No sign of the crew. Two mugs were still warm when I checked the cottage. Two sets of tracks from the water tower to the ranger tower. The binoculars were trained on the ridge.',
    ['WNCORE HQ', 'Two sets of tracks. If those are theirs, we’re still missing the other two.'],
    ['WNCORE HQ', 'Run diagnostics on the racks. Keep the relay online and continue your original assignment.'],
    ['Drifter', 'Understood. I’ll check the racks.']
  ],
  cityCall: [
    'City beyond the ridge',
    'Modern city in ruins. Power still on. Streets mostly clear. A pack of Husks, too many to fight. One possible human contact. Lost sight of him.',
    ['WNCORE HQ', 'A city? That can’t be right. Our latest survey shows the relay station and forest. There’s no city marked.'],
    ['Drifter', 'Then your survey’s wrong. I just ran for my life.'],
    ['Drifter', 'What about the animals? A shepherd called Bimo and a cat. Shu, I think.'],
    ['WNCORE HQ', 'No animals on the register. Hang on… This station does order pet food.'],
    ['Drifter', 'The crew could be down there. Can you send a combat team?'],
    ['WNCORE HQ', 'I’ll put in the request. Most of our teams are still in Russia. I can’t promise anyone.'],
    ['WNCORE HQ', 'We need that relay, 010. Until today we rated it the safest post outside HQ. Keep us updated.'],
    ['Drifter', 'Understood.']
  ]
};

// Follow up only details actually heard during the opening call.
const followUp = {
  who: 'I tried Erina’s desk again. It’s ringing in an empty room, isn’t it?',
  when: 'I checked that time again. Three hours and twelve minutes before your scheduled arrival. No call after that.',
  what: 'Our end still shows normal traffic. It looked just like this when they told us they were waiting for you.'
};

// Pure semantic readiness: numbered objective cache is never the encounter gate.
// A witnessed encounter is already in progress; preserve that save even if it
// predates some of the station checklist. A city visit alone is not evidence
// that the assignment was completed.
export function cityMissionReady(S){
  const f=S.flags;
  return !!(f.sighted||f.figureApproach||f.encounter||f.escaped||f.cityCall||f.signalTraced||
    (f.stationReport&&f.barking&&f.bimoOut&&f.bimoScoutDemo&&f.bimoOutside&&f.shuMet&&
     f.wtower&&f.wtch&&f.survey&&f.relayChecked&&f.mapSeen&&
     (!f.chapterExpanded||f.perimeterTracksObserved)));
}

export function chapterDoor(f, id) {
  if (!f.chapterOne || id === 'cottage') return;
  if (!f.stationReport) return f.searched.cottage ? 'I need to find them first.' : 'I need to check the tower and the cottage first.';
  if (!f.barking) return 'I need to hear back from WNCORE first.';
  if (id === 'shed' || f.shuMet || (id === 'depot' && f.bimoScoutDemo)) return;
  return f.bimoOut ? 'Where did Bimo go?' : 'I should check that barking first.';
}

// HQ responds to the selected assessment without corroborating it. Same line
// counts as before, so the acknowledgement cursor stays stable.
function assessmentReply(a) {
  if(!a) return '';
  const text=({
    'ridge-check':'We’ll treat the ridge as a lead, not a location.',
    'interrupted-shift':'An interrupted shift is possible. We can’t tell you why.',
    'inconsistent-logs':'We’ll compare the records here.',
    'search-for-crew':'We’ll note that the man is unidentified.',
    'map-discrepancy':a.mystery==='m6'?'Send measurements as you obtain them.':'We’ll compare the chart against your report.',
    'avoid-area':'Avoid that route until we know more.',
    'uncertain':'Understood. Keep to verified observations.'
  })[a.id]||'We’ve noted your assessment.';
  return ' '+text+' We can’t confirm it from here.';
}
function callLines(key, context, prior = {}, assessment) {
  const lines = reports[key].slice(2).map(line=>[...line]);
  if (key === 'survey') {
    const questions=Array.isArray(context.questions)?context.questions:[context.question];
    const heard=questions.filter(k=>Object.hasOwn(followUp,k));
    const extra=heard.length===3?'Erina’s desk is still ringing out. No contact since the call three hours and twelve minutes before your scheduled arrival. Our end still shows normal traffic.':heard.map(k=>followUp[k]).join(' ');
    const shared=context.legacyAcknowledged?'Two sets of tracks. That still leaves two people unaccounted for.':context.tracks===false?'Mud at the ladder and binoculars trained on the ridge. We don’t know who left.':lines[0][1];
    if(context.legacyAcknowledged)lines[0]=['WNCORE HQ',shared];
    if(extra) lines[0]=['WNCORE HQ',context.legacyAcknowledged?extra:extra+' '+shared];
    if(assessment){lines[0][1]+=assessmentReply(assessment);lines[1]=['WNCORE HQ',context.relayPrechecked?'Keep the relay online. We have your diagnostic reading, and still need your field survey.':'Run diagnostics and keep the relay online. We still need your field survey. Keep us updated on the missing crew.'];if(context.relayPrechecked)lines[2]=['Drifter','The traffic is passing. I’ll keep the relay running.'];}
    return lines;
  }
  const cityLead = prior.city === 'visited'
    ? 'That confirms your earlier city report. Our latest sheet still shows forest.'
    : prior.city === 'skyline'
      ? 'You made it down, then. Our latest sheet still shows forest.'
      : prior.city === 'unverified' ? 'That confirms the buildings you reported. Our latest sheet still shows forest.'
      : lines[0][1];
  const baseLead=context.base
    ? prior.base ? ' That compound you reported is still unmarked on our survey.'
      : ' A military base, too? That isn’t marked either. The four operators explored the island. They never reported another base.'
    : '';
  lines[0]=['WNCORE HQ',context.legacyAcknowledged&&context.base || context.legacy&&context.base&&prior.city==='none'&&!prior.base ? 'A city and a military base? Neither is on our latest survey. The four operators explored the island. They never reported another base.' : cityLead+baseLead];
  if(context.treeLine) lines[1]=['Drifter','I ran for my life. They followed me all the way to the trees. Every last one stopped there.'];
  if(context.legacyAcknowledged&&!context.base)lines[0]=reports.cityCall[2];
  if(assessment){
    lines[0][1]=lines[0][1].replace("latest survey shows", "latest survey on file shows").replace("The four operators explored the island. They never reported another base.", "They’ve staffed the relay for months, but they’re technicians, not field surveyors. They never reported another base.");
    lines[0][1]+=assessmentReply(assessment);
  }
  if(context.legacy) return lines; // old saved cursors keep their original index and length
  return [
    lines[0],
    ['Drifter',context.treeLine
      ? 'I was pursued. I lost them at the trees. Can you send a team to search for the crew?'
      : 'I barely got away. Can you send a team to search for the crew?'],
    ['WNCORE HQ','I’ll put in the request. Most of our teams are still in Russia. I can’t promise anyone.'],
    ...(context.dog||context.cat ? [
      ['Drifter', 'I found '+(context.dog&&context.cat?'a shepherd, Bimo, and a cat, Shu':context.dog?'a shepherd, Bimo':'a cat, Shu')+'. Were they registered?'],
      ['WNCORE HQ','No animals on the register. Hang on… This station does order pet food.']
    ] : []),
    ['WNCORE HQ','Keep the relay online, 010. Until today we rated it the safest post outside HQ. Send what you can verify.'],
    ['Drifter','Understood.']
  ];
}

export function chapterTerminal(story, api, mark, radio, presentThought) {
  const { flags:f, msgs } = story.S;
  // Debrief a completed city encounter first, including an older save that
  // lacked a perimeter report. Never steal the terminal with an obsolete
  // station-stage call after the city debrief.
  const key = f.escaped && !f.cityCall ? 'cityCall' :
    !f.cityCall && f.wtower && f.wtch && (!f.chapterExpanded||f.perimeterTracksObserved) && !f.survey ? 'survey' : null;
  if (!key) return false;
  const [title, report] = reports[key];
  const msg = msgs.find(m => m.type === key);
  // Save evidence and line shape with the outgoing transmission. Older pending
  // calls keep their cursor length; never infer HQ knowledge from unsent drafts.
  const baseReported = key === 'cityCall' && (msg ? msg.attach?.includes('army-base-sighting') : f.baseSeen);
  const context = msg?.callContext || {
    questions: hqHandoverState(story.S).asked,
    treeLine: !!f.treeLine, base: !!baseReported, streetDark: !!f.streetDark,
    dog: !!f.bimoOut, cat: !!f.shuMet,
    tracks:!!(f.perimeterTracksObserved||(!f.chapterExpanded&&f.wtower)),
    relayPrechecked:!!(f.relayPrechecked&&story.S.notes.some(n=>n.id==='relay')),
    legacy: !!msg, legacyAcknowledged: !!msg && (f[key+'Line']||0)>0
  };
  let observation=key==='cityCall' && context.streetDark
    ? report.replace('Power still on.', 'Streetlights were out when I reached the first street.') : report;
  if(baseReported) observation += ' I also found an abandoned military base beyond the embankment. It is not on the station map.';
  if (!msg && presentThought) {
    const has=id=>story.S.notes.some(n=>n.id===id);
    let options;
    if(key==='survey')observation='No sign of the crew. '+(has('cottage')?'Two mugs left in the cottage; scheduled arrival circled twice.'+(f.cottageMugsWarm?' The mugs were warm to the touch.':'')+' ':'')+'Mud at the water tower. '+(f.perimeterTracksObserved?'Two sets of tracks heading southwest. ':'')+'The binoculars were trained on the ridge.'+(context.relayPrechecked?' Relay diagnostics recorded: traffic is passing. Four sessions still open.':'');
    else{
      observation='Modern city in ruins. I verified the city on foot.';
      if(f.cliffRopeTied)observation+=' Access by cliff rope is possible for one person, not a general access recommendation.';
      if(f.streetPowerObserved)observation+=context.streetDark?' One street fixture was unlit at a normally lit hour.':' I observed an illuminated street fixture.';
      else if(f.street&&!f.chapterExpanded)observation+=context.streetDark?' Streetlights were out when I reached the first street.':' Streetlights were on when I reached the first street.';
      if(f.chase||f.treeLine||has('husk-tree-line'))observation+=' A pack of Husks pursued me.';
      if(f.encounter||has('figure'))observation+=' One unidentified person-sized figure. '+(f.figureApproach==='watch'?'I watched from a distance and did not speak to him. ':f.figureApproach==='hail'?'I hailed him and heard no reply. ':'')+'Lost visual contact.';
      if(context.treeLine)observation+=' I lost the pack at the tree line. I cannot establish why.';
      if(f.chase&&f.escaped)observation+=' I cannot recommend the investigated avenue for survivor access until further assessed.';
      observation+=' No verified connection to the crew. Safe resettlement has not been established.';
      if(baseReported&&!f.chapterExpanded)observation+=' I also found an abandoned military base beyond the embankment.'+(f.mapSeen?' It is not on the station map.':'');
    }
    let attach = key==='survey' ? [] : ['figure', ...(baseReported?['army-base-sighting']:[])];
    if(f.chapterExpanded){
      const optional=id=>{const n=story.S.notes.find(n=>n.id===id);return n&&{id,label:n.title,text:n.text,attach:[id]};};
      options=key==='survey'?[]:['figure','army-base-sighting','deepwood-vista','city-search-shop','city-search-yard','city-search-housing','city-search-market'].map(optional).filter(Boolean);
      attach=key==='survey'?['cottage','wtower','wtch','perimeter-tracks',...(context.relayPrechecked?['relay']:[])]:[];
    }
    const draft=prepareThoughtDraft(story.S,key,context,{title,observation,attach:attach.filter(has),location:key==='survey'?'station':'city',...(f.chapterExpanded?{options}:{})});
    mark();
    presentThought(draft,{
      onChange(view){ if(setThoughtDraftView(story.S,draft,view)){mark();return true;}return false; },
      onConfirm(){
        const f=story.S.flags;
        if(f[key] || (key==='survey' ? !(f.wtower&&f.wtch&&(!f.chapterExpanded||f.perimeterTracksObserved)) : !f.escaped))return false;
        if(!submitThoughtDraft(story,draft))return false;
        mark();return true;
      }
    });
  } else if (!msg) {
    api.prompt(title, observation, 'Transmit to WNCORE', () => {
      if(story.S.msgs.some(m=>m.type===key)) return;
      const attach = key==='survey' ? [] : ['figure', ...(baseReported?['army-base-sighting']:[])];
      const draft=story.draft({type:key,title,observation,location:key==='survey'?'station':'city',attach,callContext:context});
      story.transmit(draft.id,true);
      mark();
    });
  } else if (!f[key+'Sent']) {
    // An interrupted draft is still the same report. Do not generate a new
    // draft or leave a permanent "Transmitting…" toast with no timer.
    if(['Draft','Queued','Failed'].includes(msg.state)){
      const resume=()=>{story.transmit(msg.id,true);mark();};
      if(api.prompt)api.prompt(title,'Resume the existing report to WNCORE.','Transmit',resume);
      else resume();
    }else api.toast('Transmitting…');
  }
  else {
    // For older pending calls reconstruct only knowledge available before the
    // saved transmission, and preserve any already acknowledged line count.
    if(!msg.callContext) msg.callContext=context;
    if(!msg.callPrior) msg.callPrior=story.priorKnowledge?.(msg.sentAt??msg.created??0,msg.id)||{};
    if(!msg.callLines) {msg.callLines=callLines(key,context,msg.callPrior,msg.assessment);mark();}
    const lines=msg.callLines, cursor=key+'Line';
    const index=Math.min(f[cursor]||0,lines.length-1);
    function advance(i) {
      if(f[key]||i!==Math.min(f[cursor]||0,lines.length-1))return;
      if(i+1<lines.length) story.flag(cursor,i+1);
      else {
        story.record({id:key,cat:'Reports',title,text:lines.map(l=>l.join(' — ')).join('\n'),location:'station',source:'Radio',threads:[key==='survey'?'m1':'m2']});
        story.flag(key);
        if(key==='survey'&&context.relayPrechecked)story.flag('relayChecked');
        if(key==='cityCall'){story.flag('fieldReport');recordRouteCaution(story);api.toast?.('No promise of a team. For now, it’s down to me.');}
      }
      mark();
    }
    if(radio)return radio.open(msg.id,{lines,index,advance});
    const [speaker,text]=lines[index];
    api.prompt(speaker,text,index===lines.length-1?'Close':'Continue',()=>{advance(index);if(!f[key])chapterTerminal(story,api,mark);});
  }
  return true;
}

export const clues = {
  'Kitchen table': ['cottage', 'Two mugs left on the table. My arrival time is circled twice.'],
  'Vertical ladder': ['wtower', 'Mud on the bottom rung. I should look at the ground outside.'],
  'Binoculars': ['wtch', 'Still focused on the gap in the trees above the ridge. The overlook. What were they watching?']
};

export const towerClues = {
  control: 'An unfinished transmission. “010 inbound. We can see someone on the—” The cursor is still blinking. The headset is plugged in. The chair is empty. I can’t tell who they saw.',
  equipment: 'Four separate accounts signed in at exactly the same second. Erina’s is still active. That doesn’t tell me where she is.',
  briefing: 'An old military survey. The paper is worn through along a fold at the ridge. Someone handled this area a lot. I don’t know why.'
};

export function homeAction(story, api, name) {
  const {flags:f, vit} = story.S;
  switch (name) {
    case 'Bed':
      story.flag('bedClaimed');
      Object.assign(vit, {hp:100, wound:null, warmth:1, wetness:0, cold:false});
      api.say('My bunk', 'My pack is beside the bed. I dress my wounds and rest.' +
        (f.serviced ? ' Clean gear on the shelf.' : ''));
      break;
    case 'Wardrobe':
      story.flag('bolted', !f.bolted);
      api.sfx('click', .6);
      api.say('Cottage door', f.bolted ? 'I slide the bolt across. Safe to sleep.' : 'I draw back the bolt.');
      break;
    // Real stove and water-tower interactions are routed to the finite resource
    // actions in game.js. This fallback must never refill survival meters for free.
    case 'Stove':
      api.say('Stove', 'I need food from my bag before making a meal.');
      break;
    case 'Pump station':
      api.say('Pump', 'The bottle-filling valve uses a limited drinking-water reserve.');
      break;
    case 'Diesel generator':
      story.flag('backup');
      api.sfx('swell', .45);
      api.say('Backup power', 'Fuel line primed. The emergency circuit is live.');
      break;
    case 'Workbench':
      story.flag('serviced');
      vit.hp = 100; vit.wound = null;
      api.say('Workbench', 'I clean my gear and patch myself up with the first aid kit.');
      break;
    default: return false;
  }
  return true;
}

export function careMenu(story, api, name, mark) {
  const f = story.S.flags;
  const dog = name === 'Bimo';
  const key = 'care' + name;
  const step = f[key] || 0;
  const finds=f.shiftFinds || [];
  const lines = dog ? [
    ['Check his paws', 'Hey, boy. Let me check your paws.'],
    ['Feed Bimo his reserved ration', 'There. Easy.'],
    ['Sit with him', finds.includes('photo')?'You’re the one in that photo. Where’d they all go, boy?':'Come here. I could use a minute too.']
  ] : [
    ['Check her collar', 'Easy, Shu. Let me check your collar.'],
    ['Feed Shu her reserved ration', finds.includes('ration')?'Half a cup. That was on the bag.':'A little at a time.'],
    ['Stroke her gently', 'There you go.']
  ];
  const [label,text] = lines[step];
  return {text, care:true, noPet:true, actions:[[label, () => {
    if (f['checked'+name] || (f[key]||0)!==step) return;
    mark();
    if (step < 2) {
      if(step===0) story.flag('inspected'+name);
      if(step===1 && api.feedPal?.(name)===false)return careMenu(story,api,name,mark);
      story.flag(key, step + 1);
      api.sfx(step === 0 ? 'rustle' : 'click', .4);
      return careMenu(story,api,name,mark);
    }
    story.flag('checked' + name);
    api.toast(dog ? 'His breathing slows.' : 'She starts to purr.');
  }]]};
}

// A brief local return beat, not a chore checklist. One meaningful care
// action can earn it earlier; otherwise free station time suffices.
export const RETURN_GRACE_SECONDS=22;
export function returnCareReady(state) {
  const f=state.flags;
  const inspected=name=>!!(f['inspected'+name]||f['checked'+name]||f['care'+name]>0);
  return !!f.returnCareReady || (f.returnCareTime||0)>=RETURN_GRACE_SECONDS || inspected('Shu') || inspected('Bimo');
}
export function advanceReturnGrace(story,dt,localFree) {
  const f=story.S.flags;
  if(!f.chapterOne||!f.cityCall||!localFree||story.S.msgs.some(m=>m.id==='erina'))return false;
  f.returnCareTime=Math.min(RETURN_GRACE_SECONDS,(f.returnCareTime||0)+Math.max(0,dt));
  if(!returnCareReady(story.S))return false;
  story.flag('returnCareReady');story.receive('erina');return true;
}

// A private, one-time reaction after reading Erina's reply. Never send it to HQ.
export function erinaReaction(story) {
  const f = story.S.flags;
  if (!f.chapterOne || f.erinaReacted || f.receiverChecked || f.signalTraced ||
      !story.S.msgs.some(m => m.id === 'erina_where' && m.read)) return null;
  story.flag('erinaReacted');
  return 'Huh…';
}

// Reuse the two physical clues. The player can read Erina's reply while
// standing beside the receiver, so resolve the action on use, not room entry.
export function traceStep(state) {
  const f = state.flags;
  if (!f.chapterOne || !f.cityCall || !state.msgs.some(m => m.id === 'erina_where' && m.read) || !(f.erinaReacted||f.receiverChecked||f.signalTraced)) return null;
  if (f.signalTraced) return 'complete';
  return f.receiverChecked ? 'op-equipment' : 'op-control';
}

export function traceAction(state, id) {
  if (typeof id !== 'string' || !id.startsWith('op-') || traceStep(state) !== id) return null;
  return id === 'op-control' ? 'Listen on the local channel' : 'Compare the operator sign-ins';
}

export function traceSignal(story, api, id, mark, presentEvidence=(...args)=>api.prompt(...args)) {
  const title = traceAction(story.S, id);
  if (!title) return false;
  const radio = id === 'op-control';
  const text = radio
    ? 'I unplug the headset. Two knocks come through the speaker. A pause. Two more.'+(story.S.flags.knocked?' That’s how I knocked at the cottage.':'')+' The receiver reads 44367.'
    : 'Four sign-ins at the same second. Still no sign-out. Here’s 44367 again, transmitting from the control-room desk. That chair was empty when I checked.';
  if(radio)api.ambientBeat?.('receiverKnock');
  api.sfx(radio ? 'receiverKnock' : 'relayCheck', radio ? .72 : .55);
  presentEvidence(title, text, radio ? 'Copy the call sign' : 'File the discrepancy', () => {
    if (traceStep(story.S) !== id) return;
    story.record({id:radio ? 'local-carrier' : 'local-signin', cat:'Evidence',
      title:radio ? 'Two knocks' : 'An empty chair', text, location:'station',
      source:radio ? 'Control room receiver' : 'Equipment room log', threads:['m1']});
    story.flag(radio ? 'receiverChecked' : 'signalTraced');
    if (!radio) api.storyScore?.('emptyChair');
    mark();
    if(radio) api.say('Drifter','The sign-in log. Upstairs.');
  });
  return true;
}

// Optional discovery; neither the visit nor the record is a chapter gate.
export function observeArmyBase(story) {
  const f = story.S.flags;
  if (!f.chapterOne || f.baseSeen) return null;
  const text = f.mapSeen
    ? 'Looks like an old military compound. Someone scraped the name off the sign. There is no mark on the station map.'
    : 'Looks like an old military compound. The name on the sign is worn away. I should compare this with the station map.';
  story.flag('baseSeen');
  story.record({id:'army-base-sighting', cat:'Places', title:'Unmarked compound', text, location:'Abandoned military base', threads:['m2']});
  return text;
}

// A sighting gives the chart a rough location. The descent earns the visit.
export function observeSkyline(story, dark) {
  const city = story.S.places.city;
  if (!city || city.state === 'unknown') story.place('city', 'reported', {source:'Seen from the overlook'});
  story.flag('beyond');
  story.record({
    id:'sighting', cat:'Places', location:'city', threads:['m2'],
    title: dark ? 'A skyline in the dark' : 'Lights below the overlook',
    text: dark ? 'Rooftops beyond the ridge. I can’t verify the power from here.' :
      'From the cliff there are buildings and lights where the station map shows forest.'
  });
}

// Wait until the rope escape is over so a rank notification cannot bury the exit cue.
export function recordPursuit(story) {
  story.record({
    id:'husk-tree-line', cat:'Field notes', title:'At the tree line',
    text:'They followed me to the trees. I kept running and lost them. I don’t know why.',
    location:'city', source:'My own observation'
  });
  story.flag('pursuitLogged');
}
