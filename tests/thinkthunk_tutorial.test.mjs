import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderThinkThunk} from '../src/station/story/thinkthunk_ui.js';
import {buildThoughtScene} from '../src/station/story/thinkthunk_content.js';
const scene={key:'survey',title:'The missing shift',intro:'What do I know?',thoughts:[{id:'a',phrase:'Warm mugs',text:'Still warm'}],conclusions:[{id:'b',title:'Interrupted?',report:'Only a possibility.'}]};
test('first survey teaches recall and assessment without extra modal steps',()=>{
 const a=renderThinkThunk(scene,{phase:'reflect'});
 assert.match(a,/id="tt-tutorial"/);assert.match(a,/Select a floating thought/);
 assert.match(a,/data-a="think-thought:a"/);
 assert.doesNotMatch(renderThinkThunk(scene,{phase:'reflect',activeThought:'a'}),/id="tt-tutorial"/);
 const b=renderThinkThunk(scene,{phase:'conclude'});
 assert.match(b,/Choose a possible explanation/);assert.match(b,/data-a="think-submit"[^>]+disabled/);
 const c=renderThinkThunk(scene,{phase:'conclude',selected:'b'});
 assert.doesNotMatch(c,/id="tt-tutorial"/);assert.match(c,/data-a="think-submit"/);
 assert.doesNotMatch(c,/data-a="think-submit"[^>]+disabled/);
});
test('city assessments and read-only recollection never repeat first-use tutorial',()=>{
 assert.doesNotMatch(renderThinkThunk({...scene,key:'cityCall'},{phase:'reflect'}),/id="tt-tutorial"/);
 assert.doesNotMatch(renderThinkThunk(scene,{phase:'review',reviewOnly:true,selected:'b'}),/id="tt-tutorial"/);
});

test('Drifter speaks to himself, with tutorial guidance kept separate',()=>{
 const station=buildThoughtScene('survey',{flags:{}}), city=buildThoughtScene('cityCall',{flags:{}});
 assert.equal(station.intro,'Four people missing. Okay… what do I know?');
 assert.equal(city.intro,'Breathe. What happened out there?');
 const reflect=renderThinkThunk(station,{phase:'reflect'});
 assert.ok(reflect.includes('Four people missing. Okay… what do I know?'));
 assert.match(reflect,/id="tt-tutorial"/);
 const assess=renderThinkThunk(station,{phase:'conclude'});
 assert.ok(assess.includes('I need to make sense of this.'));
 assert.match(assess,/Choose a possible explanation/);
});
