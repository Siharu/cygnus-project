import test from 'node:test';
import assert from 'node:assert/strict';
import T from '../lib/three-r187/bootstrap.js';
import {FRACTURE_LIMITS,fractureProfile,fractureDisplacement,fractureMask,triangleGroundHeight,createSecretGroundFracture} from '../src/station/secret_ground_fracture.js';
import {SA_X,SA_Z,SA_ANCHORS,SA_POOLS,buildSecretArena} from '../src/station/secret_arena.js';
import {SECRET_BOSS_CFG} from '../src/station/secret_boss_fsm.js';

function fixture(){
 const grid={x0:-20,x1:20,z0:-20,z1:20,cols:80,rows:80},verts=[],colors=[],uvs=[],indices=[];
 for(let j=0;j<=grid.rows;j++)for(let i=0;i<=grid.cols;i++){
  verts.push(-20+i*.5,.15,-20+j*.5);colors.push(.9,.8,.7);uvs.push(i/80,j/80);
  const a=j*(grid.cols+1)+i;if(i<grid.cols&&j<grid.rows)indices.push(a,a+grid.cols+1,a+1,a+1,a+grid.cols+1,a+grid.cols+2);
 }
 const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(verts,3));geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));geometry.setIndex(indices);geometry.computeVertexNormals();
 const material=new T.MeshBasicMaterial({vertexColors:true}),group=new T.Group(),floor=new T.Mesh(geometry,material);group.add(floor);
 const fracture=createSecretGroundFracture(T,{geometry,material,group,grid,protectedSites:[{x:10,z:4}]});
 return {geometry,material,group,fracture,grid};
}
test('jagged local crater is a deterministic bowl, lip, and bounded displacement',()=>{
 const p=fractureProfile({x:0,z:0,kind:'landing',seed:17});
 assert.deepEqual(p,fractureProfile({x:0,z:0,kind:'landing',seed:17}));
 assert.notDeepEqual(p,fractureProfile({x:0,z:0,kind:'landing',seed:18}));
 assert.ok(fractureDisplacement(0,0,p)<-.40);
 let high=0;for(let i=0;i<360;i++)for(let r=2.8;r<4.4;r+=.1)high=Math.max(high,fractureDisplacement(Math.cos(i*Math.PI/180)*r,Math.sin(i*Math.PI/180)*r,p));
 assert.ok(high>.10);assert.equal(fractureDisplacement(9,9,p),0);
 assert.equal(fractureMask(16.5,0),0);assert.equal(fractureMask(10,4,[{x:10,z:4}]),0);
 assert.equal(fractureProfile({x:NaN,z:0}),null);
});
test('triangle sampling follows both real triangles rather than a flat or bilinear approximation',()=>{
 const a=new Float32Array([0,0,0,1,2,0,0,4,1,1,10,1]),grid={x0:0,x1:1,z0:0,z1:1,cols:1,rows:1};
 assert.equal(triangleGroundHeight(a,.25,.25,grid),1.5);
 assert.equal(triangleGroundHeight(a,.75,.75,grid),6.5);
 assert.ok(Number.isNaN(triangleGroundHeight(a,2,0,grid)));
});
test('persistent mesh deformation, fragment caps, duplicate impact and reset',()=>{
 const {fracture:f,geometry:g,group,material}=fixture();
 const p=g.attributes.position,base=p.array.slice(),uv=g.attributes.uv.array.slice(),color=g.attributes.color.array.slice();
 const first=f.fracture({x:0,z:0,kind:'landing',seed:20,id:'land'});
 assert.ok(first.applied&&first.vertices>50&&first.pieces>=4);
 assert.ok(f.sample(0,0)<-.24);
 assert.equal(f.fracture({x:0,z:0,kind:'landing',seed:20,id:'land'}).applied,false);
 assert.ok(group.children.some(o=>o.name==='Physically displaced native ground fragments'&&o.material===material&&o.geometry.attributes.position.count>0));
 for(let i=0;i<100;i++)f.fracture({x:Math.cos(i)*8,z:Math.sin(i)*8,kind:'pound',seed:i});
 assert.ok(f.stats().pieces<=FRACTURE_LIMITS.pieces&&f.stats().draws===2);
 assert.ok(f.stats().scarSites<=FRACTURE_LIMITS.scarSites&&f.stats().scarTriangles<8000);
 const cuts=group.children.find(o=>o.name==='Texture-aligned exposed fissure cuts');
 assert.ok(cuts&&cuts.geometry.attributes.position.count>0);
 for(let i=0;i<cuts.geometry.attributes.position.count;i++){
  const q=cuts.geometry.attributes.position;
  assert.ok(Math.abs(q.getY(i)-f.height(q.getX(i),q.getZ(i)))<2e-5,'every cut conforms to the physical triangle floor');
 }
 for(let i=0;i<p.count;i++){const d=p.getY(i)-base[i*3+1];assert.ok(d>=-FRACTURE_LIMITS.depth-1e-5&&d<=FRACTURE_LIMITS.rise+1e-5);}
 for(let j=0;j<=80;j++)for(let i=0;i<=80;i++){
  const v=j*81+i;
  if(i<80)assert.ok(Math.abs(p.getY(v)-p.getY(v+1))<=FRACTURE_LIMITS.grade*.5+1e-5);
  if(j<80)assert.ok(Math.abs(p.getY(v)-p.getY(v+81))<=FRACTURE_LIMITS.grade*.5+1e-5);
 }
 assert.equal(f.height(10,4),.15000000596046448);
 assert.equal(f.height(19,0),.15000000596046448);
 assert.deepEqual(g.attributes.uv.array,uv);
 // Compare actual visible geometry including rubble using downward rays.
 group.updateMatrixWorld(true);const ray=new T.Raycaster();
 for(let z=-12;z<=12;z+=.25)for(let x=-12;x<=12;x+=.31){
  ray.set(new T.Vector3(x,6,z),new T.Vector3(0,-1,0));
  const h=ray.intersectObject(group,true)[0]?.point.y;
  assert.ok(Number.isFinite(h)&&Math.abs(h-f.sample(x,z))<2e-5, `height mismatch at ${x},${z}: ${h} ${f.sample(x,z)}`);
 }
 assert.equal(f.reset(),true);assert.equal(f.reset(),false);
 assert.deepEqual(p.array,base);assert.deepEqual(g.attributes.color.array,color);
 assert.equal(f.stats().pieces,0);assert.equal(group.children.length,1);
 f.dispose();f.dispose();g.dispose();material.dispose();
});
test('real arena integration preserves walk clamp, pool bed and native map; revision is monotonic',async()=>{
 const original=T.TextureLoader.prototype.loadAsync,oldDocument=globalThis.document;
 T.TextureLoader.prototype.loadAsync=async function(){return new T.Texture({width:4,height:4});};
 globalThis.document={createElement:()=>({width:4,height:4,getContext(){return {drawImage(){},getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4).fill(255)})};}})};
 try {
  const scene=new T.Scene(),a=await buildSecretArena({T,sc:scene,IM:{},ren:{capabilities:{getMaxAnisotropy:()=>1}}});
  const before=a.elev(SA_X,SA_Z),pool=SA_POOLS.map(p=>a.elev(SA_X+p.x,SA_Z+p.z)),anchor=SA_ANCHORS.map(p=>a.elev(p.x,p.z)),map=a.ground.material.map;
  const pos={x:SA_X,z:SA_Z},clamped=a.col({...pos});
  assert.equal(a.groundRevision,0);assert.ok(a.fractureGround({...pos,kind:'landing',seed:7,id:'onset'}).applied);
  assert.equal(a.groundRevision,1);assert.equal(a.ground.material.map,map);
  assert.ok(a.elev(SA_X,SA_Z)<before-.30);
  assert.equal(a.canBossMove({x:SA_X-14,z:SA_Z},{x:SA_X+14,z:SA_Z}),true);
  assert.equal(a.canBossMove(pos,{x:SA_X,z:SA_Z+21}),false);
  assert.equal(a.canBossMove(pos,{x:NaN,z:SA_Z}),false);
  // Larger scaled body fits every dry rim heading with the original arena
  // radius, but cannot leave its real center path into the retreat corridor.
  for(let i=0;i<8;i++){
   const theta=i*Math.PI/4,ux=Math.cos(theta),uz=Math.sin(theta),r=SECRET_BOSS_CFG.radius;
   const end={x:SA_X+ux*r,z:SA_Z+uz*r},start={x:SA_X+ux*(r-5.2),z:SA_Z+uz*(r-5.2)};
   assert.ok(a.canBossMove(start,end,SECRET_BOSS_CFG.bodyRadius));
   assert.equal(a.canBossMove(end,{x:SA_X+ux*(r+.1),z:SA_Z+uz*(r+.1)},SECRET_BOSS_CFG.bodyRadius),false);
   const footprint={x:end.x+ux*SECRET_BOSS_CFG.bodyRadius,z:end.z+uz*SECRET_BOSS_CFG.bodyRadius};
   assert.ok(Math.hypot(footprint.x-SA_X,footprint.z-SA_Z)<17);
  }
  assert.deepEqual(a.col({...pos}),clamped);
  assert.deepEqual(SA_POOLS.map(p=>a.elev(SA_X+p.x,SA_Z+p.z)),pool);
  assert.deepEqual(SA_ANCHORS.map(p=>a.elev(p.x,p.z)),anchor);
  assert.equal(a.fractureGround({...pos,kind:'landing',id:'onset'}).applied,false);assert.equal(a.groundRevision,1);
  a.reset();assert.ok(a.elev(SA_X,SA_Z)<before-.30,'ordinary atmosphere reset retains physical scar');
  a.setAnchorStatus([{ready:false,strain:2},{ready:true,strain:0}]);
  assert.equal(a.anchors[0].ring.visible,false);assert.equal(a.anchors[0].spentRing.visible,true);
  assert.equal(a.anchors[1].ring.visible,true);assert.equal(a.anchors[1].spentRing.visible,false);
  a.setThreat(1);a.setPhase3(.8);
  assert.equal(a.anchors[0].ring.visible,false);assert.equal(a.anchors[0].spentRing.visible,true,'threat grading cannot restore a spent ring');
  a.setVisible(false);a.setVisible(true);assert.equal(a.groundRevision,1);
  assert.equal(a.anchors[0].ring.visible,true);assert.equal(a.anchors[0].spentRing.visible,false);
  assert.equal(a.resetGroundFracture(),true);assert.equal(a.groundRevision,2);
  assert.ok(Math.abs(a.elev(SA_X,SA_Z)-before)<1e-6);
  a.dispose();
 }finally{T.TextureLoader.prototype.loadAsync=original;globalThis.document=oldDocument;}
});
