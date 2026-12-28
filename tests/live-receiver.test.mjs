import test from 'node:test';
import assert from 'node:assert/strict';
import {receiverReadings} from '../src/station/story/receiver_ui.js';
import {receiverLighting,receiverFlicker} from '../src/station/story/receiver_lighting.js';
import {netSignal} from '../src/station/story/radio.js';

const makeEnv=(hour,daylight,extra={})=>({time:{hour},sun:{intensity:daylight},moon:{intensity:.2},cloud:{coverage:.3},wx:{name:'rain'},...extra});

test('receiver uses real clock, network and vitals without world or save mutation',()=>{
 const env=makeEnv(21.2,0);
 const vit={food:.8,water:.5,wetness:.9};
 const guide={title:'Check the tower',text:'SECRET LOCATION'};
 const signal=netSignal({map:1,rain:1});
 const before=JSON.stringify({env,vit,guide,signal});
 const r=receiverReadings(env,signal,vit,guide);
 assert.equal(r.clock,'21:12');assert.equal(r.weather,'rain');assert.equal(r.bars,0);assert.equal(r.signal,'NO LINK');assert.equal(r.wet,'Wet');assert.equal(r.objective,'Check the tower');assert.doesNotMatch(JSON.stringify(r),/SECRET LOCATION/);assert.deepEqual(r.reserves.map(x=>x.percent),[80,50]);assert.equal(before,JSON.stringify({env,vit,guide,signal}));
});
test('actual day and local lamp, occluded room affect case independently of LCD',()=>{
 const noon=receiverReadings(makeEnv(12,1),null,null,null).lighting;
 const night=receiverReadings(makeEnv(22,0),null,null,null).lighting;
 const lamp=receiverReadings(makeEnv(22,0),null,null,null,{visibleLamp:.85,lampColor:[1,.5,.2]}).lighting;
 const room=receiverReadings(makeEnv(12,1,{interior:{id:'cottage',openness:0}}),null,null,null).lighting;
 assert.ok(noon.caseBrightness>lamp.caseBrightness);assert.ok(lamp.caseBrightness>night.caseBrightness);assert.ok(room.caseBrightness<noon.caseBrightness);assert.ok(lamp.warm>night.warm);assert.ok(night.backlight>noon.backlight);
});
test('LCD is restrained, respects reduction and weak link causes deeper instability',()=>{
 const weak=[],strong=[];
 for(let i=0;i<10000;i++){const t=i*.03;weak.push(receiverFlicker(t,0));strong.push(receiverFlicker(t,5));assert.equal(receiverFlicker(t,0,false),1);}
 assert.ok(Math.min(...weak)>=.9);assert.ok(Math.min(...weak)<Math.min(...strong));assert.ok(Math.max(...weak)<=1);assert.equal(receiverLighting({}).ink.length,3);
});
