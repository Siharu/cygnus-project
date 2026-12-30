import {completeHqInquiries} from './hq_inquiries_fixture.mjs';
import { traceAction, traceSignal, erinaReaction } from '../src/station/story/chapter.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStory, migrate } from '../src/station/story/core.js';
import { OBJECTIVES } from '../src/station/story/content.js';
import { guide, saveObjective } from '../src/station/story/guide.js';

const outside = { map: 0, room: -1 };
const reload = s => createStory(migrate(JSON.parse(JSON.stringify(s.S))));
function report() {
  const s = createStory();
  s.flag('chapterOne');
  s.flag('arrived');
  for (const area of ['control', 'equipment', 'briefing', 'cottage']) s.search(area);
  s.transmit(s.draft({ type: 'station' }).id, true);
  s.tick(2);
  s.tick(4);
  return s;
}

test('searching the tower first guides the player through its floors before the cottage', () => {
  const s = createStory();
  s.flag('chapterOne');
  s.flag('arrived');
  assert.equal(guide(s.S, outside).target.room, -1);
  const tower = { map: 0, room: 0 };
  for (const [i, area] of ['control', 'equipment', 'briefing'].entries()) {
    assert.equal(guide(s.S, tower).target.room, i);
    s.search(area);
  }
  assert.match(guide(s.S, tower).title, /cottage/);
});

test('HQ reply outside the tower points back to the relay until transmitted, including after reload', () => {
  let s = report();
  s.reply('hq_missing', 'who', false);
  s = reload(s);
  assert.equal(s.S.msgs.find(m => m.id === 'hq_missing').read, true);
  assert.equal(saveObjective(s.S, OBJECTIVES), 'Reply queued');
  assert.equal(guide(s.S, outside).target.room, 0);
  s.flushQueue(true);
  assert.equal(guide(s.S, outside).title, 'Sending reply');
  s.tick(2);
  assert.equal(guide(s.S, outside).title, 'Wait for WNCORE');
  s.tick(8);
  assert.match(guide(s.S, outside).title, /Incoming/);
});

test('save labels reflect pet care and local radio progress even once numbered objectives are complete', () => {
  let s = report();
  completeHqInquiries(s);
  for (const k of ['barking', 'bimoOut', 'bimoScoutDemo', 'bimoOutside', 'logbookReviewed', 'shuMet',
    'wtower', 'wtch', 'survey', 'relayChecked', 'mapSeen', 'beyond', 'cityRecorded', 'encounter',
    'escaped', 'cityCall', 'fieldReport']) s.flag(k);
  s.S.taken.push('tool:crowbar');
  assert.ok(OBJECTIVES.every(o => o.id in s.S.done));
  assert.ok(s.sendBimoExpedition('meadow', 15).ok);
  assert.match(guide(s.S, outside).text,/Shu/);
  assert.equal(guide(s.S, outside).target,null);
  s.flag('checkedShu');
  s = reload(s);
  assert.equal(saveObjective(s.S, OBJECTIVES), 'Station network');
  assert.equal(guide(s.S, outside).target, null);
  s.completeBimoExpedition();
  assert.equal(saveObjective(s.S, OBJECTIVES), 'Station network');
  s.receive('erina');
  assert.equal(guide(s.S, outside).target.tool, 'log');
  s.reply('erina', 'where', true);
  s.tick(2);
  assert.equal(saveObjective(s.S, OBJECTIVES), 'Wait for Erina');
  s.tick(8);
  s = reload(s);
  assert.equal(saveObjective(s.S, OBJECTIVES), 'Incoming reply');
  assert.equal(traceAction(s.S,'op-control'),null);
  s.S.msgs.find(m => m.id === 'erina_where').read = true;
  assert.equal(traceAction(s.S,'op-control'),null);
  assert.equal(erinaReaction(s),'Huh…');
  assert.equal(saveObjective(s.S, OBJECTIVES), 'Locate the transmission source');
  let commit, edits = 0;
  const api = {sfx(){},say(){},prompt(title,text,label,action){commit=action;}};
  const inspect = id => traceSignal(s,api,id,()=>edits++);
  assert.equal(guide(s.S,outside).target.room,0);
  assert.equal(inspect('op-equipment'),false);
  assert.ok(inspect('op-control'));
  s = reload(s); // dismiss without confirming
  assert.ok(inspect('op-control'));
  commit(); commit();
  s = reload(s);
  assert.equal(guide(s.S,outside).target.room,1);
  assert.equal(inspect('op-control'),false);
  assert.ok(inspect('op-equipment'));
  commit(); commit();
  s = reload(s);
  assert.equal(edits,2);
  assert.equal(s.S.notes.filter(n=>n.id.startsWith('local-')).length,2);
  assert.equal(saveObjective(s.S,OBJECTIVES),'Chapter 1 complete');
  assert.equal(guide(s.S,outside).target,null);
  assert.equal(inspect('op-equipment'),false);
  s.flag('chapterOne', false);
  assert.equal(saveObjective(s.S, OBJECTIVES), 'Act one complete');
});


