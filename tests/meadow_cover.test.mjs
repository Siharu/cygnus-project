import test from 'node:test';
import assert from 'node:assert/strict';
import {meadowCoverRegion,makeMeadowCoverLocations} from '../src/station/meadow_cover.js';
test('Gap-fill plan covers the entire scenic valley with grounded candidate locations, while preserving collision exclusion',()=>{
 const existing=[{x:91,z:25},{x:110,z:20},{x:145,z:26}];
 const allow=(x,z)=>!(x>88&&x<89&&z>24&&z<25);
 const cover=makeMeadowCoverLocations({existing,allow});
 assert.deepEqual(cover,makeMeadowCoverLocations({existing,allow}));
 assert.ok(cover.length>12000&&cover.length<30000);
 assert.ok(cover.every(p=>meadowCoverRegion(p.x,p.z)&&allow(p.x,p.z)));
 // Existing center remains planted; both lateral edges, the transition,
 // and far hills contain candidate cover.
 for(const [x,z] of [[91,25],[80,2],[84,55],[122,25],[123,-11],[132,72],[195,0],[230,65],[255,25]]){
  assert.ok([...existing,...cover].some(p=>Math.hypot(x-p.x,z-p.z)<1.6),`unfilled ${x},${z}`);
 }
 assert.ok(!meadowCoverRegion(30,25)&&!meadowCoverRegion(290,25)&&!meadowCoverRegion(150,100));
});
import {makeMeadowUnderstoryLocations} from '../src/station/meadow_cover.js';
test('Native low groundcover extends planting beneath upright foliage and along hill margins',()=>{
 const plan=makeMeadowUnderstoryLocations({existing:[{x:91,z:25}],allow:(x,z)=>!(x>89&&x<90&&z>24&&z<25)});
 assert.ok(plan.length>15000&&plan.length<50000);
 assert.ok(plan.every(p=>Number.isFinite(p.angle)&&p.scale>0&&!((p.x>89&&p.x<90)&&(p.z>24&&p.z<25))));
 assert.ok(plan.some(p=>p.x>160&&p.z>78));
 assert.ok(plan.some(p=>Math.hypot(p.x-91,p.z-25)<.5));
});
