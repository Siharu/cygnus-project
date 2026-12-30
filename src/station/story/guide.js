import {hqHandoverState} from './core.js';
import {CITY_ROAD_EDGE} from './ridge_route.js';
import {cliffRopeState,cityReached,cliffAnchorTarget,shedRopeTarget} from './cliff_rope.js';
import { traceStep, returnCareReady, cityMissionReady } from './chapter.js';
import { assignmentModel, selectAssignmentModel, selectedGuide, observedIslandScale } from './assignments.js';
import { isPrimaryTouch } from '../touch.js';
// ===== STORY GUIDE — what to do right now, what is unlocked, which questions are open.
// Pure functions of the story state (tested with node). game.js turns `target` into a marker in the world.

// target: { map, room, x, z } a spot (room -1 = outdoors; inside the tower x,z are local to the room)
// { door } the station door · { pal } a companion · { tool } a dock icon · null
const spot = (map, x, z, room = -1) => ({ map, x, z, room });
// where each animal is shut in until you find it: the building, and the spot outside its door
export const PENS = { Bimo: { b: 'shed', door: [2.15, -11.95], at: [2.1, .9], noise: 'bark' }, Shu: { b: 'depot', door: [-33.5, -3.6], at: [4.3, -3.65], noise: 'meow' } };
export const shutIn = (S, n) => n === 'Bimo' ? !('OP-04' in S.done) && !S.flags.bimoOut : !('OP-06' in S.done) && !S.flags.shuMet;
// inside its building the marker sits on the animal, otherwise on the door
const find = (n, where) => where.building === PENS[n].b ? { pal: n } : spot(0, ...PENS[n].door);
const DOOR = { map: 0, room: -1, door: true }, TERMINAL = spot(0, -2.25, -3.15, 0), RACKS = spot(0, -2.8, -2.8, 1), WALLMAP = spot(0, -5.45, -2.65, 2);
export const AREAS = [
  { key: 'control', t: spot(0, .65, -3.45, 0) }, { key: 'equipment', t: spot(0, -.35, -3.35, 1) },
  { key: 'briefing', t: spot(0, .1, 1.15, 2) }, { key: 'cottage', t: spot(0, 16.65, 1.85) },
];

// Resolve the live room object rather than duplicating its layout coordinates.
const inside = (building,prop) => ({map:0,room:9,building,prop});
const searchHints = {
  control: 'Control room · read the unfinished transmission.',
  equipment: 'Equipment room · check the sign-in history.',
  briefing: 'Briefing office · unfold the military survey.'
};
const step = (title, text, target = null, count = null) => ({ title, text, target, count });

// Chapter one has steps beyond the original numbered objectives, including pet care.
export function saveObjective(S, objectives) {
  if (S.flags.chapterOne) return currentGuide(S, S.player).title;
  return objectives.find(o => !(o.id in S.done))?.title || 'Act one complete';
}

function replyProgress(S, id, name, outgoing) {
  const reply = outgoing || S.msgs.find(m => m.replyTo === id);
  if (['Queued','Draft','Failed'].includes(reply?.state)) return step('Reply queued', 'Return to the control room to send your reply to ' + name + '.', TERMINAL);
  if (reply?.state === 'Transmitting') return step('Sending reply', 'Transmitting to ' + name + '…');
  return step('Wait for ' + name, 'Stand by for a reply.');
}


