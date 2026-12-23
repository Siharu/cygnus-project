// Chapter One, pre-transmission reflections. No narrator omniscience:
// flags are observations earned in play; incoming messages count only after read.
// A thought suggests a question; a conclusion is the Drifter's assessment, NOT a fact.
export function buildThoughtScene(key, state, context = {}) {
  if (key !== 'survey' && key !== 'cityCall') return null;
  const s = state?.S ?? state ?? {};
  const f = s.flags || {}, searched = f.searched || {};
  const notes = new Map((s.notes || []).map(n => [n.id, n]));
  const msgs = s.msgs || [];
  const readMessage = base => msgs.find(m =>
    m.id.split('#')[0] === base && (m.read || s.read?.['m:' + m.id]));
  const seen = (id, flag) => !!(notes.has(id) || flag);
  const thoughts = [], conclusions = [];
  const citations = ids => [...new Set(ids.flatMap(id =>
    thoughts.find(t => t.id === id)?.cites || []))];
  function thought(id, phrase, text, source, refs = [id]) {
    const cites = refs.filter(id => notes.has(id));
    thoughts.push({id, phrase, text, source, cites, ...(cites.length ? { evidenceId: cites[0] } : {})});
  }
  function conclude(id, title, text, report, refs = []) {
    conclusions.push({id, title, text, report, cites: citations(refs)});
  }
  if (key === 'survey') {
    const control = seen('op-control', searched.control);
    const equipment = seen('op-equipment', searched.equipment);
    const cottage = seen('cottage', searched.cottage);
    const briefing = seen('op-briefing', searched.briefing);
    const tracks = seen('wtower', f.wtower), binoculars = seen('wtch', f.wtch);
    const dog = seen('bimo', f.bimoOut), cat = seen('shu', f.shuMet);
    if ((control && equipment && cottage && briefing) || f.stationReport)
      thought('empty-posts', 'Four empty posts', 'I searched the station. Not one operator.', 'Station search', ['cottage','op-control','op-equipment','op-briefing']);
    if (cottage) thought('cottage', f.cottageMugsWarm?'Still warm':'Two mugs', 'Two mugs. My arrival time circled twice.'+(f.cottageMugsWarm?' Warm to the touch at inspection.':''), 'Cottage');
    if (control) thought('op-control', 'Unfinished call', '“010 inbound. We can see someone on the—”', 'Control room');
    if (equipment) thought('op-equipment', 'Same second', 'Four accounts signed in together. Erina’s still active.', 'Equipment log');
    if (dog || cat) thought('animals', dog && cat ? 'Bimo and Shu?' : dog ? 'Bimo' : 'Shu?',
      dog && cat ? 'I found the dog and the cat here. The people were gone.' :
      dog ? 'I found the dog at the station.' : 'I found the cat in maintenance.',
      'My observation', [...(dog ? ['bimo'] : []), ...(cat ? ['shu'] : [])]);
    if (tracks) thought('wtower',f.perimeterTracksObserved||!f.chapterExpanded?'Two sets of tracks':'Mud on the ladder',f.perimeterTracksObserved||!f.chapterExpanded?'Mud and boot prints toward the ranger tower. Identity unknown.':'Mud on the bottom rung.', 'Water tower',['wtower','perimeter-tracks']);
    if (binoculars) thought('wtch','The ridge','Binoculars trained on a gap in the trees.','Ranger tower');
    const shift = Array.isArray(f.shiftFinds) ? f.shiftFinds : [];
    const shiftCue = shift.includes('log') ? ['Last line cut short','Erina wrote that all four were on duty. The line ends halfway.']
      : shift.includes('ration') ? ['Half a cup','The cat food was left open. Someone had made a scoop.']
      : shift.includes('headset') ? ['Unfinished repair','A headset in pieces. The screws laid out in order.']
      : shift.includes('photo') ? ['Four signatures','Four signatures on a photo of a shepherd in a headset.'] : null;
    if (shiftCue) thought('morning-shift', ...shiftCue, 'Morning shift keepsake');
    // HQ's words are an attributed claim, not confirmation of what happened.
    const who = readMessage('hq_missing_who'), when = readMessage('hq_missing_when'),
      what = readMessage('hq_missing_what'), hq = readMessage('hq_missing');
    if (who || when || what || hq) {
      const heard = when || who || what || hq;
      const line = when ? 'HQ gives a precise time for the last call: three hours, twelve minutes before arrival.'
        : who ? 'HQ says Erina was their last contact.'
        : what ? 'HQ says nothing unusual was reported. They were waiting for me.'
        : 'HQ says they spoke to the crew three hours before I was due.';
      thought('hq-last-contact','HQ’s last contact',line,'WNCORE’s account',['msg-' + heard.id]);
    }
    if (tracks || binoculars)
      conclude('ridge-check','Did they head for the ridge?',
        tracks && binoculars ? 'The tracks and binoculars point that way. I can’t place the operators there.'
          : 'It’s a lead. Not enough to place the operators there.',
        'Assessment (tentative): possible movement toward the ridge. I cannot establish who went there or whether the crew is together.', ['wtower','wtch']);
    if (cottage || control || dog || cat || shiftCue)
      conclude('interrupted-shift','Was the shift interrupted?',
        cottage && dog && cat ? 'Mugs left behind. Both animals still here. Maybe they meant to come straight back.'
          : cottage ? 'They left their mugs. Maybe the handover was interrupted.'
          : control ? 'They stopped mid-transmission. Something may have interrupted the shift.'
          : 'There are signs of routine here, not an explanation for the absence.',
        'Assessment (tentative): ordinary duties may have been interrupted and the absence may have been unplanned. I cannot establish the reason, timing or whereabouts.', ['cottage','op-control','animals','morning-shift']);
    if (equipment || control || who || when || what || hq)
      conclude('inconsistent-logs','Can I trust the records?',
        equipment ? 'Four accounts signed in together. That doesn’t tell me who is actually here.'
          : 'The last contact and the present situation tell me different things.',
        'Assessment (tentative): the records alone cannot establish the crew’s present whereabouts. Compare the station records against the last confirmed contact.', ['op-equipment','op-control','hq-last-contact']);
    conclude('uncertain','I don’t know yet.','There’s a difference between a lead and an answer.',
      'Assessment: insufficient evidence to establish a cause or whereabouts. Further verification required.', thoughts.map(t=>t.id));
    return {key,title:'The missing shift',intro:'Four people missing. Okay… what do I know?',thoughts,conclusions,mystery:'m1'};
  }
  const city = seen('city', f.cityVisited);
  const skyline = seen('sighting',!f.chapterExpanded&&f.beyond);
  const map = seen('oldmap',f.mapSeen);
  const figure = seen('figure',f.encounter);
  const chased = !!(f.chase || notes.has('husk-tree-line'));
  const treeLine = context.treeLine !== false && seen('husk-tree-line',f.treeLine);
  const base = context.base !== false && seen('army-base-sighting', f.baseSeen);
  // Entering Deepwood isn't enough: the existing vista interaction must earn
  // the size discrepancy. A distant skyline alone cannot establish its scale.
  const vista = context.vista !== false && (notes.has('deepwood-vista') ||
    (Array.isArray(f.deepwoodThoughtParts) && f.deepwoodThoughtParts.includes('vista')));
  if (city) thought('city','A city in ruins', map ? 'Buildings where the station map shows forest.' : 'I was in the streets. There’s a city down there.', 'My observation', ['city', ...(figure ? ['figure'] : [])]);
  else if (skyline) thought('sighting','A skyline','Buildings visible below the overlook.','My observation');
  if (map) thought('oldmap','The old map','Forest beyond the station. No source or date on the sheet.','Station map');
  if (vista) thought('deepwood-vista','Bigger than it looked','From up there it looked like a small island. On foot, it just keeps going.','Deepwood vista');
  if (city && (f.streetPowerObserved||(!f.chapterExpanded&&f.street))) thought('street','The streetlights',f.streetDark ? 'A street fixture was unlit.' : 'I observed an illuminated street fixture. There is power here.', 'First street observation', ['first-street-light']);
  if (figure) thought('figure','The man',f.figureApproach==='watch'?'Watched him from a distance. I didn’t speak to him. Lost visual contact.':'I asked if he was an operator. No answer. Lost him around the corner.','My observation');
  if (chased) thought('pursuit','A pack','Too many to fight. They pursued me through the city.','My observation', treeLine ? ['husk-tree-line'] : []);
  if (treeLine) thought('husk-tree-line','The tree line','I lost the pack near the trees. I kept running.','My observation');
  if (base) thought('army-base-sighting','Old compound',map ? 'An old military compound. Not on the station map.' : 'An old military compound. The sign was worn away.', 'My observation');
  if (figure) conclude('search-for-crew','Was he a lead?',
    'He could have something to do with the missing crew. I never got an answer.',
    'Assessment (tentative): the unidentified man might be a lead on the missing operators. His identity and intentions are unknown. Further contact would require caution.', ['figure']);
  if (vista) {
    conclude('map-discrepancy','How big is this place?',
      map ? 'The map and the ground don’t match. And from the air, I would never have expected that much forest.' : 'It looked smaller from the air. I don’t have measurements to explain that.',
      'Assessment (tentative): the island appears larger from the ground than it did from the air. Its extent and routes need measurement before any settlement assessment. The cause of this apparent discrepancy is unknown.', ['deepwood-vista','city','sighting','oldmap','army-base-sighting']);
    conclusions.at(-1).mystery = 'm6';
  } else if ((city || skyline || base) && map)
    conclude('map-discrepancy','The map is incomplete?',
      'The ground and the station map don’t agree. I don’t know why, or how much else is missing.',
      'Assessment (tentative): the station map may be incomplete or outdated. Its date and source need verification before it can inform the resettlement survey.', ['city','sighting','oldmap','army-base-sighting']);
  else if (city || skyline || base)
    conclude('map-discrepancy','Verify the ground first.',
      'I need to compare what I saw with a reliable survey.',
      'Assessment (tentative): the observed structures require independent verification against a reliable survey.', ['city','sighting','army-base-sighting']);
  if (treeLine || chased)
    conclude('avoid-area', treeLine ? 'The return route?' : 'The streets aren’t safe.',
      treeLine ? 'I lost them at the trees. That doesn’t make the boundary safe. I’m not testing it again.'
        : 'I was pursued. I shouldn’t assume the next route is clear.',
      treeLine ? 'Assessment (tentative): the investigated street route cannot be recommended until the threat is assessed. I lost the pack at the tree line; that does not establish a safe boundary.'
        : 'Assessment (tentative): the street route cannot be recommended for survivors until the threat can be assessed. The reason for the pursuit remains unknown.', ['pursuit','husk-tree-line']);
  conclude('uncertain','Keep the facts separate.',
    'I can’t connect what happened out there to the missing shift. Not yet.',
    'Assessment: no verified link between the missing crew and the observations beyond the ridge. The area cannot yet be assessed for safe resettlement.', thoughts.map(t=>t.id));
  return {key,title:'Beyond the ridge',intro:'Breathe. What happened out there?',thoughts,conclusions,mystery:'m2'};
}
