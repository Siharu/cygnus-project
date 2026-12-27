import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from '../lib/three-r187/build/three.module.js';
import {registerHooks} from 'node:module';
registerHooks({resolve(id,ctx,next){return id==='three'?{url:new URL('../lib/three-r187/build/three.module.js',import.meta.url).href,shortCircuit:true}:next(id,ctx)}});
// Geometry tests only. Node has no browser image decoder.
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1,height:1});
const {GLTFLoader}=await import('../lib/three-r187/examples/jsm/loaders/GLTFLoader.js');
import {paintProjection} from '../src/station/field_paint.js';
import {recessExperimentWindows} from '../src/station/experiment_windows.js';
import {cutRotors,finish,stepFans} from '../src/station/painted_base.js';
const read=p=>fs.readFileSync('assets/game/locations/'+p);
const glb=p=>new GLTFLoader().parseAsync(Uint8Array.from(read(p)).buffer,'');
const field=(await glb('field.glb')).scene;
const json=p=>JSON.parse(read('painted_views/'+p));
const models=json('manifest.json').models;
for(const [key,m] of Object.entries(models))test(key,async()=>{
 const obj=field.getObjectByName(key).clone();
 obj.position.set(0,0,0);
 obj.traverse(o=>{if(o.isMesh)paintProjection(T,o,key)});
 if(m.fan_count){
   const rotors=cutRotors(obj,(await glb('painted_views/'+m.fan_sidecar)).scene,json(m.fan_cut_manifest));
   assert.equal(rotors.length,2);
   stepFans(rotors,.1,1,true,false);
   for(const r of rotors)assert.ok(Math.abs(r.rotation.y-Math.PI/5)<1e-6);
   const angle=rotors[0].rotation.y;
   stepFans(rotors,.1,4,false,false);stepFans(rotors,.1,4,true,true);
   assert.equal(rotors[0].rotation.y,angle);
 }
 const panes=recessExperimentWindows(T,obj,key);
 assert.equal(panes.length,m.glass_pane_count);
 const materials=new Map();
 finish(T,obj,{materials,cameras:json(m.projection_manifest),uniforms:{}});
 for(const pane of panes)assert.ok(pane.userData.experimentGlass&&!pane.geometry.attributes.baseProjection);
 const faces=new Set();
 obj.traverse(o=>{
   const a=o.geometry?.attributes.baseProjection;
   if(!a)return;
   for(let i=0;i<a.count;i++)if(a.getW(i)>0){assert.ok(a.getZ(i)>0&&a.getZ(i)<50);faces.add(a.getW(i))}
 });
 assert.equal(faces.size,5);
 for(const mat of materials.values()){
   const sh={...T.ShaderLib.standard,uniforms:{}};
   mat.onBeforeCompile(sh);
   assert.match(sh.fragmentShader,/float depthM/);
   assert.match(sh.vertexShader,/vBaseProj=baseProjection/);
 }
});
import {yardKit,buildYard} from '../src/station/base_yard.js';
import {baseDoorObjects} from '../src/station/base_interiors_layout.js';
test('military yard footprints and approach routes',()=>{
 const solids=[];
 for(const [name,x,z,turn=0,,scale=1] of yardKit){
   const o=field.getObjectByName(name).clone();
   o.position.set(x,0,z);o.rotation.y=turn*Math.PI/2;o.scale.setScalar(scale);
   const b=new T.Box3().setFromObject(o),c=b.getCenter(new T.Vector3()),d=b.getSize(new T.Vector3());
   solids.push({name,x:c.x,z:c.z,rx:d.x*.47,rz:d.z*.47});
 }
 buildYard(T,()=>{},(x,z,rx,rz)=>solids.push({name:'yard',x,z,rx,rz}));
 const overlaps=[];
 for(const [i,a] of solids.entries())for(const b of solids.slice(i+1)){
   if(Math.abs(a.x-b.x)<a.rx+b.rx&&Math.abs(a.z-b.z)<a.rz+b.rz)overlaps.push([a.name,a.x,a.z,b.name,b.x,b.z]);
 }
 assert.deepEqual(overlaps,[]);
 const open=(x,z)=>!solids.some(b=>Math.abs(x-b.x)<b.rx+.4&&Math.abs(z-b.z)<b.rz+.4);
 const q=[[0,20]],seen=new Set(['0,20']);
 for(const [x,z] of q)for(const [a,b] of [[x+.25,z],[x-.25,z],[x,z+.25],[x,z-.25]]){
   if(Math.abs(a)>23||b< -19||b>24||(b>=18.4&&Math.abs(a)>2.3)||seen.has([a,b].join())||!open(a,b))continue;
   q.push([a,b]);seen.add([a,b].join());
 }
 for(const {x,z} of [...baseDoorObjects(0),{x:0,z:23},{x:19,z:-2.6},{x:12,z:13.4},{x:-4.7,z:14.3},{x:-17,z:-9.4}]){
   assert.ok(open(x,z)&&seen.has([Math.round(x*4)/4,Math.round(z*4)/4].join()),'blocked '+[x,z]);
 }
});
