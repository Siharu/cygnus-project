import {layout as tide} from '../../../src/station/tide/layout.js';
import {layout as drift} from '../../../src/station/drift/layout.js';
import {surface} from '../../../src/station/tide/banks.js';
import {buildings, fixtures} from '../../../src/station/tide/native.js';
import {SHIP_DECKS} from '../../../src/station/drift/decks.js';
import {deriveShipLights,sampleShipField} from '../../../src/station/drift/ship_interior_light.js';
import {vessel} from '../../../src/station/drift/vessel.js';
import * as T from '../../../lib/three-r187/build/three.module.js';
import {reefFloor,reefObstacleAt,generateReefColonies,REEF_REEFS,REEF_WRECK,REEF_LINKS,REEF_SITES} from '../../../src/station/drift/reef_layout.js';
import {hash,openEdge,edgeWalls,backroomCollide,BACKROOM_ORIGIN as BO,BACKROOM_CELL as B} from '../../../src/station/backrooms_layout.js';
const clamp=v=>Math.max(0,Math.min(1,v)),R=x=>+x.toFixed(3);
function nearest(L,x,z){let d=Infinity,p=null;for(const s of L.segments){const u=clamp(((x-s.x)*s.dx+(z-s.z)*s.dz)*s.inv),X=s.x+u*s.dx,Z=s.z+u*s.dz,e=Math.hypot(X-x,Z-z);if(e<d){d=e;p=[X,Z]}}return {d,p}}
let results={}
for(const m of [12,13,16,17]){
 const L=m<14?tide(m):drift(m);
 const lamps=L.props.filter(p=>p[0]==='street_lamp').map(([k,x,z])=>{
  const road=nearest(L,x,z),bulb=[x-.73,z+.73],dot=road.d>.001?((road.p[0]-x)*(-Math.SQRT1_2)+(road.p[1]-z)*Math.SQRT1_2)/road.d:0;
  let wet=0,tot=0,drypole=0,landFacing=0,away=0,score=0,reflectedWater=0,reflected=0;
  // exact ground attenuation weights and water-streak geometry thresholds as banks.js
  for(let i=-7;i<=7;i+=.25)for(let j=-7;j<=7;j+=.25){
   const X=bulb[0]+i,Z=bulb[1]+j,d=(X-x+.72)**2+(Z-z-.72)**2;
   if(d>=50)continue;const a=Math.max(0,.84/(1+.21*d)-.07);tot+=a;
   if(surface(L,X,Z).edge>.33/.81)wet+=a;
   const aa=(X-x)*(-Math.SQRT1_2)+(Z-z)*Math.SQRT1_2;
   if(aa>.1)away+=a;
   if(nearest(L,X,Z).d<1.6)landFacing+=a
  }
  // actual fixed reflection streak along positive world diagonal
  for(let along=.25;along<11;along+=.25)for(let across=-2.75;across<=2.75;across+=.25){
   const w=clamp(1-Math.abs(along-5.6)/5.5)**2/(1+across*across*3);
   const X=x+(along+across-1.03)*Math.SQRT1_2,Z=z+(along-across+1.03)*Math.SQRT1_2;
   const q=surface(L,X,Z);
   if(q.edge>-.6){reflected+=w;if(q.edge>.33/.81)reflectedWater+=w;}
  }
  const footprint=[];for(let dx of[-.22,0,.22])for(let dz of[-.22,0,.22])footprint.push(surface(L,x+dx,z+dz).edge);
  return {x,z,nearestRoad:road.p.map(R),roadDistance:R(road.d),headingDot:R(dot),angle:R(Math.acos(Math.max(-1,Math.min(1,dot)))*180/Math.PI),baseEdge:R(surface(L,x,z).edge),maxFootEdge:R(Math.max(...footprint)),bulbEdge:R(surface(L,...bulb).edge),waterPoolFraction:R(wet/tot),pathPoolFraction:R(landFacing/tot),reflectWaterFraction:R(reflectedWater/Math.max(.0001,reflected))};
 })
 const props=L.props.map(([k,x,z])=>({k,x,z,edge:R(surface(L,x,z).edge),shore:R(L.distance(x,z)),road:R(nearest(L,x,z).d)}));
 const structures=L.structures.map(([k,x,z])=>{const [w,d]=buildings[k];let sign=0,total=0;for(let a=-w;a<=w+.0001;a+=w/3)for(let b=-d;b<=d+.0001;b+=d/3){if(L.distance(x+a,z+b)>.05)sign++;total++}return {k,x,z,logicalWetFootprint:R(sign/total),visualCenterEdge:R(surface(L,x,z).edge)}});
 let dec=[];
 if(L.decor){dec=L.decor.map(([k,x,z,h,...t])=>({k,x:R(x),z:R(z),h:R(h),edge:R(surface(L,x,z).edge),shore:R(L.distance(x,z)),y:R(L.elevation?.(x,z)??0)}));}
 results[m]={lamps,props,structures,decorSummary:{total:dec.length,logicalWet:dec.filter(p=>p.shore>.05).length,visualSubmerged:dec.filter(p=>p.edge>.33/.81).length,sample:dec.filter(p=>p.edge>.33/.81).slice(0,25)}};
}
// Compare known cargo geometry vs authored practical receiver field, and stair footprint placement against independent real built colliders.
const ship=results.ship={decks:[],cargo:[]};
for(const [id,D] of Object.entries(SHIP_DECKS)){
 const V=vessel(T,true,null,new T.Texture(),new T.Texture(),new T.Texture(),D),[x,z,w,d]=D.rect;
 const plan=deriveShipLights(D);const stairOverlap=[];
 for(const [to,px,pz] of D.exits){
  const X=px+.52,Z=pz+.24,sw=.5,sd=.6;
  const overlap=V.solid.map(([u,v,a,b])=>({u,v,a,b,dx:Math.min(X+sw,u+a)-Math.max(X-sw,u-a),dz:Math.min(Z+sd,v+b)-Math.max(Z-sd,v-b)})).filter(a=>a.dx>.015&&a.dz>.015).map(a=>({...a,dx:R(a.dx),dz:R(a.dz)}));
  const oob=Math.min(X-sw-x,Z-sd-z,x+w-(X+sw),z+d-(Z+sd));
  stairOverlap.push({to,px,pz,overlap,oob:R(oob)});
 }
 let wallMounts=plan.rooms.length,extraFields=plan.lamps.length-wallMounts;
 ship.decks.push({id:+id,stairOverlap,roomLamps:wallMounts,extraFields,roof:D.roof||false});
 if(D.hold){
  const correct={...plan,props:plan.props.map(p=>p.x===27&&p.z===4?{...p,z:-4}:p)},deltas=[];
  for(let a=x;a<x+w;a+=.25)for(let b=z;b<z+d;b+=.25){let A=sampleShipField(D,plan,a,b),B=sampleShipField(D,correct,a,b);if(Math.abs(A.level-B.level)>.005)deltas.push({x:a,z:b,old:R(A.level),actual:R(B.level),diff:R(Math.abs(A.level-B.level))});}
  ship.cargo={samples:deltas.length,worst:deltas.sort((a,b)=>b.diff-a.diff).slice(0,5),old:plan.props.find(p=>p.x===27),actual:V.solid.find(([x,z])=>x===27&&z===-4)};
 }
}
// Reef branch: deterministic art roots clearance and wide-card overlap risks.
const colony=generateReefColonies();
results.reef={colonies:colony.length,centerInsideCollider:colony.filter(c=>reefObstacleAt(c.x,c.z,reefFloor(c.x,c.z)+.4,.15)).length,atOrAboveWater:colony.filter(c=>reefFloor(c.x,c.z)+c.height>9.5).length,sites:REEF_SITES.map(([x,z,k,n])=>({k,n,x,z,blockedLow:reefObstacleAt(x,z,reefFloor(x,z)+1.65,.42)})),links:REEF_LINKS.map(p=>({...p,blockedAtArrival:reefObstacleAt(...p.arrival,p.bottom?reefFloor(...p.arrival)+1.65:6.55)}))};
let overlaps=0,examples=[];
for(let i=0;i<colony.length;i++)for(let j=i+1;j<colony.length;j++){let a=colony[i],b=colony[j],d=Math.hypot(a.x-b.x,a.z-b.z);if(d<(a.height+b.height)*.4){overlaps++;if(examples.length<6)examples.push({a,b,d:R(d)})}}
results.reef.cardOverlapCandidates={count:overlaps,examples};
// Backrooms source lamp field, replicated exactly by same coordinate hash.
const tone=(x,z)=>hash(x,z,77)>.91?.40:.88+.12*hash(x,z,8);
function pool(x,z){let cx=Math.floor(x/B),cz=Math.floor(z/B),sum=0,wt=0;for(let i=cx-1;i<=cx+1;i++)for(let j=cz-1;j<=cz+1;j++){let r2=(x/B-i-.5)**2+(z/B-j-.5)**2,w=Math.exp(-r2*4.2);sum+=tone(i,j)*w;wt+=w;}return .32+.70*sum/Math.max(.001,wt)+.18*Math.min(1,wt)}
const dead=[],lit=[],sealedExamples=[]
for(let x=-20;x<=20;x++)for(let z=-20;z<=20;z++){
 const on=hash(x,z,77)<.91,k=pool((x+.5)*B,(z+.5)*B);
 (on?lit:dead).push(k);
 if(!openEdge(x,z,0)&&on!==(hash(x+1,z,77)<.91)){
  const a=pool((x+1)*B-.15,(z+.5)*B),b=pool((x+1)*B+.15,(z+.5)*B);
  sealedExamples.push({x,z,on,neighborOn:hash(x+1,z,77)<.91,a:R(a),b:R(b),diff:R(Math.abs(a-b))});
 }
}
const mean=a=>a.reduce((a,b)=>a+b,0)/a.length;
results.backrooms={dead:dead.length,lit:lit.length,meanDead:R(mean(dead)),meanLit:R(mean(lit)),deadRange:[R(Math.min(...dead)),R(Math.max(...dead))],litRange:[R(Math.min(...lit)),R(Math.max(...lit))],closedLitDeadWalls:sealedExamples.length,examples:sealedExamples.sort((a,b)=>a.diff-b.diff).slice(0,6)}
console.log(JSON.stringify(results,null,2));
