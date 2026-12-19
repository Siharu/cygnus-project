import test from 'node:test';
import assert from 'node:assert/strict';
import { clearsToStars, clearingStrength } from '../src/station/after_rain.js';

test('a rare clearing rolls only on wet nights', () => {
  const unexpected = () => assert.fail('ineligible roll');
  for (const name of ['clear','mist','cloudy','overcast','black'])
    assert.equal(clearsToStars(name,-.7,unexpected),false);
  for (const name of ['storm','rain','drizzle']) {
    assert.equal(clearsToStars(name,.5,unexpected),false);
    assert.equal(clearsToStars(name,-.5,()=>.19),true);
    assert.equal(clearsToStars(name,-.5,()=>.2),false);
  }
});

test('stars and power share a fade bounded by cloud, residual rain, dawn and timer', () => {
  assert.equal(clearingStrength(90,0,.1,-.5),1);
  assert.equal(clearingStrength(90,.1,.1,-.5),0);
  assert.equal(clearingStrength(90,0,.7,-.5),0);
  assert.equal(clearingStrength(90,0,.1,0),0);
  assert.equal(clearingStrength(7,0,.1,-.5),.5);
  assert.equal(clearingStrength(0,0,.1,-.5),0);
});

import { createRequire } from 'node:module';
import { createDayNight } from '../src/station/day_night.js';
import { createWeather } from '../src/station/weather.js';

test('midnight rain clears, holds through reload and restores power before the next weather', t => {
  const T = createRequire(import.meta.url)('../lib/three.min.js');
  const wx = createWeather({T, sc:new T.Scene(), FXK:{rn:100, sp:10, ff:44, mist:22}, search:''});
  const tod = createDayNight({search:''});
  tod.setHour(0);
  wx.load({name:'rain',timer:5,wet:.9});
  tod.update(0,wx);
  const ctx = {sunY:tod.sunDir.y,cx:0,cz:0,hw:24,hh:15,ppu:40,out:false};
  t.mock.method(Math,'random',()=>.1);
  wx.update(5,5,ctx);
  assert.equal(wx.name,'clear');
  assert.equal(wx.starlight,0);
  for(let i=0;i<35;i++) wx.update(1,6+i,ctx);
  assert.equal(wx.starlight,1);
  const save = wx.save();
  wx.set('rain',true);
  wx.load(save);
  wx.update(.1,41,ctx);
  assert.equal(wx.starlight,1);
  wx.load({...save,timer:7});
  wx.update(.1,42,ctx);
  assert.ok(wx.starlight<.5 && wx.starlight>0);
  wx.update(7,49,ctx);
  assert.equal(wx.starlight,0);
});
