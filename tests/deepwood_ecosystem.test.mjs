import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {forageType,forageWait,claimForage} from '../src/station/story/resources.js';
import {hasArt} from '../src/station/story/items.js';
import {DEEPWOOD_FRUIT_SITES} from '../src/station/deepwood_fruit_data.js';
test('every Deepwood wild harvest works via ordinary resource action and preserves separate saved state',()=>{
 const s={flags:{}},bag=[];
 const add=(id,def)=>{bag.push({id,def});return true;};
 for(const q of DEEPWOOD_FRUIT_SITES){
  const t=forageType(q.id);assert.equal(t.location,'deepwood');
  assert.ok(hasArt(t.id));assert.ok(fs.existsSync(new URL('../assets/game/props/'+t.id+'.png',import.meta.url)));
  assert.equal(forageWait(s,q.id,8),0);
  assert.equal(claimForage(s,q.id,8,()=>false).status,'full');
  assert.equal(forageWait(s,q.id,8),0);
  assert.equal(claimForage(s,q.id,8,add).status,'taken');
  assert.equal(claimForage(s,q.id,8,add).status,'empty');
  assert.equal(forageWait(JSON.parse(JSON.stringify(s)),q.id,8),t.days);
  assert.equal(forageWait(s,q.id,8+t.days),0);
 }
 assert.equal(bag.length,DEEPWOOD_FRUIT_SITES.length);
 assert.equal(forageType('berry-west').id,'silvan_berries');
 assert.equal(forageType('not-a-plant'),null);
});
test('live map includes fruit interactions, collisions and updates; forest animals update through weather and player positions',()=>{
 const scene=fs.readFileSync(new URL('../src/station/deepwood.js',import.meta.url),'utf8');
 const main=fs.readFileSync(new URL('../src/station/main.js',import.meta.url),'utf8');
 assert.match(scene,/\.\.\.fruit\.objects/);
 assert.match(scene,/concat\(rockSites,fruit\.solids\)/);
 assert.match(scene,/fruit\.update\(opts\?\.story,TOD\)/);
 assert.match(scene,/wildlife\.update\(t,cam,W,TOD,opts\?\.player,\{\.\.\.opts,irradiance:wildlifeIrradiance,shadowWeight:cast.weight\}\)/);
 assert.match(main,/player:P,pals:livePals,dt,story:G\?\.story\.S,camera:cam,storm:ENV\.wx\.storm/);
});

test('owl mascot quip is a saved one-time sighting and not a map-entry trigger',()=>{
 const story=fs.readFileSync(new URL('../src/station/story/game.js',import.meta.url),'utf8');
 const main=fs.readFileSync(new URL('../src/station/main.js',import.meta.url),'utf8');
 assert.match(story,/free&&performance\.now\(\)>=revealAt&&a.map===8&&a.room<0&&!f.deepwoodOwlSeen&&api.deepwoodOwlSighting\?\.\(\)/);
 assert.match(story,/story.flag\('deepwoodOwlSeen'\);dirty=true;[\s\S]*?api.toast\('Oh look, our mascot. Hah…'\)/);
 assert.match(main,/deepwoodOwlSighting:\(\)=>MAP===8&&IN<0&&!!DEEPWOOD\?\.owlSighting\(\)/);
});
