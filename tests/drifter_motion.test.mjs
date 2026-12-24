import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDrifterMotionClock,DRIFTER_GAIT} from '../src/station/drifter_motion.js';
const rig=(hz=60)=>{const clock=createDrifterMotionClock(),dt=1/hz;let x=0,z=0;clock.step({x,z,scene:'station',dt,speed:0});return {step:(speed,extra={},real=speed*dt)=>{x+=real;return clock.step({x,z,scene:'station',dt,speed,...extra});},clock,dt};};
test('distance drives native 8-cell cadence independently of rendering FPS',()=>{
 const results=[30,60,120].map(hz=>{const r=rig(hz);let contacts=0,last;for(let i=0;i<hz*2;i++){last=r.step(4.6);contacts+=last.contacts;}return {contacts,phase:last.phase};});
 for(const result of results){assert.equal(result.contacts,5);assert.ok(Math.abs(result.phase-results[0].phase)<1e-8);}
});
test('a fresh stride has no immediate false footstep; blocked locomotion stays idle',()=>{
 const r=rig();assert.equal(r.step(4.6).contacts,0);for(let i=0;i<60;i++)assert.equal(r.step(4.6,{},0).contacts,0);
 assert.equal(r.step(4.6,{},0).an,'idle');
});
test('sprint animation follows acceleration and deceleration without phase reset',()=>{
 const r=rig();let a=r.step(.8,{runWanted:true});assert.equal(a.an,'walking');
 a=r.step(6.5,{runWanted:true});assert.equal(a.an,'running');assert.ok(a.phase>.8*r.dt*DRIFTER_GAIT.walk);
 const b=r.step(8.4);assert.equal(b.an,'running');assert.ok(b.phase>a.phase);
 const c=r.step(4.6);assert.equal(c.an,'walking');assert.ok(c.phase>b.phase);assert.equal(c.bob,0);
});
test('first stationary frame is stable idle then breath; restarting keeps gait',()=>{
 const r=rig();const before=r.step(4.6);assert.equal(r.step(0).fr,0);let a;
 for(let i=0;i<20;i++)a=r.step(0);assert.equal(a.fr,1);
 const restart=r.step(4.6);assert.equal(restart.contacts,0);assert.ok(restart.phase>before.phase);
});
test('roll, swing, climbing, sliding, resting use authoritative authored frame without footprints',()=>{
 const r=rig();for(const an of ['rolling','swinging','climbing','sliding','resting']){const a=r.step(8,{action:{an,fr:5}});assert.equal(a.an,an);assert.equal(a.fr,5);assert.equal(a.contacts,0);assert.equal(a.bob,0);}
 assert.equal(r.step(6,{runWanted:true}).contacts,0);
});
test('map change, warp and stationary UI do not manufacture contacts',()=>{
 const r=rig();r.step(4.6);let a=r.step(4.6,{scene:'city'},100);assert.equal(a.contacts,0);assert.equal(a.an,'idle');assert.equal(a.phase,0);
 a=r.step(4.6,{scene:'city'},100);assert.equal(a.contacts,0);assert.equal(a.distance,0);
 a=r.step(4.6,{dt:0,scene:'city'},.1);assert.equal(a.contacts,0);assert.equal(a.an,'idle');
});
test('sprint never sticks after release at exhausted sprint cap or while sneaking',()=>{
 const r=rig();assert.equal(r.step(4.7,{runWanted:true,sprintCapacity:4.8}).an,'running');assert.equal(r.step(4.6,{sprintCapacity:4.8}).an,'walking');
 assert.equal(r.step(8,{runWanted:true,sneak:true}).an,'walking');assert.equal(r.step(8,{runWanted:true,runAllowed:false}).an,'walking');
});
test('adjacent visual facing stays stable near boundary, committed and major turns respond immediately',async()=>{
 const {drifterFacingCell}=await import('../src/station/drifter_motion.js');
 const d=n=>n*Math.PI/180;
 assert.equal(drifterFacingCell(d(24),0),0);
 assert.equal(drifterFacingCell(d(24),0,{committed:true}),1);
 assert.equal(drifterFacingCell(d(31),0),1);
 assert.equal(drifterFacingCell(d(135),0),3);
 assert.equal(drifterFacingCell(d(-24),0),0);
 assert.equal(drifterFacingCell(d(-31),0),7);
});
