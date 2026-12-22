import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import T from '../lib/three-r187/bootstrap.js';
import { paintProjection } from '../src/station/field_paint.js';

test('game and Node use the pinned local engine and its matching GLTF loader', async () => {
  assert.equal(T.REVISION, '187');
  assert.equal(globalThis.THREE, T);
  assert.equal(typeof T.WebGLRenderer, 'function');
  assert.ok(new T.GLTFLoader() instanceof T.Loader);
  assert.equal(new T.Mesh(new T.BoxGeometry()).geometry.isBufferGeometry, true);
  const page = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(page, /three-r187\/build\/three\.module\.js/);
  assert.match(page, /three-r187\/examples\/jsm\//);
  assert.doesNotMatch(page, /<script[^>]+src=["'][^"']*(?:three\.min\.js|lib\/GLTFLoader\.js|https?:[^"']*three)/i);
});

test('vendored engine and addons retain the recorded local build checksums', async () => {
  const base = new URL('../lib/three-r187/', import.meta.url);
  const manifest = await readFile(new URL('VENDORED_SHA256SUMS', base), 'utf8');
  const entries = manifest.trim().split('\n');
  assert.equal(entries.length, 6);
  for (const entry of entries) {
    const [sha, file] = entry.trim().split(/\s+/);
    assert.match(sha, /^[a-f0-9]{64}$/);
    const bytes = await readFile(new URL(file, base));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), sha, file);
  }
});

test('r187 supports the scene postprocess target with multisampling and depth-stencil texture', () => {
  const target = new T.WebGLRenderTarget(4, 4, {
    samples: 4,
    stencilBuffer: true,
    depthBuffer: true,
  });
  target.depthTexture = new T.DepthTexture(4, 4, T.UnsignedInt248Type);
  target.depthTexture.format = T.DepthStencilFormat;
  target.setSize(320, 180);
  assert.equal(target.samples, 4);
  assert.equal(target.stencilBuffer, true);
  assert.equal(target.depthBuffer, true);
  assert.equal(target.depthTexture.format, T.DepthStencilFormat);
  assert.equal(target.depthTexture.type, T.UnsignedInt248Type);
  assert.equal(target.texture.image.width, 320);
  assert.equal(target.texture.image.height, 180);
  assert.deepEqual(target.viewport.toArray(), [0,0,320,180]);
  const copy = target.clone();
  assert.notEqual(copy.depthTexture, target.depthTexture);
  assert.notEqual(copy.texture, target.texture);
  assert.equal(copy.samples, 4);
  target.dispose();
  copy.dispose();
});

test('r187 parses the actual army/camp kit and retains world-local weathering coordinates', async () => {
  const bytes = await readFile(new URL('../assets/game/locations/field.glb', import.meta.url));
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const { scene } = await new T.GLTFLoader().parseAsync(buffer, '');
  const assets = ['command_post', 'mess_hut', 'ridge_tent', 'fuel_drums', 'army_wall', 'army_window', 'army_door'];
  for (const id of assets) {
    const root = scene.getObjectByName(id);
    assert.ok(root, 'field kit retains ' + id);
    let meshes = 0;
    root.traverse(mesh => {
      if (!mesh.isMesh) return;
      meshes++;
      assert.ok(mesh.geometry.attributes.position);
      assert.ok(mesh.geometry.attributes.normal);
      assert.ok(mesh.material.isMeshStandardMaterial);
      paintProjection(T, mesh, id);
      const paint = mesh.geometry.attributes.paintUV;
      assert.equal(paint.count, mesh.geometry.attributes.position.count);
      assert.equal(paint.itemSize, 3);
      assert.ok(paint.array.every(Number.isFinite));
    });
    assert.ok(meshes, id + ' retains renderable geometry');
    const bounds = new T.Box3().setFromObject(root);
    assert.ok(!bounds.isEmpty(), id + ' has finite bounds');
    assert.ok(bounds.min.toArray().concat(bounds.max.toArray()).every(Number.isFinite));
  }
});

test('legacy numerical palette and shader light falloff survive the engine upgrade', async () => {
  const { installLegacyLighting } = await import('../src/env/r187_lighting_compat.js');
  assert.equal(T.ColorManagement.enabled, false);
  const paint = new T.Color(0x808080);
  assert.equal(paint.r, 128 / 255);
  assert.deepEqual(paint.toArray(), [128/255, 128/255, 128/255]);
  assert.equal(paint.getHex(), 0x808080);
  const texture = new T.Texture();
  assert.equal(texture.colorSpace, T.NoColorSpace);
  const source = T.ShaderChunk.lights_pars_begin;
  assert.match(source, /CYGNUS_LEGACY_LIGHTING/);
  assert.match(source, /light\.color\s*=\s*pointLight\.color\s*\*\s*PI/);
  assert.match(source, /pow\( saturate\( 1\.0 - lightDistance \/ cutoffDistance \), decayExponent \)/);
  installLegacyLighting(T);
  assert.equal(T.ShaderChunk.lights_pars_begin, source, 'the compatibility hook is applied once');
});
