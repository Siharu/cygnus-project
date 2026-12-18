import test from 'node:test';
import assert from 'node:assert/strict';
import { createBrainDriver } from '../assets/companion/brain_driver.js';

for (const [kind, maxSpeed] of [['shu',6.2], ['bimo',7.8]]) {
  test(kind + ' can close a sprint gap while still routing around obstacles', () => {
    const driver = createBrainDriver({kind, maxSpeed, radius:.35, rnd:()=>.5});
    const pos = {x:-6, z:0};
    const player = {x:6, z:0, vx:0, vz:0};
    const ctx = {
      P:player, zone:'m0', mv:0, others:[], critters:[], pois:[], lamps:[],
      clamp() {},
      col(p,r) {
        if (Math.abs(p.x) >= 1+r || Math.abs(p.z) >= 3+r) return;
        if (1-Math.abs(p.x) < 3-Math.abs(p.z)) p.x = Math.sign(p.x || 1)*(1+r);
        else p.z = Math.sign(p.z || 1)*(3+r);
      }
    };
    const tick = () => {
      const result = driver.stepNav({pos, heading:{x:1,z:0}, dt:1/60, ctx});
      assert.equal(result.teleport,false);
      if (result.moveDir) {
        pos.x += result.moveDir.x * result.wantSpeed / 60;
        pos.z += result.moveDir.z * result.wantSpeed / 60;
        ctx.col(pos,.35);
      }
      return Math.hypot(player.x-pos.x,player.z-pos.z);
    };
    let closest = Infinity;
    for(let i=0;i<360;i++) closest = Math.min(closest,tick());
    assert.ok(closest<2.5);
    ctx.playerRun = true;
    ctx.mv = player.vx = 9.4;
    for(let i=0;i<600;i++) {
      player.x += player.vx / 60;
      assert.ok(tick()<8);
    }
  });
}
