// Approximate *unseen* thickness of legacy hand-painted geology, preserving
// the actual screen-space part anchors, height, width and lean from paintArt.
// Unlike a billboard this proxy consists of closed six-sided solids in world
// space. It is a shadow caster only: no alteration to art or collision.
//
// Coordinates are normalized to the sprite's height. The owner must use
// instance scale (artWidth/artHeight*worldHeight, worldHeight, worldHeight).
const S=Math.sqrt(2/3),R=1/Math.sqrt(3),SQRT2=Math.SQRT2;
const TAU=Math.PI*2,SIDES=6,SIN60=Math.sqrt(3)/2;
function finitePart(part){
 return part&&(part.kind==='basalt'||part.kind==='prism')&&
  [part.x,part.y,part.w,part.h,part.lean??0].every(Number.isFinite)&&part.w>0&&part.h>0;
}

// Infer support only for raised pieces overlapping a lower painted solid.
// Most scattered/leaning crystals are grounded; a cairn's stacked stones
// should not become disconnected distant ground rocks just because their
// bases project higher in the atlas. No support guess changes projection.
function physicalParts(parts,aw,ah,pivot){
 const valid=parts.filter(p=>finitePart(p)&&p.y>ah*.025&&p.y<=ah*1.08&&p.x>=-p.w*.5&&p.x<=aw+p.w*.5&&p.y-p.h>=-ah*.14);
 if(!valid.length)return [];
 const major=valid.filter(p=>p.h>=ah*.115||(p.w>=aw*.22&&p.h>=ah*.07));
 if(!major.length)return []; // A decorative rubble fan alone is not the main silhouette.
 const rank=(a,b)=>b.h*b.w-a.h*a.w;
 const minor=valid.filter(p=>!major.includes(p)&&p.h>=ah*.045).sort(rank).slice(0,4);
 const selected=major.sort(rank).slice(0,16).concat(minor).sort((a,b)=>b.y-a.y);
 const maxY=Math.max(...valid.map(p=>p.y));
 const result=[];
 for(const p of selected){
  const b=1-pivot-p.y/ah;
  let forward=-b/R,baseY=0;
  // A raised piece's base must sit at (or near) the top of a lower piece.
  // Compare against its lean-shifted top center; the world axis solution
  // retains precisely the original base's projected u,v.
  if(maxY-p.y>ah*.14){
   let best=null,score=Infinity;
   for(const q of result){
    const top=q.source.y-q.source.h;
    const topX=q.source.x+(q.source.lean??0)*q.source.h;
    if(p.y>=q.source.y-ah*.06||Math.abs(p.y-top)>Math.max(ah*.065,q.source.h*.40))continue;
    if(Math.abs(p.x-topX)>(p.w+q.source.w)*.48)continue;
    const d=Math.abs(p.y-top)/ah+Math.abs(p.x-topX)/aw*.20;
    if(d<score){best=q;score=d;}
   }
   if(best){
    const candidate=(b+best.forward*R)/S;
    if(candidate>=0&&candidate<=best.baseY+best.height*1.18){
     forward=best.forward;baseY=candidate;
    }
   }
  }
  result.push({source:p,forward,baseY,height:p.h/ah/S,x:(p.x-aw*.5)/ah,
   // Screen width gives one true world axis; unseen front/back extent is
   // a conservative inferred fraction, never the billboard's zero depth.
   rx:p.w/ah*(p.kind==='prism'?.46:.49),rz:p.w/ah*(p.kind==='prism'?.31:.34),
   lean:(p.lean??0)*p.h/ah});
 }
 return result;
}

export function createLegacyCardRelief(T,parts,artWidth,artHeight,pivot=.08){
 if(!Array.isArray(parts)||!Number.isFinite(artWidth)||!Number.isFinite(artHeight)||artWidth<=0||artHeight<=0||
    !Number.isFinite(pivot)||pivot<0||pivot>=1)return null;
 const solids=physicalParts(parts,artWidth,artHeight,pivot);
 if(!solids.length)return null;
 const aspect=artWidth/artHeight,positions=[],indices=[];
 // World basis in card-space: camera-horizontal right, world vertical, and
 // horizontal toward-eye F. Undo the owner's plate-center/ground-anchor
 // offset. A base center projects at (x/W-.5,.5-y/H) exactly.
 function vertex(x,y,f){
  const i=positions.length/3;
  positions.push(x/aspect,y*S-f*R+pivot-.5,f*S+y*R-pivot*SQRT2);
  return i;
 }
 function ring(p,t,rx,rz){
  const i=positions.length/3;
  for(let j=0;j<SIDES;j++){
   const a=TAU*j/SIDES;
   vertex(p.x+p.lean*t+Math.cos(a)*p.rx*rx,p.baseY+p.height*t,p.forward+Math.sin(a)*p.rz*rz/SIN60);
  }
  return i;
 }
 function connect(a,b){for(let i=0;i<SIDES;i++){const j=(i+1)%SIDES;indices.push(a+i,a+j,b+j,a+i,b+j,b+i);}}
 function cap(a,i,reverse=false){for(let k=0;k<SIDES;k++){const j=(k+1)%SIDES;
  if(reverse)indices.push(a+j,a+k,i);else indices.push(a+k,a+j,i);
 }}
 for(const p of solids){
  const bottom=ring(p,0,1,1);
  cap(bottom,vertex(p.x,p.baseY,p.forward),true);
  if(p.source.kind==='prism'){
   // Faceted crystal shoulders meet the original apex and lean.
   const shoulder=ring(p,.77,.79,.80);connect(bottom,shoulder);
   cap(shoulder,vertex(p.x+p.lean,p.baseY+p.height,p.forward));
  }else{
   // Broad rock walls and a beveled, lower-volume crown.
   const shoulder=ring(p,.78,.87,.83),bevel=ring(p,.92,.58,.61);
   connect(bottom,shoulder);connect(shoulder,bevel);
   cap(bevel,vertex(p.x+p.lean,p.baseY+p.height,p.forward));
  }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setIndex(indices);
 geo.computeBoundingBox();geo.computeBoundingSphere();
 geo.userData.legacyCardRelief=true;geo.userData.sourceParts=solids.length;
 return geo;
}