// A known city visit is stronger than an obsolete station-order gate. An
// optional diversion/indoor exploration must still show an actionable route
// back to the avenue, then toward the last actually witnessed figure.
function cityInvestigation(f,where){
  if(where.map!==2)return step('Verify the city','Descend the cliff rope. Find out what the survey left out.',{map:2,room:-1});
  if(where.room>=0)return step('Return to the street','Continue the investigation on the avenue.',{map:2,room:-1});
  if(f.chapterExpanded&&!f.cityRoadEdgeChecked&&!f.sighted&&Number.isFinite(where.z)&&where.z<=CITY_ROAD_EDGE.z+18)
    return step('Verify access to the city','Check where pavement begins at the wooded approach, or continue along the avenue.',spot(2,CITY_ROAD_EDGE.x,CITY_ROAD_EDGE.z));
  if(where.figureMoving){
    const p=f.figureApproach==='watch'?(where.figureVisible===false?f.figureLastSeen:where.figureMoving):where.figureMoving;
    return step(f.chapterExpanded&&f.figureApproach==='watch'?'Keep the figure in sight':'Follow the stranger',
      where.figureVisible===false?'Return toward the last place you saw him.':'He’s heading around the corner.',p?{map:2,room:-1,x:p.x,z:p.z}:{map:2,room:-1,figure:true});
  }
  // Reloading/returning before the encounter resolves restarts its actor at
  // the initial square. A saved last-seen marker can otherwise strand the
  // player at the old corner without a visible figure to reacquire.
  if(f.figureApproach&&where.figureWaiting&&where.figureSearchPoint)
    return step('Search the city','Return toward the square and keep watch for the figure.',{map:2,room:-1,...where.figureSearchPoint});
  const p=f.sighted&&f.figureLastSeen;
  const target=p?{map:2,room:-1,x:p.x,z:p.z}:f.sighted?{map:2,room:-1,figure:true}:
    where.figureSearchPoint?{map:2,room:-1,...where.figureSearchPoint}:null;
  return step('Search the city',f.sighted?(f.chapterExpanded?'Go back toward the last sighting and keep him in view.':'Approach the stranger.'):'Follow the avenue toward the square. Explore the side streets when ready.',target);
}

// Once the city debrief is acknowledged, do not let missing legacy station
// flags drag the player back to the initial handover. No evidence is invented.
function localChannelGuide(S,where){
  const f=S.flags,msg=k=>S.msgs.find(m=>m.id===k),call=msg('erina'),answer=msg('erina_where');
  if(f.signalTraced)return step('Chapter 1 complete','Erina’s line is open. Explore or return to the cottage.');
  if(where.map!==0)return step('Return to the station','Return to the station grounds to check the local channel.',DOOR);
  if(returnCareReady(S)||call||answer){
    if(answer?.read){
      const stage=traceStep(S);
      if(!stage)return step('Local channel','Take a moment. Listen to the local receiver.',TERMINAL);
      const equipment=stage==='op-equipment';
      return step(equipment?'Check the sign-in log':'Locate the transmission source',
        equipment?'Compare the call sign in the second-floor equipment room.':'Listen at the control room radio.',
        AREAS.find(a=>a.key===(equipment?'equipment':'control')).t);
    }
    if(answer)return step('Incoming reply','Read Erina’s reply in the Logbook under Radio.',{tool:'log'});
    if(call?.answered)return replyProgress(S,'erina','Erina');
    if(!call)return step('Station network','A carrier comes through on the local channel.');
    return step('Station network','Answer Erina in the Logbook under Radio.',{tool:'log'});
  }
  return step('Personal · Catch your breath',S.bimoExp?'You can check on Shu while Bimo is out, or take a moment.':'You can check on Bimo and Shu, or take a moment at the station.');
}

