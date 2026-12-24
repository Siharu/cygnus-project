import test from 'node:test';
import assert from 'node:assert/strict';
import {createSilvanNavigator} from '../src/station/silvan_navigation.js';

const bridge=x=>({cx:x,cz:0,tx:1,tz:0,nx:0,nz:1,half:5.6});
const terrain={
  trail:[[-25,-8],[-18,-8],[-10,-8],[-10,0],[-10,8],[-5,8],[0,8],[0,0],[0,-8],[5,-8],[10,-8],[10,0],[10,8],[18,8],[25,8]],
  riverD:(_x,z)=>Math.abs(z)-3.5,
  BR:[bridge(-10),bridge(0),bridge(10)]
};
const bounds={x0:-28,x1:28,z0:-15,z1:15};
const make=(circles=[])=>createSilvanNavigator({terrain,origin:{x:0,z:0},bounds,circles});
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function walk(nav,start,target){
  let p={...start},labels=[],first=null;
  for(let i=0;i<300;i++){
    const r=nav.route(p,target);assert.ok(r,'no waypoint generated');
    first ||=r;
    if(r.final&&distance(p,target)<2.6)return {labels,first,p};
    labels.push(r.label);
    const d=distance(p,r);assert.ok(d>.1,'stuck at zero-length waypoint');
    const k=Math.min(1,d)/d,q={x:p.x+(r.x-p.x)*k,z:p.z+(r.z-p.z)*k};
    assert.ok(nav.clear(p,q,{waterOnly:true}),'waypoint led through water');
    p=q;
  }
  assert.fail('failed to reach destination');
}
test('compass route follows all three safe crossings in both directions with a path-length estimate',()=>{
 const nav=make(),a={x:-25,z:-8},b={x:25,z:8};
 for(const [start,target] of [[a,b],[b,a]]){
   const run=walk(nav,start,target);
   assert.ok(run.first.distance>distance(start,target));
   for(const name of ['PLANK BRIDGE','ROPE BRIDGE','OLD CROSSING'])assert.ok(run.labels.includes(name),name);
   assert.ok(distance(run.p,target)<2.6);
 }
});
test('a close destination on the opposite riverbank does not point across open water',()=>{
 const nav=make(),a={x:-18,z:-4},b={x:-18,z:4};
 const r=nav.route(a,b);assert.ok(r);assert.equal(r.final,false);
 assert.equal(nav.clear(a,b,{waterOnly:true}),false);
 assert.ok(nav.clear(a,r,{waterOnly:true}));
 const run=walk(nav,a,b);assert.ok(run.labels.includes('PLANK BRIDGE'));
});
test('off-trail positions rejoin the marked trail and respect local obstacle circles',()=>{
 const nav=make([{x:-19,z:-10.1,r:.75}]),start={x:-22,z:-13},target={x:25,z:8};
 const r=nav.route(start,target);assert.ok(r);assert.equal(r.label,'JOIN THE TRAIL');
 assert.ok(nav.clear(start,r,{waterOnly:true}));
 assert.ok(runLength(walk(nav,start,target))>0);
 function runLength(r){return r.labels.length;}
});
test('short same-bank targets can be reached directly without a trail detour',()=>{
 const nav=make(),p={x:22,z:8},q={x:25,z:9,label:'Wet Road'};
 const r=nav.route(p,q);assert.equal(r.final,true);assert.equal(r.label,'Wet Road');assert.equal(r.distance,distance(p,q));
});

test('an obstacle that blocks the authored trail requires a physically clear detour',()=>{
 const n=make([{x:-18,z:-8,r:3.5}]),a={x:-25,z:-8},b={x:-11,z:-8};
 let p={...a},detoured=false;
 for(let i=0;i<70;i++){
  const r=n.route(p,b);
  assert.ok(r); if(r.final&&distance(p,b)<.25){assert.ok(detoured);return;}
  detoured ||= Math.abs(p.z+8)>2;
  const d=distance(p,r); assert.ok(d>.1);
  const u=Math.min(.75,d)/d,q={x:p.x+u*(r.x-p.x),z:p.z+u*(r.z-p.z)};
  assert.ok(n.clear(p,q),'waypoint crosses the rock'); p=q;
 }
 assert.fail('detour looped');
});
