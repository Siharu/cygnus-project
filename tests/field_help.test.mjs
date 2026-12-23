import test from 'node:test';
import assert from 'node:assert/strict';
import {fieldHelpCandidate,fieldHelpFlag,fieldReserves} from '../src/station/story/field_help.js';
const base={eligible:true,guide:{title:'Find the operators'},tools:{},flags:{},vit:{food:.8,water:.7},marker:{x:5,y:6}};
test('no field help without active safe free-world context and objective',()=>{
 assert.equal(fieldHelpCandidate({...base,eligible:false}),null);
 assert.equal(fieldHelpCandidate({...base,guide:null}),null);
});
test('status is taught separately from health and does not reveal story information',()=>{
 const hint=fieldHelpCandidate(base);
 assert.equal(hint.id,'status');assert.match(hint.text,/radio signal, not health/);
 assert.match(fieldHelpCandidate({...base,touch:true}).text,/Tap/);
});
test('needs are urgent and show when relevant, no future unlocks are introduced',()=>{
 const low=fieldHelpCandidate({...base,vit:{food:.29,water:.7}});
 assert.equal(low.id,'reserves');
 assert.match(low.text,/not a countdown/);
 const damp=fieldHelpCandidate({...base,ex:{any:true,wet:1}});
 assert.equal(damp.id,'exposure');
 assert.match(damp.text,/Find shelter/);
});
test('saved dismissals retire only that lesson, controls respect rebind and touch',()=>{
 const flags={[fieldHelpFlag('status')]:true};
 const hint=fieldHelpCandidate({...base,flags,hasFocus:true,keys:{act:'Z',focus:'F'}});
 assert.equal(hint.id,'interact');assert.match(hint.text,/ Z /);assert.match(hint.text,/ F /);
 assert.match(fieldHelpCandidate({...base,flags,hasFocus:true,touch:true}).text,/NEXT/);
 flags[fieldHelpFlag('interact')]=true;
 assert.equal(fieldHelpCandidate({...base,flags}).id,'marker');
 flags[fieldHelpFlag('marker')]=true;
 assert.equal(fieldHelpCandidate({...base,flags}),null);
 assert.equal(fieldHelpCandidate({...base,flags,tools:{compass:true}}).id,'compass');
 flags[fieldHelpFlag('compass')]=true;
 assert.equal(fieldHelpCandidate({...base,flags,tools:{compass:true,bag:true}}).id,'bag');
});
test('reserve bars show precise threshold warning and both values on demand, clamp malformed values',()=>{
 assert.deepEqual(fieldReserves({food:.8,water:.7}),[]);
 assert.deepEqual(fieldReserves({food:.349,water:.999}),[{key:'food',percent:35,level:'low'},{key:'water',percent:100,level:'normal'}]);
 assert.deepEqual(fieldReserves({food:1.1,water:NaN},true),[{key:'food',percent:100,level:'normal'}]);
 assert.deepEqual(fieldReserves({food:.199,water:-.2},true),[{key:'food',percent:20,level:'crit'},{key:'water',percent:0,level:'crit'}]);
});
