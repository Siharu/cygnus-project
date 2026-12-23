import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import T from '../lib/three-r187/bootstrap.js';
import {createKarstGeometry,planSolidDeepwoodKarst} from '../src/station/deepwood_karst_mesh.js';
import {planDeepwoodVistaArt} from '../src/station/deepwood_vista_art.js';
import {dwElevation} from '../src/station/deepwood_layout.js';

test('karst is capped solid, outward facing with continuous seam and true depth',()=>{
 for(const kind of ['tower','cliff','skirt'])for(let variant=0;variant<6;variant++){
  const g=createKarstGeometry(T,{variant,kind}),p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv,{radials,rings}=g.userData;
  assert.ok(g.index.count>3000);
  const rows=radials+1;
  let outward=0;
  for(let j=0;j<rings;j++){
   const a=j*rows,b=a+radials;
   assert.ok(Math.hypot(p.getX(a)-p.getX(b),p.getY(a)-p.getY(b),p.getZ(a)-p.getZ(b))<1e-5);
   assert.ok(Math.hypot(n.getX(a)-n.getX(b),n.getY(a)-n.getY(b),n.getZ(a)-n.getZ(b))<1e-5);
   assert.equal(uv.getX(a),0);assert.equal(uv.getX(b),2);
   if(j===7)for(let i=0;i<rows;i++){
    const theta=i/radials*Math.PI*2;
    outward+=n.getX(j*rows+i)*Math.cos(theta)+n.getZ(j*rows+i)*Math.sin(theta);
   }
  }
  assert.ok(outward/rows>.45,'actual outward normals');
  assert.ok(Math.max(...p.array.filter((_,i)=>i%3===2))>.7);
  assert.ok(Math.min(...p.array.filter((_,i)=>i%3===2))<-.7);
  // Both extra cap fans are included; crest has actual different heights
  // rather than a flat horizontal plane.
  assert.equal(p.count,rings*rows+2*(rows+1));
  const ys=Array.from({length:rows},(_,i)=>p.getY((rings-1)*rows+i));
  assert.ok(Math.max(...ys)-Math.min(...ys)>.06);
  const low=createKarstGeometry(T,{kind,variant,detail:false});assert.ok(low.index.count<g.index.count*.5);
 }
});
test('solid layout keeps original lake and cliff footprints and near/mid vista geometry, only rear horizon unchanged',()=>{
 const pillars=[{x:80,z:-90,y:2,sx:5,sz:4,sy:29,ry:.7},{x:0,z:-280,y:2,sx:6,sz:4,sy:29,ry:.1}];
 const stoneList=[[{x:-15,z:-102,y:1,sx:4,sy:9,sz:4,ry:.1},{x:14,z:-20,y:1,sx:1,sy:1,sz:1,ry:.1}]];
 const vista=planDeepwoodVistaArt(),solid=planSolidDeepwoodKarst({pillars,stoneList,vista});
 assert.equal(solid.filter(q=>q.source==='lake').length,1);
 assert.equal(solid.filter(q=>q.source==='ravine').length,1);
 assert.ok(solid.filter(q=>q.source==='vistaBlade').length>80);
 assert.ok(solid.filter(q=>q.source==='vistaRidge').length>100);
 assert.ok(solid.some(q=>q.z<-320&&!q.detail));
 assert.equal(solid.filter(q=>q.source==='lake')[0].ry,.7);
 assert.ok(solid.every(q=>Number.isFinite(q.x+q.y+q.z+q.rx+q.rz+q.h)&&q.rx>0&&q.h>0));
 for(const q of solid.filter(q=>q.source.startsWith('vista')))assert.ok(q.y<dwElevation(q.x,q.z)-.3);
 assert.deepEqual(solid,planSolidDeepwoodKarst({pillars,stoneList,vista}));
});
test('native high detail opaque UV wraps are present, assigned only to actual solid geometry',()=>{
 for(let i=0;i<3;i++){
  const p=fs.readFileSync(new URL('../assets/game/deepwood_art/deepwood_karst_wrap_'+i+'.png',import.meta.url));
  assert.equal(p.subarray(1,4).toString(),'PNG');
  assert.equal(p.readUInt32BE(16),768);assert.equal(p.readUInt32BE(20),1024);assert.equal(p[25],2);
 }
 const native=fs.readFileSync(new URL('../src/station/deepwood_native_art.js',import.meta.url),'utf8');
 assert.match(native,/attachSolidDeepwoodKarst\(/);
 assert.doesNotMatch(native,/add\('mountain_tower_/);
});
