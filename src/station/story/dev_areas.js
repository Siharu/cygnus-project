// Developer-only area catalog. This is deliberately separate from the field
// chart, compass and journal: it must never disclose an optional path there.
// No coordinates are embedded here; the world's existing builders own their
// entrances, spawns, room geometry, and collision.
import { HUB } from '../interiors_hub_layout.js';
import { CITY_INTERIOR_DOORS } from '../city_interiors.js';
import { CITY_UNDERGROUND_ID } from '../city_underground.js';
import { BASE_DOOR_APPROACHES } from '../base_interiors_layout.js';
import { VILLAGE_INTERIOR_IDS } from '../village_interiors.js';
import { SECRET_MAP } from '../secret_access.js';
const area=(id,label,map,extra={})=>Object.freeze({id,label,map,...extra});
export const DEV_AREA_GROUPS=Object.freeze([
 Object.freeze({label:'Exterior areas',areas:Object.freeze([
  area('0','Relay Station',0),
  area('1','Silvan',1),
  area('2','Ruined City',2),
  area('3','Overlook',3),
  area('4','Meadow',4),
  area('5','Wet Road',5),
  area('6','Embankment',6),
  area('7','Military Base',7),
  area('8','Deepwood',8),
  area('10','Overgrown Village',10),
  area('12','Low Water',12),
  area('13','Listening Field (Chapter 1 checkpoint)',13),
  area('14','Outer deck',14),area('15','Crew quarters',15),area('16','East Siding',16),area('17','Uncharted island',17),area('18','Officers’ deck',18),area('19','Bridge',19),area('20','Radar roof',20),area('21','Machinery deck',21),area('22','Cargo holds',22),area('23','Hold catwalk',23),area('26','Lantern Reef',26),
 ])}),
 Object.freeze({label:'Relay Station interiors',areas:Object.freeze([
  area('relay-control','Control room',0,{room:0}),
  area('relay-equipment','Equipment room',0,{room:1}),
  area('relay-briefing','Briefing office',0,{room:2}),
  ...['cottage','shed','depot','wtower','wtch','booth','ruin'].map(id=>area(id,HUB.ROOMS[id].name,0,{room:9,building:id})),
 ])}),
 Object.freeze({label:'Other interiors',areas:Object.freeze([
  area('rain_cabin',HUB.ROOMS.rain_cabin.name,5,{room:9,building:'rain_cabin'}),
  ...Object.keys(CITY_INTERIOR_DOORS).map(id=>area(id,HUB.ROOMS[id].name,2,{room:9,building:id})),
  area(CITY_UNDERGROUND_ID,'Underground cave',2,{room:9,building:CITY_UNDERGROUND_ID}),
  ...Object.keys(BASE_DOOR_APPROACHES).map(id=>area(id,HUB.ROOMS[id].name,7,{room:9,building:id})),
  ...VILLAGE_INTERIOR_IDS.map(id=>area(id,HUB.ROOMS[id].name,10,{room:9,building:id})),
 ])}),
 Object.freeze({label:'Spoiler test',areas:Object.freeze([
  area('optional-encounter','Optional encounter test (spoiler)',SECRET_MAP,{spoiler:true}),
 ])}),
]);
const byId=new Map(DEV_AREA_GROUPS.flatMap(g=>g.areas.map(a=>[a.id,a])));
export function devAreaById(id){return byId.get(String(id))??null;}

// Orchestrate a jump with production transitions. Each stage is checked
// after it completes, and never opens a room on a failed/wrong parent map.
// The host callbacks must await actual completion (busy false), not merely
// call a timed transition. This module cannot write story flags or saves.
export function createDevAreaNavigator(api){
 let pending=false;
 const fail=reason=>({ok:false,reason});
 const state=()=>api.getState();
 const permission=s=>s?.started===true&&s?.dev===true;
 const ready=s=>permission(s)&&!s.busy;
 const exterior=s=>s.room===-1;
 return async function jump(id){
  const target=devAreaById(id);
  if(!target)return fail('Unknown developer destination.');
  if(pending||!ready(state()))return fail('Developer navigation is not ready.');
  pending=true;
  try{
   await api.closeMenu?.();
   if(!ready(state()))return fail('Developer navigation was cancelled.');
   // Latch the debug session before the very first transition. This prevents
   // an accidental normal autosave if a dev jump partially succeeds then fails.
   await api.beginSession?.();
   if(!ready(state()))return fail('Developer navigation was cancelled.');
   if(!exterior(state())){
    await api.leaveInterior();
    if(!ready(state())||!exterior(state()))return fail('Could not leave the current interior.');
   }
   if(state().map!==target.map||target.room===undefined){
    await api.travel(target.map,{developer:true});
    if(!ready(state())||state().map!==target.map||!exterior(state()))return fail('Could not load the destination area.');
   }
   if(target.room!==undefined){
    if(target.room===9)await api.enterBuilding(target.building);
    else await api.enterRelayRoom(target.room);
    const s=state();
    if(!ready(s)||s.map!==target.map||s.room!==target.room||(target.room===9&&s.building!==target.building))
     return fail('Could not load the destination interior.');
   }
   return {ok:true,target};
  }catch(e){return fail(e?.message||'Developer destination failed to load.');}
  finally{pending=false;}
 };
}
