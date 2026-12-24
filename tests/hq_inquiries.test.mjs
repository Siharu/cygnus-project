import test from 'node:test';
import assert from 'node:assert/strict';
import {createStory,migrate,hqHandoverState,createSaves,examineRecordId} from '../src/station/story/core.js';
import {guide} from '../src/station/story/guide.js';
import {chapterTerminal} from '../src/station/story/chapter.js';
import {answerHqQuestion,completeHqInquiries} from './hq_inquiries_fixture.mjs';
const outside={map:0,room:-1};
const state=s=>hqHandoverState(s.S);
const restore=s=>{
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 const saves=createSaves(storage);assert.ok(saves.write('auto',s.S));
 return createStory(saves.read('auto'));
};
const initial=()=>{
 const s=createStory();s.flag('chapterOne');s.flag('arrived');
 for(const area of ['control','equipment','briefing','cottage'])s.search(area);
 s.transmit(s.draft({type:'station'}).id,true);s.tick(2);s.tick(4);
 assert.ok(state(s).message);return s;
};
const permutations=[['who','when','what'],['who','what','when'],['when','who','what'],['when','what','who'],['what','who','when'],['what','when','who']];
for(const order of permutations)test('three inquiry orders, interrupted send/receipt and acknowledgment: '+order.join(' → '),()=>{
 let s=initial();
 assert.equal(s.reply('hq_missing','copy',true),null);
 for(const [i,key] of order.entries()){
  const out=s.reply('hq_missing',key,i!==1);assert.ok(out);
  assert.equal(state(s).message.answered,undefined);
  assert.equal(state(s).answeredCount,i);
  assert.equal(state(s).pending.key,key);
  assert.equal(s.reply('hq_missing',key,true),null);
  assert.equal(s.reply('hq_missing',order[(i+1)%3],true),null);
  assert.equal(s.reply('hq_missing','copy',true),null);
  s=restore(s);
  if(i===1){
   assert.equal(guide(s.S,outside).title,'Reply queued');
   assert.equal(state(s).pending.outgoing.state,'Queued');
   s.tick(100);assert.equal(state(s).pending.response,undefined);
   s.flushQueue(true);
  }
  assert.equal(guide(s.S,outside).title,'Sending reply');
  s.tick(2);s=restore(s);
  assert.equal(guide(s.S,outside).title,'Wait for WNCORE');
  s.tick(8);s=restore(s);
  const incoming=state(s).pending.response;assert.ok(incoming);
  assert.equal(guide(s.S,outside).title,'WNCORE · Incoming call');
  assert.equal(state(s).answeredCount,i);
  assert.equal(state(s).complete,false);
  assert.equal(s.reply('hq_missing','copy',true),null);
  incoming.read=true;s=restore(s);
  assert.equal(state(s).answeredCount,i+1);
  assert.equal(state(s).pending,null);
  assert.equal(state(s).complete,false);
  assert.equal(s.reply('hq_missing',key,true),null);
 }
 assert.deepEqual(state(s).asked,order);
 assert.equal(guide(s.S,outside).title,'Acknowledge WNCORE');
 assert.ok(s.reply('hq_missing','copy',true));s=restore(s);
 assert.equal(state(s).message.answered,'copy');
 assert.equal(state(s).complete,false);
 assert.equal(s.reply('hq_missing','copy',true),null);
 s.tick(2);s.tick(8);s=restore(s);
 assert.equal(state(s).confirmation.status,'received');
 assert.equal(state(s).complete,false);
 assert.equal(guide(s.S,outside).title,'WNCORE · Incoming call');
 state(s).confirmation.response.read=true;s=restore(s);
 assert.equal(state(s).complete,true);
 assert.equal(guide(s.S,outside).title,'Search the station grounds');
 assert.equal(s.S.msgs.filter(m=>m.replyTo==='hq_missing').length,4);
 assert.equal(s.S.msgs.filter(m=>m.dir==='in'&&m.id.startsWith('hq_missing_')).length,4);
 assert.equal(s.S.flags.barking,undefined); // only physical earshot may set this
 assert.equal(s.reply('hq_missing','who',true),null);
});
test('legacy unfinished single-question saves keep the real answer, ask the other two, then acknowledge once',()=>{
 let s=initial();answerHqQuestion(s,'when');
 const m=state(s).message;delete m.inquiryVersion;m.answered='when';
 s=restore(s);assert.equal(state(s).message.answered,undefined);
 assert.deepEqual(state(s).asked,['when']);assert.equal(state(s).complete,false);
 assert.equal(s.reply('hq_missing','copy',true),null);
 answerHqQuestion(s,'who');answerHqQuestion(s,'what');answerHqQuestion(s,'copy');
 assert.equal(state(s).complete,true);
 assert.equal(s.S.msgs.filter(m=>m.replyTo==='hq_missing'&&m.replyKey==='when').length,1);
});
test('legacy unfinished early copy in the record is not resent or counted complete before deliberate acknowledgment',()=>{
 let s=initial(),message=state(s).message;
 delete message.inquiryVersion;message.answered='copy';message.read=true;
 const early=s.draft({type:'reply',title:'Reply: Missing operators',observation:'Understood.',replyTo:'hq_missing',replyKey:'copy'});
 s.transmit(early.id,true);s.tick(2);s.tick(8);
 state(s).confirmation.response.read=true;
 s=restore(s);assert.equal(state(s).complete,false);assert.equal(state(s).message.answered,undefined);
 for(const key of ['when','who','what'])answerHqQuestion(s,key);
 assert.equal(state(s).ready,true);assert.equal(state(s).complete,false);
 assert.equal(s.reply('hq_missing','copy',true)?.id,early.id);
 assert.equal(state(s).complete,true);assert.equal(s.S.msgs.filter(m=>m.replyTo==='hq_missing'&&m.replyKey==='copy').length,1);
});
test('old progressed handovers keep access and their single verified answer, never invent the remaining evidence',()=>{
 let s=initial();answerHqQuestion(s,'who');
 const m=state(s).message;delete m.inquiryVersion;m.answered='who';s.flag('barking');s.flag('bimoOut');
 s=restore(s);assert.equal(state(s).grandfathered,true);
 assert.equal(state(s).complete,true);assert.deepEqual(state(s).asked,['who']);
 assert.equal(s.S.msgs.filter(m=>m.replyTo==='hq_missing').length,1);
 assert.equal(s.reply('hq_missing','when',true),null);
 assert.notEqual(guide(s.S,outside).title,'Answer WNCORE');
});
test('early direct incoming messages without a transmitted inquiry never enable acknowledgment',()=>{
 const s=initial();
 for(const key of ['who','when','what']){s.receive('hq_missing_'+key);s.S.msgs.find(m=>m.id==='hq_missing_'+key).read=true;}
 assert.equal(state(s).answeredCount,0);assert.equal(s.reply('hq_missing','copy',true),null);
});
test('survey records actual three answered questions instead of replacing them with copy',()=>{
 let s=initial();completeHqInquiries(s,'what');s.flag('barking');s.flag('wtower');s.flag('wtch');
 let call;
 const api={prompt:(_a,_b,_c,send)=>send()};
 chapterTerminal(s,api,()=>{});s.tick(4);s=restore(s);
 chapterTerminal(s,api,()=>{},{open(_id,c){call=c;return true}});
 assert.deepEqual(s.S.msgs.find(m=>m.type==='survey').callContext.questions,['what','who','when']);
 assert.match(call.lines[0][1],/Erina/);assert.match(call.lines[0][1],/twelve minutes/);assert.match(call.lines[0][1],/normal traffic/);
});

test('west and east road blockade records stay distinct without renaming legacy evidence references',()=>{
 let s=createStory();
 const name='Road blockade',legacy='ex-'+name;
 assert.notEqual(examineRecordId(s.S,name,'block_e'),examineRecordId(s.S,name,'block_w'));
 s.record({id:legacy,title:name,location:'block_w',memo:'Original memo'});
 const west=examineRecordId(s.S,name,'block_w'),east=examineRecordId(s.S,name,'block_e');
 assert.equal(west,legacy);assert.notEqual(east,legacy);
 s.record({id:west,title:name,location:'block_w'});s.record({id:east,title:name,location:'block_e'});
 s=restore(s);assert.equal(s.S.notes.filter(n=>n.title===name).length,2);
 assert.equal(s.S.notes.find(n=>n.id===legacy).memo,'Original memo');
 assert.equal(examineRecordId(s.S,name,'block_w'),west);assert.equal(examineRecordId(s.S,name,'block_e'),east);
});
