// Ambient city encounters only. Legacy infected IDs are asset/save aliases.
// No player damage, kill credit or lore in this actor-to-actor lane.
import { ENEMY_PROFILES } from './enemy_roster.js';
import { evaluateSenses, inSafeZones } from './enemy_senses.js';
import { clearContact } from './enemy_contact.js';

// Species-specific mechanics remain authoritative: Glowbub/White/Noire/
// Bloater/Oldbones/Aquatic are not overridden by this ordinary-hunter lane.
const ordinary = new Set(['skoth','jawie','disabled_blind','disabled_deaf','disabled_crippled']);
const talkKind = 'infected_talk';
const cautious = new Set([talkKind,'infected_trick','infected_see','infected_glitch']);
const profileOf=a=>a.profile||ENEMY_PROFILES[a.kind];
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function factionOf(a) {
  const p=profileOf(a);
  if(p?.presenceOnly||p?.sightingOnly||a.seaViewOnly) return null;
  return p?.category === 'husk' ? 'husk' : p?.category === 'infected' ? 'afflicted' : a.player ? 'human' : null;
}
export function opposing(a,b) {
  const x=factionOf(a),y=factionOf(b);
  return x==='husk' && (y==='human'||y==='afflicted') || x==='afflicted' && a.kind!==talkKind && (y==='husk'||y==='human');
}
const available = (a, zones)=>!a.burst&&a.state!=='spent'&&a.active!==false&&!inSafeZones(a.x,a.z,zones)&&factionOf(a)!=null;
const canFight = a=>ordinary.has(a.kind)||factionOf(a)==='afflicted';
const eligible = (a,zones)=>available(a,zones)&&canFight(a)&&!a.stun&&!a.retreat&&!a.atkT&&!a.specialMove;
// Noise only from witnessed movement/attack telemetry in previous tick; do
// not pretend all human-shaped figures are constantly running or shouting.
function npcState(a) {
  return {x:a.x,z:a.z,hx:a.hx,hz:a.hz,moving:!!a.factionMoving,run:!!a.factionRunning,
          noise:(a.atkT>0||a.factionSwing?.left>0)? .8:0};
}
function directSense(a,b,ctx,player=false) {
  const p=profileOf(a);
  const s=evaluateSenses({actor:a,player:player?b:npcState(b),profile:p,env:ctx.env,
    world:ctx.world,lights:ctx.lights,lampMode:player?(ctx.lampMode||'low'):'low',
    obsediaNotice:ctx.obsNotice??1});
  // A muffled sound gives a fallible bearing, not the exact location of a
  // living target. This first implementation does not track through walls.
  return (s.seen||s.heard)&&!s.covered&&clearContact(a,b,ctx.world)?s:null;
}
function seasonGate(ctx,dt){return dt>0&&ctx.map===2&&!ctx.scripted&&!ctx.calm&&!ctx.view;}
export function cancelFaction(a){a.factionSwing=null;a.factionNotice=null;a.factionRetreat=null;}

