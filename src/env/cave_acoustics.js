import {CAVE_LAYOUT,CAVE_CHAMBERS} from '../station/cave_layout.js';
const CELL=CAVE_LAYOUT.cell,snap=v=>Math.floor(v/CELL+.5);
let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity;
for(const [x,z] of CAVE_LAYOUT.tiles){const gx=snap(x),gz=snap(z);minX=Math.min(minX,gx);maxX=Math.max(maxX,gx);minZ=Math.min(minZ,gz);maxZ=Math.max(maxZ,gz);}
const W=maxX-minX+1,H=maxZ-minZ+1,N=W*H,walk=new Uint8Array(N);
function index(gx,gz){return gx<minX||gx>maxX||gz<minZ||gz>maxZ?-1:(gz-minZ)*W+gx-minX;}
const cx=i=>(i%W+minX)*CELL,cz=i=>(Math.floor(i/W)+minZ)*CELL;
for(const [x,z] of CAVE_LAYOUT.tiles)walk[index(snap(x),snap(z))]=1;
function field(x,z){
 const start=index(snap(x),snap(z)),steps=new Int16Array(N),next=new Int32Array(N),queue=new Int32Array(N);steps.fill(-1);next.fill(-1);
 if(start<0||!walk[start])return {x,z,steps,next,start:-1};
 steps[start]=0;next[start]=start;queue[0]=start;let head=0,tail=1;
 while(head<tail){const i=queue[head++],gx=i%W+minX,gz=Math.floor(i/W)+minZ;
  for(const j of [index(gx-1,gz),index(gx+1,gz),index(gx,gz-1),index(gx,gz+1)])if(j>=0&&walk[j]&&steps[j]<0){steps[j]=steps[i]+1;next[j]=i;queue[tail++]=j;}
 }
 return {x,z,steps,next,start};
}
const sources=[['seep',10.5,.48,.46,.022],['grotto',13,.70,.70,.028],['canopy',33,.46,.96,.023]].map(([id,range,rate,tail,gain])=>{const c=CAVE_CHAMBERS.find(v=>v.id===id);return c?{id,range,rate,tail,gain,...field(c.x,c.z)}:null;}).filter(Boolean);
// A separate ceiling seep is audible only along connected open floor.
sources.push({id:'canopy-aperture',range:26,rate:.58,tail:1,gain:.027,...field(83,-19)});
const entrance=field(...CAVE_LAYOUT.entrance);
const clamp=x=>Number.isFinite(x)?Math.max(0,Math.min(1,x)):0;
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t);};
function tile(x,z){return Number.isFinite(x)&&Number.isFinite(z)?index(snap(x),snap(z)):-1;}
function pathDistance(f,i,x,z){if(i<0||f.steps[i]<0)return Infinity;if(i===f.start)return Math.hypot(x-f.x,z-f.z);return f.steps[i]*CELL+Math.hypot(x-cx(i),z-cz(i))+Math.hypot(f.x-cx(f.start),f.z-cz(f.start));}
export function caveAcousticDistance(id,x,z){const f=sources.find(v=>v.id===id);return f?pathDistance(f,tile(x,z),x,z):Infinity;}
export function sampleCaveAcoustics(x,z,rightX=1,rightZ=0,out={}){
 out.active=false;out.source=null;out.distance=Infinity;out.rate=0;out.gain=0;out.tail=0;out.pan=0;out.roomTone=.003;out.thunderGain=.018;out.thunderLP=96;
 const i=tile(x,z);if(i<0||!walk[i])return out;out.active=true;
 const mouth=smooth(1-pathDistance(entrance,i,x,z)/9);out.thunderGain+=.105*mouth;out.thunderLP+=100*mouth;
 let best=null,bestScore=0,bestWeight=0,bestDist=Infinity;
 for(const f of sources){const d=pathDistance(f,i,x,z),w=smooth(1-d/f.range),score=w*f.rate;if(score>bestScore){best=f;bestScore=score;bestWeight=w;bestDist=d;}}
 if(!best){if(pathDistance(entrance,i,x,z)>6){out.source='passage';out.rate=.065;out.gain=.008;out.tail=.38;}return out;}
 out.source=best.id;out.distance=bestDist;out.rate=bestScore;out.gain=best.gain*bestWeight;out.tail=best.tail*(.5+.5*bestWeight);out.roomTone+=.008*bestWeight;
 const ni=best.next[i],dx=(ni===i?best.x:cx(ni))-x,dz=(ni===i?best.z:cz(ni))-z,len=Math.hypot(dx,dz),rightLen=Math.hypot(rightX,rightZ);
 if(len>1e-5&&rightLen>1e-5)out.pan=Math.max(-.78,Math.min(.78,(dx*rightX+dz*rightZ)/(len*rightLen)*.78*smooth(bestDist/3)));
 return out;
}
export function applyCaveAcoustics(m,a){
 m.indoors=true;m.roofed=1;m.roofKind='concrete';m.openness=m.targetOpenness=0;
 m.rainHissGain=m.rainBodyGain=m.rainLowGain=m.windBodyGain=m.windRustleGain=m.windMoanGain=0;
 m.riverGain=m.surfGain=m.cityGain=m.mastHumGain=m.dripRate=m.creakRate=m.rattleRate=m.cricketRate=0;
 m.leakPan=0;m.roomToneGain=a.roomTone;m.thunderGain=a.thunderGain;m.thunderLP=a.thunderLP;
 return m;
}
export function createCaveDropClock(random=Math.random){
 let next=Infinity,scope=null;const reset=()=>{next=Infinity;scope=null;};
 function tick(now,rate,active,key){
  if(!active||!Number.isFinite(now)||!Number.isFinite(rate)||rate<.035){reset();return false;}
  if(scope!==key||!Number.isFinite(next)){scope=key;next=now+.65+clamp(random())*1.15;return false;}
  if(now<next)return false;
  next=now+Math.max(1.35,Math.min(14,(1.1+2.4*clamp(random()))/rate));return true;
 }
 return {tick,reset};
}
