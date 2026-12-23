import test from 'node:test';
import assert from 'node:assert/strict';
import { HUB } from '../src/station/interiors_hub_layout.js';
import { PENS } from '../src/station/story/guide.js';
import { createBrainDriver } from '../assets/companion/brain_driver.js';
import { createNavCache, isBlocked, moveAlong } from '../assets/companion/nav.js';

const point = ([x, z]) => ({ x, z });
const distance = (a, b) => Math.hypot(a.x-b.x, a.z-b.z);

function simulation(kind, scene, room, initial) {
  const radius = kind === 'bimo' ? .42 : .28;
  const driver = createBrainDriver({kind, maxSpeed:kind === 'bimo' ? 7.8 : 6.2, radius, rnd:()=>.5});
  const pos = point(initial);
  const ctx = {
    scene, others:[], zone:scene, pinned:true, P:{...pos}, drifter:point(room.spawn),
    navCache:createNavCache(), viewRect:{cx:0,cz:0,hw:5,hh:5},
    clamp() {},
    col(p,r) {
      for (const s of room.items) {
        if (!s.solid) continue;
        const dx = p.x-s.x, dz = p.z-s.z;
        const px = s.solid[0]+r-Math.abs(dx), pz = s.solid[1]+r-Math.abs(dz);
        if (px<=0 || pz<=0) continue;
        if (px<pz) p.x += Math.sign(dx || 1)*px;
        else p.z += Math.sign(dz || 1)*pz;
      }
    }
  };
  let speed = 0;
  function run(frames) {
    let step;
    const dt = .05;
    for (let i=0; i<frames; i++) {
      step = driver.stepNav({pos, heading:{x:1,z:0}, dt, ctx});
      assert.equal(step.teleport, false);
      if (step.moveDir && step.wantSpeed > .2) {
        speed += (step.wantSpeed-speed)*dt*7;
        if (step.path.length > 1) speed = Math.min(speed,step.wantSpeed);
        moveAlong(pos, {}, step.moveDir.x,step.moveDir.z, speed*dt,radius,ctx);
      } else speed = 0;
      assert.equal(isBlocked(pos.x,pos.z,{...ctx,radius}),false);
    }
    return step.intent;
  }
  return {ctx, pos, run};
}

test('Bimo notices the Drifter and walks around the shed obstacles to greet him', () => {
  const {ctx,pos,run} = simulation('bimo','greet',HUB.ROOMS.shed,PENS.Bimo.at);
  assert.equal(run(10).action,'alert');
  assert.equal(run(80).action,'sit');
  assert.ok(distance(pos,ctx.drifter) < 1.6);
});

test('Bimo follows a scent around obstructions, watches a straggler and resumes without warping', () => {
  const {ctx,pos,run} = simulation('bimo','trail',{
    spawn:PENS.Bimo.door,items:[{x:-14,z:-7,solid:[1.3,2.1]}]
  },PENS.Bimo.door);
  ctx.destination = point(PENS.Shu.door);
  ctx.sniff = true;
  assert.equal(run(24).action,'sniff_poi');
  ctx.sniff = false;
  run(30);
  const paused = {...pos};
  ctx.waiting = true;
  assert.equal(run(5).action,'alert');
  assert.equal(run(30).lookAt,ctx.drifter);
  assert.deepEqual(pos,paused);
  ctx.waiting = false;
  run(86);
  assert.ok(distance(pos,ctx.destination) < 1.5,JSON.stringify(pos));
});

test('Shu holds her ground until the dog leaves, hesitates, then approaches', () => {
  const {ctx,pos,run} = simulation('shu','watch',HUB.ROOMS.depot,PENS.Shu.at);
  ctx.others = [{kind:'bimo',x:-.1,z:-.9}];
  assert.equal(run(45).lookAt,ctx.others[0]);
  ctx.others = [];
  ctx.scene = 'coax';
  assert.equal(run(15).action,'look');
  assert.deepEqual(pos,point(PENS.Shu.at));
  assert.equal(run(66).action,'sit');
  assert.ok(distance(pos,ctx.drifter)<1.7);
});

test('fast regroup steps cannot cross a thin partition during a slow frame', () => {
  const p = {x:-.32,z:0};
  moveAlong(p,{},1,0,11.4*.05,.28,{
    col(o,r){ if(Math.abs(o.x)<r+.03) o.x = Math.sign(o.x)*(r+.03); }, clamp(){}
  });
  assert.ok(p.x<=-.31);
});

test('a prolonged Husk alert cannot leave Shu behind during a sprint', () => {
  const driver = createBrainDriver({kind:'shu', maxSpeed:6.2, radius:.28, rnd:()=>.5});
  const pos = {x:0,z:0};
  const ctx = {P:{x:1,z:0}, zone:'m2', mv:9.4, playerRun:true, huskNear:{dist:4}};
  for (let i=0;i<240;i++) {
    ctx.P.x += ctx.mv/30;
    const step = driver.stepNav({pos, heading:{x:1,z:0}, dt:1/30, ctx});
    if (step.moveDir) pos.x += step.moveDir.x * step.wantSpeed/30;
    assert.ok(distance(pos,ctx.P)<8);
  }
});

for(const kind of ['shu','bimo']){
  test(kind+' stays facing Drifter throughout the approach and kneel',()=>{
    const {ctx,pos,run}=simulation(kind,'waitForPet',{spawn:[3,0],items:[]},[0,0]);
    assert.equal(run(20).action,'sit');
    ctx.drifter.x=1;
    ctx.scene='pet';
    const intent=run(40);
    assert.equal(intent.action,'pet');
    assert.equal(intent.lookAt,ctx.drifter);
    assert.deepEqual(pos,{x:0,z:0});
  });
}

for(const kind of ['shu','bimo']){
  test(kind+' lowers head briefly for an offered ration, but can leave immediately for safety',()=>{
    const driver=createBrainDriver({kind,maxSpeed:8,radius:.35,rnd:()=>.5});
    const pos={x:0,z:0};const ctx={P:{x:1,z:0},drifter:{x:1,z:0},zone:'m0',savedBond:{},others:[],mv:0};
    const step=()=>driver.stepNav({pos,heading:{x:1,z:0},dt:.05,ctx});
    step();driver.onFeed();const offered=step();
    assert.equal(offered.intent.action,'feed');assert.equal(offered.moveDir,null);assert.deepEqual(offered.intent.lookAt,ctx.drifter);
    ctx.playerRun=true;ctx.P.x=9;ctx.drifter.x=9;
    const left=step();assert.notEqual(left.intent.action,'feed');assert.ok(left.moveDir);
  });
}