// where: { map, room, waiting }
const PICK = isPrimaryTouch() ? 'Tap' : 'Click';
export function currentGuide(S, where = S.player || {}) {
  const d = S.done, f = S.flags, msg = k => S.msgs.find(m => m.id === k);
  if (f.chapterOne) {
    // Once the station is ready or the figure actually witnessed, city progress
    // wins. A premature city visit instead routes to the missing station step.
    const oldOrLiveCity=cityReached(S,where);
    if(f.signalTraced||f.cityCall)return localChannelGuide(S,where);
    if(oldOrLiveCity&&cityMissionReady(S)){
      if(!f.encounter)return cityInvestigation(f,where);
      if(!f.escaped){
        // Travel to the overlook begins before the upward rope action ends.
        // The tree-line escape is still underway, not an interrupted encounter.
        if(where.map===3&&where.rope&&f.chase&&f.treeLine)return step('Survive','Climb back up to the overlook.');
        if(where.map!==2)return step('Return to the city','Return to the avenue to finish the interrupted encounter.',{map:2,room:-1});
        if(where.room>=0)return step('Return to the street','Continue on the avenue.',{map:2,room:-1});
        if(!f.chase)return step('Where did he go?','He was right there.');
        if(!f.treeLine)return step('Survive','Run back up the avenue to the trees.',{map:2,room:-1,treeLine:true});
        return step('Survive','Climb the rope back to the overlook.',DOOR);
      }
      return f.cityCallSent?step('WNCORE · Call in progress','Resume at the control room terminal.',TERMINAL):step('Report back to WNCORE','Write the city report at the tower terminal.',TERMINAL);
    }
    if (!f.searched?.cottage && where.building === 'cottage') return step('Search the cottage','Inspect the kitchen table.',inside('cottage','Kitchen table'));
    const inTower = where.map === 0 && where.room >= 0 && where.room <= 2;
    if (!f.searched?.cottage && !inTower && AREAS.slice(0,3).every(a=>f.searched?.[a.key]))
      return step('Search the cottage','Check the kitchen table.',AREAS[3].t,[3,4]);
    if (!f.searched?.cottage && !inTower) return step('Find the four operators', 'Check the cottage and all three tower floors. Report to WNCORE HQ.', AREAS[3].t);
    if (!('OP-00' in d)) return step('Check the tower', 'Search every floor.', DOOR);
    if (f.stationReport) {
      const handover=hqHandoverState(S);
      if(!handover.complete&&!f.barking){
        if(handover.pending?.response&&!handover.pending.response.read)
          return step('WNCORE · Incoming call','Read the reply at the terminal.',TERMINAL);
        if(handover.pending)return replyProgress(S,'hq_missing','WNCORE',handover.pending.outgoing);
        if(!handover.message)return replyProgress(S,'hq_missing','WNCORE');
        if(handover.ready)return step('Acknowledge WNCORE','Finish the handover with “Understood”.',TERMINAL,[3,3]);
        return step('Answer WNCORE','Ask about the last contact at the control room terminal.',TERMINAL,[handover.answeredCount,3]);
      }
      if (!f.barking) return step('Search the station grounds', 'Go outside and check the surrounding buildings near the utility shed.', find('Bimo',where));
      if (!f.bimoOut) return step('Follow the barking', where.building === 'shed' ? 'Approach the dog and select him.' : 'Check the shed.', find('Bimo', where));
      if (!f.bimoScoutDemo) return step('Follow Bimo', 'He’s picked up a scent.', spot(0, ...PENS.Shu.door));
      if (!f.bimoOutside) return step('Check the maintenance building', where.building === 'depot' ? 'Let Bimo outside.' : 'Bimo went inside.', where.building === 'depot' ? { pal:'Bimo' } : find('Shu', where));
      if (!f.shuMet) return step('Approach the cat', 'Pick up the cat to check her collar.', find('Shu', where));
      if (where.building === 'wtower' && !f.wtower) return step('Inspect the ladder','Look at the bottom rung.',inside('wtower','Vertical ladder'));
      if (where.building === 'wtch' && !f.wtch) return step('Check the binoculars','Where are they pointing?',inside('wtch','Binoculars'));
      if (!f.wtower) return step('Search the remaining structures', f.wtch ? 'Check the water tower.' : 'Check the water tower and ranger tower.', spot(0,11,-26.4));
      if (f.chapterExpanded && f.wtower && !f.perimeterTracksObserved) return step('Inspect the boot tracks', 'Check the ground outside the water tower.', spot(0,9.2,-24.4));
      if (!f.wtch) return step('Check the ranger tower', 'Climb the watchtower.', spot(0,-27,9.4));
      if (f.cityCallSent && !f.cityCall || f.surveySent && !f.survey) return step('WNCORE · Call in progress', 'Resume at the control room terminal.', TERMINAL);
      if (!f.survey) return step('Report back to WNCORE', 'Use the control room terminal.', TERMINAL);
      if (!f.relayChecked) return step('Operate the server racks', 'Equipment room, second floor.', RACKS);
      if (!f.mapSeen) return step('Check the station map', 'Top floor, briefing office. Find a route toward the ridge.', WALLMAP);
      const reached=cityReached(S,where), rope=cliffRopeState(S,where);
      if(f.chapterExpanded&&!f.ridgeRoadObserved&&!f.beyond&&!reached&&where.map!==3)return step('Verify an approach route','Inspect the blocked east road before taking the unmarked path.',{...spot(0,34,16.4),barrierSide:'east'});
      if (!f.beyond&&!reached&&where.map!==3) return step('Investigate the ridge', 'Follow the unmarked road. Food in maintenance and water at the tower if needed.', spot(0,32,33.5));
      if(!reached&&!rope.installed){
        if(!rope.planned)return step('Examine the cliff','Find a way down from the overlook.',cliffAnchorTarget);
        if(rope.carried)return step('Secure the rope','Return to the overlook and tie the rope to the anchor post.',cliffAnchorTarget);
        if(where.building==='shed')return step('Find a climbing rope','Check the equipment in the utility shed.',shedRopeTarget);
        return step('Search for climbing equipment',rope.known?'There was a rope in the utility shed.':where.map===0?'The utility shed is a sensible place to check for a rope.':'Return to the station and look for climbing equipment.',spot(0,...PENS.Bimo.door));
      }
      if (!f.encounter) return cityInvestigation(f,where);
      return localChannelGuide(S,where);
    }
  }
  if (!('OP-00' in d)) return step('Check the relay station', 'Nobody has come out to meet the helicopter.', DOOR);
  if (!('OP-01' in d)) {
    const left = AREAS.filter(a => !f.searched?.[a.key]), n = AREAS.length - left.length;
    const next = left.find(a => a.t.room === where.room && where.map === 0) || left[0];
    if(f.chapterOne && searchHints[next.key])
      return step('Find the four operators',searchHints[next.key],next.t,[n,AREAS.length]);
    const title = next.key === 'cottage' ? 'Try the operators’ cottage' : n ? 'Keep looking' : 'Find the operators';
    const text = next.key === 'cottage' ? 'The tower is empty. Someone may be at the cottage.' : n ? 'No one here either. Check the other work areas.' : 'Go inside. Check each work area.';
    return step(title, text, next.t, [n, AREAS.length]);
  }
  if (!('OP-02' in d)) {
    const outgoing=S.msgs.find(m=>m.type==='station'&&m.dir==='out');
    if(outgoing&&['Draft','Queued','Failed'].includes(outgoing.state))return step('Transmit the station report','Resume the draft at the control room terminal.',TERMINAL);
    return outgoing?step('Sending report','Wait for the relay.',TERMINAL):step('Report to WNCORE','Nobody is here. Use the control room terminal.',TERMINAL);
  }
  if (!f.sentRegion && !msg('hq_three')) return step('Wait for WNCORE', 'The relay is waiting on a reply.');
  if (msg('hq_three') && !msg('hq_three').answered) return step('Answer WNCORE', 'A reply is waiting at the terminal.', TERMINAL);
  if (!('OP-03' in d)) return step('Keep the relay running', 'Check the racks, one floor up.', RACKS);
  if (!('OP-04' in d)) {
    if (where.waiting) return step('Wait for the dog', 'Let him cover the ground.', { pal: 'Bimo' });
    return f.bimoOut ? step('The dog is out', `He is on the grounds. ${PICK} him.`, { pal: 'Bimo' })
      : step('You hear barking', 'It comes from a building near the tower. Check it out.', find('Bimo', where));
  }
  if (!('OP-05' in d)) return step('Write it down', 'Open your Logbook.', { tool: 'log' });
  if (!('OP-06' in d)) return step('Something is meowing', 'A cat, inside one of the other buildings. Check it out.', find('Shu', where));
  if (!('OP-07' in d)) return step('Take one companion', `${PICK} the dog or the cat. Only one comes.`, { pal: where.map === 0 ? 'nearest' : 'Bimo' });
  if (!('OP-08' in d)) return step('Check the station map', 'Top floor, briefing office.', WALLMAP);
  // Older save paths use the same physical rope prerequisite and clear
  // recovery directions. A reported skyline is not prior city access.
  if((where.map===3||f.cliffDescentPlanned||'OP-09' in d)&&!cityReached(S,where)){
    const rope=cliffRopeState(S,where);
    if(!rope.installed){
      if(!rope.planned)return step('Examine the cliff','Find a safe way down from the overlook.',cliffAnchorTarget);
      if(rope.carried)return step('Secure the rope','Return to the overlook and tie it to the anchor.',cliffAnchorTarget);
      return step('Find a climbing rope','Check the equipment in the utility shed.',where.building==='shed'?shedRopeTarget:spot(0,...PENS.Bimo.door));
    }
  }
  if (!('OP-09' in d)) return step('Check the ground', 'Follow the unmarked road past the station.', spot(0, 32, 33.5));
  if (!('OP-10' in d)) return where.map === 2 ? step('Look closer', 'Examine something here.', { map: 2, room: -1, nearest: true }) : step('Find a way down', 'There are buildings below. Get closer.', { map: 2, room: -1 });
  if (!('OP-11' in d)) return f.sighted ? step('Someone is there', 'Go and speak to him.', { map: 2, room: -1, figure: true }) : step('Keep moving', 'Walk the streets. Stay alert.', { map: 2, room: -1, figure: true });
  if (!('OP-12' in d)) {
    const out = S.msgs.filter(m => m.dir === 'out' && m.type !== 'reply' && m.type !== 'station');
    if (out.some(m => m.state === 'Transmitting')) return step('Sending report', 'Wait for the relay.');
    if (out.some(m => ['Queued', 'Draft', 'Failed'].includes(m.state))) return step('Transmit the report', 'Send it from the control room terminal.', TERMINAL);
    return step('Report what you saw', 'File a field report at the control room terminal.', TERMINAL);
  }
  return step('Report received', 'The south trail leads on, toward Silvan.', spot(0, -21, 33.5));
}

