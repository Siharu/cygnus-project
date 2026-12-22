import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../lib/three-r187/build/three.module.js';
import {phaseTarget,phaseOffset,phaseShade,phaseMaterial} from '../src/station/ghuul.js';

test('Ghuul mirage is coherent, bounded in source pixels, and pinned to its foot contact',()=>{
 let strongest=0;
 for(let t=0;t<4;t+=.075){
  const amount=phaseTarget(t,true,true);
  assert.ok(amount>phaseTarget(t,false,true));
  for(let x=0;x<=1;x+=.1)for(let y=0;y<=1;y+=.05){
   const uv=phaseOffset(x,y,t,amount);
   assert.ok(Math.abs(uv[0])*96<=3.35&&Math.abs(uv[1])*112<=1.35);
   if(y<.08){assert.equal(uv[0],0);assert.equal(uv[1],0);assert.equal(phaseShade(x,y,t,amount),1);}
   const next=phaseOffset(x,y,t+1/60,amount);
   assert.ok(Math.abs(next[0]-uv[0])*96<.15);
   assert.ok(Math.abs(next[1]-uv[1])*112<.07);
   const shade=phaseShade(x,y,t,amount);
   assert.ok(shade>=.88&&shade<=1);
   strongest=Math.max(strongest,Math.abs(uv[0])*96);
  }
 }
 assert.ok(strongest>2,'walking distortion is visible at the native pixel grid');
 assert.deepEqual(phaseOffset(.3,.6,1,0),[0,0]);
 assert.equal(phaseShade(.3,.6,1,0),1);
 assert.equal(phaseTarget(1,true,false),0);
});

