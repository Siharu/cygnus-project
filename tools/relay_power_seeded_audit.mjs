import fs from 'node:fs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {META} from '../src/station/meta.js';import {A} from '../src/station/assets.js';
import {processGate,GEO} from '../src/station/checkpoint.js';
import {footCirc} from '../src/station/perches.js';import {MEADOW} from '../src/station/grassland.js';
import {hidesCottageSteps} from '../src/station/station_yard.js';
import {fenceDist,fenceSolids,clearScenery} from '../src/station/fences.js';
import {relayPowerSceneryConflict,relayPowerLayout} from '../src/station/relay_power.js';
import {stationPositionClear} from '../src/station/station_collision.js';
const manifest=JSON.parse(fs.readFileSync('assets/game/locations/relay_power/manifest.json'));const layout=relayPowerLayout(manifest);
function pixels(path){const output=execFileSync('python',['-c','import sys,struct;from PIL import Image;i=Image.open(sys.argv[1]).convert("RGBA");sys.stdout.buffer.write(struct.pack("<II",*i.size)+i.tobytes())',path],{maxBuffer:32*1024*1024});return {width:output.readUInt32LE(0),height:output.readUInt32LE(4),data:output.subarray(8)};}
const IM=new Proxy({},{get(obj,key){return obj[key]??(obj[key]=pixels(fileURLToPath(A[key])));}});globalThis.document={createElement(){let im;return {getContext(){return {drawImage(i){im=i},getImageData(){return {data:im.data}}};}}}};
const ga='assets/HUB/03_Checkpoint_Gate/Corrected_Crosswise/DRIFTER_Checkpoint_Gate_';const ra=pixels(ga+'Raised_Crosswise.png'),rb=pixels(ga+'Lowered_Crosswise.png');const W=ra.width,H=ra.height;
const {K,U0,V0}=GEO,SX=.7071,SY=.4082,mx=-11.5,mz=9.9;
const L=processGate(ra.data,rb.data,W,H);const zc=GEO.cutZ-mz,band=GEO.cutBand,gg=L.ground;
for(let v=0,i=0;v<H;v++)for(let u=0;u<W;u++,i++){const zr=K/2*((v-V0)/SY-(u-U0)/SX);if(zr<=zc-band)continue;const a=i*4+3;if(!gg[a])continue;if(zr>=zc){gg[a]=0;continue;}const p=(zc-zr)/band,h=((u*73856093)^(v*19349663))>>>0;if((h%1000)/1000>=p*p*(3-2*p))gg[a]=0;}
function bboxA(arr,pad){let x0=W,y0=H,x1=-1,y1=-1;for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(arr[(y*W+x)*4+3]>40){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);}return [Math.max(0,x0-pad),Math.max(0,y0-pad),Math.min(W,x1+1+pad),Math.min(H,y1+1+pad)];}
const gb=bboxA(gg,2),toWorld=(u,v)=>{const a=(u-U0)*K/SX,b=(v-V0)*K/SY;return [mx+(a+b)/2,mz+(b-a)/2]},toPx=(wx,wz)=>[U0+(wx-mx-wz+mz)*SX/K,V0+(wx-mx+wz-mz)*SY/K];
const corners=[[gb[0],gb[1]],[gb[2],gb[1]],[gb[0],gb[3]],[gb[2],gb[3]]].map(q=>toWorld(...q));
const wx0=Math.floor(Math.min(...corners.map(q=>q[0]))),wx1=Math.ceil(Math.max(...corners.map(q=>q[0]))),wz0=Math.floor(Math.min(...corners.map(q=>q[1]))),wz1=Math.ceil(Math.max(...corners.map(q=>q[1])));
const FP=[],SPR=[],sol=[],circ=[],SH=[],PLACED=[];for(let x=wx0;x<wx1;x+=2)for(let z=wz0;z<wz1;z+=2){const [u,v]=toPx(x+1,z+1),i=Math.round(u),j=Math.round(v);if(i>=0&&j>=0&&i<W&&j<H&&gg[(j*W+i)*4+3]>40)FP.push({x0:x,z0:z,x1:x+2,z1:z+2});}
const f=K/.019;for(const [q,rx,rz] of [[[U0,V0],2.4,2.4],[GEO.base.post,.9,.9],[GEO.base.farpost,.9,.9],[GEO.base.jersey,1.9,.9]]){const [x,z]=toWorld(...q);sol.push({x,z,rx:rx*f,rz:rz*f});}const [signX,signZ]=toWorld(...GEO.base.sign);circ.push({x:signX,z:signZ,r:.4*f});
const sc={remove(){}},ren={},T={};
function spr(key,x,z,h,o={}){const m=META[key],w=h*m.w/m.h,tree=/tree|sapling/.test(key),bld=key.startsWith('bld_');let ax=(tree||bld)?m.ax:.5;if(o.flip)ax=1-ax;const c=o.c!==undefined?o.c:.03;const s={userData:{x,z,w,h,c,ax,key,flip:!!o.flip}};SPR.push(s);return s;}
async function createStationFences({SPR,circ,SH,sol,FP}){for(let i=SPR.length-1;i>=0;i--){const s=SPR[i],u=s.userData||{};if(!/^(fol_|rok_)/.test(u.key||''))continue;if(/^rok_/.test(u.key)&&Math.abs(u.x)>30&&u.z>11.9&&u.z<21.5)continue;const clearance=/tree|sapling|banana/.test(u.key)?2.6:.6+(u.w||0)*.25;if(fenceDist(u.x,u.z)>clearance)continue;SPR.splice(i,1);clearScenery(s,circ,SH);}for(const wall of fenceSolids()){sol.push(wall);const {x,z,rx,rz}=wall;FP.push({x0:x-rx,z0:z-rz,x1:x+rx,z1:z+rz});}}
const main=fs.readFileSync('src/station/main.js','utf8');const config=main.slice(main.indexOf('const GN='),main.indexOf('// ---------- 1. CORE ----------'));const gen=main.slice(main.indexOf('const bs=BLD.station;'),main.indexOf('// Optional painted renewable props:'));const base="for(const [id,b] of Object.entries(BLD))if(id!=='booth'){sol.push({x:b.x,z:b.z,rx:b.rx,rz:b.rz}); FP.push({x0:b.x-b.rx,z0:b.z-b.rz,x1:b.x+b.rx,z1:b.z+b.rz});} sol.push({x:BLD.cottage.x-1.91,z:BLD.cottage.z+3.8,rx:2.09,rz:.25});";
const AF=Object.getPrototypeOf(async function(){}).constructor;
await new AF('T','IM','META','SPR','sol','circ','SH','FP','PLACED','MEADOW','sc','ren','spr','footCirc','hidesCottageSteps','clearScenery','createStationFences',config+base+gen)(T,IM,META,SPR,sol,circ,SH,FP,PLACED,MEADOW,sc,ren,spr,footCirc,hidesCottageSteps,clearScenery,createStationFences);
console.log('Seeded original',SPR.length,'circles',circ.length,'solids',sol.length);
const authored=layout.boxes.flatMap((a,i)=>sol.filter(b=>Math.abs(a.x-b.x)<a.rx+b.rx&&Math.abs(a.z-b.z)<a.rz+b.rz).map(b=>[i,b]));assert.deepEqual(authored,[]);
const keepCircles=circ.slice(),oldSol=sol.slice(),removed=[];
for(let i=SPR.length-1;i>=0;i--)if(relayPowerSceneryConflict(SPR[i],layout)){removed.push(SPR[i].userData);clearScenery(SPR[i],circ,SH);SPR.splice(i,1);}
console.log('Removed',removed.map(({key,x,z,w,h,collider})=>({key,x,z,w,h,collider})));assert.equal(removed.length,8);
const overlaps=circ.filter(c=>layout.boxes.some(b=>Math.hypot(Math.max(0,Math.abs(c.x-b.x)-b.rx),Math.max(0,Math.abs(c.z-b.z)-b.rz))<c.r));assert.deepEqual(overlaps,[]);
const points=[[-6.5,13.5,'spawn'],[-10.15,-15.07,'relay entry'],[-17.6,-14,'relay mast'],[2.15,-11.95,'shed'],[-33.5,-3.6,'depot'],[-27,9.4,'watchtower'],[11,-26.4,'water tower'],[9.2,-24.4,'boot tracks'],[16.65,1.85,'cottage'],[29,-7.6,'ruin'],[-21,33.5,'forest trail'],[32,33.5,'city trail']];for(const [x,z,name]of points){const before=stationPositionClear(x,z,.4,oldSol,keepCircles,-36,36,-36,36),after=stationPositionClear(x,z,.4,[...sol,...layout.boxes],circ,-36,36,-36,36);console.log('standing',name,before,after);assert.equal(before,after,name);}
console.log('Relay Power seeded scatter audit passed');
