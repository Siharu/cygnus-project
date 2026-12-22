import test from 'node:test';
import assert from 'node:assert/strict';
import {strikePixels,strikePose,createStrikeTextures,STRIKE_FRAMES,STRIKE_SIZE} from '../src/station/strike_vfx.js';
import * as T from '../lib/three-r187/build/three.module.js';
const stats=(p)=>{let count=0,alpha=0,bright=0,opaque=0;for(let i=0;i<p.length;i+=4){if(!p[i+3])continue;count++;alpha+=p[i+3];bright=Math.max(bright,p[i],p[i+1],p[i+2]);if(p[i+3]===255)opaque++;}return{count,alpha,bright,opaque};};
test('strike frames are deterministic textured arcs, without full white or opaque pixels',()=>{
 for(const heavy of [false,true])for(let f=0;f<STRIKE_FRAMES;f++){
  const p=strikePixels(heavy,f),st=stats(p);
  assert.equal(p.length,STRIKE_SIZE**2*4);assert.deepEqual(p,strikePixels(heavy,f));
  assert.ok(st.count>65&&st.count<1800,JSON.stringify(st));
  assert.ok(st.bright<215&&st.opaque===0);
  assert.ok(new Set(p.filter((_,i)=>i%4===3&&p[i]>0)).size>10);
 }
});
test('charged motion has a broader wake and final frames dissolve',()=>{
 const quick=stats(strikePixels(false,3)),heavy=stats(strikePixels(true,3));
 assert.ok(heavy.count>quick.count*1.2);
 assert.ok(stats(strikePixels(true,5)).alpha<heavy.alpha);
 assert.notDeepEqual(strikePixels(false,1),strikePixels(false,4));
});
test('window remains finite, heavy gets a brief follow-through and reduced effects lower opacity',()=>{
 assert.equal(strikePose(-.13,false),null);assert.equal(strikePose(.15,false),null);
 assert.equal(strikePose(.19,true),null);assert.ok(strikePose(.16,true));
 const q=strikePose(0,false),h=strikePose(0,true),r=strikePose(0,false,true);
 assert.ok(q.opacity>r.opacity&&h.scale>q.scale);assert.ok(r.opacity<=.3);
 assert.equal(strikePose(NaN,false),null);
});
test('actual Three.js uses bounded preallocated atlas frames and noninterpolated sampling',()=>{
 const t=createStrikeTextures(T);
 assert.equal(t.length,2);assert.equal(t[0].length,STRIKE_FRAMES);
 for(const tex of t.flat()){
  assert.equal(tex.image.width,STRIKE_SIZE);assert.equal(tex.image.height,STRIKE_SIZE);
  assert.equal(tex.magFilter,T.NearestFilter);assert.equal(tex.minFilter,T.NearestFilter);
  assert.equal(tex.colorSpace,T.SRGBColorSpace);assert.equal(tex.generateMipmaps,false);
  tex.dispose();
 }
});

import {combatFX} from '../src/station/combat_fx.js';
test('Husk rake and snap use differentiated bounded depth-tested cosmetic sprites',()=>{
 const saved=globalThis.document;
 globalThis.document={createElement(){const pixels=[];return {pixels,getContext(){return {globalAlpha:1,fillStyle:'',fillRect(x,y){pixels.push([x,y,this.globalAlpha,this.fillStyle]);}}}}}};
 try{
  const scene=new T.Scene(),fx=combatFX(T,scene),a={x:10,z:20,hx:1,hz:0};
  fx.rake(a,0);
  assert.equal(scene.children.length,3);
  let rake=scene.children[0];assert.equal(rake.material.fog,true);assert.equal(rake.material.depthWrite,false);
  assert.equal(rake.material.blending,T.NormalBlending);
  assert.ok(rake.scale.y/rake.scale.x>.3);
  const clawMap=rake.material.map;
  fx.snap(a,0);assert.equal(scene.children.length,11);
  assert.notEqual(scene.children[3].material.map,clawMap);
  assert.ok(scene.children[3].scale.y/scene.children[3].scale.x<.3);
  for(let i=0;i<10;i++){fx.rake(a,0);fx.snap(a,0);}
  assert.equal(scene.children.length,48);
  fx.update(.5,true);assert.ok(scene.children.every(p=>!p.visible));
  fx.rake(a,0);fx.update(.01,false);assert.ok(scene.children.every(p=>!p.visible));
 }finally{globalThis.document=saved}
});
