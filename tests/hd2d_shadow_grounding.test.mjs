import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import {createSpriteShadows} from '../src/station/sprite_shadows.js';
import {contactShadow,contactMaskAlpha} from '../src/station/contact_shadow.js';

const map=new T.DataTexture(new Uint8Array([0,0,0,0,255,255,255,255]),2,1);
function tree(x, z, weight=0) {
  const s=new T.Sprite(new T.SpriteMaterial({map}));
  s.position.set(x,2,z);
  s.scale.set(4,6,1);
  s.userData={key:'fol_young_tree',h:6,ax:.37,c:.08,groundShadowY:1.25,groundShadowC:.02,groundShadowWeight:weight};
  return s;
}
const args={on:true, P:{x:0,z:0},strength:.10,sunShade:.25,ang:1.2,lenMul:1.1};
const active=p=>p.pool.filter(m=>m.visible);

test('source alpha cutoff independent of material opacity, even under overcast',()=>{
  const p=createSpriteShadows(T,new T.Scene());
  p.update(.016,{...args,SPR:[tree(2,3)]});
  const [m]=active(p);
  assert.ok(m.material.opacity>0 && m.material.opacity<m.material.alphaTest);
  // A real shader's source is patched: stock alpha test would discard even
  // alpha=1 at this low intensity, but encoded source cutoff permits it.
  const sh={...T.ShaderLib.basic,uniforms:{}};
  m.material.onBeforeCompile(sh);
  const cutoff=m.material.alphaTest*m.material.opacity;
  assert.match(sh.fragmentShader,/diffuseColor\.a < alphaTest \* opacity/);
  assert.ok(1*m.material.opacity>=cutoff);
  assert.ok(.0*m.material.opacity<cutoff);
  assert.ok(.05*m.material.opacity<cutoff);
  assert.match(sh.fragmentShader,/diffuseColor\.a \*= mix/);
  assert.equal(m.material.stencilWrite,true);
  assert.equal(m.material.stencilFunc,T.NotEqualStencilFunc);
  assert.equal(m.material.stencilZPass,T.ReplaceStencilOp);
  assert.equal(m.material.forceSinglePass,true);
  assert.deepEqual(m.position.toArray(),[2,1.28,3]);
  assert.deepEqual(m.userData.anchor.value.toArray(),[.37,.02]);
  assert.ok(Math.abs(m.scale.z-6*.9*1.1)<1e-10);
});

test('canopy handover does not claim stencil at almost-zero opacity; visible shadow restores',()=>{
  const a=tree(2,3,.98), b=tree(3,4,0), spr=[a,b],p=createSpriteShadows(T,new T.Scene());
  p.update(.016,{...args,SPR:spr,strength:.4});
  assert.equal(active(p).length,1);
  a.userData.groundShadowWeight=.4;
  p.update(.016,{...args,SPR:spr,strength:.4});
  assert.equal(active(p).length,2);
  assert.equal(p.pool[0].renderOrder,0);
  assert.equal(p.pool[1].renderOrder,0);
  a.visible=false;
  p.update(.016,{...args,SPR:spr,strength:.4});
  assert.equal(active(p).length,1);
  p.update(.016,{...args,SPR:spr,on:false});
  assert.equal(active(p).length,0);
  p.update(.016,{...args,SPR:spr});
  assert.equal(active(p).length,1);
});

test('map change replaces pooled casters immediately and avoids stale stencil draws',()=>{
  const p=createSpriteShadows(T,new T.Scene());
  const a=tree(1,2),b=tree(3,4);
  p.update(.016,{...args,SPR:[a]});
  assert.equal(active(p)[0].userData.caster,a);
  p.update(.016,{...args,SPR:[],extra:[b],extraMax:14});
  assert.equal(active(p).length,1);
  assert.equal(active(p)[0].userData.caster,b);
  assert.equal(active(p)[0].position.x,3);
  p.update(.016,{...args,SPR:[],extra:[]});
  assert.equal(active(p).length,0);
});

test('fixed caster pool and perspective extraMax are unchanged',()=>{
  const p=createSpriteShadows(T,new T.Scene());
  const extra=Array.from({length:300},(_,i)=>tree(i%16,Math.floor(i/16)));
  p.update(.016,{...args,SPR:[],extra,extraMax:14});
  assert.equal(p.pool.length,240);
  assert.equal(active(p).length,14);
  p.update(.3,{...args,SPR:extra,extra:null});
  assert.equal(active(p).length,240);
});

test('contact patch is a rounded footprint, not rectangular edge',t=>{
  const old=globalThis.document;
  t.after(()=>{if(old===undefined)delete globalThis.document;else globalThis.document=old;});
  let uploads=0, pixels;
  globalThis.document={createElement:()=>({getContext:()=>({
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    putImageData(im){uploads++;pixels=im.data;}
  })})};
  assert.equal(contactMaskAlpha(0,0),.92);
  assert.ok(contactMaskAlpha(.7,0)>contactMaskAlpha(.7,.7));
  assert.equal(contactMaskAlpha(1,0),0);
  assert.equal(contactMaskAlpha(.9,.9),0);
  const g=new T.Group();
  const a=contactShadow(T,g,{k:'briefing_table',x:1,z:2,solid:[2.7,1.6]},{W:4});
  const b=contactShadow(T,g,{k:'office_chair',x:3,z:4},{W:2});
  assert.equal(uploads,1);
  assert.equal(g.children.length,2);
  assert.equal(a.geometry,b.geometry);
  assert.equal(a.material.map,b.material.map);
  assert.equal(a.material.depthWrite,false);
  assert.equal(a.material.depthTest,true);
  assert.equal(a.material.fog,false);
  assert.deepEqual(a.position.toArray(),[1,.02,2]);
  assert.deepEqual(a.scale.toArray(),[2.7*2.6,1.6*2.6,1]);
  assert.ok(a.material.opacity>b.material.opacity);
  assert.equal(pixels[3],0);
  assert.ok(pixels[(32*64+32)*4+3]>200);
  assert.equal(contactShadow(T,g,{k:'paper_stack',x:3,z:4,top:true},{W:2}),null);
  assert.equal(contactShadow(T,g,{k:'window_back',x:3,z:4,layer:'wall'},{W:2}),null);
  assert.equal(g.children.length,2);
});
