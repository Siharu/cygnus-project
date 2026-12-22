import { test } from 'node:test';
import assert from 'node:assert/strict';
import { streetField, stopPoint, entrance, pursuitSpeed } from '../src/station/pursuit.js';
import { ROUTE, radioBlink, hidden, canVanish } from '../src/station/story/encounter.js';

const origin = {x:0,z:1000};

test('the stranger clears the shop fixtures, blinks twice short and once long, then passes behind the corner', () => {
  const shops = [{x:-14.1,z:23,rx:4.1,rz:4.2}];
  const lights = [0,.3,.5,.65,.8,.9,1.33,1.5].map(radioBlink);
  assert.deepEqual(lights,[false,true,false,true,false,true,true,false]);
  for (let i = 1; i < ROUTE.length; i++) {
    const [x,z] = ROUTE[i-1], [tx,tz] = ROUTE[i];
    for (let n=0; n<=20; n++) {
      const px=x+(tx-x)*n/20, pz=z+(tz-z)*n/20;
      // Street light, bin, shop corner and utility pole.
      for (const [cx,cz] of [[-7.4,24.5],[-9.2,24.4],[-8.9,17.2],[-10.8,15.2]]) {
        assert.ok(Math.hypot(px-cx,pz-cz) > 1.05);
      }
    }
  }
  assert.equal(hidden(...ROUTE[0],shops), false);
  assert.equal(hidden(...ROUTE.at(-1),shops), true);
});

test('a blocking fence or post breaks melee contact', () => {
  const field = streetField(origin,[{x:0,z:1000,rx:4,rz:.35}],[{x:9,z:1000,r:.35}]);
  const pass = x => field.clear({x,z:999},{x,z:1001});
  assert.equal(pass(0),false);
  assert.equal(pass(9),false);
  assert.equal(pass(6),true);
});

test('pursuers round a building rather than walking through it or stalling', () => {
  const field = streetField(origin,[{x:0,z:1000,rx:4,rz:4}]);
  const a = {x:0,z:1014}, player = {x:0,z:986};
  for (let i=0; i<145; i++) {
    const target=field.steer(a,player), dx=target.x-a.x, dz=target.z-a.z;
    const d=Math.hypot(dx,dz);
    if (d<.1) break;
    const k=Math.min(.3,d)/d;
    a.x+=dx*k; a.z+=dz*k;
    assert.ok(Math.abs(a.x)>4.45 || Math.abs(a.z-1000)>4.45);
  }
  assert.ok(Math.hypot(a.x-player.x,a.z-player.z)<.1);
});

test('the first silhouette and both flanks spawn clear and stop in distinct positions before the trees', () => {
  const player = {x:-5,z:1026,hx:0,hz:1}, slots=[], stops=[];
  const col = p => { if (p.x < -7) p.x=-7; };
  for (let i=0;i<20;i++) {
    const p = entrance(i,origin,player,col,slots);
    assert.ok(Math.hypot(player.x-p.x,player.z-p.z)>=5);
    assert.ok(p.x >= -7);
    assert.ok(slots.every(q=>Math.hypot(q.x-p.x,q.z-p.z)>1.2));
    slots.push(p);
    const stop = stopPoint(origin,i);
    assert.ok(stop.z > origin.z-220 && stop.z < origin.z-214);
    assert.ok(stops.every(q=>Math.hypot(q.x-stop.x,q.z-stop.z)>1));
    stops.push(stop);
  }
  assert.equal(slots[0].z,player.z-8);
});

test('a healthy sprint opens a lead even when distant pursuers accelerate', () => {
  let gap = 4;
  for (let i = 0; i < 600; i++) {
    const speed = pursuitSpeed(gap);
    assert.ok(speed > 4.6 && speed < 9.4);
    gap += (9.4-speed)/60;
  }
  assert.ok(gap > 16);
});

test('the stranger cannot trigger the chapter-one pursuit while the Drifter is far away',()=>{
  const boxes=[{x:-14.1,z:23,rx:4.1,rz:4.2}];
  const [x,z]=ROUTE.at(-1),f={x,z,leg:3};
  assert.equal(canVanish(f,{x:0,z:-40},boxes,true),false);
  assert.equal(canVanish(f,{x:-8,z:11},boxes,true),true);
  assert.equal(canVanish({...f,leg:2},{x:-8,z:11},boxes,true),false);
  assert.equal(canVanish(f,{x:0,z:-40},boxes,false),true);
});
