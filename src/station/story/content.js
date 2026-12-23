// ===== STORY CONTENT (act one) — authored text only, no logic.
// Source: "Story & Objectives Design Document". Wording marked DRAFT in that document is still draft here.
// Rules: never answer the five mysteries; never explain what animals perceive, the veil or the sky;
// never invent a date or place a source does not give (leave it null: the UI shows "unknown").

const PICK = typeof window !== 'undefined' && 'ontouchstart' in window ? 'Tap' : 'Click';
export const OBJECTIVES = [
  { id: 'OP-00', title: 'Reached the relay station', hint: 'Walk to the station door.', needs: [], done: f => f.arrived },
  { id: 'OP-01', title: 'Searched the station', hint: 'Relay tower: all three floors. Then the operator’s cottage.', needs: ['OP-00'], done: f => ['control', 'equipment', 'briefing', 'cottage'].every(k => f.searched?.[k]) },
  { id: 'OP-02', title: 'Contacted WNCORE', hint: 'Send the station report from the control room terminal.', needs: ['OP-01'], done: f => f.stationReport },
  { id: 'OP-03', title: 'Relay checked', hint: 'Check the relay racks in the equipment room.', needs: ['OP-02'], done: f => f.relayChecked },
  { id: 'OP-04', title: 'Met the scout dog', hint: `Something is barking in a building near the tower.`, needs: ['OP-02'], done: f => f.bimoScoutDemo },
  { id: 'OP-05', title: 'Records reviewed', hint: 'Open the Logbook (Tab) and review your records.', needs: ['OP-04'], done: f => f.logbookReviewed },
  { id: 'OP-06', title: 'Met the cat', hint: 'Something is meowing in one of the buildings.', needs: ['OP-05'], done: f => f.shuMet },
  { id: 'OP-07', title: 'Companion chosen', hint: `${PICK} Shu or Bimo and take one with you.`, needs: ['OP-06'], done: f => f.chosen || (f.chapterOne && f.relayChecked) },
  { id: 'OP-08', title: 'Station map checked', hint: 'It is in the briefing office.', needs: ['OP-07'], done: f => f.mapSeen },
  { id: 'OP-09', title: 'Left the known ground', hint: 'Leave the base. The unmarked road is one way.', needs: ['OP-08'], done: f => f.beyond },
  { id: 'OP-10', title: 'Found what the map leaves out', hint: 'Go and see for yourself. Examine something there.', needs: ['OP-09'], done: f => f.cityRecorded },
  { id: 'OP-11', title: 'The figure', hint: 'There is someone in the city.', needs: ['OP-10'], done: f => f.encounter },
  { id: 'OP-12', title: 'Field report sent', hint: 'Compose at the Logbook, transmit from the station terminal.', needs: ['OP-11'], done: f => f.fieldReport },
];
export const OPTIONAL = [
  { id: 'OP-05A', title: 'Read the operator forum', done: f => f.forumRead },
  { id: 'OP-05B', title: 'Review an old or damaged record', done: f => f.archiveRead },
  { id: 'OPT-1', title: 'Inspect the boulder barrier', done: f => f.boulders },
  { id: 'OPT-2', title: 'Verify a scouted location', done: f => f.verifiedScout },
];

export const MYSTERIES = [
  { id: 'm1', title: 'Where are they?', q: 'Where are the four operators assigned to the mountain relay station?' },
  { id: 'm2', title: 'A city? How?', q: 'How can a ruined city exist where the station map shows forest and wilderness?' },
  { id: 'm3', title: 'The Unknown Man', q: 'Who is the unknown man, and why does he matter?' },
  { id: 'm4', title: 'Counter-Drifter Book Found', q: 'What is the counter-Drifter book, and what does its existence mean?' },
  { id: 'm6', title: 'The scale of the island', q: 'Why does the island seem so much larger on the ground than the small island I expected from the air and maps?' },
  { id: 'm5', title: 'Who am I?', q: 'Who am I, beyond the identity and role I understand myself to have?' },
];

// interaction points added to the world. room: relay tower floor index (0 control, 1 equipment, 2 briefing)
export const ROOM_POINTS = [
  {room:0,dx:-3.82,dz:3.14,n:'Turn over the photo',kind:'keepsake',shift:'photo'},
  {room:1,dx:-.84,dz:2.89,n:'Inspect the headset',kind:'keepsake',shift:'headset'},
  {room:2,dx:1.9,dz:1.25,n:'Read the shift log',kind:'keepsake',shift:'log'},
  { room: 0, dx: -2.25, dz: -3.15, n: 'WNCORE terminal', kind: 'terminal' },
  { room: 0, dx: -3.45, dz: -.65, n: 'Forum and archive monitor', kind: 'forum' },
  { room: 0, dx: .65, dz: -3.45, n: 'Read the unfinished transmission', kind: 'obs', id: 'op-control', area: 'control', text: 'A headset is still plugged in, its cord coiled on the seat. The duty sheet has four lines filled for the current shift. I cannot tell from this when anyone last sat here.', threads: ['m1'] },
  { room: 1, dx: -2.8, dz: -2.8, n: 'Relay racks', kind: 'relay', id: 'relay', text: 'Power lamps steady, link lamp green. The relay is passing traffic. Nothing here needs me to touch it yet.', threads: ['m1'] },
  { room: 1, dx: -.35, dz: -3.35, n: 'Check the sign-in history', kind: 'obs', id: 'op-equipment', area: 'equipment', text: 'A tool roll lies open with every loop filled. A maintenance note stops after the heading. No time is written on it.', threads: ['m1'] },
  { room: 2, dx: .1, dz: 1.15, n: 'Unfold the military survey', kind: 'obs', id: 'op-briefing', area: 'briefing', text: 'Two chairs pushed back from the table. Two field kits hang on their hooks. That could mean they left without them, or that these are spares.', threads: ['m1'] },
  { room: 2, dx: -5.45, dz: -2.65, n: 'Station map', kind: 'map' },
];

