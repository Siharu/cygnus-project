// Reproducible day-long diagnostic. Native actor update and Three scene
// objects, no WebGL/texture decoding. Not a recorded gameplay session.
import * as T from '../lib/three-r187/build/three.module.js';
import {createEnemies} from '../src/station/enemies.js';
import {DAILY_ROLES} from '../src/station/enemy_daily.js';
import {ENEMY_SHEETS,ENEMY_PROFILES} from '../src/station/enemy_roster.js';
import {sampleDayNight} from '../src/station/day_night.js';
globalThis.document={createElement(){const canvas={width:1,height:1};const data=(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)});const grad={addColorStop(){}};
 const g=new Proxy({canvas,getImageData:(x,y,w,h)=>data(w,h),createImageData:data,createRadialGradient:()=>grad,createLinearGradient:()=>grad,measureText:()=>({width:1})},{get:(o,k)=>k in o?o[k]:()=>{}});canvas.getContext=()=>g;return canvas;}};
globalThis.Image=class{width=6;height=8;set src(v){this.onload?.();}};
const traces=[];
for(const kind of Object.keys(DAILY_ROLES)){
 const enemies=createEnemies({T,sc:new T.Scene(),say(){},sfx(){}});
 const ctx={dev:true,devHere:true,here:false,map:8,view:0,P:{x:0,z:0,hx:0,hz:1},bounds:{x0:-55,x1:55,z0:-55,z1:55},boxes:[],circles:[],lights:[],col:()=>{},elev:()=>0,daylight:0,reduced:true,moving:false};
 const result=enemies.spawnDeveloper(kind,1,ctx);
 if(!result.ok)throw Error(kind+': '+result.reason);
 enemies.update(.05,ctx);const a=enemies.actors[0];
 // Observer far away; creature still runs through native runtime.
 ctx.P.x=48;ctx.P.z=-48;
 if(kind==='glowbub')ctx.lights=[{x:a.x+1.1,z:a.z+1.1,I:1,R:12}];
 const samples=[];let x=a.x,z=a.z,distance=0,activeTicks=0;
 for(let n=0;n<9600;n++){
  const hour=n/400,tod=sampleDayNight(hour),weather=hour>=14&&hour<16?'rain':'clear';
  enemies.update(.1,{...ctx,TOD:{...tod,hour},daylight:tod.daylight,lampFactor:tod.lampFactor,
   WX:{name:weather,rain:weather==='rain'?.78:0},coverAt:()=>0});
  distance+=Math.hypot(a.x-x,a.z-z);x=a.x;z=a.z;
  if(a.mesh.visible)activeTicks++;
  if(n%100===0)samples.push({hour,mode:a.mesh.visible?(a.dailyLife.mode||'idle'):'inactive',x,z,active:a.mesh.visible});
 }
 traces.push({kind,name:ENEMY_PROFILES[kind].name,personality:a.dailyLife.personality,distance,activeTicks,samples,sheet:ENEMY_SHEETS[kind].idle});
 enemies.clearDeveloper();
}
console.log(JSON.stringify(traces,null,2));
