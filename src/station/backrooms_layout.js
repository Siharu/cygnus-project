// The maintenance hatch is a physical one-way scene edge. Map 27 is
// intentionally absent from REGION_IDS, all public charts and save migration.
export const BACKROOM_MAP=27;
export const BACKROOM_PARENT=22;
export const BACKROOM_ORIGIN=28000;
export const BACKROOM_HATCH=Object.freeze({x:23035.7,z:22993.75});
export const BACKROOM_SPAWN=Object.freeze({x:BACKROOM_ORIGIN+3.3,z:BACKROOM_ORIGIN+3.3});
export const BACKROOM_ENTRY_RANGE=1.35;
export const BACKROOM_CELL=6.6;
export const BACKROOM_CHUNK=4;
export const BACKROOM_RADIUS=1;
const B=BACKROOM_CELL,W=.19;
export const hash=(x,z,s=0)=>{
 let h=Math.imul(x|0,374761393)+Math.imul(z|0,668265263)+Math.imul(s|0,1274126177);
 h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;
};
export const backroomCell=(v)=>Math.floor((v-BACKROOM_ORIGIN)/B);
export const backroomChunk=v=>Math.floor(backroomCell(v)/BACKROOM_CHUNK);
export const key=(x,z)=>x+':'+z;
export function backroomEdgeAllowed(from,to,p){
 if(from===BACKROOM_MAP)return false;
 if(to!==BACKROOM_MAP)return true;
 return from===BACKROOM_PARENT&&Number.isFinite(p?.x)&&Number.isFinite(p?.z)&&Math.hypot(p.x-BACKROOM_HATCH.x,p.z-BACKROOM_HATCH.z)<BACKROOM_ENTRY_RANGE;
}
export const backroomSaveAllowed=(map)=>map!==BACKROOM_MAP;
// A coordinate-hashed infinite lattice of four-by-four mini-mazes. Each cell
// has a parent toward its macroblock's anchor (a connected tree), and every
// adjacent pair of macroblocks shares a bridge. Extra openings create loops.
// Generation is stateless: no history, exits, finite map edge or random seam.
function parent(x,z){
 const i=((x%4)+4)%4,j=((z%4)+4)%4;
 if(!i&&!j)return null;
 return i&&(!j||hash(x,z,19)>.5)?[x-1,z]:[x,z-1];
}
export function openEdge(x,z,axis){
 // Canonical edge: axis=0 west/east at x+1; axis=1 north/south at z+1.
 const u=x+(axis===0?1:0),v=z+(axis===1?1:0);
 if((axis===0?Math.floor(x/4)!==Math.floor(u/4):Math.floor(z/4)!==Math.floor(v/4))){
  const mx=Math.floor(x/4),mz=Math.floor(z/4),slot=Math.floor(hash(mx,mz,axis+101)*4);
  return ((axis===0?z:x)%4+4)%4===slot||hash(x,z,axis+39)>.91;
 }
 const a=parent(x,z),b=parent(u,v);
 return !!(a&&a[0]===u&&a[1]===v||b&&b[0]===x&&b[1]===z||hash(x,z,axis+29)>.74);
}
export function edgeWalls(x,z,axis){
 const c=axis===0?(x+1)*B:(z+1)*B,base=(axis===0?z:x)*B;
 const span=(lo,hi)=>axis===0?{x:c,z:base+(lo+hi)/2,rx:W/2,rz:(hi-lo)/2}:{x:base+(lo+hi)/2,z:c,rx:(hi-lo)/2,rz:W/2};
 if(!openEdge(x,z,axis))return [span(0,B)];
 const rand=hash(x,z,axis+81);
 if(rand>.77)return []; // a rare full-width connection between rooms
 const gap=1.9+hash(x,z,axis+5)*.7,left=(B-gap)*(.22+.56*rand);
 return [span(0,left),span(left+gap,B)];
}
export function wallsAtCell(x,z){
 // Wall identity is shared by adjacent cells and both generator and collider.
 return [...edgeWalls(x-1,z,0),...edgeWalls(x,z,0),...edgeWalls(x,z-1,1),...edgeWalls(x,z,1)];
}
export function backroomCollide(p,r=.4){
 if(!Number.isFinite(p.x)||!Number.isFinite(p.z))return Object.assign(p,BACKROOM_SPAWN);
 let x=p.x-BACKROOM_ORIGIN,z=p.z-BACKROOM_ORIGIN;
 const cx=Math.floor(x/B),cz=Math.floor(z/B);
 for(let n=0;n<5;n++){
  let moved=false;
  for(let i=cx-1;i<=cx+1;i++)for(let j=cz-1;j<=cz+1;j++)for(const w of [...edgeWalls(i,j,0),...edgeWalls(i,j,1)]){
   const dx=x-w.x,dz=z-w.z,X=w.rx+r-Math.abs(dx),Z=w.rz+r-Math.abs(dz);
   if(X>1e-7&&Z>1e-7){if(X<Z)x+=Math.sign(dx||1)*X;else z+=Math.sign(dz||1)*Z;moved=true}
  }
  if(!moved)break;
 }
 return Object.assign(p,{x:x+BACKROOM_ORIGIN,z:z+BACKROOM_ORIGIN});
}
export function visibleBackroomChunks(x,z,r=BACKROOM_RADIUS){
 const cx=backroomChunk(x),cz=backroomChunk(z),out=[];
 for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++)out.push([cx+i,cz+j]);
 return out;
}
