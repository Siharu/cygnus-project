import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import {yardKit,buildYard,BASE_PERIMETER_RUNS} from '../src/station/base_yard.js';
import {moveBasePlayer,BASE_ORIGIN,BASE_BOUNDS} from '../src/station/experiment_base.js';
import {stationPositionClear} from '../src/station/station_collision.js';
import {playerMotorSlices} from '../src/station/player_motor.js';
// Canonical native GLB XZ bounds plus procedural layout and fence rows.
// Foliage is a runtime-generated additional collider; these are the exact
// independent static fixtures that reproduced the old overlapping pushes.
const glb=fs.readFileSync(new URL('../assets/game/locations/field.glb',import.meta.url));
const j=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)).toString());
const models=new Map(j.nodes.filter(n=>n.mesh!==undefined).map(n=>{const a=j.meshes[n.mesh].primitives.map(p=>j.accessors[p.attributes.POSITION]);return[n.name,{min:[0,2].map(i=>Math.min(...a.map(p=>p.min[i]))),max:[0,2].map(i=>Math.max(...a.map(p=>p.max[i])))}];}));
const native=yardKit.map(([key,x,z,turn=0,solid=true,scale=1])=>{
 const d=models.get(key),c=Math.cos(turn*Math.PI/2),s=Math.sin(turn*Math.PI/2),corners=[];
 for(const a of [d.min[0],d.max[0]])for(const b of [d.min[1],d.max[1]])corners.push([x+(a*c+b*s)*scale,z+(-a*s+b*c)*scale]);
 const min=[0,1].map(i=>Math.min(...corners.map(p=>p[i]))),max=[0,1].map(i=>Math.max(...corners.map(p=>p[i])));
 return {key,x,z,solid,min,max};
});
const props=native.filter(n=>n.solid).map(({key,min,max})=>({key,x:(min[0]+max[0])/2,z:(min[1]+max[1])/2,rx:Math.max(.12,(max[0]-min[0])*.47),rz:Math.max(.12,(max[1]-min[1])*.47)}));
const procedural=[];buildYard(T,()=>{},(x,z,rx,rz,height,key)=>procedural.push({x,z,rx,rz,key}));
const fence=[];for(const [x,z,steps,dx,dz,skip=[]] of BASE_PERIMETER_RUNS)for(let i=0;i<steps;i++)if(!skip.includes(i)&&!skip.includes(i+1))fence.push({x:x+(i+.5)*dx,z:z+(i+.5)*dz,rx:Math.abs(dx)*.5+.15,rz:Math.abs(dz)*.5+.15,key:'fence'});
const solids=[...props,...procedural,...fence], bounds={x0:-29,x1:29,z0:-29,z1:27};

const world=solids.map(b=>({...b,x:b.x+BASE_ORIGIN,z:b.z+BASE_ORIGIN}));
const clear=p=>stationPositionClear(p.x,p.z,.4,world,[],BASE_BOUNDS.x0,BASE_BOUNDS.x1,BASE_BOUNDS.z0,BASE_BOUNDS.z1);
for(const [name,start,dir] of [
 ['locker',[-18.4,-12],[0,1]],['sandbags',[18.2,13.4],[Math.SQRT1_2,-Math.SQRT1_2]]
])test('base '+name+' collision remains legal at walk/sprint at 20/30/60fps',()=>{
 for(const fps of [20,30,60])for(const speed of [4.6,9.4]){
  const p={x:start[0]+BASE_ORIGIN,z:start[1]+BASE_ORIGIN,vx:0,vz:0};
  assert.ok(clear(p),'legal predecessor');
  for(let f=0;f<fps*2;f++){
   const dt=1/fps,m=playerMotorSlices({vx:p.vx,vz:p.vz,tx:dir[0]*speed,tz:dir[1]*speed,dt,clock:(f+1)*dt});
   const old={...p};p.vx=m.vx;p.vz=m.vz;
   for(const s of m.slices){moveBasePlayer(p,s.dx,s.dz,.4,world);assert.ok(clear(p),name+' illegal slice');}
   const dx=p.x-old.x,dz=p.z-old.z;
   if(Math.abs(dx-m.dx)>.0001)p.vx=dx/dt;if(Math.abs(dz-m.dz)>.0001)p.vz=dz/dt;
   const v0=Math.hypot(m.vx,m.vz),v1=Math.hypot(p.vx,p.vz);
   if(v1>v0&&v1>0){p.vx*=v0/v1;p.vz*=v0/v1}
   assert.ok(clear(p),name+' illegal frame');
  }
 }
});
test('legacy base saves inside canonical geometry recover and settle without moving at rest',()=>{
 const b=world.find(b=>b.key==='kit_lockers');assert.ok(b);
 const p={x:b.x,z:b.z};assert.equal(clear(p),false);
 moveBasePlayer(p,0,0,.4,world);assert.ok(clear(p));const old={...p};
 moveBasePlayer(p,0,0,.4,world);assert.deepEqual(p,old);
});