test('actual r187 Lambert shader displaces diffuse and emissive art consistently without tearing or RGB ghosts',()=>{
 const mat=new T.MeshLambertMaterial({map:new T.Texture(),emissiveMap:new T.Texture(),alphaTest:.45,depthWrite:true});
 const update=phaseMaterial(mat);
 const shader={vertexShader:T.ShaderLib.lambert.vertexShader,fragmentShader:T.ShaderLib.lambert.fragmentShader,uniforms:{}};
 mat.onBeforeCompile(shader);
 assert.match(shader.fragmentShader,/vec2 uvPhase=vMapUv/);
 assert.match(shader.fragmentShader,/uvPhase=ghuulPhaseUv\(uvPhase\)/);
 assert.match(shader.fragmentShader,/vec2 emissionPhase=vEmissiveMapUv/);
 assert.match(shader.fragmentShader,/emissionPhase=ghuulPhaseUv\(emissionPhase\)/);
 assert.match(shader.fragmentShader,/diffuseColor\*=sampledDiffuseColor/);
 assert.match(shader.fragmentShader,/totalEmissiveRadiance\*=emissiveColor.rgb/);
 assert.match(shader.fragmentShader,/#include <alphatest_fragment>/);
 assert.doesNotMatch(shader.fragmentShader,/vec4 red=|vec4 cyan=|float band=|diffuseColor\.a=0|phaseTick\*14\.1/);
 assert.equal(mat.alphaTest,.45);assert.equal(mat.depthWrite,true);assert.equal(mat.transparent,false);
 assert.equal(shader.uniforms.phaseAmount.value,0);
 update(0,false,true);
 const idle=shader.uniforms.phaseAmount.value;
 assert.ok(idle>0&&idle<.4);
 update(.016,true,true);
 assert.ok(shader.uniforms.phaseAmount.value>idle&&shader.uniforms.phaseAmount.value<.45);
 for(let t=.032;t<1.2;t+=.016)update(t,true,true);
 assert.ok(shader.uniforms.phaseAmount.value>.7);
 update(1.201,true,false);
 assert.equal(shader.uniforms.phaseAmount.value,0);
 assert.equal(shader.uniforms.phaseTick.value,1.201);
});

import {createGhuulRefraction,ghuulAirOffset,ghuulDepthTransmission,GHUUL_REFRACTION_GLSL} from '../src/station/ghuul.js';

test('Ghuul atmospheric refraction is a bounded continuous ellipse and protects actor/foreground depth',()=>{
 const field=[.5,.5,.04,.08],air=[1.2,1.65/1920,.957/1080,.6];
 assert.deepEqual(ghuulAirOffset(.5,.5,field,air),[0,0]);
 assert.deepEqual(ghuulAirOffset(.55,.5,field,air),[0,0]);
 assert.deepEqual(ghuulAirOffset(.5,.6,field,air),[0,0]);
 assert.deepEqual(ghuulAirOffset(.53,.5,field,[1,0,0,.6]),[0,0]);
 assert.deepEqual(ghuulAirOffset(.53,.5,field,air,.5,1),[0,0]);
 assert.deepEqual(ghuulAirOffset(.53,.5,field,air,1,.6),[0,0]);
 assert.equal(ghuulDepthTransmission(.6,.6),0);
 assert.equal(ghuulDepthTransmission(.61,.6),1);
 let largest=0;
 for(let t=0;t<3;t+=.12)for(let qx=-1.1;qx<=1.1;qx+=.05)for(let qy=-1.1;qy<=1.1;qy+=.05){
  const x=field[0]+qx*field[2],y=field[1]+qy*field[3],a=[t,...air.slice(1)];
  const d=ghuulAirOffset(x,y,field,a),next=ghuulAirOffset(x,y,field,[t+1/60,...air.slice(1)]);
  assert.ok(Math.abs(d[0])*1920<=1.65&&Math.abs(d[1])*1080<=.957);
  assert.ok(Math.abs(next[0]-d[0])*1920<.06&&Math.abs(next[1]-d[1])*1080<.04);
  if(Math.hypot(qx,qy)>1.00001)assert.deepEqual(d,[0,0]);
  largest=Math.max(largest,Math.abs(d[0])*1920);
 }
 assert.ok(largest>1.2,'noticeable but restrained background refraction');
 assert.match(GHUUL_REFRACTION_GLSL,/texture2D\(uReceiverDepth,u\)/);
 assert.match(GHUUL_REFRACTION_GLSL,/ghuulTargetDepth/);
 assert.match(GHUUL_REFRACTION_GLSL,/uGhuulAir\.y>0\.&&uHasDepth/);
 assert.match(GHUUL_REFRACTION_GLSL,/if\(dot\(ghuulDelta,ghuulDelta\)>0\.\)uv=clamp/);
 assert.doesNotMatch(GHUUL_REFRACTION_GLSL,/uStrike|wrong|splitOffset|gl_FragColor/);
});

test('projection follows the native visible blackout actor in orthographic and perspective cameras, clears immediately otherwise',()=>{
 const px=new T.Vector2(1/1280,1/720);
 const actor={kind:'ghuul_specimen_b',w:2.5,h:2.92,mesh:{visible:true,position:new T.Vector3(0,1.46,0)}};
 const cams=[new T.OrthographicCamera(-14,14,8,-8,.1,180),new T.PerspectiveCamera(55,1280/720,.1,180)];
 for(const cam of cams){
  cam.position.set(0,10,20);cam.lookAt(actor.mesh.position);cam.updateProjectionMatrix();
  const f=createGhuulRefraction(T);
  assert.equal(f.update(cam,px,{actor,time:3,enabled:true}),true);
  const field=f.uniforms.uGhuulField.value,air=f.uniforms.uGhuulAir.value;
  assert.ok(Math.abs(field.x-.5)<.00001&&Math.abs(field.y-.5)<.00001);
  assert.ok(field.z>0&&field.w>0&&field.z<.15&&field.w<.21);
  assert.ok(air.y>0&&air.y/px.x<=1.65&&air.z/px.y<=.957);assert.equal(air.x,3);
  assert.ok(air.w>0&&air.w<1);
  actor.mesh.position.x=2;
  assert.equal(f.update(cam,px,{actor,time:3.1}),true);assert.ok(field.x>.5);
  actor.mesh.position.x=0;
  assert.equal(f.update(cam,px,{actor,enabled:false}),false);assert.equal(air.y,0);assert.equal(air.z,0);
  actor.mesh.visible=false;assert.equal(f.update(cam,px,{actor}),false);actor.mesh.visible=true;
  actor.departed=true;assert.equal(f.update(cam,px,{actor}),false);actor.departed=false;
  assert.equal(f.update(cam,px,{actor:null}),false);
  assert.equal(f.update(cam,px,{actor:{...actor,kind:'skoth'}}),false);
  actor.mesh.position.x=200;assert.equal(f.update(cam,px,{actor}),false);actor.mesh.position.x=0;
  assert.equal(f.update(cam,px,{actor}),true);f.clear();assert.equal(air.y,0);
 }
});
