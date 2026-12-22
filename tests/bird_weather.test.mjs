import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import T from '../lib/three-r187/bootstrap.js';
import {createCritters} from '../src/station/critters.js';
import {birdsNeedShelter,birdsMayReturn,createSkyFlockWeather,stepSkyFlockWeather,stepLocalBirdWeather} from '../src/station/bird_weather.js';

const clear={name:'clear',rain:0,wind:1,climate:{alarm:0}};
const drizzle={name:'drizzle',rain:.3,wind:1.25,climate:{alarm:.3}};
const rain={name:'rain',rain:.78,wind:2.05,climate:{alarm:.78}};
const storm={name:'storm',rain:1,wind:3.25,climate:{alarm:1}};
const black={name:'black',rain:.85,wind:.5};
const bird=()=>({x:2,z:3,y:0,hx:2,hz:3,state:'peck',returnAt:.4,gone:0,hopT:0});
const P={x:20,z:30};
test('rain, storm and black weather shelter birds globally; light drizzle and dry ground do not',()=>{
 for(const weather of [rain,storm,black,{rain:.5},{windNow:3},{climate:{alarm:.8}},{flash:.7}]){
  assert.equal(birdsNeedShelter(weather),true);assert.equal(birdsMayReturn(weather),false);
 }
 for(const weather of [clear,drizzle,{name:'overcast',rain:0,wind:1.1,wet:1}]){
  assert.equal(birdsNeedShelter(weather),false);assert.equal(birdsMayReturn(weather),true);
 }
 // Hysteresis prevents intermittent flight as a squall weakens around the
 // exact cutoff; a wet ground is deliberately not a shelter requirement.
 assert.equal(birdsNeedShelter({rain:.39,wind:1}),false);
 assert.equal(birdsMayReturn({rain:.39,wind:1}),false);
});

test('sky flock starts hidden on storm entry, fades down to roost and returns from the edge only',()=>{
 const state=createSkyFlockWeather();
 assert.equal(stepSkyFlockWeather(state,25,storm).alpha,0);
 for(let i=1;i<=300;i++)assert.equal(stepSkyFlockWeather(state,25+i/60,storm).alpha,0);
 let frame;
 for(let i=1;i<=240;i++)frame=stepSkyFlockWeather(state,30+i/60,clear);
 assert.equal(frame.alpha,0,'settled weather delay');
 assert.equal(frame.x,-150);
 for(let i=241;i<=600;i++)frame=stepSkyFlockWeather(state,30+i/60,clear);
 assert.ok(frame.alpha>.99&&frame.x>-150);
 const before=frame;
 for(let i=1;i<=30;i++)frame=stepSkyFlockWeather(state,40+i/60,rain);
 assert.ok(frame.alpha<before.alpha&&frame.alpha>0&&frame.drop>0);
 for(let i=31;i<=180;i++)frame=stepSkyFlockWeather(state,40+i/60,rain);
 assert.equal(frame.alpha,0);assert.ok(frame.drop>6);
});

test('overlook stays active in drizzle and a completed sky crossing fades at wrap edges',()=>{
 const state=createSkyFlockWeather(),f=stepSkyFlockWeather(state,25,drizzle);
 assert.equal(f.alpha,1);
 for(let i=1;i<=60;i++)assert.equal(stepSkyFlockWeather(state,25+i/60,drizzle).alpha,1);
 const edge=createSkyFlockWeather();
 const f2=stepSkyFlockWeather(edge,329/3.4,clear);
 assert.ok(f2.alpha<.1);
});

test('normal ground and perch birds withdraw smoothly without launching into storm sky',()=>{
 for(const c of [bird(),{...bird(),y:5,hy:5,abs:true,home:'perch',state:'perch'},{
  ...bird(),y:6,state:'fly',vx:3,vz:4,k:1
 }]){
  assert.equal(stepLocalBirdWeather(c,1/60,{...drizzle,P},{visible:true,homeDistance:26}),null);
  const start=c.y,first=stepLocalBirdWeather(c,1/60,{...storm,P},{visible:true,homeDistance:26});
  assert.ok(first.visible&&first.alpha>.95);
  const alpha=first.alpha;
  let f;
  for(let i=0;i<30;i++)f=stepLocalBirdWeather(c,1/60,{...storm,P},{visible:true,homeDistance:26});
  assert.ok(f.visible&&f.alpha<alpha&&f.alpha>0);
  if(start>0)assert.ok(c.y<start,'airborne/perched birds descend');
  else assert.ok(c.y<.15,'ground birds do not perform high ascent');
  for(let i=0;i<180;i++)f=stepLocalBirdWeather(c,1/60,{...storm,P},{visible:true,homeDistance:26});
  assert.equal(f.visible,false);assert.equal(c.roost,'resting');
  assert.equal(c.y,c.hy||0);
 }
});

