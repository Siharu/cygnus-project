import fs from 'node:fs';
import T from '../../../lib/three-r187/bootstrap.js';
import * as L from '../../../src/station/city_layout.js';
import {expand,SHORE,ROADS_X,ROADS_Z} from '../../../src/station/city_expand.js';
import {approach,CITY_EDGE,HALF,trailX} from '../../../src/station/city_approach.js';
import {CAT} from '../../../src/station/city_catalog.js';
import {META} from '../../../src/station/meta.js';
import {cityBuildingFootprint,resolveModularType,ARCH_TYPES} from '../../../src/station/city_modular.js';
import {treeFitsLots,nearestClearSite,lampFitsLots} from '../../../src/station/city_clearance.js';
import {wrappedPropRadius,WRAPPED_CITY_PROPS} from '../../../src/station/city_prop_wrap.js';
import {GLARE} from '../../../src/station/city_shade.js';
import {CITY_INTERIORS,CITY_INTERIOR_DOORS,CITY_INTERIOR_ENV} from '../../../src/station/city_interiors.js';
import {BASE_INTERIORS,BASE_DOOR_APPROACHES,BASE_INTERIOR_ENV} from '../../../src/station/base_interiors_layout.js';
import {cityShoreContact} from '../../../src/station/city_shore_contact.js';
import {yardKit,buildYard,BASE_PERIMETER_RUNS} from '../../../src/station/base_yard.js';
import {createCityQuestNavigator} from '../../../src/station/city_quest_route.js';
import {createCollisionNavigator} from '../../../src/station/collision_navigation.js';
const E=expand(),NORTH=approach();
for(const k of ['green','props','fences','lamps','buildings','rubble']) E[k]=[...E[k],...NORTH[k]];
const buildings=[],sol=[],circ=[],props=[],lamps=[];
const dims=k=>{const m=CAT[k],unit=L.HEIGHT[k]/m.h;return {m,unit,w:m.W*unit,h:m.H*unit}};
const warped=(k,u,v)=>{const m=CAT[k],[s,c,kk,e,f]=m.t;return[(s*u*m.w+e)/m.W,(c*u*m.w+kk*v*m.h+f)/m.H]};
function building(k,x,z,flip,lit,forceSprite=false){
 const {a,b,h}=cityBuildingFootprint(k,flip,forceSprite);const frontage=flip?x:z;
 if(typeof x==='string')x=+x.slice(1)+(x[0]==='e'?-a/2:a/2);
 if(typeof z==='string')z=+z.slice(1)+(z[0]==='s'?-b/2:b/2);
 const modType=forceSprite?null:resolveModularType(k);
 const nearest=(roads,pos)=>roads.reduce((best,road)=>Math.abs(road-pos)<Math.abs(best-pos)?road:best)-pos;
 const dx=nearest([0,...ROADS_X],x),dz=nearest([9.5,...ROADS_Z,SHORE.prom],z);
 const authored=typeof frontage==='string';
 const alongX=!authored&&Math.max(a,b)<1.25*Math.min(a,b)?Math.abs(dx)-a/2<Math.abs(dz)-b/2:flip;
 const reverse=authored?/^[wn]/.test(frontage):(alongX?dx:dz)<0;
 buildings.push({k,x,z,a,b,h,alongX,reverse,modType,frontage});
 sol.push({k,x,z,rx:a*.47,rz:b*.47});
}
for(const [k,x,z,f,l] of [...L.BUILDINGS,...E.buildings])building(k,x,z,!!f,l);
for(const [k,x,z,f] of E.backdrop)if(!CAT[k].axis)building(k,x,z,!!f,null,true);
const length=k=>dims(k).m.run*dims(k).unit/.7071;
for(const [k,x,z,axis,n] of [...L.FENCES,...E.fences]){
 const len=length(k),dx=axis==='x'?1:0,dz=1-dx;let start=-1;
 const flush=end=>{if(start<0)return;const half=(end-start)*len/2,o=(start+end)*len/2;sol.push({k,x:x+dx*o,z:z+dz*o,rx:dx?half:.35,rz:dz?half:.35});start=-1};
 for(let i=0;i<n;i++){const o=(i+.5)*len,cx=x+dx*o,cz=z+dz*o;
 if(buildings.some(b=>Math.abs(cx-b.x)<b.a/2+(dx?len/2:.35)-.04&&Math.abs(cz-b.z)<b.b/2+(dz?len/2:.35)-.04)){flush(i);continue}
 if(start<0)start=i;
 }flush(n);
}
for(const o of [-length('p33')*.36,length('p33')*.36])circ.push({k:'sign',x:L.SIGN.x+o,z:L.SIGN.z,r:.45});
const hitsRect=(x,z,pad,cx,cz,rx,rz)=>Math.hypot(Math.max(0,Math.abs(x-cx)-rx),Math.max(0,Math.abs(z-cz)-rz))<pad;
const insideBuilding=(x,z,pad=.35)=>buildings.some(b=>hitsRect(x,z,pad,b.x,b.z,b.a/2,b.b/2));
const blocked=(x,z,pad)=>insideBuilding(x,z,pad)||sol.some(s=>hitsRect(x,z,pad,s.x,s.z,s.rx,s.rz))||circ.some(c=>Math.hypot(x-c.x,z-c.z)<c.r+pad);
const plannedLamps=[...L.LAMPS,...E.lamps];
const reserves=(x,z,r)=>plannedLamps.some(([lx,lz])=>Math.hypot(x-lx,z-lz)<r+.37)||L.SUPPLIES.some(([,sx,sz])=>Math.hypot(x-sx,z-sz)<r+.25);
for(const [k,x0,z0] of [...L.PROPS,...E.props]){
 let x=x0,z=z0;const {w,h}=dims(k),baseR=(L.SOLID[k]||0)*w,r=WRAPPED_CITY_PROPS.has(k)?wrappedPropRadius(k,w,baseR):baseR,pad=Math.max(.15,r);
 if(k==='p61'){const visualPad=Math.max(pad,w*.38),dx=[0,.65,-.65,1.3,-1.3,1.95,-1.95].find(d=>!blocked(x0+d,z0,visualPad)&&!reserves(x0+d,z0,pad));if(dx===undefined)continue;x=x0+dx}
 if(blocked(x,z,pad)||reserves(x,z,pad))continue;
 props.push({k,x,z,w,h,r});if(r)circ.push({k,x,z,r});
}
for(const [k,x0,z0,h] of [...L.GREEN,...E.green]){
 let x=x0,z=z0;
 if(h>=4&&/tree|sapling/.test(k)){
  const m=META[k],aspect=m.w/m.h,anchor=m.ax??.5;
  const clear=(px,pz)=>!blocked(px,pz,.45)&&!reserves(px,pz,.45)&&treeFitsLots(px,pz,h,aspect,anchor,buildings)&&Math.abs(px)<=Math.max(151,Math.abs(x0)+.1)&&pz>-320&&pz<SHORE.prom-1&&!L.NOTES.some(([,nx,nz])=>Math.hypot(px-nx,pz-nz)<1.2)&&!Object.values(CITY_INTERIOR_DOORS).some(d=>Math.hypot(px-d.x,pz+1000-d.z)<1.5);
  const at=nearestClearSite(x,z,clear,4);if(!at)continue;[x,z]=at;
 }else if(insideBuilding(x,z,.15)||(h>=5&&(blocked(x,z,.4)||reserves(x,z,.4))))continue;
 if(h>=5&&(z>CITY_EDGE||Math.abs(x-trailX(z))<12))circ.push({k,x,z,r:.6});
}
for(const [k,x,z,s] of [...L.RUBBLE,...E.rubble]){const m=META[k];if(!m)continue;const r=m.w*s*.28;if(blocked(x,z,r)||reserves(x,z,r))continue;circ.push({k,x,z,r})}
const roadDir=(x,z)=>{
 if(z>SHORE.prom-4)return [0,1];
 let best=[1e9];for(const r of [0,...ROADS_X])if(Math.abs(r-x)<best[0])best=[Math.abs(r-x),Math.sign(r-x)||1,0];
 for(const r of [9.5,...ROADS_Z])if(Math.abs(r-z)<best[0])best=[Math.abs(r-z),0,Math.sign(r-z)||1];
 return [best[1],best[2]];
};
for(const [x0,z0,dead] of plannedLamps){
 const [dx,dz]=roadDir(x0,z0),{w,h}=dims('p59'),foot=warped('p59',.76,.96),top=warped('p59',.26,.1),forward=foot[0]*w/.7071,behind=(1-foot[0])*w/.7071;
 const safe=(x,z)=>!blocked(x,z,.35)&&lampFitsLots(x,z,dx,dz,forward,behind,buildings);
 const move=[0,.65,-.65,1.3,-1.3,1.95,-1.95,2.6,-2.6].find(d=>safe(x0+dz*d,z0-dx*d));
 if(move===undefined)continue;
 const x=x0+dz*move,z=z0-dx*move,t=(foot[0]-top[0])*w/.7071,y=(foot[1]-top[1])*h/.8165;
 lamps.push({x,z,dx,dz,dead:!!dead,t,y,head:{x:x+dx*t,z:z+dz*t,y}});circ.push({k:'lamp',x,z,r:.32});
}
for(const [id,x,z,k] of [['shop',-63.90,4.75,'p49'],['housing',-77.19,30.72,'p62'],['market',14.67,81.54,'p50'],['yard',125,47,'p52']]){
 const {w}=dims(k),r=Math.min(.62,w*.30),at=[[1.3,0],[-1.3,0],[0,1.3],[0,-1.3]].find(([dx,dz])=>!blocked(x+dx,z+dz,r+.12)&&Math.hypot(dx,dz)>r+.42);
 if(at)circ.push({k:'cache-'+id,x:x+at[0],z:z+at[1],r});
}
for(const side of [-1,1])sol.push({k:'water',x:side*(SHORE.pierW+100),z:SHORE.water+29,rx:100,rz:29.4});
for(const side of [-1,1])sol.push({k:'north-edge',x:side*(HALF+90),z:(L.BOUNDS.z0+CITY_EDGE)/2,rx:90,rz:(CITY_EDGE-L.BOUNDS.z0)/2});
const bounds=L.BOUNDS;
function legal(x,z,r=.4){return x>=bounds.x0&&x<=bounds.x1&&z>=bounds.z0&&z<=bounds.z1&&!sol.some(s=>Math.abs(x-s.x)<s.rx+r-1e-8&&Math.abs(z-s.z)<s.rz+r-1e-8)&&!circ.some(c=>Math.hypot(x-c.x,z-c.z)<c.r+r-1e-8)}
const code=fs.readFileSync(new URL('../../../src/station/main.js',import.meta.url),'utf8').match(/function stationObstacleCol\(o,r\)\{[\s\S]*?\n\}/)[0];
const col=new Function('sol','circ',code+';return stationObstacleCol')(sol,circ);
const clip=(n,a,b)=>Math.max(a,Math.min(b,n));
const moved=(x,z,dx,dz)=>{const p={x:x+dx,z:z+dz};col(p,.4);col(p,.4);p.x=clip(p.x,bounds.x0,bounds.x1);p.z=clip(p.z,bounds.z0,bounds.z1);return p};
const report={city:{buildingCount:buildings.length,props:props.length,lamps:lamps.length,boxes:sol.length,circles:circ.length}};
const overs=[],illegal=[];let total=0,oversCount=0,illegalCount=0;
const tryPoint=(x,z,tag)=>{if(!legal(x,z))return;
 for(let i=0;i<16;i++){const a=i*Math.PI/8,dx=.157*Math.cos(a),dz=.157*Math.sin(a),p=moved(x,z,dx,dz),d=Math.hypot(p.x-x,p.z-z);total++;
 if(d>.158){oversCount++;if(overs.length<20||d>Math.min(...overs.map(q=>q.d))){overs.push({tag,x,z,dx,dz,p,d});overs.sort((a,b)=>b.d-a.d);overs.splice(20)}}
 if(!legal(p.x,p.z)){illegalCount++;if(illegal.length<12)illegal.push({tag,x,z,dx,dz,p,intersects:[...sol.filter(s=>Math.abs(p.x-s.x)<s.rx+.4-1e-8&&Math.abs(p.z-s.z)<s.rz+.4-1e-8),...circ.filter(c=>Math.hypot(p.x-c.x,p.z-c.z)<c.r+.4-1e-8)]})}
 }};
