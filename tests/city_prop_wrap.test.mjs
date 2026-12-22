import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import {createCityPropWraps,WRAPPED_CITY_PROPS,quadPoint,wrappedPropRadius} from '../src/station/city_prop_wrap.js';
import {CAT} from '../src/station/city_catalog.js';
import {HEIGHT,SOLID} from '../src/station/city_layout.js';

test('source face rectification preserves corners and interpolates interior',()=>{
 const q=[[1,2],[5,2],[5,6],[1,6]];
 assert.deepEqual(quadPoint(q,0,0),q[0]);
 assert.deepEqual(quadPoint(q,1,1),q[2]);
 assert.deepEqual(quadPoint(q,.5,.5),[3,4]);
});
test('wrapped street props have actual ground contact, stay in collision envelope, and share geometry',()=>{
 const old=globalThis.document;
 globalThis.document={createElement(){
  const cv={width:1,height:1};const g={drawImage(){},getImageData(x,y,w,h){return {data:new Uint8ClampedArray(w*h*4).fill(255)}},createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)}},putImageData(){}};
  cv.getContext=()=>g;return cv;
 }};
 try {
  const raw=Object.fromEntries([...WRAPPED_CITY_PROPS].map(k=>[k,{width:CAT[k].w,height:CAT[k].h}]));
  const make=createCityPropWraps(T,raw);
  for(const k of ['p63','p66','p71']){
   const m=CAT[k],unit=HEIGHT[k]/m.h,w=m.W*unit,h=m.H*unit,r=wrappedPropRadius(k,w,SOLID[k]*w);
   const g=make(k,w,h,r),g2=make(k,w,h,r), bounds=new T.Box3().setFromObject(g);
   assert.ok(g.isGroup && g.children.every(o=>o.isMesh));
   assert.ok(Math.abs(bounds.min.y)<1e-5, k+' grounded');
   assert.ok(bounds.max.y>h*.5 && bounds.max.y<h,k+' height');
   const extent=Math.hypot(Math.max(Math.abs(bounds.min.x),Math.abs(bounds.max.x)),Math.max(Math.abs(bounds.min.z),Math.abs(bounds.max.z)));
   assert.ok(extent<=r+1e-5,k+' collision envelope');
   assert.equal(g.children[0].geometry,g2.children[0].geometry);
   assert.notEqual(g,g2);
   assert.equal(g.userData.cityPropWrap,k);
  }
  assert.equal(make('p46',2,2),null);
  assert.equal(createCityPropWraps(T,{})('p71',2,2),null);
 } finally {globalThis.document=old;}
});