test('hidden rain entry is immediately roosted and clear-weather return is gradual and respects player distance',()=>{
 const c=bird();
 let f=stepLocalBirdWeather(c,1/60,{...rain,P},{visible:false,homeDistance:20});
 assert.equal(f.visible,false);assert.equal(c.roost,'resting');assert.equal(c.roostAlpha,0);
 for(let i=0;i<300;i++)f=stepLocalBirdWeather(c,1/60,{...clear,P},{visible:false,homeDistance:20});
 assert.equal(f.visible,false);
 for(let i=0;i<1000;i++)f=stepLocalBirdWeather(c,1/60,{...clear,P},{visible:false,homeDistance:2});
 assert.equal(f.visible,false);
 f=stepLocalBirdWeather(c,1/60,{...drizzle,P},{visible:false,homeDistance:20});
 assert.ok(f.visible&&f.alpha>0&&f.alpha<.08);
 const a=f.alpha;
 for(let i=0;i<20;i++)f=stepLocalBirdWeather(c,1/60,{...drizzle,P},{visible:true,homeDistance:20});
 assert.ok(f.visible&&f.alpha>a&&f.alpha<1);
 for(let i=0;i<120;i++)f=stepLocalBirdWeather(c,1/60,{...clear,P},{visible:true,homeDistance:20});
 assert.equal(f,null);assert.equal(c.roost,null);assert.equal(c.roostAlpha,1);
});

test('all bird-bearing maps use the weather policy and the actual environmental weather data',()=>{
 const src=name=>readFileSync(new URL('../src/station/'+name,import.meta.url),'utf8');
 const main=src('main.js'),cliff=src('cliff.js'),critters=src('critters.js');
 assert.ok(cliff.includes('stepSkyFlockWeather(flockWeather,t,W)'));
 assert.ok(cliff.includes('b.visible=flock.alpha>.01'));
 assert.ok(critters.includes('stepLocalBirdWeather(c,dt,e'));
 assert.ok(critters.indexOf('stepLocalBirdWeather(c,dt,e')<critters.indexOf("if (d > 40 && c.state != 'gone')"),'shelter gate precedes cull');
 assert.ok(main.includes('name:WX.name,black:WX.black,storm:ENV.wx.storm,rain:WX.rain'));
 assert.ok(main.includes('habitat:stationHabitat')&&main.includes('habitat:FST.habitat')&&main.includes('habitat:CITY.habitat'));
});


test('native critter sprites and contact shadows actually fade, hide off camera and return after a storm',()=>{
 const old=globalThis.document;
 globalThis.document={createElement:()=>({width:1,height:1,getContext:()=>({fillRect(){},createRadialGradient:()=>({addColorStop(){}}),beginPath(){},ellipse(){},fill(){},moveTo(){},lineTo(){},closePath(){},stroke(){},arc(){}})})};
 try{
  const sc=new T.Scene(),crit=createCritters({T,sc,habitat:{birds:[{x:0,z:0,n:3},{x:100,z:100,n:2}],perches:[{x:2,z:2,y:3,gx:2,gz:2,sr:5}],elev:()=>0}});
  const ctx=(wx,P={x:18,z:12})=>({...wx,P,pals:[],tint:[.8,.8,.8],tier:1,shadows:true});
  const near=crit.list.filter(c=>c.kind==='bird'&&c.hx<40),far=crit.list.filter(c=>c.kind==='bird'&&c.hx>40);
  assert.equal(near.length,4);assert.equal(far.length,2);
  crit.update(0,.05,ctx(clear));
  assert.ok(near.every(b=>b.s.visible&&b.s.material.opacity===1));
  assert.ok(far.every(b=>!b.s.visible));
  crit.update(.05,.05,ctx(storm));
  assert.ok(near.every(b=>b.s.visible&&b.s.material.transparent&&b.s.material.opacity<1));
  assert.ok(far.every(b=>!b.s.visible&&b.roost==='resting'));
  // Leave in the middle of this visible retreat, then reenter while the
  // storm is still active. No paused retreat may resurrect a visible bird.
  crit.setVisible(false);crit.setVisible(true);
  crit.update(.10,.05,ctx(storm));
  assert.ok(near.every(b=>b.roost==='resting'&&!b.s.visible&&(!b.sh||!b.sh.visible)));
  for(let i=0;i<40;i++)crit.update(.15+i*.05,.05,ctx(storm));
  assert.ok(near.every(b=>!b.s.visible&&(!b.sh||!b.sh.visible)));
  crit.setVisible(false);crit.setVisible(true);
  crit.update(3,.05,ctx(storm,{x:113,z:114}));
  assert.ok(far.every(b=>!b.s.visible));
  // Recovery should not spawn an animal underneath a waiting companion.
  for(let i=0;i<240;i++)crit.update(4+i*.05,.05,{...ctx(drizzle),pals:[{x:0,z:0}]});
  assert.ok(near.every(b=>b.roost==='resting'&&!b.s.visible));
  for(let i=0;i<240;i++)crit.update(17+i*.05,.05,ctx(drizzle));
  assert.ok(near.every(b=>b.s.visible&&!b.s.material.transparent&&b.s.material.opacity===1));
 }finally{globalThis.document=old;}
});


test('a retreat already culled by distance is completed offscreen rather than replayed',()=>{
 const c={...bird(),state:'fly',y:4,vx:5,vz:0};
 let f=stepLocalBirdWeather(c,.05,{...storm,P},{visible:true,homeDistance:20});
 assert.ok(f.visible&&c.roost==='leaving');
 f=stepLocalBirdWeather(c,.05,{...storm,P},{visible:false,homeDistance:40.1});
 assert.equal(f.visible,false);assert.equal(c.roost,'resting');
 f=stepLocalBirdWeather(c,.05,{...storm,P},{visible:false,homeDistance:12});
 assert.equal(f.visible,false);assert.equal(c.roostAlpha,0);
});
