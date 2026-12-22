import test from 'node:test';import assert from 'node:assert/strict';import T from '../lib/three-r187/bootstrap.js';
import {CAVERN_APERTURES,CAVERN_DRIPS,cavernLightStrength,seepPhase,buildCavernFX,passageSeepSites,passageDripPhase,buildPassageSeeps} from '../src/station/cave_cavern_fx.js';
import {CAVE_LAYOUT,caveWalkable} from '../src/station/cave_layout.js';
const day={sun:{dir:{y:.8},color:[1,.97,.9]},cloud:{coverage:.1},wx:{rain:0}};
test('roof openings obey daylight, cloud and storm; groundwater does not',()=>{
 const bright=cavernLightStrength(day),over=cavernLightStrength({...day,cloud:{coverage:.8}}),rain=cavernLightStrength({...day,cloud:{coverage:.8},wx:{rain:1}});
 assert.ok(bright>over&&over>rain&&rain>=0);assert.equal(cavernLightStrength({sun:{dir:{y:-.2}}}),0);
 for(const d of CAVERN_DRIPS){assert.ok(caveWalkable(d.x,d.z,.37));assert.equal(seepPhase(0,d).y,d.y);const a=seepPhase(Math.sqrt(2*d.y/9.81),d);assert.ok(Math.abs(a.y-.018)<1e-5);}
 for(const a of CAVERN_APERTURES)assert.ok(caveWalkable(a.ex,a.ez,.37));
});
test('local cave spots and shafts switch off at night and beyond corridor',()=>{
 let dist=0;const fx=buildCavernFX(T,new T.Group(),CAVE_LAYOUT,{pathDistance:()=>dist});
 const roof=fx.group.children.find(o=>o.name==='high irregular vaulted roof cavities');assert.ok(roof);assert.equal(roof.visible,false);fx.update(1,{x:60,z:-8},day,1,{cinematic:true});assert.equal(roof.visible,true);
 const spot=fx.group.children.filter(o=>o.isSpotLight),shaft=fx.group.children.filter(o=>o.name==='skylight dust volume');
 assert.equal(spot.length,2);assert.equal(shaft.length,2);
 for(let i=0;i<30;i++)fx.update(i*.1,{x:40,z:-8},day,1);
 assert.ok(spot.every(o=>o.visible&&o.intensity>0));assert.ok(shaft.every(o=>o.visible));
 for(let i=0;i<45;i++)fx.update(i*.13,{x:40,z:-8},{sun:{dir:{y:-.2}}},1);
 assert.ok(spot.every(o=>!o.visible));assert.ok(shaft.every(o=>!o.visible));
 dist=90;fx.update(10,{x:60,z:-8},day,1);assert.equal(fx.group.visible,false);
});

test('passage drips are scattered, independently timed and culled behind rock',()=>{
 const sites=passageSeepSites(CAVE_LAYOUT);
 assert.ok(sites.length>=8);
 for(const site of sites){assert.ok(caveWalkable(site.x,site.z,.09));assert.ok(site.period>=4.2&&site.period<=11.7);}
 assert.ok(new Set(sites.map((s,i)=>passageDripPhase(17,s,i).phase.toFixed(3))).size>=8);
 let path=0;
 const fx=buildPassageSeeps(T,new T.Group(),CAVE_LAYOUT,()=>path);
 let active=false;
 for(let i=0;i<40;i++){fx.update(i*.25,sites[0],2);active ||= fx.group.children.some(o=>o.visible);}
 assert.ok(active);
 path=100;fx.update(10,sites[0],2);
 assert.ok(fx.group.children.every(o=>!o.visible));
});