export const PLACES = {
  station: { n: 'Relay station', map: 0, x: -14, z: -9, onOldMap: true },
  block_w: { n: 'West boulder barrier', map: 0, x: -32, z: 16.4, onOldMap: true },
  block_e: { n: 'East boulder barrier', map: 0, x: 34, z: 16.4, onOldMap: true },
  road: { n: 'Unmarked road', map: 0, x: 32, z: 33.5 },
  trail: { n: 'South trail', map: 0, x: -21, z: 33.5, onOldMap: true },
  meadow: { n: 'Meadow', map: 4, onOldMap: true, optional: true },
  silvan: { n: 'Silvan forest', map: 1, onOldMap: true, optional: true },
  overlook: { n: 'Cliff overlook', map: 3 },
  city: { n: 'Ruined city', map: 2 },
};

export const MESSAGES = {
  erina: {from:'Erina · Operator 44367', kind:'WNCORE internal network', title:'Local connection established', body:'010? Did you arrive already?', replies:[['where','Where the hell are you?']]},
  erina_where: {from:'Erina · Operator 44367', kind:'Local network', title:'Station relay', body:'What do you mean? We’re waiting for you at the station.\n\nSignal source · Inside the relay station.'},
  hq_missing: {
    from: 'WNCORE HQ', kind: 'HQ instruction', title: 'Missing operators',
    body: 'What? All four missing? That can’t be. We spoke to them three hours before your scheduled arrival. They should have been waiting for you at the station. Check the surrounding buildings and report back, 010.',
    replies: [['copy', 'Understood.'], ['who', 'Who did you talk to?'], ['when', 'How long before my arrival?'], ['what', 'What did they say?']]
  },
  hq_missing_copy: { from: 'WNCORE HQ', title: 'Station search', body: 'Good luck, 010.' },
  hq_missing_who: { from: 'WNCORE HQ', title: 'Last contact', body: 'Operator 44367. Erina.' },
  hq_missing_when: { from: 'WNCORE HQ', title: 'Last contact', body: 'Exactly three hours and twelve minutes before your scheduled arrival.' },
  hq_missing_what: { from: 'WNCORE HQ', title: 'Last contact', body: 'Nothing unusual. They were waiting for you. Servers running normally. We sent supplies two days before your scheduled arrival. There should still be food in maintenance and drinking water at the tower.' },
  hq_three: { from: 'WNCORE HQ', kind: 'HQ instruction', title: 'Re: station status', body: 'Say again. All four absent? That cannot be right. We spoke with your field operators three hours ago.\n\nDo not leave the post. Keep the station operational and find out what happened. Report what you can see, and tell us which parts you only suspect.', replies: [['ack', 'Acknowledged. I will investigate and keep the relay running.'], ['ask', 'Which operator spoke to you, and what did they say?']] },
  hq_ask: { from: 'WNCORE HQ', kind: 'Acknowledgement', title: 'Your question', body: 'Logged. The desk that took the call is off shift. We will answer when we have it from them directly, not second hand.' },
  hq_region: { from: 'WNCORE HQ', kind: 'Request for information', title: 'Ground check requested', body: 'Our sheet for your sector shows forest and open wilderness past the station. When you go out, confirm the ground. Landmarks, routes, hazards.', replies: [['ack', 'Will confirm on the ground.'], ['old', 'How old is your sheet?']] },
  net_bulletin: { from: 'Network bulletin', kind: 'Network bulletin', title: 'General caution', body: 'Several sectors report Infected presenting as survivors. Local conditions differ. Verify before approach. This notice carries no sector or time of observation.' },
  hq_ack: { from: 'WNCORE records desk', kind: 'Acknowledgement', title: 'Field report received', body: 'Received and logged. Hold for review.' },
  // Replies to a note the Drifter chose to send (spec 3.2). Wording is the spec's 10.8A DRAFT, unchanged: the desk follows the time of day
  // (Mara by day, Ilyas by night), a person goes to Sen. Operator names are placeholders until approved. Nothing here answers a mystery.
  wn_task_day: { from: 'WNCORE day desk · Mara', kind: 'Acknowledgement', title: 'Re: your field note', body: 'Received. Filed as a field note. Mark the spot and keep off that street until I say.\n\nTask: use another route.' },
  wn_call_day: { from: 'WNCORE day desk · Mara', kind: 'Acknowledgement', title: 'Re: your field note', body: 'Received and filed. Nothing from me on this one. Your call.\n\nThread closed.' },
  wn_call_night: { from: 'WNCORE night desk · Ilyas', kind: 'Acknowledgement', title: 'Re: your field note', body: 'Filed. I have no instruction for you on it. Your judgement stands.\n\nThread closed.' },
  wn_person: { from: 'WNCORE records desk · Sen', kind: 'Acknowledgement', title: 'Re: your sighting', body: 'Filed as seen, not as confirmed. Anything that shows who it was, send separately.\n\nWaiting.', replies: [['none', 'Nothing more.'], ['noapproach', 'He did not approach me.']] },
  wn_person_none: { from: 'WNCORE records desk · Sen', kind: 'Acknowledgement', title: 'Your sighting', body: 'Then it stays as seen.\n\nThread closed.' },
  wn_person_noapproach: { from: 'WNCORE records desk · Sen', kind: 'Acknowledgement', title: 'Your sighting', body: 'Added: did not approach.\n\nThread closed.' },
  hq_city: { from: 'WNCORE HQ', kind: 'Correction / update', title: 'Re: your sector', body: 'Your report places a ruined city where our records describe forest. We are not marking either one as wrong. Keep your observations dated and separate from your conclusions. We are pulling older sheets.', replies: [['ack', 'Understood. The city is physically there. Why our map omits it is unknown.'], ['clar', 'Request the source and date of your sector records.']] },
};

