import test from 'node:test';
import assert from 'node:assert/strict';
import {GLASS_RIVULET_COUNT,baseGlassRunoff,BASE_GLASS_RAIN_FRAG} from '../src/env/base_glass_rain.js';

test('dry glass has no active drops and reuses the fixed uniform buffer',()=>{
 const out=new Float32Array(GLASS_RIVULET_COUNT*4);
 assert.equal(baseGlassRunoff(121,0,7.3,out),out);
 for(let i=0;i<GLASS_RIVULET_COUNT;i++)assert.equal(out[i*4+3],0);
 assert.ok([...baseGlassRunoff(NaN,NaN,0)].every(Number.isFinite));
});
test('wet drops descend smoothly under gravity, reset invisibly and keep stable lateral tracks',()=>{
 const out=new Float32Array(GLASS_RIVULET_COUNT*4);
 let prev=null,comparisons=0,releases=0;
 for(let frame=0;frame<1800;frame++){
  const a=baseGlassRunoff(frame/30,.82,2.4,out);
  for(let i=0;i<GLASS_RIVULET_COUNT;i++){
   const j=i*4,pane=i>>1,px=(pane&1)*.5,py=(pane>>1)*.5;
   assert.ok(a[j]>px&&a[j]<px+.5);
   assert.ok(a[j+1]>py-.1&&a[j+1]<py+.56);
   assert.ok(a[j+2]>.15&&a[j+2]<.28&&a[j+3]>=0&&a[j+3]<=1);
   if(prev&&a[j+3]>.01&&prev[j+3]>.01){
    assert.ok(a[j+1]<=prev[j+1]+1e-6,'head must travel downward, not pop upward');
    assert.ok(Math.abs(a[j]-prev[j])<1e-6,'lateral lane stable for a drop');
    assert.ok(prev[j+1]-a[j+1]<.04,'bounded speed at 30 fps');
    comparisons++;
   }
   if(prev&&prev[j+3]===0&&a[j+3]>.01)releases++;
  }
  prev=Float32Array.from(a);
 }
 assert.ok(comparisons>1000&&releases>0);
});
test('storm feeds more channels than drizzle, windows vary by their seed',()=>{
 let light=0,storm=0;
 for(let i=0;i<300;i++){
  for(let k=3;k<GLASS_RIVULET_COUNT*4;k+=4){
   light+=baseGlassRunoff(i/10,.12,5.2)[k];storm+=baseGlassRunoff(i/10,.95,5.2)[k];
  }
 }
 assert.ok(storm>light*2.5&&light>0);
 assert.notDeepEqual(baseGlassRunoff(22,.8,1),baseGlassRunoff(22,.8,2));
 assert.match(BASE_GLASS_RAIN_FRAG,/fwidth/);
});
