import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import {CREATURE_SHADOW_BUDGET,shadowLightDirection,shadowProjectPoint,projectShadowCapsules,shadowCapsuleBounds,rasterShadowUnion,createSecretCreatureShadow} from '../src/station/secret_creature_shadow.js';

const body={from:{x:10,y:3,z:10},to:{x:10,y:5,z:10},radius:1};
test('light direction is normalized and silhouette projects physically away from it',()=>{
 assert.equal(shadowLightDirection({x:0,y:-1,z:1}),null);
 const floor=()=>0,p={x:10,y:4,z:10};
 const a=shadowProjectPoint(p,{x:1,y:1,z:0},floor),b=shadowProjectPoint(p,{x:-1,y:1,z:0},floor);
 assert.ok(Math.abs(a.x-6)<.02&&Math.abs(b.x-14)<.02);
 assert.ok(Math.abs(a.z-10)<.01&&Math.abs(b.z-10)<.01);
 const top=shadowProjectPoint(p,{x:0,y:1,z:0},floor);
 assert.ok(Math.abs(top.x-10)<.001&&Math.abs(top.z-10)<.001);
 assert.equal(shadowProjectPoint(p,{x:1,y:0,z:0},floor),null);
 const capped=shadowProjectPoint(p,{x:1,y:.04,z:0},floor,8);
 assert.ok(capped.limited&&Math.abs(capped.x-2)<.02);
});
test('ray solver takes first actual terrain intersection, including raised/lowered ground',()=>{
 const p={x:0,y:3,z:0},d={x:1,y:1,z:0};
 const slope=x=>-.25*x;
 const a=shadowProjectPoint(p,d,slope);
 // At x=-t/sqrt(2), surface rises 0.25t/sqrt(2). Root x is -2.4.
 assert.ok(Math.abs(a.x+2.4)<.02);
 const hole=(x,z)=>x<0?-.4:0,b=shadowProjectPoint(p,d,hole);
 assert.ok(Math.abs(b.x+3.4)<.02);
 const grounded=shadowProjectPoint({x:3,y:0,z:5},d,()=>0);
 assert.deepEqual(grounded,{x:3,z:5,height:0,limited:false});
});
test('capsule overlaps use max union instead of accumulating opacity; low tier bounded',()=>{
 const d={x:1,y:1,z:0},floor=()=>0;
 const c=projectShadowCapsules([body],d,floor),r=shadowCapsuleBounds(c);
 const one=rasterShadowUnion(c,r,64),dup=rasterShadowUnion([...c,...c],r,64);
 assert.deepEqual(one,dup);
 assert.ok(one.some((v,i)=>i%4===3&&v>120));
 for(let i=0;i<64;i++){
  assert.equal(one[i*4+3],0);assert.equal(one[((63*64)+i)*4+3],0);
  assert.equal(one[(i*64)*4+3],0);assert.equal(one[(i*64+63)*4+3],0);
 }
 for(const q of [0,1,2]){
  const p=projectShadowCapsules(Array.from({length:50},()=>body),d,floor,{quality:q});
  assert.equal(p.length,CREATURE_SHADOW_BUDGET.sources[q]);
 }
});
function fixture(){
 const g=new T.BufferGeometry(),verts=[],idx=[],cols=30,rows=30,x0=-9,z0=-9,step=.6;
 const height=(x,z)=>.2+.12*Math.sin(x*.32)+.10*Math.cos(z*.25);
 for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
  const x=x0+i*step,z=z0+j*step;verts.push(x,height(x,z),z);
  if(i<cols&&j<rows){const a=j*(cols+1)+i;idx.push(a,a+cols+1,a+1,a+1,a+cols+1,a+cols+2);}
 }
 g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(idx);
 const scene=new T.Scene(),group=new T.Group(),ground=new T.Mesh(g,new T.MeshBasicMaterial());group.position.set(8000,0,8000);group.add(ground);scene.add(group);
 const floorAt=(x,z)=>height(x-8000,z-8000);
 const arena={group,ground,elev:floorAt,groundRevision:0};
 const shadow=createSecretCreatureShadow(T,{scene,arena});
 return {scene,ground,arena,shadow,cols,rows,x0,z0,step};
}
test('receiver conforms to the translated native lattice, tracks ground revision and hides immediately',()=>{
 const {scene,ground,arena,shadow,cols,x0,z0,step}=fixture();
 const source={from:{x:8000,y:2,z:8000},to:{x:8001,y:4,z:8000},radius:.7};
 const cfg={sources:[source],lightDir:{x:.5,y:.8,z:.2},quality:2,strength:1,dt:1/60};
 assert.ok(shadow.update(cfg));
 assert.equal(shadow.stats().receiver,'native-lattice');
 assert.equal(shadow.stats().draws,1);
 assert.ok(shadow.stats().receiverTriangles<=CREATURE_SHADOW_BUDGET.gridCells**2*2);
 const rect=shadow.debugFrame().rect;
 const n=shadow.mesh.geometry.drawRange.count,p=shadow.mesh.geometry.attributes.position,ix=shadow.mesh.geometry.index.array;
 const used=new Set(Array.from(ix.slice(0,n)));
 for(const k of used){
  const i=Math.round((p.getX(k)-8000-x0)/step),j=Math.round((p.getZ(k)-8000-z0)/step);
  assert.ok(Math.abs(p.getY(k)-ground.geometry.attributes.position.getY(j*(cols+1)+i))<1e-5,'receiver uses physical vertex height, not plane');
 }
 ground.geometry.attributes.position.setY(15*(cols+1)+15,-.32);arena.groundRevision++;
 assert.ok(shadow.update({...cfg,dt:0}));
 const vertex=Array.from(used).find(k=>Math.abs(p.getX(k)-8000)<.001&&Math.abs(p.getZ(k)-8000)<.001);
 assert.ok(vertex!=null&&Math.abs(p.getY(vertex)+.32)<1e-5,'deformed receiver height refreshed');
 assert.ok(shadow.update({...cfg,lightDir:{x:-.5,y:.8,z:.2}}));
 assert.ok(shadow.debugFrame().rect.x0>rect.x0,'direction change moves whole shadow');
 assert.ok(shadow.update({...cfg,quality:0}));
 assert.equal(shadow.stats().size,48);
 assert.equal(shadow.update({...cfg,visible:false}),false);assert.equal(shadow.stats().draws,0);
 assert.equal(shadow.mesh.geometry.drawRange.count,0);assert.equal(shadow.debugFrame(),null);
 assert.ok(shadow.update(cfg));shadow.reset();assert.equal(shadow.mesh.visible,false);
 assert.ok(shadow.update(cfg));shadow.dispose();shadow.dispose();
 assert.ok(!scene.children.includes(shadow.mesh));assert.equal(shadow.update(cfg),false);
});
test('no phantom shadow for invalid, night-hidden, or outside receiver sources',()=>{
 const {shadow}=fixture(),d={x:.5,y:.8,z:0},p={from:{x:8000,y:2,z:8000},radius:.5};
 assert.ok(shadow.update({sources:[p],lightDir:d}));
 assert.equal(shadow.update({sources:[p],lightDir:d,strength:0}),false);
 assert.ok(!shadow.mesh.visible);
 assert.ok(shadow.update({sources:[p],lightDir:d}));
 assert.equal(shadow.update({sources:[{from:{x:NaN,y:2,z:0},radius:.5}],lightDir:d}),false);
 assert.equal(shadow.update({sources:[{from:{x:9000,y:2,z:9000},radius:.5}],lightDir:d}),false);
 shadow.dispose();
});
