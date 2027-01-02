import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleDayNight} from '../src/station/day_night.js';
import {VILLAGE_ORIGIN,VILLAGE_ROSE_MEADOW} from '../src/station/village_layout.js';
import {inVillageFlowerVista,villageFlowerCameraPose} from '../src/station/village_meadow_camera.js';
test('flower vista is entered only deep into meadow; hysteresis prevents flip at edge; native sunrise is in view',()=>{
 const m=VILLAGE_ROSE_MEADOW,c={x:VILLAGE_ORIGIN+m.x,z:VILLAGE_ORIGIN+m.z},p={x:c.x+m.rx*.9,z:c.z};
 assert.equal(inVillageFlowerVista(c),true);assert.equal(inVillageFlowerVista(p),false);assert.equal(inVillageFlowerVista(p,true),true);
 assert.equal(inVillageFlowerVista({x:9000,z:9034}),false);assert.equal(inVillageFlowerVista({x:c.x+m.rx*1.1,z:c.z},true),false);
 const q=villageFlowerCameraPose(c,()=>-1.4);assert.ok(q.position[1]>-1.4);
 const d=sampleDayNight(6.5).sunDir;const dx=q.target[0]-q.position[0],dz=q.target[2]-q.position[2];
 assert.ok((dx*d[0]+dz*d[2])/Math.hypot(dx,dz)>.98);
});
test('battle director holds isometric framing; reveal and recovery retain scenic framing',async()=>{
 const {resolveMeadowVista}=await import('../src/station/village_meadow_camera.js');
 const p={x:VILLAGE_ORIGIN+VILLAGE_ROSE_MEADOW.x,z:VILLAGE_ORIGIN+VILLAGE_ROSE_MEADOW.z};
 assert.equal(resolveMeadowVista(p,true,'reveal'),true);
 assert.equal(resolveMeadowVista(p,true,'combat'),false);
 assert.equal(resolveMeadowVista(p,false,'recovery'),true);
});
