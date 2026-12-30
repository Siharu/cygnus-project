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
