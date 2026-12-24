// Authored duel framing: north-facing vista, stable ground axes, no spin or
// lock-on camera whiplash. The orthographic projection keeps sprite scale and
// contact distance readable. All numbers are world-space, not device pixels.
import * as bossGeometry from './secret_boss_fsm.js';
export const SECRET_CAMERA_YAW=.26;
export const SECRET_CAMERA_ELEV=24*Math.PI/180;
export const SECRET_REVEAL_ELEV=12*Math.PI/180;
export const SECRET_CAMERA_DISTANCE=36;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const lerp=(a,b,t)=>a+(b-a)*t;
const valid=a=>a&&Number.isFinite(a.x)&&Number.isFinite(a.z);
const s=Math.sin(SECRET_CAMERA_YAW),c=Math.cos(SECRET_CAMERA_YAW);
const right=(x,z)=>x*c-z*s;
const smooth=u=>{u=clamp(u,0,1);return u*u*(3-2*u)};
const bossScale=()=>Number.isFinite(bossGeometry.SECRET_BOSS_SCALE)?bossGeometry.SECRET_BOSS_SCALE:1;
// This is a presentation envelope, never damage geometry. The body is scaled
// once at the creature root; the contact adapter reports local rig points
// plus its scale, applied exactly once when projecting those points.
export function secretBodyFrame(phase=1){
 const k=bossScale();
 return {height:(phase===3?7.6:phase===2?6.25:5.6)*k,radius:(phase===3?3.5:phase===2?2.85:2.75)*k};
}
export function secretCameraHazardPoints(a){
 if(!a||!valid(a))return [];
 const out=[],add=(x,z)=>{if(Number.isFinite(x)&&Number.isFinite(z))out.push({x,z});};
 if(a.shape==='line'&&Number.isFinite(a.tx)&&Number.isFinite(a.tz)&&Number.isFinite(a.width)){
  const dx=a.tx-a.x,dz=a.tz-a.z,len=Math.hypot(dx,dz);if(len<1e-6)return out;
  const ux=dx/len,uz=dz/len,nx=-uz*a.width,nz=ux*a.width,start=a.laneStartPad||0,end=a.laneEndPad||0;
  for(let i=0;i<=12;i++){const d=lerp(-start,len+end,i/12);add(a.x+ux*d+nx,a.z+uz*d+nz);add(a.x+ux*d-nx,a.z+uz*d-nz);}
 }else if(['circle','ring','wave','sector'].includes(a.shape)&&Number.isFinite(a.radius)){
  const wave=a.shape==='wave',circle=a.shape==='circle',sector=a.shape==='sector',ring=a.shape==='ring';
  const x=circle?a.tx:a.x,z=circle?a.tz:a.z,r=a.radius+(wave?(a.waveHalfWidth??.45)+.4:0);
  const gap=wave?(a.gapHalfAngle||0):ring?a.halfAngle:0;
  const start=sector?a.angle-a.halfAngle:gap>0?a.gap+gap:0,span=sector?2*a.halfAngle:gap>0?Math.PI*2-2*gap:Math.PI*2;
  for(let i=0;i<=40;i++){const t=start+span*i/40;add(x+Math.sin(t)*r,z+Math.cos(t)*r);}
  if(ring||wave){const inner=wave?Math.max(0,a.inner-(a.waveHalfWidth??.45)-.4):a.inner;for(let i=0;i<=24;i++){const t=start+span*i/24;add(x+Math.sin(t)*inner,z+Math.cos(t)*inner);}}
  if(sector)for(const t of [start,start+span])for(let i=0;i<8;i++)add(x+Math.sin(t)*r*i/8,z+Math.cos(t)*r*i/8);
 }
 return out;
}
export function secretScreenMove({right:r=0,left:l=0,up:u=0,down:d=0}={},yaw=SECRET_CAMERA_YAW){
  const x=(r?1:0)-(l?1:0),y=(u?1:0)-(d?1:0),n=Math.hypot(x,y);
  if(!n)return {x:0,z:0};
  const c=Math.cos(yaw),s=Math.sin(yaw);
  return{x:(x*c-y*s)/n,z:(-x*s-y*c)/n};
}

