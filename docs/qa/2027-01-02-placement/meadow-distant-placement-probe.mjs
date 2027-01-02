// Run from this workspace: node world-placement/meadow-distant-placement-probe.mjs
// Replays original deterministic horizon flower/grass loops and actual exported ridge height.
import {writeFileSync} from 'node:fs';
import {meadowRidgeGroundAt} from '../../../src/station/village_meadow_landscape.js';
import {villageElevationLocal,VILLAGE_LOCAL_BOUNDS} from '../../../src/station/village_layout.js';
import {meadowDrift,meadowNoise,MEADOW_LOOK,meadowClearing} from '../../../src/station/meadow_look.js';
const hash=i=>{let x=Math.imul(i ^ 0x51a7c3,1664525);x=Math.imul(x^(x>>>16),0x85ebca6b);return ((x^(x>>>13))>>>0)/4294967296;};
const clamp01=v=>Math.min(1,Math.max(0,v));const smooth=(a,b,x)=>{const k=clamp01((x-a)/(b-a));return k*k*(3-2*k)};
const rows=[];
function add(kind,x,z,h,color=''){
 const ground=villageElevationLocal(x,z),ridge=meadowRidgeGroundAt(x,z,villageElevationLocal),gap=ridge-ground;
 rows.push({kind,x,z,h,color,ground,ridge,gap,top:ground+h*(kind==='flower'?.92:.98),fullyBuried:gap>h*(kind==='flower'?.92:.98)});
}
// village_terrain.js:1457–1465,1506–1513, with queueLowPlant default yRatio=.42.
for(let row=0;row<66;row++)for(let col=0;col<69;col++){
 const seed=row*797+col*103+24103,x=124.5+col*1.65+(hash(seed+3)-.5)*1.14,z=-31+row*1.65+(hash(seed+5)-.5)*1.14;
 const fade=clamp01((x-172)/65),side=clamp01((Math.abs(z-25)-40)/27),density=(1-.48*fade)*(1-.42*side);
 if(hash(seed+1)>density*.92||x<=VILLAGE_LOCAL_BOUNDS.x1)continue;
 const d=meadowDrift(x,z);if(hash(seed+3)>Math.min(.98,d.cover))continue;
 const h=Math.min(.64,(.30+hash(seed+17)*.31)*(.84+.27*d.cover));add('flower',x,z,h,d.color);
}
// village_terrain.js:1529–1534; queueLowPlant excludes meadowClearing>.08 and uses yRatio=.48.
for(let iz=0;iz<63;iz++)for(let ix=0;ix<68;ix++){
 const seed=ix*8171+iz*1213+9179,x=124.5+ix*1.7+(hash(seed+3)-.5)*1.5,z=-28+iz*1.7+(hash(seed+5)-.5)*1.5;
 if(Math.abs(z-25)>51||hash(seed+7)>MEADOW_LOOK.grassDensity*(.39+.35*meadowNoise(x*.10,z*.10,43))*(1-.5*smooth(165,240,x))||meadowClearing(x,z)>.08)continue;
 const h=.66+hash(seed+11)*.43;add('grass',x,z,h);
}
const summaries=Object.fromEntries(['flower','grass'].map(kind=>{
 const a=rows.filter(r=>r.kind===kind),buried=a.filter(r=>r.fullyBuried);
 return [kind,{total:a.length,fullyBuried:buried.length,notFullyBuried:a.length-buried.length,maxGap:Math.max(...a.map(r=>r.gap))}];
}));
writeFileSync(new URL('./meadow-distant-placement.json',import.meta.url),JSON.stringify({source:'3557730/d1853f8 source placement equations; centerline top below ridge at same XZ, not occlusion raster or actual screenshot',summaries,rows},null,2));
writeFileSync(new URL('./meadow-distant-placement.csv',import.meta.url),'kind,x,z,h,color,ground,ridge,gap,top,fullyBuried\n'+rows.map(r=>[r.kind,r.x,r.z,r.h,r.color,r.ground,r.ridge,r.gap,r.top,r.fullyBuried].join(',')).join('\n')+'\n');
console.log(summaries);
