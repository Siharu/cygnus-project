import {layout} from '../../../src/station/tide/layout.js';
import {surface} from '../../../src/station/tide/banks.js';
import {isoRotation} from '../../../src/station/tide/native.js';
import * as T from '../../../lib/three-r187/build/three.module.js';

// A ground projection of the authored flare offset from scenery.js:67.
// This intentionally measures distance to the nearest path centerline, not a
// subjective ideal orientation: a plaza/service-yard lamp may have another target.
const arm=new T.Vector3(-1.033,0,0).applyQuaternion(isoRotation(T));
function nearest(L,x,z) {
 let d=Infinity,pt;
 for(const s of L.segments){
  const t=Math.max(0,Math.min(1,((x-s.x)*s.dx+(z-s.z)*s.dz)*s.inv));
  const a=s.x+t*s.dx,b=s.z+t*s.dz,ds=Math.hypot(x-a,z-b);
  if(ds<d){d=ds;pt=[a,b];}
 }
 return {d,pt};
}
for(const id of [12,13]){
 const L=layout(id);
 const lamps=L.props.filter(p=>p[0]==='street_lamp').map(([,x,z])=>{
  const head=[x+arm.x,z+arm.z], before=nearest(L,x,z), after=nearest(L,...head);
  const poleEdge=surface(L,x,z).edge, headEdge=surface(L,...head).edge;
  return {pole:[x,z],head,before:before.d,after:after.d,nearestPath:before.pt,poleEdge,headEdge,
   away:after.d>before.d+.05,overWater:headEdge>.4};
 });
 const edgeGrid=[];
 for(let z=-52;z<=52;z+=.5){
  const row=[];
  for(let x=-41;x<=41;x+=.5) row.push(surface(L,x,z).edge>.4?0:1);
  edgeGrid.push(row);
 }
 console.log(JSON.stringify({id,arm:[arm.x,arm.z],pathCount:L.paths.length,segments:L.segments,structures:L.structures,lamps,
  counts:{lamps:lamps.length,away:lamps.filter(l=>l.away).length,overWater:lamps.filter(l=>l.overWater).length},
  edgeGrid}));
}
