import {initialMealStatus} from './companion_meals.js';
import {cityMissionReady} from './chapter.js';
import {cliffRopeState,cityReached} from './cliff_rope.js';
import {DW_X,DW_Z,DW_LANDMARKS} from '../deepwood_layout.js';
// Assignment tracking is separate from progression: these entries describe
// known work and select navigable guides; selecting one never grants access,
// completes an objective, creates a report, or reveals an undiscovered place.
const spot = (x,z,room=-1) => ({map:0,room,x,z});
const COTTAGE = spot(16.65,1.85);
const RECORDS = spot(-3.45,-.65,0);
const SILVAN_ROUTE = {map:1,room:-1}, WEST_BARRIER={...spot(-32,16.4),barrierSide:'west'}, EAST_BARRIER={...spot(34,16.4),barrierSide:'east'};
const step = (title,text,target=null,count=null) => ({title,text,target,count});

const row = (id,title,text,status,next,trackable=true) => ({
  id,title,text,summary:text,status,next:next?.title && next.title!==title ? next.title+' · '+next.text : next?.text || '',target:next?.target || null,
  trackable:trackable && status!=='completed' && status!=='pending', guide:next
});

export function observedIslandScale(S){
  const f=S.flags;
  return !!((Array.isArray(f.deepwoodThoughtParts)&&f.deepwoodThoughtParts.includes('vista')) ||
    f.deepwoodThoughtStage>=1 ||
    S.notes?.some(n=>n.id==='deepwood-vista'||n.id?.startsWith('deepwood-vista-')));
}
function needsUrgentRoute(S,where) {
  const f=S.flags;
  // A pinned optional destination cannot divert someone during the pursuit or
  // reveal an escape route before the story makes it available.
  const localPending=f.cityCall&&!f.signalTraced&&S.msgs?.some(m=>m.id==='erina'||m.id==='erina_where');
  return !!((cityReached(S,where)&&!cityMissionReady(S)) || f.encounter&&!f.escaped || f.escaped&&!f.cityCall || localPending || (where.map===2&&f.sighted&&!f.encounter));
}