for(const b of sol){if(b.k==='water'||b.k==='north-edge')continue;for(const sx of [-1,1])for(const sz of [-1,1])for(const pad of [.01,.04,.08,.13])tryPoint(b.x+sx*(b.rx+.4+pad),b.z+sz*(b.rz+.4+pad),b.k)}
for(const b of circ)for(let j=0;j<12;j++)for(const pad of [.02,.08])tryPoint(b.x+Math.cos(j*Math.PI/6)*(b.r+.4+pad),b.z+Math.sin(j*Math.PI/6)*(b.r+.4+pad),b.k);
report.city.motion={total,oversCount,illegalCount,overs,illegal};
report.city.walkthroughP56=props.filter(p=>p.k==='p56').map(p=>({...p,centerWalkable:legal(p.x,p.z)}));
report.city.doors=Object.entries(CITY_INTERIOR_DOORS).map(([id,d])=>{
 const z=d.z-1000,x=d.x,near=buildings.filter(b=>b.modType).sort((a,b)=>Math.hypot(x-a.x,z-a.z)-Math.hypot(x-b.x,z-b.z))[0];
 return {id,x,z,legal:legal(x,z),building:near,approachViewport:[x-near.x,z-near.z],frontOffset:near.alongX?z-near.z:x-near.x,faceGap:near.alongX?Math.abs(x-near.x)-near.a/2:Math.abs(z-near.z)-near.b/2};
});
report.city.litVendingMachine=(props.find(p=>p.k==='p68'&&p.x===0&&p.z===-29)||null);
report.city.shore={visualCoastRange:[131.7,135.55],fixedCollisionZ:SHORE.water-.4-.4,examples:[-120,-100,-60,20,45,90,120].map(x=>({x,physicalWallAt:SHORE.water-.8,broadCoast:SHORE.water+.9+Math.sin(x*.13)*.75+Math.sin(x*.047+2)*.55,contact:cityShoreContact(x,1000+SHORE.water-.8,SHORE,{x:0,z:1000})}))};
report.city.surfaces=[{x:0,z:113,visual:'pave'},{x:-33,z:-22.5,visual:'soil'},{x:-4,z:-225,visual:'grass'},{x:0,z:-30,visual:'pave'}].map(q=>({...q,actual:cityShoreContact(q.x,q.z+1000,SHORE,{x:0,z:1000}).surface}));
report.city.lampExamples=lamps.filter(l=>!l.dead).slice(0,18);
const glb=fs.readFileSync(new URL('../../../assets/game/locations/field.glb',import.meta.url)),j=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)).toString());
const models=new Map(j.nodes.filter(n=>n.mesh!==undefined).map(n=>{const a=j.meshes[n.mesh].primitives.map(p=>j.accessors[p.attributes.POSITION]);return[n.name,{min:[0,1,2].map(i=>Math.min(...a.map(p=>p.min[i]))),max:[0,1,2].map(i=>Math.max(...a.map(p=>p.max[i])))}]}));
const baseProps=yardKit.map(([key,x,z,turn=0,solid=true,scale=1])=>{
 const v=models.get(key),c=Math.cos(turn*Math.PI/2),s=Math.sin(turn*Math.PI/2),corners=[];for(const a of [v.min[0],v.max[0]])for(const b of [v.min[2],v.max[2]])corners.push([x+(a*c+b*s)*scale,z+(-a*s+b*c)*scale]);
 const min=[0,1].map(i=>Math.min(...corners.map(p=>p[i]))),max=[0,1].map(i=>Math.max(...corners.map(p=>p[i])));
 return {key,x,z,turn,scale,min,max,baseY:v.min[1]*scale,maxY:v.max[1]*scale,rx:(max[0]-min[0])*.47,rz:(max[1]-min[1])*.47,cx:(min[0]+max[0])/2,cz:(min[1]+max[1])/2};
});
const baseYard=[],baseGeom=[];buildYard(T,m=>{const box=new T.Box3().setFromObject(m);baseGeom.push({name:m.name,min:box.min.toArray(),max:box.max.toArray()})},(x,z,rx,rz,h,key)=>baseYard.push({x,z,rx,rz,h,key}));
report.base={nativeProps:baseProps.length,nativeNonzeroFloor:baseProps.filter(p=>Math.abs(p.baseY)>.04),proceduralGeometry:baseGeom,baseYard};
const baseFence=[];for(const [x,z,steps,dx,dz,skip=[]] of BASE_PERIMETER_RUNS)for(let i=0;i<steps;i++)if(!skip.includes(i)&&!skip.includes(i+1))baseFence.push({x:x+(i+.5)*dx,z:z+(i+.5)*dz,rx:Math.abs(dx)*.5+.15,rz:Math.abs(dz)*.5+.15,k:'fence'});
const baseSolid=[...baseProps.map(p=>({x:p.cx,z:p.cz,rx:p.rx,rz:p.rz,k:p.key})),...baseYard,...baseFence];
const baseNav=createCollisionNavigator({bounds:{x0:-29,x1:29,z0:-29,z1:27},boxes:baseSolid,radius:.4,step:.4});
report.base.doorRoutes=Object.entries(BASE_DOOR_APPROACHES).map(([id,[x,z]])=>({id,x,z,route:baseNav.search({x:0,z:20},{x,z})}));
report.base.signObstacleRegistered=baseSolid.some(b=>Math.abs(-4.6-b.x)<b.rx&&Math.abs(17.9-b.z)<b.rz);
report.base.signCenterClear=baseNav.clear({x:-4.6,z:17.9},{x:-4.6,z:17.9});
report.base.interiorInspectionGround=Object.entries(BASE_INTERIORS).map(([id,r])=>({id,props:r.items.filter(p=>p.k==='paper_stack'||p.k==='papers_loose')}));
report.city.interiorRoomProps=Object.entries(CITY_INTERIORS).map(([id,r])=>({id,props:r.items.filter(p=>p.k==='books_stack'||p.k==='paper_stack')}));
fs.writeFileSync(new URL('./city-base-probe.json',import.meta.url),JSON.stringify(report,null,2));console.log(JSON.stringify({city:{buildingCount:report.city.buildingCount,props:props.length,lamps:lamps.length,boxes:sol.length,circles:circ.length,walkthroughP56:report.city.walkthroughP56,motion:{total,oversCount,illegalCount,top:overs.slice(0,4),violations:illegal.slice(0,4)},doors:report.city.doors,litVendingMachine:report.city.litVendingMachine,surfaces:report.city.surfaces},base:{nativeNonzeroFloor:report.base.nativeNonzeroFloor,signObstacleRegistered:report.base.signObstacleRegistered,signCenterClear:report.base.signCenterClear,doorRoutes:report.base.doorRoutes}},null,2));
