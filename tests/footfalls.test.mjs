import test from 'node:test';
import assert from 'node:assert/strict';
import { createFootfalls, imprint } from '../src/env/footfalls.js';

test('soft ground keeps stronger prints and dry pavement stays clean', () => {
  assert.equal(imprint('paving', 0), 0);
  assert.ok(imprint('paving', 1) > 0);
  assert.ok(imprint('earth', 0) > imprint('gravel', 0));
  assert.ok(imprint('gravel', 1) > imprint('gravel', 0));
});

test('one sound per contact, indoor floors stay dry and bridges take no marks', () => {
  const steps = createFootfalls({}, {});
  const calls = [];
  const sound = {footstep: (...args) => calls.push(args)};
  const player = {x: 1000, z: 0, vx: 1, vz: 0};
  steps.contact(player, 5, 1, null, 'concrete', false, true, {}, sound);
  steps.contact(player, 1, -1, null, 'board', true, false, {wx:{rain:0, wet:0}, wind:{speed:0, dirx:1, dirz:0}}, sound);
  assert.deepEqual(calls, [
    [false, true, {surface:'concrete', indoor:true, wet:false}],
    [true, false, {surface:'board', indoor:false, wet:false}]
  ]);
});

test('wet tracks alternate, reuse meshes, expire and clear on travel', t => {
  const marks = [];
  const canvas = {getContext: () => ({fillRect(){}})};
  const previous = globalThis.document;
  globalThis.document = {createElement: () => canvas};
  t.after(() => {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  });
  const T = {
    CanvasTexture: class {},
    PlaneGeometry: class { rotateX(){ return this; } },
    MeshBasicMaterial: class {},
    Mesh: class {
      userData = {};
      position = {set(x,y,z){ Object.assign(this,{x,y,z}); }};
      rotation = {set(){}};
      material = {};
      rotateY(){}
    }
  };
  const steps = createFootfalls(T, {add: mesh => marks.push(mesh)});
  const walk = () => steps.contact({x:0,z:0,vx:0,vz:1},5,-1,
    {elev: () => 3},'wet',false,false,{}, {footstep(){}});
  for (let i=0;i<20;i++) walk();
  assert.equal(marks.length,18);
  assert.equal(marks[0].position.x,-marks[1].position.x);
  assert.ok(marks[0].position.y > 3);
  steps.update(9,5,-1);
  assert.ok(marks.every(m => !m.visible));
  walk();
  assert.ok(marks.some(m => m.visible));
  steps.update(0,6,-1);
  assert.ok(marks.every(m => !m.visible));
});
