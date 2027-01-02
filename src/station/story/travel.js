import {BACKROOM_MAP,BACKROOM_PARENT} from '../backrooms_layout.js';
import {SHIP_PASSAGES,SHIP_RETURN} from '../drift/decks.js';
import {cityMissionReady} from './chapter.js';
import {cliffRopeState} from './cliff_rope.js';
import {cityInteriorDoor,isCityInterior} from '../city_interiors.js';
import {CITY_COLLAPSE} from '../city_underground.js';
import { baseDoorPosition,isBaseInterior } from '../base_interiors_layout.js';
import { villageDoorPosition, isVillageInterior } from '../village_interiors.js';
import { VILLAGE_SPAWN } from '../village_layout.js';
// Chapter gates are for a player choosing a road, never for loading a saved area.
// The physical section graph is a set of branches leading back to WNCORE.
const RETURN_TOWARD_STATION = {1:4,2:3,3:0,4:0,5:1,6:0,7:6,8:1,9:8,10:5,12:6,13:12,16:2,17:14,26:17,...SHIP_RETURN};

export function travelBlock(state, from, to, loading = false, sandbox = false) {
  if(from===BACKROOM_MAP)return 'There is no way out here.';
  if(to===BACKROOM_MAP)return from===BACKROOM_PARENT?undefined:'I cannot find that passage.';
  if (sandbox || loading) return;
  const f = state.flags;
  const passages={...SHIP_PASSAGES,16:[2],17:[14,26],26:[17]};
  if ((passages[to]&&!passages[to].includes(from))||(passages[from]&&!passages[from].includes(to))) return 'I need to go back the way I came.';
  if(to===26&&(!f.cityCall||(f.chase&&!f.escaped)))return 'I should report to HQ before diving.';
  if (from===2&&(to===14||to===16)&&(!f.cityCall||(f.chase&&!f.escaped))) return 'I should go back to HQ first.';
  if (to===10 && from!==5) return "I need to take the lane from the wet road.";
  if (to===12 && from===6 && !f.cityCall) return 'I should get my report about the city back to HQ first.';
  if ((to===12&&from!==6&&from!==13)||(to===13&&from!==12)) return 'I need to reach the slipway first.';
  if (from===3 && to===2 && !cliffRopeState(state,{map:3}).installed) return 'I need a rope to get down safely.';
  if (f.chapterOne && f.escaped && !f.cityCall && to !== RETURN_TOWARD_STATION[from] && to !== 0)
    return 'I need to send that report to HQ.';
  if (from !== 0 || to === 0) return;
  // Semantic completion wins over stale objective-cache rows in old saves.
  if(f.chapterOne&&cityMissionReady(state))return;
  if (f.chapterOne && (!f.relayChecked || (f.chapterExpanded&&!f.survey))) return 'I need to finish the station assignment first.';
  if (to === 6) return; // optional embankment walk, no survey map needed
  if (!('OP-07' in state.done)) return 'Not yet. The station needs me first.';
  if (!state.companion && !f.chapterOne) return 'Choose a companion before leaving.';
  if (!('OP-08' in state.done)) return 'Check the station map before leaving. It is in the briefing office.';
}

// Returning from the far side of a section must not put the player at its
// original entry point. Keep the same edge the player actually crossed.
export function entersFarSide(from, to) {
  return (from === 5 && to === 1) || (from === 1 && to === 4) || (from === 7 && to === 6) || (from === 10 && to === 5);
}

export function stationReturnGate(from, {overlook, meadow, embankment}) {
  return from === 2 || from === 3 ? overlook : from === 6 ? embankment : meadow;
}

// Station buildings all reuse the same interior coordinate origin; never guess
// an unidentified legacy room from local player coordinates.
export const STATION_BUILDINGS=Object.freeze({
  shed:'Utility shed',depot:'Maintenance depot',wtower:'Water tower',wtch:'Watchtower',
  booth:'Checkpoint booth',cottage:'Operator cottage',ruin:'Collapsed building'
});
export function isStationBuilding(id){return typeof id==='string'&&Object.hasOwn(STATION_BUILDINGS,id);}
export function checkpointPlayerPosition(a){
  const out={map:a.map,x:a.x,z:a.z,room:a.room};
  if(a.room===9&&((a.map===0&&isStationBuilding(a.building))||
    (a.map===7&&isBaseInterior(a.building))||
    (a.map===10&&isVillageInterior(a.building))||
    (a.map===2&&(a.building==='city_underground'||isCityInterior(a.building)))))out.building=a.building;
  return out;
}
export function stationRestorePlan(q,loadedMap){
  if(q.map!==0||loadedMap!==0)return null;
  const position={x:q.x,z:q.z};
  if(q.room===undefined||q.room===-1)return {kind:'exterior',position};
  if(Number.isInteger(q.room)&&q.room>=0&&q.room<=2)return {kind:'relay',room:q.room,position,label:'Relay station, floor '+(q.room+1)};
  if(q.room===9&&isStationBuilding(q.building))return {kind:'building',room:9,id:q.building,position,label:STATION_BUILDINGS[q.building]};
  return {kind:'legacy',message:'This older checkpoint does not identify its room. Restored at the relay station entrance; progress retained.'};
}
// Use the active room's real bounds and colliders (same validator as movement).
// A stale/blocked saved point uses the entrance spawn, never another building.
// Last resort: a small deterministic search centered on that authored spawn.
export function safeStationRestorePosition(saved,spawn,clear){
  const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&clear(p.x,p.z);
  if(valid(saved))return {x:saved.x,z:saved.z,relocated:false};
  if(valid(spawn))return {x:spawn.x,z:spawn.z,relocated:true};
  if(!spawn||!Number.isFinite(spawn.x)||!Number.isFinite(spawn.z))return null;
  for(let i=1;i<=24;i++){
    const d=i*.25,n=Math.max(16,Math.ceil(2*Math.PI*d/.25));
    for(let j=0;j<n;j++){
      const angle=j*2*Math.PI/n,p={x:spawn.x+d*Math.cos(angle),z:spawn.z+d*Math.sin(angle)};
      if(valid(p))return {...p,relocated:true};
    }
  }
  return null;
}
// Keep relocated checkpoints inert until the player actually leaves their
// resume position/room, avoiding discovery from the loader's own movement.
export function resumeRelocationActive(anchor,a){
  return !!anchor&&anchor.map===a.map&&anchor.room===a.room&&(anchor.building??null)===(a.building??null)&&Math.hypot(a.x-anchor.x,a.z-anchor.z)<.5;
}

// Undefined means the saved section did not load. Null deliberately keeps the
// Overlook rope spawn. Otherwise indoor saves resume at their real exit.
export function savedWorldPosition(q, loadedMap, {stationExit, cabinEntrance}) {
  if (loadedMap !== q.map) return undefined;
  if (q.map === 3) return null;
  if (q.room >= 0 && q.map === 5) return {x:cabinEntrance.x+.48,z:cabinEntrance.z};
  if (q.room >= 0 && q.map === 0) return {x:stationExit.x,z:stationExit.z};
  if(q.room>=0&&q.map===2)return cityInteriorDoor(q.building)||CITY_COLLAPSE.returnAt;
  if (q.room >= 0 && q.map === 7) return baseDoorPosition(q.building) || {x:6000,z:6020}; // legacy/invalid indoor save never strands at the shared room coordinate
  if (q.room >= 0 && q.map === 10) return villageDoorPosition(q.building) || {x:VILLAGE_SPAWN.x,z:VILLAGE_SPAWN.z};
  return {x:q.x,z:q.z};
}