// ---- WNCORE desk lines. Source: DRIFTER_WNCORE_Spec_Text.txt section 10 (Act 1 dialogue draft), VERBATIM. Names and past lives are placeholders until approved.
// Nothing here answers a mystery. Every exchange ends Thread closed, Task or Waiting. `exit` says how a leaf ends; `implied: true` means the spec line
// has no closing word of its own (the exit is implied by the spec flow), so none is added. `next` = a second message that follows on its own.
export const EXIT_LINE = { closed: 'Thread closed.', waiting: 'Waiting.', task: 'Task: ' };
export const HUSK_OPEN = 'Husk report, go.';   // Mara opens every Husk report with this (spec 10.4)
const MARA = 'WNCORE day desk · Mara', ILYAS = 'WNCORE night desk · Ilyas', SEN = 'WNCORE records desk · Sen';
const leaf = (from, title, body, exit, implied = false, extra = {}) => ({ from, kind: 'Acknowledgement', title, body, exit, ...(implied ? { implied: true } : {}), ...extra });
const ask = (from, title, body, replies) => ({ from, kind: 'Request for information', title, body, replies });
// Existing messages (hq_three, hq_ask, hq_region, hq_ack, hq_city) pre-date the spec text and DIFFER from spec 10.1 / 10.2 wording. They are left as they were
// (do not rewrite what exists); listed here so Siharu can decide whether to swap them for the spec lines.
export const SPEC_DIFFERS = ['hq_three', 'hq_ask', 'hq_region', 'hq_ack', 'hq_city'];
// Still placeholders because the spec has no text for them: Husk field option labels and the forum drafts (spec 6.2 gives only the mix, not the posts).
export const SPEC_TEXT_NEEDED = ['HUSK_FIELDS option labels', 'forum:n-* (all new threads except p-sheet-report)', 'forum:p-husks-inside'];
Object.assign(MESSAGES, {
  // 10.1: the missing answer to "Acknowledged", then after the relay check Mara closes it and, only if "Who spoke to you" was picked, Sen adds her entry.
  hq_three_ack: leaf(MARA, 'Re: station status', 'Good. Racks first, one floor up. Tell me what the lamps say. Task: check the relay.', 'task'),
  wn_relay_done: leaf(MARA, 'Relay', "Logged. Then it isn't the equipment. Thread closed.", 'closed'),
  wn_sen_station: ask(SEN, 'Station call', "Records desk. The call used your station code. It reported all normal. No operator name was entered. I don't know why. That field is required.", [['could', 'Could it have been someone else?'], ['keep', "Keep that entry. Don't correct it."]]),
  wn_sen_station_could: leaf(SEN, 'Station call', "It could. I can't record \"could\". Tell me if you find something that shows it.", 'closed', true),
  wn_sen_station_keep: leaf(SEN, 'Station call', "I don't correct entries. I add to them. Added: queried by station.", 'closed', true),
  // 10.2: the second reply and both answers (the existing body of hq_region is unchanged)
  hq_region_ack: leaf(MARA, 'Ground check', 'Report what you see, not what the sheet says. Task: leave the station.', 'task'),
  hq_region_old: leaf(MARA, 'Ground check', "No date on it. That's why you're walking. Task: leave the station.", 'task'),
  // 10.3: Ilyas answers the observation line picked, then files (with a record) or will not (without)
  wn_city_known: leaf(ILYAS, 'Re: your city report', 'Received. I’ll add this to your earlier report. Keep your observations separate from your conclusions.', 'closed', true),
  wn_city_confirm: leaf(ILYAS, 'Re: your city report', 'That confirms the buildings you reported earlier. Keep the new observation separate from the first.', 'closed', true),
  wn_base_known: leaf(SEN, 'Re: your compound report', 'Received. Added to your earlier compound report.', 'closed', true),
  wn_city_unverified: leaf(ILYAS, 'Re: your field report', 'Where did you see those buildings from? Keep what you saw separate from what you think is there.', 'waiting', true),
  wn_skyline_known: leaf(ILYAS, 'Re: your skyline report', 'Received. I’ll add that view to your earlier report. Mark where you saw it from.', 'closed', true),
  wn_skyline: leaf(ILYAS, 'Re: your skyline report', 'A skyline? From the overlook, then. Our latest sheet shows forest. Mark where you saw it from.', 'closed', true),
  wn_base: leaf(SEN, 'Re: your compound report', 'An abandoned military compound? There’s no base marked on our latest sheet. Keep your observation separate from what the map says.', 'closed', true),
  wn_city_obs0: ask(ILYAS, 'Re: your field report', "A city. You're sure you stood in it? Then I'll write \"stood in\", not \"saw\".", null),
  wn_city_obs1: ask(ILYAS, 'Re: your field report', "Don't name it for me. Shape, size, did it move?", null),
  wn_city_obs2: ask(ILYAS, 'Re: your field report', 'Which way is blocked, and which way got you home?', null),
  wn_city_obs3: ask(ILYAS, 'Re: your field report', "Good. Most people don't. Which line was wrong?", null),
  wn_city_bare: leaf(ILYAS, 'Re: your field report', "I believe you're telling me something. I can't file it bare. Attach what you wrote down and send it again. Waiting.", 'waiting'),
  wn_city_with: ask(ILYAS, 'Re: your field report', "Received. Our sheet says forest. I'm not calling either one wrong. Sen is pulling older sheets.", [['there', "The city is there. I don't know why your map omits it."], ['source', 'What is the source and date of your sheet?']]),
  wn_city_with_there: leaf(ILYAS, 'Your field report', 'Then that\'s the report. "Why" stays blank. Thread closed.', 'closed'),
  wn_city_with_source: leaf(ILYAS, 'Your field report', 'Asking Sen. Waiting.', 'waiting', false, { next: 'wn_city_sen_source' }),
  wn_city_sen_source: leaf(SEN, 'Your field report', 'Source: regional survey. Date: the corner is torn. I can tell you it was filed as current. Thread closed.', 'closed'),
  // 10.4: Mara opens every Husk report with the same line and asks ONE follow-up: heard only, more than one, far from the last sighting, otherwise
  husk_q_heard: ask(MARA, 'Re: your Husk report', HUSK_OPEN + "\nHeard, not seen. I'll file it as a noise. What kind of noise?", [['foot', 'Footsteps, dragging.'], ['voice', 'A voice.']]),
  husk_q_heard_foot: leaf(MARA, 'Your Husk report', "Filed as possible. Don't go to check alone.", 'closed', true),
  husk_q_heard_voice: leaf(MARA, 'Your Husk report', 'Do not answer it. Filed.', 'closed', true),
  husk_q_many: ask(MARA, 'Re: your Husk report', HUSK_OPEN + '\nDid they move together, or just end up in one place?', [['together', 'Together.'], ['unsure', "Couldn't tell."]]),
  husk_q_many_together: leaf(MARA, 'Your Husk report', "Then treat that street as closed. I'm warning the next Drifter.", 'closed', true),
  husk_q_many_unsure: leaf(MARA, 'Your Husk report', 'Leave it blank. Closed street until someone can.', 'closed', true),
  husk_q_far: ask(MARA, 'Re: your Husk report', HUSK_OPEN + '\nMy last sighting has you well away from there. When did this happen?', [['now', 'Just now.'], ['while', 'A while ago.']]),
  husk_q_far_now: leaf(MARA, 'Your Husk report', 'Then you move faster than my screen. Noted.', 'closed', true),
  husk_q_far_while: leaf(MARA, 'Your Husk report', 'Old news goes in as old news. Still useful.', 'closed', true),
  husk_q_else: ask(MARA, 'Re: your Husk report', HUSK_OPEN + '\nWhat set it off?', [['sound', 'Sound.'], ['saw', 'It saw me.'], ['unsure', "I don't know."]]),
  husk_q_else_sound: leaf(MARA, 'Your Husk report', "Walk, don't run. Filed.", 'closed', true),
  husk_q_else_saw: leaf(MARA, 'Your Husk report', 'Break line of sight early next time. Filed.', 'closed', true),
  husk_q_else_unsure: leaf(MARA, 'Your Husk report', "Good. Don't invent it. Filed as unsure.", 'closed', true),
  // 10.7: when the Drifter's queue is full, the desk's busy line comes first. At night this is also what the Husk report gets (the spec names only Mara
  // for Husk follow-ups, so what the night desk says to one is still an open question).
  busy_mara: leaf(MARA, 'Desk busy', 'Hold. I have another Drifter on.', 'waiting', true),
  husk_night: leaf(ILYAS, 'Desk busy', 'Sorry, say that again. I had two of you talking.', 'waiting', true),
  busy_ilyas: leaf(ILYAS, 'Desk busy', 'Sorry, say that again. I had two of you talking.', 'waiting', true),
  busy_sen: leaf(SEN, 'Desk busy', 'You are fourth in my tray. Your report is not lost.', 'waiting', true),
  // 10.5 sightings and silence: shown at the next terminal visit. 10.8D: the quiet stretch somewhere the sheet calls empty.
  silence_nolink: leaf(ILYAS, 'No link', "Your dot sat still on my screen for a while. I know that's the link. I still watched it.", 'closed', true),
  silence_stay: ask(MARA, 'Not moving', "You haven't moved. Injured, resting, or searching? One word.", [['resting', 'Resting.'], ['searching', 'Searching.'], ['injured', 'Injured.']]),
  silence_stay_resting: leaf(MARA, 'Not moving', 'Fine. Eat something.', 'closed', true),
  silence_stay_searching: leaf(MARA, 'Not moving', 'Report what you find.', 'waiting', true),
  silence_stay_injured: leaf(MARA, 'Not moving', 'Get inside. Report again once the door is shut.', 'waiting', true),
  silence_spot: ask(MARA, 'Quiet stretch', 'You spent an hour somewhere our sheet calls empty. Anything to report?', [['nothing', 'Nothing.'], ['honest', 'Yes. I have something to report.']]),
  silence_spot_nothing: leaf(MARA, 'Quiet stretch', 'Nothing. Noted as nothing. Thread closed.', 'closed'),
  silence_spot_honest: leaf(MARA, 'Quiet stretch', 'Person report, go.', 'waiting', true),   // DRAFT: 10.8D says "Honest report → as above"; the person-report form itself is not built
  silence_spot_noanswer: leaf(MARA, 'Quiet stretch', 'Noted. Waiting.', 'waiting'),
  // City seafront Aquatic sighting report: WNCORE confirms another drifter reported the same.
  wn_aquatic: leaf(MARA, 'Re: your shore sighting', 'Received and filed. Another drifter reported the same thing off the water—a heavy shape that went under and did not come back up. Keep clear of the pier edge until we have more. Thread closed.', 'closed'),
});
// 10.6 past-life talk: offered as "Stay on the line?" after a closed thread, once per operator visit, only when the queue is quiet. Skipping costs nothing:
// the offer has one reply and no answer is owed to not replying.
export const TALK = {
  mara: [MARA, ['Queue\'s empty. I drove a bus. You learn who\'s going to be late by how they run.', 'Last week of the route, people still waited at stops. I kept stopping.']],
  ilyas: [ILYAS, ['This hour I used to be putting bread in. My body still thinks I should be.', 'There was a man who came before we opened. I left one loaf out. I don\'t know when he stopped coming.']],
  sen: [SEN, ['I taught small children. They are very exact about what they did and did not see.', 'I still have the register. I have not marked anyone absent. I haven\'t decided what to write.']],
};
for (const [op, [from, lines]] of Object.entries(TALK)) lines.forEach((line, i) => {
  MESSAGES['talk_' + op + '_' + (i + 1)] = ask(from, 'Stay on the line?', 'Stay on the line?', [['stay', 'Stay on the line.']]);
  MESSAGES['talk_' + op + '_' + (i + 1) + '_stay'] = leaf(from, 'On the line', line, 'closed', true);
});

