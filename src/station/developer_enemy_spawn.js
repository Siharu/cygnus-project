import { ENEMY_PROFILES, ENEMY_SHEETS } from './enemy_roster.js';
import { MAP_ENEMIES } from './enemy_spawns.js';
import { inSafeZones, readEnv } from './enemy_senses.js';
import { clearContact } from './enemy_contact.js';
export const DEVELOPER_ENEMY_LIMIT=6;
export const DEVELOPER_ENEMY_KINDS=Object.freeze(Object.entries(ENEMY_PROFILES).filter(([id,p])=>ENEMY_SHEETS[id]&&!p.sightingOnly&&!p.presenceOnly&&!p.seaViewOnly).map(([id,p])=>Object.freeze({id,label:p.authorRole||p.name||id})));
const kinds=new Set(DEVELOPER_ENEMY_KINDS.map(k=>k.id));
const point=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z);
const validBounds=b=>['x0','x1','z0','z1'].every(k=>Number.isFinite(b?.[k]))&&b.x0<b.x1&&b.z0<b.z1;
export function developerEnemyScene(ctx={}){return ctx.dev===true&&ctx.devHere===true&&!ctx.pursuit&&(!ctx.view||[4,5,6].includes(ctx.map))&&Number.isInteger(ctx.map)&&ctx.map>=0&&ctx.map<=8&&point(ctx.P);}
export function developerEnemyRequest(kind,count,ctx={},already=0){
 if(!developerEnemyScene(ctx))return {ok:false,reason:'scene'};
 if(!kinds.has(kind))return {ok:false,reason:'kind'};
 if(!Number.isInteger(count)||count<1||count>DEVELOPER_ENEMY_LIMIT)return {ok:false,reason:'count'};
 if(already+count>DEVELOPER_ENEMY_LIMIT)return {ok:false,reason:'limit'};
 if(typeof ctx.col!=='function'||!validBounds(ctx.bounds))return {ok:false,reason:'geometry'};
 if(ENEMY_PROFILES[kind].nightOnly&&!readEnv(ctx).night)return {ok:false,reason:'night'};
 return {ok:true};
}
export function developerEnemyPositions(kind,count,ctx,occupied=[]){
 const profile=ENEMY_PROFILES[kind];if(!profile||!point(ctx?.P)||typeof ctx.col!=='function'||!validBounds(ctx.bounds))return [];
 const {P,bounds:b}=ctx,safeZones=MAP_ENEMIES[ctx.map]?.safeZones||[],radius=Math.max(.65,profile.w*.35);
 const clear=(p,r)=>{if(p.x-r<b.x0||p.x+r>b.x1||p.z-r<b.z0||p.z+r>b.z1||inSafeZones(p.x,p.z,safeZones))return false;
 for(let i=0;i<8;i++){const a=i*Math.PI/4;if(inSafeZones(p.x+r*Math.cos(a),p.z+r*Math.sin(a),safeZones))return false;}
 const q={...p};ctx.col(q,r);return point(q)&&Math.hypot(q.x-p.x,q.z-p.z)<.015;};
 if(!clear(P,.35))return [];
 const slots=[],heading=Math.atan2(P.hx||0,P.hz??1),avoid=occupied.filter(point);
 for(const range of [6,8.5,11,14])for(let n=0;n<16;n++){
 const zig=n===0?0:Math.ceil(n/2)*(n%2?1:-1),a=heading+zig*Math.PI/8,candidate={x:P.x+Math.sin(a)*range,z:P.z+Math.cos(a)*range};
 if(!clear(candidate,radius)||!clearContact(P,candidate,ctx)||[...avoid,...slots].some(q=>Math.hypot(q.x-candidate.x,q.z-candidate.z)<Math.max(2.5,radius+(q.w||1.5)*.4)))continue;
 let connected=true;for(let d=.5;d<range;d+=.5){const p={x:P.x+(candidate.x-P.x)*d/range,z:P.z+(candidate.z-P.z)*d/range};if(!clear(p,.35)){connected=false;break;}}
 if(!connected)continue;slots.push(candidate);if(slots.length>=count)return slots;
 }return slots;
}
