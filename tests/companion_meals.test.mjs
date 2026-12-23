import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createStory,migrate} from '../src/station/story/core.js';
import {initialMealPending,initialMealStatus,feedInitialMeal,mealReminder} from '../src/station/story/companion_meals.js';
import {assignmentEntries,selectAssignment,guide,currentGuide} from '../src/station/story/guide.js';
const at={map:0,room:-1,x:0,z:0};
function known(){let s=createStory(); ['chapterOne','bimoOutside','shuMet'].forEach(k=>s.flag(k));return s;}
test('initial meal is optional and only after both companions are found',()=>{
 const s=createStory();s.flag('chapterOne');assert.equal(initialMealPending(s.S,'Bimo'),false);assert.equal(mealReminder(s.S),null);
 s.flag('bimoOutside');s.flag('shuMet');assert.deepEqual(initialMealStatus(s.S).pending,['Bimo','Shu']);assert.match(mealReminder(s.S).text,/feed them/);
 const g=currentGuide(s.S,at);assert.equal(selectAssignment(s.S,'companion-meal',at),true);
 assert.deepEqual(guide(s.S,at).target,{pal:'Bimo'});assert.deepEqual(currentGuide(s.S,at),g);
});
test('ration fed once per animal persists and does not consume inventory',()=>{
 let s=known(),calls=[];const bag=JSON.stringify(s.S.bag),api={feedPal:n=>calls.push(n)};
 assert.equal(feedInitialMeal(s,'Bimo',api),true);assert.equal(feedInitialMeal(s,'Bimo',api),false);
 s=createStory(migrate(JSON.parse(JSON.stringify(s.S))));assert.equal(feedInitialMeal(s,'Bimo',api),false);
 assert.equal(feedInitialMeal(s,'Shu',api),true);assert.deepEqual(calls,['Bimo','Shu']);
 assert.equal(JSON.stringify(s.S.bag),bag);assert.equal(initialMealStatus(s.S).fed,2);
 assert.equal(assignmentEntries(s.S,at).find(e=>e.id==='companion-meal').status,'completed');
 s.flag('encounter');assert.equal(assignmentEntries(s.S,at).find(e=>e.id==='companion-meal').status,'completed');
});
test('away companion cannot be fed remotely; post-city reminder respects checked state',()=>{
 const s=known();s.S.bimoExp={rem:1};assert.equal(initialMealPending(s.S,'Bimo'),false);
 assert.equal(initialMealPending(s.S,'Shu'),true);s.flag('encounter');assert.equal(initialMealPending(s.S,'Shu'),false);
 s.flag('cityCall');assert.match(mealReminder(s.S).text,/check on Bimo and Shu/);
 s.flag('beat_returnMealHint');assert.equal(mealReminder(s.S),null);
});

test('a failed physical offer does not consume a ration or claim a meal',()=>{
 const s=known(),barks=[];
 assert.equal(feedInitialMeal(s,'Shu',{feedPal:()=>false,toast:t=>barks.push(t)}),false);
 assert.equal(initialMealPending(s.S,'Shu'),true);assert.deepEqual(barks,[]);
 assert.ok(feedInitialMeal(s,'Shu',{feedPal:()=>true,toast:t=>barks.push(t)}));
 assert.deepEqual(barks,['Here you go, Shu.']);
 const reader=known();reader.flag('shiftFinds',['ration']);
 assert.ok(feedInitialMeal(reader,'Shu',{feedPal:()=>true,toast:t=>barks.push(t)}));
 assert.match(barks[1],/Half a cup/);
});