// Structured Husk report fields (spec 4.3): how many, where, what it did, seen or heard, how you got away. Labels are placeholders.
export const HUSK_FIELDS = {
  count: ['How many', [['one', 'One'], ['many', 'More than one']]],
  did: ['What it did', [['still', 'Stood still'], ['toward', 'Came toward me'], ['away', 'Moved away'], ['sound', 'Made a sound'], ['unaware', 'Did not notice me']]],
  sense: ['Seen or heard', [['seen', 'Seen'], ['heard', 'Heard only']]],
  away: ['How I got away', [['hid', 'Hid'], ['ran', 'Ran'], ['quiet', 'Moved quietly'], ['iron', 'Drove it back'], ['none', 'Did not need to']]],
};
export const huskText = (f, placeName = 'unknown') => {
  const lab = (k) => HUSK_FIELDS[k][1].find(o => o[0] === f[k])?.[1] || 'not said';
  return 'How many: ' + lab('count') + '. Where: ' + placeName + '. What it did: ' + lab('did') + '. Seen or heard: ' + lab('sense') + '. How I got away: ' + lab('away') + '.';
};

// ---- Forum people (spec 6.4): atmosphere only. wNcoRe_boss32 is the admin: always online, never posts, no lines.
// DRAFT - names and desks are placeholders; needs Siharu approval.
export const POSTERS = [
  { name: 'wNcoRe_boss32', desk: 'Admin', online: true, silent: true },
  { name: 'Registry Desk', desk: 'Registry', online: true }, { name: 'Field Relay', desk: 'Relay', online: true }, { name: 'North Watch', desk: 'North post', online: false },
  { name: 'Personnel Desk', desk: 'Personnel', online: false }, { name: 'Field Support', desk: 'Support', online: true }, { name: 'Moderator', desk: 'Moderation', online: true },
  { name: 'Field Report', desk: 'Field', online: false }, { name: 'Classification Desk', desk: 'Classification', online: false }, { name: 'Regional Desk', desk: 'Regional', online: true },
  { name: 'Network Watch', desk: 'Network', online: false }, { name: 'Mountain Relay', desk: 'Mountain station', online: true },
  { name: 'Mara', desk: 'Day desk', online: true }, { name: 'Ilyas', desk: 'Night desk', online: false }, { name: 'Sen', desk: 'Records', online: true },
  { name: 'Tideline Relay', desk: 'Coastal relay', online: true }, { name: 'Quartermaster 3', desk: 'Supply', online: false }, { name: 'Dell', desk: 'Night shift', online: true },
  { name: 'Orchard Post', desk: 'Orchard relay', online: false }, { name: 'Ines K', desk: 'Staffing', online: true }, { name: 'Hollow Pass', desk: 'Pass relay', online: false },
];
export const ADMIN = 'wNcoRe_boss32';
export const posterOf = name => POSTERS.find(p => p.name === name) || null;

