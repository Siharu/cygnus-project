import test from 'node:test';
import assert from 'node:assert/strict';
import { createStory, fresh, BAG_SLOTS, STACK } from '../src/station/story/core.js';
import { canStow, worldSupply, groupedBag, serving, itemPrompt, collectCrateLoot, remainingCrateLoot, crateKey } from '../src/station/story/items.js';
import { HUB } from '../src/station/interiors_hub_layout.js';

const bottle={id:'water_bottle',n:'Water bottle',water:.45,msg:'Sealed water.'};
test('examining a supply has no side effects; stowing does not consume or restore vitals',()=>{
 const story=createStory(fresh());story.S.vit.water=.2;
 const key='station-supply:1', def=worldSupply(bottle);
 const original=JSON.stringify(story.S.bag);
 assert.equal(canStow(story.S.bag,bottle.id,def,BAG_SLOTS,STACK),true);
 assert.equal(JSON.stringify(story.S.bag),original);
 assert.equal(story.S.vit.water,.2);
 assert.equal(itemPrompt({t:'c',n:bottle.n}),'Inspect water bottle');
 assert.equal(story.addItem(bottle.id,def),true);
 story.S.taken.push(key);
 assert.equal(story.S.vit.water,.2);
 assert.equal(story.S.bag.find(i=>i.id===bottle.id).qty,1);
 assert.deepEqual(serving(def,story.S.vit),{food:0,water:.45});
 assert.ok(story.useItem(bottle.id)); assert.equal(story.S.vit.water,.65);
 assert.ok(story.S.taken.includes(key));
});
test('stow capacity correctly allows partially filled matching stacks even at slot limit',()=>{
 const bag=Array.from({length:BAG_SLOTS},(_,i)=>({id:'item'+i,qty:STACK}));
 assert.equal(canStow(bag,'item1',{},BAG_SLOTS,STACK),false);
 bag[1].qty=STACK-1;
 assert.equal(canStow(bag,'item1',{},BAG_SLOTS,STACK),true);
 assert.equal(canStow(bag,'item1',{locked:true},BAG_SLOTS,STACK),false);
 assert.equal(canStow(bag,'item2',{},BAG_SLOTS,STACK),false);
});
test('inventory grouping displays total quantities while maintaining real stack count and first serving def',()=>{
 const a={id:'water',qty:5,def:{n:'Water bottle'}},b={id:'water',qty:2,def:{n:'Water draw'}},
 bag=[a,{id:'food',qty:1,def:{}},b];
 const grouped=groupedBag(bag,i=>i.def);
 assert.deepEqual(grouped[0],{id:'water',qty:7,slots:2,def:a.def});
 assert.equal(grouped.reduce((sum,it)=>sum+it.slots,0),bag.length);
 assert.equal(a.qty,5);assert.equal(b.qty,2);
 assert.equal(itemPrompt({n:'Duty roster'}),'Read duty roster');
 assert.equal(itemPrompt({n:'Damaged chair'}),'Examine damaged chair');
});
test('opened crates retain unclaimed contents when bag full, including after reloading',()=>{
 const crate=HUB.ROOMS.shed.io.find(q=>q.t==='pry');
 const story=createStory(fresh());
 // Fill all slots, one matching stack still has space. First loot may enter it.
 story.S.bag=Array.from({length:BAG_SLOTS},(_,i)=>({id:i===0?crate.loot[0].id:'test'+i,qty:i===0?STACK-1:STACK,def:{n:'Test'}}));
 story.flag('pry:'+crate.pryId);
 const take=(st,p)=>{
   if(st.S.taken.includes(p.key)||!st.addItem(p.id,worldSupply(p)))return false;
   st.S.taken.push(p.key);return true;
 };
 assert.deepEqual(collectCrateLoot(crate,story.S.taken,p=>take(story,p)),{got:[crate.loot[0].n],left:1});
 assert.deepEqual(remainingCrateLoot(crate,story.S.taken),[crate.loot[1]]);
 const saved=createStory(JSON.parse(JSON.stringify(story.S)));
 const key=crateKey(crate,crate.loot[0]);
 assert.equal(saved.S.taken.filter(k=>k===key).length,1);
 assert.deepEqual(collectCrateLoot(crate,saved.S.taken,p=>take(saved,p)),{got:[],left:1});
 // Make a whole slot available, then claim precisely the remaining item.
 saved.S.bag.splice(1,1);
 assert.deepEqual(collectCrateLoot(crate,saved.S.taken,p=>take(saved,p)),{got:[crate.loot[1].n],left:0});
 assert.deepEqual(collectCrateLoot(crate,saved.S.taken,p=>take(saved,p)),{got:[],left:0});
 assert.equal(new Set(saved.S.taken).size,2);
});
