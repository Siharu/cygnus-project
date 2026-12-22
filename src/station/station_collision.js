// Station-only walking solver. Colliders inflated by the same player radius as main.js.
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
  const slide=(axis,delta,lo,hi)=>{
    const p=o[axis],goal=clamp(p+delta,lo,hi);
    if(goal===p)return;
    const clear=axis==='x'?(v)=>legal(v,o.z):(v)=>legal(o.x,v);
    if(clear(goal)){o[axis]=goal;return;}
    let a=0,b=1;
    for(let i=0;i<6;i++){const m=(a+b)/2;if(clear(p+(goal-p)*m))a=m;else b=m;}
    o[axis]=p+(goal-p)*a;
  };
  for(let i=0;i<n;i++) {
    const x=clamp(o.x+sx,x0,x1),z=clamp(o.z+sz,z0,z1);
    if(legal(x,z)){o.x=x;o.z=z;continue;}
    // Resolve the larger movement axis first for consistent corner sliding.
    if(Math.abs(sx)>=Math.abs(sz)){slide('x',sx,x0,x1);slide('z',sz,z0,z1);}
    else{slide('z',sz,z0,z1);slide('x',sx,x0,x1);}
  }
}
