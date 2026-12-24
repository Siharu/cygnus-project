// Motion presentation only. Collision, stamina, attack commitment and input
// direction remain authoritative in the player simulation. Native eight-frame
// walking/running cells are sampled by realized distance, not held input/time.
const mod=(n,d)=>((n%d)+d)%d;
const finite=(n,fallback=0)=>Number.isFinite(n)?n:fallback;
export const DRIFTER_GAIT=Object.freeze({walk:2.608,run:1.52,sneak:1.75,enter:.5,exit:.24,contact:4,cycle:8});

export function createDrifterMotionClock(){
 let last=null,phase=0,kind='idle',idleAge=0;
 function reset(){last=null;phase=0;kind='idle';idleAge=0;}
 return {reset,step(input){
  const {x,z,scene,action=null,runWanted=false,sneak=false,runAllowed=true}=input;
  const dt=Math.max(0,finite(input.dt)),velocity=Math.max(0,finite(input.speed));
  const hasPos=Number.isFinite(x)&&Number.isFinite(z);
  const raw=last&&hasPos&&scene===last.scene?Math.hypot(x-last.x,z-last.z):Infinity;
  // Scene/spawn jumps and non-simulation camera frames must not stamp tracks.
  // Cap by plausible travel plus a small tolerance for collision separation.
  const valid=dt>0&&raw<=Math.max(.18,velocity*dt*1.8+.13)&&raw<=1.25;
  const distance=valid?raw:0,speed=valid?Math.min(raw/dt,velocity):0;
  last=hasPos?{x,z,scene}:null;
  if(!valid){phase=0;kind='idle';idleAge=0;}
  if(action){kind=action.an;idleAge=0;phase=0;return {an:action.an,fr:action.fr,bob:0,contacts:0,phase,distance};}
  const moving=kind==='walking'||kind==='running';
  if(speed>(moving?DRIFTER_GAIT.exit:DRIFTER_GAIT.enter)){
   const sprint=Math.max(0,finite(input.sprintCapacity,9.4)),walk=Math.max(0,finite(input.walkCapacity,4.6));
   // Enter sprint at realized speed. Releasing sprint keeps running artwork
   // until deceleration approaches the current ordinary walking pace.
   const runEnter=Math.min(sprint*.70,Math.max(walk+.30,sprint*.61));
   const stayFast=speed>walk+.32;
   const running=!sneak&&runAllowed&&(runWanted?(kind==='running'||speed>=runEnter):kind==='running'&&stayFast);
   kind=running?'running':'walking';idleAge=0;
   const rate=sneak?DRIFTER_GAIT.sneak:running?DRIFTER_GAIT.run:DRIFTER_GAIT.walk;
   const before=Math.floor((phase+1e-9)/DRIFTER_GAIT.contact);
   const progressed=phase+distance*rate;
   const contacts=Math.floor((progressed+1e-9)/DRIFTER_GAIT.contact)-before;
   phase=mod(progressed,DRIFTER_GAIT.cycle);
   // Do not add a sinusoidal Y bounce on top of the authored planted/raised
   // foot positions; it made the walking art and shadow detach perceptually.
   return {an:kind,fr:Math.min(7,Math.floor(phase+1e-9)),bob:0,contacts,phase,distance};
  }
  // Re-enter idle on its first cell, never an unrelated global-clock frame.
  if(kind!=='idle'){kind='idle';idleAge=0;}else if(valid)idleAge+=dt;
  return {an:'idle',fr:Math.floor(idleAge*4)%6,bob:0,contacts:0,phase,distance};
 }};
}

// Presentation-only hysteresis around adjoining cells. No input rotation or
// turn latency; a committed roll/swing and a large deliberate turn snap to
// their true directional cell immediately.
export function drifterFacingCell(angle,previous,{committed=false,margin=6*Math.PI/180}={}){
 if(!Number.isFinite(angle))return Number.isInteger(previous)?previous:0;
 const step=Math.PI/4,target=((Math.round(angle/step)%8)+8)%8;
 if(committed||!Number.isInteger(previous)||previous<0||previous>7||target===previous)return target;
 const diff=Math.abs(Math.atan2(Math.sin(angle-previous*step),Math.cos(angle-previous*step)));
 return diff<=step/2+margin?previous:target;
}
