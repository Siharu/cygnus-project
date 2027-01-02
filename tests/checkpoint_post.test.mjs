import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../lib/three-r187/build/three.module.js';
import {buildCheckpointPost,CHECKPOINT_POST as D} from '../src/station/checkpoint_post.js';
import {GEO} from '../src/station/checkpoint.js';
import {staticShadowDescriptor} from '../src/env/shadow_casters.js';

test('checkpoint post is a real geometry shell with separate glazing and fixed caster',()=>{
 const t=new T.Texture(),m=buildCheckpointPost(T,t,-11.5,9.9);
 assert.deepEqual(m.root.position.toArray(),[-11.5,0,9.9]);
 assert.equal(m.opaque.geometry.attributes.position.count,m.opaque.geometry.attributes.uv.count);
 for(const n of m.opaque.geometry.attributes.position.array)assert.ok(Number.isFinite(n));
 const uv=m.opaque.geometry.attributes.uv.array;
 assert.ok(Math.min(...uv)>0&&Math.max(...uv)<1);
 assert.ok(m.opaque.geometry.attributes.position.count>500);
 assert.ok(staticShadowDescriptor(m.opaque).solid);
 assert.ok(m.panes.length>=10);
 for(const g of m.panes){assert.ok(g.material.transparent);assert.equal(g.material.depthWrite,false);assert.equal(staticShadowDescriptor(g),null);}
 assert.equal(m.root.children.filter(x=>x===m.opaque).length,1);
 assert.equal(t.magFilter,T.NearestFilter);
});
test('solid wall and plinth footprint fits preserved barrier and booth collision',()=>{
 const m=buildCheckpointPost(T,new T.Texture(),0,0);
 const a=m.opaque.geometry.attributes.position;
 const radius=2.4*GEO.K/.019;
 for(let i=0;i<a.count;i++)if(a.getY(i)<3.4){
   // door rain lip/frame and service box may protrude above shoulder height;
   // near-ground collision silhouette stays within legacy solid.
   if(a.getY(i)<1.1)assert.ok(Math.abs(a.getX(i))<=radius+.03&&Math.abs(a.getZ(i))<=radius+.03);
 }
 assert.equal(D.footprintHalf,radius);
 assert.equal(D.doorFacing,'+X');
});
