import * as T from '../../../lib/three-r187/build/three.module.js'
import {buildDrift} from '../../../src/station/drift/build.js'
import {SHIP_DECKS} from '../../../src/station/drift/decks.js'
const noop=()=>{}
function makeCanvas(width,height){const g=new Proxy({getImageData:()=>({data:new Uint8ClampedArray(width*height*4)})},{get:(o,k)=>o[k]??noop});return {width,height,getContext:()=>g}}
const results=[]
for(const id of [14,15,18,19,20,21,22,23]){
 const A=await buildDrift({T,sc:new T.Scene(),IM:{},api:{flags:()=>({}),notify:noop,save:noop},id,makeCanvas})
 const step=.20,q=[A.spawn],seen=new Set(),rec={id,cells:0,moves:0,teleports:0,overshoot:0,firstTeleport:null,firstOvershoot:null,max:0,collisionBoxes:A.solid.length,interactions:{}}
 const x0=A.spawn.x,z0=A.spawn.z,O=A.O
 function fix(a){const p={...a};A.col(p,.4);A.col(p,.4);return p}
 function legal(a){const p=fix(a);return Math.hypot(p.x-a.x,p.z-a.z)<1e-7}
 for(let i=0;i<q.length;i++){
   const {x,z}=q[i]; if(!legal({x,z}))continue;rec.cells++
   for(let s=0;s<16;s++){let t=s*Math.PI*2/16,dx=Math.cos(t)*.24,dz=Math.sin(t)*.24,b={x:x+dx,z:z+dz};const p=fix(b),d=Math.hypot(p.x-x,p.z-z);rec.moves++;rec.max=Math.max(rec.max,d)
   if(d>1){rec.teleports++;rec.firstTeleport??={from:[x-O,z-O],intended:[dx,dz],to:[p.x-O,p.z-O],distance:d}}
   else if(d>.240001){rec.overshoot++;rec.firstOvershoot??={from:[x-O,z-O],intended:[dx,dz],to:[p.x-O,p.z-O],distance:d}}
   }
   for(let [dx,dz] of [[0,step],[0,-step],[step,0],[-step,0]]){const p={x:x+dx,z:z+dz},key=Math.round((p.x-x0)/step)+','+Math.round((p.z-z0)/step);if(seen.has(key))continue;seen.add(key);if(legal(p))q.push(p)}
 }
 for(let obj of A.objects){rec.interactions[obj.n]=Math.min(...q.map(p=>Math.hypot(p.x-obj.x,p.z-obj.z)))}
 results.push(rec); console.log(JSON.stringify(rec));
}
