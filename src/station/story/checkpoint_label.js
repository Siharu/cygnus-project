// Read-only checkpoint presentation shared by both save menus. A saved
// position is an already visited place; never resolve an undiscovered target.
import {currentGuide,saveObjective} from './guide.js';
import {OBJECTIVES} from './content.js';
const regions=['Relay station','Silvan forest','City','Cliff overlook','Meadow','Rain Road','Embankment','Base','Deepwood'];
const stationRooms=['Control room · floor 1','Equipment room · floor 2','Briefing office · floor 3'];
const stationBuildings={cottage:'Operator cottage',depot:'Maintenance depot',shed:'Utility shed',wtch:'Watchtower',wtower:'Water tower',ruin:'Collapsed building',booth:'Checkpoint booth'};
export const checkpointName = key => key==='auto'?'Autosave':key==='backup'?'Previous autosave':'Slot '+key.slice(4);
export function checkpointSummary(st){
 const p=st.player||{},region=regions[p.map]||({10:'Overgrown Village',12:'Low Water',13:'The Listening Field',14:'Outer deck',15:'Crew quarters',18:'Officers’ deck',19:'Bridge',20:'Radar roof',21:'Machinery deck',22:'Cargo holds',23:'Hold catwalk',16:'East Siding',17:'Uncharted island',26:'Lantern Reef'})[p.map]||'Field location';
 let location=region;
 if(p.map===0&&p.room>=0){
  const room=stationRooms[p.room]||stationBuildings[p.building]||'Interior';
  location+=' · '+room;
 }else if(p.room>=0)location+=' · Interior';
 const guide=st.flags?.chapterOne?currentGuide(st,p):null;
 const objective=guide?.title||saveObjective(st,OBJECTIVES);
 const progress=guide?.count?.length===2?' · '+guide.count[0]+'/'+guide.count[1]:'';
 const elapsed=Math.max(0,Math.floor(st.play||0));
 const mins=Math.floor(elapsed/60),time=mins+'m '+String(elapsed%60).padStart(2,'0')+'s played';
 const date=new Date(st.savedAt),stamp=Number.isFinite(date.getTime())?date.toLocaleString():'Save time unknown';
 return {location,objective:objective+progress,time,stamp};
}
