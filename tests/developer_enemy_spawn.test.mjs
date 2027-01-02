import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../lib/three-r187/build/three.module.js';
import {createEnemies} from '../src/station/enemies.js';
import {developerEnemyRequest,developerEnemyPositions,developerEnemyScene,DEVELOPER_ENEMY_KINDS} from '../src/station/developer_enemy_spawn.js';
const context={dev:true,devHere:true,here:false,map:8,view:0,P:{x:0,z:0,hx:0,hz:1},bounds:{x0:-50,x1:50,z0:-50,z1:50},boxes:[],circles:[],lights:[],col:()=>{},elev:()=>0,daylight:1,reduced:true,moving:false};
test('developer enemies use native combat profiles, require developer outdoor state and obey caps',()=>{
 assert.ok(DEVELOPER_ENEMY_KINDS.length>=10);
 for(const id of ['aquatic','ghuul'])assert.ok(!DEVELOPER_ENEMY_KINDS.some(k=>k.id===id));
 assert.ok(developerEnemyRequest('skoth',3,context).ok);
 for(const c of [{dev:false},{devHere:false},{pursuit:true},{map:9},{view:1,map:2}])assert.equal(developerEnemyScene({...context,...c}),false);
 assert.ok(developerEnemyScene({...context,map:5,view:1}));
 assert.equal(developerEnemyRequest('skoth',3,context,4).reason,'limit');
 assert.equal(developerEnemyRequest('noire',1,context).reason,'night');
 assert.equal(developerEnemyRequest('invalid',1,context).reason,'kind');
});
test('safe spawn points are distinct, collision-reachable and do not enter a protected station',()=>{
 const points=developerEnemyPositions('skoth',3,context);assert.equal(points.length,3);
 assert.ok(points.every(p=>Math.hypot(p.x,p.z)>=6-1e-8));
 assert.ok(points.every((p,i)=>points.every((q,j)=>i===j||Math.hypot(p.x-q.x,p.z-q.z)>=2.5)));
 assert.equal(developerEnemyPositions('skoth',2,{...context,col:p=>p.x+=1}).length,0);
 assert.equal(developerEnemyPositions('skoth',2,{...context,map:0,P:{x:0,z:0}}).length,0);
});
function simulation(t){
 const oldDoc=globalThis.document,oldImage=globalThis.Image;
 globalThis.document={createElement(){const canvas={width:1,height:1};const getImageData=(x,y,w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),gradient={addColorStop(){}};
 const g=new Proxy({canvas,getImageData,createImageData:(w,h)=>getImageData(0,0,w,h),createRadialGradient:()=>gradient,createLinearGradient:()=>gradient,measureText:()=>({width:1})},{get:(o,k)=>k in o?o[k]:()=>{}});canvas.getContext=()=>g;return canvas;}};
 globalThis.Image=class{width=6;height=8;set src(v){this.onload?.();}};
 t.after(()=>{globalThis.document=oldDoc;globalThis.Image=oldImage;});
 const sc=new T.Scene(),sightings=[],enemies=createEnemies({T,sc,say:()=>{},sfx:()=>{}});
 return {sc,sightings,enemies,ctx:{...context,onSight:k=>sightings.push(k)}};
}
test('actual native actors spawn in a newer outdoor region, update, clear on dev off or map travel',t=>{
 const {sc,sightings,enemies,ctx}=simulation(t);
 assert.ok(enemies.spawnDeveloper('skoth',2,ctx).ok);
 enemies.update(.05,ctx);
 assert.equal(enemies.actors.length,2);assert.equal(enemies.developerCount,2);
 assert.ok(enemies.actors.every(a=>a.developerSpawned&&a.id.startsWith('developer-enemy-')&&a.mesh.visible));
 assert.deepEqual(sightings,[]);assert.equal(enemies.nearestTo(0,0,100,true),null);
 assert.equal(enemies.spawnDeveloper('skoth',5,ctx).ok,false);
 const actors=[...enemies.actors];assert.equal(enemies.clearDeveloper(),2);assert.equal(enemies.developerCount,0);
 assert.ok(actors.every(a=>a.mesh.parent===null&&a.sh.parent===null));
 assert.ok(enemies.spawnDeveloper('skoth',1,ctx).ok);
 enemies.update(.05,{...ctx,dev:false});assert.equal(enemies.developerCount,0);
 assert.ok(enemies.spawnDeveloper('skoth',1,ctx).ok);
 enemies.update(.05,{...ctx,map:2});assert.equal(enemies.developerCount,0);
 assert.equal(enemies.actors.filter(a=>a.developerSpawned).length,0);
});
test('developer spawn on low outdoor camera uses actual land AI without creating authored population',t=>{
 const {enemies,ctx}=simulation(t);const low={...ctx,map:5,view:1};
 assert.ok(enemies.spawnDeveloper('skoth',1,low).ok);enemies.update(.05,low);
 assert.equal(enemies.actors.length,1);assert.equal(enemies.actors[0].mesh.visible,true);
});

test('actual native actor update selects daily activities without player contact across daylight and night',t=>{
 const {enemies,ctx}=simulation(t);
 for(const [kind,n] of [['jawie',2],['infected_build',1],['skoth',1]])assert.ok(enemies.spawnDeveloper(kind,n,ctx).ok);
 enemies.update(.05,ctx);
 const observed=enemies.actors.map(a=>({a,x:a.x,z:a.z,modes:new Set(),distance:0,phases:new Set()}));
 // Isolated distant observer, no direct player contact or actor state edits.
 ctx.P.x=40;ctx.P.z=-40;
 for(let n=0;n<2400;n++){
  const hour=n/100,daylight=hour>6&&hour<19?1:0;
  enemies.update(.1,{...ctx,TOD:{hour},daylight,WX:{name:'clear'},moving:false});
  for(const o of observed){
   o.distance+=Math.hypot(o.a.x-o.x,o.a.z-o.z);o.x=o.a.x;o.z=o.a.z;
   if(o.a.dailyActing){o.modes.add(o.a.dailyLife.mode);o.phases.add(o.a.dailyLife.phase);}
   assert.equal(o.a.atkT,0);
  }
 }
 for(const o of observed){
  assert.ok(o.distance>2,o.a.kind+' '+o.distance);
  assert.ok(o.phases.size>=3,o.a.kind+' phases '+[...o.phases]);
  assert.ok(o.modes.size>=2,o.a.kind+' modes '+[...o.modes]);
 }
 assert.ok(observed.find(o=>o.a.kind==='infected_build').modes.has('work'));
});

test('native Jawie starts a normal committed swing after a real audible tell',t=>{
 const {enemies,ctx}=simulation(t);assert.ok(enemies.spawnDeveloper('jawie',1,ctx).ok);enemies.update(.05,ctx);
 const a=enemies.actors[0];ctx.P.x=a.x;ctx.P.z=a.z+1.6;let first=null,hit=0;
 for(let i=0;i<180;i++){
  enemies.update(1/30,{...ctx,TOD:{hour:12},moving:true,run:true,onPlayerHit:()=>hit++});
  if(a.atkT>0&&first===null)first=i/30;
 }
 assert.ok(first>=1.5&&first<4,'first windup '+first);assert.ok(hit>0);
});
