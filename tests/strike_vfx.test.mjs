import test from 'node:test';
import assert from 'node:assert/strict';
import {strikeOffset,strikePose,createStrikeRefraction,STRIKE_REFRACTION_GLSL} from '../src/station/strike_vfx.js';
import * as T from '../lib/three-r187/build/three.module.js';

test('a quick pressure front is short-lived, with a broader charged follow-through',()=>{
 assert.equal(strikePose(-.06,false),null);assert.equal(strikePose(.17,false),null);
 assert.equal(strikePose(.215,true),null);assert.ok(strikePose(.18,true));
 assert.equal(strikePose(0,false,true),null);assert.equal(strikePose(NaN,false),null);
 const q=strikePose(.055,false),h=strikePose(.08,true);
 assert.ok(h.width>q.width&&h.strength>q.strength);
 assert.ok(strikePose(.08,false).radiusWorld>strikePose(-.03,false).radiusWorld);
 assert.ok(strikePose(.165,false).strength<q.strength);
});
test('optical displacement is local, directional, zero at rest, and bounded',()=>{
 const lens=[.5,.5,.055,.009],arc=[1,0,.5,.21];
 assert.deepEqual(strikeOffset(0,0,lens,arc),[0,0]);
 assert.ok(Math.hypot(...strikeOffset(.055,0,lens,arc))>.005);
 for(const p of [[-.055,0],[0,.055],[.10,0],[.01,0]]){
  assert.ok(Math.hypot(...strikeOffset(...p,lens,arc))<1e-9);
 }
 for(let y=-.12;y<.12;y+=.003)for(let x=-.12;x<.12;x+=.003){
  const v=strikeOffset(x,y,lens,arc);assert.ok(v.every(Number.isFinite));assert.ok(Math.hypot(...v)<=.010);
 }
 assert.deepEqual(strikeOffset(.055,0,[.5,.5,.055,0],arc),[0,0]);
 // The shader changes sample coordinates, not the scene colour or glow.
 assert.match(STRIKE_REFRACTION_GLSL,/uv=clamp\(uv\+strikeDelta/);
 assert.doesNotMatch(STRIKE_REFRACTION_GLSL,/gl_FragColor|texture2D|vec3\(/);
});
test('Three cameras project a local pressure front, independent of viewport aspect',()=>{
 const r=createStrikeRefraction(T),p=strikePose(.05,false);
 for(const [aspect,px] of [[16/9,new T.Vector2(1/1280,1/720)],[9/16,new T.Vector2(1/720,1/1280)]]){
  const c=new T.OrthographicCamera(-15*aspect,15*aspect,15,-15,.1,400);c.position.set(22,22,22);c.lookAt(0,0,0);
  assert.ok(r.update(c,px,{x:0,y:.98,z:0,dx:1,dz:0,pose:p}));
  const v=r.uniforms.uStrikeLens.value;assert.ok(Math.abs(v.z-p.radiusWorld/30)<.00001);
  assert.ok(v.w>0&&v.w<=.014);
  const a=r.uniforms.uStrikeArc.value;assert.ok(Math.abs(Math.hypot(a.x,a.y)-1)<1e-9);
 }
 const c=new T.PerspectiveCamera(55,16/9,.1,1000);c.position.set(10,6,10);c.lookAt(0,1,0);c.updateProjectionMatrix();
 assert.ok(r.update(c,new T.Vector2(1/1280,1/720),{x:0,y:1,z:0,dx:1,dz:0,pose:p}));
 assert.equal(r.update(c,new T.Vector2(1/1280,1/720),{x:0,y:1,z:0,dx:0,dz:0,pose:p}),false);
 assert.equal(r.uniforms.uStrikeLens.value.w,0);
 r.clear();assert.equal(r.uniforms.uStrikeLens.value.w,0);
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
