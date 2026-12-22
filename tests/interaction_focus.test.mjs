import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createInteractionFocus} from '../src/station/interaction_focus.js';
const q=(n,x,z)=>({n,x,z});
test('nearby focus favors facing in a close tie, but an obvious nearest object wins',()=>{
 const F=createInteractionFocus(),a=q('behind',0,-1.5),b=q('ahead',0,1.55),P={x:0,z:0,hx:0,hz:1};
 assert.equal(F.update([a,b],P).target,b);
 const veryClose=q('near',0,-.25);
 assert.equal(F.update([a,b,veryClose],P).target,veryClose);
});
test('hysteresis avoids jitter; explicit cycle remains locked until movement or range loss',()=>{
 const F=createInteractionFocus(),a=q('A',-1,0),b=q('B',1,0),P={x:0,z:0,hx:0,hz:1};
 assert.equal(F.update([a,b],P,{scene:'0'}).target,a);
 assert.equal(F.update([a,b],{...P,x:.025},{scene:'0'}).target,a);
 assert.equal(F.cycle().target,b);
 assert.ok(F.update([a,b],P,{scene:'0'}).manual);
 assert.equal(F.update([a,b],P,{scene:'0'}).target,b);
 assert.equal(F.update([a,b],{...P,x:-.91},{scene:'0'}).target,a);
 assert.equal(F.state.manual,false);
});
test('cannot cycle to forbidden or out-of-reach objects or stale choices after load',()=>{
 const F=createInteractionFocus(),a=q('door',1,0),b=q('behind wall',0,1),far=q('far',3.01,0),P={x:0,z:0,hx:1,hz:0};
 let r=F.update([a,b,far],P,{scene:'1',eligible:x=>x===a||x===far});
 assert.equal(r.count,1);assert.equal(r.target,a);
 F.pin();const newRoom=q('new door',2,0);
 r=F.update([newRoom],P,{scene:'2'});
 assert.equal(r.target,newRoom);assert.equal(r.manual,false);
 assert.equal(F.update([],P).target,null);
});

test('captured displayed selection still acts on the same eligible target after a focus reorder',()=>{
 const F=createInteractionFocus(),a=q('Relay racks',0,0),b=q('Sign-in log',1.2,0),c=q('Server racks',-1.4,0),p={x:.25,z:1,hx:0,hz:-1};
 assert.equal(F.update([a,b,c],p,{scene:'0:1'}).target,a);
 const captured=F.state.target;
 F.update([a,b,c],{...p,x:1.1},{scene:'0:1'});
 assert.equal(F.select(captured).target,a);assert.equal(F.state.manual,true);
 assert.equal(F.update([a,b,c],{...p,x:1.1},{scene:'0:1'}).target,a);
 assert.notEqual(F.cycle().target,a);
 F.update([a,b,c],{x:8,z:8},{scene:'0:1'});assert.equal(F.select(captured),null);
 F.update([q('new room',.25,1)],p,{scene:'0:2'});assert.equal(F.select(captured),null);
 F.update([a,b,c],p,{scene:'0:1',eligible:o=>o!==a});assert.equal(F.select(captured),null);
});
