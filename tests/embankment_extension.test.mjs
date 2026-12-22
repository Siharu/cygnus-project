import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { META } from '../src/station/meta.js';
import { MAP_ENV } from '../src/env/maps_env.js';
import { buildEmbankment, OX, OZ } from '../src/station/embankment.js';
const T = createRequire(import.meta.url)('../lib/three.min.js');
const IM = Object.fromEntries(Object.entries(META).map(([k,m]) => [k,{width:m.w,height:m.h}]));

test('experimental extension builds with the real Three.js r128 mesh and existing texture dimensions', async () => {
  const sc = new T.Scene();
  const zone = await buildEmbankment({T,sc,IM});
  assert.equal(T.REVISION,'128');
  assert.deepEqual(zone.bounds,MAP_ENV[6].bounds);
  assert.equal(zone.objects[0].to,0);
  assert.equal(zone.bounds.z0,OZ-265);
  assert.ok(zone.spawn.z > OZ);
  let meshes=0, water=0;
  sc.traverse(o=>{
    if(!o.isMesh) return;
    meshes++;
    const p=o.geometry.attributes.position;
    assert.ok(p.count>0);
    assert.ok(p.array.every(Number.isFinite));
    if(o.material.fragmentShader?.includes('float fres=pow'))water++;
  });
  assert.ok(meshes>=18);
  assert.equal(water,1);
  // Walking/clamping and the road surface remain valid all the way past the old terminus.
  let previous=null;
  for(let z=OZ+22;z>=zone.bounds.z0;z--){
    const lo={x:zone.bounds.x0-10,z}, hi={x:zone.bounds.x1+10,z};
    zone.col(lo);zone.col(hi);
    const x=(lo.x+hi.x)/2;
    assert.ok(lo.x>=zone.bounds.x0 && hi.x<=zone.bounds.x1);
    assert.ok(Math.abs(hi.x-lo.x-8.8)<1e-6);
    assert.equal(zone.surfaceAt(x,z),'gravel');
    assert.ok(Math.abs(zone.elev(x,z)-3.4)<.05);
    if(previous!==null)assert.ok(Math.abs(x-previous)<.6);
    previous=x;
    const pos=new T.Vector3(),target=new T.Vector3();
    zone.pose({x,z},pos,target);
    assert.ok([...pos.toArray(),...target.toArray()].every(Number.isFinite));
  }
  zone.setVisible(true);
  assert.equal(sc.children[0].visible,true);
  zone.setVisible(false);
  assert.equal(sc.children[0].visible,false);
});
