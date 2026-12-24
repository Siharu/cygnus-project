import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import {initialWeather, weatherHold, nextWeather, WEATHER_NEXT, WEATHER_HOLD} from '../src/station/weather_schedule.js';
import {createWeather} from '../src/station/weather.js';

const wet = new Set(['drizzle','rain','storm','black']);
function seeded(seed) {
  return () => {seed = (Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296;};
}
test('ordinary rain is encountered sooner without making severe weather the default', () => {
  const rng=seeded(876435);
  const times=[];
  for(let i=0;i<25000;i++) {
    let name=initialWeather(rng), elapsed=0;
    while(!wet.has(name)) {
      elapsed+=weatherHold(name,false,rng);
      name=nextWeather(name,rng);
    }
    times.push(elapsed);
  }
  times.sort((a,b)=>a-b);
  const five=times.filter(t=>t<=300).length/times.length;
  const ten=times.filter(t=>t<=600).length/times.length;
  // Prior schedule: ~36% have rain by five minutes, median ~429s.
  assert.ok(five>.53 && five<.63, 'five-minute fraction: '+five);
  assert.ok(ten>.80 && ten<.90, 'ten-minute fraction: '+ten);
  assert.ok(times[12500]>230 && times[12500]<290);
  let name='clear', elapsed=0;
  const total={};
  for(let i=0;i<100000;i++) {
    const h=weatherHold(name,false,rng);
    total[name]=(total[name]||0)+h; elapsed+=h;
    name=nextWeather(name,rng);
  }
  const ordinary=(total.drizzle+total.rain)/elapsed;
  assert.ok(ordinary>.43 && ordinary<.52);
  for(const rare of ['storm','black']) assert.ok(total[rare]/elapsed>.025 && total[rare]/elapsed<.05);
});
test('all scheduled states have finite positive holds and transition weights; stellar respite unchanged',()=>{
  for(const [name,tab] of Object.entries(WEATHER_NEXT)) {
    assert.ok(weatherHold(name,false,()=>0)>0);
    assert.equal(weatherHold(name,false,()=>1),WEATHER_HOLD[name][1]);
    for(const [next,w] of Object.entries(tab)) {
      assert.ok(w>0 && Object.hasOwn(WEATHER_NEXT,next));
    }
  }
  assert.equal(initialWeather(()=>.549),'clear');
  assert.equal(initialWeather(()=>.55),'cloudy');
  assert.equal(weatherHold('clear',true,()=>0),105);
  assert.equal(weatherHold('clear',true,()=>1),178);
});
test('actual weather transitions naturally into sparse drizzle and respects saved / forced states', t=>{
  const ctx={cx:0,cz:0,hw:24,hh:15,ppu:40,out:true,daylight:1,sunY:1,map:0};
  const cfg={T,FXK:{rn:150,sp:10,ff:44,mist:22}};
  const wx=createWeather({...cfg,sc:new T.Scene(),search:''});
  wx.load({name:'cloudy',timer:5,wet:0});
  // Last bucket of the cloudy state is ordinary drizzle.
  t.mock.method(Math,'random',()=>.9);
  wx.update(5,5,ctx);
  assert.equal(wx.name,'drizzle');
  assert.ok(wx.rain<.3);
  for(let i=0;i<120;i++) wx.update(.1,5+i*.1,ctx);
  assert.ok(wx.rain>.20);
  const snapshot=wx.save();
  const restored=createWeather({...cfg,sc:new T.Scene(),search:''});
  assert.ok(restored.load(snapshot));
  assert.equal(restored.name,'drizzle');
  assert.equal(restored.save().timer,snapshot.timer);
  const forced=createWeather({...cfg,sc:new T.Scene(),search:'?weather=clear'});
  assert.equal(forced.load(snapshot),false);
  forced.update(300,300,ctx);
  assert.equal(forced.name,'clear');
});
