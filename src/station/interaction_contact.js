// Physical contact references are separate from interaction/focus markers.
// Room coordinates are authored from the actual prop layout, not aisle markers.
export const TOWER_CONTACTS=Object.freeze({
 'op-control':{mode:'look',x:-.2,y:1.45,z:-5.2},
 'op-equipment':{mode:'look',x:-.6,y:1.30,z:1.2},
 'op-briefing':{mode:'look',x:.4,y:1.30,z:-.9},
 relay:{mode:'look',x:-2.4,y:2,z:-5.5},
 map:{mode:'look',x:-7,y:2.6,z:-3},
 terminal:{mode:'look',x:-.2,y:1.45,z:-5.2},
 forum:{mode:'look',x:-5.6,y:2.5,z:.2}
});
export const PAIR_LIFT_SECONDS=1.5;
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const finite=(n)=>Number.isFinite(n);
export function observationContact(q,{room=-1,ix=0,iz=0}={}){
 const p=room>=0&&room<=2&&TOWER_CONTACTS[q.id||q.kind];
 // Observations, keepsakes, maps and unchanged world props are not hand-held
 // inventory. Orient toward the author-provided art target without a fake lift.
 if(p)return {...p,x:ix+p.x,z:iz+p.z};
 return {mode:'look',x:q.x,z:q.z,y:finite(q.y)?q.y:1.25};
}
export function actualContact(q,{ground=0,kind='reach'}={}){
 if(!finite(q?.x)||!finite(q?.z))return null;
 const y=finite(q.contactY)?q.contactY:finite(q.y)?q.y:finite(q.p?.y)?q.p.y:kind==='gather'?.18:.95;
 return {mode:kind,x:q.x,z:q.z,y:ground+Math.max(.08,y)};
}
// Convert a real world-space contact to the same padded sprite-space used by
// the anatomical pose solver. No fixed chest or camera-relative offsets.
export function projectContact(target,actor,right,up,height){
 if(!target||!finite(height)||height<=0)return null;
 const dx=target.x-actor.x,dy=target.y-actor.y,dz=target.z-actor.z,k=98/height;
 return {x:(dx*right.x+dy*right.y+dz*right.z)*k,y:49-(dx*up.x+dy*up.y+dz*up.z)*k};
}
export function socketWorld(socket,actor,right,up,height){
 const x=socket.x*height/98,y=(49-socket.y)*height/98;
 return {x:actor.x+x*right.x+y*up.x,y:actor.y+x*right.y+y*up.y,z:actor.z+x*right.z+y*up.z};
}
// Slide to a reachable stance via the normal collision-aware player motor.
// Return null to stand on the valid footprint; never snap through a prop.
export function approachContact(p,target,gap,limit=5){
 const dx=target.x-p.x,dz=target.z-p.z,d=Math.hypot(dx,dz);
 if(!finite(d)||d>limit)return {blocked:true};
 const left=d-gap;
 if(left>.08)return {vector:[dx/d,dz/d,Math.min(2.8,left*6)]};
 if(left<-.12){const ux=d>.01?dx/d:(p.hx||0),uz=d>.01?dz/d:(p.hz||1);return {vector:[-ux,-uz,Math.min(2.2,-left*6)]};}
 return {ready:true};
}
export function canReachContact(p,target,scale=1){
 return !!target&&Math.hypot(p.x-target.x,p.z-target.z)<=.95*scale&&target.y>=-.1&&target.y<=2.25*scale;
}
// The phase changes only here, so dialog cannot race the visual lift or the
// completion flag. Ground position is immutable until safe release.
export function beginPairedLift(now,ground){
 return {phase:'lifting',started:now,amount:0,ground:{...ground},finish:null};
}
export function lowerPairedLift(pair,now,finish=null){
 if(!pair||pair.phase==='done'||pair.phase==='lowering')return;
 pair.amount=pair.phase==='held'?1:clamp((now-pair.started)/PAIR_LIFT_SECONDS,0,1);
 pair.phase='lowering';pair.started=now;pair.finish=finish;
}
export function samplePairedLift(pair,now){
 if(!pair||pair.phase==='done')return null;
 if(pair.phase==='lifting'){
  pair.amount=clamp((now-pair.started)/PAIR_LIFT_SECONDS,0,1);
  if(pair.amount>=1){pair.phase='held';return {action:'hold',frame:0,ready:true,amount:1};}
  return {action:'lift',frame:Math.min(17,Math.floor(pair.amount*18)),amount:pair.amount};
 }
 if(pair.phase==='held')return {action:'hold',frame:0,amount:1};
 const remaining=Math.max(0,pair.amount-(now-pair.started)/PAIR_LIFT_SECONDS);
 if(remaining<=1e-6){pair.phase='done';return {action:'lower',frame:17,done:true,finish:pair.finish,amount:0};}
 return {action:'lower',frame:clamp(17-Math.floor(remaining*18),0,17),amount:remaining};
}

// Native crown anchor, derived from the actual sprite alpha rather than
// assuming the collision center is also the animal's head. Cache per image.
const crownCache=new WeakMap();
export function nativePetHead(frame,unit,mirror=false,groundHop=0){
 const image=frame?.tex?.image;
 if(!image||!finite(unit)||unit<=0)return null;
 let head=crownCache.get(image);
 if(!head){
  const w=image.width,h=image.height,cv=document.createElement('canvas');cv.width=w;cv.height=h;
  const g=cv.getContext('2d',{willReadFrequently:true});g.drawImage(image,0,0);
  const a=g.getImageData(0,0,w,h).data;let top=h,bottom=0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(a[(y*w+x)*4+3]>128){top=Math.min(top,y);bottom=Math.max(bottom,y);}
  if(top>=h)return null;
  // A crown stroke starts just below the upper silhouette (ears), in
  // the upper face region. Average only occupied pixels there.
  const y=Math.round(top+(bottom-top)*.12),band=Math.max(2,Math.round((bottom-top)*.04));
  let sx=0,n=0;
  for(let j=Math.max(0,y-band);j<=Math.min(h-1,y+band);j++)for(let x=0;x<w;x++)if(a[(j*w+x)*4+3]>128){sx+=x+.5;n++;}
  head={x:n?sx/n:frame.bx,y};crownCache.set(image,head);
 }
 return {frameY:(frame.by-frame.h/2)*unit+groundHop,planeOffsetX:(head.x-frame.bx)*unit*(mirror?-1:1),planeOffsetY:(frame.h/2-head.y)*unit};
}
