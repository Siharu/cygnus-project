// First assignment. The terminal saves each outgoing report in the regular outbox.
// Reopening a closed call resumes at the last acknowledged line.
const reports = {
  survey: [
    'Station perimeter search',
    'I’ve checked the entire station. No sign of them except two warm mugs in the cottage. Maybe they went to check something just before I arrived.',
    ['WNCORE HQ', 'We can’t be certain. Operate the server racks and continue your ORIGINAL assignment. Keep us updated. Good luck, Drifter.'],
    ['Drifter', 'Hmm. What’s going on here? I should have a look around.']
  ],
  cityCall: [
    'City beyond the ridge',
    'Modern city in ruins. Power still on. Streets mostly clean. At least twenty Husks. One possible human contact. Lost sight of him.',
    ['WNCORE HQ', 'Say what? That island is in the middle of nowhere. According to our records there was nothing there when we took over the ruined army station. Are you sure?'],
    ['Drifter', 'A hundred percent. I just ran back here for my life. Do you know anything about Bimo, the service dog? And a cat called Shu… something?'],
    ['WNCORE HQ', 'Sorry, Drifter. No pets on record. The station does request pet food, though.'],
    ['Drifter', 'I see. I need more information. The operators might be in the city. Can you send a combat team?'],
    ['WNCORE HQ', 'We’ll try. No promises. Most of them are stationed in Russia after that event. We need to conserve manpower.'],
    ['WNCORE HQ', 'Keep us updated. We can’t lose that base. It was supposed to be the second safest place after HQ.'],
    ['Drifter', 'Understood.'],
    ['Drifter · link closed', 'These people are leaving me for dead here.']
  ]
};

export function chapterDoor(f, id) {
  if (!f.chapterOne || id === 'cottage') return;
  if (!f.stationReport) return f.searched.cottage ? 'I need to find them first.' : 'I need to check the tower and the cottage first.';
  if (!f.barking) return 'I need to hear back from WNCORE first.';
  if (id === 'shed' || f.shuMet || (id === 'depot' && f.bimoScoutDemo)) return;
  return f.bimoOut ? 'Where did Bimo go?' : 'I should check that barking first.';
}

export function chapterTerminal(story, api, mark) {
  const { flags:f, msgs } = story.S;
  const key = f.wtower && f.wtch && !f.survey ? 'survey' : f.escaped && !f.cityCall ? 'cityCall' : null;
  if (!key) return false;
  const [title, observation, ...lines] = reports[key];
  const msg = msgs.find(m => m.type === key);
  if (!msg) {
    api.prompt(title, observation, 'Transmit to WNCORE', () => {
      const draft = story.draft({ type:key, title, observation, location:key === 'survey' ? 'station' : 'city', attach:key === 'survey' ? [] : ['figure'] });
      story.transmit(draft.id, true);
      mark();
    });
  } else if (!f[key + 'Sent']) api.toast('Transmitting…');
  else {
    const cursor = key + 'Line', i = f[cursor] || 0;
    const [speaker, text] = lines[i];
    api.prompt(speaker, text, i === lines.length - 1 ? 'Close' : 'Continue', () => {
      mark();
      if (i + 1 < lines.length) {
        story.flag(cursor, i + 1);
        chapterTerminal(story, api, mark);
      } else {
        story.record({id:key, cat:'Reports', title, text:lines.map(l => l.join(' — ')).join('\n'), location:'station', source:'Radio'});
        story.flag(key);
        if (key === 'cityCall') story.flag('fieldReport');
      }
    });
  }
  return true;
}

export const clues = {
  'Kitchen table': ['cottage', 'Four beds, two warm mugs. A plate of eggs, untouched. Somebody left halfway through breakfast.'],
  'Vertical ladder': ['wtower', 'Fresh mud on the bottom rung. Two sets of boot prints lead away toward the ranger tower.'],
  'Binoculars': ['wtch', 'Still focused on the gap in the trees above the ridge. The overlook. What were they watching?']
};

export const towerClues = {
  control: 'An unfinished transmission. “010 inbound. We can see someone on the—” The cursor is still blinking.',
  equipment: 'Four separate operator accounts signed in at exactly the same second. Erina’s is still active.',
  briefing: 'A military survey from the last Great War. The paper is worn through at the fold across the ridge.'
};

export function homeAction(story, api, name) {
  const {flags:f, vit} = story.S;
  switch (name) {
    case 'Bed':
      story.flag('bedClaimed');
      Object.assign(vit, {hp:100, wound:null, warmth:1, wetness:0, cold:false});
      api.say('My bunk', 'My pack is beside the bed. I dress my wounds and rest.' +
        (f.meal ? ' Two bowls by the stove.' : '') + (f.waterStored ? ' A full canister by the door.' : '') +
        (f.serviced ? ' Clean gear on the shelf.' : ''));
      break;
    case 'Wardrobe':
      story.flag('bolted', !f.bolted);
      api.sfx('click', .6);
      api.say('Cottage door', f.bolted ? 'I slide the bolt across. Safe to sleep.' : 'I draw back the bolt.');
      break;
    case 'Stove':
      vit.food = 1;
      story.flag('meal');
      api.say('Stove', 'A hot meal. I set two small bowls aside.');
      break;
    case 'Pump station':
      vit.water = 1;
      story.flag('waterStored');
      api.say('Pump', 'The line runs clear. I fill my bottle and a spare canister.');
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
  const lines = dog ? [
    ['Check his paws', 'He keeps lifting one paw.'],
    [f.meal ? 'Serve Bimo’s bowl' : 'Feed Bimo from the station tin', 'A thorn. There we go. He noses my pack.'],
    ['Sit with him', 'He finishes his food and rests his head against my knee.']
  ] : [
    ['Check her collar', 'Shu is crouched by the wall, staring into the corner.'],
    [f.meal ? 'Serve Shu’s bowl' : 'Feed Shu from the station tin', 'The collar was too tight. She lets me loosen it.'],
    ['Stroke her gently', 'She eats a little, then leans into my hand.']
  ];
  const [label,text] = lines[step];
  return {text, noPet:true, actions:[[label, () => {
    mark();
    if (step < 2) {
      story.flag(key, step + 1);
      api.sfx(step === 0 ? 'rustle' : 'click', .4);
      api.toast(lines[step + 1][1]);
      return;
    }
    story.flag('checked' + name);
    api.toast(dog ? 'His breathing slows.' : 'She starts to purr.');
  }]]};
}
