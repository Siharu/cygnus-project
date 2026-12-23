import {test} from 'node:test';
import assert from 'node:assert/strict';
import {verifyRidgeRoad,ridgeRoadBlocked,verifyRidgeFootAccess} from '../src/station/story/ridge_route.js';
const fixture=(expanded=true)=>{const S={flags:{chapterOne:true,chapterExpanded:expanded},settings:{},notes:[]};return {S,flag(k){S.flags[k]=true},record(n){S.notes.push(n)}}};
test('new chapter requires only the actual east obstacle before ridge, not optional routes or legacy saves',()=>{
 const s=fixture();assert.ok(ridgeRoadBlocked(s.S,0,3));assert.ok(!ridgeRoadBlocked(s.S,0,6));assert.ok(!ridgeRoadBlocked(fixture(false).S,0,3));
 assert.ok(!verifyRidgeRoad(s,{x:-32,z:16.4,n:'Road blockade'},{map:0,room:-1}));
 assert.ok(!verifyRidgeRoad(s,{x:34,z:16.4,n:'Road blockade'},{map:0,room:9}));
 assert.ok(verifyRidgeRoad(s,{x:34,z:16.4,n:'Road blockade'},{map:0,room:-1}));
 assert.equal(s.S.notes.length,1);assert.ok(!ridgeRoadBlocked(s.S,0,3));
 assert.ok(!verifyRidgeRoad(s,{x:34,z:16.4,n:'Road blockade'},{map:0,room:-1}));
});
test('actual road use only records foot access, not safety',()=>{
 const s=fixture();assert.ok(!verifyRidgeFootAccess(s,{from:0,to:3,walkedExit:false}));assert.ok(!verifyRidgeFootAccess(s,{from:0,to:3,walkedExit:true,dev:true}));
 assert.ok(verifyRidgeFootAccess(s,{from:0,to:3,walkedExit:true}));
 assert.match(s.S.notes[0].text,/not established/);assert.ok(!verifyRidgeFootAccess(s,{from:0,to:3,walkedExit:true}));
});
import {verifyCityRoadEdge} from '../src/station/story/ridge_route.js';
test('city road-edge evidence needs a nearby actual exterior inspection',()=>{
 const s=fixture();
 assert.equal(verifyCityRoadEdge(s,{map:2,room:9,x:0,z:797}),false);
 assert.equal(verifyCityRoadEdge(s,{map:2,room:-1,x:20,z:797}),false);
 assert.equal(verifyCityRoadEdge(s,{map:2,room:-1,x:0,z:797}),true);
 assert.match(s.S.notes[0].text,/not a verified route/);
 assert.equal(verifyCityRoadEdge(s,{map:2,room:-1,x:0,z:797}),false);
});
