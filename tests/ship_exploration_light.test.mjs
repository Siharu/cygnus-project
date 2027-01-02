import test from 'node:test';import assert from 'node:assert/strict';
import * as T from '../lib/three-r187/build/three.module.js';
import {SHIP_DECKS} from '../src/station/drift/decks.js';
import {deriveShipLights,sampleShipField,createShipInteriorLighting} from '../src/station/drift/ship_interior_light.js';
import {shipExplorationZoom,worldZoomForView,worldZoomCompose,worldZoomFocus} from '../src/station/camera_zoom.js';
test('ship camera is character-centred and does not change the land, perspective, cutscene, or saved zoom range',()=>{
 assert.equal(shipExplorationZoom(0,true),1);assert.equal(shipExplorationZoom(16,false),1);
 assert.equal(shipExplorationZoom(14,false),1.48);assert.equal(shipExplorationZoom(15,true),1.9);
 assert.equal(shipExplorationZoom(19,false),1.48);
 assert.equal(worldZoomForView(1,{shipScale:1.9}),1.9);
 assert.equal(worldZoomForView(1.5,{shipScale:1.9}),2.35);
 assert.equal(worldZoomForView(1.5,{shipScale:1.9,cinematic:true}),1);
 assert.equal(worldZoomCompose(1.9,{ship:true}),1.9);
 assert.equal(worldZoomFocus(1,2,{x:4,z:6},1.9).weight,1);
});
test('practical lighting shares authored room positions and respects bridge exterior',()=>{
 const d=SHIP_DECKS[15],p=deriveShipLights(d),a=p.rooms[0].lamp;
 assert.ok(p.props.length>10);assert.ok(p.lamps.length>=d.rooms.length);
 const near=sampleShipField(d,p,a.x,a.z),far=sampleShipField(d,p,a.x,a.z+3.8);
 assert.ok(near.level>far.level);assert.ok(near.warm>far.warm);
 const b=SHIP_DECKS[19],bp=deriveShipLights(b);
 assert.equal(sampleShipField(b,bp,-30,4).covered,0);
 assert.equal(sampleShipField(b,bp,-30,-2).covered,1);
 assert.equal(createShipInteriorLighting(T,SHIP_DECKS[20]),null);
});
test('each covered deck has a finite local light texture and retains existing shader callbacks',()=>{
 for(const id of [15,18,19,21,22,23]){
  const field=createShipInteriorLighting(T,SHIP_DECKS[id]);
  assert.ok(field.texture.image.data.length>0);
  const mat=new T.MeshBasicMaterial();let called=0;mat.onBeforeCompile=()=>{called++};mat.customProgramCacheKey=()=> 'previous-callback';
  field.bind(mat);const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};mat.onBeforeCompile(shader);
  assert.equal(called,1);assert.match(mat.customProgramCacheKey(),/previous-callback/);
  assert.match(shader.vertexShader,/vShipPractical=position/);assert.match(shader.fragmentShader,/uShipPractical/);
 }
});
