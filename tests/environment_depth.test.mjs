import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import {forestHumidity,overlookMistAccent} from '../src/station/environment_depth.js';
import {createDeepwoodNaturalLighting} from '../src/station/deepwood_natural_light.js';
import {sampleDayNight} from '../src/station/day_night.js';

test('neutral mist multiplier does not simulate actual moisture',()=>{
  assert.equal(forestHumidity({mist:1,rain:0}),.28);
  assert.equal(forestHumidity({}),.28);
  assert.equal(forestHumidity(null),.28);
  assert.ok(forestHumidity({mist:1.15})<.4);
  assert.ok(forestHumidity({mist:1.95})>.89);
  assert.ok(forestHumidity({mist:1,rain:1})>.84);
  assert.equal(forestHumidity({mist:2,rain:1}),1);
});

test('dry overlook layers preserve foreground and provide additional distant separation',()=>{
  const near=overlookMistAccent(-48), far=overlookMistAccent(-220);
  assert.ok(near<far && near>=.35 && far<.65);
  assert.ok(overlookMistAccent(-88,.4)>overlookMistAccent(-88));
  for(const depth of [-48,-122,-268]) {
    assert.equal(overlookMistAccent(depth,1),1);
    assert.equal(overlookMistAccent(depth,0,1),1);
    assert.equal(overlookMistAccent(depth,0,0,1),1);
  }
  assert.equal(overlookMistAccent(-88,1.1),1);
});

test('Deepwood materials keep nearby geometry sharp while preserving the weather-dependent optical path',()=>{
  const canopy={texture:new T.Texture(),coverTexture:new T.Texture(),bounds:new T.Vector4(-10,-10,.05,.05)};
  const light=createDeepwoodNaturalLighting(T,{canopy,shadeWeight:{value:1}});
  const mat=new T.MeshBasicMaterial({fog:true});
  light.bind(mat,{kind:'ground'});
  const shader={uniforms:{},vertexShader:T.ShaderLib.basic.vertexShader,fragmentShader:T.ShaderLib.basic.fragmentShader};
  mat.onBeforeCompile(shader);
  assert.match(shader.fragmentShader,/float dwnAir=smoothstep\(\.28,\.85,uDWNLHumidity\)/);
  assert.match(shader.fragmentShader,/smoothstep\(mix\(23\.,13\.,dwnAir\),mix\(106\.,86\.,dwnAir\),dwnDistance\)/);
  assert.match(shader.fragmentShader,/mix\(gl_FragColor.rgb,fogColor,clamp\(dwnHaze/);
  light.update(sampleDayNight(12),{mist:1,rain:0},0);
  assert.equal(shader.uniforms.uDWNLHumidity.value,.28);
  light.update(sampleDayNight(12),{mist:1.95,rain:0},0);
  assert.ok(shader.uniforms.uDWNLHumidity.value>.89);
});
