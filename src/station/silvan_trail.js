// Plan optional short, dry spurs separately from the original trail spine.
export function dryTrailSpur(trail,target,clearance,maxDistance=19){
  const [x,z]=target;
  let best=null,length=maxDistance;
  for(let i=1;i<trail.length;i++){
    const [ax,az]=trail[i-1],[bx,bz]=trail[i],dx=bx-ax,dz=bz-az;
    const l2=dx*dx+dz*dz;
    if(!l2)continue;
    const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/l2));
    const sx=ax+t*dx,sz=az+t*dz,d=Math.hypot(x-sx,z-sz);
    if(d>=length)continue;
    const n=Math.ceil(d/.35);
    let safe=true;
    for(let j=0;j<=n;j++)if(clearance(sx+(x-sx)*j/n,sz+(z-sz)*j/n)<.5){safe=false;break;}
    if(safe){best={start:[sx,sz],end:[x,z],length:d};length=d;}
  }
  return best&&best.length>=1.4?best:null;
}
export function bridgeApproachPoint(bridge,side,distance,offset=0){
  return [bridge.cx+bridge.nx*side*distance+bridge.tx*offset,bridge.cz+bridge.nz*side*distance+bridge.tz*offset];
}
