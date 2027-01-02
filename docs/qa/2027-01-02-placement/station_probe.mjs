import T from '../../../lib/three-r187/bootstrap.js';
import {readFile} from 'node:fs/promises';
import {buildCottage} from '../../../src/station/cottage.js';
import {loadDepot} from '../../../src/station/depot.js';
import {buildCheckpointPost} from '../../../src/station/checkpoint_post.js';
import {GEO} from '../../../src/station/checkpoint.js';
import {LAYOUT} from '../../../src/station/interior_layout.js';
import {HUB,inQuarters} from '../../../src/station/interiors_hub_layout.js';
import {FURN,FURN_DEFS} from '../../../src/station/furniture.js';
import {PROPS} from '../../../src/station/props.js';
import {briefingChair,relayGeometry} from '../../../src/station/relay_models.js';
import {relayFootprints} from '../../../src/station/interior.js';
import {interiorItemColliders,interiorPartitionCollider} from '../../../src/station/interior_collision.js';
import {stationPositionClear,moveStationPlayer} from '../../../src/station/station_collision.js';
import {fenceSolids} from '../../../src/station/fences.js';
import {ROOM_POINTS} from '../../../src/station/story/content.js';
import {collisionSegmentClear} from '../../../src/station/collision_navigation.js';
const out={};
const h=4.3,w=h*69/135,dv=105/135*h;
out.lamps=[[-19.4,33.9,false,'forest way'],[-2.4,-7.2,false,'yard'],[-24.2,11.6,true,'west road'],[20.4,11.6,false,'east road'],[30.3,33.1,true,'city sign']].map(([x,z,flip,name])=>{
 const s=flip?1:-1,du=s*(50.5/69-18/69)*w;
 const E=[x+du*.707,3.4,z-du*.707], H=[x+du*Math.SQRT1_2-dv/Math.sqrt(6)+.3/Math.sqrt(3),2*dv/Math.sqrt(6)+.3/Math.sqrt(3),z-du*Math.SQRT1_2-dv/Math.sqrt(6)+.3/Math.sqrt(3)];
 const V=(p)=> (-p[0]+2*p[1]-p[2])/Math.sqrt(6);
 return {name,pole:[x,0,z],flip,emitter:E,halo:H,worldGap:Math.hypot(...H.map((v,i)=>v-E[i])),projectedYGap:Math.abs(V(H)-V(E)),towardRoadZ:E[2]-z};
});
const p=buildCheckpointPost(T,new T.Texture(),-11.5,9.9);
p.root.updateMatrixWorld(true);const bulb=p.root.getObjectByName('Entry lamp');
const B=bulb.getWorldPosition(new T.Vector3()).toArray(), C=[-11.5+3*GEO.K/.019,2.4,9.9+3*GEO.K/.019];
out.checkpoint={bulb:B,oldEmitter:C,distance:Math.hypot(...C.map((v,i)=>v-B[i]))};
out.depotLights=[[-4.24,2.77,3.38],[5.32,2.82,1.74]].map(h=>({halo:h,emitter:[0,2.4,5],distance:Math.hypot(h[0],h[1]-2.4,h[2]-5)}));
const s=new T.Sprite(new T.SpriteMaterial({map:new T.Texture()}));s.position.set(15,0,-3);
const cot=buildCottage(T,{s},()=>{});cot.updateMatrixWorld(true);
const solid=[{x:15,z:-3,rx:4,rz:3.6},{x:15-1.91,z:-3+3.8,rx:2.09,rz:.25},{x:12.75,z:1.7,rx:2.15*.54,rz:2.15*.16}];
out.cottageTreads=[];
for(const z of [1.02,1.04,1.06,1.09,1.15,1.20,1.23]){
 const x=16.2,hit=new T.Raycaster(new T.Vector3(x,5,z),new T.Vector3(0,-1,0)).intersectObject(cot)[0];
 const legal=stationPositionClear(x,z,.4,solid,[],-36,36,-36,36);
 if(hit)out.cottageTreads.push({x,z,legal,height:hit.point.y});
}
let p0={x:16.2,z:1.7};let path=[];
for(let i=0;i<7;i++){moveStationPlayer(p0,0,-.15,.4,solid,[],-36,36,-36,36);path.push({...p0});}
out.cottagePhysicalWalk=path;
const room=LAYOUT.ROOMS[1],items=[...room.items,...FURN[1]];
const meshes=items.map(it=>{const g=relayGeometry(T,it.k,!!it.flip,true);if(!g)return null;const m=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}));m.name=it.k;m.position.set(it.x,it.y||0,it.z);m.updateMatrixWorld(true);return m;}).filter(Boolean);
function shot(x,z,below=10){const R=new T.Raycaster(new T.Vector3(x,below,z),new T.Vector3(0,-1,0));const h=R.intersectObjects(meshes)[0];return h?{name:h.object.name,y:h.point.y}:null}
out.relayPlacedTop=FURN[1].filter(i=>i.top).map(i=>({name:i.k,authored:{x:i.x,y:i.y,z:i.z,support:shot(i.x,i.z)},actual:{x:i.x+1.6,y:i.y+1.306,z:i.z+1.6,support:shot(i.x+1.6,i.z+1.6)}}));
const eng=PROPS[1].find(p=>p.id==='energy_drink');
out.relayPickupGood={energyDrink:[.55,1.81,2.02],support:shot(.55,2.02)};
out.chairs=LAYOUT.ROOMS[2].items.filter(i=>i.k==='folding_chair').map(i=>{const name=briefingChair(i),yaw={chair_reader:Math.PI/2+.12,chair_slat:-.08,chair_ladder:.24}[name],v=[Math.sin(yaw),Math.cos(yaw)],tow=[.4-i.x,-.9-i.z],d=Math.hypot(...tow),dot=(v[0]*tow[0]+v[1]*tow[1])/d;return {name,x:i.x,z:i.z,alignmentCos:dot,angleDeg:Math.acos(dot)*180/Math.PI}});
out.hubRooms=Object.entries(HUB.ROOMS).filter(([id])=>['cottage','booth','wtower','shed','depot','wtch','ruin','rain_cabin'].includes(id)).map(([id,r])=>{
 const items=[...r.items,...(FURN[id]||[])],colliders=items.flatMap(i=>interiorItemColliders(i)).concat((r.partitions||[]).map(i=>interiorPartitionCollider(i)));
 const clear=(x,z)=>stationPositionClear(x,z,.4,colliders,[],-r.irx,r.irx,-r.irz,r.irz);
 return {id,spawn:r.spawn,exit:r.exit,spawnLegal:clear(...r.spawn),exitsApproachSamples:r.io.filter(q=>q.t==='g'||q.t==='b'||q.t==='x').map(q=>({n:q.n,x:q.x,z:q.z,dx:q.dx,dz:q.dz})),solidCount:colliders.length};
});
out.cottageContact={actualParts:HUB.ROOMS.cottage.items.find(i=>i.k==='cottage_p_table').collisionParts,visualShadowHalf:HUB.DEFS.cottage_p_table.W*.22};
function roomAudit(id,r,sol,spawns,targets,bounds){
 const clear=(x,z)=>stationPositionClear(x,z,.4,sol,[],...bounds);
 const grid=new Set(),queue=[];
 function enqueue(i,j){const x=i/10,z=j/10,k=i+','+j;if(grid.has(k)||!clear(x,z))return false;grid.add(k);queue.push([i,j]);return true}
 // Start at nearest valid grid point to actual first entrance.
 const [sx,sz]=spawns[0],i0=Math.round(sx*10),j0=Math.round(sz*10);
 const q=[];for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)q.push([i0+i,j0+j]);
 q.sort((a,b)=>Math.hypot(a[0]/10-sx,a[1]/10-sz)-Math.hypot(b[0]/10-sx,b[1]/10-sz));
 const seed=q.find(([i,j])=>clear(i/10,j/10)&&collisionSegmentClear({x:sx,z:sz},{x:i/10,z:j/10},sol,[],.4));
 if(seed)enqueue(...seed);
 for(let k=0;k<queue.length;k++){
  const [i,j]=queue[k];
  for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){const x=(i+di)/10,z=(j+dj)/10;if(collisionSegmentClear({x:i/10,z:j/10},{x,z},sol,[],.4))enqueue(i+di,j+dj)}
 }
 const approaches=targets.map(t=>{let best=1e6,count=0;
 for(const [i,j] of queue){const x=i/10,z=j/10;if(!inQuarters(t.quarters,x,z))continue;const d=Math.hypot(x-t.dx,z-t.dz);if(d<best)best=d;if(d<3)count++}
 return {name:t.n,distance:Number(best.toFixed(3)),eligiblePositions:count};
 });
 return {id,spawnLegality:spawns.map(p=>({p,legal:clear(...p)})),reachableSamples:queue.length,targets:approaches.length,reachableTargets:approaches.filter(a=>a.eligiblePositions>0).length,minEligibleSamples:Math.min(...approaches.map(a=>a.eligiblePositions)),approaches};
}
out.roomRouteAudits=[];
for(const [i,r] of LAYOUT.ROOMS.entries()){
 const sol=relayFootprints([...r.items,...FURN[i]]);
 const spawns=i===0?[[-4.5,3.8],[4.65,-1.9]]:i===1?[[1.7,3],[4.65,-1.9]]:[[1.7,3]];
 out.roomRouteAudits.push(roomAudit('relay'+i,r,sol,spawns,[...r.io,...ROOM_POINTS.filter(p=>p.room===i),...PROPS[i].map(p=>({n:p.n,dx:p.x,dz:p.z}))],[-6.6,6.6,-6.6,6.6]));
}
for(const [id,r] of Object.entries(HUB.ROOMS).filter(([id])=>['cottage','booth','wtower','shed','depot','wtch','ruin','rain_cabin'].includes(id))){
 const sol=[...r.items,...(FURN[id]||[])].flatMap(i=>interiorItemColliders(i)).concat((r.partitions||[]).map(i=>interiorPartitionCollider(i)));
 out.roomRouteAudits.push(roomAudit(id,r,sol,[r.spawn],[...r.io,{n:'exit',dx:r.exit[0],dz:r.exit[1]}],[-r.irx,r.irx,-r.irz,r.irz]));
}
console.log(JSON.stringify(out,null,2));
