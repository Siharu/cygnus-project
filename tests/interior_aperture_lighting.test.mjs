import test from 'node:test';
import assert from 'node:assert/strict';
import {ENV,updateEnv} from '../src/env/env.js';
import {MAP_ENV,getInteriorEnv} from '../src/env/maps_env.js';
import {createDayNight} from '../src/station/day_night.js';
import {computeInteriorLighting,computeRoomMood,computeDoorwayOpenness,computeWindowLight,roomApertures,createInteriorMood} from '../src/env/interior_mood.js';
const wx={name:'storm',cloud:1,rain:1,wet:1,fogW:.7,mist:1.8,sun:.05,wind:3.25,windNow:3.9,wdx:-.9,wdz:-.436,flash:0,flashExterior:0,black:0};
function env(desc,map,flash=0,hour=0){
 const tod=createDayNight({search:''});tod.setDay(1);tod.setHour(hour);
 const w={...wx,flash:flash*.25,flashExterior:flash};tod.update(0,w);
 return updateEnv(.016,12,{tod,wx:w,map,player:{x:300,z:300},room:9,building:desc.id,quality:1});
}
const copy=x=>JSON.parse(JSON.stringify(x));
const lum=(x)=>.2126*x[0]+.7152*x[1]+.0722*x[2];
const mood=(desc,map,flash=0,flags={},op=desc.baseOpenness)=>copy(computeRoomMood(env(desc,map,flash),desc,op,5,undefined,flags));
test('physical thunder value is separate from attenuated weather, and windows transmit it exactly once',()=>{
 const room=getInteriorEnv(0,'relay0'),e=env(room,0,.95);
 assert.equal(e.wx.flash,.95*.25);assert.equal(e.wx.flashExterior,.95);
 const w=room.windows[0];
 const boarded=copy(computeWindowLight(e,w)),glass=copy(computeWindowLight(e,{...w,kind:'glass'})),opening=copy(computeWindowLight(e,{...w,kind:'opening',hasGlass:false}));
 assert.equal(boarded.flash,.95*.62);assert.equal(glass.flash,.95*.86);assert.equal(opening.flash,.95);
 assert.ok(boarded.beamIntensity<glass.beamIntensity&&glass.beamIntensity<=opening.beamIntensity);
 assert.equal(computeWindowLight(env(room,0,0),w).flash,0);
});
test('room thunder follows each real aperture, not every room indiscriminately',()=>{
 const booth=mood(getInteriorEnv(0,'booth'),0,.95);
 const ruin=mood(getInteriorEnv(0,'ruin'),0,.95);
 const pump=mood(getInteriorEnv(0,'wtower'),0,.95);
 const cabin=mood(getInteriorEnv(5,'rain_cabin'),5,.95);
 assert.ok(ruin.flash>.85&&booth.flash>.60);
 assert.ok(pump.flash<.10&&cabin.flash<.03);
 const sealed={id:'sealed',windows:[],baseOpenness:.2,door:{exterior:false}};
 const a=mood(sealed,0,0),b=mood(sealed,0,.95);
 assert.equal(b.flash,0);assert.deepEqual(a.spriteTintMul,b.spriteTintMul);
 assert.equal(a.hemiIntensity,b.hemiIntensity);assert.equal(a.dlIntensity,b.dlIntensity);
 for(const map of [0,5,7])for(const d of MAP_ENV[map].interiors){
  const x=mood(d,map,0),y=mood(d,map,.95);
  assert.ok(y.flash>=0&&y.flash<=.95&&y.flash>x.flash,d.id+' receives an aperture-appropriate strike');
  assert.ok(lum(y.spriteTintMul)>lum(x.spriteTintMul),d.id+' briefly brightens');
 }
});
test('abandoned and switch-off rooms have no phantom lamps; lit rooms remain visibly brighter at stormy midnight',()=>{
 const cottage=mood(getInteriorEnv(0,'cottage'),0);
 for(const [map,id] of [[0,'ruin'],[0,'wtch'],[7,'army_command'],[7,'army_mess'],[7,'army_stores']]){
  const d=getInteriorEnv(map,id),dark=mood(d,map);
  assert.equal(dark.keyLightMul,0,id);assert.equal(dark.accentLightMul,0,id);assert.equal(dark.glowLightMul,0,id);
  assert.equal(mood(d,map,.95,{backup:true}).keyLightMul,0,id+' remains without power even during thunder & station backup');
  assert.ok(lum(dark.spriteTintMul)<lum(cottage.spriteTintMul)*.73,id+' meaningfully darker than lit shelter');
  assert.ok(Math.min(...dark.spriteTintMul)>=.43,id+' remains navigable');
 }
 const pump=mood(getInteriorEnv(0,'wtower'),0,0,{backup:true});
 assert.equal(pump.keyLightMul,0,'RADIO-only breaker does not light the pump room');
 assert.ok(pump.accentLightMul>0&&pump.accentLightMul<.4&&pump.glowLightMul===1,'indicator remains lit');
});
test('backup flag only increases the actual station emergency circuits',()=>{
 for(const id of ['relay0','relay1','relay2','booth','shed','depot']){
  const d=getInteriorEnv(0,id);
  const a=copy(computeInteriorLighting(d,{})),b=copy(computeInteriorLighting(d,{backup:true}));
  assert.ok(b.key>a.key&&b.backup,id+' emergency circuit');
 }
 for(const [map,id] of [[0,'cottage'],[0,'wtower'],[0,'wtch'],[0,'ruin'],[5,'rain_cabin'],[7,'army_mess']]){
  const d=getInteriorEnv(map,id);
  const a=copy(computeInteriorLighting(d,{})),b=copy(computeInteriorLighting(d,{backup:true}));
  assert.deepEqual(a,b,id+' no invented backup circuit');
 }
});
test('bolted cottage and windowless pump doorway respect actual openness through the controller',()=>{
 const d=getInteriorEnv(0,'cottage'),door=d.door.pos;
 const a=copy(computeDoorwayOpenness(d,door[0],door[2],{},{}));
 const b=copy(computeDoorwayOpenness(d,door[0],door[2],{},{bolted:true}));
 assert.ok(a.openness>b.openness);assert.equal(b.openness,d.baseOpenness);
 assert.equal(roomApertures(d,b.openness,{bolted:true}).door,0);
 const controller=createInteriorMood();
 controller.compute(.016,1,env(d,0,.95),{x:300+door[0],z:300+door[2]},{bolted:true});
 assert.equal(controller.mood.doorSpillOpacity,0);
 assert.ok(controller.mood.flash>.1,'bolted door does not block window lightning');
 const pump=getInteriorEnv(0,'wtower'),p=pump.door.pos;
 const far=mood(pump,0,.95,{},pump.baseOpenness);
 const near=mood(pump,0,.95,{},computeDoorwayOpenness(pump,p[0],p[2],{}).openness);
 assert.ok(near.flash>far.flash+.25&&near.doorSpillOpacity>far.doorSpillOpacity);
});

test('real weather strike remains visible during slow render frames and retains indoor attenuation',async()=>{
  const {createWeather}=await import('../src/station/weather.js');
  const {default:T}=await import('../lib/three-r187/bootstrap.js');
  const W=createWeather({T,sc:new T.Scene(),FXK:{rn:0,sp:0,ff:0},search:'?weather=storm'});
  const ctx={out:false,cx:0,cz:0,hw:18,hh:11,ppu:20,sunY:.3};
  W.update(.016,100,ctx);W.strike(true);
  let peak=0;
  for(let i=0;i<20;i++){
    W.update(.05,200+i*3,ctx); // actual graphics time skips seconds
    peak=Math.max(peak,W.flashExterior);assert.equal(W.flash,W.flashExterior*.25);
  }
  assert.ok(peak>.2,'bounded weather clock preserves visible lightning');
  W.setOpts({flashes:false});W.update(.05,500,ctx);assert.equal(W.flashExterior,0);
});
