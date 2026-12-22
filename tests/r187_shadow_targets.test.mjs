import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import {createMoonShadow, MOON_GLSL} from '../src/station/moon_shadow.js';
import {createSpriteShadows} from '../src/station/sprite_shadows.js';

test('directional shadow baking restores render state and retries interrupted depth writes',()=>{
  const depth=createMoonShadow(T,[.7,.6,.2]);
  const caster=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial());
  const initial={};
  let target=initial,alpha=.31,clear=new T.Color(.11,.23,.34),attempt=0;
  const original=clear.clone();
  const renderer={
    getRenderTarget:()=>target,
    setRenderTarget:rt=>{target=rt},
    getClearAlpha:()=>alpha,
    getClearColor:out=>out.copy(clear),
    setClearColor:(rgb,a)=>{clear.set(rgb);alpha=a},
    clear(){},
    render(scene,camera){
      attempt++;
      assert.notEqual(target,initial);
      assert.equal(target.width,2048);
      assert.equal(target.texture.format,T.RGBAFormat);
      assert.equal(target.texture.type,T.UnsignedByteType);
      assert.equal(target.texture.minFilter,T.NearestFilter);
      assert.ok(camera.isOrthographicCamera);
      assert.deepEqual(clear.toArray(),[1,1,1]);
      assert.equal(alpha,1);
      assert.match(scene.children[0].material.fragmentShader,/packDepthToRGBA\(gl_FragCoord.z\)/);
      assert.match(MOON_GLSL,/unpackRGBAToDepth\(texture2D/);
      if(attempt===1)throw new Error('interrupted');
    }
  };
  assert.throws(()=>depth.bake(renderer,[[caster,null]],new T.Vector3(),new T.Vector3(),20),/interrupted/);
  assert.equal(target,initial);
  assert.deepEqual(clear.toArray(),original.toArray());
  assert.equal(alpha,.31);
  assert.equal(depth.update(renderer,new T.Vector3(.7,.6,.2),1),true);
  assert.equal(depth.update(renderer,new T.Vector3(.7,.6,.2),1.1),false);
  assert.equal(attempt,2);
  assert.equal(target,initial);
  assert.deepEqual(clear.toArray(),original.toArray());
  assert.equal(alpha,.31);
});

test('transparent stencil cast cards are single-pass and retain per-caster uniforms',()=>{
  const pool=createSpriteShadows(T,new T.Scene()).pool;
  for(const slot of pool){
    const mat=slot.material;
    assert.equal(mat.transparent,true);
    assert.equal(mat.side,T.DoubleSide);
    assert.equal(mat.forceSinglePass,true);
    assert.equal(mat.depthWrite,false);
    assert.equal(mat.stencilWrite,true);
    assert.equal(mat.stencilFunc,T.NotEqualStencilFunc);
    assert.equal(mat.stencilZPass,T.ReplaceStencilOp);
  }
  const patched=pool.slice(0,2).map(slot=>{
    const shader={...T.ShaderLib.basic,uniforms:{}};
    slot.material.onBeforeCompile(shader);
    return shader;
  });
  assert.notEqual(patched[0].uniforms.uAnc,patched[1].uniforms.uAnc);
  assert.equal(patched[0].uniforms.uShT,patched[1].uniforms.uShT);
  assert.equal(pool[0].material.customProgramCacheKey(),pool[1].material.customProgramCacheKey());
  assert.match(patched[0].fragmentShader,/diffuseColor.a \*= mix/);
});
