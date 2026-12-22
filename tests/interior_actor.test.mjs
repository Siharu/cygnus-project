import test from 'node:test';import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import {interiorActorTint,createInteriorActorMaterial,applyInteriorActorMaterial} from '../src/station/interior_actor.js';
test('a character in unpowered rooms inherits room art darkness and local light',()=>{
 const base=[.81,.77,.68],dim=interiorActorTint(base,[.43,.45,.48]),day=interiorActorTint(base,[.64,.65,.67]),flash=interiorActorTint(base,[.64,.65,.67],[.05,.08,.12]);
 assert.ok(day[0]>dim[0]&&day[1]>dim[1]);assert.ok(flash[2]>day[2]);assert.ok(dim.every(v=>v<.5));
 assert.deepEqual(interiorActorTint([1,1,1],[1,1,1],[1,1,1]),[1,1,1]);
});
test('authored room actor keeps original alpha/depth/stencil but not mismatched Lambert light',()=>{
 const texture=new T.Texture(),mat=createInteriorActorMaterial(T,texture);assert.ok(mat.isMeshBasicMaterial&&mat.stencilWrite&&mat.depthWrite);assert.equal(mat.alphaTest,.5);assert.equal(mat.fog,false);
 const res=applyInteriorActorMaterial(mat,[.7,.8,.9],[.5,.5,.5],texture);assert.deepEqual(mat.color.toArray(),res);
});
