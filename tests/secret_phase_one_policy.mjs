// Control-level oracle for the *visible locked* P1 path, not a human policy.
// Simulates candidate 8-way holds and one paid roll; no future attack reads.
import {phaseOneContact,phaseOneContactPose} from '../src/station/secret_boss_fsm.js';
import {clampArenaWorld} from '../src/station/secret_arena.js';
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function physicalPlan(a,p,dirs,{elapsed=0,dt=1/60,walk=4.6,rollSpeed=10,rollDuration=.48,allowRoll=false,goal,preferRoll=false}={}){
 const total=a.tell+a.active,remain=total-elapsed;
 if(remain<=0)return null;
 let best=null;
 function simulate(dir,delay,hold=false){
  let q={x:p.x,z:p.z,vx:p.vx||0,vz:p.vz||0},evaded=false,contact=false,rollOrigin=null;
  for(let t=0;t<remain-1e-8;t+=dt){
   const n=Math.min(dt,remain-t),before={x:q.x,z:q.z},rolling=t+1e-8>=delay&&t<delay+rollDuration;
   if(rolling&&!rollOrigin)rollOrigin={x:q.x,z:q.z};
   const speed=rolling?rollSpeed:(hold&&(t>=.12&&t<delay||t>=delay+rollDuration)?0:walk);
   q.vx+=(dir.x*speed-q.vx)*Math.min(1,n*(rolling?18:12));q.vz+=(dir.z*speed-q.vz)*Math.min(1,n*(rolling?18:12));
   q.x+=q.vx*n;q.z+=q.vz*n;clampArenaWorld(q,.4);
   if(!contact&&elapsed+t+n>=a.tell){
    const u=Math.max(0,(elapsed+t-a.tell)/a.active),v=Math.min(1,(elapsed+t+n-a.tell)/a.active);
    const k=phaseOneContact(a,u,v,before,q);
    if(k!==null){
     contact=true;const since=t+n*k-delay-dt;
     // Outer controller starts its clock at the movement frame's end. Keep
     // a real margin from both vulnerable i-frame edges, not exact timing.
     evaded=since>=.12&&since<=.32&&since<rollDuration&&!!rollOrigin&&dist(rollOrigin,{x:before.x+(q.x-before.x)*k,z:before.z+(q.z-before.z)*k})>.36;
     if(!evaded)return null;
    }
   }
  }
  const pose=phaseOneContactPose(a,1),d=dist(q,pose.root);
  const score=(goal?dist(q,goal):Math.abs(d-2.7))+.07*dist(q,p)+(d<1.3?8:0)+(delay<Infinity?.5:0)-(preferRoll&&evaded?7:0)+Math.max(0,dist(q,{x:8000,z:8000})-12)*.25;
  return {dir,delay,q,score,evaded,hold};
 }
 for(const dir of dirs){
  const w=simulate(dir,Infinity);if(w&&(!best||w.score<best.score))best=w;
  if(!allowRoll||Math.hypot(dir.x,dir.z)<.9)continue;
  // Commit to the same direction before roll; at least one input tick to
  // establish the facing/velocity. This planner cannot directly set yaw.
  for(let delay=dt;delay<remain-.08;delay+=dt*Math.max(1,Math.ceil(.065/dt))){
   for(const hold of [false,true]){const r=simulate(dir,delay,hold);if(r&&(!best||r.score<best.score))best=r;}
  }
 }
 return best;
}