export function secretCameraShot(player,boss,{aspect=16/9,zoom=1,arena,previous=null,dt=0,calm=false,elev=()=>0}={}){
  const asp=clamp(Number.isFinite(aspect)?aspect:16/9,.37,3.2),mag=clamp(Number.isFinite(zoom)?zoom:1,1,1.5);
  const p=valid(player)?player:(arena?.center||{x:0,z:0});
  const b=valid(boss)&&boss.visible!==false&&['fall','combat','transition','victory'].includes(boss.stage)?boss:null;
  const arenaFloor=(x,z)=>{const y=elev(x,z);return Number.isFinite(y)?y:0;};
  const py=arenaFloor(p.x,p.z);
  // The traversal shot reveals the valley; the omen begins the tilt without
  // revealing the dormant creature's coordinates. Keep a single fixed yaw
  // so releasing/holding a movement input is identical in either shot.
  const stage=boss?.stage,progress=Number.isFinite(boss?.progress)?boss.progress:0;
  let duel=stage==='omen'?smooth(progress):b?1:0;
  // The reward remains legible among the low foreground plants. On victory
  // and while walking the defeated arena disk, keep the proven unoccluded
  // duel pitch even after the creature disappears; restore the vista while
  // the Drifter climbs the corridor away from the arena.
  const center=valid(arena?.center)?arena.center:valid(boss?.center)?boss.center:{x:8000,z:8000};
  const radius=Number.isFinite(arena?.radius)?arena.radius:17;
  const outside=Math.hypot(p.x-center.x,p.z-center.z)-radius;
  if(stage==='victory')duel=1;
  if(stage==='defeated')duel=1-smooth(outside/5);
  // Reduced-motion uses two stable compositions, not a choreographed tilt.
  if(calm)duel=stage==='omen'||stage==='victory'||b||stage==='defeated'&&outside<2.5?1:0;
  const desiredElevation=lerp(SECRET_REVEAL_ELEV,SECRET_CAMERA_ELEV,duel);
  const tiltEase=1-Math.exp(-Math.max(0,Math.min(.1,dt))*4.8);
  const elevation=previous&&!calm?lerp(previous.elevation??desiredElevation,desiredElevation,tiltEase):desiredElevation;
  const se=Math.sin(elevation),ce=Math.cos(elevation);
  const vertical=(x,y,z)=>y*ce-(x*s+z*c)*se;
  const w=b?(b.stage==='fall'?.50:b.stage==='victory'?.43:.52):0;
  const by=b?arenaFloor(b.x,b.z)+Math.max(0,Math.min(10.8,b.y||0)):0;
  const body=b?secretBodyFrame(b.phase):{height:0,radius:0},h=body.height;
  const scenicY=py+7.05-(mag-1)*3.5,scenicZ=p.z-7.5+(mag-1)*5;
  let tx=lerp(p.x,b?.x??p.x,w*duel),tz=lerp(scenicZ,b?lerp(p.z,b.z,w):p.z,duel);
  let ty=lerp(scenicY,b?lerp(py+1.12,by+h*.50,w)+.37:py+2.4,duel);
  if(b){
    // The large creature occupies much more screen width than Drifter.
    // Center the projected silhouette bounds, not the arithmetic midpoint
    // of the roots. This recovers portrait magnification without clipping.
    const pr=right(p.x,p.z),br=right(b.x,b.z);
    const midR=(Math.min(pr-.62,br-body.radius)+Math.max(pr+.62,br+body.radius))*.5;
    const dR=midR-right(tx,tz);tx+=c*dR;tz-=s*dR;
    const pl=vertical(p.x,py,p.z)-.62*se,ph=vertical(p.x,py+2.4,p.z)+.62*se;
    const bl=vertical(b.x,by,b.z)-body.radius*se,bh=vertical(b.x,by+h,b.z)+body.radius*se;
    const midV=(Math.min(pl,bl)+Math.max(ph,bh))*.5;
    ty+=(midV-vertical(tx,ty,tz))/ce;
  }
  const k=calm?1:1-Math.exp(-Math.max(0,Math.min(.1,dt))*7.8);
  let x=previous?lerp(previous.x,tx,k):tx,y=previous?lerp(previous.y,ty,k):ty,z=previous?lerp(previous.z,tz,k):tz;
  // This is the existing combat catch-up safeguard, kept intact. During
  // the omen, only gradual easing is used as neither fighter is at risk.
  if(b&&Math.hypot(x-tx,z-tz)>2.8){x=lerp(x,tx,.55);z=lerp(z,tz,.55);}
  if(b&&Math.abs(y-ty)>1.2)y=lerp(y,ty,.65);
  const oldMin=lerp(11.8,8.25,duel);
  let half=oldMin/mag;
  const margin=b?.stage==='combat'?.88:.80;
  const include=(a,foot,height,rad)=>{
    const rx=right(a.x-x,a.z-z),low=vertical(a.x-x,foot-y,a.z-z),hi=vertical(a.x-x,foot+height-y,a.z-z);
    half=Math.max(half,(Math.abs(rx)+rad+.45)/(asp*margin), (Math.max(Math.abs(low),Math.abs(hi))+rad*se+.42)/margin);
  };
  include(p,py,2.4,.62);
  if(b)include(b,by,h,body.radius);
  function fitContact(contact,nearOnly=false){
   if(contact?.root&&contact.arms?.length){
    const a=b.attack?.angle??b.faceAngle??0,cs=Math.cos(a),sn=Math.sin(a),base=arenaFloor(contact.root.x,contact.root.z)+(b.y||0);
    const k=Number.isFinite(contact.scale)?contact.scale:1;
    for(const limb of contact.arms)for(const q of [limb.elbow,limb.wrist]){
      if(!q||![q.x,q.y,q.z].every(Number.isFinite))continue;
      const wx=contact.root.x+(q.x*cs+q.z*sn)*k,wz=contact.root.z+(-q.x*sn+q.z*cs)*k,r=(limb.radius??.4)*k;
      if(nearOnly&&Math.hypot(wx-p.x,wz-p.z)>7.2)continue;
      include({x:wx,z:wz},base+q.y*k-r,2*r,r);
    }
   }
  }
  if(b?.stage==='combat'&&b.mode==='active'&&b.attack?.physical)fitContact(bossGeometry.phaseOneContactPose?.(b.attack,clamp(b.progress??0,0,1)));
  const actorHalf=half;
  // On portrait, demanding that every remote edge of a large shockwave
  // remain in view would make the Drifter tiny. Keep local danger and an
  // ordinary movement choice visible, excluding far unreachable scenery.
  // Preframe during the tell; hard physical limb safety is handled above.
  if(b?.stage==='combat'&&b.attack&&['feint','tell','active'].includes(b.mode)){
    // Prepare for the visible committed limbs while the player has a tell,
    // instead of waiting for the first active-frame safety expansion.
    if(b.attack.physical&&b.mode!=='active')for(const u of [0,.25,.5,.75,1])fitContact(bossGeometry.phaseOneContactPose?.(b.attack,u),true);
    for(const q0 of secretCameraHazardPoints(b.attack)){
      const q={...q0};if(arena?.col)arena.col(q,.4);
      if(Math.hypot(q.x-p.x,q.z-p.z)>5.8)continue;
      const rx=right(q.x-x,q.z-z),vy=vertical(q.x-x,arenaFloor(q.x,q.z)-y,q.z-z);
      half=Math.max(half,(Math.abs(rx)+.25)/(.91*asp),(Math.abs(vy)+.24)/.91);
    }
  }
  // The setting enlarges actors until doing so would clip the other combatant.
  // An immediate safety expansion avoids an offscreen leap/charge. Easing
  // only inward prevents constant breathing on close-range attacks.
  // Very narrow portrait screens occasionally need more than the desktop
  // cap to keep a long committed lunge visible at 150% accessibility zoom.
  // The larger allowance is used only if the existing fit requires it.
  const maxHalf=clamp(28*Math.max(1,.50/asp),28,38);
  let halfHeight=clamp(half,4.8,maxHalf);
  if(previous&&!calm&&halfHeight>previous.halfHeight&&actorHalf<halfHeight){
    halfHeight=Math.max(Math.min(maxHalf,actorHalf),lerp(previous.halfHeight,halfHeight,1-Math.exp(-Math.max(0,dt)*5.5)));
  }
  if(previous&&!calm&&previous.halfHeight>halfHeight)halfHeight=lerp(previous.halfHeight,halfHeight,1-Math.exp(-Math.max(0,dt)*2.5));
  return{x,y,z,halfHeight,yaw:SECRET_CAMERA_YAW,elevation,target:{x,y,z},
    position:{x:x+s*ce*SECRET_CAMERA_DISTANCE,y:y+se*SECRET_CAMERA_DISTANCE,z:z+c*ce*SECRET_CAMERA_DISTANCE}};
}

