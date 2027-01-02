import {layout} from '../../../src/station/tide/layout.js';
import {surface} from '../../../src/station/tide/banks.js';
import {cityLightVisible} from '../../../src/station/city_light_occlusion.js';
import {spriteReceivesPractical} from '../../../src/station/practical_lights.js';
const fix=n=>Number(n.toFixed(3));
let rows=[];
for (const map of [12,13]) {
 const L=layout(map);
 for(const [,x,z] of L.props.filter(p=>p[0]==='street_lamp')){
  let near;
  for(const q of L.segments){
   const u=Math.max(0,Math.min(1,((x-q.x)*q.dx+(z-q.z)*q.dz)*q.inv)),px=q.x+u*q.dx,pz=q.z+u*q.dz;
   const d=Math.hypot(px-x,pz-z);if(!near||d<near.d)near={px,pz,d};
  }
  const bx=x-.73,bz=z+.73,dx=(near.px-x)/Math.max(1e-9,near.d),dz=(near.pz-z)/Math.max(1e-9,near.d);
  // Fixed arm projection, independent of any intended road/footpath. Water
  // drawn at -0.33m, so mesh terrain at -edge*.81 becomes submerged when edge>.33/.81.
  const water=(x,z)=>surface(L,x,z).edge > .33/.81;
  const edge=(x,z)=>fix(surface(L,x,z).edge);
  let peakX=bx+5.6*Math.SQRT1_2,peakZ=bz+5.6*Math.SQRT1_2;
  rows.push({map,x,z,head:[bx,bz].map(fix),target:[near.px,near.pz].map(fix),targetD:fix(near.d),facingDot:fix((-dx+dz)*Math.SQRT1_2),footEdge:edge(x,z),headEdge:edge(bx,bz),headAboveWater:water(bx,bz),reflectionPeak:[peakX,peakZ].map(fix),reflectionPeakEdge:edge(peakX,peakZ),reflectionPeakAboveWater:water(peakX,peakZ)})
 }
}
// Building cached eligibility initially samples facing edge (good). Runtime
// evaluates visibility to center, which will hit own solid despite prefilter.
const b={x:0,z:0,rx:2,rz:2,ht:4},l={x:0,z:5,y:3.4,R:15},u={x:0,z:0,h:4};
l.occlusion={visible:(x,z,y,receiver)=>cityLightVisible(l,x,z,y,[b],receiver)};
const facingAccepted=spriteReceivesPractical(l,u,b), runtimeCentreVisible=l.occlusion.visible(u.x,u.z,2);
const du=-(50.5/69-18/69)*(4.3*69/135),dv=105/135*4.3,ep=.3;
const light=[du*.707,3.4,-du*.707],halo=[du*Math.SQRT1_2-dv/Math.sqrt(6)+ep/Math.sqrt(3),2*dv/Math.sqrt(6)+ep/Math.sqrt(3),-du*Math.SQRT1_2-dv/Math.sqrt(6)+ep/Math.sqrt(3)];
console.log(JSON.stringify({rows,ownBuilding:{facingAccepted,runtimeCentreVisible},station:{du,dv,light,halo,worldOffset:Math.hypot(...halo.map((v,i)=>v-light[i]))}},null,2));
