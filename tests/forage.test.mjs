import test from 'node:test';
import assert from 'node:assert/strict';
import { FORAGE_TYPES,FORAGE_SITES,forageType,forageWait,claimForage,prepareMushrooms,COOKED_MUSHROOMS } from '../src/station/story/resources.js';
import { FORAGE_ART_IDS,resolveForageSites } from '../src/station/forage_art.js';
import { hasArt,kindOf } from '../src/station/story/items.js';

test('each harvest is finite, per-patch, and cannot refill before its saved regrowth day',()=>{
  let s={flags:{}},got=[];
  for(const p of FORAGE_SITES){
    const type=forageType(p.id);
    assert.equal(forageWait(s,p.id,9),0);
    let result=claimForage(s,p.id,9,(id,def)=>{got.push(id);return true;});
    assert.equal(result.status,'taken');
    assert.equal(result.wait,type.days);
    assert.equal(forageWait(s,p.id,9),type.days);
    assert.equal(claimForage(s,p.id,9,()=>true).status,'empty');
    s=JSON.parse(JSON.stringify(s)); // unload/revisit or save/load
    assert.equal(claimForage(s,p.id,8,()=>true).status,'empty');
    assert.equal(forageWait(s,p.id,9+type.days-1),1);
    assert.equal(claimForage(s,p.id,9+type.days,()=>true).status,'taken');
  }
  assert.equal(got.length,FORAGE_SITES.length);
  assert.deepEqual(new Set(got),new Set(Object.values(FORAGE_TYPES).map(t=>t.id)));
});
test('full bags and unknown locations do not consume resources',()=>{
  const s={flags:{}};
  assert.equal(claimForage(s,'berry-west',0,()=>false).status,'full');
  assert.equal(forageWait(s,'berry-west',0),0);
  assert.equal(claimForage(s,'not-a-site',0,()=>true).status,'unknown');
  assert.deepEqual(s.flags,{});
});
test('forage cannot substitute for water; mushrooms must be cooked before they provide food',()=>{
  for(const type of ['fruit','berry']){
    assert.equal(kindOf(FORAGE_TYPES[type].def),'Food');
    assert.equal(FORAGE_TYPES[type].def.use.water,0);
  }
  const raw=FORAGE_TYPES.mushroom.id;
  assert.equal(FORAGE_TYPES.mushroom.def.use,undefined);
  let qty=2,cooked=0,blocked=true;
  const story={get S(){return {bag:qty?[{id:raw,qty}]:[]}},removeItem(){if(!qty)return false;qty--;return true},addItem(id){if(id===raw){qty++;return true}if(blocked)return false;cooked++;return true}};
  assert.equal(prepareMushrooms(story),'full');assert.equal(qty,2);assert.equal(cooked,0);
  blocked=false;assert.equal(prepareMushrooms(story),'cooked');assert.equal(qty,1);assert.equal(cooked,1);
  assert.equal(COOKED_MUSHROOMS.def.use.water,0);assert.equal(kindOf(COOKED_MUSHROOMS.def),'Food');
  assert.ok(FORAGE_ART_IDS.every(hasArt));
});
test('sites reserve space beside the walkable trail, not inside the river or a landmark',()=>{
  const avoid=(x,z)=>Math.hypot(x-19,z-16)<3;
  const path={trailAtX:x=>[x,11],trailD:(x,z)=>Math.abs(z-11),riverD:(x,z)=>Math.abs(z)-4,riverCenter:()=>0,avoid};
  const sites=resolveForageSites(path);
  assert.equal(sites.length,FORAGE_SITES.length);
  for(let i=0;i<sites.length;i++){
    const p=sites[i];
    assert.ok(!avoid(p.lx,p.lz)&&!avoid(p.ix,p.iz));
    assert.ok(path.riverD(p.lx,p.lz)>=2.2);assert.ok(path.riverD(p.ix,p.iz)>=1.7);
    assert.ok(path.trailD(p.ix,p.iz)<=6);assert.ok(path.trailD(p.lx,p.lz)>=2.5);
    assert.ok(Math.abs(Math.abs(p.iz-p.lz)-1.5)<1e-8);
    assert.ok(sites.slice(0,i).every(q=>Math.hypot(q.lx-p.lx,q.lz-p.lz)>=9));
  }
});

import {createStory,migrate} from '../src/station/story/core.js';
test('previous experimental harvest notes no longer predict the regrowth date',()=>{
 const st=createStory();
 const old='A small harvest here in Silvan. Leave the rest to regrow; return after 3 days. These need cooking first.';
 st.record({id:'forage-silvan_mushrooms',cat:'Field notes',title:'Woodland mushrooms',text:old});
 st.record({id:'my-own-note',cat:'Field notes',title:'My note',text:old});
 st.S.flags['forage:caps-west']=2;
 const saved=migrate(JSON.parse(JSON.stringify(st.S)));
 assert.equal(saved.notes.find(n=>n.id==='forage-silvan_mushrooms').text,'A small harvest here in Silvan. Not much ripe today. These need cooking first.');
 assert.equal(saved.notes.find(n=>n.id==='my-own-note').text,old);
 assert.equal(forageWait(saved,'caps-west',3),2);
});
