// Cosmetic and temporary gameplay stagger, no save data or added HP damage.
// Bounded recovery grace prevents a pack repeatedly pinning the player.
const clamp=(x,lo=0,hi=1)=>Math.min(hi,Math.max(lo,x));
export const STAGGER_GRACE=1.4;
export function isPlayerStaggered(p,now){return Number.isFinite(now)&&now<(p.staggerUntil??-Infinity);}
export function beginPlayerStagger(p,now,duration,dx,dz){
 if(!Number.isFinite(now)||!Number.isFinite(duration)||duration<=0||now<(p.staggerGraceUntil??-Infinity))return false;
 duration=clamp(duration,.22,.85);
 const len=Math.hypot(dx,dz)||1;
 p.staggerStart=now;p.staggerUntil=now+duration;p.staggerGraceUntil=p.staggerUntil+STAGGER_GRACE;
 p.staggerX=Number.isFinite(dx/len)?dx/len:0;p.staggerZ=Number.isFinite(dz/len)?dz/len:0;
 return true;
}
export function staggerPace(p,now){
 if(!isPlayerStaggered(p,now))return 1;
 const u=clamp((now-p.staggerStart)/Math.max(.001,p.staggerUntil-p.staggerStart));
 // Brief stumble (not complete paralysis), then return movement smoothly.
 const t=clamp((u-.16)/.84);return .26+.74*t*t*(3-2*t);
}
export function staggerLean(p,now,reduced=false){
 if(reduced||!isPlayerStaggered(p,now))return 0;
 const u=clamp((now-p.staggerStart)/Math.max(.001,p.staggerUntil-p.staggerStart));
 return .17*Math.sin(Math.PI*u)*(1-.35*u);
}
export function clearPlayerStagger(p){p.staggerStart=p.staggerUntil=p.staggerGraceUntil=-99;p.staggerX=p.staggerZ=0;}
