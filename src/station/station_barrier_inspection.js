// Road obstructions have separate chart/physical and interaction coordinates.
// Resolve the latter against the actual finished station colliders, on the
// paved road's inward side; never put the inspection point inside the rock.
export const STATION_ROAD_BARRIERS=Object.freeze({
  west:Object.freeze({x:-33.5,z:16.4,sign:-1}),
  east:Object.freeze({x:34.5,z:16.4,sign:1}),
});
const finite=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z);
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const standable=(p,col,r=.52)=>{
  if(!finite(p)||Math.abs(p.x)>35.45||Math.abs(p.z)>35.45)return false;
  const q={x:p.x,z:p.z};
  col(q,r);
  return dist(p,q)<.015;
};
const clear=(a,b,col,r=.52)=>{
  const n=Math.max(1,Math.ceil(dist(a,b)/.2));
  for(let i=0;i<=n;i++){
    const k=i/n;
    if(!standable({x:a.x+(b.x-a.x)*k,z:a.z+(b.z-a.z)*k},col,r))return false;
  }
  return true;
};

// Search an inward-facing lane graph rather than blindly nudging the rock's
// centre until collision stops. The flood starts inside the open asphalt,
// so a free cell behind a fence/rock cannot be selected merely for being free.
export function resolveBarrierInspection(side,col){
  const shape=STATION_ROAD_BARRIERS[side];
  if(!shape||typeof col!=='function')return null;
  const {x:rockX,z:rockZ,sign}=shape;
  const step=.25,start=24,end=Math.abs(rockX)-1.9,z0=13.9,z1=19.4;
  const nx=Math.floor((end-start)/step)+1,nz=Math.floor((z1-z0)/step)+1;
  const node=(i,j)=>({x:sign*(start+i*step),z:z0+j*step});
  const ok=new Map(),seen=new Set(),queue=[];
  const key=(i,j)=>i*nz+j;
  const legal=(i,j)=>{
    if(i<0||j<0||i>=nx||j>=nz)return false;
    const k=key(i,j);if(!ok.has(k))ok.set(k,standable(node(i,j),col));
    return ok.get(k);
  };
  for(let j=0;j<nz;j++)if(legal(0,j)){
    const k=key(0,j);seen.add(k);queue.push([0,j]);
  }
  let best=null,bestScore=Infinity;
  for(let h=0;h<queue.length;h++){
    const [i,j]=queue[h],p=node(i,j);
    const r=dist(p,shape);
    // Keep the marker just off the roadward surface, with space for feet.
    // Prefer the middle of the obstruction and a distance near 3.4m,
    // not the furthest free cell of a generic collision sweep.
    if(r<=5.7 && r>=2.1){
      const score=Math.abs(r-3.4)*2+Math.abs(p.z-rockZ)*.8;
      if(score<bestScore){best=p;bestScore=score;}
    }
    for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const a=i+di,b=j+dj,k=key(a,b);
      if(!legal(a,b)||seen.has(k)||!clear(p,node(a,b),col))continue;
      seen.add(k);queue.push([a,b]);
    }
  }
  return best?{...best,barrierSide:side,contact:{x:rockX,z:rockZ}}:null;
}

// The object marker is near the obstacle but never enables examination
// through a collider/fence. The normal nearby focus radius remains intact.
export function barrierInspectionEligible(q,player,col){
  if(!q?.barrierSide)return true;
  if(!finite(q)||!finite(player)||typeof col!=='function')return false;
  return dist(q,player)<2.6&&clear(q,player,col,.4);
}
