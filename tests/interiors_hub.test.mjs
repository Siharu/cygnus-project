import test from 'node:test';
import assert from 'node:assert/strict';
import { HUB, inQuarters } from '../src/station/interiors_hub_layout.js';
import { FURN } from '../src/station/furniture.js';
import {interiorItemColliders,interiorPartitionCollider} from '../src/station/interior_collision.js';
import { PENS } from '../src/station/story/guide.js';

// A player has a .4 half-width. Walk a conservative .2 grid from the spawn,
// considering that a closer object wins the interaction prompt.
for (const [id, room] of Object.entries(HUB.ROOMS)) {
  test(id + ' has a clear spawn and a walking route to every prompt', () => {
    const solids = [...room.items,...(FURN[id]||[])].flatMap(i=>interiorItemColliders(i)).concat((room.partitions||[]).map(w=>interiorPartitionCollider(w)));
    const free = (x,z) => Math.abs(x) <= room.irx && Math.abs(z) <= room.irz &&
      !solids.some(it => Math.abs(x-it.x) < it.rx+.4 && Math.abs(z-it.z) < it.rz+.4);
    const [x0,z0] = room.spawn;
    assert.ok(free(x0,z0), 'spawn');
    const prompts = [...room.io, {dx:room.exit[0],dz:room.exit[1],n:'exit'}];
    const pending = new Set(prompts);
    const queue = [[0,0]], visited = new Set([0]);
    for (const [i,j] of queue) {
      const x = x0 + i * .2, z = z0 + j * .2;
      if (!free(x,z)) continue;
      let target, best = 2.25 ** 2;
      for (const q of prompts) {
        const d = (q.dx-x)**2 + (q.dz-z)**2;
        if (d < best && inQuarters(q.quarters,x,z)) { best = d; target = q; }
      }
      pending.delete(target);
      for (const [a,b] of [[i-1,j],[i+1,j],[i,j-1],[i,j+1]]) {
        const index = a * 512 + b;
        if (visited.has(index)) continue;
        visited.add(index);
        queue.push([a,b]);
      }
    }
    assert.deepEqual([...pending].map(q => q.n), []);
    for (const [name,pen] of Object.entries(PENS)) {
      if (pen.b === id) assert.ok(free(...pen.at), name + ' pen');
    }
  });
}

test('bedroom prompts stay on the correct side of the cutaway walls', () => {
  for (const [side,x] of [['west',0],['east',5.4]]) {
    assert.equal(inQuarters(side,x,1),false);
    assert.equal(inQuarters(side,x,-1),true);
    assert.equal(inQuarters(side,5.4-x,-1),false);
  }
});

test('both bunk rooms fit a walking player through the doorway and up to the beds', () => {
  const room = HUB.ROOMS.cottage;
  const solids = [...room.items,...FURN.cottage].flatMap(i=>interiorItemColliders(i)).concat(room.partitions.map(w=>interiorPartitionCollider(w)));
  for (const x of [0,5.42]) {
    for (let z=1.5; z>=-1.35; z-=.05) {
      assert.ok(!solids.some(it=>Math.abs(it.x-x)<it.rx+.4 && Math.abs(it.z-z)<it.rz+.4));
    }
  }
});
