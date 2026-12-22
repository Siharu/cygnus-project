// The atmospheric sky flock and the actual foraging birds share one policy:
// calm light rain is tolerable, heavy rain/thunder/squalls call for roosting.
const wetWeather=new Set(['rain','storm','black']);
const unit=x=>Math.max(0,Math.min(1,x));
const move=(a,b,t)=>a+(b-a)*t;
const wind=e=>e.windNow??e.wind??0;
export function birdsNeedShelter(e={}){
 return wetWeather.has(e.name)||e.rain>=.43||e.black>.15||e.storm>.6||
  wind(e)>2.75||e.flash>.5||e.climate?.alarm>.62;
}
export function birdsMayReturn(e={}){
 return !birdsNeedShelter(e)&&(e.rain??0)<=.34&&wind(e)<2.4&&
  (e.flash??0)<.3&&(e.climate?.alarm??0)<.46;
}

// Sky flight state never draws the flock until its first real weather sample.
// The sky flock does not restart at a random point in the middle of a storm.
export function createSkyFlockWeather(){return {alpha:0,phase:0,last:null,quiet:0,roost:false};}
export function stepSkyFlockWeather(s,t,e){
 const unsafe=birdsNeedShelter(e),safe=birdsMayReturn(e);
 if(s.last===null){
  s.last=t;s.phase=((t% (330/3.4))+(330/3.4))%(330/3.4);
  s.roost=!safe;s.alpha=s.roost?0:1;s.quiet=0;
 }else{
  const dt=Math.max(0,Math.min(.1,t-s.last));s.last=t;
  if(unsafe){s.roost=true;s.quiet=0;}
  if(s.roost){
   s.alpha=Math.max(0,s.alpha-dt/1.8);
   if(s.alpha===0){
    s.phase=0;s.quiet=safe?s.quiet+dt:0;
    if(s.quiet>=4.0){s.roost=false;s.quiet=0;}
   }else s.phase+=dt;
  }else{
   // Fade back in from beyond the edge of the normal view, rather than
   // teleporting a complete formation into the centre of the vista.
   s.alpha=Math.min(1,s.alpha+dt/2.2);s.phase+=dt;
  }
 }
 const x=((s.phase*3.4)%330)-150;
 const edge=unit((x+150)/16)*unit((180-x)/22);
 return {x,alpha:s.alpha*edge,drop:(1-s.alpha)*7.4,phase:s.phase};
}
function home(c){
 c.x=c.hx;c.z=c.hz;c.y=c.hy||0;c.state=c.home||'peck';
 c.k=0;c.hopT=0;c.gone=0;c.next=1.1;
}
function rest(c){
 c.roost='resting';c.roostAlpha=0;c.roostQuiet=0;home(c);
}
// Weather interruptions precede the normal ground/perch/flight behaviour.
// Cull-hidden birds are roosted immediately; a visible bird gets a short,
// low retreat, no new high ascent. Return timings stagger per individual.
export function stepLocalBirdWeather(c,dt,e,{visible=false,homeDistance=Infinity}={}){
 const unsafe=birdsNeedShelter(e),safe=birdsMayReturn(e);
 if(unsafe&&(!c.roost||c.roost==='returning')){
  const alpha=c.roost==='returning'?c.roostAlpha:1;
  if(!visible||alpha<.02||c.state==='gone'){rest(c);}
  else{
   const airborne=c.state==='fly'||c.y>(c.hy||0)+.2;
   const away=Math.atan2(c.z-(e.P?.z??c.hz-1),c.x-(e.P?.x??c.hx));
   const direction=airborne&&Number.isFinite(c.vx+c.vz)?Math.atan2(c.vz,c.vx):away;
   c.roost='leaving';c.roostAlpha=alpha;c.roostQuiet=0;
   // A departure fades while the animal moves downwind/out of the exposed
   // area. Perched or flying birds glide down; ground foragers make low hops.
   c.roostLeave={x:c.x,y:c.y,z:c.z,angle:direction,airborne,alpha,t:0};
  }
 }
 if(!c.roost)return null;
 if(c.roost==='leaving'){
  // A map transition or cull already took this retreat out of sight.
  // Finish roosting offscreen instead of resuming the old flight on reentry.
  if(!visible){rest(c);return {visible:false,alpha:0};}
  const q=c.roostLeave;q.t+=dt;
  const u=unit(q.t/1.55),distance=q.airborne?3.2:c.abs?1.8:1.2;
  c.x=q.x+Math.cos(q.angle)*distance*u;c.z=q.z+Math.sin(q.angle)*distance*u;
  c.left=Math.cos(q.angle)-Math.sin(q.angle)<0;
  c.y=q.airborne||c.abs?Math.max(0,q.y-Math.min(q.y,2.2)*u):q.y*(1-u)+.12*Math.sin(u*Math.PI);
  c.roostAlpha=q.alpha*(1-u)**1.4;
  if(u>=1){rest(c);return {visible:false,alpha:0};}
  return {visible:true,alpha:c.roostAlpha,frame:q.airborne||c.abs?4+(Math.floor(q.t*9)&1):3};
 }
 if(c.roost==='resting'){
  c.roostQuiet=safe?c.roostQuiet+dt:0;
  if(c.roostQuiet<4+(c.returnAt??.35)*6||homeDistance<8.5)return {visible:false,alpha:0};
  home(c);
  if(homeDistance>40){
   // Nobody sees an already-roosted bird resume off camera.
   c.roost=null;c.roostAlpha=1;return {visible:false,alpha:1};
  }
  c.roost='returning';c.roostAlpha=0;
 }
 if(c.roost==='returning'){
  // If a person or companion approaches during the emergence, tuck back
  // into cover; don't spawn a bird underneath the player.
  if(homeDistance<6){rest(c);return {visible:false,alpha:0};}
  c.roostAlpha=unit(c.roostAlpha+dt/1.35);
  if(c.roostAlpha>=1)c.roost=null;
  return {visible:true,alpha:c.roostAlpha,frame:0};
 }
 return {visible:false,alpha:0};
}
