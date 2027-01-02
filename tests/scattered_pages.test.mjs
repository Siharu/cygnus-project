import {readFileSync} from 'node:fs';
import {test} from 'node:test';import assert from 'node:assert/strict';
import {fresh,createStory,exportSaveData,parseSaveImport} from '../src/station/story/core.js';
import {createScatteredPages,SCATTERED_KEY,ensureArchiveRun,recordWitnessedEnding,qualified,observedPages,selectArchive,archiveRunKey} from '../src/station/story/scattered_pages.js';
import {renderScatteredPages} from '../src/station/story/scattered_pages_ui.js';
function store(){const m=new Map();return{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}}
function state(id='a',choice='hail',complete=true){const s=fresh();s.archiveRunId=id;Object.assign(s.flags,{chapterOne:true,arrived:true,sighted:true,figureApproach:choice,encounter:true,signalTraced:complete});s.notes.push({id:'figure',text:'I observed the figure.'},{id:'local-signin',text:'Four sign-ins at the same second.'});return s;}
test('fresh, arrived, city call, and signal flag without chapter 1 do not unlock',()=>{
 const storage=store(),a=createScatteredPages(storage),s=fresh();
 assert.equal(a.view(s).unlocked,false);Object.assign(s.flags,{arrived:true,cityCall:true,signalTraced:true});assert.equal(a.view(s).unlocked,false);
 s.flags.chapterOne=true;s.flags.signalTraced=false;assert.equal(a.capture(s),false);assert.equal(storage.getItem(SCATTERED_KEY),null);
});
test('chapter completion unlocks without requiring an invented ending or optional pages',()=>{
 const s=state(),a=createScatteredPages(store());assert.ok(qualified(s));const v=a.view(s);assert.ok(v.unlocked);
 const r=selectArchive(v);assert.equal(r.endings.length,0);assert.ok(r.pages.some(p=>p.id==='chair'));assert.ok(!r.pages.some(p=>p.id==='watch'||p.id==='prints'||p.id==='ridge'));
});
test('developer sandbox flag or explicit session cannot unlock, capture or record an ending',()=>{
 const storage=store(),a=createScatteredPages(storage),s=state();
 assert.equal(a.capture(s,{sandbox:true}),false);
 assert.equal(a.view(s,{sandbox:true}).unlocked,false);
 assert.equal(recordWitnessedEnding(s,{id:'e1',title:'Survey'},true),false);
 s.developerSandbox=true;
 assert.equal(qualified(s),false);
 assert.equal(a.capture(s),false);
 assert.equal(a.view(s).unlocked,false);
 assert.equal(ensureArchiveRun(s),null);
 assert.equal(recordWitnessedEnding(s,{id:'e1',title:'Survey'}),false);
 assert.equal(storage.getItem(SCATTERED_KEY),null);
});
test('ordinary play with diagnostic display enabled still records actual chapter completion and endings',()=>{
 const storage=store(),a=createScatteredPages(storage),s=state();
 s.settings.dev=true;delete s.archiveRunId;
 assert.ok(qualified(s));
 assert.equal(ensureArchiveRun(s,{fresh:true,idFactory:()=> 'diagnostic-run'}),'diagnostic-run');
 assert.equal(a.capture(s),true);
 assert.equal(a.view(s).unlocked,true);
 assert.equal(recordWitnessedEnding(s,{id:'e1',title:'Survey'}),true);
 assert.equal(a.capture(s),true);
 assert.ok(selectArchive(a.view(s)).endings.some(e=>e.id==='e1'));
 s.settings.dev=false;
 assert.ok(createScatteredPages(storage).view(s).unlocked);
});
test('a real future ending completion hook unlocks the archive even before Chapter 1; preview flags and death do not',()=>{
 const s=fresh(),a=createScatteredPages(store());s.flags.huskEnding=true;s.flags.dead=true;assert.equal(a.view(s).unlocked,false);
 assert.equal(recordWitnessedEnding(s,{id:'survey',title:'Survey',summary:'Witnessed report.'}),true);
 const v=a.view(s);assert.ok(v.unlocked);assert.deepEqual(selectArchive(v).endings,[{id:'survey',title:'Survey',summary:'Witnessed report.',witnessed:true}]);
});
test('unseen skyline, boot tracks, tree line and radio clue are not inferred from later travel/escape',()=>{
 const s=state();Object.assign(s.flags,{beyond:true,escaped:true,receiverChecked:true,wtch:true});
 const pages=observedPages(s);assert.ok(!pages.some(p=>['ridge','prints','line','radio'].includes(p.id)));assert.ok(pages.some(p=>p.id==='watchtower'));
 s.notes.push({id:'sighting',text:'Rooftops beyond the ridge. I can’t verify the power from here.'},{id:'perimeter-tracks',text:'Unknown who left them.'},{id:'local-carrier',text:'Two knocks. No comparison.'});
 assert.equal(observedPages(s).find(p=>p.id==='ridge').text,'Rooftops beyond the ridge. I can’t verify the power from here.');
});
test('completed archive survives new game and save/reload; distinct choices stay in distinct records',()=>{
 const storage=store(),a=createScatteredPages(storage),first=state('run-1','hail');a.capture(first);
 storage.setItem('drifter.auto',exportSaveData(first));storage.removeItem('drifter.auto');
 const b=createScatteredPages(storage),next=fresh();ensureArchiveRun(next,{fresh:true,idFactory:()=> 'run-2'});
 assert.ok(b.view(next).unlocked);assert.equal(selectArchive(b.view(next)).runs.length,1);
 const second=state('run-2','watch');b.capture(second);const view=b.view(null);assert.equal(view.runs.length,2);
 assert.ok(selectArchive(view).pages.some(p=>p.id==='hail'));assert.ok(selectArchive(view).pages.some(p=>p.id==='watch'));
 assert.ok(!selectArchive(view,archiveRunKey(view.runs[0])).pages.some(p=>p.id==='watch'));
 const loaded=parseSaveImport(exportSaveData(second));assert.equal(loaded.state.archiveRunId,'run-2');
});
test('replaying an earlier checkpoint and choosing differently never rewrites the first witnessed path',()=>{
 const storage=store(),a=createScatteredPages(storage);a.capture(state('same','hail'));a.capture(state('same','watch'));
 const v=a.view(null);assert.equal(v.runs.length,2);assert.ok(v.runs.every(r=>!(r.pages.some(p=>p.id==='hail')&&r.pages.some(p=>p.id==='watch'))));
 const before=JSON.stringify(v.runs);a.view(state('same','hail',false));assert.equal(JSON.stringify(a.view(null).runs),before);
});
test('render only witnessed material, escape saved notes, no fake jump/new game choices or future endings',()=>{
 const a=createScatteredPages(store()),s=state();s.notes.find(n=>n.id==='figure').text='<img src=x onerror=alert(1)>';const v=a.view(s),html=renderScatteredPages(v,{page:'lost'});
 assert.match(html,/Scattered Pages/);assert.match(html,/Unrecorded/);assert.match(html,/&lt;img/);assert.doesNotMatch(html,/watch\.webp|ridge\.webp|watch from cover|jump to|new game/i);
 assert.equal(renderScatteredPages({unlocked:false,runs:[]}), '');
});

