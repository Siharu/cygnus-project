import {bindHerbGrassWind} from '../src/station/grass_motion.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import * as T from '../lib/three-r187/build/three.module.js';
import {addSway} from '../src/station/wind.js';
import {phaseMaterial} from '../src/station/ghuul.js';
import {fitGlass} from '../src/env/window_view.js';
import {relayMaterial} from '../src/station/relay_models.js';

function inject(material,shader) {
  const sh={vertexShader:shader.vertexShader,fragmentShader:shader.fragmentShader,uniforms:{}};
  material.onBeforeCompile(sh);
  return sh;
}

test('r187 defines every game shader chunk and the sprite animation insertion point', () => {
  assert.equal(T.REVISION,'187');
  for(const dir of ['../src/station/','../src/env/']){
    const base=new URL(dir,import.meta.url);
    for(const path of readdirSync(base,{recursive:true}).filter(p=>p.endsWith('.js'))){
      const source=readFileSync(new URL(path,base),'utf8');
      for(const [,chunk] of source.matchAll(/#include <([^>]+)>/g))
        assert.ok(T.ShaderChunk[chunk], path+': '+chunk);
    }
  }
  assert.match(T.ShaderLib.sprite.vertexShader,/vec2 rotatedPosition;/);
  assert.match(T.ShaderChunk.uv_pars_vertex, /varying vec2 vMapUv;/);
  assert.match(T.ShaderChunk.uv_pars_fragment, /varying vec2 vMapUv;/);
});

test('legacy foliage and phasing use r187 map-specific UV varyings', ()=>{
  const foliage=new T.SpriteMaterial({map:new T.Texture()});
  addSway(foliage,'fol_tree');
  const swayed=inject(foliage,T.ShaderLib.sprite);
  assert.match(swayed.vertexShader,/float swayX/);
  assert.match(swayed.fragmentShader,/uLeafLoss > 0\. && vMapUv\.y/);
  const monster=new T.SpriteMaterial({map:new T.Texture()});
  phaseMaterial(monster);
  const phase=inject(monster,T.ShaderLib.sprite);
  assert.match(phase.fragmentShader,/vec2 uvPhase=vMapUv/);
  for(const shader of [swayed,phase]) assert.doesNotMatch(shader.fragmentShader,/\bvUv\b/);
});

test('grass atlas hooks and painted window masks use the actual r187 map UVs', ()=>{
  for (const file of ['field.js','grassland.js']) {
    const code=readFileSync(new URL('../src/station/'+file,import.meta.url),'utf8');
    assert.match(code,/bindHerbGrassWind\(/);
  }
  const herbs=inject(bindHerbGrassWind(new T.MeshBasicMaterial({map:new T.Texture()})),T.ShaderLib.basic);
  assert.match(herbs.vertexShader,/vMapUv\.x=\(frameIndex\*192/);
  assert.doesNotMatch(herbs.vertexShader,/\bvUv\b/);
  for(const shader of [T.ShaderLib.basic,T.ShaderLib.sprite]) {
    const material=new T.MeshBasicMaterial({map:new T.Texture()});
    const pane={material};
    fitGlass({}, {hasGlass:true,card:true}, {map:new T.Texture(),weather:new T.Vector4()},pane);
    const glass=inject(material,shader);
    assert.match(glass.fragmentShader,/vec2 pixel=vec2\(vMapUv\.x,1\.-vMapUv\.y\)/);
    assert.doesNotMatch(glass.fragmentShader,/\bvUv\b/);
  }
});

test('relay equipment preserves custom atlas wear and uses WebGL2 derivatives',()=>{
  const vector=new T.Vector3();
  const material=relayMaterial(T,new T.Texture(),0xffffff,vector,vector,vector,vector,true);
  const shader=inject(material,T.ShaderLib.basic);
  assert.match(shader.fragmentShader,/tileUV=vMapUv/);
  assert.match(shader.fragmentShader,/fwidth\(tileUV\)/);
  assert.match(shader.vertexShader,/vColor\.rgb\*=1\./);
  assert.doesNotMatch(shader.fragmentShader,/\bvUv\b/);
});
