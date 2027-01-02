// Living-world layer. No player coordinates, story flags, damage or spawning.
// Stable individuals choose a local activity using world hour, weather, needs
// and actual nearby companions. Combat and scripted sightings can interrupt it.
import { collisionSegmentClear, createCollisionNavigator } from './collision_navigation.js';
import { inSafeZones, litAt } from './enemy_senses.js';
import { createTemperament } from './enemy_individual.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function hash(s){let h=2166136261;for(const c of String(s))h=Math.imul(h^c.charCodeAt(0),16777619);return (h>>>0)/4294967296;}
const row=(dawn,day,dusk,night,radius,pace)=>({dawn,day,dusk,night,radius,pace});
export const DAILY_ROLES=Object.freeze({
 skoth:row(['survey','prowl'],['rest','survey','prowl'],['prowl','survey'],['prowl','survey'],9,.9),
 jawie:row(['rally','listen'],['listen','rest','rally'],['rally','range'],['range','rally','listen'],10,1.17),
 bloater:row(['rest','range'],['rest','listen'],['range','listen'],['listen','rest'],7,.73),
 disabled_blind:row(['listen','range'],['listen','rest'],['range','listen'],['listen','range'],6,.76),
 disabled_deaf:row(['survey','range'],['range','survey'],['survey','rest'],['rest','survey'],8,.85),
 disabled_crippled:row(['range','rest'],['range','survey'],['range','rest'],['range','survey'],7,.87),
 white:row(['rest'],['rest'],['edge','survey'],['edge','prowl'],8,.84),
 oldbones:row(['range','survey'],['rest','range'],['range','survey'],['range','rest'],10,.72),
 noire:row(['rest'],['rest'],['shadow','rest'],['shadow','rest'],7,.8),
 glowbub:row(['anchor'],['anchor'],['anchor'],['anchor'],2,.75),
 infected_think:row(['survey','rounds'],['survey','rounds','rest'],['survey','rounds'],['watch','rest'],5,.83),
 infected_talk:row(['rounds','social'],['social','rounds','rest'],['social','rounds'],['rest','watch'],5,.85),
 infected_trick:row(['watch','rounds'],['rounds','watch'],['watch','rounds'],['watch','rest'],4,.9),
 infected_build:row(['rounds','work'],['work','work','rounds'],['work','rounds'],['rest','work'],4,.72),
 infected_see:row(['watch','rest'],['watch','survey'],['watch','rounds'],['watch','survey'],4,.74),
 infected_glitch:row(['pause','rounds'],['pause','rounds'],['pause','watch'],['pause','rounds'],3,.65),
});
const SETTINGS={rest:[false,5,12,'idle'],listen:[false,2.4,5.5,'idle'],survey:[false,2.5,6,'idle'],
 watch:[false,4,9,'idle'],obsedia:[false,6,12,'idle'],pause:[false,2,10,'idle'],work:[false,5,11,'build_01'],
 social:[false,3,7,'talk'],anchor:[false,3,8,'idle'],shelter:[true,7,13,'idle'],
 range:[true,5,12,'idle'],prowl:[true,4,9,'idle'],rounds:[true,4,9,'idle'],
 rally:[true,3,8,'idle'],edge:[true,4,8,'idle'],shadow:[true,4,9,'idle']};
