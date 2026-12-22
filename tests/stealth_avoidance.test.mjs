import test from 'node:test';
import assert from 'node:assert/strict';
import {readEnv,hearR,evaluateSenses,createMemory,stepAlert} from '../src/station/enemy_senses.js';
import {ENEMY_PROFILES} from '../src/station/enemy_roster.js';

const actor={x:0,z:0,hx:1,hz:0,alert:'idle'};
const player={x:7,z:0,moving:false,run:false,sneak:false};
const daylight=readEnv({daylight:1,rain:0,wind:1});
const night=readEnv({daylight:0,rain:0,wind:1,lampFactor:1});
const sense=(opts={})=>evaluateSenses({actor,player,env:daylight,lights:[],profile:ENEMY_PROFILES.skoth,...opts});

test('lamp-off does not erase daylight or a working lamp pool; a dark field lamp still matters',()=>{
 const bright=['off','low','high'].map(lampMode=>sense({lampMode}).sightRange);
 assert.equal(bright[0],bright[1]);assert.equal(bright[1],bright[2]);
 const dark=['off','low','high'].map(lampMode=>sense({env:night,lampMode}).sightRange);
 assert.ok(dark[0]<dark[1]&&dark[1]<dark[2]);
 const lights=[{x:7,z:0,I:1,R:12}];
 assert.equal(sense({env:night,lights,lampMode:'off'}).playerLit,true);
 assert.equal(sense({env:night,lights,lampMode:'off'}).sightRange,sense({env:night,lights,lampMode:'low'}).sightRange);
});

test('crouch reduces visible silhouette without invisibility at close range; blind/deaf traits remain distinct',()=>{
 const standing=sense({player:{...player,x:10}});
 const crouched=sense({player:{...player,x:10,sneak:true}});
 assert.ok(standing.sightRange>crouched.sightRange);
 assert.equal(standing.seen,true);assert.equal(crouched.seen,false);
 assert.equal(sense({player:{...player,x:-1,sneak:true}}).seen,true,'close proximity remains visible even behind');
 assert.equal(sense({profile:{...ENEMY_PROFILES.skoth,sight:0},player:{...player,x:.5}}).seen,false);
 assert.equal(sense({profile:{...ENEMY_PROFILES.skoth,hear:{run:0,walk:0,sneak:0}},player:{...player,x:.5,moving:true,noise:1}}).heard,false);
});

test('grass muffles footprints, gravel/wet are louder, and physical cover muffles rather than erases sound',()=>{
 const base={run:10,walk:5,sneak:2};
 const opts={moving:true,sneak:true};
 assert.ok(hearR(base,{...opts,surface:'grass'})<hearR(base,opts));
 assert.ok(hearR(base,{...opts,surface:'gravel'})>hearR(base,opts));
 assert.ok(hearR(base,{...opts,surface:'wet'})>hearR(base,opts));
 assert.equal(hearR(base,{moving:false}),0);
 assert.equal(hearR(base,{moving:false,noise:1}),10,'stationary fight is noisy');
 assert.equal(hearR({run:0,walk:0,sneak:0},{moving:false,noise:1}),0,'deaf remains deaf');
 const world={boxes:[{x:3,z:0,rx:.2,rz:2}]};
 const runner={...player,moving:true,run:true};
 assert.equal(sense({player:runner}).heard,true);
 const blocked=sense({player:runner,world});
 assert.equal(blocked.seen,false);assert.equal(blocked.heard,false);
 assert.equal(sense({player:{...runner,x:4},world}).heard,true,'nearby loud sound can carry around cover');
});

test('suspicion needs sustained evidence, fades behind cover and remembers only the last known point',()=>{
 const m=createMemory(),profile=ENEMY_PROFILES.skoth;
 const at={actorX:0,actorZ:0,homeX:0,homeZ:0,playerX:8,playerZ:1};
 const glimpse={sensed:true,seen:true,confidence:.5};
 const lost={sensed:false,seen:false};
 assert.equal(stepAlert(m,glimpse,profile,.1,at).alert,'notice');
 stepAlert(m,glimpse,profile,1,at);
 const before=m.noticeT;
 const away={...at,playerX:50,playerZ:50};
 assert.equal(stepAlert(m,lost,profile,.9,away).alert,'notice');
 assert.ok(m.noticeT>before,'losing evidence restores warning time');
 assert.deepEqual([m.lastX,m.lastZ],[8,1]);
 assert.equal(stepAlert(m,glimpse,profile,.2,at).alert,'notice');
 const search=stepAlert(m,lost,profile,1.2,away);
 assert.equal(search.alert,'search');assert.deepEqual([search.targetX,search.targetZ],[8,1]);
 for(const [x,z] of m.sweeps)assert.ok(Math.hypot(x-8,z-1)<5);
 const exit=stepAlert(m,lost,profile,10,away);
 assert.equal(exit.alert,'return');assert.deepEqual([exit.targetX,exit.targetZ],[0,0]);
});
