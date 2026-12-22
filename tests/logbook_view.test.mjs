import test from 'node:test';
import assert from 'node:assert/strict';
import {logEntries,logFilters,visibleLogEntries,markLogEntry,freshLogEntry} from '../src/station/story/logbook_view.js';
const fixture=()=>({read:{},notes:[{id:'old',title:'Door',cat:'Places',received:1,pinned:true},{id:'new',title:'Coat',cat:'People',received:7},{id:'msg-in1',title:'Reply',cat:'Reports',received:5},{id:'tx-out1',title:'Filed',cat:'Transmissions',received:4},{id:'lost',title:'Orphan report',cat:'Reports',received:3},{id:'private',title:'My note',cat:'Field notes',received:9,disposition:'private'}],msgs:[{id:'in1',dir:'in',title:'Reply',received:5,read:false},{id:'out1',dir:'out',title:'Filed',created:4}]});
test('the index keeps private notes, pinned order and each category; filters do not mutate state',()=>{
 const S=fixture(),before=JSON.stringify(S),list=logEntries(S,'Evidence');assert.deepEqual(list.map(e=>e.key),['n:old','n:private','n:new']);assert.ok(logFilters('Evidence',list).some(([k])=>k==='cat:Places'));assert.deepEqual(visibleLogEntries('Evidence',list,'@pinned').map(e=>e.key),['n:old']);assert.deepEqual(visibleLogEntries('Evidence',list,'cat:People').map(e=>e.key),['n:new']);assert.equal(JSON.stringify(S),before);
});
test('Radio deduplicates persisted message copies and preserves orphan reports',()=>{
 const S=fixture(),list=logEntries(S,'Radio');assert.deepEqual(list.map(e=>e.key),['m:in1','m:out1','n:lost']);assert.deepEqual(visibleLogEntries('Radio',list,'@in').map(e=>e.key),['m:in1']);assert.deepEqual(visibleLogEntries('Radio',list,'@records').map(e=>e.key),['n:lost']);assert.equal(freshLogEntry(S,list[0]),true);assert.equal(markLogEntry(S,null),false);assert.equal(S.msgs[0].read,false);assert.equal(markLogEntry(S,list[0]),true);assert.equal(freshLogEntry(S,list[0]),false);assert.equal(markLogEntry(S,list[0]),false);
});
test('Journal shows only explicitly opened mystery IDs and ignores unknown ones',()=>{
 const S=fixture();assert.deepEqual(logEntries(S,'Journal',['shown','bad'],[{id:'shown',title:'Question'},{id:'locked',title:'Locked'}]).map(e=>e.key),['q:shown']);
});