const BASE_FORUM = [
  { id: 'f-a', title: 'Ghuul Registry: 173 Identified', label: 'Registry update', posts: [
    ['Registry Desk', 'The shared WNCORE record now lists 173 identified Ghuuls. This is the current number of identified cases in the record. Do not repeat it as the total number existing worldwide.'],
    ['Field Relay', 'Are we counting confirmed sightings only, or cases with enough evidence to distinguish them from other infected?'],
    ['Registry Desk', 'Use the registry criteria. Unverified sightings stay outside the confirmed count. If a case cannot be distinguished, do not add it just to make the number current.'],
    ['North Watch', '173 is already too many. The number is going to keep moving.']] },
  { id: 'f-b', title: 'New Combat Operative: South Asia', label: 'Operator discussion', posts: [
    ['Personnel Desk', 'A new combat operative from South Asia has joined the WNCORE roster. Standard onboarding and operational checks are underway.'],
    ['Field Support', 'Is this the new operative connected to the Incident Zero file?'],
    ['Personnel Desk', 'Same family connection. The mother is the individual recorded in Logbook Drifter material under the designation Incident Zero.'],
    ['Field Support', 'That is a heavy file to inherit.'],
    ['Moderator', 'Keep the discussion professional. The recruit’s family history is not a reason to speculate about their conduct or disclose restricted personnel details.']] },
  { id: 'f-c', title: 'Possible New Husk Variant?', label: 'Field report — single source', posts: [
    ['Field Report', 'A field team has submitted an observation that may indicate a Husk variant not currently represented in the reference material. At present, this is a single report.'],
    ['Classification Desk', 'Do we have a repeat sighting or enough consistent traits to separate it from an unusual individual?'],
    ['Field Report', 'Not yet. We cannot establish whether this is a new variant or a one-time occurrence.'],
    ['Classification Desk', 'Keep the label provisional. Do not update the confirmed Husk classifications until there is supporting evidence.']] },
  { id: 'f-d', title: 'Russian Village Stronghold Lost', label: 'Regional report', posts: [
    ['Regional Desk', 'A survivor stronghold in a Russian village has been raided. The attackers were Infected disguised as humans. All survivors inside the stronghold were killed.'],
    ['Network Watch', 'Did they breach the perimeter by presenting themselves as refugees?'],
    ['Regional Desk', 'The available report confirms the disguise and the deaths. It does not establish exactly how the attackers entered. Do not fill the gaps with guesses.'],
    ['Mountain Relay', 'For the record, the WNCORE mountain station remains secure and is still reporting normally.'],
    ['Network Watch', 'Then keep it that way. Verify every approach. A familiar face is not proof of a human being.']] },
];

