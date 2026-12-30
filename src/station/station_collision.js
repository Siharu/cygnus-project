import {collisionSegmentClear} from './collision_navigation.js';
// Station and ordinary-interior walking solver. Colliders inflated by the same player radius as main.js.
// Unlike sequential depenetration, an accepted step never moves across an adjacent
// solid's face or gets pushed from one obstacle into the next. Preserve wall slides.
const EPS = 1e-8;
const STEP = .12;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function stationPositionClear(x,z,r,boxes,circles,x0,x1,z0,z1) {
  if(x<x0-EPS || x>x1+EPS || z<z0-EPS || z>z1+EPS) return false;
  for(const b of boxes) if(Math.abs(x-b.x)<b.rx+r-EPS && Math.abs(z-b.z)<b.rz+r-EPS) return false;
  for(const c of circles) {
    const dx=x-c.x,dz=z-c.z,rad=c.r+r-EPS;
    if(dx*dx+dz*dz<rad*rad) return false;
  }
  return true;
}

// Old save files/interior entries can start inside newly solid furniture.
// Move to a nearby legal point once, rather than inject motion on every frame.
function recover(o,legal,x0,x1,z0,z1) {
  const cx=clamp(o.x,x0,x1),cz=clamp(o.z,z0,z1);
  if(legal(cx,cz)){o.x=cx;o.z=cz;return true;}
  for(let d=.10;d<=6.01;d+=.10) {
    const samples=Math.max(16,Math.ceil(2*Math.PI*d/.10));
    for(let i=0;i<samples;i++) {
      const a=i*2*Math.PI/samples,x=cx+Math.cos(a)*d,z=cz+Math.sin(a)*d;
      if(legal(x,z)){o.x=x;o.z=z;return true;}
    }
  }
  return false;
}

// dx and dz are intended movement for this frame, not velocities. All legal
// subsequent moves are no longer than the intended displacement; no pop-through.
export function moveStationPlayer(o,dx,dz,r,boxes,circles,x0,x1,z0,z1) {
  const legal=(x,z)=>stationPositionClear(x,z,r,boxes,circles,x0,x1,z0,z1);
  if(!legal(o.x,o.z)&&!recover(o,legal,x0,x1,z0,z1))return;
  const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/STEP)),sx=dx/n,sz=dz/n;
  const nearbyBoxes=boxes.filter(b=>Math.abs(o.x-b.x)<b.rx+r+Math.abs(dx)+Math.abs(dz)+.1&&Math.abs(o.z-b.z)<b.rz+r+Math.abs(dx)+Math.abs(dz)+.1);
  const nearbyCircles=circles.filter(c=>Math.hypot(o.x-c.x,o.z-c.z)<c.r+r+Math.hypot(dx,dz)+.1);
  const swept=(a,b)=>stationPositionClear(b.x,b.z,r,nearbyBoxes,nearbyCircles,x0,x1,z0,z1)&&collisionSegmentClear(a,b,nearbyBoxes,nearbyCircles,r);
  const angle=Math.atan2(sz,sx),len=Math.hypot(sx,sz);
  if(!len)return;
  for(let i=0;i<n;i++){
    const a={x:o.x,z:o.z}, goal={x:clamp(a.x+sx,x0,x1),z:clamp(a.z+sz,z0,z1)};
    if(swept(a,goal)){Object.assign(o,goal);continue;}
    // At a round obstacle, x/z-only slides leave a legal player wedged at
    // a diagonal contact. Search forward tangent directions with no motion
    // opposite to input. Every accepted segment is collision-checked, and
    // the projected displacement is capped by the intended step.
    let best=a,score=0;
    for(const delta of [0,15,-15,30,-30,45,-45,60,-60,75,-75]){
      const rad=delta*Math.PI/180,d=angle+rad,travel=len*Math.cos(rad);
      const x=Math.cos(d)*travel,z=Math.sin(d)*travel;
      let b={x:clamp(a.x+x,x0,x1),z:clamp(a.z+z,z0,z1)};
      if(!swept(a,b)){
        let lo=0,hi=1;
        for(let k=0;k<9;k++){const m=(lo+hi)/2,q={x:a.x+(b.x-a.x)*m,z:a.z+(b.z-a.z)*m};if(swept(a,q))lo=m;else hi=m;}
        b={x:a.x+(b.x-a.x)*lo,z:a.z+(b.z-a.z)*lo};
      }
      const f=((b.x-a.x)*sx+(b.z-a.z)*sz)/len;
      if(f>score+1e-8){score=f;best=b;}
    }
    o.x=best.x;o.z=best.z;
  }
}
