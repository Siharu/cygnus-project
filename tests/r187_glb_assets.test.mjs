import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import T from '../lib/three-r187/bootstrap.js';
import { layout, locations } from '../src/station/locations.js';
import { paintProjection } from '../src/station/field_paint.js';

async function loadAsset(path) {
  const data = await readFile(new URL(path, import.meta.url));
  return new T.GLTFLoader().parseAsync(
    data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength), '');
}

test('the pinned r187 GLTFLoader preserves field geometry and painted surfaces', async () => {
  assert.equal(T.REVISION, '187');
  const {scene} = await loadAsset('../assets/game/locations/field.glb');
  const required = new Set(['fieldkit', 'fieldkit_open']);
  for (const key of Object.keys(locations)) {
    for (const [name] of [...layout(key, true), ...layout(key, false)]) required.add(name);
  }
  for (const name of required) assert.ok(scene.getObjectByName(name), name);
  let count = 0;
  for (const root of scene.children) root.traverse(mesh => {
    if (!mesh.isMesh) return;
    count++;
    assert.ok(mesh.geometry.attributes.normal, mesh.name);
    assert.ok(!Array.isArray(mesh.material), mesh.name);
    assert.ok(mesh.material.name, mesh.name);
    paintProjection(T, mesh, root.name);
    assert.equal(mesh.geometry.attributes.paintUV.count, mesh.geometry.attributes.position.count);
    assert.ok(mesh.geometry.attributes.paintUV.array.every(Number.isFinite), mesh.name);
  });
  assert.ok(count > 200);
});

test('r187 parses the atlas-mapped depot and the cinematic helicopter', async () => {
  const {scene: depot} = await loadAsset('../assets/game/maintenance_depot.glb');
  assert.equal(depot.children.length, 1);
  assert.ok(depot.children[0].isMesh);
  assert.ok(depot.children[0].geometry.attributes.uv);
  const {scene: aircraft} = await loadAsset('../assets/game/wncore31.glb');
  let glass = false, trim = false, slides = 0, riders = 0;
  aircraft.traverse(o => {
    if (!o.isMesh) return;
    assert.ok(o.material.color?.isColor);
    assert.ok(o.geometry.attributes.normal);
    assert.ok(o.geometry.attributes.position);
    glass ||= o.material.name === 'glass';
    trim ||= o.material.name === 'olive';
    if (o.name.startsWith('Slide_')) slides++;
    if (o.name.startsWith('Rider_')) riders++;
  });
  assert.ok(glass && trim && slides && riders);
});
