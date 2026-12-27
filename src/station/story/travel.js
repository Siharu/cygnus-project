import {cityMissionReady} from './chapter.js';
import {cliffRopeState} from './cliff_rope.js';
import {cityInteriorDoor} from '../city_interiors.js';
import {CITY_COLLAPSE} from '../city_underground.js';
import { baseDoorPosition } from '../base_interiors_layout.js';
// Chapter gates are for a player choosing a road, never for loading a saved area.
// The physical section graph is a set of branches leading back to WNCORE.
const RETURN_TOWARD_STATION = {1:4,2:3,3:0,4:0,5:1,6:0,7:6,8:1,9:8};

export function travelBlock(state, from, to, loading = false, sandbox = false) {
  if (sandbox || loading) return;
  const f = state.flags;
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
  return (from === 5 && to === 1) || (from === 1 && to === 4) || (from === 7 && to === 6);
}

export function stationReturnGate(from, {overlook, meadow, embankment}) {
  return from === 2 || from === 3 ? overlook : from === 6 ? embankment : meadow;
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
  return {x:q.x,z:q.z};
}
