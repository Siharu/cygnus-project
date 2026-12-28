import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh} from '../src/station/story/core.js';
import {checkpointName,checkpointSummary} from '../src/station/story/checkpoint_label.js';
import {receiverLogPath,fieldHelpCandidate} from '../src/station/story/field_help.js';

test('checkpoint labels identify actual saved location, active objective and elapsed time without inventing destinations',()=>{
 const st=fresh();st.player={map:0,room:9,building:'cottage',x:0,z:0};st.savedAt=Date.UTC(2026,11,28);st.play=123;
 const c=checkpointSummary(st);
 assert.equal(checkpointName('backup'),'Previous autosave');
 assert.equal(checkpointName('slot2'),'Slot 2');
 assert.equal(c.location,'Relay station · Operator cottage');
 assert.equal(c.time,'2m 03s played');
 assert.ok(c.objective);assert.notEqual(c.stamp,'Save time unknown');
 for(const [room,label] of [[0,'floor 1'],[1,'floor 2'],[2,'floor 3']]){
  st.player={map:0,room};assert.match(checkpointSummary(st).location,new RegExp(label));
 }
 st.player={map:99,room:-1};assert.equal(checkpointSummary(st).location,'Field location');
 st.savedAt=undefined;assert.equal(checkpointSummary(st).stamp,'Save time unknown');
});

test('receiver path uses actual LOG and Logbook labels, supports custom bind, does not offer locked assignment',()=>{
 assert.equal(receiverLogPath({assignment:true}),'Tab → LOG → Logbook (Assignment)');
 assert.equal(receiverLogPath({logKey:'U'}),'U → LOG → Logbook');
 assert.equal(receiverLogPath({touch:true,assignment:true}),'RX → LOG → Logbook (Assignment)');
 const locked=fieldHelpCandidate({eligible:true,touch:true,tools:{},guide:{},flags:{}});
 assert.equal(locked.id,'status');assert.doesNotMatch(locked.text,/Logbook/);
});
