import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../lib/three-r187/build/three.module.js';
import {readFileSync} from 'node:fs';
import {createStory,fresh,migrate,BAG_SLOTS} from '../src/station/story/core.js';
import {ITEMS} from '../src/station/story/content.js';
import {SECRET_DEFEATED} from '../src/station/secret_access.js';
import {createSecretSpecimen,SECRET_SPECIMEN} from '../src/station/secret_reward.js';
import {CROWN_SHARD_ID,CROWN_SHARD_CLAIMED,CROWN_SHARD_DEF,claimCrownShard,activeMeleeWeapon,equipMeleeWeapon,weaponMeleeConfig,crownShardPixels} from '../src/station/secret_weapon.js';
import {MELEE_CFG,createMeleeState,setMeleeConfig,beginCharge,releaseCharge,stepMelee} from '../src/station/combat_melee.js';
import {crowbarPose,composeCrowbarPixels,CROWBAR_SIDE_PAD} from '../src/station/drifter_crowbar.js';

test('weapon claim requires victory, is single and respects full bag and prior specimen notes',()=>{
 const story=createStory(fresh());
 assert.equal(claimCrownShard(story),false);
 assert.equal(equipMeleeWeapon(story.S,CROWN_SHARD_ID),false);
 story.flag(SECRET_DEFEATED,true);
 story.flag('optionalFieldSpecimenRecorded',true); // older experimental observation is not a claim
 story.S.bag=Array.from({length:BAG_SLOTS},(_,i)=>({id:'filler'+i,qty:1,def:{n:'filler',cat:'Supplies'}}));
 assert.equal(claimCrownShard(story),false);assert.equal(story.S.flags[CROWN_SHARD_CLAIMED],undefined);
 story.S.bag.pop();assert.equal(claimCrownShard(story),true);
 assert.equal(SECRET_SPECIMEN,CROWN_SHARD_CLAIMED);
 assert.equal(story.S.bag.filter(i=>i.id===CROWN_SHARD_ID).length,1);
 assert.equal(claimCrownShard(story),false);
 assert.equal(story.removeItem(CROWN_SHARD_ID),false);
 assert.equal(activeMeleeWeapon(story.S),null);
 assert.ok(equipMeleeWeapon(story.S,CROWN_SHARD_ID));
 assert.equal(activeMeleeWeapon(story.S),CROWN_SHARD_ID);
 assert.equal(story.S.bag.some(i=>i.id==='crowbar'),false);
 assert.equal(ITEMS[CROWN_SHARD_ID],CROWN_SHARD_DEF);
 assert.ok(equipMeleeWeapon(story.S,null));assert.equal(activeMeleeWeapon(story.S),null);
});
test('equip state validates and round-trips through real imports, crowbar remains distinct',()=>{
 const s=createStory(fresh());s.addItem('crowbar');assert.equal(activeMeleeWeapon(s.S),'crowbar');
 s.flag(SECRET_DEFEATED,true);assert.ok(claimCrownShard(s));assert.equal(activeMeleeWeapon(s.S),'crowbar');
 equipMeleeWeapon(s.S,CROWN_SHARD_ID);
 const reloaded=migrate(JSON.parse(JSON.stringify(s.S)));
 assert.equal(activeMeleeWeapon(reloaded),CROWN_SHARD_ID);
 assert.ok(equipMeleeWeapon(reloaded,'crowbar'));assert.equal(activeMeleeWeapon(reloaded),'crowbar');
 const malformed=fresh();malformed.equippedWeapon=CROWN_SHARD_ID;malformed.bag.push({id:CROWN_SHARD_ID,qty:1});
 assert.equal(activeMeleeWeapon(migrate(JSON.parse(JSON.stringify(malformed)))),null);
});
test('shard actual melee config consumes stamina, emits distinct reach/force, preserves normal profile',()=>{
 assert.equal(weaponMeleeConfig(MELEE_CFG,'crowbar'),MELEE_CFG);
 assert.equal(weaponMeleeConfig(MELEE_CFG,null),MELEE_CFG);
 const cfg=weaponMeleeConfig(MELEE_CFG,CROWN_SHARD_ID);
 for(const k of ['quick','heavy']){
  assert(cfg[k].reachCrowbar>MELEE_CFG[k].reachCrowbar);
  assert(cfg[k].dmgCrowbar>MELEE_CFG[k].dmgCrowbar);
  assert(cfg[k].knockbackCrowbar<MELEE_CFG[k].knockbackCrowbar);
  assert(cfg[k].staggerCrowbar<MELEE_CFG[k].staggerCrowbar);
  assert(cfg[k].staminaCost>MELEE_CFG[k].staminaCost);
 }
 assert(cfg.heavy.recovery>MELEE_CFG.heavy.recovery);
 const m=setMeleeConfig(createMeleeState(),cfg);
 assert.ok(beginCharge(m,true));const swing=releaseCharge(m);
 assert.equal(swing.spec,cfg.quick);assert.equal(m.stamina,1-cfg.quick.staminaCost);
 const contact=stepMelee(m,cfg.quick.windup+.01).enterActive;
 assert.ok(contact);assert.equal(contact.spec,cfg.quick);
});
test('native held art is distinctive, physically attached at frame grip and no ordinary tool regression',()=>{
 const base=new Uint8ClampedArray(66*98*4);
 for(let dir=0;dir<8;dir++)for(let f=0;f<6;f++){
  const pose=crowbarPose('swinging',dir,f);
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){const p=((pose.y+j)*66+(pose.x+i))*4;base.set([141,112,93,255],p);}
  const a=composeCrowbarPixels(base,66,98,'swinging',dir,f,null,CROWN_SHARD_ID);
  const b=composeCrowbarPixels(base,66,98,'swinging',dir,f);
  assert.notDeepEqual(a.pixels,b.pixels);
  assert.equal(a.width,66+2*CROWBAR_SIDE_PAD);
  const grip=(pose.y*a.width+pose.x+CROWBAR_SIDE_PAD)*4;
  assert.deepEqual(Array.from(a.pixels.slice(grip,grip+4)),[141,112,93,255]);
  base.fill(0);
 }
 const pixels=crownShardPixels(96,96,{x:25,y:72,angle:-48,length:65});
 assert([...pixels].some(Boolean));
 const png=readFileSync(new URL('../assets/game/props/crown_shard.png',import.meta.url));assert.equal(png.readUInt32BE(16),96);
});
test('physical object is dimensional, placed, visible only after caller reveals it, and disposable',()=>{
 const sc=new T.Scene(),arena={center:{x:8000,z:8000},elev:()=>2,col(){}};
 const object=createSecretSpecimen(T,sc,arena);
 assert.equal(object.visible,false);object.place({x:8003,z:8004});object.setVisible(true);
 assert.equal(object.visible,true);assert.equal(object.group.position.y,2);
 let triangles=0;object.group.traverse(o=>{if(o.isMesh){triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;assert([...o.geometry.attributes.position.array].every(Number.isFinite));}});
 assert.ok(triangles>30&&triangles<1000);
 object.dispose();assert.equal(object.group.parent,null);
});
