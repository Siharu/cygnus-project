import test from 'node:test';import assert from 'node:assert/strict';
import {CAVE_LAYOUT,CAVE_CHAMBERS} from '../src/station/cave_layout.js';
import {sampleCaveAcoustics,caveAcousticDistance,applyCaveAcoustics,createCaveDropClock} from '../src/env/cave_acoustics.js';
const seep=CAVE_CHAMBERS.find(x=>x.id==='seep'),grotto=CAVE_CHAMBERS.find(x=>x.id==='grotto');
test('cave entrance and dry gallery remain quiet, damp chambers have distinct drips',()=>{
 const entrance=sampleCaveAcoustics(...CAVE_LAYOUT.spawn),gallery=CAVE_CHAMBERS.find(x=>x.id==='gallery');
 const dry=sampleCaveAcoustics(gallery.x,gallery.z),a=sampleCaveAcoustics(seep.x,seep.z),b=sampleCaveAcoustics(grotto.x,grotto.z);
 assert.equal(entrance.rate,0);assert.ok(dry.rate>0&&dry.rate<.10);assert.equal(a.source,'seep');assert.equal(b.source,'grotto');assert.ok(b.rate>a.rate&&b.tail>a.tail);
 assert.ok(entrance.thunderGain>b.thunderGain);assert.equal(sampleCaveAcoustics(NaN,0).active,false);
});
test('stone blocks straight-line audio and sound pans along the nearest connected passage',()=>{
 let screened=null;for(const [id,c,range] of [['seep',seep,10.5],['grotto',grotto,13]]){for(const [x,z] of CAVE_LAYOUT.tiles)if(Math.hypot(x-c.x,z-c.z)<range-1&&caveAcousticDistance(id,x,z)>=range){screened={id,x,z};break;}if(screened)break;}
 assert.ok(screened);assert.notEqual(sampleCaveAcoustics(screened.x,screened.z).source,screened.id);
 const a=sampleCaveAcoustics(seep.x+4,seep.z,1,0),b=sampleCaveAcoustics(seep.x+4,seep.z,-1,0);assert.ok(a.pan<0&&b.pan>0);
});
test('underground mix preserves radio ducking but drops surface rain and wind',()=>{
 const m={duckGain:.28,duckLP:1400,rainHissGain:.1,rainBodyGain:.1,windBodyGain:.2};
 applyCaveAcoustics(m,sampleCaveAcoustics(grotto.x,grotto.z));assert.equal(m.rainBodyGain,0);assert.equal(m.windBodyGain,0);assert.equal(m.duckGain,.28);assert.ok(m.thunderGain<.03);
});
test('water drop scheduler resets on quiet, pause and source changes',()=>{
 const c=createCaveDropClock(()=>0);assert.equal(c.tick(0,.7,true,'seep'),false);assert.equal(c.tick(.7,.7,true,'seep'),true);assert.equal(c.tick(.8,.7,true,'seep'),false);
 assert.equal(c.tick(30,.7,true,'seep'),true);assert.equal(c.tick(30.01,.7,true,'seep'),false);assert.equal(c.tick(31,0,true,'seep'),false);assert.equal(c.tick(40,.7,true,'grotto'),false);assert.equal(c.tick(41,.7,false,'grotto'),false);
});
test('terminal cavern has sparse resonant localized drips with bounded tails',()=>{const c=CAVE_CHAMBERS.find(x=>x.id==='canopy'),a=sampleCaveAcoustics(c.x,c.z),b=sampleCaveAcoustics(grotto.x,grotto.z),edge=sampleCaveAcoustics(54,0);assert.equal(a.source,'canopy');assert.ok(a.tail>b.tail&&a.tail<=1);assert.ok(a.rate<b.rate&&a.gain<=.028);assert.equal(edge.source,'canopy');assert.ok(edge.rate<a.rate&&edge.gain<a.gain);assert.equal(a.thunderGain,.018);assert.equal(a.thunderLP,96);const m=applyCaveAcoustics({duckGain:.6},a);assert.equal(m.rainHissGain,0);assert.equal(m.duckGain,.6);});

test('expanded cavern has an independent localized skylight seep',()=>{const a=sampleCaveAcoustics(83,-19),mouth=sampleCaveAcoustics(38,-10),rim=sampleCaveAcoustics(94,16);assert.equal(a.source,'canopy-aperture');assert.ok(a.rate>mouth.rate&&a.gain>mouth.gain&&a.tail<=1);assert.ok(rim.rate<a.rate&&rim.gain<a.gain);assert.equal(a.thunderGain,.018);assert.equal(a.thunderLP,96);});
