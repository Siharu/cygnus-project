import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { loadDepot } from '../src/station/depot.js';

const require = createRequire(import.meta.url);
const T = globalThis.THREE = require('../lib/three.min.js');
require('../lib/GLTFLoader.js');

test('depot uses one atlas mesh with grounded walls, clear approach and a recessed shutter', async () => {
  class LocalLoader extends T.GLTFLoader {
    async loadAsync(url) {
      const data = await readFile(new URL(url));
      return new Promise((resolve,reject)=>this.parse(
        data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'',resolve,reject));
    }
  }
  const s = new T.Sprite(new T.SpriteMaterial({map:new T.Texture()}));
  s.position.set(-33,0,-8);
  const depot = await loadDepot({...T,GLTFLoader:LocalLoader},{s});
  assert.ok(depot.isMesh);
  assert.equal(depot.material.map,s.material.map);
  assert.equal(depot.material.color,s.material.color);
  assert.ok(depot.position.equals(s.position));
  const g=depot.geometry;
  g.computeBoundingBox();
  assert.equal(g.boundingBox.min.y,0);
  assert.ok(g.boundingBox.max.z<4.4);
  assert.ok(g.attributes.uv.array.every(v=>v>=0 && v<=1));
  depot.updateMatrixWorld();
  const depth=(x,y)=>new T.Raycaster(new T.Vector3(s.position.x+x,y,s.position.z+4.4),
    new T.Vector3(0,0,-1)).intersectObject(depot)[0].distance;
  assert.ok(depth(-2,.12)>depth(-2,1));
  assert.ok(depth(2,.12)<=depth(2,1));
});
