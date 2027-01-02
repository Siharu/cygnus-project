import test from 'node:test';import assert from 'node:assert/strict';
import {sampleMarineSwell,MARINE_SWELL_WAVES,MARINE_SWELL_GLSL,createMarineSwellUniforms} from '../src/station/marine_swell.js';
import * as T from '../lib/three-r187/build/three.module.js';
import {readFileSync} from 'node:fs';
test('swell travels, responds to wind and roughness, and has honest analytic normals',()=>{
 const x=8,z=9,t=1,opts={rough:.35,windX:.7,windZ:.51};
 const p=sampleMarineSwell(x,z,t,opts),q=sampleMarineSwell(x,z,t+1,opts);
 assert.ok(Math.abs(p.height-q.height)>.01);
 const e=1e-4;
 const dx=(sampleMarineSwell(x+e,z,t,opts).height-sampleMarineSwell(x-e,z,t,opts).height)/(2*e);
 const dz=(sampleMarineSwell(x,z+e,t,opts).height-sampleMarineSwell(x,z-e,t,opts).height)/(2*e);
 assert.ok(Math.abs(dx-p.dx)<1e-6);assert.ok(Math.abs(dz-p.dz)<1e-6);
 assert.ok(Math.abs(sampleMarineSwell(x,z,t,{rough:1}).height)>Math.abs(sampleMarineSwell(x,z,t,{rough:0}).height)*2.9);
 assert.equal(sampleMarineSwell(x,z,t,{travel:14}).height,sampleMarineSwell(x+14,z,t).height);
});
test('uniforms default to stationary ship and finite calm/storm field',()=>{
 const u=createMarineSwellUniforms(T);assert.deepEqual(u.uSailing.value.toArray(),[0,0]);
 for(let i=0;i<200;i++){const s=sampleMarineSwell(i*.7,i*.8,i*.43,{rough:1,windX:.88,windZ:.48});
  assert.ok(Number.isFinite(s.height)&&Math.abs(s.height)<4);assert.ok(s.crest>=0&&s.crest<=1);}
});
test('one shared field drives vertex displacement, fragment slope and moving foam; ship speed defaults off',()=>{
 const src=readFileSync(new URL('../src/station/tide/banks.js',import.meta.url),'utf8');
 assert.match(src,/q\.y\+=marineSwell/);assert.match(src,/swell\.yz\*swellEdge/);
 assert.match(src,/marineCrestFoam/);assert.match(src,/marineHullWash/);
 assert.match(MARINE_SWELL_GLSL,/uSailing\.y\/4/);
 assert.ok(MARINE_SWELL_WAVES.length===4);
});
