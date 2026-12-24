// Exact first-order velocity response and displacement, independent of frame
// rate for a constant intent. Collision remains authoritative at the caller.
export function integratePlayerMotor(vx,vz,tx,tz,dt,{roll=false}={}){
 if(![vx,vz,tx,tz,dt].every(Number.isFinite)||dt<=0)return {vx:vx||0,vz:vz||0,dx:0,dz:0};
 const speed=Math.hypot(tx,tz),r=roll?18:speed<1e-6?18:14;
 const e=Math.exp(-r*dt),factor=(1-e)/r;
 return {vx:tx+(vx-tx)*e,vz:tz+(vz-tz)*e,dx:tx*dt+(vx-tx)*factor,dz:tz*dt+(vz-tz)*factor};
}
// clock is the END of this simulation step. Split once at the actual roll
// end so a coarse frame cannot steal its last movement or extend immunity.
export function playerMotorSlices({vx,vz,tx,tz,dt,clock,rollStart,rollUntil,rollDx,rollDz,rollSpeed}){
 const out=[];let v={vx,vz};if(!Number.isFinite(dt)||dt<=0)return {slices:out,vx,vz,dx:0,dz:0};
 const start=clock-dt;
 const rollT=Number.isFinite(rollUntil)&&Number.isFinite(rollStart)?Math.max(0,Math.min(clock,rollUntil)-Math.max(start,rollStart)):0;
 const append=(duration,x,z,roll)=>{if(duration<=1e-8)return;const s=integratePlayerMotor(v.vx,v.vz,x,z,duration,{roll});out.push({...s,dt:duration,roll});v=s;};
 // An input event starts on simulation clock; no within-frame future starts.
 append(rollT,(rollDx||0)*(rollSpeed||0),(rollDz||0)*(rollSpeed||0),true);
 append(dt-rollT,tx,tz,false);
 return {slices:out,vx:v.vx,vz:v.vz,dx:out.reduce((s,q)=>s+q.dx,0),dz:out.reduce((s,q)=>s+q.dz,0)};
}
