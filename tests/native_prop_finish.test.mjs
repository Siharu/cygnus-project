import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import {installDepotFinish} from '../src/station/depot_finish.js';

test('native depot finish only changes local surface color; keeps original map, tint, alpha and stencil',()=>{
 const map=new T.Texture(),mat=new T.MeshBasicMaterial({map,side:T.DoubleSide,alphaTest:.4,stencilWrite:true});
 const tint=mat.color,vertex=T.ShaderLib.basic.vertexShader,frag=T.ShaderLib.basic.fragmentShader;
 installDepotFinish(mat,true);
 const shader={vertexShader:vertex,fragmentShader:frag};
 mat.onBeforeCompile(shader);
 assert.equal(mat.map,map);assert.equal(mat.color,tint);
 assert.equal(mat.side,T.DoubleSide);assert.equal(mat.alphaTest,.4);assert.equal(mat.stencilWrite,true);
 assert.match(shader.vertexShader,/vDepotLocal=position/);
 assert.match(shader.fragmentShader,/depotPigment\(mossUV\)/);
 assert.match(shader.fragmentShader,/abs\(abs\(p\.z\)-3\.05\)/);
 assert.match(shader.fragmentShader,/smoothstep\(\.07,\.84,p\.y\)/);
 assert.match(shader.fragmentShader,/uv\.y=1\.-uv\.y/);
 assert.ok(shader.fragmentShader.indexOf('#include <map_pars_fragment>')<shader.fragmentShader.indexOf('texture2D(map,uv)'));
 assert.match(shader.fragmentShader,/#include <alphatest_fragment>/);
 assert.match(shader.fragmentShader,/#include <fog_fragment>/);
 const key=mat.customProgramCacheKey();
 const other=new T.MeshBasicMaterial({map});
 installDepotFinish(other,false);
 assert.notEqual(other.customProgramCacheKey(),key);
 const reverse={vertexShader:vertex,fragmentShader:frag};
 other.onBeforeCompile(reverse);
 assert.doesNotMatch(reverse.fragmentShader,/uv\.y=1\.-uv\.y/);
});

test('rooted native creepers are one bounded draw, outside the two shutter approach lanes',async()=>{
 const {buildDepotGrowth,DEPOT_GROWTH}=await import('../src/station/depot_finish.js');
 const map=new T.Texture(),tint=new T.Color(.7,.8,.9),mesh=buildDepotGrowth(T,map,tint);
 assert.equal(mesh.geometry.attributes.position.count,DEPOT_GROWTH.length*8);
 assert.equal(mesh.geometry.groups.length,0);assert.equal(mesh.material.map,map);
 assert.equal(mesh.material.color,tint);assert.equal(mesh.material.alphaTest,.45);
 assert.ok(mesh.geometry.boundingBox.min.y>0);
 assert.ok(mesh.geometry.boundingBox.max.y<.75);
 for(const [x,z,w] of DEPOT_GROWTH)if(z>3.05){
   // The two physical shutters run x=-3.48..-.45 and .67..3.76.
   assert.ok(x+w/2< -3.48 || x-w/2>3.76);
 }
});
