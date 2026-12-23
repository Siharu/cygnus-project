import T from '../lib/three-r187/bootstrap.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {shadowCasterKind,shadowReceiverWeights,slenderLampShadowProxy} from '../src/env/shadow_casters.js';
test('caster capability classifies real mesh, sprite, generic card and explicit proxy without map checks',()=>{
 assert.equal(shadowCasterKind(null),'none');
 assert.equal(shadowCasterKind(new T.Sprite()),'card');
 assert.equal(shadowCasterKind(new T.Mesh(new T.BoxGeometry())),'mesh');
 assert.equal(shadowCasterKind({position:{},material:{}}),'card');
 const m=new T.Mesh(new T.BoxGeometry());m.shadowProxy=new T.Group();
 assert.equal(shadowCasterKind(m),'proxy');
});
test('receiver capability only projects onto supported flat nondepth terrain; raised receivers always share strength and weather',()=>{
 assert.deepEqual(shadowReceiverWeights({},1),{raised:.48,ground:0,soft:1});
 const a=shadowReceiverWeights({groundReceiver:'streamed-flat',rain:1,cloud:1},.5);
 assert.equal(a.raised,.24);assert.equal(a.ground,.33);assert.ok(a.soft>4);
 assert.equal(shadowReceiverWeights({groundReceiver:'uneven'},1).ground,0);
});
test('physical pole proxy has width at edge-on light angles, uses shared geometry and real height/arm dimensions',()=>{
 const shared={},a=slenderLampShadowProxy(T,{dx:1,dz:0,reach:2,height:5},shared),b=slenderLampShadowProxy(T,{dx:0,dz:1,reach:2,height:5},shared),c=slenderLampShadowProxy(T,{dx:1,dz:0,reach:2,height:5},shared);
 const box=new T.Box3().setFromObject(a);
 assert.ok(box.max.y>4.9&&box.max.x>=2&&box.max.z-box.min.z>.2);
 assert.equal(a.geometry,c.geometry);assert.notEqual(a.geometry,b.geometry);
 assert.equal(a.material,b.material);assert.equal(shared.lampShapes.size,2);assert.equal(a.children.length,0);
 assert.equal(slenderLampShadowProxy(T,{dx:1,dz:0,reach:2,height:-1}),null);
});

import {tagStaticShadow,staticShadowDescriptor} from '../src/env/shadow_casters.js';
test('explicit static caster tag works for any world root without special map names',()=>{
 const s=new T.Group();
 assert.equal(staticShadowDescriptor(s),null);
 tagStaticShadow(s,{solid:true,range:54,extent:12});
 assert.deepEqual(staticShadowDescriptor(s),{solid:true,range:54,extent:12});
});
