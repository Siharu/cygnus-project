import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import {createDayNight,sampleDayNight} from '../src/station/day_night.js';
import {clearSunContrast,computeKeyLightState,createLightSystem} from '../src/env/light.js';

function envAt(y=.68){
  const dir={x:0,y,z:-Math.sqrt(Math.max(0,1-y*y))};
  return {sun:{dir},key:{dir,body:'sun',intensity:.92,shadowStrength:1,color:[1,.94,.87]},
    cloud:{coverage:.1,offsetX:0,offsetZ:0},wx:{mist:0,rain:0,storm:0,fog:0},events:[]};
}
const wx={sun:1,hemi:1,cloud:.1,rain:0,black:0,mist:1};
const tod={hemiI:.95,daylight:1,skyHex:0xd4e6f8,gndHex:0x52604c};

test('direct sunshine deepens shade while total fill and key remain near authored level',()=>{
  const env=envAt();
  const opts={map:0,tod,wx,outd:true};
  const clear=computeKeyLightState(env,opts);
  const old=computeKeyLightState({...env,events:[{}]},opts);
  assert.equal(clear.dayContrast,1);
  assert.ok(Math.abs(clear.hemiIntensity/old.hemiIntensity-.72)<1e-9);
  assert.ok(Math.abs(clear.dlIntensity/old.dlIntensity-1.2)<1e-9);
  assert.ok(Math.abs((clear.hemiIntensity+clear.dlIntensity)/(old.hemiIntensity+old.dlIntensity)-1)<.08);
  const morning=envAt(.23);
  const morn=computeKeyLightState(morning,{...opts,map:6});
  assert.deepEqual(computeKeyLightState(morning,opts).color,morning.key.color,'station keeps authored TOD key colour');
  assert.ok(morn.color[2]<morning.key.color[2]*.90,'low sunlight is warm, not the ambient fill');
  assert.equal(clear.color[2],env.key.color[2],'high noon remains neutral cream');
});

test('low sun shift and contrast cannot disturb authored dark weather, moon, indoors or event lighting',()=>{
  const normal=envAt();
  for(const env of [
    {...normal,cloud:{coverage:.9}},
    {...normal,wx:{rain:1}},
    {...normal,key:{...normal.key,body:'moon'}},
    {...normal,events:[{name:'eclipse'}]},
    envAt(-.08),
  ]) assert.equal(clearSunContrast(env,wx),0);
  assert.equal(clearSunContrast(normal,{...wx,black:1}),0);
  assert.equal(clearSunContrast(normal,{...wx,sun:.1}),0);
  const room=computeKeyLightState(normal,{map:0,tod,wx,outd:false});
  assert.equal(room.dayContrast,0);
  assert.equal(room.dlIntensity,.4);
  assert.equal(room.hemiIntensity,.5);
  const system=createLightSystem(), hemi=new T.HemisphereLight(),dl=new T.DirectionalLight();
  system.updateLights(0,0,{env:normal,tod,wx,map:0,outd:true,hemi,dl});
  assert.equal(hemi.color.r,new T.Color(tod.skyHex).r,'station keeps authored skylight tint');
  const cam=new T.OrthographicCamera(-20,20,15,-15,.1,400);
  const pu={uSunContrast:{value:0},uExperimentGrade:{value:0},ck:{value:0},uPer:{value:0}};
  system.updatePostCloud({env:normal,cam,pu,map:0,outd:true});
  assert.equal(pu.uSunContrast.value,0);
  assert.equal(pu.uExperimentGrade.value,0);
  system.updateLights(0,0,{env:normal,tod,wx,map:6,outd:true,hemi,dl});
  assert.equal(hemi.color.r,new T.Color().setHex(tod.skyHex,T.LinearSRGBColorSpace).r,'all maps preserve daylight display palette');
  system.updatePostCloud({env:normal,cam,pu,map:6,outd:true});
  assert.equal(pu.uSunContrast.value,1);
  assert.equal(pu.uExperimentGrade.value,1);
  system.updatePostCloud({env:normal,cam,pu,map:0,outd:false});
  assert.equal(pu.uSunContrast.value,0);
});

test('cast lengths follow solar geometric projection with bounded morning lengths and preserve moon/weather legacy',()=>{
  const noon=sampleDayNight(12.5);
  const y=noon.sunDir[1];
  assert.ok(Math.abs(noon.shadowLenMul*.90-Math.sqrt(1-y*y)/y)<1e-8);
  const morning=sampleDayNight(7.4), evening=sampleDayNight(17);
  assert.ok(morning.shadowLenMul>noon.shadowLenMul*2.5 && morning.shadowLenMul<=3.5);
  assert.ok(evening.shadowLenMul>noon.shadowLenMul*2 && evening.shadowLenMul<=3.5);
  const midnight=sampleDayNight(0);
  assert.equal(midnight.shadowLenMul,midnight.legacyShadowLenMul);
  const clock=createDayNight({search:'?hour=7.4'});
  clock.update(0,wx);
  assert.equal(clock.shadowLenMul,morning.shadowLenMul);
  clock.update(0,{...wx,cloud:1,rain:1,black:1});
  assert.equal(clock.shadowLenMul,clock.legacyShadowLenMul);
});
