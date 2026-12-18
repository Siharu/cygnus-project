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
