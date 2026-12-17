import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PHOTO_W,
  PHOTO_H,
  MAX_SAVED_PHOTOS,
  MAP_PHOTO_KEY,
  applyPolaroidFilter,
  applySketchFilter,
  storeFieldPhoto,
  resolveFieldPhoto,
} from '../src/station/story/field_photo.js';

test('MAP_PHOTO_KEY covers all 7 maps (0..6)', () => {
  for (let m = 0; m <= 6; m++) assert.ok(typeof MAP_PHOTO_KEY[m] === 'string' && MAP_PHOTO_KEY[m].length > 2);
});

test('applyPolaroidFilter produces faded overcast film tones with opaque alpha', () => {
  const w = 16, h = 10;
  const buf = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < buf.length; i += 4) { buf[i] = 200; buf[i + 1] = 100; buf[i + 2] = 60; buf[i + 3] = 255; }
  applyPolaroidFilter(buf, w, h, 42);
  assert.equal(buf[3], 255);
  // Center pixel should be desaturated compared to raw (200,100,60)
  const mid = (5 * w + 8) * 4;
  assert.ok(buf[mid] - buf[mid + 2] < 140, 'Polaroid filter should mute raw saturation');
});

test('applySketchFilter converts edges onto warm aged-vellum tones', () => {
  const w = 16, h = 10;
  const buf = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const v = x < 8 ? 240 : 20;
      buf[i] = buf[i + 1] = buf[i + 2] = v; buf[i + 3] = 255;
    }
  }
  applySketchFilter(buf, w, h);
  const lightPx = (5 * w + 2) * 4;
  const edgePx = (5 * w + 8) * 4;
  assert.ok(buf[lightPx] > 180 && buf[lightPx] >= buf[lightPx + 2], 'Light area should stay warm vellum');
  assert.ok(buf[edgePx] < buf[lightPx] - 60, 'High-contrast boundary should render darker graphite edge');
});

test('storeFieldPhoto enforces MAX_SAVED_PHOTOS cap and resolveFieldPhoto matches id or location', () => {
  const state = {};
  for (let i = 0; i < MAX_SAVED_PHOTOS + 5; i++) {
    storeFieldPhoto(state, 'p' + i, { url: 'data:image/jpeg;base64,AA', style: 'polaroid', at: i * 10 });
  }
  assert.equal(Object.keys(state.photos).length, MAX_SAVED_PHOTOS);
  assert.equal(state.photos.p0, undefined, 'Oldest photo should be evicted past cap');

  storeFieldPhoto(state, 'overlook', { url: 'data:image/jpeg;base64,OV', style: 'polaroid', at: 9999 });
  assert.equal(resolveFieldPhoto({ id: 'sighting', location: 'overlook' }, state.photos)?.url, 'data:image/jpeg;base64,OV');
  assert.equal(PHOTO_W, 216);
  assert.equal(PHOTO_H, 135);
});
