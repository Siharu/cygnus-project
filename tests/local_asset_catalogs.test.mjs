import test from 'node:test';
import assert from 'node:assert/strict';
import { statSync, readdirSync, openSync, readSync, closeSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { A } from '../src/station/assets.js';
import { CAT } from '../src/station/city_catalog.js';
import { SUPPLIES } from '../src/station/city_layout.js';
import { ARCH_TYPES, FACE_NAMES } from '../src/station/city_modular.js';
import { FURN_DEFS } from '../src/station/furniture.js';
import { HUB } from '../src/station/interiors_hub_layout.js';
import { LAYOUT } from '../src/station/interior_layout.js';
import { ART } from '../src/station/story/items.js';
import { ENEMY_SHEETS } from '../src/station/enemy_roster.js';
import { relayGeometry } from '../src/station/relay_models.js';
import { picture } from '../src/station/story/art.js';
import * as shu from '../assets/companion/companion_assets.js';
import * as bimo from '../assets/companion/bimo_assets.js';
import T from '../lib/three-r187/bootstrap.js';

const root = new URL('../', import.meta.url);
function present(path) {
  const url = path instanceof URL ? path : new URL(path, root);
  assert.equal(url.protocol, 'file:');
  assert.ok(statSync(url).size > 0, fileURLToPath(url));
}
function* walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const url = new URL(encodeURIComponent(entry.name) + (entry.isDirectory() ? '/' : ''), dir);
    if (entry.isDirectory()) yield* walk(url);
    else if (/\.gl(?:tf|b)$/i.test(entry.name)) yield url;
  }
}

test('all declared runtime terrain, prop, building and enemy art exists locally', () => {
  for (const url of Object.values(A)) present(new URL(url));
  for (const k of Object.keys(CAT)) {
    present(k === 'p33' ? 'assets/city/sign_unknown.png' :
      'assets/DRIFTER_POI_Asset_Library_v2/Individual_PNGs/SRC-' + k.slice(1).padStart(3,'0') + '_MasterSheetA_Extract.png');
  }
  for (const [id] of SUPPLIES) present('assets/game/props/' + id + '.png');
  for (const k of Object.keys(ARCH_TYPES)) for (const face of FACE_NAMES)
    present('assets/game/architecture/' + k + '/' + face + '.png');
  for (const k of Object.keys(FURN_DEFS)) present('assets/game/furniture/' + k + '.png');
  for (const k of Object.keys(HUB.DEFS)) present('assets/game/interior_hub/' + k + '.png');
  for (const k of Object.keys(LAYOUT.DEFS)) {
    // Two sprite definitions are kept as layout anchors; the equipment room renders actual
    // relay-atlas geometry, so these archived individual PNGs are not requested at runtime.
    if (['workbench', 'shelf_toolboxes'].includes(k)) {
      assert.ok(relayGeometry(T, k, false, true), k);
      present('assets/game/interior/relay_atlas.png');
    } else present('assets/game/interior/' + k + '.png');
  }
  for (const r of Object.values(HUB.ROOMS)) for (const it of r.items)
    present('assets/game/' + (it.prop ? 'props/' : FURN_DEFS[it.k] ? 'furniture/' : 'interior_hub/') + it.k + '.png');
  for (const k of ART) present('assets/game/props/' + k + '.png');
  for (const sheets of Object.values(ENEMY_SHEETS)) for (const {file} of Object.values(sheets))
    present('assets/enemies/spritesheets/' + file);
});

test('both versions of every companion pose/gait animation exist locally', () => {
  const pad = n => String(n).padStart(2,'0');
  for (const [name, manifest] of [['shu',shu], ['bimo',bimo]]) for (const version of ['', '_v2']) {
    const base = 'assets/companion/SHU_BIMO_sprite_pack' + version + '/' + name + '/';
    for (const kind of ['walk','run']) for (const dir of manifest.DIRS) for (let i=0;i<8;i++)
      present(base + kind + '/' + dir + '/frame_' + pad(i) + '.png');
    manifest.ROW_COUNTS.forEach((count,row) => {
      for (let i=1;i<=count;i++) present(base + 'previous_atlas/frames/row_' + pad(row+1) + '/frame_' + pad(i) + '.png');
    });
  }
});

test('all bundled GLBs/glTFs have embedded resources or existing relative file references', () => {
  let count = 0;
  for (const url of walk(new URL('assets/', root))) {
    count++;
    const fd = openSync(url, 'r');
    try {
      let json;
      if (url.pathname.endsWith('.glb')) {
        const header = Buffer.alloc(20);
        assert.equal(readSync(fd,header,0,20,0),20);
        assert.equal(header.toString('ascii',0,4),'glTF');
        const n=header.readUInt32LE(12);
        assert.ok(n > 0 && n < 100_000_000);
        const payload=Buffer.alloc(n);
        assert.equal(readSync(fd,payload,0,n,20),n);
        json=JSON.parse(payload.toString('utf8'));
      } else {
        const payload=Buffer.alloc(statSync(url).size);
        assert.equal(readSync(fd,payload,0,payload.length,0),payload.length);
        json=JSON.parse(payload.toString('utf8'));
      }
      for (const key of ['buffers','images','shaders']) for (const resource of json[key] || []) {
        if (!resource.uri || resource.uri.startsWith('data:')) continue;
        assert.doesNotMatch(resource.uri,/^[a-z][a-z0-9+.-]*:|^\/\//i,url.href);
        present(new URL(resource.uri,url));
      }
    } finally { closeSync(fd); }
  }
  assert.ok(count >= 24);
});

test('imported save photos never make an external image request', () => {
  const original = globalThis.Image;
  globalThis.Image = class {};
  try {
    const record={id:'station',location:'station',title:'Arrival'};
    const jpeg='data:image/jpeg;base64,AA==';
    assert.equal(picture(record,{station:{url:jpeg,caption:'Test'}}).el.src,jpeg);
    for (const url of ['https://example.invalid/p.jpg','//example.invalid/p.jpg','file:///tmp/other.png','data:image/svg+xml;base64,AA==']) {
      const result=picture(record,{station:{url}});
      assert.equal(result.el.src,new URL('assets/game/journal/station.png',root).href);
      assert.equal(result.caption,'Arrival');
    }
    assert.equal(picture({id:'unknown',title:'Unknown'},{unknown:{url:'//example.invalid/p.jpg'}}),null);
  } finally { if (original===undefined) delete globalThis.Image; else globalThis.Image=original; }
});
