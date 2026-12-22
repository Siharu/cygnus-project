import test from 'node:test';
import assert from 'node:assert/strict';
import {CABIN,CABIN_ENV,cabinClamp,cabinDeckContains,isCabinKeepClear} from '../src/station/rain_cabin.js';
import {HUB} from '../src/station/interiors_hub_layout.js';
import {MAP_ENV,getInteriorEnv} from '../src/env/maps_env.js';
import {computeExposure} from '../src/env/exposure.js';
import {createStory,migrate} from '../src/station/story/core.js';

test('the Rain Road walkway connects the real road to the cabin without opening the cliff',()=>{
 const roadX=z=>4000+9*Math.sin((z-4000)*.05+.4)+3.6*Math.sin((z-4000)*.12+2);
 let p={x:roadX(CABIN.z),z:CABIN.z};
 for(let i=0;i<75;i++){p.x-=.15;cabinClamp(p,roadX(p.z),5.6);}
 assert.ok(Math.abs(p.x-CABIN.entrance.x)<1.1);
 assert.ok(cabinDeckContains(p.x,p.z));
 const before=p.x;p.z=CABIN.walk.z1+.2;cabinClamp(p,roadX(p.z),5.6);
 assert.ok(cabinDeckContains(p.x,p.z));
 assert.ok(Math.abs(p.x-before)<.9);
 const far={x:CABIN.x-3,z:CABIN.z+12};cabinClamp(far,roadX(far.z),5.6);
 assert.ok(!cabinDeckContains(far.x,far.z));assert.equal(far.x,roadX(far.z)-5.6);
 assert.ok(isCabinKeepClear(CABIN.x-4000,CABIN.z-4000));
});

test('cabin porch is significantly sheltered; indoor cabin blocks rain and cold exposure',()=>{
 const env={wx:{rain:1,storm:1},wind:{speed:2,gust:.4},time:{hour:20}};
 const outside=computeExposure(env,{map:5,room:-1,player:{x:CABIN.x+11,z:CABIN.z}},{}),
 porch=computeExposure(env,{map:5,room:-1,player:CABIN.entrance},{}),
 room=computeExposure(env,{map:5,room:9,building:'rain_cabin',player:{x:300,z:300}},{});
 assert.ok(outside.wetFall>.5);assert.ok(porch.wetFall<.1);
 assert.equal(room.outdoors,0);assert.equal(room.wetFall,0);assert.equal(room.roofed,1);
 assert.equal(getInteriorEnv(5,'rain_cabin'),CABIN_ENV);
 assert.ok(MAP_ENV[5].roofZones.some(z=>z.box===CABIN.porch));
});

test('two finite cabin supplies use unique persistent keys and are ordinary bag items',()=>{
 const supplies=HUB.ROOMS.rain_cabin.io.filter(q=>q.t==='c');
 assert.equal(supplies.length,2);assert.equal(new Set(supplies.map(q=>q.takeKey)).size,2);
 let st=createStory();
 for(const q of supplies){assert.ok(q.takeKey.startsWith('rain-cabin:'));assert.ok(st.addItem(q.p.id,{n:q.p.n,use:{food:q.p.food||0,water:q.p.water||0}}));st.S.taken.push(q.takeKey);}
 const save=migrate(JSON.parse(JSON.stringify(st.S)));
 assert.deepEqual(save.taken,supplies.map(q=>q.takeKey));
 assert.ok(save.bag.some(i=>i.id==='water_bottle'));assert.ok(save.bag.some(i=>i.id==='tinned_food'));
});
