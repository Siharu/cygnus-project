// A local field-survey result, independent of the missing-shift story and
// of the cause of the island's geography. Only real interaction earns it.
export const EAST_ROAD={x:34,z:16.4};
export function isEastRoadInspection(q){
 if(q?.n!=='Road blockade'||!Number.isFinite(q.x)||!Number.isFinite(q.z))return false;
 // Authored contact remains at the obstruction; the usable marker is now on
 // clear asphalt. Legacy authored points can still be recognized.
 if(q.barrierSide!==undefined)return q.barrierSide==='east'&&Number.isFinite(q.contact?.x)&&Number.isFinite(q.contact?.z)&&
   Math.hypot(q.contact.x-EAST_ROAD.x,q.contact.z-EAST_ROAD.z)<.8&&
   Math.hypot(q.x-q.contact.x,q.z-q.contact.z)<=5.7;
 return Math.hypot(q.x-EAST_ROAD.x,q.z-EAST_ROAD.z)<.8;
}
export function verifyRidgeRoad(story,point,{map,room,dev}={}){
 const f=story.S.flags;
 if(dev||!f.chapterOne||map!==0||!Number.isFinite(room)||room>=0||!isEastRoadInspection(point)||f.ridgeRoadObserved)return false;
 story.flag('ridgeRoadObserved');
 story.record({id:'survey-ridge-road-obstruction',cat:'Field notes',title:'Resettlement · east road',text:'The paved continuation ends at piled rocks. No vehicle access verified here. The separate unmarked path remains to be checked on foot.',location:'block_e',source:'My own observation',status:'observed',threads:['m2']});
 return true;
}
export function ridgeRoadBlocked(state,from,to,sandbox=false){
 const f=state.flags;
 return !sandbox&&from===0&&to===3&&f.chapterOne&&f.chapterExpanded&&!f.ridgeRoadObserved&&!f.beyond&&!f.cityVisited&&!f.ridgeFootAccess;
}
export function verifyRidgeFootAccess(story,{from,to,walkedExit,dev}={}){
 const f=story.S.flags;
 if(dev||!f.chapterOne||from!==0||to!==3||!walkedExit||f.ridgeFootAccess)return false;
 story.flag('ridgeFootAccess');
 story.record({id:'survey-ridge-foot-access',cat:'Field notes',title:'Resettlement · ridge approach',text:'I used the unmarked path on foot from the station sector to the ridge. '+(f.ridgeRoadObserved?'The east road obstruction is recorded separately. ':'')+'Group evacuation, vehicle access and the descent are not established.',location:'overlook',source:'My own observation',status:'observed',threads:['m2']});
 return true;
}

export const CITY_ROAD_EDGE={x:0,z:797};
export function verifyCityRoadEdge(story,where){
 const f=story.S.flags;
 if(!f.chapterOne||f.cityRoadEdgeChecked||where?.map!==2||!Number.isFinite(where.room)||where.room>=0||where.dev||!Number.isFinite(where.x)||!Number.isFinite(where.z)||Math.hypot(where.x-CITY_ROAD_EDGE.x,where.z-CITY_ROAD_EDGE.z)>4)return false;
 story.flag('cityRoadEdgeChecked');
 story.record({id:'survey-city-road-edge',cat:'Field notes',title:'Resettlement · city approach on foot',text:'Paved road begins at the wooded approach. I reached this point on foot. The cliff route remains a retreat option, not a verified route for relocating a group. Conditions further into the city are unassessed.',location:'city',source:'My own observation',status:'observed',threads:['m2']});
 return true;
}