// Forum threads (spec 6, 6.4). unlock: null = there from the start. Otherwise { after: seconds of play | flag: a story flag or objective id | report: a report key,
// needsTerminal: it only shows after the next terminal visit once the trigger has fired }. about: 'player' = operators talking about the Drifter, which only
// happens after something weird was reported. No dates anywhere. Everything below this line is DRAFT, written from a scared survivor's observational view:
// it explains nothing and answers no mystery. // DRAFT — needs Siharu approval
const T = (id, title, label, unlock, posts, extra = {}) => ({ id, title, label, unlock: { needsTerminal: true, ...unlock }, about: null, ...extra, posts });
const NEW_FORUM = [
  T('n-tea', 'The tea is gone again', 'Supply', { after: 90 }, [
    ['Quartermaster 3', 'The tea tin is empty again. I counted it full.'],
    ['Dell', 'Not me. I take coffee.'],
    ['Quartermaster 3', 'Nobody takes coffee. There is no coffee.']]),
  T('n-fuse', 'Fuse stock, anyone spare?', 'Supply', { after: 240 }, [
    ['Orchard Post', 'Two fuses to spare, anyone? Ours blew twice.'],
    ['Quartermaster 3', 'Two in the red tin. Do not take the red tin. It is the only one.'],
    ['Orchard Post', 'Then one fuse. We will make it last.']]),
  T('n-cook', 'Hiring: kitchen hand, mountain relay', 'Staffing', { after: 420 }, [
    ['Ines K', 'Kitchen hand wanted for the mountain relay. Boots, an apron and a bunk provided.'],
    ['Mountain Relay', 'We have a kitchen. It is clean, and cold.'],
    ['Ines K', 'Then the post is still open.']]),
  T('n-stairs', 'Hiring: stair listener, nights', 'Staffing', { flag: 'OP-07' }, [
    ['Ines K', 'Stair listener wanted, nights. Sit on the third step and write down what you hear. No experience needed. Boots provided.'],
    ['Dell', 'Is that a real post?'],
    ['Ines K', 'It is on the roster.'],
    ['Dell', 'Who held it before?'],
    ['Ines K', 'The roster does not say.']]),
  T('n-lamp', 'Hiring: lamp tender (unlit lamps only)', 'Staffing', { flag: 'OP-09' }, [
    ['Ines K', 'Lamp tender wanted for the east block. Unlit lamps only. Do not touch the lit ones.'],
    ['Moderator', 'Keep hiring posts to real roles, please.'],
    ['Ines K', 'It is a real role. It pays in rations.']]),
  T('n-radio', 'Anyone else sleep with the radio on?', 'Off duty', { after: 600 }, [
    ['Tideline Relay', 'I cannot sleep without it on. Even just the hiss.'],
    ['Mara', 'Day desk. Turn it down. The relay hums enough.'],
    ['Dell', 'I sleep with it on. If it stops, I wake.']]),
  T('n-dog', 'A dog at the fence', 'Off duty', { after: 780 }, [
    ['Orchard Post', 'A dog came to the fence at the orchard post. Fed him what we had. He ate and left. Did anyone lose a dog?'],
    ['Tideline Relay', 'Not ours.'],
    ['Orchard Post', 'He did not bark once.']]),
  T('n-chairs', 'Chairs in the common room', 'Off duty', { flag: 'OP-05' }, [
    ['Hollow Pass', 'I counted the chairs in the common room. One more than people. I carried it out to the hall.'],
    ['Moderator', 'Furniture gets moved. Check who was on shift.'],
    ['Hollow Pass', 'I was on shift. It was back at the table when I came in again.']]),
  T('n-swap', 'Cover for the north post?', 'Staffing', { after: 900 }, [
    ['Dell', 'Can anyone cover the north post? My boots are wet through.'],
    ['North Watch', 'Take mine. Leave them by the door when you are done.'],
    ['Dell', 'Thanks. I will bring them back dry.']]),
  T('n-callsign', 'Heard my own call sign on the net', 'Network', { after: 1200 }, [
    ['Hollow Pass', 'Heard my own call sign on the net and answered. The channel was empty. I did not key up first.'],
    ['Sen', 'Log it as heard, not as confirmed.'],
    ['Hollow Pass', 'I logged it. It is the only entry on that page.']]),
  T('n-lamps', 'Lamp count, east block', 'Supply', { flag: 'OP-08' }, [
    ['Quartermaster 3', 'East block lamp count is short by two. Both on the sheet, neither on the street.'],
    ['Field Support', 'Walk the block and count again.'],
    ['Quartermaster 3', 'I did. Two short.']]),
  // operators talk about the Drifter ONLY once something weird has been reported (spec 6.4). Placeholder wording until the spec text is in.
  T('p-sheet-report', 'A sector sheet and a field report that disagree', 'Registry update', { report: 'weird' }, [   // spec 10.8F, verbatim
    ['Field Relay', 'Is anyone else getting a report that conflicts with the sheet for that sector?'],
    ['Registry Desk', 'Not confirmed. Keep it provisional until there is a second source.'],
    ['North Watch', "If it's real, someone will be asked to explain it."]], { about: 'player' }),
  T('p-husks-inside', 'Mountain station: Husks reported inside the new ground', 'Field report — single source', { report: 'husk:city' }, [
    ['Field Report', 'The mountain station reports Husks inside the ground its report adds to the sheet. Single source.'],
    ['Classification Desk', 'Keep it provisional until a second report matches.']], { about: 'player' }),
];
export const FORUM = [...BASE_FORUM.map(f => ({ unlock: null, about: null, ...f })), ...NEW_FORUM];

