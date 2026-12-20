import { test } from 'node:test';
import assert from 'node:assert/strict';
import { netSignal, lookFor, mouthFor } from '../src/station/story/radio.js';

test('network strength follows place and heavy rain', () => {
  assert.equal(netSignal({ map: 0, room: 0, rain: 1 }).bars, 5);
  assert.equal(netSignal({ map: 0, room: -1 }).bars, 4);
  assert.deepEqual(netSignal({ map: 1, rain: 1 }), { bars: 0, label: 'NO LINK' });
});
test('different calls show different operators; mouth shuts between words', () => {
  assert.equal(new Set(['hq_three', 'hq_ask', 'hq_region', 'hq_ack', 'net_bulletin'].map(lookFor)).size, 5);
  assert.equal(mouthFor(' '), 0);
  assert.equal(mouthFor('a'), 2);
});

test('missing operators and each saved reply use the relay feed even on replay', async t => {
  const { createRadio } = await import('../src/station/story/radio.js');
  const { createStory } = await import('../src/station/story/core.js');
  const story = createStory();
  story.flag('chapterOne');
  const body = { appendChild(){}, classList:{ add(){}, remove(){} } };
  globalThis.document = { body, createElement:()=>({remove(){}}) };
  globalThis.cancelAnimationFrame = ()=>{};
  t.after(()=>{delete globalThis.document;delete globalThis.cancelAnimationFrame});
  let active = null;
  const radio=createRadio({
    story, audio:()=>null,
    handover({message}) {
      active=message.id;
      return ()=>{active=null};
    }
  });
  story.receive('hq_missing');
  radio.open('hq_missing');
  assert.equal(active,'hq_missing');
  story.reply(active,'who',true);
  story.tick(2);
  story.tick(1);
  assert.ok(radio.receiving('hq_missing_who'));
  assert.ok(story.S.msgs.find(m=>m.id==='hq_missing_who'));
  for(const key of ['copy','when','what'])story.receive('hq_missing_'+key);
  for(const msg of story.S.msgs.filter(m=>m.dir==='in')){
    msg.read=true;
    radio.open(msg.id);
    assert.equal(active,msg.id);
    radio.close();
    assert.equal(active,null);
  }
  assert.equal(story.S.msgs.filter(m=>m.replyTo==='hq_missing').length,1);
});
