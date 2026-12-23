// Visual placement envelopes: these are clearance rules, not larger gameplay
// colliders. The narrow walkable trunk/post footprints stay as before.
export function distanceToLot(x,z,b) {
  return Math.hypot(Math.max(0,Math.abs(x-b.x)-b.a/2),Math.max(0,Math.abs(z-b.z)-b.b/2));
}
export function treeVisualRadius(h,aspect,anchor=.5) {
  // Billboard extent projects onto the street plane, and a broad tree has a
  // real crown even though only its trunk must collide with the player.
  return Math.max(.6,h*aspect*Math.max(anchor,1-anchor)*.86)+.2;
}
export function treeFitsLots(x,z,h,aspect,anchor,lots) {
  const spread=treeVisualRadius(h,aspect,anchor);
  return !lots.some(b=>distanceToLot(x,z,b)<.5 || ((b.h??Infinity)>h*.36&&distanceToLot(x,z,b)<spread));
}
// Segment intersection with a padded axis-aligned lot, via slab clipping.
export function segmentLotRange(ax,az,bx,bz,lot,pad=0) {
  let lo=0,hi=1;
  for(const [start,delta,c,r] of [[ax,bx-ax,lot.x,lot.a/2+pad],[az,bz-az,lot.z,lot.b/2+pad]]){
    if(Math.abs(delta)<1e-8){if(start<c-r||start>c+r)return null;continue;}
    const t0=(c-r-start)/delta,t1=(c+r-start)/delta;
    lo=Math.max(lo,Math.min(t0,t1));hi=Math.min(hi,Math.max(t0,t1));
    if(lo>hi)return null;
  }
  return [lo,hi];
}
// Arm art extends farther than the post. Keep the whole span off facades, not
// merely its foot; even a low roof should not visibly swallow the lamp head.
export function lampFitsLots(x,z,dx,dz,forward,behind,lots) {
  return !lots.some(b=>segmentLotRange(x-dx*behind,z-dz*behind,x+dx*forward,z+dz*forward,b,.26));
}
export function wireClearsLots(a,b,sag,lots,omit=null,pad=.08) {
  for(const lot of lots){
    if(lot===omit)continue;
    const hit=segmentLotRange(a.x,a.z,b.x,b.z,lot,pad);
    if(!hit)continue;
    const [lo,hi]=hit,dy=b.y-a.y;
    const height=t=>a.y+dy*t-4*sag*t*(1-t);
    const t=Math.min(hi,Math.max(lo,sag>1e-6?(4*sag-dy)/(8*sag):lo));
    if(Math.min(height(lo),height(hi),height(t))<(lot.h??Infinity)+.15)return false;
  }
  return true;
}
export function serviceWallPoint(pole,lot) {
  const dx=pole.x-lot.x,dz=pole.z-lot.z;
  const t=Math.min(Math.abs(dx)>1e-7?(lot.a/2+.035)/Math.abs(dx):Infinity,Math.abs(dz)>1e-7?(lot.b/2+.035)/Math.abs(dz):Infinity);
  if(!Number.isFinite(t))return null;
  return {x:lot.x+dx*t,z:lot.z+dz*t,y:Math.min((lot.h??6)-.22,7.2,Math.max(2.0,(lot.h??6)*.72))};
}
// Stable small nudges only: prefer original placement and preserve direction
// and street/block character. Tests can exercise the same deterministic search.
export function nearestClearSite(x,z,valid,radius=4) {
  if(valid(x,z))return [x,z];
  for(let r=.75;r<=radius+.001;r+=.75){
    for(let j=0;j<16;j++){
      const a=j*Math.PI/8,px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r;
      if(valid(px,pz))return [px,pz];
    }
  }
  return null;
}