// A grounded, damage-free torso separation. During the true middle roll or
// airborne leap the body is not solid. Resolve against the same arena clamp
// used by movement; try a nearby tangential direction rather than getting
// pinned inside an invisible circle at the boundary. Never teleport.
// The physical torso grows, but the Drifter's .4m body and clearance do not.
export const SECRET_TORSO_RADIUS=(bossGeometry.SECRET_BOSS_CFG?.bodyRadius??.85)+.4+.11;
export function separateSecretBody(player,boss,{evading=false,clampWorld=()=>{},before=player}={}){
  if(!valid(player)||!valid(boss)||evading||boss.visible===false||boss.y>.14||
    !['combat','transition'].includes(boss.stage)||
    (boss.stage==='combat'&&!['idle','recovery','reposition','orient','watch','pond-retreat','pond-drink'].includes(boss.mode)))return false;
  const r=SECRET_TORSO_RADIUS,dx=player.x-boss.x,dz=player.z-boss.z,d=Math.hypot(dx,dz);
  if(d>=r-1e-6)return false;
  const vx=valid(before)?before.x-boss.x:0,vz=valid(before)?before.z-boss.z:0;
  const a=d>.01?Math.atan2(dz,dx):Math.hypot(vx,vz)>.01?Math.atan2(vz,vx):Math.atan2(player.hz||1,player.hx||0);
  for(const delta of [0,.24,-.24,.49,-.49,.76,-.76,1.02,-1.02,1.30,-1.30,1.57,-1.57,2.09,-2.09,2.6,-2.6,Math.PI]){
    const q={x:boss.x+Math.cos(a+delta)*r,z:boss.z+Math.sin(a+delta)*r};
    clampWorld(q,.4);
    if(Math.hypot(q.x-boss.x,q.z-boss.z)<r-.045)continue;
    const jump=Math.hypot(q.x-player.x,q.z-player.z),step=Math.min(1,.88/Math.max(.001,jump));
    const pos={x:lerp(player.x,q.x,step),z:lerp(player.z,q.z,step)};
    clampWorld(pos,.4);
    if(Math.hypot(pos.x-boss.x,pos.z-boss.z)<=d+.01||Math.hypot(pos.x-player.x,pos.z-player.z)>1.05)continue;
    player.x=pos.x;player.z=pos.z;return true;
  }
  // No valid free point in a pinched arena corner: preserve the collision-
  // resolved position rather than forcing passage through the scenery.
  return false;
}
