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
  { id: 'OP-07', title: 'Companion chosen', hint: `${PICK} Shu or Bimo and take one with you.`, needs: ['OP-06'], done: f => f.chosen },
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
  { id: 'm5', title: 'Who am I?', q: 'Who am I, beyond the identity and role I understand myself to have?' },
];

// interaction points added to the world. room: relay tower floor index (0 control, 1 equipment, 2 briefing)
export const ROOM_POINTS = [
  { room: 0, dx: -3.2, dz: -3.6, n: 'WNCORE terminal', kind: 'terminal' },
  { room: 0, dx: 1.2, dz: -4.4, n: 'Forum and archive monitor', kind: 'forum' },
  { room: 0, dx: 4, dz: -2.8, n: 'First work area', kind: 'obs', id: 'op-control', area: 'control', text: 'A headset is still plugged in, its cord coiled on the seat. The duty sheet has four lines filled for the current shift. I cannot tell from this when anyone last sat here.', threads: ['m1'] },
  { room: 1, dx: -2.8, dz: -2.8, n: 'Relay racks', kind: 'relay', id: 'relay', text: 'Power lamps steady, link lamp green. The relay is passing traffic. Nothing here needs me to touch it yet.', threads: ['m1'] },
  { room: 1, dx: 3, dz: -3, n: 'Second work area', kind: 'obs', id: 'op-equipment', area: 'equipment', text: 'A tool roll lies open with every loop filled. A maintenance note stops after the heading. No time is written on it.', threads: ['m1'] },
  { room: 2, dx: 3.2, dz: -3.2, n: 'Third and fourth work areas', kind: 'obs', id: 'op-briefing', area: 'briefing', text: 'Two chairs pushed back from the table. Two field kits hang on their hooks. That could mean they left without them, or that these are spares.', threads: ['m1'] },
  { room: 2, dx: -3, dz: -3.4, n: 'Station map', kind: 'map' },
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
  hq_three: { from: 'WNCORE HQ', kind: 'HQ instruction', title: 'Re: station status', body: 'Say again. All four absent? That cannot be right. We spoke with your field operators three hours ago.\n\nDo not leave the post. Keep the station operational and find out what happened. Report what you can see, and tell us which parts you only suspect.', replies: [['ack', 'Acknowledged. I will investigate and keep the relay running.'], ['ask', 'Which operator spoke to you, and what did they say?']] },
  hq_ask: { from: 'WNCORE HQ', kind: 'Acknowledgement', title: 'Your question', body: 'Logged. The desk that took the call is off shift. We will answer when we have it from them directly, not second hand.' },
  hq_region: { from: 'WNCORE HQ', kind: 'Request for information', title: 'Ground check requested', body: 'Our sheet for your sector shows forest and open wilderness past the station. When you go out, confirm the ground. Landmarks, routes, hazards.', replies: [['ack', 'Will confirm on the ground.']] },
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

export const FORUM = [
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
  { id: 'a-bloater', title: 'Field notice: Bloater (Vocal Rejection)', source: 'WNCORE Classification Desk', complete: 'Complete', status: 'Active field advisory', event: null, made: null, got: null, body: 'Slow, heavy, nearly blind, hears footsteps from far down a block. Before it screams it stops and its chest swells. The scream calls every Husk nearby to where you were standing. Walk, do not run; if it swells, change streets.' },
];

// Things the Drifter writes down with a key press (spec 3.1): kind is creature, animal or person. Observation only, from a scared survivor's
// view: nothing here names what is not known, answers a mystery, or says what an animal perceives. A null location is filled in from the map.
export const SUBJECTS = {
  'husk-glowbub': { kind: 'creature', title: 'Glowbub under the streetlamp', text: 'Folded non-human shape crouched directly beneath a working streetlamp on the east cross street. Stared straight into the bulb until I stepped too close.', status: 'field-verified', location: 'city' },
  'husk-noire': { kind: 'creature', title: 'Noire at the east crossing', text: 'Three flat dark shapes folded in the unlit middle of the east outer crossing. Their shadows pointed toward me, against every lamp on the street. They would not follow me into the light.', status: 'field-verified', location: 'city' },
  'husk-bloater': { kind: 'creature', title: 'Bloater at the west crossing', text: 'Heavy, slow shape wandering the west outer crossing. When it heard me it stopped and its chest swelled before it screamed. Other Husks came to where I had been standing.', status: 'field-verified', location: 'city' },
  'husk-skoth': { kind: 'creature', title: 'Skoth on the west side street', text: 'Human-looking silhouette with failing balance and a dragged arm pacing the west cross street. Reacts to running footsteps; heavy iron forces it back.', status: 'field-verified', location: 'city' },
  'animal-bird': { kind: 'animal', title: 'A bird close by', text: 'A small bird on the ground near me. I stopped and watched it.', status: 'observed', location: null },
  'animal-squirrel': { kind: 'animal', title: 'A squirrel', text: 'A squirrel on the ground ahead of me, moving in short runs.', status: 'observed', location: null },
  'animal-frog': { kind: 'animal', title: 'A frog', text: 'A frog sitting still at the edge of the water.', status: 'observed', location: null },
  'sight-figure': { kind: 'person', title: 'A man in the street', text: 'One man, alone in the street ahead of me.', status: 'observed', location: 'city', threads: ['m3', 'm2'] },
};

export const ITEMS = {
  water_bottle: { n: 'Water bottle', cat: 'Supplies', d: 'Drinking water.' },
  fieldkit: { n: 'Drifter field kit', cat: 'Equipment', d: 'Pencil, tags, sample bags and the issue Logbook strap.', locked: true },
  crowbar: { n: 'Iron crowbar', cat: 'Equipment', d: 'Heavy forged prybar from the utility shed. Leverage for nailed crates, jammed doors, and keeping distance.', locked: true },
};