// Assignment selection changes the visible route, never the chronological story.
export function assignmentEntries(S, where = S.player || {}) {
  return assignmentModel(S, where, currentGuide(S, where));
}
export function selectAssignment(S, id, where = S.player || {}) {
  return selectAssignmentModel(S, id, where, currentGuide(S, where));
}
export function guide(S, where = S.player || {}) {
  let current=currentGuide(S,where);
  if(S.flags.chapterOne&&where.map!==0&&cityReached(S,where)&&!cityMissionReady(S)&&current.target?.map===0){
    current={...current,text:'Return to the station. '+current.text};
  }
  return S.flags.chapterOne?selectedGuide(S,where,current):current;
}

// tools appear when the story reaches them; nothing is on screen at the drop
export function unlocks(S) {
  const d = S.done, f=S.flags, chapter=!!f.chapterOne;
  // Physical tool discoveries and witnessed companion meetings are the
  // Chapter 1 authority; a stale numbered achievement row is not a lock.
  return {
    compass: chapter?!!(f.stationReport||cityReached(S)):'OP-02' in d,
    log: chapter?!!(f.bimoScoutDemo||f.shuMet||cityReached(S)):'OP-04' in d,
    assignments: chapter,
    bag: !!f.gotSupply,
    map: chapter?!!f.mapSeen:!!f.mapSeen&&'OP-07' in d,
    sneak: chapter?!!f.mapSeen:'OP-08' in d,
    scout: !!S.bimoExp || ((chapter?!!f.mapSeen:'OP-08' in d) && S.companion === 'Bimo'),
  };
}

// a question exists only once something has raised it. m3–m5 have nothing in act one.
export function openQuestions(S) {
  const q = [];
  if ('OP-01' in S.done) q.push('m1');
  if (S.notes.some(n => n.location === 'city')) q.push('m2');
  if (observedIslandScale(S)) q.push('m6');
  return q;
}
