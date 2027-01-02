import test from 'node:test';
import assert from 'node:assert/strict';
import {DEV_AREA_GROUPS,devAreaById,createDevAreaNavigator} from '../src/station/story/dev_areas.js';
import {HUB} from '../src/station/interiors_hub_layout.js';
import {SECRET_MAP} from '../src/station/secret_access.js';
const areas=DEV_AREA_GROUPS.flatMap(g=>g.areas);
function rig(start={}){
 const s={started:true,dev:true,busy:false,map:0,room:-1,building:null,...start},calls=[];
 const api={
  getState:()=>({...s}),
  async closeMenu(){calls.push('menu')},
  async beginSession(){calls.push('protect')},
  async leaveInterior(){calls.push('leave');s.room=-1;s.building=null;},
  async travel(map,options){assert.equal(s.room,-1);assert.deepEqual(options,{developer:true});calls.push(['travel',map]);s.map=map;},
  async enterRelayRoom(room){assert.equal(s.map,0);calls.push(['relay',room]);s.room=room;},
  async enterBuilding(building){calls.push(['building',building]);s.room=9;s.building=building;},
 };
 return {s,calls,api};
}
test('developer catalog contains all ten public maps and all authored interiors once',()=>{
 assert.deepEqual(DEV_AREA_GROUPS[0].areas.map(a=>a.map),[0,1,2,3,4,5,6,7,8,10,12,13,14,15,16,17,18,19,20,21,22,23,26]);
 const roomIds=areas.filter(a=>a.room===9).map(a=>a.building).sort();
 assert.deepEqual(roomIds,Object.keys(HUB.ROOMS).sort());
 assert.deepEqual(areas.filter(a=>a.room!==undefined&&a.room!==9).map(a=>a.room),[0,1,2]);
 assert.equal(areas.length,new Set(areas.map(a=>a.id)).size);
 const secret=areas.filter(a=>a.map===SECRET_MAP);
 assert.equal(secret.length,1);assert.equal(secret[0].spoiler,true);
 assert.match(secret[0].label,/spoiler/i);assert.equal(DEV_AREA_GROUPS.at(-1).areas[0],secret[0]);
 // No route coordinates, parent entrance or secret proper name in catalog.
 assert.ok(areas.every(a=>!('x' in a)&&!('z' in a)&&!('entrance' in a)));
 assert.equal(devAreaById(8).label,'Deepwood');
});
test('normal mode, not started, busy, and unknown destinations cannot run any transition',async()=>{
 for(const start of [{dev:false},{started:false},{busy:true}]){
  const r=rig(start);assert.equal((await createDevAreaNavigator(r.api)('8')).ok,false);assert.deepEqual(r.calls,[]);
 }
 const r=rig();assert.equal((await createDevAreaNavigator(r.api)('unknown')).ok,false);assert.deepEqual(r.calls,[]);
});
test('direct cross-map cave jump leaves current interior then awaits correct parent before opening',async()=>{
 const r=rig({map:7,room:9,building:'army_mess'});
 const res=await createDevAreaNavigator(r.api)('city_underground');
 assert.equal(res.ok,true);assert.deepEqual(r.calls,['menu','protect','leave',['travel',2],['building','city_underground']]);
 assert.equal(r.s.map,2);assert.equal(r.s.room,9);
});
test('every known interior enters through its owning map and correct room id',async()=>{
 for(const dest of areas.filter(a=>a.room!==undefined)){
  const r=rig({map:6,room:-1});
  const res=await createDevAreaNavigator(r.api)(dest.id);assert.equal(res.ok,true,dest.id);
  assert.equal(r.s.map,dest.map);assert.equal(r.s.room,dest.room);
  if(dest.room===9)assert.equal(r.s.building,dest.building);else assert.equal(r.s.building,null);
 }
});
test('failed parent load does not enter destination interior or bypass normal gating',async()=>{
 const r=rig();r.api.travel=async()=>{r.calls.push('failed map');};
 const res=await createDevAreaNavigator(r.api)('city_underground');
 assert.equal(res.ok,false);assert.deepEqual(r.calls,['menu','protect','failed map']);
});
test('failed and wrong interior exits stop jump without travel; developer toggle off cancels',async()=>{
 const r=rig({map:2,room:9,building:'city_flat'});
 r.api.leaveInterior=async()=>r.calls.push('exit failed');
 assert.equal((await createDevAreaNavigator(r.api)('7')).ok,false);assert.deepEqual(r.calls,['menu','protect','exit failed']);
 const q=rig();q.api.closeMenu=async()=>{q.calls.push('menu');q.s.dev=false;};
 assert.equal((await createDevAreaNavigator(q.api)('8')).ok,false);assert.deepEqual(q.calls,['menu']);
});
test('only explicit developer navigation reaches optional encounter test, then leaves through chosen safe map',async()=>{
 const r=rig();const jump=createDevAreaNavigator(r.api);
 assert.equal((await jump('optional-encounter')).ok,true);assert.equal(r.s.map,SECRET_MAP);
 assert.equal((await jump('3')).ok,true);assert.equal(r.s.map,3);
 assert.deepEqual(r.calls,['menu','protect',['travel',SECRET_MAP],'menu','protect',['travel',3]]);
});
test('concurrent jump cannot interrupt a loading transition',async()=>{
 const r=rig();let release;
 r.api.travel=async map=>{r.calls.push(['travel',map]);await new Promise(yes=>release=yes);r.s.map=map;};
 const jump=createDevAreaNavigator(r.api);const first=jump('8');
 while(!release)await Promise.resolve();
 assert.equal((await jump('7')).ok,false);release();assert.equal((await first).ok,true);
 assert.equal(r.s.map,8);
});
