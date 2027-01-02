// Static, local coordinates. No global RNG or map IDs. Distances in metres.
export function foundationCover(feet, sample, {density=1,scale=1}={}) {
 const result=[]
 for(const f of feet){
  const count=Math.min(feet.length===1?10:64,Math.round(10*(f.hx+f.hz)*Math.min(1.6,density)))
  let seed=(Math.round(f.x*100)*73856093 ^ Math.round(f.z*100)*19349663)>>>0
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let i=0;i<count;i++){
   // Walk the perimeter, with the inner blades overlapping the masonry.
   const angle=2*Math.PI*(i+.85*rand())/count
   const a=Math.cos(angle),b=Math.sin(angle),r=1/Math.max(Math.abs(a),Math.abs(b))
   const gap=.025+.45*rand()**3
   const u=a*(r*f.hx+gap),v=b*(r*f.hz+gap)
   const x=f.x+f.c*u-f.s*v,z=f.z+f.s*u+f.c*v
   const h=(.17+.34*rand()**1.6)*scale,tone=.77+.26*rand()
   const q=sample(x,z)
   if(!q||q.edge>-.08||q.road<1.65)continue
   if(feet.some(g=>g!==f&&Math.hypot(x-g.x,z-g.z)<Math.hypot(g.hx,g.hz)+.18))continue
   result.push({x,z,h,tone})
  }
 }
 return result
}
