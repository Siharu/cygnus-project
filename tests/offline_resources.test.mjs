import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const root = new URL('../', import.meta.url);
const text = path => readFile(new URL(path, root), 'utf8');
const present = async path => assert.ok((await stat(new URL(path, root))).size > 0, path);

test('entry point and font declarations use only the bundled files', async () => {
  const html = await text('index.html');
  const css = await text('src/station/style.css');
  assert.doesNotMatch(html, /<(?:script|link)\b[^>]*(?:src|href)\s*=\s*["'](?:https?:)?\/\//i);
  assert.doesNotMatch(css, /(?:@import\s+|url\(\s*["']?)(?:https?:)?\/\//i);
  assert.match(css, /@font-face\s*\{[^}]*font-family:\s*VT323;[^}]*VT323-Regular\.ttf/);
  assert.match(html, /rel="preload" as="font"[^>]*VT323-Regular\.ttf/);
  for (const [,path] of css.matchAll(/url\(\s*['"]?(\/src\/station\/story\/fonts\/[^)'"]+)['"]?\s*\)/g)) {
    await present(path.slice(1));
  }
});

test('VT323 is the original licensed TrueType file, not an Internet font reference', async () => {
  const base = 'src/station/story/fonts/';
  const bytes = await readFile(new URL(base + 'VT323-Regular.ttf', root));
  assert.equal(bytes.readUInt32BE(0), 0x00010000);
  const hash = createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
  assert.equal(hash, 'afa69098f15bf64849d397f133d9467486904053');
  assert.match(await text(base + 'LICENSE-vt323.txt'), /SIL OPEN FONT LICENSE Version 1\.1/);
});

test('field journal handwriting is locally licensed and uses no external font requests', async () => {
  const base = 'src/station/story/fonts/';
  const css = await text('src/station/story/story.css');
  for (const name of ['Caveat-Regular.ttf','Caveat-Bold.ttf']) {
    const bytes = await readFile(new URL(base + name, root));
    assert.equal(bytes.readUInt32BE(0), 0x00010000);
    assert.ok(css.includes('url(fonts/'+name+')'));
  }
  assert.match(await text(base + 'LICENSE-caveat.txt'), /SIL OPEN FONT LICENSE Version 1\.1/);
  assert.match(css, /\.paper-hand/);
  assert.match(css, /\.paper-radio/);
});