function build(S,where,current) {
  const f=S.flags,d=S.done, msgs=S.msgs || [];
  if(!f.chapterOne) return [];
  const rows=[
    row('current','Follow the story','The next step in the current situation. Tracking follows progress automatically.','active',current)
  ];
  // Drifter 010's commissioning faction and HQ's relay request are different
  // responsibilities. A filed Chapter 1 report does not finish an island survey.
  const cityFiled=!!f.cityCall, perimeterDone=!!f.survey;
  const routeCaution=S.notes?.some(n=>n.id==='survey-city-route-caution');
  const v=DW_LANDMARKS.vista;
  // Do not pretend an independent commission has its own marker while the
  // initial handover blocks it. Once mapped routes are available, tracking the
  // commission can deliberately select a real field-survey destination.
  const mapped=f.relayChecked&&f.mapSeen&&'OP-08' in d;
  const knownVista=mapped&&observedIslandScale(S);
  const surveyGuide=knownVista
    ? step('Revisit the stone forest','Compare geographic observations at the known vista.',{map:8,room:-1,x:DW_X+v.x,z:DW_Z+v.z})
    : mapped&&(where.map===0||where.map===4)
      ? step('Island field survey','Optional fieldwork: follow the known south trail through the meadow to Silvan.',SILVAN_ROUTE)
      : step('Island field survey',mapped?(where.map===1?'Survey area reached. Observe and document terrain, routes and hazards in Silvan.':'Observe and document terrain, routes and hazards in the current area.'):'Complete the station handover and immediate duties before starting independent fieldwork.');
  rows.push(row('island-survey','Island resettlement survey',
    'Original assignment · Logbook Drifters sent 010 to survey the island’s present conditions, geography, routes and hazards to assess whether survivors could be relocated safely. '+
    (cityFiled?'A field report has been filed. '+(routeCaution?'Investigated city avenue: not recommended pending further assessment. ':'')+'Island-wide assessment remains incomplete; safety is not established.':
      perimeterDone?'Initial station observations reported. The survey must continue beyond the station.':
      'Meet the four relay operators for handover, then collect field observations. No safety determination has been made.'),
    'active',surveyGuide,!!surveyGuide.target));
  if(f.arrived || 'OP-00' in d || Object.values(f.searched||{}).some(Boolean)){
    const reported=!!f.stationReport;
    rows.push(row('handover','Relay station handover',
      reported?'No operators were found in the initial cottage/tower search; the absence was reported to WNCORE. Handover never took place.':
        'The four relay operators were expected to meet 010. Check the station and cottage, and report the situation.',
      reported?'completed':'active',reported?step('Handover reported','No handover was received.'):step('Follow current lead','Check the tower and cottage, then report the absent handover to WNCORE.'),false));
  }
  if(f.stationReport){
    rows.push(row('station-search','Missing operators · station search',
      perimeterDone?'Station structures and perimeter searched; findings reported. The operators’ whereabouts remain unknown.':
        'WNCORE requested a search of the surrounding buildings after the operators failed to greet 010.',
      perimeterDone?'completed':'active',perimeterDone?step('Search reported','Their whereabouts remain unresolved.'):step('Follow current lead','Inspect the remaining station structures and report observations.'),false));
  }
  if(perimeterDone){
    rows.push(row('relay','WNCORE · relay systems',
      f.relayChecked?'The equipment-room racks were checked. Keep the station operational during the investigation.':
        'WNCORE requested rack diagnostics and continued operation of the relay.',
      f.relayChecked?'completed':'active',f.relayChecked?step('Relay checked','Diagnostics recorded.'):step('Follow current lead','Check the relay racks in the equipment room.'),false));
  }
  if(f.mapSeen&&f.relayChecked){
    rows.push(row('ridge','Field survey · ridge',
      cityFiled?'Ridge and nearby terrain observations reported to WNCORE. This is one part of the wider island survey.':
        f.ridgeFootAccess?'Unmarked ridge approach used on foot. Group evacuation, vehicles and descent are not established.':f.beyond?'The ridge route has been reached. Verify observations and report back.':
          'Use the known route marked from the station to verify terrain and hazards on the ground.',
      cityFiled?'completed':'active',cityFiled?step('Field observations reported','This sector has a filed report.'):step('Follow current lead',f.beyond?'Verify field observations and report them.':'Reach the known ridge route and survey the terrain.'),false));
  }
  if(f.cliffDescentPlanned){
    const rope=cliffRopeState(S,where);
    rows.push(row('cliff-access','Field survey · cliff access',
      rope.installed?'Rope secured to the cliff anchor. The descent route is established.':rope.carried?'Climbing rope collected. Return to the cliff and secure it.':'Find suitable rope at the station before descending.',
      rope.installed?'completed':'active',rope.installed?step('Access established','Use the rope when needed.'):step('Follow current lead',rope.carried?'Secure the rope to the cliff anchor.':'Check the station for climbing equipment.'),false));
  }
  const received=msgs.find(m=>m.id==='erina'), reply=msgs.find(m=>m.id==='erina_where');
  if(received||reply){
    rows.push(row('local-signal','Local channel',
      f.signalTraced?'Signal discrepancy recorded. Its explanation remains unknown.':
        reply?.read?'An unexpected local-channel reply conflicts with the station search. Compare the available records and receiver.':
          'A local-channel contact is awaiting attention.',
      f.signalTraced?'completed':'active',f.signalTraced?step('Discrepancy recorded','Keep the record.'):step('Follow current lead',reply?.read?'Compare the available receiver and sign-in records.':'Read and respond to the local channel.'),false));
  }
  if(observedIslandScale(S)){
    const v=DW_LANDMARKS.vista;
    rows.push(row('scale-discrepancy','Island survey · scale discrepancy',
      'The terrain seen from the stone forest vista appears more extensive than the island seemed from the air. Compare known geographic observations; the cause and actual size remain unverified.',
      'active',step('Revisit the stone forest','Compare the island’s apparent extent against the known route and earlier observations.',{map:8,room:-1,x:DW_X+v.x,z:DW_Z+v.z})));
  }
  const meals=initialMealStatus(S);
  if(meals.eligible||meals.fed===2){
    const next=meals.pending[0];
    rows.push(row('companion-meal','Personal · feed Bimo and Shu',
      meals.fed===2?'Both have eaten.':meals.fed+' / 2 fed.',
      meals.fed===2?'completed':'available',next?step('Feed '+next,'Use the reserved ration.',{pal:next}):step('Companion meal','Both have eaten or Bimo is away.'),!!next&&where.map===0));
  }
  // Optional work appears only after the player has seen the place or has
  // legitimate access to the monitor. These targets work through markAt.
  if('OP-02' in d && (!f.forumRead || !f.archiveRead)){
    rows.push(row('records','Optional · station records',
      'Read the operator forum and review accessible archive records at the control-room monitor.',
      'available',step('Station records','Return to the forum and archive monitor in the control room.',RECORDS)));
  } else if('OP-02' in d && f.forumRead&&f.archiveRead){
    rows.push(row('records','Optional · station records','Operator forum and archive reviewed.','completed',step('Records reviewed','Optional reading done.')));
  }
  if(f.mapSeen && 'OP-08' in d){
    const barrier=where.map===0 && where.room===-1 && Number.isFinite(where.x)&&where.x>0?EAST_BARRIER:WEST_BARRIER;
    rows.push(row('barriers','Optional · route barriers',
      f.boulders?'A blocked route has been inspected and recorded.':'Inspect a boulder barrier shown on the station map and record the obstruction.',
      f.boulders?'completed':'available',f.boulders?step('Obstruction recorded','A route barrier is recorded.'):
        step('Inspect route barrier','Verify a mapped road obstruction in person.',barrier)));
  }
  if(f.searched?.cottage && f.stationReport){
    rows.push(row('cottage','Personal · revisit the cottage',
      'A known place to recover or gather your thoughts. This is not required to finish the investigation.',
      'available',step('Return to the cottage','Return to the operators’ cottage.',where.building==='cottage'?null:COTTAGE),where.building!=='cottage'));
  }
  const last={
    'island-survey':routeCaution?'City avenue: not recommended for survivor access.':observedIslandScale(S)?'Recorded the stone forest vista.':cityFiled?'Field report filed with WNCORE.':perimeterDone?'Station perimeter report filed.':f.stationReport?'Initial station report filed.':'',
    'handover':f.stationReport?'Initial absence reported.':'',
    'station-search':f.wtch?'Ranger tower binoculars examined.':f.wtower?'Water tower ladder examined.':f.shuMet?'Shu’s collar checked.':f.bimoOut?'Bimo located.':'',
    'relay':f.relayChecked?'Rack diagnostics performed.':'',
    'ridge':cityFiled?'Field report filed.':f.beyond?'Ridge reached.':'',
    'local-signal':f.signalTraced?'Signal discrepancy recorded.':f.receiverChecked?'Control-room receiver compared.':reply?.read?'Local reply read.':'',
    'scale-discrepancy':observedIslandScale(S)?'Vista observation recorded.':'',
    'records':f.archiveRead?'Archive reviewed.':f.forumRead?'Operator forum read.':'',
    'barriers':f.boulders?'Mapped obstruction verified.':'',
    'cottage':f.searched?.cottage?'Cottage kitchen inspected.':''
  };
  const summary={
    current:'Follow the next story lead automatically.',
    'island-survey':'Survey terrain, routes and hazards for the Logbook Drifters. Assess safe survivor relocation. '+(cityFiled?(routeCaution?'City avenue not recommended. ':'')+'Island-wide survey incomplete.':perimeterDone?'Station report filed.':'Initial handover pending.'),
    handover:f.stationReport?'Initial absence reported; handover did not occur.':'Check for the four relay technicians.',
    'station-search':perimeterDone?'Perimeter reported; crew still missing.':'Search the station grounds for the missing crew.',
    relay:f.relayChecked?'Diagnostics complete; maintain operation.':'Run rack diagnostics for WNCORE.',
    ridge:cityFiled?'Field report filed.':'Verify the ridge terrain and report observations.',
    'local-signal':f.signalTraced?'Discrepancy recorded; cause unknown.':'Investigate the local-channel contact.',
    'scale-discrepancy':'The island appears larger from the ground. Compare known observations.',
    records:'Review the accessible operator forum and archive.',
    barriers:'Verify a mapped road obstruction.',
    cottage:'A known place to recover or think.'
  };
  return rows.map(r=>({...r,summary:summary[r.id]||r.text,lastVerified:last[r.id]||''}));
}

function effective(rows,S,where){
  if(needsUrgentRoute(S,where)) return 'current';
  const chosen=rows.find(r=>r.id===S.flags.assignmentFocus&&r.trackable);
  return chosen?.id || 'current';
}

export function assignmentModel(S,where,current){
  const rows=build(S,where,current);
  const active=effective(rows,S,where);
  const urgent=needsUrgentRoute(S,where);
  return rows.map(({guide,...r})=>({...r,trackable:r.trackable&&(!urgent||r.id==='current'),tracked:r.id===active}));
}

export function selectAssignmentModel(S,id,where,current){
  if(!build(S,where,current).some(r=>r.id===id&&r.trackable) || needsUrgentRoute(S,where)&&id!=='current') return false;
  S.flags.assignmentFocus=id;
  return true;
}

export function selectedGuide(S,where,current){
  if(!S.flags.assignmentFocus||S.flags.assignmentFocus==='current'||needsUrgentRoute(S,where))return current;
  const rows=build(S,where,current);
  const chosen=rows.find(r=>r.id===effective(rows,S,where));
  return chosen?.id==='current'||!chosen||!chosen.guide ? current : {...chosen.guide,trackedAssignment:chosen.id};
}
