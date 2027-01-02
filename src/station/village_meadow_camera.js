// A low scenic camera for the flower field. Uses the canonical world-space
// sunrise direction, never forces game time, and does not reveal an encounter.
import {VILLAGE_ORIGIN,VILLAGE_ROSE_MEADOW} from './village_layout.js';
const DIRECTION=Object.freeze([.976,-.197]);
export function inVillageFlowerVista(player,active=false){
 if(!Number.isFinite(player?.x)||!Number.isFinite(player?.z))return false;
 const m=VILLAGE_ROSE_MEADOW,u=(player.x-VILLAGE_ORIGIN-m.x)/m.rx,v=(player.z-VILLAGE_ORIGIN-m.z)/m.rz;
 const threshold=active?.99:.80;
 return u*u+v*v<=threshold*threshold;
}
export function villageFlowerCameraPose(player,elev=()=>0){
 const [dx,dz]=DIRECTION, len=Math.hypot(dx,dz),x=dx/len,z=dz/len;
 const back=7.4, ahead=18, floor=elev(player.x,player.z);
 const cx=player.x-x*back,cz=player.z-z*back;
 return {position:[cx,Math.max(floor,elev(cx,cz))+2.85,cz],
  target:[player.x+x*ahead,floor+1.52,player.z+z*ahead],
  azimuth:Math.atan2(-x,-z)};
}
// The encounter director, not camera location, owns combat framing. No
// actual boss trigger is introduced here. Stay iso through the entire fight.
export function resolveMeadowVista(player,active=false,phase='peaceful'){
 return phase==='combat'?false:inVillageFlowerVista(player,active);
}
