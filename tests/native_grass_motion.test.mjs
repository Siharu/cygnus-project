import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import {bindRootedGrassWind,bindHerbGrassWind,createHerbCardGeometry,grassPoseFrame,ROOTED_GRASS_GLSL} from '../src/station/grass_motion.js';
import {windUniforms,windSway,updateWalker} from '../src/station/wind.js';
import {createGrassClumpGeometry} from '../src/station/deepwood_grass_carpet.js';
const shader=()=>({uniforms:{},vertexShader:'#include <uv_vertex>\n#include <begin_vertex>',fragmentShader:'#include <fog_fragment>'});

test('native radial blade roots remain fixed, and each blade has independently curved subdivisions',()=>{
 const g=createGrassClumpGeometry(T),pos=g.getAttribute('position'),b=g.getAttribute('aGCBend');
 let roots=0,tips=0;
 for(let i=0;i<pos.count;i++){
  if(pos.getY(i)===0){roots++;assert.equal(b.getX(i),0);}
  if(b.getX(i)===1)tips++;
 }
 assert.equal(roots,14);assert.equal(tips,7);
 assert.match(ROOTED_GRASS_GLSL,/weight<=0\./);
 assert.match(ROOTED_GRASS_GLSL,/modelMatrix|plant\[3\]/);
 assert.match(ROOTED_GRASS_GLSL,/gustWaveAt/);
 assert.match(ROOTED_GRASS_GLSL,/uWalker\.zw-uWalker\.xy/);
});
test('native grass and painted herb material share world wind and synchronized gust uniforms',()=>{
 const mat=bindRootedGrassWind(new T.MeshBasicMaterial()),sh=shader();mat.onBeforeCompile(sh);
 const herb=bindHerbGrassWind(new T.MeshBasicMaterial(),{height:1.4}),hs=shader();herb.onBeforeCompile(hs);
 for(const k of ['uSwayT','uSwayW','uWindDir','uGustPhase','uGustOrigin','uWalker']){
  assert.equal(sh.uniforms[k],windUniforms[k]);assert.equal(hs.uniforms[k],windUniforms[k]);
 }
 windSway(6,3,0,1,.8,9,.7,3000,3000);updateWalker(.1,{x:3010,z:3001},4);
 assert.equal(sh.uniforms.uSwayT.value,6);assert.equal(hs.uniforms.uWindDir.value.y,1);
 assert.equal(hs.uniforms.uGustOrigin.value.x,3000);
 assert.match(sh.vertexShader,/modelMatrix\*instanceMatrix/);
 assert.match(hs.vertexShader,/vMapUv.x=\(frameIndex\*192/);
 assert.match(hs.vertexShader,/position.y\/uHerbHeight/);
 updateWalker(0,null,4);windSway(0,0);
});
test('segmented cards provide a grounded root and enough geometry for continuous curvature',()=>{
 const g=createHerbCardGeometry(T,1.5,1);
 const p=g.getAttribute('position');let root=0;
 for(let i=0;i<p.count;i++)if(Math.abs(p.getY(i))<1e-7)root++;
 assert.equal(root,3);assert.equal(p.count,18);assert.ok(g.index.count>6);
});
test('painted herb frames ping-pong instead of snapping from the last frame to first',()=>{
 assert.deepEqual([0,.83,1.66,2.49,3.32,4.15,4.98].map(t=>grassPoseFrame(t)),[0,1,2,3,2,1,0]);
 assert.equal(grassPoseFrame(0,1,2,0),grassPoseFrame(99,1,2,0));
});
