import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from '../lib/three-r187/build/three.module.js';
import {registerHooks} from 'node:module';
registerHooks({resolve(id,ctx,next){return id==='three'?{url:new URL('../lib/three-r187/build/three.module.js',import.meta.url).href,shortCircuit:true}:next(id,ctx)}});
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:512,height:256});
const {GLTFLoader}=await import('../lib/three-r187/examples/jsm/loaders/GLTFLoader.js');
import {relayPowerLayout,relayPowerSceneryConflict,relayPowerReceivers,stepRelayRotor,installRelayPower,clearRelayPowerGrass} from '../src/station/relay_power.js';
import {activateReceivers,coverAt,contactAt,receiverProxies} from '../src/env/receivers.js';
import {moveStationPlayer,stationPositionClear} from '../src/station/station_collision.js';
const path='assets/game/locations/relay_power/',manifest=JSON.parse(fs.readFileSync(path+'manifest.json'));
const scene=(await new GLTFLoader().parseAsync(Uint8Array.from(fs.readFileSync(path+manifest.model)).buffer,'')).scene;
const layout=relayPowerLayout(manifest);
test('V2 layout has twelve panels inside compound and clear original routes',()=>{
 assert.equal(layout.rackPositions.length,2);assert.equal(layout.boxes.length,4);
 assert.throws(()=>relayPowerLayout({...manifest,version:1}));
 for(const b of layout.racks){assert.ok(b.x-b.rx>=13.5&&b.x+b.rx<21.5);}
 const points=[[-6.5,13.5],[-14+3.85,-14-1.07],[2.15,-16+4.05],[-33-.5,-8+4.4],[-27,6+3.4],[9+2,-30+3.6],[9.2,-24.4],[15+1.65,-3+4.85]];
 for(const [x,z] of points)assert.ok(stationPositionClear(x,z,.4,layout.boxes,[],-36,36,-36,36),'original standing point '+[x,z]);
 const p={x:15.7,z:-22.5};moveStationPlayer(p,0,0,.4,layout.boxes,[],-36,36,-36,36);assert.ok(stationPositionClear(p.x,p.z,.4,layout.boxes,[],-36,36,-36,36));
});
test('Native receiver footprints shield panel surface and footing, not full rack volume or sky',()=>{
 const {zone}=relayPowerReceivers(layout);activateReceivers(T,{id:0,bounds:{x0:-49,x1:49,z0:-49,z1:49}},zone,[]);
 assert.equal(coverAt(0,15.7,-22.9,.4),1);
 assert.equal(coverAt(0,15.7,-22.9,3),0);
 assert.equal(contactAt(15.7,-22.9),0);
 assert.equal(coverAt(0,11.5,-22.9,.4),0);
 assert.ok(contactAt(-3,-28)>10);
 assert.equal(receiverProxies(0).length,0);
});
test('Asset import: one turbine, two shared six-panel racks, battery; yaw and rotor are real independent nodes',()=>{
 const ctx={T,sc:new T.Scene(),SPR:[],sol:[],circ:[],SH:[]};
 const pack=installRelayPower(ctx,manifest,scene);assert.equal(pack.roots.length,4);assert.equal(ctx.sol.length,4);assert.equal(pack.group.visible,false);assert.equal(pack.inspect().solarModules,12);assert.ok(pack.inspect().solarClearcoat>.35);
 const firstMesh=o=>{let m;o.traverse(x=>{if(!m&&x.isMesh)m=x;});return m;};
 assert.equal(firstMesh(pack.roots[1]).geometry,firstMesh(pack.roots[2]).geometry);
 const rotor=pack.roots[0].getObjectByName('TurbineRotor'),y=pack.roots[0].getObjectByName('TurbineYaw');
 const env={wind:{speed:2,dirx:1,dirz:0},wx:{storm:0}};
 for(let i=0;i<60;i++)pack.update({visible:true,dt:.05,env,wet:1,reduced:false});
 assert.ok(rotor.rotation.z>0);assert.ok(y.rotation.y<-.8);assert.equal(pack.group.visible,true);
 const before=pack.inspect();pack.update({visible:false,dt:.05,env,wet:1,reduced:false});assert.equal(pack.inspect().angle,before.angle);assert.equal(pack.group.visible,false);
 pack.update({visible:true,dt:.05,env,wet:1,reduced:true});assert.equal(pack.inspect().angle,before.angle);
 const LS={dir:new T.Vector3(1,1,0).normalize(),castStr:1,dayContrast:0};pack.updateShadow(true,LS,{shadowRGB:[5,8,18]},1);assert.equal(pack.shadowGroup.visible,true);assert.equal(pack.shadowGroup.children.length>4,true);
 const projected=pack.shadowGroup.children[0].material,shader={...T.ShaderLib.basic,uniforms:{}};projected.onBeforeCompile(shader);assert.match(shader.vertexShader,/uRelaySlope/);assert.match(shader.vertexShader,/pRelay/);
 pack.updateShadow(false,LS,{},1);assert.equal(pack.shadowGroup.visible,false);
 const set={group:new T.Group(),dispose(){this.group.clear();}};pack.decorateArrival(set);assert.equal(set.group.children[0].visible,true);assert.ok(set.group.getObjectByName('StationBatteryCabinet'));set.dispose();
});
test('Install failure leaves station arrays and scenery untouched',()=>{
 const ctx={T,sc:new T.Scene(),SPR:[],sol:[{x:-3,z:-28,rx:1,rz:1}],circ:[],SH:[]};assert.throws(()=>installRelayPower(ctx,manifest,scene));assert.equal(ctx.sc.children.length,0);assert.equal(ctx.sol.length,1);
});
test('Seeded conflict cone and grass compaction preserve unrelated objects and attribute order',()=>{
 const mock=(key,x,z,h,w)=>({userData:{key,x,z,h,w}});assert.ok(relayPowerSceneryConflict(mock('fol_round_canopy_tree',-7,-28,13,6),layout));assert.equal(relayPowerSceneryConflict(mock('fol_round_canopy_tree',-25,-28,13,6),layout),false);assert.equal(relayPowerSceneryConflict(mock('bld_relay_station',-3,-28,24,7),layout),false);
 const geo=new T.PlaneGeometry(),mat=new T.MeshBasicMaterial(),inst=new T.InstancedMesh(geo,mat,3);const m=new T.Matrix4();
 for(const [i,x,z] of [[0,-20,-20],[1,15.7,-22.5],[2,20,0]])inst.setMatrixAt(i,m.makeTranslation(x+.3,.3,z+.3));
 geo.setAttribute('aPhase',new T.InstancedBufferAttribute(new Float32Array([.1,.2,.3]),1));const grass={meshes:[inst],count:3};assert.equal(clearRelayPowerGrass(T,grass,layout),1);assert.equal(inst.count,2);inst.getMatrixAt(1,m);assert.ok(Math.abs(m.elements[12]-20.3)<1e-4);assert.ok(Math.abs(geo.getAttribute('aPhase').getX(1)-.3)<1e-5);
});
test('Wind cut-in, storm brake and hidden/reduced pause',()=>{
 const a={rpm:0,yaw:0,angle:0};for(let i=0;i<300;i++)stepRelayRotor(a,.05,{speed:2,dirx:0,dirz:1},0,false);assert.ok(a.rpm>16&&a.rpm<20);const b={...a};stepRelayRotor(a,.05,{speed:3,dirx:0,dirz:1},1,true);assert.deepEqual(a,b);for(let i=0;i<300;i++)stepRelayRotor(a,.05,{speed:4,dirx:0,dirz:1},1,false);assert.ok(a.rpm<.01);
});
