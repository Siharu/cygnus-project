import test from 'node:test';
import assert from 'node:assert/strict';
import {remainingStock,claimStock,fishRemaining,catchFish,createFishing,prepareFish,RAW_FISH,COOKED_FISH,DAILY_CATCH,BITE_SECONDS,REEL_SECONDS} from '../src/station/story/resources.js';
import {hasArt} from '../src/station/story/items.js';
import {HUB} from '../src/station/interiors_hub_layout.js';
import {homeAction} from '../src/station/story/chapter.js';

test('four operators have a persistent 24-portion pantry and a finite tower reserve',()=>{
  let s={flags:{}}, added=[];
  assert.equal(remainingStock(s,'pantry'),24);
  assert.equal(remainingStock(s,'tower'),48);
  for(let i=0;i<24;i++){
    const out=claimStock(s,'pantry',(id,d)=>{added.push(id);return true;});
    assert.equal(out.status,'taken');
    assert.equal(out.left,23-i);
    if(i===7)s=JSON.parse(JSON.stringify(s));
  }
  assert.deepEqual(added.reduce((n,id)=>({...n,[id]:(n[id]||0)+1}),{}),{tinned_food:12,oat_crackers:8,dried_apples:4});
  assert.equal(claimStock(s,'pantry',()=>true).status,'empty');
  for(let i=0;i<48;i++)assert.equal(claimStock(s,'tower',()=>true).status,'taken');
  assert.equal(claimStock(s,'tower',()=>true).status,'empty');
});
test('bag capacity rejection does not deplete world resources',()=>{
 const s={flags:{}};
 assert.equal(claimStock(s,'pantry',()=>false).status,'full');
 assert.equal(claimStock(s,'tower',()=>false).status,'full');
 assert.equal(remainingStock(s,'pantry'),24);
 assert.equal(remainingStock(s,'tower'),48);
 assert.equal(catchFish(s,0,()=>false),'full');
 assert.equal(fishRemaining(s,0),DAILY_CATCH);
});
test('fish supply is shared by both fishing spots, limited per day, and save persistent',()=>{
 let s={flags:{}};
 for(let i=0;i<DAILY_CATCH;i++)assert.equal(catchFish(s,0,id=>id===RAW_FISH.id),'caught');
 s=JSON.parse(JSON.stringify(s));
 assert.equal(catchFish(s,0,()=>true),'empty');
 assert.equal(fishRemaining(s,1),DAILY_CATCH);
 assert.equal(catchFish(s,1,()=>true),'caught');
 assert.equal(fishRemaining(s,0),0);
});
test('fishing requires a cast, a bite window, and staying near the rod',()=>{
 const f=createFishing(), p={x:922,z:-9.56,map:1,room:-1};
 assert.equal(f.reel(),'idle');
 assert.equal(f.begin(p),'cast');
 assert.equal(f.reel(),'wait');
 assert.equal(f.advance(BITE_SECONDS-.1,p),'');
 assert.equal(f.advance(.11,p),'bite');
 assert.equal(f.reel(),'reel');
 assert.equal(f.reel(),'idle');
 f.begin(p);assert.equal(f.advance(BITE_SECONDS+REEL_SECONDS+.1,p),'missed');
 f.begin(p);assert.equal(f.advance(0,{...p,x:p.x+4}),'left');
 assert.equal(f.cast,null);
});
test('fresh fish cannot be used raw and converts one-for-one into a dry food serving',()=>{
 const bag=[{id:RAW_FISH.id,qty:2}], st={S:{bag},removeItem(id){const row=bag.find(q=>q.id===id);if(!row)return false;if(!--row.qty)bag.splice(bag.indexOf(row),1);return true;},addItem(id){const row=bag.find(q=>q.id===id);if(row)row.qty++;else bag.push({id,qty:1});return true;}};
 assert.equal(RAW_FISH.def.use,undefined);
 assert.ok(hasArt(RAW_FISH.id));assert.ok(hasArt(COOKED_FISH.id));
 assert.equal(prepareFish(st),'cooked');
 assert.deepEqual(bag,[{id:RAW_FISH.id,qty:1},{id:COOKED_FISH.id,qty:1}]);
 assert.equal(COOKED_FISH.def.use.water,0);
 assert.ok(COOKED_FISH.def.use.food>0);
});
test('cooking fallback does not create free water or food; rooms carry actual resource points',()=>{
 const st={S:{flags:{},vit:{food:.3,water:.2}},flag(){throw new Error('A fallback should not claim progress');}}, api={say(){}};
 assert.equal(homeAction(st,api,'Stove'),true);
 assert.equal(homeAction(st,api,'Pump station'),true);
 assert.deepEqual(st.S.vit,{food:.3,water:.2});
 assert.ok(HUB.ROOMS.cottage.io.find(q=>q.resource==='stove'));
 assert.ok(HUB.ROOMS.depot.io.find(q=>q.resource==='pantry'));
 assert.ok(HUB.ROOMS.wtower.io.find(q=>q.resource==='tower'));
});
