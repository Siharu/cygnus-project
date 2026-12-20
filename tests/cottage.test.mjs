import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {buildCottage} from '../src/station/cottage.js';

const T = createRequire(import.meta.url)('../lib/three.min.js');

test('the station cottage keeps its atlas and lighting and has four ascending steps', () => {
  const s = new T.Sprite(new T.SpriteMaterial({map:new T.Texture()}));
  s.position.set(15,0,-3);
  const cottage = buildCottage(T,{s},()=>{});
  assert.equal(cottage.material.map,s.material.map);
  assert.equal(cottage.material.color,s.material.color);
  assert.ok(cottage.geometry.attributes.uv.array.every(v=>v>=0 && v<=1));
  cottage.updateMatrixWorld();
  const ray = new T.Raycaster();
  const surface = (x,z) => {
    ray.set(new T.Vector3(s.position.x+x,10,s.position.z+z),new T.Vector3(0,-1,0));
    return ray.intersectObject(cottage)[0].point.y;
  };
  const heights=[4,3.6,3.2,2.8].map(z=>Math.round(surface(1,z)*10));
  assert.deepEqual(heights,[2,4,6,8]);
  assert.ok(surface(-1,0)>surface(1,0));
  assert.ok(surface(-1,0)>surface(-3,0));
});
