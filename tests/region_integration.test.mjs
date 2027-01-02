import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {MAP_ENV,MAP_IDS} from '../src/env/maps_env.js';
import {BACKROOM_MAP} from '../src/station/backrooms_layout.js';
import {layout,isTide,FINAL_AREA_OPEN} from '../src/station/tide/layout.js';
import {VILLAGE_BOUNDS,VILLAGE_SPAWN} from '../src/station/village_layout.js';
import {fresh,migrate,exportSaveData} from '../src/station/story/core.js';
import {REGION_LAYOUT,REGION_IDS} from '../src/station/story/region_migration.js';
import {travelBlock,entersFarSide,checkpointPlayerPosition} from '../src/station/story/travel.js';
import {recordExploration,regionSurveyed,CHART_REGION_IDS} from '../src/station/story/chart_exploration.js';
import {REGION,project} from '../src/station/story/map3d.js';
import {createInteractionFocus} from '../src/station/interaction_focus.js';
import {PROPS} from '../src/station/props.js';
import {selectSky} from '../src/station/tide/sky.js';
import {devAreaById} from '../src/station/story/dev_areas.js';
import {meleeConfigForScene} from '../src/station/combat_melee.js';

test('unique registered map ids, bounds, chart projection, and creator-owned encounter isolation',()=>{
 assert.deepEqual(MAP_IDS.filter(id=>id!==BACKROOM_MAP),REGION_IDS);
 assert.ok(MAP_ENV[BACKROOM_MAP]);assert.ok(!REGION_IDS.includes(BACKROOM_MAP));
 assert.ok(!REGION[BACKROOM_MAP]&&!CHART_REGION_IDS[BACKROOM_MAP]&&!devAreaById(BACKROOM_MAP));
 for(const id of [10,12,13,14,15,16,17,18,19,20,21,22,23,26]){
  for(const other of MAP_IDS.filter(m=>m!==id)){
   const a=MAP_ENV[id].bounds,b=MAP_ENV[other].bounds;
   assert.ok(a.x1<=b.x0||a.x0>=b.x1||a.z1<=b.z0||a.z0>=b.z1, 'overlap '+id+'/'+other);
  }
  assert.ok(REGION[id]);assert.ok(devAreaById(id));assert.ok(CHART_REGION_IDS[id]);
 }
 assert.deepEqual(MAP_ENV[10].bounds,VILLAGE_BOUNDS);
 assert.deepEqual(MAP_ENV[12].bounds,layout(12).bounds);
 assert.deepEqual(MAP_ENV[13].bounds,layout(13).bounds);
 assert.equal(isTide(10),false);assert.equal(isTide(11),false);
 assert.equal(selectSky(10,{skyMode:8}),0);
 assert.notEqual(meleeConfigForScene(10),meleeConfigForScene(12));
 assert.equal(FINAL_AREA_OPEN,false);assert.equal(layout(13).locked,true);
 assert.equal(MAP_ENV[15].roofZones[0].factor,1);assert.equal(MAP_ENV[15].windShelter[0].factor,1);assert.equal(MAP_ENV[15].water,null);
});
test('travel from the appropriate branch only; all new map saves restore without mixing regions',()=>{
 const S=fresh();S.flags.cityCall=true;
 for(const [from,to] of [[5,10],[10,5],[6,12],[12,6],[12,13],[13,12]])assert.equal(travelBlock(S,from,to),undefined);
 for(const [from,to] of [[6,10],[5,12],[10,12],[10,13],[13,10]])assert.ok(travelBlock(S,from,to));
 assert.equal(entersFarSide(10,5),true);
 for(const [id,loc] of [[10,VILLAGE_SPAWN],[12,layout(12).spawn],[13,layout(13).spawn]]){
  const p={...loc,map:id,room:-1,started:true};
  assert.ok(recordExploration(S,p,MAP_ENV[id].bounds));S.player=p;
  const out=migrate(JSON.parse(exportSaveData(S)));
  assert.deepEqual(out.player,p);assert.ok(regionSurveyed(out.exploration,id));
  assert.ok(project(id,p.x,p.z,{[id]:MAP_ENV[id].bounds}).every(Number.isFinite));
 }
 assert.equal(migrate({...S,player:{map:11,x:0,z:0}}),null);
 assert.equal(migrate({...S,regionLayout:'unknown'}),null);
 assert.equal(checkpointPlayerPosition({map:10,room:9,building:'village_hall',x:300,z:303}).building,'village_hall');
});
test('legacy Codex survey coordinates migrate once; distinct village interior retained; ambiguous old exterior safely returns',()=>{
 const S=fresh();S.saveVersion=4;delete S.regionLayout;S.player={map:10,room:-1,x:9001,z:9040};
 S.exploration={10:{bounds:{x0:8960,x1:9040,z0:8949,z1:9051},rows:[1]}};
 const out=migrate(S);assert.equal(out.regionLayout,REGION_LAYOUT);assert.equal(out.saveVersion,5);
 assert.deepEqual(out.player,{map:12,room:-1,x:11001,z:11040});
 assert.equal(out.exploration[12].bounds.x0,10960);assert.equal(out.exploration[10],undefined);
 assert.deepEqual(migrate(out).player,out.player);
 const legacyField=migrate({...S,player:{map:11,room:-1,x:10001,z:10040}});
 assert.deepEqual(legacyField.player,{map:13,room:-1,x:12001,z:12040});
 const village=migrate({...S,exploration:{},player:{map:10,room:9,building:'village_hall',x:300,z:303}});
 assert.equal(village.player.map,10);assert.equal(village.player.building,'village_hall');
 assert.equal(migrate({...S,player:{...S.player,room:'invalid'}}),null);
 const unsure=migrate({...S,exploration:{}});assert.equal(unsure.player.map,0);assert.ok(unsure.regionRelocated);assert.deepEqual(unsure.bag,S.bag);
});
test('relay milk visible location and pickup focus agree; old collected key retained; forest sign hide survives cull',()=>{
 const p=PROPS[2].find(p=>p.id==='milk_carton');
 assert.deepEqual([p.x,p.z],[1.76,1.34]);assert.deepEqual(p.legacyPickup,[-3.2,-4.2]);
 assert.equal(createInteractionFocus().update([p],{x:1.76,z:1.78}).target,p);
 assert.equal(createInteractionFocus().update([p],{x:-3.2,z:-4.2}).target,null);
 const main=fs.readFileSync(new URL('../src/station/main.js',import.meta.url),'utf8');
 const forest=fs.readFileSync(new URL('../src/station/forest.js',import.meta.url),'utf8');
 assert.match(main,/p\.legacyPickup\?\{takeKey:/);assert.match(forest,/p\.s\.userData\.hide=true/);assert.match(main,/let v=!u\.hide/);
});

test('weather multiplier skips custom shader ground instead of throwing each frame',async()=>{
 const T=await import('../lib/three-r187/build/three.module.js');
 const {applyWetGroundMaterial}=await import('../src/station/lighting.js');
 const shader=new T.ShaderMaterial({uniforms:{shade:{value:new T.Color(1,1,1)}}});
 assert.equal(applyWetGroundMaterial(shader,.5),false);
 assert.equal(shader.uniforms.shade.value.r,1);
 const native=new T.MeshStandardMaterial();
 assert.equal(applyWetGroundMaterial(native,.5),true);
 assert.ok(native.color.r<1);assert.ok(Math.abs(native.roughness-.83)<1e-9);
});
