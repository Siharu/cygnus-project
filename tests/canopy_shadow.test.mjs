import test from 'node:test';
import assert from 'node:assert/strict';
import {canopyProjection,canopySunWeight} from '../src/station/day_canopy_shadow.js';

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
