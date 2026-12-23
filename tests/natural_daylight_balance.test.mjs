import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import {naturalDayFromEnv,naturalDayWeight,restoreDayDisplayHex} from '../src/env/daylight_balance.js';
import {createLightSystem,ATMOSPHERE_GLSL} from '../src/env/light.js';
import {createDayNight} from '../src/station/day_night.js';
import fs from 'node:fs';
const env={sun:{dir:{x:0,y:.75,z:-.66}},key:{body:'sun'},events:[],cloud:{coverage:.1,offsetX:0,offsetZ:0},wx:{rain:0,storm:0,mist:0}};
test('ordinary daylight is equally ungraded across map ids, preserving physical cloud shading',()=>{
 const system=createLightSystem(),cam={isOrthographicCamera:true,updateMatrixWorld(){}},pu={uNaturalDay:{value:0},ck:{value:0},uPer:{value:0}};
 system.state.cloudShadowStrength=.4;
 for(let map=0;map<=10;map++){
  system.updatePostCloud({env,cam,pu,map,outd:true});
  assert.equal(pu.uNaturalDay.value,1,map);assert.equal(pu.ck.value,.4);
 }
 system.updatePostCloud({env,cam,pu,map:0,outd:false});assert.equal(pu.uNaturalDay.value,0);
 system.updatePostCloud({env,cam,pu,map:3,outd:true,hang:true});assert.equal(pu.uNaturalDay.value,0);
});
test('night, event and bad weather retain the older low-light presentation, and transition smoothly',()=>{
 for(const e of [{...env,key:{body:'moon'}},{...env,events:[{}]},{...env,wx:{rain:1}},{...env,wx:{name:'black'}},{...env,wx:{storm:1}}])
  assert.equal(naturalDayFromEnv(e),0);
 assert.equal(naturalDayWeight(.05),0);assert.ok(naturalDayWeight(.22)>0&&naturalDayWeight(.22)<1);
 assert.equal(naturalDayFromEnv({...env,cloud:{coverage:.95}}),1);
 const c={r:.25,g:.5,b:.2};restoreDayDisplayHex(c,0x809080,0);assert.equal(c.r,.25);restoreDayDisplayHex(c,0x809080,1);assert.equal(c.r,128/255);
});
test('ordinary outdoor sun, authored map palettes and mood mode no longer multiply duplicate filters',()=>{
 const tod=createDayNight({T}),wx={cloud:.15,rain:0,black:0};
 for(const hour of [12,0]){
  tod.setHour(hour);tod.moody=false;tod.update(0,wx);const sun=tod.sunI;const fog=tod.mapLook(0,wx).fogD;
  tod.moody=true;tod.update(0,wx);
  if(hour===12){assert.equal(tod.sunI,sun);assert.equal(tod.mapLook(0,wx).fogD,fog);}
  else assert.equal(tod.mapLook(0,wx).fogD,fog*1.2);
 }
 assert.match(ATMOSPHERE_GLSL,/beforeLegacyGrade,uNaturalDay/);
 assert.match(ATMOSPHERE_GLSL,/c=mix\(c,air\*/);
 const main=fs.readFileSync(new URL('../src/station/main.js',import.meta.url),'utf8');
 assert.match(main,/kn\*\(uAir\.x==0\.\?1\.:0\.\)/);
});
test('Overlook clear mist thins at low altitudes while storm density is preserved',()=>{
 const cliff=fs.readFileSync(new URL('../src/station/cliff.js',import.meta.url),'utf8');
 assert.match(cliff,/mix\(\.0009,\.00042,clearAir\)/);
 assert.match(cliff,/\.0024\*uMistAir\+\.0014\*uStormAir/);
 assert.match(cliff,/1-\.80\*clearAir/);
 assert.match(cliff,/q\.y-5\*clearAir/);
});
