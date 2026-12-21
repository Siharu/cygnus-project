import { test } from 'node:test';
import assert from 'node:assert/strict';
import { impactClock } from '../src/station/impact.js';
import { MELEE_CFG } from '../src/station/combat_melee.js';

const all={fxFlash:true,fxGlitch:true,fxSway:true};
test('hitstop holds the world, preserves fractional frame time and allows lens decay',()=>{
  for(const fps of [20,30,60,144]) for(const tier of ['quick','heavy']){
    const clock=impactClock();
    const stop=MELEE_CFG[tier].hitStop;
    clock.start(1,stop);
    let elapsed=0;
    for(let i=0;i<fps;i++){
      const dt=clock.advance(1/fps);
      if(i===0){
        assert.equal(dt,0);
        assert.ok(clock.sample(all,false).phase>0);
      }
      elapsed+=dt;
    }
    assert.ok(Math.abs(elapsed-1+stop)<1e-7);
    assert.equal(clock.sample(all,false).shake,0);
  }
});

test('incoming damage overrides a blast and motion, colour and flash are independently gated',()=>{
  const c=impactClock();
  c.start(1,0); c.start(.9,.072,true);
  assert.equal(c.sample(all,false).bruise,.9);
  assert.equal(c.sample({...all,fxSway:false},false).shake,0);
  assert.equal(c.sample({...all,fxGlitch:false},false).split,0);
  assert.equal(c.sample({...all,fxFlash:false},false).bruise,0);
  assert.deepEqual(c.sample(all,true),{phase:0,shake:0,split:0,bruise:0});
  c.clear();
  assert.equal(c.advance(.03),.03);
  assert.equal(c.sample(all,false).shake,0);
});

test('weaker nearby explosions cannot steal a fresh crowbar impact',()=>{
  const c=impactClock();
  c.start(1,.095);
  assert.equal(c.start(.6,0),false);
  assert.equal(c.sample(all,false).shake,1);
  c.advance(.1);
  assert.equal(c.start(.6,0),true);
  assert.equal(c.advance(.03),.03);
});
