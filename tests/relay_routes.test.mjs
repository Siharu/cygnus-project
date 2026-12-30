import { test } from 'node:test';
import assert from 'node:assert/strict';
import { relayFootprints } from '../src/station/interior.js';
import { LAYOUT } from '../src/station/interior_layout.js';
import { FURN } from '../src/station/furniture.js';
import { PROPS } from '../src/station/props.js';
import { ROOM_POINTS } from '../src/station/story/content.js';
import { AREAS } from '../src/station/story/guide.js';

// Traverse the usable floor with the Drifter's .4 radius, testing pickup and
// clue competition using the same nearest-within-three rule as main.js.
for (const [i,room] of LAYOUT.ROOMS.entries()) {
  test(room.name + ': arrivals connect to all clues, doors and supplies', () => {
    const items = room.items.concat(FURN[i]);
    const walls = relayFootprints(items);
    const free = (x,z) => Math.abs(x) <= 6.6 && Math.abs(z) <= 6.6 &&
      !walls.some(b => Math.abs(x - b.x) < b.rx + .4 && Math.abs(z - b.z) < b.rz + .4);
    for (const it of items.filter(it => /chair|lantern/.test(it.k))) {
      assert.ok(!free(it.x,it.z), it.k + ' should block movement');
    }
    const story = ROOM_POINTS.filter(q => q.room === i);
    const points = [...room.io, ...story, ...PROPS[i].map(p => ({ dx:p.x, dz:p.z, n:p.n }))];
    const reachable = new Map(points.map(p => [p,0]));
    const frontier = i ? [[17,30]] : [[-45,38]];
    const seen = new Set();
    for (const [ix,iz] of frontier) {
      const x = ix / 10, z = iz / 10, id = ix + ',' + iz;
      if (seen.has(id) || !free(x,z)) continue;
      seen.add(id);
      let best = 3, near;
      for (const p of points) {
        const distance = Math.hypot(x-p.dx,z-p.dz);
        if (distance < best) { near = p; best = distance; }
      }
      if (near) reachable.set(near,reachable.get(near)+1);
      frontier.push([ix-1, iz], [ix+1, iz], [ix, iz-1], [ix, iz+1]);
    }
    if (i < 2) assert.ok(seen.has('46,-19'), 'downstairs arrival blocked');
    for (const [p,count] of reachable) assert.ok(count > 35, p.n + ' only has ' + count + ' reachable positions');
    const clue = story.find(p => p.kind === 'obs');
    const target = AREAS.find(a => a.key === clue.area).t;
    assert.deepEqual([target.x,target.z,target.room],[clue.dx,clue.dz,i]);
    assert.ok(seen.has(Math.round(clue.dx*10) + ',' + Math.round(clue.dz*10)), 'objective marker inside furniture');
  });
}

test('the computer hosts the forum and the radio holds the unfinished transmission', () => {
  const desks = LAYOUT.ROOMS[0].items.filter(it => it.k.startsWith('desk_'));
  for (const [kind, expected] of [['forum', 'desk_monitors'], ['obs', 'desk_radio']]) {
    const point = ROOM_POINTS.find(p => p.room === 0 && p.kind === kind);
    const distance = it => Math.hypot(point.dx - it.x, point.dz - it.z);
    assert.equal(desks.slice().sort((a,b) => distance(a) - distance(b))[0].k, expected);
  }
});

test('rack tray and both ends of the open door block the player',()=>{
  const rack=LAYOUT.ROOMS[1].items.find(it=>it.k==='rack_open');
  const boxes=relayFootprints([rack]);
  const blocked=(x,z)=>boxes.some(b=>Math.abs(rack.x+x-b.x)<=b.rx && Math.abs(rack.z+z-b.z)<=b.rz);
  assert.ok(blocked(.68,1.34));
  assert.ok(blocked(-.95,1));
  assert.ok(blocked(-1.4,2.27));
  assert.ok(!blocked(.9,1.6));
});

test('relay physical diagnostic rows name compound rack parts and keep distinct furniture owners',()=>{
  const rack=LAYOUT.ROOMS[1].items.find(it=>it.k==='rack_open');
  const other=LAYOUT.ROOMS[1].items.find(it=>it.k==='rack_closed');
  const rows=relayFootprints([rack,other]);
  assert.equal(rows.length,5);
  assert.equal(new Set(rows.slice(0,4).map(b=>b.owner)).size,1);
  assert.notEqual(rows[0].owner,rows[4].owner);
  assert.ok(rows.every(b=>b.name&&b.reviewOverlap&&b.reviewSize));
  assert.equal(rows[1].name,'rack_open drive tray');
  assert.equal(rows[2].name,'rack_open open door');
});