test('distinct witnessed endings from revisited checkpoints retain both archive outcomes',()=>{
 const a=createScatteredPages(store()),s=state('same','hail');
 recordWitnessedEnding(s,{id:'first',title:'First witnessed ending'});a.capture(s);
 const q=state('same','hail');recordWitnessedEnding(q,{id:'other',title:'Other witnessed ending'});a.capture(q);
 const view=a.view(null);assert.equal(view.runs.length,2);assert.equal(selectArchive(view).endings.length,2);
});

test('two normal sessions preserve distinct completed archive captures',()=>{
 const storage=store(),one=createScatteredPages(storage),two=createScatteredPages(storage);
 one.capture(state('one','hail'));two.capture(state('two','watch'));
 assert.equal(createScatteredPages(storage).view(null).runs.length,2);
 assert.equal(one.view(null).runs.length,2);
});

test('actual production Erina message body is visible only after reading; placeholder migration preserves real witness text',()=>{
 const s=state('repair','watch'),a=createScatteredPages(store());
 s.msgs.push({id:'erina_where',read:true});a.capture(s);
 assert.match(selectArchive(a.view(null)).pages.find(p=>p.id==='reply').text,/I received and read/);
 s.msgs=[];const story=createStory(s);story.receive('erina_where');const erina=story.S.msgs.find(m=>m.id==='erina_where');
 assert.equal(typeof erina.body,'string');assert.equal(observedPages(story.S).some(p=>p.id==='reply'),false);
 erina.read=true;a.capture(story.S);
 const reply=selectArchive(a.view(null)).pages.find(p=>p.id==='reply');
 assert.equal(reply.records[0].text,erina.body);assert.match(reply.records[0].text,/waiting for you at the station/);
 erina.body='A hypothetical replacement';a.capture(story.S);
 assert.equal(selectArchive(a.view(null)).pages.find(p=>p.id==='reply').text,reply.records[0].text);
});

// The game wrapper is the live sandbox gate: the model only sees a serialized
// taint marker on snapshots, while the real active session is latched.
test('production archive view and ending hooks guard session latch, not diagnostic preference',()=>{
 const storage=store(),s=state(),scattered=createScatteredPages(storage);
 s.settings.dev=true;
 let latched=false,map=0;
 const source=readFileSync(new URL('../src/station/story/game.js',import.meta.url),'utf8');
 const methods=source.slice(source.indexOf('    archiveView(title=false)'),source.indexOf('    inDeveloperSandbox:'));
 const game=new Function('S','scattered','qualified','recordWitnessedEnding','isLatched','A','BACKROOM_MAP',`
   const begun=true,loading=false,restoreFailed=false;
   let dirty=false;
   const saves={list:()=>[]};
   const game={inDeveloperSandbox:isLatched,${methods}};
   return game;
 `)(()=>s,scattered,qualified,recordWitnessedEnding,()=>latched,()=>({map}),27);
 assert.equal(game.archiveView().unlocked,true);
 assert.equal(game.recordEnding({id:'genuine',title:'Genuine ending'}),true);
 const before=storage.getItem(SCATTERED_KEY);
 latched=true;s.settings.dev=false;
 assert.equal(game.archiveView().unlocked,false);
 assert.equal(game.archiveView(true).unlocked,false);
 assert.equal(game.recordEnding({id:'forbidden',title:'Sandbox ending'}),false);
 assert.equal(storage.getItem(SCATTERED_KEY),before);
 latched=false;map=27;
 assert.equal(game.archiveView().unlocked,false);assert.equal(game.archiveView(true).unlocked,false);
 assert.equal(game.recordEnding({id:'trap',title:'Unsaveable occurrence'}),false);
 assert.equal(storage.getItem(SCATTERED_KEY),before);
});
