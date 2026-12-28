import test from 'node:test';
import assert from 'node:assert/strict';
import {receiverWeather,newReceiverPhysics,stepReceiverPhysics,tugReceiver,receiverInterference} from '../src/station/story/receiver_physics.js';

test('actual wetFall controls device rain under roofs, indoors and open ruins',()=>{
 const env={wx:{name:'black',rain:.85},exposure:{roofed:.0,wetFall:.85},wind:{speed:1,dirx:-1}};
 const before=JSON.stringify(env);assert.deepEqual(receiverWeather(env),{fall:.85,black:1,wind:1/3.5,windX:-1});assert.equal(JSON.stringify(env),before);
 env.exposure={roofed:1,wetFall:0};assert.equal(receiverWeather(env).fall,0);assert.equal(receiverWeather(env).black,0);
 env.exposure={roofed:.85,wetFall:.102};assert.equal(receiverWeather(env).fall,.102);assert.ok(receiverWeather(env).black<.14);
 assert.equal(receiverWeather({wx:{rain:.8},interior:{id:'cottage'}}).fall,0);
 assert.equal(receiverWeather({wx:{name:'rain',rain:.8}},{blackRain:0}).black,0);
});
test('strap swings and settles; fabric saturates slowly and retains wetness in shelter',()=>{
 const s=newReceiverPhysics();tugReceiver(s,-85);let max=0;
 for(let i=0;i<150;i++){stepReceiverPhysics(s,1/60,{fall:.8,black:0});max=Math.max(max,Math.abs(s.angle));}
 assert.ok(max>5&&max<=15);assert.ok(Math.abs(s.angle)<.5);assert.ok(s.wet>.8);
 const wet=s.wet;stepReceiverPhysics(s,.1,{fall:0});assert.ok(s.wet<wet&&s.wet>.8);
 for(let i=0;i<1000;i++)stepReceiverPhysics(s,.1,{fall:0});assert.ok(s.wet<.01);
 tugReceiver(s,100);stepReceiverPhysics(s,.1,{fall:1},false);assert.equal(s.angle,0);assert.equal(s.speed,0);assert.ok(s.wet>0);
});
test('black rain malfunction is bounded, irregular, recovers, never changes real readouts',()=>{
 const s=newReceiverPhysics();for(let i=0;i<60;i++)stepReceiverPhysics(s,.1,{fall:.85,black:1});assert.ok(s.oil>.95);
 const frames=Array.from({length:1800},(_,i)=>receiverInterference(i/60,s.oil));assert.ok(frames.some(x=>x.tear>.8));assert.ok(frames.filter(x=>x.tear===0).length>frames.length*.7);assert.ok(frames.every(x=>x.dim>=.58&&x.dim<=1&&Math.abs(x.offset)<=3.5));
 assert.deepEqual(receiverInterference(1,s.oil,false),{tear:0,dim:1,offset:0});
 for(let i=0;i<1200;i++)stepReceiverPhysics(s,.1,{fall:0,black:0});assert.ok(s.oil<.01);assert.deepEqual(receiverInterference(1,s.oil),{tear:0,dim:1,offset:0});
});
