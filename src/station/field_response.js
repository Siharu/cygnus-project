// Use only a personally observed position. No shared player coordinates.
export function pursuitLane(a,target,others,reach,dt){
 const m=a.mem
 if(!m?.seenNow||!a.trait||a.kind==='jawie'||!a.dailyLife)return target
 const dx=target.x-a.x,dz=target.z-a.z,d=Math.hypot(dx,dz)
 if(d<reach+1||d>16){m.lane=0;return target}
 let ahead=0
 for(const b of others){
  if(a===b||!b.mem?.seenNow||b.mem.alert!=='chase'||!b.dailyLife||b.kind!==a.kind)continue
  if(Math.hypot(a.x-b.x,a.z-b.z)>6)continue
  const n=Math.hypot(target.x-b.x,target.z-b.z)
  if(n<d||n===d&&String(b.id)<String(a.id))ahead++
 }
 const side=ahead?(ahead%2?1:-1)*Math.min(3.1,1.45+.36*ahead):0
 m.lane=((m.lane||0)-side)*Math.exp(-dt*4)+side
 const k=m.lane*Math.min(1,(d-reach-1)/3)/d
 return {x:target.x-k*dz,z:target.z+k*dx}
}
export function trackHeading(a,dt){
 const m=a.mem
 const d=Math.hypot(a.hx,a.hz)||1
 const angle=Math.atan2(a.hx/d,a.hz/d)
 if(m.scanBase==null){m.scanBase=angle;m.scanTime=0}
 m.scanTime+=dt
 const dir=m.scanBase+1.14*Math.sin(m.scanTime*2.37)
 a.hx=Math.sin(dir);a.hz=Math.cos(dir)
}
export function lightAtActor(day,shade,storm,twilight,light,rgb){
 const sky=Math.max(.15,Math.min(1,shade))*(1-.42*Math.min(1,storm))
 const sun=sky*day, lamp=1-Math.exp(-light*.27)
 return [.63+.37*sun+.12*twilight,.76+.24*sun,.94+.06*sun-.09*twilight].map((v,i)=>
  Math.min(1.22,v*(1-.24*lamp)+.48*lamp*rgb[i]))
}
// Fan out from the last confirmed cue, never the hidden player's position.
export function checkPerimeter(a,blocked){
 const q=a.inv
 if(!q||q.t<=0)return false
 if(!blocked&&Math.hypot(a.x-q.x,a.z-q.z)>.7)return true
 if(!q.origin)q.origin=[q.x,q.z]
 const turn=q.turn??0
 if(turn>=3)return false
 const side=String(a.id).split('').reduce((s,c)=>s+c.charCodeAt(0),0)%2?1:-1
 const theta=Math.atan2(a.homeZ-q.origin[1],a.homeX-q.origin[0])+side*[1.37,-1.37,0][turn]
 q.x=q.origin[0]+2.3*Math.cos(theta);q.z=q.origin[1]+2.3*Math.sin(theta)
 q.turn=turn+1
 return true
}
