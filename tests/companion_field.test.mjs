import test from 'node:test';
import assert from 'node:assert/strict';
import {fieldSkill,fieldCue,sampleTrail,scoutReport,intercept,escapeFocus} from '../src/station/companion_field.js';
import {createBrainDriver} from '../assets/companion/brain_driver.js';
import {completeTrip} from '../src/station/companion_trust.js';
import {createStory,createSaves} from '../src/station/story/core.js';

const player={x:0,z:0,hx:1,hz:0};
test('field skills grow with individual care, bond and safe expeditions',()=>{
 const s={flags:{},companions:{shu:{tier:0}}};
 assert.equal(fieldSkill(s,'Shu'),0);
 s.flags.careShu=2;s.companions.shu.tier=1;
 assert.equal(fieldSkill(s,'Shu'),1);
 assert.equal(fieldSkill(s,'Bimo'),0);
 s.flags.tripsSurvived=6;s.companions.shu.tier=3;
 assert.equal(fieldSkill(s,'Shu'),3);
});
test('Shu warns before the crossing and hisses up close, Bimo guards the rear',()=>{
 const t={dist:41,presenceOnly:true};
 assert.equal(fieldCue('Shu',player,t,0),'freeze');
 assert.equal(fieldCue('Shu',player,{dist:29},0),undefined);
 assert.equal(fieldCue('Shu',player,{dist:29},3),'freeze');
 assert.equal(fieldCue('Shu',player,{dist:7},0),'hiss');
 assert.equal(fieldCue('Bimo',player,{x:4,z:0,dist:4},0),undefined);
 assert.equal(fieldCue('Bimo',player,{x:-4,z:0,dist:4},0),'growl');
});
test('scout only reports finds on ground he visited',()=>{
 const run={x:20,z:0},q={x:18,z:1,n:'Dried apples',t:'c'};
 sampleTrail(run,player,null,[q],[q],q);
 assert.match(scoutReport(run),/short/);
 sampleTrail(run,run,null,[q],[q],q);
 assert.match(scoutReport(run),/human scent.*blood.*dried apples/);
 assert.doesNotMatch(scoutReport(run),/moving/);
});
test('Bimo crosses ordinary follow radius and returns on release',()=>{
 const b=createBrainDriver({kind:'bimo',radius:.42,maxSpeed:8,rnd:()=>.5});
 const ctx={drifter:player,P:player,zone:'m2',others:[],scene:'searchGround',destination:{x:20,z:0},col(){},clamp(){}};
 const step=()=>b.stepNav({pos:{x:12,z:0},heading:{x:1,z:0},dt:.05,ctx});
 assert.ok(step().moveDir.x>0);
 ctx.scene=null;
 assert.ok(step().moveDir.x<0);
});


test('legacy trust carries over and only the returning partner gains experience across saves',()=>{
 const story=createStory();
 const s=story.S;
 s.flags.tripsSurvived=1;
 s.companion='Shu';
 assert.equal(completeTrip(s),null);
 story.depart();
 assert.equal(completeTrip(s).level,1);
 story.returnToBase();
 const slots=new Map();
 const saves=createSaves({getItem:k=>slots.get(k),setItem:(k,v)=>slots.set(k,v),removeItem:k=>slots.delete(k)});
 assert.ok(saves.write('auto',s));
 const restored=createStory(saves.read('auto')).S;
 assert.deepEqual(restored.flags.fieldTrips,{Bimo:1,Shu:2});
 assert.equal(fieldSkill(restored,'Shu'),.5);
 assert.equal(fieldSkill(restored,'Bimo'),0);
});

test('an emergency distraction cancels one wind-up without damage and respects recovery',()=>{
 const actor={kind:'jawie',mesh:{visible:true},atkT:.4,cool:0,x:2,z:0,hp:5};
 const actors=[actor,{...actor}];
 const tryCall=ready=>intercept(actors,{jawie:{category:'husk'}},player,{x:-1,z:1},ready);
 assert.equal(tryCall(true),'distracted');
 assert.equal(actor.atkT,0);
 assert.equal(actor.hp,5);
 assert.equal(tryCall(false),'recovering');
 assert.equal(actors[1].atkT,.4);
 actors[1].phase=true;
 assert.equal(tryCall(true),'clear');
});
test('city story takes priority over scouting until the rope escape',()=>{
 const s={flags:{chapterOne:true,sighted:true}};
 assert.ok(escapeFocus(s,2));
 assert.ok(!escapeFocus(s,0));
 s.flags.escaped=true;
 assert.ok(!escapeFocus(s,2));
});

test('Shu holds a warning pose at the edge of the ordinary follow radius',()=>{
 const b=createBrainDriver({kind:'shu',radius:.28,maxSpeed:6,rnd:()=>.5});
 const ctx={drifter:player,P:player,zone:'m2',others:[],scene:'fieldWatch',target:{x:0,z:36},warning:'scent_husk',holdWatch:true,col(){},clamp(){}};
 const r=b.stepNav({pos:{x:0,z:-7},heading:{x:0,z:1},dt:.05,ctx});
 assert.equal(r.intent.action,'scent_husk');
 assert.equal(r.intent.lookAt,ctx.target);
 assert.ok(!r.moveDir);
});

test('an undiscovered hidden passage cannot be named in a companion scout report',()=>{
 const run={x:2,z:0},dog={x:0,z:0},hidden={x:1,z:0,t:'f',n:'Concealed opening',hiddenPassage:true},ordinary={x:3,z:0,t:'f',n:'Ordinary trail'};
 sampleTrail(run,dog,null,[hidden,ordinary],[],null);
 assert.equal(run.route,ordinary);
 assert.ok(!scoutReport(run).includes(hidden.n));
});