// what the board shows: threads with no unlock, plus the ones whose trigger fired and whose terminal visit has happened (S.forum.shown)
export const visibleThreads = S => FORUM.filter(f => !f.unlock || S?.forum?.shown?.[f.id] != null);
// who is on the board: the admin first (always), then the rest that are online. Pure atmosphere.
export const onlineOperators = () => [...POSTERS.filter(p => p.name === ADMIN), ...POSTERS.filter(p => p.online && p.name !== ADMIN)];

// Known factions (spec 6.3). Only WNCORE, "white node" and Logbook Drifters are on good terms. OPEN: whether "white node" is the lore bible's
// Pale Node is NOT decided, so the two stay separate entries. For the rest nothing is known beyond radio calls: name and "no contact" only.
// `line` is at most one survivor-view line taken from radio text that already exists; there is none yet, so every line is null.
export const FACTIONS = [
  { id: 'wncore', name: 'WNCORE', contact: 'good', line: null },
  { id: 'white-node', name: 'white node', contact: 'good', line: null },
  { id: 'logbook-drifters', name: 'Logbook Drifters', contact: 'good', line: null },
  { id: 'blood-pact', name: 'Blood Pact', contact: 'none', line: null },
  { id: 'remaining-governments', name: 'Remaining Governments', contact: 'none', line: null },
  { id: 'pale-node', name: 'Pale Node', contact: 'none', line: null },
  { id: 'rooftop-seers', name: 'Rooftop Seers', contact: 'none', line: null },
];

// DRAFT archive records. null = the source does not say.
export const ARCHIVE = [
  { id: 'a-nepal', title: 'Early outbreak bulletin, Nepal', source: 'Public health notice', complete: 'Partial', status: 'Outdated', event: null, made: null, got: null, body: 'Officials describe an unidentified illness and ask residents to limit travel. Casualty figures in this copy were revised at least once; the revision is not attached.' },
  { id: 'a-dome', title: 'Newspaper clipping: dome project', source: 'Newspaper, name torn off', complete: 'Damaged (right column missing)', status: 'Unverified', event: null, made: null, got: null, body: 'Construction on the Moon Dome continues, the contracting company said, declining to discuss how the work is—\n[column missing]' },
  { id: 'a-radio', title: 'Radio transcript, begins mid-sentence', source: 'Unknown operator', complete: 'Partial', status: 'Unverified', event: null, made: null, got: null, body: '—not the north approach, repeat, not the north approach. The bridge was fine when we crossed. If you are reading this later, check it before you—' },
  { id: 'a-route', title: 'Safe route notice', source: 'Regional station', complete: 'Complete', status: 'Corrected (see next record)', event: null, made: null, got: null, body: 'The valley road is open and watched. Travel in daylight.' },
  { id: 'a-route2', title: 'Correction: valley road', source: 'Regional station', complete: 'Complete', status: 'Current at time of writing', event: null, made: null, got: null, body: 'Withdraw the earlier notice. We no longer have anyone watching the valley road. Not all copies of the first notice have been replaced.' },
  { id: 'a-weather', title: 'Weather and visibility log', source: 'Station volunteer', complete: 'Complete', status: 'Unverified', event: null, made: null, got: null, body: 'Overcast. Visibility good. Second observer wrote “clear” for the same hour. Left both entries in.' },
  { id: 'a-supply', title: 'Supply request', source: 'Relay operator', complete: 'Complete', status: 'Outdated', event: null, made: null, got: null, body: 'Fuses, tea, and whoever borrowed the good screwdriver. Please. The tea is the urgent one.' },
  { id: 'a-skoth', title: 'Field notice: Skoth (First Rejection)', source: 'WNCORE Classification Desk', complete: 'Complete', status: 'Active field advisory', event: null, made: null, got: null, body: 'Retains a human-looking silhouette with failing posture, dragged limbs, and erratic balance. Do not mistake for an injured survivor from a distance. Running draws them from down the block; move quietly (C) or keep heavy iron within reach.' },
  { id: 'a-glowbub', title: 'Field notice: Glowbub (Light Fixation)', source: 'WNCORE Classification Desk', complete: 'Complete', status: 'Active field advisory', event: null, made: null, got: null, body: 'Folded non-human Husk observed crouching motionless beneath working streetlamps and lit windows. Stays locked on an external light until disturbed or the light fails. Give active lamp pools a wide berth; if it snaps toward you, heavy iron drives it back.' },
  { id: 'a-noire', title: 'Field notice: Noire (Temporal Rejection)', source: 'WNCORE Classification Desk', complete: 'Complete', status: 'Active field advisory', event: null, made: null, got: null, body: 'Flat, dark, folded shapes in the unlit middle of streets, after dark only. They do not move until they notice you; the tell is a shadow that falls the wrong way, toward you. They hunt in small groups and will not enter lamplight. Get into the light and wait.' },
  { id: 'a-bloater', title: 'Field notice: Bloater (Vocal Rejection)', source: 'WNCORE Classification Desk', complete: 'Complete', status: 'Active field advisory', event: null, made: null, got: null, body: 'Slow, heavy, nearly blind, hears footsteps from far down a block. Before it screams it stops and its chest swells. The scream calls every Husk nearby to where you were standing. Take solid cover before it bursts. If nobody falls, the pieces draw back together. The next body can be different.' },
];

