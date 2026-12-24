// Deterministic world-space contact solver; progress follows realized travel.
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const ease=x=>x*x*(3-2*x);
const angle=x=>Math.atan2(Math.sin(x),Math.cos(x));
const mix=(a,b,u)=>a+(b-a)*u;
const definitions=[{id:'hand:-1',x:-2.31,z:1.2,y:1.04,phase:0},{id:'hand:1',x:2.31,z:1.2,y:1.04,phase:.5},{id:'foot:-1',x:-1.03,z:-.71,y:.08,phase:.5},{id:'foot:1',x:1.03,z:-.71,y:.08,phase:0}];
const world=(x,z,yaw,dx,dz)=>({x:x+Math.cos(yaw)*dx+Math.sin(yaw)*dz,z:z-Math.sin(yaw)*dx+Math.cos(yaw)*dz});
export function createSecretGait(){
 let root=null,travel=0,limbs=new Map();
 function reset(){root=null;travel=0;limbs.clear();}
 function sample({x,z,y=0,heading=0,elev=()=>0,enabled=true,paused=false,dt=1/60,scale=1,phase=1}={}){
  if(!enabled){reset();return null;}
  if(![x,z,y,heading].every(Number.isFinite)){reset();return null;}
  scale=Math.max(.1,Number.isFinite(scale)?scale:1);
  if(root&&(Math.hypot(x-root.x,z-root.z)>3*scale||root.phase!==phase||root.scale!==scale))reset();
  const delta=root?Math.hypot(x-root.x,z-root.z):0,turn=root?angle(heading-root.heading):0;
  if(!paused){
   const advance=(delta/scale+Math.abs(turn)*1.45)/2.40;
   travel+=advance;
   // If the body stops mid-swing, finish the current swing to the next
   // double-support interval. Never leave a foot suspended indefinitely.
   if(advance<1e-5&&root&&[...limbs.values()].some(l=>l.swing)){
     const next=Math.ceil((travel+1e-7)*2)/2;
     travel=Math.min(next,travel+Math.max(0,Math.min(.1,dt))*2.1);
   }
  }
  const dx=root?x-root.x:0,dz=root?z-root.z:0,speed=delta>.0001?1/delta:0,result={};
  for(const baseDef of definitions){
   const hand=baseDef.id.startsWith('hand'),sign=Math.sign(baseDef.x),d=phase===3?{...baseDef,x:sign*(hand?1.83:.74),z:hand?-.5:-.71,y:hand?1.15:.08}:baseDef;
   const cyclePhase=((travel+d.phase)%1+1)%1,swing=cyclePhase>=.65,u=clamp((cyclePhase-.65)/.35),home=world(x,z,heading,d.x*scale,d.z*scale);
   let l=limbs.get(d.id);
   if(!l){l={plant:home,from:home,to:home,swing:false,point:home,phase:0};limbs.set(d.id,l);}
   if(!paused){
    if(swing&&!l.swing){l.from={...l.point};const aim=world(x,z,heading+clamp(turn*3,-.28,.28),d.x*scale,d.z*scale);l.to={x:aim.x+dx*speed*.78*scale,z:aim.z+dz*speed*.78*scale};}
    if(!swing&&l.swing)l.plant={...l.to};l.swing=swing;
    l.point=swing?{x:mix(l.from.x,l.to.x,ease(u)),z:mix(l.from.z,l.to.z,ease(u))}:{...l.plant};l.phase=cyclePhase;
   }
   const px=l.point.x-x,pz=l.point.z-z,base=elev(l.point.x,l.point.z),floor=Number.isFinite(base)?base:y;
   result[d.id]={x:(Math.cos(heading)*px-Math.sin(heading)*pz)/scale,z:(Math.sin(heading)*px+Math.cos(heading)*pz)/scale,y:(floor-y)/scale+d.y+(swing?Math.sin(Math.PI*u)*(d.id.startsWith('hand')?.38:.27):0),planted:!swing,worldX:l.point.x,worldZ:l.point.z};
  }
  if(!paused||!root)root={x,z,heading,phase,scale};return result;
 }
 // Keep contact results strictly keyed by limb. The renderer uses the same
 // normalized stride phase without adding metadata to the planted contacts.
 return {sample,reset,get stridePhase(){return travel%1;}};
}
