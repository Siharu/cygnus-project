// Small, optional observations. None count as searching an area.
export const morning = {
  ration: {
    title:'Opened cat food',
    line:'The bag’s still open. Someone cut the top into a little scoop. “Half a cup. She’ll tell you otherwise.”',
    report:'Somebody was in the middle of feeding a cat.',
    reply:'Leave the food out. Let me check who was on duty.',
    room:'cottage', at:[-6.36,0,-2.57], width:.84
  },
  photo: {
    title:'Photo by the monitor',
    line:'A shepherd wearing a headset. On the back, “Only one on this shift who listens.” Four different people signed it.',
    report:'There’s a photo of a dog here. All four signed it.',
    reply:'Four signatures? Hang on. I’ll check the duty roster.',
    room:0, at:[-5.15,1.56,-.26], width:.79
  },
  headset: {
    title:'Half-repaired headset',
    line:'One earcup’s open. The screws are stuck to a strip of tape, in order. “Left channel again. Stop chewing the lead.”',
    report:'One of them left a headset in pieces on the bench.',
    reply:'Were they using the spare? Let me check our last call.',
    room:1, at:[-.67,1.84,1.64], width:1.15
  },
  log: {
    title:'Erina’s shift log',
    line:'“All four on duty. Servers normal. Meet 010 at the pad. Bring the spare—”\nThe pencil went right through the page. Signed E. 44367.',
    report:'Erina wrote that all four were on duty. The last line just cuts off.',
    reply:'Cuts off where? Wait. I’ve got our call log here.',
    room:2, at:[1.28,1.83,.05], width:.92
  }
};

export function inspectMorning(story,key) {
  const item=morning[key];
  const flags=story.S.flags;
  const seen=flags.shiftFinds || [];
  if(!seen.includes(key)){
    const finds=[...seen,key];
    story.flag('shiftFinds',finds);
    const text=finds.map(k=>morning[k].line).join('\n\n');
    const note=story.record({id:'morning-shift',title:'The morning shift',cat:'Evidence',
      location:'station',threads:['m1'],text});
    note.text=text;
  }
  return item;
}

// Freeze the observation on first contact. Replaying the call must not
// give the Drifter knowledge he picked up later.
export function morningReport(story,message){
  if(message.id!=='hq_missing'||!story.S.flags.chapterOne)return null;
  if(message.shiftFind===undefined){
    const finds=story.S.flags.shiftFinds||[];
    message.shiftFind=message.read?null:finds.includes('log')?'log':finds.at(-1)??null;
  }
  return morning[message.shiftFind] ?? null;
}
