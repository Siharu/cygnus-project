import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import { cloudProjectUV } from '../src/env/cloud_field.js';
import { createLightSystem, highDayShaftWeight, skyCloudGap, computeKeyLightState } from '../src/env/light.js';

function frame({sunY=.6,body='sun',coverage=.6,tier=1}={}) {
  const dir={x:0,y:sunY,z:-Math.sqrt(1-sunY*sunY)};
  const [u,v]=cloudProjectUV(dir.x,dir.y,dir.z);
  return {sun:{dir},key:{body,dir,shadowStrength:1,intensity:1}, quality:{tier},
    cloud:{coverage,offsetX:0,offsetZ:0,density:(x,z)=>Math.hypot(x-u,z-v)>.14?.95:0},wx:{mist:0,rain:0}};
}

test('daytime source gap follows sun cloud coordinates, never clear, uniform or fully covered',()=>{
  const env=frame();
  assert.equal(skyCloudGap(env),1);
  assert.equal(highDayShaftWeight(env),1);
  for(const coverage of [.1,.98]){
    env.cloud.coverage=coverage;assert.equal(skyCloudGap(env),0);
  }
  env.cloud.coverage=.6;
  for(const density of [0,.5,1]){env.cloud.density=()=>density;assert.equal(skyCloudGap(env),0);}
  assert.equal(highDayShaftWeight(frame({body:'moon',sunY:.8})),0);
  assert.equal(highDayShaftWeight(frame({sunY:.15})),0);
});

function uniforms(){
  return {ck:{value:0},uPer:{value:0},uBeam:{value:new T.Vector4()},uDay:{value:1},
    uIV:{value:new T.Matrix4()},uCP:{value:new T.Vector3()},uHasDepth:{value:true},
    g0:{value:new T.Vector2()},gx:{value:new T.Vector2()},gy:{value:new T.Vector2()}};
}

test('day sun post rays require true sun opening and obey quality; no fake ortho vanishing point',()=>{
  const system=createLightSystem(), pu=uniforms(), cam=new T.PerspectiveCamera(58,1.78,.1,400);
  const env=frame();cam.lookAt(0,.6,-.8);
  function update(e,quality=1){
    system.updateLights(.016,0,{env:e,outd:true,map:4});
    system.updatePostCloud({env:e,pu,cam,outd:true,view:1,map:4,shaftQuality:quality});
    return pu.uBeam.value.z;
  }
  assert.ok(update(env)>0,'true broken cloud opening emits a shaft');
  assert.equal(update(env,0),0,'reduced effects disables day ray');
  assert.equal(update(frame({tier:0})),0,'lowest quality skips screen ray');
  assert.equal(update(frame({coverage:.1})),0,'clear sky');
  const flat=frame();flat.cloud.density=()=>0;assert.equal(update(flat),0,'uniform cloud field');
  assert.ok(update(frame({sunY:.15}),0)>0,'low sun keeps legacy behavior');
  const ortho=new T.OrthographicCamera(-20,20,15,-15,.1,400);
  ortho.position.set(22,22,22);ortho.lookAt(0,0,0);
  system.updateLights(.016,0,{env,outd:true,map:0});
  system.updatePostCloud({env,pu,cam:ortho,outd:true,view:0,map:0,cdir:new T.Vector3(),cpt:new T.Vector3()});
  assert.equal(pu.uBeam.value.z,0);
});

test('high-day moving cloud shade gains contrast, not overcast, night or rain',()=>{
  const strength=env=>computeKeyLightState(env,{outd:true}).cloudShadowStrength;
  assert.ok(strength(frame())>strength(frame({sunY:.15})));
  assert.equal(strength(frame({coverage:0})),0);
  assert.ok(strength(frame({coverage:.1}))>0,'sparse visible cumulus can cast shade');
  assert.ok(strength(frame({coverage:.1}))<strength(frame({coverage:.62})));
  assert.equal(strength(frame({coverage:.98})),0);
  assert.equal(strength(frame({coverage:.88})),strength(frame({coverage:.88,sunY:.15})),
    'heavy overcast keeps previously authored shadow envelope');
  assert.equal(strength(frame({body:'moon'})),.26);
  const mist=frame();mist.wx.mist=1;
  assert.ok(strength(mist)<strength(frame())*.35);
  const rain=frame();rain.wx.rain=1;
  assert.ok(strength(rain)<strength(frame())*.3);
});

test('world-space day shafts have finite stable energy, no arbitrary pulse, and are off under uniform cover',()=>{
  const system=createLightSystem(), env=frame({sunY:1});
  env.cloud.density=u=>Math.abs(u)>.2?.95:0;
  const cam=new T.OrthographicCamera(-20,20,15,-15,.1,400);
  cam.position.set(22,22,22);cam.lookAt(0,0,0);cam.updateMatrixWorld();
  const shafts=Array.from({length:12},()=>({s:new T.Sprite(new T.SpriteMaterial()),b:.09,ph:0}));
  function update(t,shaftQuality=1,geometrySun=0){
    system.updateLights(.016,t,{env,outd:true,map:0});
    system.updateShafts(.016,t,{env,outd:true,view:0,map:0,cam,pv:null,P:{x:0,z:0},
      zn:null,SHAFT:shafts,NATM:shafts.length,cdir:new T.Vector3(),shaftQuality,geometrySun});
    return shafts.reduce((v,q)=>v+q.s.material.opacity,0);
  }
  const first=update(0);
  assert.ok(first>0&&first<=.63+1e-7);
  assert.ok(Math.abs(update(3)-first)<1e-7,'day light follows moving cloud, not a sine pulse');
  assert.equal(update(3,0),0);
  assert.equal(update(3,1,1),0,'world geometry replaces legacy daytime beam sprites');
  env.cloud.density=()=>.5;assert.equal(update(4),0);
  env.cloud.coverage=.1;assert.equal(update(4),0);
  env.cloud.coverage=.98;assert.equal(update(4),0);
});

test('new source-lit surfaces retain physical cloud shade but do not duplicate legacy sun beams',()=>{
 const system=createLightSystem(),env=frame({sunY:.32}),pu={...uniforms(),uNativeLighting:{value:0}};
 const cam=new T.PerspectiveCamera(58,1.78,.1,400);
 cam.lookAt(0,.32,-Math.sqrt(1-.32*.32));
 system.updateLights(.016,0,{env,outd:true,map:10});
 system.updatePostCloud({env,pu,cam,outd:true,view:1,map:10,surfaceOwned:true});
 assert.equal(pu.uNativeLighting.value,1);
 assert.equal(pu.uBeam.value.z,0);
 assert.ok(pu.ck.value>0);
 const shafts=Array.from({length:12},()=>({s:new T.Sprite(new T.SpriteMaterial({opacity:.3})),b:.09,ph:0}));
 system.updateShafts(.016,0,{env,outd:true,view:1,map:10,cam,pv:cam,P:{x:0,z:0},
  SHAFT:shafts,NATM:shafts.length,cdir:new T.Vector3(),surfaceOwned:true});
 assert.ok(shafts.every(q=>!q.s.visible&&q.s.material.opacity===0));
});