export function factionPlan(actors,dt,ctx) {
  const out=new Map(), set=new Set(actors);
  if(!seasonGate(ctx,dt)){
    for(const a of actors)cancelFaction(a);
    return out;
  }
  const zones=ctx.safeZones||[];
  for(const a of actors) {
    if(!eligible(a,zones)){cancelFaction(a); continue;}
    const p=profileOf(a),f=factionOf(a);
    // A committed swing keeps its target even when the player steps into
    // range; never silently transfer an already warned hit to the player.
    if(a.factionSwing){
      const target=a.factionSwing.target;
      if(set.has(target)&&available(target,zones)&&opposing(a,target)){
        out.set(a,{target,mode:'swing'});continue;
      }
      cancelFaction(a);continue;
    }
    let target=null,best=Infinity;
    const ownHuman=!ctx.playerInSafe&&ctx.player?directSense(a,ctx.player,ctx,true):null;
    // Husks see human and Strayed alike. Predator Strayed prefer living
    // humans if currently seen; a nearby, sensed Husk can interrupt or
    // force self-preservation. Talk never targets a human for attack.
    if(f==='husk'&&ownHuman){
      best=ownHuman.dist;
      if(a.mem?.alert==='chase'&&ctx.player.noise>0)best=0;
    }
    for(const b of actors){
      if(a===b||!available(b,zones)||b.retreat>0)continue;
      const otherFaction=factionOf(b);
      if(f==='husk'&&otherFaction!=='afflicted')continue;
      if(f==='afflicted'&&otherFaction!=='husk')continue;
      // Specialized Husk mechanics stay intact. Strayed can perceive one
      // and run away, but do not initiate a new combat path against it.
      if(f==='husk'&&!canFight(b))continue;
      if(dist({x:a.homeX??a.x,z:a.homeZ??a.z},b)>(p.softLeash??30))continue;
      const s=directSense(a,b,ctx);
      if(!s || (f==='afflicted'&&!s.seen) || s.dist>=best)continue;
      if(f==='afflicted'&&a.kind!==talkKind&&ownHuman?.seen &&
          s.dist>p.attackRange+1.3 && b.factionSwing?.target!==a)continue;
      best=s.dist; target=b;
    }
    if(!target){
      a.factionNotice=null;
      const memory=a.factionRetreat;
      if(f==='afflicted'&&memory&&(!ownHuman?.seen||a.kind===talkKind)&&(memory.left-=dt)>0){
        out.set(a,{target:memory.point,mode:'withdraw',remembered:true});
      }else a.factionRetreat=null;
      continue;
    }
    let mode='fight';
    if(f==='afflicted'){
      if(a.kind===talkKind || !ordinary.has(target.kind))mode='withdraw';
      else if(cautious.has(a.kind)&&best>p.attackRange+.3)mode='withdraw';
      else if((a.hp??p.hp)<=1)mode='withdraw';
      // Without visible human prey, don't hunt distant Husks as trophies.
      else if(best>p.attackRange+2.1)mode='withdraw';
    }
    if(mode==='withdraw')a.factionRetreat={point:{x:target.x,z:target.z},left:1.25};
    else a.factionRetreat=null;
    out.set(a,{target,mode});
  }
  return out;
}

// Local cooperation only: both predators already see the same player, and
// this actor independently sees its peer. Offset the secondary's approach so
// a group can close from slightly different angles; no imported knowledge,
// no attack recruitment from hidden or merely nearby actors.
export function cooperativeApproach(actor, peers, player, ctx) {
  if(!player||ctx.playerInSafe||actor.kind===talkKind||factionOf(actor)!=='afflicted')return null;
  const selfSense=directSense(actor,player,ctx,true);
  if(!selfSense?.seen||selfSense.dist<4.1)return null;
  let peer=null,nearest=Infinity;
  for(const b of peers){
    if(b===actor||b.kind===talkKind||factionOf(b)!=='afflicted'||b.stun||b.retreat||b.atkT)continue;
    if(!b.contactHostile||b.factionSwing||b.factionRetreat||b.factionNotice)continue;
    const distance=dist(actor,b);
    if(distance>8||distance>nearest||!directSense(actor,b,ctx)?.seen||!directSense(b,player,ctx,true)?.seen)continue;
    // Both have evidence, but one leads the direct approach. Stable tie
    // breaks keep them from repeatedly swapping lanes.
    const d=dist(b,player);
    if(d>selfSense.dist+.25 || Math.abs(d-selfSense.dist)<=.25&&String(b.id)>String(actor.id))continue;
    peer=b; nearest=distance;
  }
  if(!peer)return null;
  const dx=player.x-actor.x,dz=player.z-actor.z,len=Math.hypot(dx,dz)||1;
  const cross=(peer.x-actor.x)*dz-(peer.z-actor.z)*dx;
  const side=Math.abs(cross)<.02?(String(actor.id)<String(peer.id)?1:-1):Math.sign(cross);
  // An intermediate point toward the player, not a destination behind a wall.
  const step=Math.min(2.6,len*.4),offset=Math.min(1.7,len*.26);
  const target={x:actor.x+dx/len*step-dz/len*offset*side,z:actor.z+dz/len*step+dx/len*offset*side};
  return clearContact(actor,target,ctx.world)&&!inSafeZones(target.x,target.z,ctx.safeZones)?target:null;
}

