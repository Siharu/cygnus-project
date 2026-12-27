// Cliff access is a persistent quest item, not consumable bag inventory.
// A pre-existing city visit means a working rope was already used in old saves.
export function cityReached(S,where=S.player){
 const f=S.flags,p=S.places?.city;
 return !!(where?.map===2||S.player?.map===2||f.cityVisited||f.cityRecorded||f.sighted||f.encounter||f.escaped||f.cityCall||['visited','verified'].includes(p?.state));
}
export function cliffRopeState(S,where=S.player,sandbox=S.developerSandbox===true){
 const f=S.flags;
 // A rope is a physical prerequisite on every normal first visit, including
 // saves from before the Chapter 1 flag existed. A real prior descent and
 // explicit developer testing still retain a safe return path.
 const installed=sandbox||!!f.cliffRopeTied||cityReached(S,where);
 return {installed,carried:!!f.cliffRopeCarried&&!installed,planned:!!f.cliffDescentPlanned,
   known:!!f.cliffRopeSeen,raised:installed&&!!f.escaped&&!f.cityCall};
}
export const cliffAnchorTarget={map:3,room:-1,cliffRope:true};
export const shedRopeTarget={map:0,room:9,building:'shed',prop:'Climbing rope'};

export function useCliffAnchor(story,where,sandbox=false){
 if(where?.map!==3||where.room>=0)return null;
 const r=cliffRopeState(story.S,where,sandbox);
 if(r.installed)return 'climb';
 if(!r.planned){story.flag('cliffDescentPlanned');if(r.carried&&story.S.flags.chapterExpanded){story.flag('cliffRopeTied');return 'tied';}return r.known?'plan-known':'plan-search';}
 if(r.carried){story.flag('cliffRopeTied');return 'tied';}
 return 'need-rope';
}
export function useShedRope(story,where,takeEarly=false,sandbox=false){
 if(where?.map!==0||where.building!=='shed')return null;
 const r=cliffRopeState(story.S,where,sandbox);
 if(r.installed||r.carried)return 'unavailable';
 story.flag('cliffRopeSeen');
 if(!r.planned&&!(story.S.flags.chapterExpanded&&r.known&&takeEarly))return 'seen';
 story.flag('cliffRopeCarried');return 'collected';
}
