import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advanceBurst, burst } from '../src/station/bone_burst.js';
import { advanceSwing } from '../src/station/enemy_contact.js';
import { ENEMY_PROFILES } from '../src/station/enemy_roster.js';

function explode() {
  const a={x:0,z:0,hx:1,hz:0,mem:{}};
  burst(a);
  return a;
}

test('a surviving victim allows a second, denser but shorter burst',()=>{
  const a=explode();
  let hits=0;
  const ctx={P:{x:4,z:0},onPlayerHit(){hits++}};
  const first=a.burst.parts;
  for(let i=0;i<70;i++)advanceBurst(a,.1,ctx);
  assert.equal(hits,1);
  assert.equal(a.state,'idle');
  assert.equal(a.variant,true);
  assert.ok(first.every(s=>Math.hypot(s.x,s.z)<.01));
  burst(a);
  assert.ok(a.burst.parts.length>first.length);
  assert.ok(a.burst.parts[0].dx<first[0].dx);
});

test('heavy cover arrests bones and pause freezes the scatter',()=>{
  const a=explode();
  const ctx={P:{x:4,z:0},boxes:[{x:2,z:0,rx:.1,rz:4}],onPlayerHit(){assert.fail()}};
  advanceBurst(a,0,ctx);
  assert.equal(a.burst.time,0);
  for(let i=0;i<60;i++)advanceBurst(a,.05,ctx);
  assert.ok(a.burst.parts[0].stuck);
  assert.ok(a.burst.parts[0].x<2);
  advanceBurst(a,4,ctx);
  assert.equal(a.variant,true);
});

test('downing the Drifter leaves the Bloater spent, even across a long frame',()=>{
  const a=explode();
  advanceBurst(a,7,{P:{x:3,z:0},onPlayerHit:()=> 'down'});
  assert.equal(a.state,'spent');
  assert.equal(a.burst,null);
});

test('Jawie bites through props on its locked line, but a sidestep or wall prevents damage',()=>{
  for(const [z,wall,hits,broken] of [[0,false,1,1],[1,false,0,1],[0,true,0,0]]){
    const a={kind:'jawie',x:0,z:0,hx:1,hz:0,atkT:.29,cool:0};
    let bites=0,props=0;
    const ctx={P:{x:3.2,z},circles:[{x:1.5,z:0,r:.3,chew(){props++}}],
      boxes:wall?[{x:1,z:0,rx:.1,rz:1}]:[],onPlayerHit(){bites++}};
    advanceSwing(a,ENEMY_PROFILES.jawie,.05,ctx,.26);
    assert.equal(bites,hits);
    assert.equal(props,broken);
    assert.equal(ctx.circles.length,1-broken);
  }
});

test('the Husk palette preserves transparent edges, warm bone and deep red wounds',async()=>{
  const {gradeHusk}=await import('../src/station/husk_details.js');
  const data=new Uint8ClampedArray([1,2,3,0, 211,210,215,255, 114,58,58,255]);
  gradeHusk({data,width:3,height:1},'bloater');
  assert.deepEqual([...data.slice(0,4)],[1,2,3,0]);
  assert.ok(data[4]>data[6]);
  assert.ok(data[8]>2*data[9]);
});
