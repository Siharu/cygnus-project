import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createObsedia, obsediaSheltered } from '../src/station/story/obsedia.js';

test('black rain weakens an exposed player, then leaves a surge behind', () => {
  const o = createObsedia();
  assert.equal(o.update(1, 1, false), 'calm');
  assert.ok(o.slow < 1 && o.drain > 1);
  o.update(1, 1, true);
  assert.equal(o.slow, 1); // indoors is safe
  assert.equal(o.update(1, 0, false), 'surge');
  assert.ok(o.notice > 1 && o.haste > 1);
  assert.equal(o.update(120, 0, false), 'normal');
});

test('solid camp tarp and cabin porch shelter black rain but weak canopy does not',()=>{
  for(const [room,roofed,safe] of [[9,0,true],[-1,.94,true],[-1,.85,true],[-1,.4,false],[-1,0,false]]){
    const o=createObsedia();
    assert.equal(obsediaSheltered(room,roofed),safe);
    o.update(.1,.9,obsediaSheltered(room,roofed));
    assert.equal(o.exposed,!safe);
    assert.equal(o.slow,safe?1:.68);
  }
  const o=createObsedia();
  o.update(.1,.9,true);assert.equal(o.exposed,false);
  o.update(.1,.9,false);assert.equal(o.exposed,true);
  o.update(.1,.9,true);assert.equal(o.exposed,false);
});
