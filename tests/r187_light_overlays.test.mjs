import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import {buildInteriorMoodRig} from '../src/env/interior_mood.js';
import {getInteriorEnv} from '../src/env/maps_env.js';

test('r187 flat room light overlays preserve single-pass transparent double-sided rendering', (t) => {
  // Real renderer materials/mesh geometry; a minimal canvas context for the
  // procedural texture generators makes this test independent of a GPU.
  const gradient = {addColorStop(){}};
  const context = {createLinearGradient:()=>gradient,createRadialGradient:()=>gradient,
    beginPath(){},clearRect(){},closePath(){},fill(){},fillRect(){},lineTo(){},moveTo(){}};
  const old = globalThis.document;
  t.after(()=>{if(old===undefined)delete globalThis.document;else globalThis.document=old;});
  globalThis.document={createElement:()=>({getContext:()=>context})};
  assert.equal(new T.MeshBasicMaterial().forceSinglePass,false,'upstream default is two passes');
  const seen = new Set();
  for(const name of ['cottage','ruin','relay0','wtower']){
    const group = new T.Group();
    const rig = buildInteriorMoodRig(T,group,getInteriorEnv(0,name),7,7);
    group.traverse(o=>{
      if(!o.isMesh || !o.material.transparent || o.material.side!==T.DoubleSide)return;
      assert.equal(o.material.forceSinglePass,true,name);
      assert.equal(o.material.depthWrite,false,name);
      seen.add(o.material.type);
    });
    assert.ok(rig,name);
  }
  assert.ok(seen.has('MeshBasicMaterial'),'covers the r187 regression');
});

test('inactive interior light pairs stay out of the r187 renderer until their room is entered', async (t) => {
  const [{createInterior},{createBuildingInterior}] = await Promise.all([
    import('../src/station/interior.js'),import('../src/station/interiors_hub.js')
  ]);
  const oldDocument=globalThis.document, oldTimeout=globalThis.setTimeout;
  t.after(()=>{if(oldDocument===undefined)delete globalThis.document;else globalThis.document=oldDocument;globalThis.setTimeout=oldTimeout});
  // Room meshes and actual light objects are created with image uploads
  // stubbed and preloading suppressed; this tests show/hide lifecycle, not I/O.
  const gradient={addColorStop(){}};
  const context=new Proxy({createLinearGradient:()=>gradient,createRadialGradient:()=>gradient,
    measureText:()=>({width:2}),getImageData:()=>({data:new Uint8ClampedArray(16)}),
    createImageData:()=>({data:new Uint8ClampedArray(16)})},{get:(v,k)=>v[k]??(()=>{})});
  globalThis.document={createElement:()=>({getContext:()=>context})};
  globalThis.setTimeout=()=>0;
  class StubLoader {load(){return new T.Texture();}}
  const scoped={...T,TextureLoader:StubLoader};
  const scene=new T.Scene();
  const relay=createInterior(scoped,scene,300,300,[]);
  const hub=createBuildingInterior(scoped,scene,300,300,[]);
  const lights=()=>scene.children.filter(o=>o.isPointLight);
  const active=()=>lights().filter(l=>l.visible);
  assert.equal(lights().length,4);
  assert.equal(active().length,0);
  relay.show(1);
  assert.deepEqual(active().map(l=>l.intensity),[2.1,1.2]);
  relay.hide();
  assert.equal(active().length,0);
  hub.show('wtower');
  assert.deepEqual(active().map(l=>l.intensity),[1.8,.9]);
  hub.hide();
  assert.equal(active().length,0);
  assert.ok(lights().every(l=>l.intensity===0));
});
