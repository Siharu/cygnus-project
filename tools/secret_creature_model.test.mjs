import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../lib/three-r187/build/three.module.js';
import {createSecretCreature} from '../src/station/secret_creature_model.js';
const positions=new Set(['idle','drop','land','windup','strike','recover','charge','feint','stagger','death']);
test('original articulated organism owns bounded geo and pixel mapped surfaces',()=>{
 const c=createSecretCreature(T);let triangles=0,meshes=0;
 c.group.traverse(m=>{if(!m.isMesh)return;meshes++;triangles+=m.geometry.index.count/3;
  assert(m.castShadow);assert(m.receiveShadow);
  for(const a of ['position','color','uv','normal'])assert(m.geometry.attributes[a]?.count>0);
  assert([...m.geometry.attributes.position.array].every(Number.isFinite));
  if(m.material.map){assert.equal(m.material.map.magFilter,T.NearestFilter);assert.equal(m.material.map.image.width,64);assert.equal(m.material.map.colorSpace,T.NoColorSpace);assert.equal(m.material.emissiveMap,m.material.map);assert.ok(m.material.emissiveIntensity>=.24&&m.material.emissiveIntensity<=.52);assert.ok(Math.abs(m.material.emissive.r-m.material.emissive.b)<.1);}
 });
 assert(meshes>=40&&meshes<=120);assert(triangles<18000);c.dispose();
});
test('phase forms differ and are grounded in resting pose',()=>{
 const c=createSecretCreature(T);
 const b1=new T.Box3().setFromObject(c.group,true);
 c.update({phase:2,time:1.2});
 const rib2=c.group.getObjectByName('Curved cartilage rib').parent.rotation.y;
 assert(Math.abs(rib2)>.55);
 c.update({phase:3,time:1.2});
 const b3=new T.Box3().setFromObject(c.group,true);
 assert(b3.max.y>b1.max.y+1.2);assert(b1.min.y>-.12);assert(b3.min.y>-.12);c.dispose();
});
test('every combat pose remains finite and phase changes never allocate geometry',()=>{
 const c=createSecretCreature(T),ids=[];
 c.group.traverse(m=>{if(m.isMesh)ids.push(m.geometry.id)});
 for(let phase=1;phase<=3;phase++)for(const action of positions)for(let i=0;i<=10;i++){
  const s={x:20,y:action==='drop'?1:0,z:-5,heading:PI/3,phase,action,progress:i/10,time:i*.4,moving:true,attackType:'sweep',side:-1};
  c.update(s);
  const bb=new T.Box3().setFromObject(c.group,true);
  assert([...bb.min,...bb.max].every(Number.isFinite));assert(bb.max.y-bb.min.y<9);
  assert.equal(c.group.position.x,20);assert.equal(c.group.position.z,-5);assert.equal(c.group.rotation.y,PI/3);
 }
 const after=[];c.group.traverse(m=>{if(m.isMesh)after.push(m.geometry.id)});assert.deepEqual(after,ids);
 c.dispose();
});
const PI=Math.PI;
test('dispose once clears group and all resources; update after disposal safe',()=>{
 const c=createSecretCreature(T),scene=new T.Scene(),geometries=new Set(),materials=new Set(),maps=new Set();
 scene.add(c.group);c.group.traverse(m=>{if(m.isMesh){geometries.add(m.geometry);materials.add(m.material);if(m.material.map)maps.add(m.material.map)}});
 let n=0;for(const r of [...geometries,...materials,...maps])r.addEventListener('dispose',()=>n++);
 c.dispose();c.dispose();c.update();assert.equal(c.group.parent,null);assert.equal(c.group.children.length,0);assert.equal(n,geometries.size+materials.size+maps.size);
});
test('phase transitions ease aperture and body height from previous morphology',()=>{
 const c=createSecretCreature(T);const measure=()=>new T.Box3().setFromObject(c.group,true).max.y;
 c.update({phase:2,time:2});const y0=measure();
 c.update({phase:3,transition:true,progress:0,time:2});assert(Math.abs(y0-measure())<.01);
 c.update({phase:3,transition:true,progress:.5,time:2});const ym=measure();
 c.update({phase:3,transition:true,progress:1,time:2});const y1=measure();
 assert(y0<ym&&ym<y1);assert(y1-y0>1.1);c.dispose();
});
test('phase-two aperture opens continuously, final morphology grows six independent limbs',()=>{
 const c=createSecretCreature(T),rib=c.group.getObjectByName('Curved cartilage rib').parent;
 c.update({phase:1,time:1});const closed=rib.rotation.y;
 c.update({phase:2,transition:true,progress:0,time:1});assert.ok(Math.abs(rib.rotation.y-closed)<.0001);
 c.update({phase:2,transition:true,progress:.5,time:1});const middle=rib.rotation.y;
 c.update({phase:2,transition:true,progress:1,time:1});assert.ok(Math.abs(closed)<Math.abs(middle)&&Math.abs(middle)<Math.abs(rib.rotation.y));
 const limbs=[];c.group.traverse(o=>{if(o.name.startsWith('Crown distal hook'))limbs.push(o);});assert.equal(limbs.length,6);assert.ok(limbs.every(o=>!o.visible));
 c.update({phase:3,transition:true,progress:0,time:1});assert.ok(limbs.every(o=>!o.visible));
 c.update({phase:3,transition:true,progress:.5,time:1});assert.ok(limbs.every(o=>o.visible));
 c.update({phase:3,progress:1,time:1});const a=limbs.map(o=>o.position.clone());const sources=c.bloodSources();assert.equal(sources.length,9);
 const body=new T.Vector3();c.group.getWorldPosition(body);assert.ok(sources.every(p=>p.distanceTo(body)<10&&p.y>0));
 c.update({phase:3,progress:1,time:1.3});assert.ok(limbs.every((o,i)=>o.position.distanceTo(a[i])>.001));
 c.update({phase:3,time:2,reducedMotion:true});const b=limbs.map(o=>o.position.clone());
 c.update({phase:3,time:3,reducedMotion:true});assert.ok(limbs.every((o,i)=>o.position.distanceTo(b[i])<.0001));c.dispose();
});

test('committed claw crosses locked facing across a continuous tell/strike/recovery; ring and lunge have distinct silhouettes',()=>{
 const c=createSecretCreature(T),hands=[];
 c.group.traverse(o=>{if(o.name==='Asymmetric hand')hands.push(o);});
 assert.equal(hands.length,2);
 const cfg={phase:1,attackType:'sweep',attackRadius:4.85,attackHalfAngle:1.27,side:1,heading:0,moving:false,reducedMotion:true};
 const snap=(action,progress,attackType='sweep')=>{c.update({...cfg,action,progress,attackType});return hands[1].position.clone();};
 const tell=snap('windup',1),start=snap('strike',0),mid=snap('strike',.5),end=snap('strike',1),recover=snap('recover',0),done=snap('recover',1);
 assert.ok(tell.x>2&&end.x< -2,'hand crosses body rather than bobbing in one place');
 assert.ok(mid.z>3,'sweep traces forward arc');
 assert.ok(tell.distanceTo(start)<1.2&&end.distanceTo(recover)<1.2,'no teleport at attack boundaries');
 assert.ok(done.x>1);
 const r=snap('windup',1,'root-ring'),l=snap('strike',1,'lunge');
 assert.ok(r.y>3&&l.z>2.5,'ring rears up, lunge drives forelimbs forward');
 c.dispose();
});
