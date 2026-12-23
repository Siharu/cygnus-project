import test from 'node:test';
import assert from 'node:assert/strict';
import {dwRand,dwNearest,dwElevation,dwLakeDistance,DW_PATHS} from '../src/station/deepwood_layout.js';
import {planWildTreePlacement,wildTreeClear} from '../src/station/deepwood_wild_trees.js';
const line=()=>Array.from({length:11},(_,j)=>[-1,1].map(s=>{
 const z=19-j*5.9,x=dwNearest(0,z).px+s*5;
 return {x,z,r:.67,h:8,gy:dwElevation(x,z),type:'tunnel'};
})).flat();
const sd=values=>{const m=values.reduce((a,v)=>a+v,0)/values.length;return Math.sqrt(values.reduce((a,v)=>a+(v-m)**2,0)/values.length);};
test('former paired tree lines become independently offset seed colonies',()=>{
 const input=line(),out=planWildTreePlacement(input);
 assert.equal(out.length,input.length);
 assert.deepEqual(out,planWildTreePlacement(input));
 assert.ok(out.filter((t,i)=>Math.hypot(t.x-input[i].x,t.z-input[i].z)>1).length>=17);
 assert.ok(out.filter((t,i)=>i%2===0&&Math.abs(t.z-out[i+1].z)>2).length>=8);
 assert.ok(sd(out.map(t=>dwNearest(t.x,t.z).d))>1.2);
 assert.ok(sd(out.map(t=>t.h))>.5);
 for(let i=0;i<out.length;i++){
  const t=out[i],q=dwNearest(t.x,t.z);
  assert.equal(q.path.id,'tunnel');assert.ok(q.d>q.path.width+t.r+.5);
  assert.ok(q.d<10.8);assert.ok(wildTreeClear(t,i,out));
  assert.equal(t.gy,dwElevation(t.x,t.z));
 }
});
test('placement remains deterministic and route-safe across seeds with mixed age forest and rock barriers',()=>{
 const R=dwRand(0x7316),input=line(),rocks=[{x:18,z:-95,r:3},{x:47,z:-107,r:2.2}],pillars=[{x:105,z:-143,sx:5,sz:6}];
 for(let k=0;k<900&&input.length<160;k++){
  const x=R()*170-80,z=R()*248-225,n=dwNearest(x,z),type=R()<.50?'sapling':'giant',r=type==='sapling'?.45:1.1;
  const q={x,z,type,r,h:type==='sapling'?8:38,gy:dwElevation(x,z)};
  if(wildTreeClear(q,input.length,input,rocks,pillars)&&n.d>n.path.walk+2)input.push(q);
 }
 for(let seed=1;seed<10;seed++){
  const out=planWildTreePlacement(input,rocks,pillars,seed);
  assert.equal(out.length,input.length);
  for(let i=0;i<out.length;i++){
   const q=out[i],old=input[i];
   assert.equal(q.type,old.type);assert.equal(q.r,old.r);
   assert.equal(q.gy,dwElevation(q.x,q.z));
   assert.ok(Math.hypot(q.x-old.x,q.z-old.z)<=13.01);
   assert.ok(wildTreeClear(q,i,out,rocks,pillars));
  }
  // Every authored trail's central lane remains physically unobstructed.
  for(const p of DW_PATHS)for(let j=1;j<p.points.length;j++){
   const [x,z]=p.points[j-1],[xx,zz]=p.points[j];
   for(let i=0;i<=20;i++){
    const ax=x+(xx-x)*i/20,az=z+(zz-z)*i/20;
    assert.ok(out.every(q=>Math.hypot(q.x-ax,q.z-az)>q.r*.78+.40));
   }
  }
 }
});
