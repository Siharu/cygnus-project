import test from 'node:test';
import assert from 'node:assert/strict';
import {geometrySunStrength,GEOMETRY_SUN_GLSL} from '../src/env/geometry_sun.js';
const env={key:{body:'sun'},sun:{dir:{y:.42}},cloud:{coverage:.1},wx:{rain:0,mist:0,storm:0},quality:{tier:2},events:[]};
test('geometry sunlight follows ordinary daylight and quality, independent of map',()=>{
 for(let map=0;map<14;map++)assert.equal(geometrySunStrength(env,{sun:1},{map}),1);
 assert.ok(geometrySunStrength({...env,cloud:{coverage:.65}},{sun:1})>0);
 assert.ok(geometrySunStrength({...env,cloud:{coverage:.65}},{sun:1})<1);
 assert.equal(geometrySunStrength(env,{sun:1},{quality:.5}),.5);
});
test('sun shafts do not leak into heavy weather, night, rooms or special skies',()=>{
 for(const e of [{...env,key:{body:'moon'}},{...env,events:[{}]},{...env,sun:{dir:{y:0}}},{...env,cloud:{coverage:1}},{...env,wx:{rain:1}},{...env,wx:{storm:1}},{...env,quality:{tier:0}}])
   assert.equal(geometrySunStrength(e,{sun:1}),0);
 assert.equal(geometrySunStrength(env,{sun:1,black:1}),0);
 assert.equal(geometrySunStrength(env,{sun:1},{outdoors:false}),0);
 assert.equal(geometrySunStrength(env,{sun:1},{hang:true}),0);
 assert.equal(geometrySunStrength(env,{sun:1},{quality:0}),0);
});
test('the source is actual fixed shadow depth and depth-bounded air, not framebuffer luminance rays',()=>{
 assert.match(GEOMETRY_SUN_GLSL,/texture2D\(uFixedDepth,q.xy\)/);
 assert.match(GEOMETRY_SUN_GLSL,/texture2D\(uReceiverDepth,screen\)/);
 assert.match(GEOMETRY_SUN_GLSL,/if\(uPer>\.5\|\|toEye.y<\.01\)return c/);
 assert.match(GEOMETRY_SUN_GLSL,/direct\*aperture/);
 assert.doesNotMatch(GEOMETRY_SUN_GLSL,/texture2D\(t,/);
});
