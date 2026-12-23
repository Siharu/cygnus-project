import test from 'node:test';
import assert from 'node:assert/strict';
import {rainOnsetState,stepRainOnset,rainOnsetCap,canRainOnsetCue,takeRainOnsetCue,canRainGlance,rainGlanceCue} from '../src/station/rain_onset.js';
import {poseAt} from '../src/station/drifter_poses.js';
function step(e,seconds,ctx){for(let j=0;j<Math.round(seconds*10);j++)stepRainOnset(e,.1,ctx);return e;}
test('first physical drops are sparse for seconds, then the cap eases to full rain',()=>{
 const e=rainOnsetState();
 let last=0;
 for(let i=0;i<65;i++){
  stepRainOnset(e,.1,{targetRain:.78});
  const cap=rainOnsetCap(e);assert.ok(cap>=last-1e-8);last=cap;
  if(i<23)assert.ok(cap<.05);
 }
 assert.ok(last>.99);
});
test('one sheltered-safe cue per event, regardless of later downpour or short lull',()=>{
 const e=step(rainOnsetState(),1,{targetRain:.3});
 const wet={rain:.023};
 assert.ok(!canRainOnsetCue(e,{...wet,sheltered:true}));
 assert.ok(!canRainOnsetCue(e,{...wet,available:false}));
 assert.equal(takeRainOnsetCue(e,wet,()=>false),false);
 assert.equal(takeRainOnsetCue(e,wet,()=>true),true);
 assert.equal(takeRainOnsetCue(e,wet,()=>true),false);
 step(e,3,{targetRain:0,rain:.012});
 step(e,1,{targetRain:1,rain:.09});
 assert.equal(takeRainOnsetCue(e,wet),false);
 step(e,7,{targetRain:0,rain:0});
 step(e,1,{targetRain:.3});
 assert.equal(takeRainOnsetCue(e,wet),true);
});
test('black rain starts and transitions cannot trigger the normal weather line',()=>{
 const e=step(rainOnsetState(),1,{targetRain:.85,targetBlack:1});
 assert.equal(takeRainOnsetCue(e,{rain:.06,black:.1}),false);
 assert.equal(rainOnsetCap(e),1);
 step(e,2,{targetRain:.78,black:.04});
 assert.equal(takeRainOnsetCue(e,{rain:.1}),false);
});
test('busy or indoor onset expires naturally; save restores consumed state and old wet saves never replay',()=>{
 let e=step(rainOnsetState(),2,{targetRain:.78});
 assert.equal(takeRainOnsetCue(e,{rain:.03,sheltered:true}),false);
 e=rainOnsetState(JSON.parse(JSON.stringify(e)));
 assert.equal(takeRainOnsetCue(e,{rain:.03}),true);
 e=rainOnsetState(JSON.parse(JSON.stringify(e)));
 assert.equal(takeRainOnsetCue(e,{rain:.03}),false);
 const late=step(rainOnsetState(),8,{targetRain:.78});
 assert.equal(takeRainOnsetCue(late,{rain:.7}),false);
 assert.equal(takeRainOnsetCue(rainOnsetState(null,true),{rain:.7}),false);
});
test('look-up gesture has a brief bounded animation window',()=>{
 assert.equal(poseAt('lookUp',0),0);
 assert.ok(poseAt('lookUp',.6)>=0);
 assert.equal(poseAt('lookUp',1.2),-1);
});

test('rain look waits for planted feet, then tips the head before speaking only once',()=>{
 const ctx={rain:.025,speed:.03};
 assert.ok(canRainGlance(ctx));
 assert.equal(rainGlanceCue(.2,false,ctx),'pose');
 assert.equal(rainGlanceCue(.32,false,ctx),'speak');
 assert.equal(rainGlanceCue(.8,true,ctx),'pose');
 assert.equal(rainGlanceCue(1,false,ctx),'cancel');
 for(const interruption of [{speed:.41},{moveInput:true},{blocked:true},{roofed:.8},{black:.3},{rain:0}]){
  const c={...ctx,...interruption};assert.equal(canRainGlance(c),false);assert.equal(rainGlanceCue(.35,false,c),'cancel');
 }
});

test('live weather particle uniforms start sparse, grow and save consumed cue',async()=>{
 const {default:T}=await import('../lib/three-r187/bootstrap.js');
 const {createWeather}=await import('../src/station/weather.js');
 const sc=new T.Scene(),opts={T,sc,FXK:{rn:1450,sp:0,ff:0},search:''};
 const W=createWeather(opts);
 W.load({name:'clear',timer:100,wet:0});
 W.set('rain',true);
 const ctx={cx:0,cz:0,hw:24,hh:15,ppu:40,out:true,daylight:1,sunY:1,map:0};
 for(let i=0;i<10;i++)W.update(.1,i*.1,ctx);
 assert.ok(W.rain>.009&&W.rain<.05);
 const drops=sc.children.find(m=>m.material?.uniforms?.uFall);
 assert.equal(drops.visible,true);
 assert.ok(drops.material.uniforms.uDens.value<.08);
 assert.equal(W.takeRainOnsetCue({available:true,sheltered:false},()=>true),true);
 const restored=createWeather({...opts,sc:new T.Scene()});
 assert.ok(restored.load(W.save()));
 assert.equal(restored.takeRainOnsetCue({available:true,sheltered:false},()=>true),false);
 for(let i=0;i<150;i++)W.update(.1,1+i*.1,ctx);
 assert.ok(W.rain>.6);
});
