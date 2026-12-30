// Sprite-only reactions. Actor movement, pathfinding and collision stay authoritative.
import {clearContact} from '../../src/station/enemy_contact.js';
const url=name=>new URL('./reactions/'+name,import.meta.url).href;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};

const urgentVoice = key => key==='Bimo_warning'||key==='Shu-Hiss'||key==='Shu-Yowl';
export function companionAudio(ac,out){
 const clips=new Map(),last=new Map(),active=new Map();
 for(const key of ['Shu-Hiss','Shu-Yowl','Shu_greeting','Shu_hiding','Shu_soft_reply','Bimo_greeting','Bimo_warning','Bimo_shed_whimper']){
  fetch(url(key+'.wav')).then(r=>r.arrayBuffer()).then(a=>ac.decodeAudioData(a)).then(b=>clips.set(key,b)).catch(()=>{});
 }
 // One voice per animal. Different alarm and social clips otherwise layer
 // on top of each other when a player immediately pets or greets the animal.
 // An alarm may interrupt social sounds; social sounds must not mask danger.
 return (key,d=0,gap=2,spatial={})=>{
  const b=clips.get(key);
  if(!b||ac.state!=='running'||d>15)return false;
  if(ac.currentTime-(last.get(key)??-Infinity)<gap)return true;
  const animal=key.startsWith('Bimo')?'Bimo':'Shu',urgent=urgentVoice(key);
  const playing=active.get(animal);
  if(playing&&playing.until>ac.currentTime){
   if(!urgent||playing.urgent)return true;
   playing.stop();
  }
  last.set(key,ac.currentTime);
  const s=ac.createBufferSource(),gain=ac.createGain();
  const pan=spatial.pan==null?null:ac.createStereoPanner?.();
  const level=Number.isFinite(spatial.gain)?clamp(spatial.gain):1;
  const entry={until:ac.currentTime+b.duration,urgent};
  let cleared=false;
  const clear=()=>{
   if(cleared)return;cleared=true;
   if(active.get(animal)===entry)active.delete(animal);
   s.disconnect();gain.disconnect();pan?.disconnect();
  };
  entry.stop=()=>{try{s.stop();}catch{}clear();};
  s.onended=clear;
  s.buffer=b;gain.gain.value=level*.67/(1+.14*Math.max(0,d-2));
  s.connect(gain);
  if(pan){pan.pan.value=Math.max(-1,Math.min(1,spatial.pan));gain.connect(pan);pan.connect(out);}else gain.connect(out);
  active.set(animal,entry);s.start();return true;
 };
}

export function reactionFrames(T,cat){
 const image=new Image(),w=cat?144:224,h=cat?160:176,cols=cat?12:4;
 // One reusable GPU texture per actor. Never allocate a texture per animation frame.
 const c=document.createElement('canvas');c.width=w;c.height=h;
 const g=c.getContext('2d'),tex=new T.CanvasTexture(c);
 tex.magFilter=tex.minFilter=T.NearestFilter;tex.generateMipmaps=false;
 let ready=false,prev=-1;
 image.onload=()=>{ready=image.width===w*cols&&image.height===h*(cat?12:1)};
 image.src=url(cat?'Shu-Alert.png':'Bimo-Bite.png');
 const f={tex,w,h,bx:cat?72:111,by:cat?150:150};
 return i=>{
  if(!ready)return null;
  if(prev!==i){
   g.clearRect(0,0,w,h);g.drawImage(image,i%cols*w,Math.floor(i/cols)*h,w,h,0,0,w,h);
   tex.needsUpdate=true;prev=i;
  }
  return f;
 };
}

export function threat(a,p,dog,world){
 return a?.mesh?.visible && !a.developerSpawned && !a.phase && !a.burst && !a.departed &&
  !a.stun&&!a.retreat&&!a.specialMove&&a.state!=='spent'&&a.atkT>0&&
  a.profile?.category==='husk'&&!a.profile.sightingOnly&&!a.profile.presenceOnly&&
  !a.profile.neverAttack&&a.kind!=='infected_talk'&&dist(p,a)<3.1&&dist(dog,a)<2.35&&
  clearContact(dog,a,world)&&clearContact(p,a,world);
}
export function rescueTarget(actors,p,dog,world,hp,staggered){
 const danger=actors.filter(a=>a.mesh?.visible&&a.profile?.category==='husk'&&
   !a.developerSpawned&&!a.burst&&!a.departed&&!a.phase&&!a.profile.neverAttack&&
   (a.atkT>0||a.mem?.alert==='chase')&&dist(a,p)<4&&clearContact(p,a,world));
 if(hp>40&&!staggered&&danger.length<2)return;
 return danger.filter(a=>threat(a,p,dog,world)).sort((a,b)=>dist(a,dog)-dist(b,dog))[0];
}
export function perchFor(dog,props,world){
 for(const o of props){
  const d=dist(o,dog);
  if(d<.7||d>1.95||!o.sprite.visible)continue;
  const approach={boxes:world.boxes.filter(b=>b!==o.solid),circles:world.circles.filter(c=>c!==o.solid)};
  if(clearContact(dog,o,approach))return o;
 }
}
export function motionAt(action,t){
 if(action==='bite'){
  const travel=smooth(t/.19)*(1-smooth((t-.26)/.34));
  return {travel,height:.23*Math.sin(clamp(t/.5)*Math.PI),jaw:t<.06?0:t<.12?1:t<.21?2:3};
 }
 const travel=smooth(t/.42)*(1-smooth((t-1.18)/.42));
 const air=t<.42?t/.42:(t-1.18)/.42;
 return {travel,height:.44*Math.sin(clamp(air)*Math.PI),air:air>0&&air<1};
}
export function interrupt(a){
 a.atkT=0;a.cool=Math.max(1.35,a.cool||0);a.stun=.85;a.jolt=.16;
 a.vx=a.vz=0;
}