// Things the Drifter writes down with a key press (spec 3.1): kind is creature, animal or person. Observation only, from a scared survivor's
// view: nothing here names what is not known, answers a mystery, or says what an animal perceives. A null location is filled in from the map.
export const SUBJECTS = {
  'husk-glowbub': { kind: 'creature', title: 'Glowbub under the streetlamp', text: 'Folded non-human shape crouched directly beneath a working streetlamp on the east cross street. Stared straight into the bulb until I stepped too close.', status: 'field-verified', location: 'city' },
  'husk-noire': { kind: 'creature', title: 'Noire at the east crossing', text: 'Three flat dark shapes folded in the unlit middle of the east outer crossing. Their shadows pointed toward me, against every lamp on the street. They would not follow me into the light.', status: 'field-verified', location: 'city' },
  'husk-bloater': { kind: 'creature', title: 'Bloater at the west crossing', text: 'Heavy, slow shape wandering the west outer crossing. When it heard me it stopped and its chest swelled before it screamed. Other Husks came to where I had been standing.', status: 'field-verified', location: 'city' },
  'husk-skoth': { kind: 'creature', title: 'Skoth on the west side street', text: 'Torn coat. Head hanging low, like it’s too tired to lift it. It drags one arm as it paces the west cross street. Stops when faced directly; reacts to running footsteps; heavy iron forces it back.', status: 'field-verified', location: 'city' },
  'husk-skoth_patrol': { kind: 'creature', title: 'Skoth on patrol', text: 'Torn coat. Head hanging low, like it’s too tired to lift it. One arm dragging. Stops when faced directly and reacts to running footsteps.', status: 'field-verified', location: null },
  'husk-jawie': { kind: 'creature', title: 'Jawie on the outer street', text: 'The lower jaw unfolds to four times the length of its head. It chews through street furniture. Clicked toward my footsteps and rushed in short bursts; did not seem to track by sight.', status: 'field-verified', location: 'city' },
  'husk-white': { kind: 'creature', title: 'Pale shape at the edge of the light', text: 'Crouched ashen figure with shock-white hair waiting right outside the lamp pool. Held back while I stood in the light and came forward when I stepped into the dark.', status: 'field-verified', location: null },
  'husk-disabled_blind': { kind: 'creature', title: 'Eyeless Husk with flared crests', text: 'Scarred eyeless faceplate with wide flaring crests along the head. Snapped toward every footstep and lost me when I stood still.', status: 'field-verified', location: null },
  'husk-disabled_deaf': { kind: 'creature', title: 'Tall scanning Husk', text: 'Crane-necked figure with a clustered crest scanning the ground ahead. Did not react to noise behind it, only when I crossed in front of it.', status: 'field-verified', location: null },
  'husk-disabled_crippled': { kind: 'creature', title: 'Five-limbed crawler', text: 'Low horizontal torso moving on five mismatched limbs. Slow to start, but followed my trail much longer than the others.', status: 'field-verified', location: null },
  'husk-aquatic': { kind: 'creature', title: 'Something in the water off the pier', text: 'Heavy dark shape broke the surface out past the pier, stayed a moment in the swell, then slid straight down under the water. It did not come toward the shore.', status: 'observed', location: 'city', wnKey: 'wn_aquatic' },
  'husk-infected_think': { kind: 'creature', title: 'Watcher in a dark trench coat', text: 'Looked like a survivor until I watched the eyeshine and the way it measured the street without blinking. Kept my distance.', status: 'observed', location: null },
  'husk-infected_talk': { kind: 'creature', title: 'Figure in an olive parka', text: 'Spoke in a low friendly cadence from the pavement, a pale scar along the neck. Turned sharp when I stepped too close.', status: 'observed', location: 'city' },
  'husk-infected_trick': { kind: 'creature', title: 'Figure in a faded rust cardigan', text: 'Called out softly from the treeline. Neck too long, shoulders uneven. I did not answer.', status: 'observed', location: null },
  'husk-infected_build': { kind: 'creature', title: 'Figure in a work vest', text: 'Stood arranging scraps of timber and wire over and over in the same pattern. Left them to it.', status: 'observed', location: null },
  'husk-infected_see': { kind: 'creature', title: 'Figure in a high-collar coat', text: 'Eyes followed me along the road before the head ever turned. I stayed well back.', status: 'observed', location: null },
  'husk-infected_glitch': { kind: 'creature', title: 'Hooded figure in the static', text: 'Human silhouette that twitched in skipped frames while the radio hissed. Did not approach it.', status: 'observed', location: 'city' },
  'husk-ghuul_specimen_b': { kind: 'creature', title: 'Figure at the crossing', text: 'The lamps cut out as it walked. For a second I could see the road through it. I got closer and it was gone.', status: 'observed', location: null },
  'animal-bird': { kind: 'animal', title: 'A bird close by', text: 'A small bird on the ground near me. I stopped and watched it.', status: 'observed', location: null },
  'animal-squirrel': { kind: 'animal', title: 'A squirrel', text: 'A squirrel on the ground ahead of me, moving in short runs.', status: 'observed', location: null },
  'animal-frog': { kind: 'animal', title: 'A frog', text: 'A frog sitting still at the edge of the water.', status: 'observed', location: null },
  'animal-fox': { kind: 'animal', title: 'A fox in Silvan', text: 'A russet fox at the edge of the brush. It stopped and looked in my direction. I let it be.', status: 'observed', location: 'silvan' },
  'animal-hare': { kind: 'animal', title: 'A hare in Silvan', text: 'A hare among the ferns, ears held high. It was easy to miss against the forest floor.', status: 'observed', location: 'silvan' },
  'sight-figure': { kind: 'person', title: 'A man in the street', text: 'One man, alone in the street ahead of me.', status: 'observed', location: 'city', threads: ['m3', 'm2'] },
};

export const ITEMS = {
  water_bottle: { n: 'Water bottle', cat: 'Supplies', d: 'Drinking water.' },
  fieldkit: { n: 'Drifter field kit', cat: 'Equipment', d: 'Sample envelopes, pencils and a roll of gauze. The straps still hold.', locked: true },
  crowbar: { n: 'Iron crowbar', cat: 'Equipment', d: 'Heavy forged prybar from the utility shed. Leverage for nailed crates, jammed doors, and keeping distance.', locked: true },
};