// A separate commitment and hit callback: this NEVER invokes player swing
// resolution. Locked heading and target identity survive the wind-up.
export function stepFaction(a,d,dt,{world,safeZones=[],chooseClip,move,hit,notice}) {
  const p=profileOf(a), b=d.target, dx=b.x-a.x,dz=b.z-a.z, range=dist(a,b);
  if(a.kind===talkKind){a.factionSwing=null;d={...d,mode:'withdraw'};}
  if(a.factionSwing){
    const q=a.factionSwing,before=q.left;
    q.left=Math.max(0,q.left-dt);
    if(!q.spent&&before>q.contact&&q.left<=q.contact){
      q.spent=true;
      const len=Math.hypot(q.hx,q.hz)||1;
      if(available(b,safeZones)&&opposing(a,b)&&range<p.attackRange+.15 &&
          dx*q.hx+dz*q.hz>=.5*range*len && clearContact(a,b,world)){
        hit(a,b);
        a.cool=p.attackCool;
      } else a.cool=p.attackCool*.65;
    }
    if(q.left<=0){a.factionSwing=null;a.factionNotice=null;}
    return q.clip;
  }
  if(d.mode==='withdraw'){
    // Face and observe the threat before moving away; collision solver and
    // safe-zone guard still apply to actual movement.
    a.factionNotice=null;
    const l=range||1;
    const awayX=range>.001?-dx/l:Math.cos(a.hx||0),awayZ=range>.001?-dz/l:Math.sin(a.hz||1);
    move(a.x+awayX*3,a.z+awayZ*3,Math.max(2.4,p.returnSpeed??1.4));
    return p.moveAnim||'walk';
  }
  let warning=a.factionNotice;
  if(!warning||warning.target!==b){
    warning=a.factionNotice={target:b,left:Math.max(1.5,p.tellSec??1.5)};
    a.t=0;notice?.(a,b);
  }
  a.hx=dx;a.hz=dz;
  if(warning.left>0){
    warning.left=Math.max(0,warning.left-dt);
    return p.noticeAnim||p.tellAnim||'idle';
  }
  if(range<p.attackRange && a.cool<=0&&clearContact(a,b,world)){
    const duration=p.attackDur??.68,clip=chooseClip();
    a.t=0;
    a.factionSwing={target:b,left:duration,contact:Math.min(.26,duration*.4),hx:dx,hz:dz,clip,spent:false};
    return clip;
  }
  const standOff=Math.max(.5,p.attackRange-.18);
  if(range>standOff){
    move(b.x,b.z,Math.min(p.chaseSpeed??2,3.5),Math.min(dt,Math.max(0,(range-standOff)/Math.min(p.chaseSpeed??2,3.5))));
    return p.chaseAnim||p.moveAnim||'walk';
  }
  return p.noticeAnim||'idle';
}

// Menu/checkpoint danger. Human-like survivors are not threats merely
// because they stand close by or fight a Husk. Preserve existing ordinary
// monster proximity/alert behavior (including concealed chasing actors).
export function isPlayerExitDanger(a,p) {
  if(a.departed||a.burst||a.state==='spent')return false;
  const d=dist(a,p);
  if(d>=24)return false;
  if(profileOf(a)?.friendlyAtRange){
    if(a.kind===talkKind)return false;
    return !!a.mesh?.visible&&!a.stun&&!a.retreat&&
      !!(a.atkT>0||(!a.factionSwing&&!a.factionNotice&&!a.factionRetreat&&(a.contactWarning||a.contactHostile||a.turned&&['defend','hunt'].includes(a.afflictedMind?.mode))));
  }
  return a.mem?.alert==='chase'||a.mem?.alert==='notice'||(!!a.mesh?.visible&&d<7);
}
