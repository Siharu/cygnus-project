import test from 'node:test';
import assert from 'node:assert/strict';
import {beginPlayerStagger,isPlayerStaggered,staggerPace,staggerLean,clearPlayerStagger,STAGGER_GRACE} from '../src/station/player_stagger.js';
test('pound causes a brief recoverable stumble with no HP mutation',()=>{
 const p={hp:4};
 assert.equal(beginPlayerStagger(p,2,.72,3,4),true);
 assert.equal(p.hp,4);assert.equal(p.staggerX,.6);assert.equal(p.staggerZ,.8);
 assert.ok(isPlayerStaggered(p,2));assert.equal(staggerPace(p,2),.26);
 assert.ok(staggerPace(p,2.55)>.26);assert.equal(staggerPace(p,2.72),1);
 assert.ok(staggerLean(p,2.3)>0);assert.equal(staggerLean(p,2.3,true),0);
});
test('a packed encounter cannot keep the player indefinitely staggered',()=>{
 const p={};assert.ok(beginPlayerStagger(p,0,10,1,0));assert.equal(p.staggerUntil,.85);
 assert.equal(beginPlayerStagger(p,.8,.72,1,0),false);
 assert.equal(beginPlayerStagger(p,.85+STAGGER_GRACE-.01,.72,1,0),false);
 assert.equal(staggerPace(p,.9),1);
 assert.ok(beginPlayerStagger(p,.85+STAGGER_GRACE,.72,1,0));
 clearPlayerStagger(p);assert.equal(staggerPace(p,3),1);
});
