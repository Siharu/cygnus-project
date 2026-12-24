// Experimental optional encounter. Not a published chart region or a story objective.
export const SECRET_MAP = 9;
export const SECRET_PARENT = 8;
export const SECRET_BOUNDS = Object.freeze({x0:7970,x1:8030,z0:7970,z1:8031});
export const SECRET_SPAWN = Object.freeze({x:8000,z:8027});
export const SECRET_ENTRY_RANGE=1.35;
export const SECRET_EXIT = Object.freeze({x:8000,z:8030});
export const SECRET_DEFEATED = 'optionalFieldEncounterResolved';
export const SECRET_VISITED = 'optionalFieldEncounterVisited';

export function secretEdgeAllowed(from,to,position,entrance,{restoring=false}={}){
 if(from!==SECRET_MAP&&to!==SECRET_MAP)return true;
 if(restoring)return true;
 if(!position||!Number.isFinite(position.x)||!Number.isFinite(position.z))return false;
 const target=to===SECRET_MAP&&from===SECRET_PARENT?entrance:
              from===SECRET_MAP&&to===SECRET_PARENT?SECRET_EXIT:null;
 return !!target&&Math.hypot(position.x-target.x,position.z-target.z)<(to===SECRET_MAP?SECRET_ENTRY_RANGE:3);
}

export function secretResumePosition(q,defeated=false){
 // A submitted save cannot revive half an attack or strand Drifter inside a
 // hazard. The optional encounter starts from the safe corridor on reload.
 if(!q||q.map!==SECRET_MAP)return null;
 if(!defeated||!Number.isFinite(q.x)||!Number.isFinite(q.z)||
    q.x<SECRET_BOUNDS.x0||q.x>SECRET_BOUNDS.x1||
    q.z<SECRET_BOUNDS.z0||q.z>SECRET_BOUNDS.z1)return {...SECRET_SPAWN};
 return {x:q.x,z:q.z};
}

// Resolve entrance and return against the same finished collision routine that
// moves the Drifter in the parent map; no collision override or magic tunnel.
// Prefer the authored end of the narrow trail and only use a nearby point if
// its entire final approach is similarly clear.
export function locateSecretPassage(col,{intended,from}){
 if(typeof col!=='function'||!Number.isFinite(intended?.x)||!Number.isFinite(intended?.z)||!Number.isFinite(from?.x)||!Number.isFinite(from?.z))return null;
 const clear=(x,z)=>{const p={x,z};col(p,.4);return Math.hypot(p.x-x,p.z-z)<.045;};
 const pathClear=(a,b)=>{
   const n=Math.max(1,Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/.22));
   for(let i=0;i<=n;i++){const t=i/n;if(!clear(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t))return false;}
   return true;
 };
 const candidates=[{...intended}];
 for(let r=.35;r<=1.401;r+=.35)for(let i=0;i<12;i++)candidates.push({x:intended.x+r*Math.cos(i*Math.PI/6),z:intended.z+r*Math.sin(i*Math.PI/6)});
 for(const gate of candidates){
   const vx=from.x-gate.x,vz=from.z-gate.z,len=Math.hypot(vx,vz)||1;
   const returnAt={x:gate.x+vx/len*2.0,z:gate.z+vz/len*2.0};
   if(pathClear(from,gate)&&pathClear(gate,returnAt))return {gate,returnAt};
 }
 return null;
}
