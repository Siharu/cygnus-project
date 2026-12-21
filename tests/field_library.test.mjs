import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { layout, locations } from '../src/station/locations.js';
import { disrupted, crossJunction } from '../src/station/ghuul.js';
import { ENEMY_PROFILES } from '../src/station/enemy_roster.js';
import { expand } from '../src/station/city_expand.js';
import { CITY_FOOD } from '../src/station/props.js';
import { SUPPLIES } from '../src/station/city_layout.js';
import { createStory } from '../src/station/story/core.js';

test('every furnished room, exterior and bag asset resolves to a named Blender mesh',()=>{
  const bytes=readFileSync(new URL('../assets/game/locations/field.glb',import.meta.url));
  assert.equal(bytes.toString('ascii',0,4),'glTF');
  const gltf=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
  const names=new Set(gltf.nodes.filter(n=>n.mesh!=null).map(n=>n.name));
  const required=['fieldkit','fieldkit_open',...CITY_FOOD.map(it=>it.id)];
  for(const [key,{size:[w,d]}] of Object.entries(locations)){
    const cells=layout(key,true);
    assert.equal(cells.filter(([id])=>id.endsWith('_floor')).length,w*d);
    assert.equal(cells.filter(([id])=>id.endsWith('_door')).length,1);
    for(const [id] of [...cells,...layout(key,false)])required.push(id);
  }
  for(const name of required)assert.ok(names.has(name),name);
});

test('city rations survive a save round trip and consume one serving',()=>{
  const s=createStory();
  for(const it of CITY_FOOD){
    assert.equal(SUPPLIES.filter(([id])=>id===it.id).length,1);
    assert.ok(s.addItem(it.id,{n:it.n,use:{food:it.food,water:it.water||0}}));
  }
  const restored=createStory(JSON.parse(JSON.stringify(s.S)));
  for(const it of CITY_FOOD){
    restored.S.vit.food=restored.S.vit.water=0;
    assert.ok(restored.useItem(it.id));
    assert.equal(restored.S.vit.food,it.food);
    assert.equal(restored.S.vit.water,it.water||0);
    assert.equal(restored.useItem(it.id),null);
  }
  assert.equal(restored.removeItem('fieldkit'),false);
});

test('Ghuul crosses the lit junction, holds and returns without pursuing',()=>{
  const prof=ENEMY_PROFILES.ghuul_specimen_b;
  assert.ok(prof.boss && prof.presenceOnly && prof.neverChase && prof.patrolSpeed>0);
  const a={x:0,z:-150,homeX:0,homeZ:-150};
  const step=d=>crossJunction(a,.1,d,x=>{a.x+=Math.sign(x-a.x)*.1});
  assert.equal(step(42),false);
  assert.equal(step(18),true);
  assert.ok(expand().lamps.some(([x,z,dead])=>!dead && disrupted(a,{x,z})));
  assert.equal(disrupted(a,{x:0,z:-120}),false);
  assert.equal(disrupted(null,a),false);
  for(let i=0;i<40;i++)step(18);
  assert.equal(step(18),false);
  const before=a.x;
  for(let i=0;i<28;i++)step(18);
  assert.ok(a.x<before);
});

test('every field prop and modular surface has an anchored sprite',()=>{
  const dir=new URL('../assets/game/locations/sprites/',import.meta.url);
  const index=JSON.parse(readFileSync(new URL('anchors.json',dir),'utf8'));
  for(const key of Object.keys(locations)){
    for(const [id] of [...layout(key,true),...layout(key,false)]){
      if(id==='fieldkit'||CITY_FOOD.some(f=>f.id===id))continue;
      const png=readFileSync(new URL(id+'.png',dir));
      const {anchor:[x,y],pixelsPerMetre}=index[id];
      assert.ok(x>=0 && x<png.readUInt32BE(16) && y>=0 && y<png.readUInt32BE(20),id);
      assert.ok(pixelsPerMetre>0,id);
    }
  }
});
