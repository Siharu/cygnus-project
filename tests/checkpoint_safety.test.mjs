import test from 'node:test';
import assert from 'node:assert/strict';
import {checkpointReason} from '../src/station/story/checkpoint_safety.js';
const ready={begun:true},actor={started:true};
test('ordinary play, including a diagnostic display preference, can save',()=>{assert.equal(checkpointReason(ready,actor),'');assert.equal(checkpointReason({...ready,dev:true},actor),'');});
test('unsafe lifecycle, actor and explicit sandbox all reject checkpoints',()=>{for(const k of ['beginning','loading','restoreFailed','leaving','intro'])assert.ok(checkpointReason({...ready,[k]:true},actor),k);assert.ok(checkpointReason({begun:false},actor));for(const k of ['busy','fainted','rope'])assert.ok(checkpointReason(ready,{...actor,[k]:true}),k);assert.ok(checkpointReason(ready,{started:false}));for(const k of ['danger','pursuit','exitDanger','sandbox'])assert.ok(checkpointReason(ready,actor,{[k]:true}),k);});
