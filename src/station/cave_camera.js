// One short, player-scale reveal, followed by ordinary wider navigation.
// Position is in the authored cave's local coordinates, not world coordinates.
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)};
export const CAVE_REVEAL_DURATION=4.75;
export function caveRevealWeight(x,z){
 return smooth(35,54,x)*(1-.4*smooth(20,34,Math.abs(z+7)));
}
export function canRevealCavern(x,z){return x>=49&&x<=59&&z>=-17&&z<=3;}
export function caveRevealFrame(t){
 if(t<0||t>=CAVE_REVEAL_DURATION)return {active:false,perspective:false,veil:0};
 const perspective=t>=.32&&t<4.43;
 const veil=t<.32?smooth(0,.32,t):t<.64?1-smooth(.32,.64,t):t<4.11?0:t<4.43?smooth(4.11,4.43,t):1-smooth(4.43,4.75,t);
 return {active:true,perspective,veil};
}
export function caveCinematicPose(px,pz,hero={x:69,z:-7,size:22.5}){
 // Behind and slightly beside the Drifter. A low lens and elevated aim keep the
 // person on the lower third, and reveal cap + the rock roof towering above.
 const position={x:px-10,y:2.9,z:pz+5.8};
 const target={x:hero.x-3,y:hero.size*.48,z:hero.z-1.6};
 return {position,target,azimuth:Math.atan2(position.x-target.x,position.z-target.z),fov:65};
}
