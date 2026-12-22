import test from 'node:test';
import assert from 'node:assert/strict';
import {canopyProjection,canopySunWeight,canopyLightState,isCanopyTree} from '../src/station/day_canopy_shadow.js';

test('canopy casts away from the physical sun; ground anchor is invariant',()=>{
  const w=8,h=10,x=22,z=-31;
  for(const dir of [{x:.8,y:.6,z:0},{x:0,y:.6,z:.8},{x:-.8,y:.6,z:0}]){
    const [a,b,c,d,e,f]=canopyProjection(x,z,w,h,dir);
    assert.ok(Math.abs(e+a*.5+c-x)<1e-9);
    assert.ok(Math.abs(f+b*.5+d-z)<1e-9);
    const top=[e+a*.5-x,f+b*.5-z];
    assert.ok(top[0]*dir.x+top[1]*dir.z<0);
    assert.ok(Math.abs(Math.hypot(...top)-h*.8/.6)<1e-9);
    assert.ok(Math.abs(a*top[0]+b*top[1])<1e-9);
  }
});
test('long shadows at low sun, short by noon; horizon projection is bounded',()=>{
  const len=y=>{const q=canopyProjection(0,0,8,10,{x:Math.sqrt(1-y*y),y,z:0});return Math.hypot(q[2],q[3]);};
  assert.ok(len(.25)>len(.72)*2);
  assert.ok(len(.03)<=31.5+1e-9);
  assert.equal(canopyProjection(0,0,8,10,{x:1,y:0,z:0}),null);
  assert.equal(canopyProjection(0,0,8,10,{x:0,y:1,z:0}),null);
});
test('natural canopy shadow fades outside sunny daylight',()=>{
  assert.equal(canopySunWeight(-.5,.1,0,0),0);
  assert.equal(canopySunWeight(.6,.95,0,0),0);
  assert.equal(canopySunWeight(.6,.1,.8,0),0);
  assert.equal(canopySunWeight(.6,.1,0,1),0);
  assert.equal(canopySunWeight(.6,.1,0,0),1);
  assert.ok(canopySunWeight(.12,.1,0,0)>0&&canopySunWeight(.12,.1,0,0)<1);
});

test('substantive foliage includes young trees and saplings, not grass/flowers',()=>{
  for(const key of ['fol_wide_branching_tree','fol_round_canopy_tree','fol_young_tree','fol_sapling'])assert.equal(isCanopyTree(key,2),true);
  for(const key of ['fol_dense_bush','fol_tall_wild_grass','fol_white_wildflower_patch'])assert.equal(isCanopyTree(key,2),false);
  assert.equal(isCanopyTree('fol_sapling',.8),false);
});
test('canopy ownership and light intensity are separate; moon softer, disabled/special weather off',()=>{
  const dir={x:.8,y:.6,z:0},tod={activeBody:'sun',shadowStrength:.7},W={cloud:.1,rain:0,black:0};
  assert.deepEqual(canopyLightState(tod,dir,W),{blend:1,weight:.7});
  assert.deepEqual(canopyLightState(tod,dir,W,{shadows:false}),{blend:0,weight:0});
  assert.deepEqual(canopyLightState(tod,dir,W,{specialSky:true}),{blend:0,weight:0});
  assert.deepEqual(canopyLightState(tod,dir,{...W,cloud:1}),{blend:0,weight:0});
  const moon=canopyLightState({...tod,activeBody:'moon'},dir,W);
  assert.equal(moon.blend,1);assert.ok(Math.abs(moon.weight-.385)<1e-9);
});
