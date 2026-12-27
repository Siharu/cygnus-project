import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../lib/three-r187/build/three.module.js';
import {createWeather} from '../src/station/weather.js';
import {prepareExterior,updateGroundAir} from '../src/env/ground_air.js';
import {activateReceivers,coverAt,contactAt,lightVisible,receiverUniforms,receiverProxies} from '../src/env/receivers.js';
import {createBaseRoofAtlas} from '../src/station/base_roof_rain.js';
import {showRoofs} from '../src/env/roof_height.js';
import {MAP_ENV} from '../src/env/maps_env.js';
import {computeExposure} from '../src/env/exposure.js';
import {moisture} from '../src/env/moisture.js';
import {dwElevation,DW_X,DW_Z} from '../src/station/deepwood_layout.js';
const env={sun:{dir:{x:0,y:1,z:0}},cloud:{coverage:1},wx:{name:'storm',rain:.78,wet:1},wind:{speed:1,dirx:1,dirz:0}};
const map={id:101,bounds:{x0:-8,x1:8,z0:-8,z1:8}};
test('command post porch, adjoining open yard, interior and return',()=>{
 const roof=createBaseRoofAtlas(T,[{key:'command_post',x:-9,z:-14,turn:0,scale:1}],MAP_ENV[7].bounds,6000);
 showRoofs(roof,true);
 prepareExterior(T,env,7,null,[]);
 updateGroundAir(T,2,env,7);
 const player={x:5991,z:5991};
 assert.equal(computeExposure(env,{map:7,player}).wetFall,0);
 assert.equal(moisture.sample(7,env,player.x,player.z,{}).standingWater,0);
 assert.equal(coverAt(7,5991,5991,3),0);
 player.z+=2;
 assert.equal(computeExposure(env,{map:7,player}).wetFall,.78);
 assert.equal(computeExposure(env,{map:7,player,room:0}).wetFall,0);
 showRoofs(roof,false);
 assert.equal(coverAt(7,5991,5991),0);
});
test('unlisted region supports slope, lake, canopy, shelter and daylight above it',()=>{
 activateReceivers(T,map,{elev:x=>x,waterAt:x=>x<0?1:null,environmentObjects:[
 {kind:'awning',x:0,z:0,rx:1,rz:1,height:3},
 {kind:'canopy',x:4,z:0,rx:2,rz:2,height:6,cover:.6}]});
 assert.ok(Math.abs(contactAt(3,0)-3)<.2);
 assert.equal(contactAt(-3,0),1);
 assert.equal(coverAt(101,0,0,1),1);
 assert.equal(coverAt(101,0,0,4),0);
 assert.ok(Math.abs(coverAt(101,4,0)-.6)<.01);
});
test('destroyed solid frees light, rain, contact and shadow proxy together',()=>{
 const zone={environmentObjects:[{kind:'solid',x:0,z:0,rx:1,rz:1,height:3}]};
 const lamp={x:-4,z:0,y:2};
 activateReceivers(T,map,zone);
 assert.equal(lightVisible(lamp,4,0,1),false);
 assert.equal(lightVisible({...lamp,y:5},4,0,5),true);
 assert.equal(receiverProxies(101).length,1);
 assert.equal(contactAt(0,0),3);
 const tex=receiverUniforms.uRoofMask.value;
 activateReceivers(T,map,zone);
 assert.equal(receiverUniforms.uRoofMask.value,tex);
 zone.environmentObjects=[];zone.environmentRevision=1;
 activateReceivers(T,map,zone);
 assert.equal(lightVisible(lamp,4,0,1),true);
 assert.equal(coverAt(101,0,0),0);
 assert.equal(receiverProxies(101).length,0);
 assert.equal(contactAt(0,0),0);
});
test('all registered profiles activate and Deepwood follows elevation',()=>{
 for(const m of Object.values(MAP_ENV))prepareExterior(T,env,m.id,null,[]);
 prepareExterior(T,env,8,{elev:(x,z)=>dwElevation(x-DW_X,z-DW_Z)},[]);
 assert.ok(Math.abs(contactAt(7000,6790)-dwElevation(0,-210))<.4);
});
test('paused simulation, drying, save, restore, legacy and inactive lamps',()=>{
 const w=createWeather({T,sc:new T.Scene(),FXK:{rn:20,sp:20,ff:0}});
 const ctx={map:0,out:true,cx:0,cz:0,hw:10,hh:10,ppu:30,lamps:[{x:1,z:0,renderI:0,cc:[1,1,1]},{x:3,z:0,renderI:1,cc:[1,1,1]}]};
 w.load({name:'storm',wet:1,timer:50});
 moisture.step(10,env);
 const a=w.save();
 w.update(0,2,ctx);moisture.step(0,env);
 assert.deepEqual(w.save(),a);
 assert.equal(w.fxMeshes[0].material.uniforms.uLamp.value[0].x,3);
 moisture.step(100,{...env,wx:{rain:0,wet:0}});
 assert.ok(moisture.state(0).pond<a.moisture[0][4]);
 w.load(JSON.parse(JSON.stringify(a)));
 assert.deepEqual(w.save().moisture,a.moisture);
 w.load({name:'clear',wet:0});
 assert.equal(moisture.state(0).pond,0);
});
test('broken footprints are rejected',()=>assert.throws(()=>activateReceivers(T,map,{environmentObjects:[{kind:'unknown'}]})));

import {windLee} from '../src/env/receivers.js';
import {createObjectShadows} from '../src/env/object_shadows.js';
test('world direction, terrain shadow receiver, prop removal and quality toggle',()=>{
 const zone={environmentObjects:[{kind:'solid',x:0,z:0,rx:1,rz:1,height:3}]};
 activateReceivers(T,map,zone);
 assert.ok(windLee(map.id,3,0,env.wind)>.3);
 assert.equal(windLee(map.id,-3,0,env.wind),0);
 const pass=createObjectShadows(T,new T.Scene()),cam=new T.PerspectiveCamera();
 const draws=[];
 const renderer={capabilities:{isWebGL2:true},getRenderTarget:()=>null,setRenderTarget(){},
   render(scene){draws.push(scene.children.filter(o=>o.visible).length)}};
 function run(x,on=true){
   pass.update(renderer,cam,{x:1,z:1},0,map.id,[],null,
     {dir:new T.Vector3(x,1,0).normalize(),castStr:1},on,{groundReceiver:'terrain'});
 }
 run(1);assert.deepEqual(draws,[1,0]);
 const vp=pass.uniforms.uFixedVP.value.clone();
 run(-1);assert.equal(vp.equals(pass.uniforms.uFixedVP.value),false);
 assert.equal(pass.uniforms.uTerrainReceiver.value,1);
 zone.environmentRevision=1;zone.environmentObjects=[];activateReceivers(T,map,zone);
 run(-1);assert.deepEqual(draws.slice(-2),[0,0]);
 run(-1,false);assert.equal(pass.uniforms.uObjectShade.value,0);
});