export function dailyPeriod(hour){const h=((hour%24)+24)%24;return h<5||h>=21?'night':h<8?'dawn':h<17?'day':'dusk';}
export function createDailyLife(id,kind,trait={}){
 if(!DAILY_ROLES[kind])return null;
 const n=k=>hash(kind+':'+id+':'+k),m=trait?.mode||createTemperament(id,kind).mode||'watchful';
 return {id,kind,personality:m,curiosity:clamp((m==='impulsive'?.78:m==='stalker'?.62:.45)+(n('curiosity')-.5)*.35,0,1),
  caution:clamp((m==='wary'?.82:m==='impulsive'?.25:.55)+(n('caution')-.5)*.25,0,1),social:n('social'),
  clockOffset:(n('schedule')-.5)*1.1,energy:.6+n('energy')*.35,alarm:0,encounters:0,lastDanger:null,
  mode:'unassigned',phase:'',remaining:0,elapsed:0,serial:0,goal:null,stall:0,lastPos:null,route:null,decisionCount:0};
}
const finite=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.z);
function inside(p,b,r=.46){return !b||(p.x>=b.x0+r&&p.x<=b.x1-r&&p.z>=b.z0+r&&p.z<=b.z1-r);}
function legal(p,a,world,opts){
 if(!finite(p)||!inside(p,world.bounds)||inSafeZones(p.x,p.z,opts.safeZones))return false;
 if(dist(p,{x:a.homeX,z:a.homeZ})>Math.min(DAILY_ROLES[a.kind].radius+1,a.profile?.softLeash??20))return false;
 if(opts.avoidLight&&litAt(p.x,p.z,world.lights,opts.lampFactor))return false;
 if(!collisionSegmentClear(p,p,world.boxes||[],world.circles||[],.45))return false;
 const q={x:p.x,z:p.z};world.col?.(q,.45);return dist(p,q)<.025;
}
function safeSegment(a,b,zones){
 const n=Math.max(1,Math.ceil(dist(a,b)/.35));
 for(let i=0;i<=n;i++)if(inSafeZones(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n,zones))return false;
 return true;
}
// Bounded navigation queries, shared collision geometry. Cached waypoint and
// hard obstruction guard; if a route fails, stop/choose a different destination.
export function enemyRoute(a,goal,world={},opts={},dt=.05){
 if(!finite(goal))return null;
 const clear=(p,q)=>inside(q,world.bounds)&&safeSegment(p,q,opts.safeZones)&&
  collisionSegmentClear(p,q,world.boxes||[],world.circles||[],.45)&&
  (!opts.avoidLight||[.25,.5,.75,1].every(f=>!litAt(p.x+(q.x-p.x)*f,p.z+(q.z-p.z)*f,world.lights,opts.lampFactor)));
 let nav=a.dailyNav;
 if(!nav){nav=a.dailyNav={destination:{...goal},remaining:0,waypoint:null};}
 if(dist(nav.destination,goal)>1.1&&nav.remaining<=0){nav.destination={...goal};nav.waypoint=null;}
 nav.remaining-=dt;
 if(nav.waypoint&&dist(a,nav.waypoint)<.25)nav.remaining=0;
 if(nav.remaining>0&&nav.waypoint)return nav.waypoint;
 if(nav.remaining>0)return null;
 nav.remaining=.65+hash(a.id)*.55;
 if(clear(a,goal)){nav.waypoint={...goal};return nav.waypoint;}
 const pad=6,dx=Math.abs(goal.x-a.x),dz=Math.abs(goal.z-a.z);
 // Only solve local paths, never the entire city grid. Targets farther away
 // are approached in chunks; ordinary unblocked routes are already handled.
 if(dx>30||dz>30){nav.waypoint=null;return null;}
 const bounds={x0:Math.min(a.x,goal.x)-pad,x1:Math.max(a.x,goal.x)+pad,z0:Math.min(a.z,goal.z)-pad,z1:Math.max(a.z,goal.z)+pad};
 for(const k of ['x0','z0'])if(world.bounds)bounds[k]=Math.max(bounds[k],world.bounds[k]);
 for(const k of ['x1','z1'])if(world.bounds)bounds[k]=Math.min(bounds[k],world.bounds[k]);
 if(bounds.x1<=bounds.x0||bounds.z1<=bounds.z0)return null;
 const n=createCollisionNavigator({bounds,boxes:world.boxes||[],circles:world.circles||[],radius:.45,step:.85});
 const path=n.search(a,goal,.5);
 nav.waypoint=null;
 if(path&&path.length>1&&path.slice(1).every((q,i)=>clear(path[i],q)))nav.waypoint={x:path[1].x,z:path[1].z};
 return nav.waypoint;
}
function chooseGoal(a,life,mode,world,opts,actors){
 const h={x:a.homeX,z:a.homeZ},r=DAILY_ROLES[a.kind].radius, candidates=[];
 if(mode==='rally'||mode==='social'){
  // Jawie packmate's audible/nearby physical position, never the player.
  const pack=actors.filter(b=>b!==a&&(mode==='rally'?b.kind===a.kind&&b.pack&&b.pack===a.pack:b.profile?.friendlyAtRange)&&dist(a,b)<9&&b.mesh?.visible!==false&&
    b.mem?.alert==='idle'&&collisionSegmentClear(a,b,world.boxes||[],world.circles||[],0)).sort((p,q)=>dist(a,p)-dist(a,q));
  if(pack.length){
   if(mode==='rally'){
    // Familiar territory rendezvous, stable ring slots rather than mutual pursuit.
    const group=[a,...pack].sort((p,q)=>String(p.id).localeCompare(String(q.id)));
    const cx=group.reduce((sum,p)=>sum+p.homeX,0)/group.length,cz=group.reduce((sum,p)=>sum+p.homeZ,0)/group.length;
    const index=group.indexOf(a),ang=hash(a.pack)*Math.PI*2+index*Math.PI*2/group.length,rr=Math.max(2.2,group.length*.86);
    candidates.push({x:cx+Math.cos(ang)*rr,z:cz+Math.sin(ang)*rr});
   }else{const b=pack[0],d=dist(a,b)||1;candidates.push({x:b.x+(a.x-b.x)/d*2.8,z:b.z+(a.z-b.z)/d*2.8});}
  }
 }
 // Preserve authored patrol routes. Characters with no route can make a
 // small local circuit on validated ground, rather than stand forever.
 if((mode==='rest'||mode==='work')&&legal(h,a,world,opts)&&dist(a,h)>.7)return h;
 if(mode==='rest'||mode==='work'||mode==='social'&&candidates.length===0)return null;
 if(mode!=='shelter'&&a.patrol?.length){
  for(let j=0;j<a.patrol.length;j++){const p=a.patrol[(life.serial+j)%a.patrol.length];candidates.push({x:p[0],z:p[1]});}
 }
 for(let j=0;j<10;j++){
  const ang=(hash(life.id+':'+life.serial)*Math.PI*2+j*2.399963),rad=r*(.42+.38*hash(life.id+':'+j));
  candidates.push({x:h.x+Math.cos(ang)*rad,z:h.z+Math.sin(ang)*rad});
 }
 candidates.push(h);
 const valid=candidates.filter(p=>legal(p,a,world,opts)&&dist(a,p)>.7);
 if(life.alarm>.25&&life.lastDanger)valid.sort((p,q)=>dist(q,life.lastDanger)-dist(p,life.lastDanger));
 if(mode==='shelter'){
  // Only actual receiver/canopy cover counts as shelter. A creature that
  // can't find reachable cover returns toward its known territory instead.
  const covered=valid.filter(p=>(world.coverAt?.(p.x,p.z)||0)>.5).sort((p,q)=>dist(a,p)-dist(a,q));
  return covered.find(p=>collisionSegmentClear(a,p,world.boxes||[],world.circles||[],.45)&&safeSegment(a,p,opts.safeZones))||null;
 }
 return valid.find(p=>collisionSegmentClear(a,p,world.boxes||[],world.circles||[],.45)&&safeSegment(a,p,opts.safeZones))||valid[0]||null;
}
// Called after perception/hostility decision. Suspicion of danger is learned
// from actual alert/stun, never from the hidden player position.
export function noteDailyDanger(life,a,dt){
 if(!life)return;
 life.alarm=Math.max(0,life.alarm-dt*.025);
 const threat=!!(a.stun>0||a.retreat>0||a.atkT>0||a.mem?.alert==='chase'||a.contactHostile||a.factionTarget);
 if(threat&&!life.inDanger){a.dailyNav=null;life.encounters++;life.alarm=clamp(life.alarm+.45,0,1);life.lastDanger={x:a.x,z:a.z};}
 life.inDanger=threat;
 if(threat){life.remaining=0;life.goal=null;}
}
export function stepDailyLife(a,dt,{hour=12,env={},world={},opts={},actors=[]}={}){
 const life=a.dailyLife; if(!life)return null;
 const role=DAILY_ROLES[a.kind];
 dt=clamp(Number.isFinite(dt)?dt:0,0,.25);
 const phase=dailyPeriod(hour+life.clockOffset);
 life.elapsed+=dt;life.remaining-=dt;
 life.energy=clamp(life.energy+dt*(life.mode==='rest'||life.mode==='shelter'?.012:SETTINGS[life.mode]?.[0]?-.003:.001),.05,1);
 const badWeather=env.storm>.55||env.rain>.7;
 const weatherKey=env.black>.3?'obsedia':badWeather&&a.kind!=='glowbub'&&a.kind!=='noire'?'storm':'normal';
 if(phase!==life.phase||weatherKey!==life.weatherKey)life.remaining=0;
 if(life.goal&&life.lastPos&&dist(a,life.goal)>.55){
  life.stall=dist(a,life.lastPos)<Math.max(.003,dt*.12)?life.stall+dt:0;
  if(life.stall>1.4)life.remaining=0;
 }
 life.lastPos={x:a.x,z:a.z};
 if(life.remaining<=0){
  a.dailyNav=null;
  life.phase=phase;life.weatherKey=weatherKey;life.serial++;life.decisionCount++;life.stall=0;
  const roll=hash(life.id+':choice:'+life.serial),list=a.zone==='optional_shop_contact'?['watch']:role[phase];
  let mode=list[Math.floor(roll*list.length)];
  // Sociable individuals seek the pack / other Strayed more often; loners
  // continue listening or observing. Neither changes sensory abilities.
  const groupMode=a.kind==='jawie'?'rally':a.kind==='infected_talk'?'social':null;
  if(groupMode&&list.includes(groupMode)){
   if(life.social>.7&&roll<.7)mode=groupMode;
   if(life.social<.25&&mode===groupMode)mode=a.kind==='jawie'?'listen':'watch';
  }
  if(weatherKey==='obsedia')mode='obsedia';
  else if(a.kind!=='glowbub'&&a.kind!=='noire'){
   if(badWeather&&roll<.42+life.caution*.42)mode='shelter';
   else if(life.energy<.22||life.alarm>.42&&roll<life.caution)mode='rest';
   else if(life.curiosity>.65&&mode==='rest'&&roll>.65)mode=a.kind.startsWith('infected_')?'rounds':'range';
  }
  if(mode==='rally'&&!actors.some(b=>b!==a&&b.kind==='jawie'&&b.pack&&b.pack===a.pack&&b.mesh?.visible!==false&&b.mem?.alert==='idle'&&dist(a,b)<9&&collisionSegmentClear(a,b,world.boxes||[],world.circles||[],0)))mode='range';
  if(mode==='social'&&!actors.some(b=>b!==a&&b.profile?.friendlyAtRange&&b.mesh?.visible!==false&&b.mem?.alert==='idle'&&dist(a,b)<9&&collisionSegmentClear(a,b,world.boxes||[],world.circles||[],0)))mode='watch';
  const s=SETTINGS[mode];life.remaining=s[1]+(s[2]-s[1])*hash(life.id+':duration:'+life.serial);
  life.mode=mode;life.goal=(s[0]||mode==='rest'||mode==='social'||mode==='work')?chooseGoal(a,life,mode,world,opts,actors):null;
  if(mode==='shelter'&&!life.goal&&(world.coverAt?.(a.x,a.z)||0)<=.5)life.mode='rest';
  life.look=hash(life.id+':look:'+life.serial)*Math.PI*2;
 }
 const s=SETTINGS[life.mode],arrived=life.goal&&dist(a,life.goal)<.55;
 const moving=!!(life.goal&&!arrived),goal=moving?life.goal:null;
 // Resting at a destination is a real distinct state, not walk-in-place.
 let anim=life.mode==='work'&&life.serial%3===0?'build_03':s[3];
 if(life.mode==='social'&&!actors.some(b=>b!==a&&b.profile?.friendlyAtRange&&b.mesh?.visible!==false&&dist(a,b)<5&&collisionSegmentClear(a,b,world.boxes||[],world.circles||[],0)))anim='idle';
 if(life.mode==='edge')anim='special';
 const scan=life.mode==='survey'||life.mode==='listen'||life.mode==='watch';
 let angle=life.look+(scan?Math.sin(life.elapsed*(life.mode==='listen'?.8:.5))*.65:0);
 if(life.mode==='work'&&!goal&&life.workFacingSerial!==life.serial){
  // Turn toward a nearby physical work surface where one exists.
  const objects=[...(world.boxes||[]),...(world.circles||[])];
  let best=null,near=3.3;
  for(const p of objects){const d=dist(a,p);if(d<near&&d>.6){best=p;near=d;}}
  if(best)life.workAngle=Math.atan2(best.z-a.z,best.x-a.x);else life.workAngle=life.look;life.workFacingSerial=life.serial;
 }
 if(life.mode==='work'&&!goal)angle=life.workAngle??angle;
 return {mode:life.mode,phase,goal,anim,face:{x:Math.cos(angle),z:Math.sin(angle)},speed:role.pace*(.83+.25*life.curiosity)};
}

// Split locally communicating packmates across distinct approaches. Their
// reference is their OWN sensory estimate, never the hidden player's X/Z.
export function jawieApproach(a,target,actors,world={},opts={}){
 if(a.kind!=='jawie'||!a.pack||!a.mem?.hasLast)return target;
 const members=actors.filter(b=>b.kind==='jawie'&&b.pack===a.pack&&b.mem?.alert==='chase'&&dist(a,b)<13)
   .sort((p,q)=>String(p.id).localeCompare(String(q.id)));
 const slot=members.findIndex(b=>b===a);
 if(members.length<2||slot<0||slot===0)return target;
 const dx=target.x-a.x,dz=target.z-a.z,d=Math.hypot(dx,dz);
 if(d<4.2||d>13)return target;
 const lateral=Math.min(3,(d-3)*.58)*(slot%2?1:-1);
 const point={x:target.x-dz/d*lateral,z:target.z+dx/d*lateral};
 if(!inside(point,world.bounds)||!safeSegment(a,point,opts.safeZones)||!collisionSegmentClear(point,point,world.boxes||[],world.circles||[],.45))return target;
 return point;
}
