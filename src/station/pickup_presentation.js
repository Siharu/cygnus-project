import {interactionPoseRig} from './drifter_poses.js';
// Pure visual state: no interaction, bag, save, or quest mutations.
// Delay the visual handoff until the first *actual rendered* hand that is
// within contact tolerance near the gesture's authored grasp phase.
const valid=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y);
export function samplePickup(proxy,{sameGesture,sameScene,visible,age,action,target,hands,near}){
 if(!sameGesture||!sameScene||!visible||!Number.isFinite(age)||age<0)return {phase:'clear'};
 const duration=action==='gather'?10/12:action==='reach'?8/12:0;
 if(!duration||age>=duration)return {phase:'clear'};
 const begin=action==='gather'?4/12:3/12;
 const end=action==='gather'?6/12:5/12;
 if(proxy.side){
   const hand=hands?.[proxy.side];
   // Do not swap hands or teleport the item if the rendered rig changes.
   return valid(hand)?{phase:'held',side:proxy.side,hand}:{phase:'clear'};
 }
 if(age+1e-8<begin||age>end||!valid(target)||!hands)return {phase:'ground'};
 const options=(near?[near]:['left','right']).filter(k=>valid(hands[k])).map(side=>({side,hand:hands[side],distance:Math.hypot(hands[side].x-target.x,hands[side].y-target.y)}));
 options.sort((a,b)=>a.distance-b.distance);
 return options[0]?.distance<=6?{phase:'held',side:options[0].side,hand:options[0].hand}:{phase:'ground'};
}

// Supply crate itself never enters the bag. Reach toward the nearest physical
// rim, not the collision-blocked center; contents only appear when grasped.
export function crateRimContact(crate,player,radius=.72,height=1.02){
 const dx=player.x-crate.x,dz=player.z-crate.z,len=Math.max(Math.abs(dx),Math.abs(dz));
 if(!Number.isFinite(len)||!len)return null;
 return {x:crate.x+dx/len*radius,z:crate.z+dz/len*radius,y:height};
}
// Preserve the actual native prop's grip offset while translating the entire
// model. This permits the rope coil to hang from its loose authored end.
export function heldPropPosition(hand,offset){
 return {x:hand.x-offset.x,y:hand.y-offset.y,z:hand.z-offset.z};
}

// Use the *solved* palm and authored grasp frames rather than a distance-only
// pickup. This also gives interaction approach a meaningful terminal stance.
export function legacyPickupGrip(action,dir,target,tolerance=6){
 const frames=action==='gather'?[4,5,6]:action==='reach'?[3,4,5]:[];
 return valid(target)&&frames.some(frame=>{
  const r=interactionPoseRig(dir,action,frame,target),p=r.near===0?r.leftHand:r.rightHand;
  return Math.hypot(p.x-target.x,p.y-target.y)<=tolerance;
 });
}
// Small deterministic candidate grid around an already-selected object.
// Caller requires exact collision clearance AND a compatible actual palm.
// No arbitrary teleport and no relocation of the object.
export function pickupStanceCandidates(player,center,{radii=[.4,.6,.8,1,1.2]}={}){
 const out=[];
 for(const r of radii)for(let i=0;i<16;i++){
  const a=i*Math.PI/8,x=center.x+Math.cos(a)*r,z=center.z+Math.sin(a)*r;
  out.push({x,z,distance:Math.hypot(x-player.x,z-player.z)});
 }
 return out.filter(p=>p.distance<=3).sort((a,b)=>a.distance-b.distance);
}
