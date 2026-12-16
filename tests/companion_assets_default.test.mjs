import test from 'node:test';
import assert from 'node:assert/strict';

const withSearch = async (search) => {
  globalThis.location = { search };
  const m = await import('../assets/companion/model3d.js?' + encodeURIComponent(search) + Math.random());
  delete globalThis.location;
  return m.USE_3D;
};

test('Shu and Bimo use the SpriteV2 packs by default, not the GLBs', async () => {
  assert.equal(await withSearch(''), false);
  assert.equal(await withSearch('?hour=0&weather=rain'), false);
});

test('the GLBs are an explicit opt-in only', async () => {
  assert.equal(await withSearch('?glb'), true);
  assert.equal(await withSearch('?model3d=1'), true);
});

test('?sprites and ?v1 always keep the sprites, even with ?glb', async () => {
  assert.equal(await withSearch('?glb&sprites'), false);
  assert.equal(await withSearch('?glb&v1'), false);
});

test('with no location (node, tests) the 3D path stays off', async () => {
  delete globalThis.location;
  const m = await import('../assets/companion/model3d.js?nolocation');
  assert.equal(m.USE_3D, false);
});

test('the sprite loaders still point at the v2 packs', async () => {
  const fs = await import('node:fs');
  assert.match(fs.readFileSync(new URL('../assets/companion/companion_assets.js', import.meta.url), 'utf8'), /SHU_BIMO_sprite_pack_v2\/shu\//);
  assert.match(fs.readFileSync(new URL('../assets/companion/bimo_assets.js', import.meta.url), 'utf8'), /SHU_BIMO_sprite_pack_v2\/bimo\//);
});
