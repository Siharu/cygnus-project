import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../lib/three-r187/build/three.module.js';
import {isoRotation} from '../src/station/tide/native.js';
import {createLegacyCardRelief} from '../src/env/legacy_card_relief.js';

const near=(a,b,eps=2e-6)=>assert.ok(Math.abs(a-b)<eps,`${a} != ${b}`);
const eye=new T.Vector3(1,1,1).normalize(),UP=new T.Vector3(0,1,0);
function matrix(w,h,H,c,mirror=false){
 const obj=new T.Object3D();obj.quaternion.copy(isoRotation(T));
 obj.scale.set(w/h*H*(mirror?-1:1),H,H);
 obj.position.addScaledVector(eye,c*H*Math.SQRT2);
 obj.translateY((.5-c)*H);obj.updateMatrix();
 return obj.matrix;
}

test('projection preserves source base and apex exactly; volume reconstructs true world height',()=>{
 const W=180,H=213,c=.06,part={kind:'prism',x:87,y:191,w:24,h:151,lean:-.14};
 const g=createLegacyCardRelief(T,[part],W,H,c),p=g.attributes.position;
 assert.ok(g&&g.boundingSphere.radius>0);
 // Bottom cap follows the six base vertices; final vertex is exact apex.
 const base=new T.Vector3().fromBufferAttribute(p,6),top=new T.Vector3().fromBufferAttribute(p,p.count-1);
 near(base.x,part.x/W-.5);near(base.y,.5-part.y/H);
 near(top.x,(part.x+part.lean*part.h)/W-.5);near(top.y,.5-(part.y-part.h)/H);
 const scale=12,m=matrix(W,H,scale,c);
 base.applyMatrix4(m);top.applyMatrix4(m);
 near(base.y,0);near(top.y,scale*part.h/H/Math.sqrt(2/3));
 const points=[];for(let i=0;i<6;i++)points.push(new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(m));
 const front=new T.Vector3(1,0,1).normalize(),depth=points.map(v=>v.dot(front));
 assert.ok(Math.max(...depth)-Math.min(...depth)>.6,'caster has actual depth rather than a flat plane');
 for(const v of points)near(v.y,0);
});

test('cairn components above overlapping lower tops are stacked instead of distant ground casters',()=>{
 const p=[{kind:'basalt',x:94,y:220,w:80,h:105,lean:.02},{kind:'basalt',x:94,y:117,w:56,h:41,lean:-.02}];
 const g=createLegacyCardRelief(T,p,180,252,.08),m=matrix(180,252,12,.08),a=g.attributes.position;
 // Basalt = six base + center + two six-vertex rings + crown center.
 const stride=20,v=new T.Vector3().fromBufferAttribute(a,stride+6).applyMatrix4(m);
 assert.ok(v.y>4&&v.y<7,'upper piece anchored on elevated underlying solid');
});

test('bounded solid count, finite mirrored bounds, and no false sphere-frustum negatives',()=>{
 const main=[{kind:'basalt',x:95,y:200,w:47,h:180,lean:.22},{kind:'prism',x:62,y:196,w:22,h:104,lean:-.21}];
 for(let i=0;i<40;i++)main.push({kind:'basalt',x:30+i*3,y:200,w:12,h:12,lean:.06});
 const g=createLegacyCardRelief(T,main,180,220,.08);
 assert.ok(g.userData.sourceParts<=20);assert.ok(g.index.count<20*130);
 assert.ok(g.attributes.position.array.every(Number.isFinite));
 const camera=new T.OrthographicCamera(-3,3,3,-3,.1,100);
 camera.position.set(8,10,12);camera.lookAt(0,2,0);camera.updateMatrixWorld();
 const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
 for(const mirror of [false,true]){
  const m=matrix(180,220,12,.08,mirror),s=g.boundingSphere.clone().applyMatrix4(m),v=new T.Vector3();
  let any=false;
  for(let i=0;i<g.attributes.position.count;i++){
   v.fromBufferAttribute(g.attributes.position,i).applyMatrix4(m);
   assert.ok(v.distanceTo(s.center)<=s.radius+1e-5);
   any||=frustum.containsPoint(v);
  }
  if(any)assert.ok(frustum.intersectsSphere(s));
 }
});

test('reject malformed geometry and decorative-only stone fans gracefully',()=>{
 assert.equal(createLegacyCardRelief(T,[{kind:'basalt',x:0,y:0,w:3,h:2}],180,220),null);
 assert.equal(createLegacyCardRelief(T,[{kind:'basalt',x:70,y:190,w:8,h:7}],180,220),null);
 assert.equal(createLegacyCardRelief(T,[{kind:'prism',x:10,y:190,w:8,h:80,lean:NaN}],180,220),null);
 assert.equal(createLegacyCardRelief(T,[],0,220),null);
});
