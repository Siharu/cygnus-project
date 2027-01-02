import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from '../lib/three-r187/build/three.module.js';
import {BACKROOM_SPAWN,BACKROOM_ORIGIN,BACKROOM_CELL,backroomCollide} from '../src/station/backrooms_layout.js';
import {BACKROOM_CAMERA,backroomCameraState,backroomCameraPose,backroomWallHit} from '../src/station/backrooms_camera.js';
import {BACKROOM_ART,buildBackrooms} from '../src/station/backrooms.js';

test('ground shot has eye-height camera, visible actor, full-width open east corridor',()=>{
 const P={...BACKROOM_SPAWN,hx:1,hz:0},s=backroomCameraState(),q=backroomCameraPose(P,s,{dt:1});
 assert.equal(q.yaw,-Math.PI/2);assert.ok(q.position.y>1.8&&q.position.y<2.95);
 assert.ok(q.position.x<P.x&&q.target.x>P.x);assert.ok(q.distance>2&&q.distance<4.4);
 assert.ok(!q.insideActor);assert.ok(BACKROOM_CAMERA.near<.2&&BACKROOM_CAMERA.far<100);
});
test('camera probe stays on same side as player next to a solid wall, close fallback hides actor',()=>{
 const P={x:BACKROOM_ORIGIN+.58,z:BACKROOM_SPAWN.z,hx:1,hz:0};
 const d=backroomWallHit(P.x,P.z,-1,0,4.4);assert.ok(d<.5);
 const q=backroomCameraPose(P,backroomCameraState(),{dt:1});
 assert.ok(q.insideActor);assert.equal(q.position.x,P.x);assert.equal(q.position.z,P.z);
 assert.ok(q.position.y<2&&q.target.x>P.x);
});
test('camera arm cannot cross generated nearby walls, even after heading changes',()=>{
 for(let a=-4;a<=4;a++)for(let b=-4;b<=4;b++){
  const x=BACKROOM_ORIGIN+(a+.5)*BACKROOM_CELL,z=BACKROOM_ORIGIN+(b+.5)*BACKROOM_CELL;
  for(let i=0;i<8;i++){
   const angle=i*Math.PI/4,P={x,z,hx:Math.sin(angle),hz:Math.cos(angle)},q=backroomCameraPose(P,backroomCameraState(),{dt:1});
   const c={x:q.position.x,z:q.position.z};backroomCollide(c,.15);
   assert.ok(Math.hypot(c.x-q.position.x,c.z-q.position.z)<1e-6);
  }
 }
});
test('yaw smoothing is stable across frame rates (no frame-based lerp)',()=>{
 function run(dt){const state=backroomCameraState(),p={...BACKROOM_SPAWN,hx:1,hz:0};backroomCameraPose(p,state,{dt});p.hx=0;p.hz=1;for(let i=0;i<Math.round(1/dt);i++)backroomCameraPose(p,state,{dt});return state.yaw}
 assert.ok(Math.abs(run(1/30)-run(1/144))<1e-6);
});
test('native art files exist; full-height walls, continuous ceiling and lamp sprites are generated',()=>{
 for(const name of Object.values(BACKROOM_ART)){const b=fs.readFileSync(new URL('../assets/game/backrooms/'+name,import.meta.url));assert.ok(b.length>2000&&b.subarray(1,4).toString()==='PNG')}
 const art=Object.fromEntries(Object.keys(BACKROOM_ART).map(k=>[k,new T.Texture()]));
 const area=buildBackrooms({T,sc:new T.Scene(),art});area.setVisible(true);const chunk=area.group.children[0];
 const wall=chunk.getObjectByName('Full-height sprite wallpaper'),ceil=chunk.getObjectByName('Continuous acoustic sprite ceiling'),lit=chunk.getObjectByName('Lit fluorescent sprites');
 assert.equal(wall.material.map,art.wallpaper);assert.equal(ceil.material.map,art.ceiling);assert.equal(lit.material.map,art.on);
 assert.ok(!wall.material.onBeforeCompile.toString().includes('discard'));
 const a=ceil.geometry.attributes.position;for(let i=0;i<a.count;i++)assert.ok(Math.abs(a.getY(i)-2.95)<1e-5);
 assert.equal(area.chunkCount,9);
});
test('production selects low camera and preloads only private Backrooms art',()=>{
 const s=fs.readFileSync(new URL('../src/station/main.js',import.meta.url),'utf8');
 assert.match(s,/lowCamera=m=>.*BACKROOM_MAP/);assert.match(s,/await mod\.loadBackroomArt\(T\)/);
 assert.match(s,/MAP===BACKROOM_MAP&&zone\(MAP\)\?\.insideActor\)ps\.visible=false/);
});
