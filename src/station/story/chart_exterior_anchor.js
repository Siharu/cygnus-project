// The overhead chart depicts exterior geography, not the shared room-space
// coordinates. Anchor an indoor player to the actual door/return route, with
// the "indoors" marker raised; never relocate a player to Station by default.
export function chartExteriorAnchor({map,room,building,door,stationDoor}={}){
 if(!Number.isInteger(map)||!Number.isFinite(room)||room<0)return null;
 const p=door||(map===0&&room>=0&&room<=2?stationDoor:null);
 return p&&Number.isFinite(p.x)&&Number.isFinite(p.z)?{map,x:p.x,z:p.z,indoors:true}:null;
}
