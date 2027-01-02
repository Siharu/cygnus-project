import {layout} from '../../../src/station/tide/layout.js'
const L=layout(12),O=L.O, step=.4,q=[L.spawn],seen=new Set(),rec={cells:0,moves:0,teleports:0,overshoot:0,firstTeleport:null,firstOvershoot:null,max:0}
function fix(a){const p={...a};L.col(p,.4);L.col(p,.4);return p}
function legal(a){const p=fix(a);return Math.hypot(p.x-a.x,p.z-a.z)<1e-7}
const {x:x0,z:z0}=L.spawn
for(let i=0;i<q.length;i++){
 const {x,z}=q[i];if(!legal({x,z}))continue;rec.cells++
 for(let s=0;s<8;s++){let t=s*Math.PI*2/8,dx=Math.cos(t)*.24,dz=Math.sin(t)*.24,b={x:x+dx,z:z+dz};const p=fix(b),d=Math.hypot(p.x-x,p.z-z);rec.moves++;rec.max=Math.max(rec.max,d)
 if(d>1){rec.teleports++;rec.firstTeleport??={from:[x-O,z-O],intended:[dx,dz],to:[p.x-O,p.z-O],distance:d}}
 else if(d>.240001){rec.overshoot++;rec.firstOvershoot??={from:[x-O,z-O],intended:[dx,dz],to:[p.x-O,p.z-O],distance:d}}
 }
 for(let [dx,dz]of[[0,step],[0,-step],[step,0],[-step,0]]){const p={x:x+dx,z:z+dz},key=Math.round((p.x-x0)/step)+','+Math.round((p.z-z0)/step);if(seen.has(key))continue;seen.add(key);if(legal(p))q.push(p)}
}
console.log(JSON.stringify(rec,null,2))
