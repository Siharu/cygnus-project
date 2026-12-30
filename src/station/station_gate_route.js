// Route display only: assignment/chart keep their real position, while
// station world markers use the actual enclosure and checkpoint opening.
// This covers the fence and checkpoint obstacles, not a full map navmesh.
import { BASE_FENCE_RUNS, fenceSolids } from './fences.js';
import { GEO } from './checkpoint.js';

const SOUTH=BASE_FENCE_RUNS[3][1], EAST=BASE_FENCE_RUNS[1][0], WEST=BASE_FENCE_RUNS[2][0], NORTH=BASE_FENCE_RUNS[0][1];
const GATE_X=-5.45,NORTH_GATE=6.15,SOUTH_GATE=SOUTH+1.8;
const isPoint=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z);
const inFence=p=>p.x>WEST&&p.x<EAST&&p.z>NORTH&&p.z<SOUTH;
const onApron=p=>p.x>-7.6&&p.x<-3.3&&p.z>=NORTH_GATE+.8&&p.z<SOUTH;
const isInner=p=>inFence(p)&&!onApron(p);
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const node=(x,z,label)=>({x,z,label,final:false});

// Parity with checkpoint.js: station checkpoint anchor is (-11.5,9.9),
// GEO drives the actual native art placement and collider dimensions.
const world=(u,v)=>{const a=(u-GEO.U0)*GEO.K/.7071,b=(v-GEO.V0)*GEO.K/.4082;return{x:-11.5+(a+b)/2,z:9.9+(b-a)/2};};
const f=GEO.K/.019, sign=world(...GEO.base.sign);
const solids=[...fenceSolids(BASE_FENCE_RUNS),
 {x:-11.5,z:9.9,rx:2.4*f,rz:2.4*f},
 {...world(...GEO.base.post),rx:.9*f,rz:.9*f},
 {...world(...GEO.base.farpost),rx:.9*f,rz:.9*f},
 {...world(...GEO.base.jersey),rx:1.9*f,rz:.9*f},
 {...sign,rx:.4*f,rz:.4*f}];
const [armA,armB]=GEO.armLine.map(q=>world(...q));
const arm={x:(armA.x+armB.x)/2,z:(armA.z+armB.z)/2,rx:Math.abs(armA.x-armB.x)/2+.3*f,rz:Math.abs(armA.z-armB.z)/2+.6*f};
const padded=b=>({x0:b.x-b.rx-.4,x1:b.x+b.rx+.4,z0:b.z-b.rz-.4,z1:b.z+b.rz+.4});
const insideBox=(p,b)=>p.x>b.x0+1e-6&&p.x<b.x1-1e-6&&p.z>b.z0+1e-6&&p.z<b.z1-1e-6;
// Clip against the *interior* of the inflated collision rectangle. Exact
// boundary contact is legal under station_collision's player radius.
function crosses(a,b,r){
 let lo=0,hi=1;
 for(const [k,min,max] of [['x',r.x0+1e-6,r.x1-1e-6],['z',r.z0+1e-6,r.z1-1e-6]]){
  const d=b[k]-a[k];
  if(Math.abs(d)<1e-9){if(a[k]<min||a[k]>max)return false;continue;}
  let t0=(min-a[k])/d,t1=(max-a[k])/d;
  if(t0>t1)[t0,t1]=[t1,t0];
  lo=Math.max(lo,t0);hi=Math.min(hi,t1);
  if(lo>hi)return false;
 }
 return true;
}
function graph(closed){
 const boxes=(closed?[...solids,arm]:solids).map(padded);
 const clear=(a,b)=>!boxes.some(r=>crosses(a,b,r));
 const points=boxes.flatMap(r=>[
  {x:r.x0-.1,z:r.z0-.1},{x:r.x0-.1,z:r.z1+.1},
  {x:r.x1+.1,z:r.z0-.1},{x:r.x1+.1,z:r.z1+.1}
 ]).filter(p=>Math.abs(p.x)<=36&&Math.abs(p.z)<=36&&!boxes.some(r=>insideBox(p,r)));
 // Static visibility edges are built once, never every render frame.
 const edges=points.map((a,i)=>points.map((b,j)=>i!==j&&clear(a,b)?[j,dist(a,b)]:null).filter(Boolean));
 return {points,edges,clear};
}
const openGraph=graph(false),closedGraph=graph(true);
function nextLeg(from,goal,closed){
 const {points,edges,clear}=closed?closedGraph:openGraph;
 if(clear(from,goal))return goal;
 const n=points.length, costs=points.map(p=>clear(from,p)?dist(from,p):Infinity), first=points.map((_,i)=>i), used=new Set();
 let best=Infinity,entry=-1;
 for(let k=0;k<n;k++){
  let i=-1;
  for(let j=0;j<n;j++)if(!used.has(j)&&(i<0||costs[j]<costs[i]))i=j;
  if(i<0||!Number.isFinite(costs[i])||costs[i]>=best)break;
  used.add(i);
  if(clear(points[i],goal)&&costs[i]+dist(points[i],goal)<best){best=costs[i]+dist(points[i],goal);entry=first[i];}
  for(const [j,w] of edges[i])if(costs[i]+w<costs[j]){
   costs[j]=costs[i]+w;
   // A point at the player's exact current position is not a useful next marker.
   first[j]=dist(points[first[i]],from)<1e-5?j:first[i];
  }
 }
 return entry>=0?{...points[entry],label:'THROUGH GATE',final:false}:goal;
}

export function stationGateRoute(from,to,label='',barrierUp=true){
 if(!isPoint(from)||!isPoint(to))return null;
 const final={x:to.x,z:to.z,label,final:true}, endInside=isInner(to);
 // When exiting, continue routing through the lane until outside the fence.
 const startInside=endInside?isInner(from):inFence(from)||from.z<SOUTH+1.15&&from.z>=SOUTH&&Math.abs(from.x-GATE_X)<2;
 const sideApproach=p=>p.x>EAST&&p.z<SOUTH+.8;
 let goal=final;
 if(sideApproach(from)&&(endInside||!sideApproach(to)))
   goal=node(EAST+1.7,SOUTH_GATE,'AROUND FENCE');
 else if(!startInside&&!endInside&&sideApproach(to)&&from.x<EAST+1.2)
   goal=node(EAST+1.7,SOUTH_GATE,'AROUND FENCE');
 else if(!onApron(to)&&startInside!==endInside){
   if(endInside){
     if(from.z>=SOUTH+.8&&Math.abs(from.x-GATE_X)>1.45)goal=node(GATE_X,SOUTH_GATE,'THROUGH GATE');
     else if(!barrierUp)goal=node(-6.75,10.6,'RAISE BARRIER');
     else goal=node(GATE_X,NORTH_GATE,'THROUGH GATE');
   }else{
     if(isInner(from)&&Math.abs(from.x-GATE_X)>1.45)goal=node(GATE_X,NORTH_GATE,'THROUGH GATE');
     else if(!barrierUp&&from.z<10.35)goal=node(-6.75,7.45,'RAISE BARRIER');
     else goal=node(GATE_X,SOUTH_GATE,'THROUGH GATE');
   }
 }else if(!endInside&&sideApproach(to)&&from.x<EAST+1.2)
   goal=node(EAST+1.7,SOUTH_GATE,'AROUND FENCE');
 // Intra-yard targets (e.g. actual booth interaction) may be positioned on
 // collidable objects. Keep those as interaction markers; only intermediate
 // waypoints need to be standable on the collision-safe route.
 const next=nextLeg(from,goal,!barrierUp);
 return next.final?next:{...next,routeDistance:dist(from,next)+dist(next,to)};
}
