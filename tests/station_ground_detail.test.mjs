import test from 'node:test';
import assert from 'node:assert/strict';
import {stationGroundDetailPlan,stationPaveVariant,patchAlpha} from '../src/station/station_ground_detail.js';
const B={station:{x:-14,z:-14},shed:{x:0,z:-16},depot:{x:-33,z:-8},wtower:{x:9,z:-30},wtch:{x:-27,z:6},cottage:{x:15,z:-3}};
test('station painter has deterministic material regions tied to existing entrances and yard use',()=>{
  const p=stationGroundDetailPlan(B);
  assert.deepEqual(p,stationGroundDetailPlan(B));
  assert.equal(new Set(p.map(q=>q.id)).size,p.length);
  assert.ok(p.length>=20&&p.length<40);
  const find=id=>p.find(q=>q.id===id);
  assert.deepEqual([find('shed:approach').x,find('shed:approach').z],[2.15,-11.95]);
  assert.equal(find('depot:aggregate').tile,'soil2');
  assert.equal(find('cottage:porch').tile,'soil3');
  assert.equal(find('courtyard:east-moss').tile,'grass3');
  assert.ok(p.every(q=>q.tile.match(/^(soil|asphalt|grass)[0-3]$/)&&q.rx>0&&q.rz>0&&q.opacity<=1));
});
test('material wear mask respects canonical surface family, stable irregular edges, no centre-road moss',()=>{
  const p=stationGroundDetailPlan(B),find=id=>p.find(q=>q.id===id);
  const grass=[0,0,0],soil=[1,0,0],pave=[0,0,1],asphalt=[0,1,0],fringe=[.33,0,.57];
  const check=(id,zone)=>{const q=find(id);return patchAlpha(q,q.x,q.z,zone);};
  assert.ok(check('depot:aggregate',soil)>.9);
  assert.equal(check('depot:aggregate',asphalt),0);
  assert.equal(check('depot:aggregate',pave),0);
  assert.equal(check('courtyard:east-moss',pave),0);
  assert.equal(check('courtyard:east-moss',asphalt),0);
  assert.ok(check('courtyard:east-moss',fringe)>.5);
  assert.equal(check('road:repair-1',grass),0);
  assert.ok(check('road:repair-1',asphalt)>.8);
  const q=find('shed:approach');
  assert.equal(patchAlpha(q,100,100,soil),0);
  assert.ok(Math.abs(patchAlpha(q,q.x+q.rx*.95,q.z,soil)-patchAlpha(q,q.x-q.rx*.95,q.z,soil))>.02);
});
test('paver selection leaves natural centre intact and favours neglected outer variants',()=>{
  assert.equal(stationPaveVariant(-10.5,-3.5,0),1);
  assert.ok([2,3].includes(stationPaveVariant(-17.5,-17.5,0)));
  assert.equal(stationPaveVariant(35,12,0),0);
});

import {stationSurfaceFeatures,stationSoilNativeWeight} from '../src/station/station_ground_detail.js';
test('native detail survives on soil while compact paths and gravel have distinct restoration weights',()=>{
 assert.ok(stationSoilNativeWeight(2)>.9);
 assert.ok(stationSoilNativeWeight(3)<stationSoilNativeWeight(1));
 for(let i=0;i<4;i++)assert.ok(stationSoilNativeWeight(i)>.6&&stationSoilNativeWeight(i)<=1);
});
test('ground residue is world-anchored, deterministic, bounded, varied and excludes buildings and sealed paved surfaces',()=>{
 const b=Object.fromEntries(Object.entries(B).map(([k,v])=>[k,{...v,rx:2,rz:2}]));
 const z=()=>[.6,0,0];
 const q=stationSurfaceFeatures(b,z);
 assert.deepEqual(q,stationSurfaceFeatures(b,z));
 assert.ok(q.length>200&&q.length<1200);
 assert.ok(q.some(a=>a.kind==='leaf')&&q.some(a=>a.kind==='gravel'));
 assert.ok(q.every(a=>a.size>=.08&&a.size<.31&&Object.values(b).every(o=>Math.abs(a.x-o.x)>=o.rx+.12||Math.abs(a.z-o.z)>=o.rz+.12)));
 assert.deepEqual(stationSurfaceFeatures(b,()=>[0,1,0]),[]);
 assert.deepEqual(stationSurfaceFeatures(b,()=>[0,0,1]),[]);
});
test('distinct compact and aggregate native paintings use modest local texture scales; neglected verges retain grass art',()=>{
 const q=stationGroundDetailPlan(B),find=id=>q.find(p=>p.id===id);
 assert.equal(find('depot:aggregate').tile,'soil2');
 assert.equal(find('depot:compacted').tile,'soil3');
 assert.ok(find('depot:aggregate').tileSpan>find('depot:compacted').tileSpan);
 assert.ok(q.every(p=>p.tileSpan>=6&&p.tileSpan<=7.7));
 for(const id of ['depot:west-dripline','shed:east-reclaim','wtch:back-verge']){
   const p=find(id);
   assert.equal(p.tile,'grass3');
   assert.equal(patchAlpha(p,p.x,p.z,[0,1,0]),0);
   assert.equal(patchAlpha(p,p.x,p.z,[0,0,1]),0);
   assert.ok(patchAlpha(p,p.x,p.z,[.65,0,0])>.5);
 }
});
test('aggregate treatment lifts existing neutral mineral pigment only, leaving roots, greenery and earth untouched',async()=>{
 const {nativeAggregatePigment}=await import('../src/station/station_ground_detail.js');
 assert.deepEqual(nativeAggregatePigment(85,48,29),[85,48,29]);
 assert.deepEqual(nativeAggregatePigment(37,63,28),[37,63,28]);
 assert.deepEqual(nativeAggregatePigment(24,25,24),[24,25,24]);
 const a=[89,85,83],b=nativeAggregatePigment(...a);
 assert.ok(b[0]>a[0]&&b[1]>a[1]&&b[2]>a[2]);
 assert.ok(b.every((v,i)=>v-a[i]<=9));
 assert.ok(nativeAggregatePigment(255,255,255).every(v=>v<=255));
});
