// A first meeting stays in the room. Only the last choice advances the story.
export function meetingLines(name,f) {
  if(!f.chapterOne) return;
  if(name==='Bimo' && !f.bimoOut) return {
    lines:['Hey, buddy. You friendly?', 'Easy… Yeah, you’re friendly.', 'What’s that on your tag? Bimo?', 'Funny name.'],
    action:'Let Bimo out', pet:true
  };
  if(f.bimoScoutDemo && !f.bimoOutside) return {
    lines:['What are you staring at, Bimo?', 'Oh. A cat.', 'She’s not coming down with you here.'],
    action:'Let Bimo outside'
  };
  if(name==='Shu' && f.bimoOutside && !f.shuMet) return {
    lines:['Come here, girl. Pspsps…', 'You’re used to people, huh?'],
    action:'Pick up cat',
    inspect:['Easy. Let me see that collar…','Shu----','The rest is scratched off.', 'Guess I’ll call you Shu for now.']
  };
}
