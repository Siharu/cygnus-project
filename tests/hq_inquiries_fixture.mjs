import assert from 'node:assert/strict';
export function answerHqQuestion(story,key){
  assert.ok(story.reply('hq_missing',key,true));
  story.tick(2);story.tick(8);
  const response=story.S.msgs.find(m=>m.id==='hq_missing_'+key);
  assert.ok(response);
  response.read=true; // equivalent to pressing the final answer's continue button
  return response;
}
export function completeHqInquiries(story, first='who'){
  const keys=['who','when','what'];
  const order=keys.includes(first)?[first,...keys.filter(k=>k!==first)]:keys;
  for(const key of order)answerHqQuestion(story,key);
  return answerHqQuestion(story,'copy');
}
