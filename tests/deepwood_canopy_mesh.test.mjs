import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import T from '../lib/three-r187/bootstrap.js';
import {canopySurface,createCanopyVolumeGeometry,planCanopyVolumeTufts,planCanopySprays,youngCrownViewCoverage} from '../src/station/deepwood_canopy_mesh.js';
const base=new URL('../assets/game/deepwood_art/',import.meta.url);
test('actual crown volumes are closed, irregular and outward-facing with a seamless UV join',()=>{
 for(let v=0;v<3;v++){
  const g=createCanopyVolumeGeometry(T,{variant:v,detail:true}),p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv;
  assert.equal(p.count,12*19+2);
  assert.ok(g.index.count>1200);
  let outward=0,side=0;
  for(let j=0;j<12;j++){
   const a=j*19,b=a+18;
   assert.ok(Math.hypot(p.getX(a)-p.getX(b),p.getY(a)-p.getY(b),p.getZ(a)-p.getZ(b))<1e-5);
   assert.ok(Math.hypot(n.getX(a)-n.getX(b),n.getY(a)-n.getY(b),n.getZ(a)-n.getZ(b))<1e-5);
   assert.equal(u.getX(a),0);assert.equal(u.getX(b),2);
   if(j===0||j===11)continue;
   for(let i=a;i<b;i++){side++;if(p.getX(i)*n.getX(i)+p.getZ(i)*n.getZ(i)>0)outward++;}
  }
  assert.ok(outward>side*.95);
  assert.equal(p.getY(p.count-2),0);assert.equal(p.getY(p.count-1),1);
  // Collapse duplicated seam vertices conceptually to check actual indexed
  // manifold adjacency: every undirected edge belongs to exactly two faces.
  const canonical=i=>i<12*19&&i%19===18?i-18:i,edges=new Map(),ix=g.index.array;
  for(let i=0;i<ix.length;i+=3)for(let k=0;k<3;k++){
   const a=canonical(ix[i+k]),b=canonical(ix[i+(k+1)%3]),key=[Math.min(a,b),Math.max(a,b)].join(',');
   edges.set(key,(edges.get(key)||0)+1);
  }
  assert.ok([...edges.values()].every(v=>v===2));
  assert.ok(g.boundingSphere.radius>.5);
  const low=createCanopyVolumeGeometry(T,{variant:v,detail:false});
  assert.ok(low.index.count<g.index.count*.5);
 }
 const radial=Array.from({length:24},(_,i)=>Math.hypot(...[canopySurface(.5,i*Math.PI/12,0)[0],canopySurface(.5,i*Math.PI/12,0)[2]]));
 assert.ok(Math.max(...radial)-Math.min(...radial)>.13);
});
test('small native leaflet tufts anchor inside the crown envelope instead of spanning it',()=>{
 const q={x:0,y:10,z:0,w:7,h:5,key:'ancient_crown_1'};
 for(let i=0;i<40;i++){
  const a=planCanopyVolumeTufts(q,i),b=planCanopyVolumeTufts(q,i,{detail:false});
  assert.equal(a.length,5);assert.equal(b.length,2);
  assert.deepEqual(a,planCanopyVolumeTufts(q,i));
  for(const t of a){
   assert.ok(t.w<q.w*.4&&t.h<q.h*.37&&t.p[1]>.3&&t.p[1]<.88);
   assert.ok(Math.hypot(t.p[0],t.p[2])<.67);
   assert.ok(t.key==='fol_low_wide_bush'||t.key==='fol_creeping_groundcover');
  }
 }
});
test('three native opaque leaf wraps and provenance manifest are present',()=>{
 const m=JSON.parse(fs.readFileSync(new URL('canopy_wrap_manifest.json',base),'utf8'));assert.ok(m.candidate_count>100);assert.ok(m.source.includes('Original Cygnus'));
 for(const name of m.textures){
  const p=fs.readFileSync(new URL(name,base));assert.equal(p.readUInt32BE(16),512);assert.equal(p.readUInt32BE(20),512);assert.equal(p[25],2);
 }
 const src=fs.readFileSync(new URL('../src/station/deepwood_native_art.js',import.meta.url),'utf8');
 assert.match(src,/attachDeepwoodCanopyVolumes\(/);assert.doesNotMatch(src,/for\(const c of solidTrees\.crowns\)add/);
});
test('sparse crown boughs retain original art proportions, distinct depth and no opaque shell',()=>{
 const q={x:0,y:7,z:0,w:7,h:4.5,key:'ancient_crown_1'};
 for(let i=0;i<30;i++){
  const near=planCanopySprays(q,i),far=planCanopySprays(q,i,{detail:false});
  assert.equal(near.length,4);assert.equal(far.length,3);
  assert.ok(near.every(t=>t.key.startsWith('deepwood_native_bough_')&&t.w/t.h>1.00&&t.w/t.h<1.34&&Math.abs(t.tilt)<.55));
  assert.ok(new Set(near.map(t=>t.p[1].toFixed(2))).size>=3);
  assert.ok(new Set(near.map(t=>t.yaw.toFixed(2))).size>=3);
 }
 const m=JSON.parse(fs.readFileSync(new URL('native_bough_manifest.json',base),'utf8'));
 assert.equal(m.boughs.length,4);
 for(const b of m.boughs){
  const p=fs.readFileSync(new URL(b.file,base));
  assert.equal(p[25],6);assert.equal(p.readUInt32BE(16),b.width);assert.equal(p.readUInt32BE(20),b.height);assert.match(b.source,/^fol_.*tree.png$/);
 }
 const src=fs.readFileSync(new URL('../src/station/deepwood_canopy_mesh.js',import.meta.url),'utf8');
 assert.match(src,/Deepwood porous native leaf sprays/);
 assert.match(src,/pos\.setZ\(i,\.065\*/);
});
test('compact young crown stays connected and upright from all world directions',()=>{
 for(let i=0;i<60;i++){
  const q={key:'ancient_crown_0',w:5.5,h:5,young:true,youngVariant:i%5===0?3:i%4===0?1:0};
  const sprays=planCanopySprays(q,i);
  assert.equal(sprays.length,3);
  assert.equal(new Set(sprays.map(s=>s.key)).size,1);
  for(const t of sprays){
   assert.ok(Math.hypot(t.p[0],t.p[2])<.04);
   assert.ok(Math.abs(t.p[1]-.5)<.02);
   assert.ok(Math.abs(t.roll)<.05&&Math.abs(t.tilt)<.04);
   assert.ok(t.h/q.h>.93&&t.h/q.h<=1);
  }
  assert.ok(Math.abs(sprays[1].yaw-sprays[0].yaw-Math.PI/3)<1e-8);
 }
});

test('young crown always has a dominant native view; edge-on ribbons have zero coverage',()=>{
 assert.equal(youngCrownViewCoverage(0),0);
 assert.equal(youngCrownViewCoverage(.5),0);
 assert.equal(youngCrownViewCoverage(.9),1);
 for(let i=0;i<360;i++){
  const a=i*Math.PI/180;
  assert.ok(Math.max(...[0,1,2].map(j=>youngCrownViewCoverage(Math.cos(a-j*Math.PI/3))))>.99);
 }
});
