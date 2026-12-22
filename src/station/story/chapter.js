// First assignment. The terminal saves each outgoing report in the regular outbox.
// Reopening a closed call resumes at the last acknowledged line.
const reports = {
  survey: [
    'Station perimeter search',
    'No sign of the crew. Two mugs were still warm when I checked the cottage. Two sets of tracks from the water tower to the ranger tower. The binoculars were trained on the ridge.',
    ['WNCORE HQ', 'Two sets of tracks. That still leaves two people unaccounted for.'],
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

// The operator answers the question the player actually pursued on the first call.
const followUp = {
  who: 'I tried Erina’s desk again. It’s ringing in an empty room, isn’t it?',
  when: 'I checked that time again. Three hours and twelve minutes before your scheduled arrival. No call after that.',
  what: 'Our end still shows normal traffic. It looked just like this when they told us they were waiting for you.'
};

export function chapterDoor(f, id) {
  if (!f.chapterOne || id === 'cottage') return;
  if (!f.stationReport) return f.searched.cottage ? 'I need to find them first.' : 'I need to check the tower and the cottage first.';
  if (!f.barking) return 'I need to hear back from WNCORE first.';
  if (id === 'shed' || f.shuMet || (id === 'depot' && f.bimoScoutDemo)) return;
  return f.bimoOut ? 'Where did Bimo go?' : 'I should check that barking first.';
}

export function chapterTerminal(story, api, mark, radio) {
  const { flags:f, msgs } = story.S;
  const key = f.wtower && f.wtch && !f.survey ? 'survey' : f.escaped && !f.cityCall ? 'cityCall' : null;
  if (!key) return false;
  const [title, report, ...lines] = reports[key];
  let observation = key === 'cityCall' && f.streetDark
    ? report.replace('Power still on.', 'Streetlights were out when I arrived.') : report;
  const msg = msgs.find(m => m.type === key);
  // A detour is evidence only after it was witnessed and included in this report.
  // Read the saved attachment on resume, so discoveries made later cannot rewrite HQ's response.
  const baseReported = key === 'cityCall' && (msg ? msg.attach?.includes('army-base-sighting') : f.baseSeen);
  if (baseReported) {
    observation += ' I also found an abandoned military base beyond the embankment. It is not on the station map.';
    lines[0] = ['WNCORE HQ', 'A city and a military base? Neither is on our latest survey. The four operators explored the island. They never reported another base.'];
  }
  const question = msgs.find(m => m.id === 'hq_missing')?.answered;
  if (key === 'survey' && followUp[question]) lines[0] = ['WNCORE HQ', followUp[question]];
  if (key === 'cityCall' && f.treeLine)
    lines[1] = ['Drifter', 'I ran for my life. They followed me all the way to the trees. Every last one stopped there.'];
  if (!msg) {
    api.prompt(title, observation, 'Transmit to WNCORE', () => {
      const draft = story.draft({ type:key, title, observation, location:key === 'survey' ? 'station' : 'city', attach:key === 'survey' ? [] : baseReported ? ['figure','army-base-sighting'] : ['figure'] });
      story.transmit(draft.id, true);
      mark();
    });
  } else if (!f[key + 'Sent']) api.toast('Transmitting…');
  else {
    const cursor = key + 'Line';
    // Older city calls included a private thought as their last line.
    const index = Math.min(f[cursor] || 0, lines.length - 1);
    function advance(i) {
      if (f[key] || i !== Math.min(f[cursor] || 0, lines.length - 1)) return;
      if (i + 1 < lines.length) story.flag(cursor, i + 1);
      else {
        story.record({id:key, cat:'Reports', title, text:lines.map(l => l.join(' — ')).join('\n'), location:'station', source:'Radio'});
        story.flag(key);
        if (key === 'cityCall') {
          story.flag('fieldReport');
          api.toast?.('They’re leaving me here.');
        }
      }
      mark();
    }
    if (radio) return radio.open(msg.id, {lines, index, advance});
    const [speaker, text] = lines[index];
    api.prompt(speaker, text, index === lines.length - 1 ? 'Close' : 'Continue', () => {
      advance(index);
      if (!f[key]) chapterTerminal(story, api, mark);
    });
  }
  return true;
}

export const clues = {
  'Kitchen table': ['cottage', 'Two mugs. Both still warm. One’s left a wet ring on the shift sheet. My arrival time is circled twice.'],
  'Vertical ladder': ['wtower', 'Fresh mud on the bottom rung. Two sets of boot prints lead away toward the ranger tower.'],
  'Binoculars': ['wtch', 'Still focused on the gap in the trees above the ridge. The overlook. What were they watching?']
};

export const towerClues = {
  control: 'An unfinished transmission. “010 inbound. We can see someone on the—” The cursor is still blinking.',
  equipment: 'Four separate operator accounts signed in at exactly the same second. Erina’s is still active.',
  briefing: 'An old military survey. Someone’s folded it back and forth across the ridge until the paper split.'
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
    ['Check his paws', 'Hey, boy. Why are you holding that paw up?'],
    ['Feed Bimo his reserved ration', 'A thorn. Easy… Got it. Hungry?'],
    ['Sit with him', finds.includes('photo')?'You’re the one in that photo. Where’d the other four go, boy?':'All gone already? Come here. I could use a minute too.']
  ] : [
    ['Check her collar', 'Scratching at that collar again, Shu?'],
    ['Feed Shu her reserved ration', finds.includes('ration')?'There. A little looser. Half a cup, right? I read the bag.':'That was too tight. There. Better?'],
    ['Stroke her gently', 'You’re saving the rest for later, huh?']
  ];
  const [label,text] = lines[step];
  return {text, care:true, noPet:true, actions:[[label, () => {
    if (f['checked'+name] || (f[key]||0)!==step) return;
    mark();
    if (step < 2) {
      if(step===1) api.feedPal?.(name);
      story.flag(key, step + 1);
      api.sfx(step === 0 ? 'rustle' : 'click', .4);
      return careMenu(story,api,name,mark);
    }
    story.flag('checked' + name);
    api.toast(dog ? 'His breathing slows.' : 'She starts to purr.');
  }]]};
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
  if (!f.chapterOne || !f.cityCall || !f.checkedBimo || !f.checkedShu ||
      !state.taken.includes('tool:crowbar') || !state.msgs.some(m => m.id === 'erina_where' && m.read)) return null;
  if (f.signalTraced) return 'complete';
  return f.receiverChecked ? 'op-equipment' : 'op-control';
}

export function traceAction(state, id) {
  if (typeof id !== 'string' || !id.startsWith('op-') || traceStep(state) !== id) return null;
  return id === 'op-control' ? 'Listen on the local channel' : 'Compare the operator sign-ins';
}

export function traceSignal(story, api, id, mark) {
  const title = traceAction(story.S, id);
  if (!title) return false;
  const radio = id === 'op-control';
  const text = radio
    ? 'I unplug the headset. Two knocks come through the speaker. A pause. Two more. That’s how I knocked at the cottage. The receiver reads 44367.'
    : 'Four sign-ins at the same second. Still no sign-out. Here’s 44367 again, transmitting from the control-room desk. That chair was empty when I checked.';
  if(radio)api.ambientBeat?.('receiverKnock');
  api.sfx(radio ? 'receiverKnock' : 'relayCheck', radio ? .72 : .55);
  api.prompt(title, text, radio ? 'Copy the call sign' : 'File the discrepancy', () => {
    if (traceStep(story.S) !== id) return;
    story.record({id:radio ? 'local-carrier' : 'local-signin', cat:'Evidence',
      title:radio ? 'Two knocks' : 'An empty chair', text, location:'station',
      source:radio ? 'Control room receiver' : 'Equipment room log', threads:['m1']});
    story.flag(radio ? 'receiverChecked' : 'signalTraced');
    if (!radio) api.storyScore?.('emptyChair');
    mark();
    api.say('Drifter', radio ? 'The sign-in log. Upstairs.' : 'I leave the headset on her chair. If she calls again, I want to hear it from the doorway.');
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
  story.record({id:'army-base-sighting', cat:'Places', title:'Unmarked compound', text, threads:['m2']});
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
    text: dark ? 'Rooftops where the station map shows forest. Every window is dark.' :
      'From the cliff there are buildings and lights where the station map shows forest.'
  });
}

// Wait until the rope escape is over so a rank notification cannot bury the exit cue.
export function recordPursuit(story) {
  story.record({
    id:'husk-tree-line', cat:'Field notes', title:'At the tree line',
    text:'They followed me all the way to the trees. I kept running. They stopped. I don’t know why.',
    location:'city', source:'My own observation'
  });
  story.flag('pursuitLogged');
}
