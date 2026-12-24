// Optional, fictional field relic. No utility/pry powers, no change to
// the ordinary crowbar or the unarmed damage model.
import {SECRET_DEFEATED} from './secret_access.js';

export const CROWN_SHARD_ID='crown_shard';
export const CROWN_SHARD_CLAIMED='optionalFieldWeaponClaimed';
export const CROWN_SHARD_NAME='Crown shard';
export const CROWN_SHARD_DEF=Object.freeze({
 n:CROWN_SHARD_NAME,cat:'Equipment',
 d:'A curved black-boned shard shed by the creature. Its reach and sweeping cut are useful, but it has little stopping force and demands more effort to recover a committed swing. Not a pry tool.',
 locked:true
});
const carries=(s,id)=>Array.isArray(s?.bag)&&s.bag.some(i=>i?.id===id&&Number(i.qty)>0);
export function ownsCrownShard(s){
 return !!(s?.flags?.[SECRET_DEFEATED]&&s.flags[CROWN_SHARD_CLAIMED]&&carries(s,CROWN_SHARD_ID));
}
export function activeMeleeWeapon(s){
 if(s?.equippedWeapon===CROWN_SHARD_ID&&ownsCrownShard(s))return CROWN_SHARD_ID;
 return carries(s,'crowbar')?'crowbar':null;
}
export function normalizeEquippedWeapon(s){
 if(!s)return null;
 const requested=s.equippedWeapon;
 s.equippedWeapon=requested===CROWN_SHARD_ID&&ownsCrownShard(s)?CROWN_SHARD_ID:requested==='crowbar'&&carries(s,'crowbar')?'crowbar':null;
 return s.equippedWeapon;
}
export function equipMeleeWeapon(s,id){
 if(id===CROWN_SHARD_ID){if(!ownsCrownShard(s))return false;}
 else if(id==='crowbar'){if(!carries(s,'crowbar'))return false;}
 else if(id!==null)return false;
 s.equippedWeapon=id;return true;
}
// A single locked stack and a durable claim flag. A full bag is checked
// by story.addItem; we never mark taken until it succeeds.
export function claimCrownShard(story){
 const s=story?.S;
 if(!s?.flags?.[SECRET_DEFEATED]||s.flags[CROWN_SHARD_CLAIMED])return false;
 if(!carries(s,CROWN_SHARD_ID)&&!story.addItem(CROWN_SHARD_ID,CROWN_SHARD_DEF))return false;
 story.flag(CROWN_SHARD_CLAIMED,true);
 return true;
}
// Reach over the crowbar and modest damage increase, but lower impulse and
// recovery commitment. Keeps the native quick/heavy state machine and all
// attack-window, stamina, facing and cover checks intact.
export function weaponMeleeConfig(cfg,id){
 if(id!==CROWN_SHARD_ID)return cfg;
 return {...cfg,holdThreshold:cfg.holdThreshold+.05,
  quick:{...cfg.quick,windup:cfg.quick.windup*.94,recovery:cfg.quick.recovery*1.08,
   staminaCost:cfg.quick.staminaCost+.035,reachCrowbar:cfg.quick.reachCrowbar+.48,
   knockbackCrowbar:cfg.quick.knockbackCrowbar*.61,staggerCrowbar:cfg.quick.staggerCrowbar*.64,
   dmgCrowbar:cfg.quick.dmgCrowbar+.30,hitStop:cfg.quick.hitStop},
  heavy:{...cfg.heavy,windup:cfg.heavy.windup*1.15,recovery:cfg.heavy.recovery*1.22,
   staminaCost:Math.min(.65,cfg.heavy.staminaCost+.055),reachCrowbar:cfg.heavy.reachCrowbar+.55,
   knockbackCrowbar:cfg.heavy.knockbackCrowbar*.57,staggerCrowbar:cfg.heavy.staggerCrowbar*.62,
   dmgCrowbar:cfg.heavy.dmgCrowbar+.55,rollCancelFrac:cfg.heavy.rollCancelFrac*.80}};
}

// Abstract creature-shed crescent: a fantasy silhouette shared by the world
// drop and native sprite artwork. t runs along the carried shape, s across it.
export const CROWN_PROFILE=Object.freeze([
 [-.21,-.065],[.08,-.07],[.20,-.16],[.36,-.23],[.54,-.26],
 [.70,-.25],[.86,-.16],[1.02,.04],[1.04,.17],[.92,.12],[.84,.02],
 [.73,-.025],[.64,.045],[.55,.025],[.45,.09],[.39,.045],[.29,.095],
 [.18,.035],[.09,.07],[-.21,.055]
].map(Object.freeze));
const palette={outline:[31,23,30,255],shell:[106,97,91,255],ridge:[171,158,131,255],
 dark:[57,47,52,255],tissue:[93,43,48,255],tissueLight:[131,65,62,255],glove:[45,36,37,255]};
function shapeContains(x,y){
 let hit=false;
 for(let i=0,j=CROWN_PROFILE.length-1;i<CROWN_PROFILE.length;j=i++){
  const a=CROWN_PROFILE[i],b=CROWN_PROFILE[j];
  if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])hit=!hit;
 }
 return hit;
}
const distanceSegment=(x,y,a,b)=>{
 const dx=b[0]-a[0],dy=b[1]-a[1],f=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1)));
 return Math.hypot(x-a[0]-f*dx,y-a[1]-f*dy);
};
export function crownShardPixels(width,height,pose){
 const out=new Uint8ClampedArray(width*height*4);
 const L=pose.length*1.02,a=pose.angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
 const radius=Math.ceil(L*1.15),x0=Math.max(0,Math.floor(pose.x-radius)),x1=Math.min(width-1,Math.ceil(pose.x+radius)),
   y0=Math.max(0,Math.floor(pose.y-radius)),y1=Math.min(height-1,Math.ceil(pose.y+radius));
 for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
  const dx=x-pose.x,dy=y-pose.y,t=(dx*c+dy*s)/L,r=(-dx*s+dy*c)/L;
  if(!shapeContains(t,r))continue;
  let edge=Infinity;for(let i=0;i<CROWN_PROFILE.length;i++)edge=Math.min(edge,distanceSegment(t,r,CROWN_PROFILE[i],CROWN_PROFILE[(i+1)%CROWN_PROFILE.length]));
  const wear=((Math.floor(t*L)*13+(Math.floor(r*L)+60)*7)%17+17)%17;
  let ink=palette.shell;
  if(edge<.83/L)ink=palette.outline;
  else if(t<.12)ink=wear<4?palette.tissue:palette.glove;
  else if(r<-.12&&edge<2.45/L)ink=wear<4?palette.shell:palette.ridge;
  else if(r>-.05+Math.sin(t*13)*.045)ink=wear<3?palette.tissueLight:palette.tissue;
  else if(wear<4)ink=palette.dark;
  out.set(ink,(y*width+x)*4);
 }
 return out;
}
