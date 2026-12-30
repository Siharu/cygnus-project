import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {registerHooks} from 'node:module';
import * as T from '../lib/three-r187/build/three.module.js';
import {buildYard} from '../src/station/base_yard.js';
import {loadPaintedYard,validateYardModel,yardPlacementMatches,opaqueYardMaterial,YARD_MODEL_KEYS} from '../src/station/painted_yard.js';
registerHooks({resolve(id,ctx,next){return id==='three'?{url:new URL('../lib/three-r187/build/three.module.js',import.meta.url).href,shortCircuit:true}:next(id,ctx)}});
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1,height:1});
const {GLTFLoader}=await import('../lib/three-r187/examples/jsm/loaders/GLTFLoader.js');
const dir=new URL('../assets/game/locations/painted_yard/',import.meta.url);
const manifest=JSON.parse(fs.readFileSync(new URL('manifest.json',dir)));
const archived=new Map();
for(const key of YARD_MODEL_KEYS){const bytes=fs.readFileSync(new URL(manifest.models[key].file,dir));archived.set(key,{scene:(await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'')).scene});}
const loadOK=url=>Promise.resolve(archived.get(url.split('/').at(-2)));
const warn=()=>{};
const create=async(loadModel=loadOK,readManifest=async()=>manifest)=>loadPaintedYard(T,{readManifest,loadModel,warn});
const run=model=>{const objs=[],solids=[];buildYard(T,o=>objs.push(o),(...v)=>solids.push(v),model);return {objs,solids};};
const solidKinds=['truck_covered','truck_open','guard_post','watchtower','watchtower','barrier','barrier','signal_mast','generator'];
const checkSolids=solids=>{assert.deepEqual(solids.map(v=>v.slice(0,5)),manifest.solids);assert.deepEqual(solids.map(v=>v[5]),solidKinds);};
test('all seven real UV GLBs match authored geometry, glazing and bounds',()=>{
 for(const key of YARD_MODEL_KEYS){const model=archived.get(key).scene;assert.ok(validateYardModel(T,model,manifest.models[key]),key);}
});
test('nine exact source placements, unchanged collision and no duplicate fallbacks',async()=>{
 const kit=await create();assert.equal(kit.loadedCount,7);
 const {objs,solids}=run((...a)=>kit.model(...a));assert.equal(objs.length,9);checkSolids(solids);assert.deepEqual(solids,run().solids);
 for(const [i,obj] of objs.entries()){const p=manifest.placements[i];assert.equal(obj.userData.paintedYardModel,p.model);assert.deepEqual(obj.position.toArray(),p.position);assert.ok(Math.abs(obj.rotation.y-p.rotationY)<1e-9);}
 const firstMesh=o=>{let m;o.traverse(x=>{if(!m&&x.isMesh)m=x;});return m;};
 for(const [a,b] of [[3,4],[5,6]]){const p=firstMesh(objs[a]),q=firstMesh(objs[b]);assert.notEqual(p,q);assert.equal(p.geometry,q.geometry);assert.equal(p.material,q.material);}
});
test('individual decode failure and changed placement preserve procedural source visual',async()=>{
 const kit=await create(url=>url.includes('/truck_open/')?Promise.reject(Error('simulated decoder failure')):loadOK(url));
 const {objs,solids}=run((...a)=>kit.model(...a));assert.equal(kit.loadedCount,6);assert.equal(objs.length,9);checkSolids(solids);assert.equal(objs.filter(x=>x.userData.paintedYardModel).length,8);assert.ok(objs[1].isMesh&&!objs[1].userData.paintedYardModel);assert.ok(!kit.model('watchtower',-20,-17,1));
 assert.equal(await create(loadOK,async()=>{throw Error('manifest missing')}),null);assert.equal(run().objs.length,9);
});
test('low-tier glazing switches shared material reversibly; mirror clone cannot mutate source',async()=>{
 const kit=await create();const {objs}=run((...a)=>kit.model(...a));const glass=[];for(const o of objs)o.traverse(x=>{if(x.isMesh&&x.material.transmission>0)glass.push(x)});assert.equal(glass.length,3);
 const originals=glass.map(x=>x.material),cache=new Map();for(const m of originals){const fallback=opaqueYardMaterial(m,cache);assert.ok(m.transmission>0);assert.equal(fallback.transmission,0);assert.equal(fallback.map,m.map);}
 kit.setLowQuality(true);assert.ok(glass.every(x=>x.material.transmission===0));kit.setLowQuality(false);assert.ok(glass.every((x,i)=>x.material===originals[i]));
 assert.ok(yardPlacementMatches(manifest,'truck_covered',8,9.7,0));assert.ok(!yardPlacementMatches(manifest,'truck_covered',8,9.8,0));
});
import {createExperimentGlass} from '../src/station/experiment_glass.js';
import {tagStaticShadow} from '../src/env/shadow_casters.js';
import {createObjectShadows} from '../src/env/object_shadows.js';
import {withPuddleReflection} from '../src/station/puddle_reflection_state.js';
test('actual yard roots enter fixed shadow, planar glazing and puddle scene paths once',async()=>{
 const kit=await create(),{objs:yard}=run((...a)=>kit.model(...a));const sc=new T.Scene(),group=new T.Group(),O=6000;group.position.set(O,0,O);sc.add(group);for(const o of yard){group.add(o);tagStaticShadow(o,{solid:true,range:42,extent:5});}
 const meshOf=o=>{const a=[];o.traverse(c=>{if(c.isMesh)a.push(c)});return a;};const camera=new T.OrthographicCamera(-22,22,15,-15,.1,300);camera.position.set(O+16,17,O+27);camera.lookAt(O,0,O);camera.updateMatrixWorld(true);
 const fixed=createObjectShadows(T,sc);let captured=[],target=null;const renderer={capabilities:{isWebGL2:true},getRenderTarget:()=>target,setRenderTarget:t=>target=t,render(s){const a=[];s.traverseVisible(x=>{if(x.isMesh)a.push(x)});captured.push(a);}};const center={x:O,z:O},sun={dir:new T.Vector3(.4,.82,.4).normalize(),castStr:1};fixed.update(renderer,camera,center,0,7,[],null,sun,true,{});assert.equal(captured[0].length,12);for(const o of yard)for(const p of meshOf(o)){p.updateWorldMatrix(true,false);assert.equal(captured[0].filter(q=>q.geometry===p.geometry&&q.matrix.equals(p.matrixWorld)).length,1);}
 group.visible=false;captured=[];fixed.update(renderer,camera,center,0,8,[],null,sun,true,{});assert.equal(captured[0].length,0);group.visible=true;
 const glass=createExperimentGlass(T,sc,O),building=new T.Group();group.add(building);const pane=new T.Mesh(new T.PlaneGeometry(2,1),new T.MeshBasicMaterial());pane.position.set(0,1,1);Object.assign(pane.userData,{experimentGlass:true,windowNormal:[0,0,1],windowPoint:[0,1,1]});building.add(pane);glass.building(building,[pane]);const ground=new T.Mesh(new T.PlaneGeometry(120,120).rotateX(-Math.PI/2),new T.ShaderMaterial({vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'void main(){gl_FragColor=vec4(1.);}',uniforms:{}}));group.add(ground);glass.sources(ground,[],[],yard.concat(yard));
 let mirror=null;const previousClip=[];target=null;const r={xr:{enabled:true},shadowMap:{autoUpdate:true},clippingPlanes:previousClip,localClippingEnabled:false,getContext:()=>({isContextLost:()=>false}),getRenderTarget:()=>target,setRenderTarget:t=>target=t,getClearAlpha:()=>1,getClearColor:c=>c.setHex(0x112233),setClearColor(){},clear(){},render(s){assert.ok(r.localClippingEnabled);assert.equal(r.clippingPlanes.length,1);mirror=s;}};glass.update(1,{cloud:.8,rain:.75,flash:0},null,new T.Color(0x4b5859));glass.render(r,camera);assert.ok(mirror);const clones=[];mirror.traverse(o=>{if(o.userData.paintedYardModel)clones.push(o)});assert.equal(clones.length,9);assert.equal(clones.reduce((n,o)=>n+meshOf(o).length,0),12);
 for(const [i,o] of clones.entries()){assert.notEqual(o,yard[i]);o.updateWorldMatrix(true,true);yard[i].updateWorldMatrix(true,true);assert.ok(o.matrixWorld.elements.every((v,j)=>Math.abs(v-yard[i].matrixWorld.elements[j])<1e-9));for(const m of meshOf(o))assert.ok(!(m.material.transmission>0));}assert.ok(yard.flatMap(meshOf).some(o=>o.material.transmission>0));assert.equal(r.localClippingEnabled,false);assert.equal(r.clippingPlanes,previousClip);assert.equal(r.xr.enabled,true);assert.equal(r.shadowMap.autoUpdate,true);assert.equal(target,null);
 const initial=yard.map(o=>[o.position.y,o.scale.y]);assert.throws(()=>withPuddleReflection({scene:sc,hide:[],sprites:[],actors:yard.concat(yard),glows:[],shadows:{hideAll(){},restoreAll(){}},reflectedQuad:null,tower:null,towerMirror:null,up:new T.Vector3(0,1,0)},()=>{for(const o of yard)assert.equal(o.scale.y,-1);throw Error('witness');}),/witness/);assert.deepEqual(yard.map(o=>[o.position.y,o.scale.y]),initial);
});