test('physical signal evidence can use the frameless confirm surface without committing on open or dismissal', () => {
  const s=createStory();s.flag('chapterOne');s.flag('cityCall');
  s.receive('erina_where');s.S.msgs.find(m=>m.id==='erina_where').read=true;
  assert.equal(erinaReaction(s),'Huh…');
  let pending, edits=0, fallback=0;
  const api={sfx(){},say(){},prompt(){fallback++;}};
  const present=(title,text,label,confirm)=>{pending={title,text,label,confirm};};
  assert.ok(traceSignal(s,api,'op-control',()=>edits++,present));
  assert.equal(pending.label,'Copy the call sign');
  assert.equal(s.S.flags.receiverChecked,undefined);
  assert.equal(edits,0);
  // Closing a visual inspection never invokes the pending callback.
  pending=null;
  assert.ok(traceSignal(s,api,'op-control',()=>edits++,present));
  const first=pending.confirm;first();first();
  assert.equal(edits,1);assert.equal(s.S.flags.receiverChecked,true);
  assert.ok(traceSignal(s,api,'op-equipment',()=>edits++,present));
  assert.equal(pending.label,'File the discrepancy');
  pending.confirm();pending.confirm();
  assert.equal(edits,2);assert.equal(fallback,0);
  assert.equal(s.S.flags.signalTraced,true);
});

test('genuine first relay entry immediately records arrival from a legal door approach outside the old radius',async()=>{
 const {readFileSync}=await import('node:fs');
 const source=readFileSync(new URL('../src/station/story/game.js',import.meta.url),'utf8');
 const routine=source.slice(source.indexOf('    doorTest(q)'),source.indexOf('    sfx(k, v)'));
 const make=new Function('story','where','sandbox','events',`
   const S=()=>story.S,A=()=>where;let dirty=false;
   const api={toast:t=>events.push(t)};
   const game={inDeveloperSandbox:()=>sandbox,${routine}};
   return game;
 `);
 const room={map:0,room:0,x:295.5,z:303.8};
 const s=createStory();s.flag('chapterOne');s.flag('chapterExpanded');s.search('cottage');
 assert.equal(guide(s.S,room).target.door,true);
 const lines=[],g=make(s,room,false,lines);g.doorTest('relay');
 assert.equal(s.S.flags.arrived,true);assert.equal(s.placeState('station'),'verified');
 assert.equal('OP-00' in s.S.done,true);assert.equal(guide(s.S,room).target.room,0);
 assert.equal(g.doorTest('relay'),undefined);assert.equal(lines.length,1);
 for(const [where,isDev,id] of [[room,true,'relay'],[{map:0,room:-1},false,'relay'],[room,false,'cottage']]){
  const other=createStory();other.flag('chapterOne');make(other,where,isDev,[]).doorTest(id);
  assert.equal(other.S.flags.arrived,undefined);assert.equal(other.S.flags.relayDoorTested,undefined);
 }
});
