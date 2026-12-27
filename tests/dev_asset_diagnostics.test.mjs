import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const js=await readFile(new URL('../src/station/dev_asset_diagnostics.js',import.meta.url),'utf8');
const {footprintOverlap,analyzeAssetCandidates,collectAssetCandidates,createAssetDiagnostics}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
const box=(o={})=>({x:0,z:0,rx:1,rz:1,y0:0,y1:2,physical:true,reviewOverlap:true,reviewSize:true,...o});
test('distinct footprint evidence: penetration, touching, stacked, and circle corners',()=>{
 assert.equal(footprintOverlap(box(),box({x:.6})),true);
 assert.equal(footprintOverlap(box(),box({x:2})),false);
 assert.equal(footprintOverlap(box(),box({y0:2.1,y1:4})),false);
 assert.equal(footprintOverlap(box({r:1}),box({r:1,x:.8})),true);
 assert.equal(footprintOverlap(box({r:1}),box({r:1,x:1.8,z:1.8})),false);
 assert.equal(footprintOverlap(box({r:1}),box({x:1.5})),true);
 assert.equal(footprintOverlap(box({r:1}),box({x:1.8,z:1.8})),false);
 assert.equal(footprintOverlap(box({physical:false}),box()),false);
});
test('review candidates exclude intentional overlays, same owner, and size exceptions',()=>{
 const a=analyzeAssetCandidates([box({owner:'a'}),box({owner:'b',x:.6}),box({owner:'a'}),box({owner:'scenic',reviewOverlap:false,reviewSize:false,rx:20,rz:20}),box({owner:'huge',x:80,rx:8,rz:8})]);
 assert.deepEqual([...a.large],[4]);assert.equal(a.overlap.has(3),false);assert.equal(a.pairs,2);
 const same=analyzeAssetCandidates([box({owner:'same'}),box({owner:'same'})]);assert.equal(same.pairs,0);
});
test('broadphase caps crowded worlds; sparse 3000 placements avoid all-pairs',()=>{
 const sparse=Array.from({length:3000},(_,i)=>box({x:i*12,z:0}));
 assert.equal(analyzeAssetCandidates(sparse).checks,0);
 const dense=Array.from({length:800},()=>box());
 const a=analyzeAssetCandidates(dense,{maxPairs:150,maxBucket:20});assert.ok(a.truncated);assert.ok(a.checks<=150);
});
class Vec {constructor(){this.x=this.y=this.z=0;}}
class Dummy {}
const scene={visible:true,children:[]};
const T0={Box3:Dummy,Matrix4:Dummy,Vector3:Vec};
const sprite=(key,x,z,extra={})=>({uuid:key,visible:true,userData:{key,x,z,w:8,h:10,...extra},layers:{mask:1}});
test('station billboard art != physical footprint; source colliders and interior filter',()=>{
 const a=sprite('fol_tree',0,0),b=sprite('city_crate',3,0),c=sprite('fol_grass',8,0);
 const hidden=sprite('old',4,0,{hide:true}),inactive=sprite('bld_old',5,0);inactive.layers.mask=0;
 const result=collectAssetCandidates(T0,{scene,sprites:[a,b,c,hidden,inactive],sol:[{x:99,z:99,rx:2,rz:2,interior:true}],circ:[{x:0,z:0,r:.4},{x:3,z:0,r:1}],mapKey:'0:-1:null'});
 assert.equal(result.candidates.length,3);assert.equal(result.candidates[0].rx,.4);assert.equal(result.candidates[0].reviewOverlap,false);
 assert.equal(result.candidates[1].r,1);assert.equal(result.candidates[1].physical,true);
 assert.equal(result.candidates[2].physical,false);
 assert.equal(result.candidates[2].reviewSize,false);
});
test('disabled controller needs no Three instance and performs no render/collection',()=>{
 const d=createAssetDiagnostics(null);
 const renderer={render(){throw new Error('disabled should not render');}};
 for(let i=0;i<1000;i++){d.update({enabled:false,scene:{get visible(){throw new Error('disabled traversed scene');}}});d.render(renderer,null);}
 assert.deepEqual(d.inspect(),{enabled:false,candidates:0,overlap:0,oversize:0,refreshes:0,truncated:false});
});
