// A first meeting stays in the room. Only the last choice advances the story.
export function meetingLines(name,f) {
  if(!f.chapterOne) return;
  if(name==='Bimo' && !f.bimoOut) return {
    lines:['Hey. Easy, buddy.'],
    action:'Read his collar',
    inspect:['BIMO', 'Bimo? That’s your name?', ...(f.shiftFinds||[]).includes('photo')?['You’re the one in the photo.']:['Good. A tag.']],
    inspectAction:'Let Bimo out', collarOnly:true, pet:true
  };
  if(f.bimoScoutDemo && !f.bimoOutside) return {
    lines:['What are you staring at, Bimo?', 'Oh. A cat.', 'She’s not coming down with you here.'],
    action:'Let Bimo outside'
  };
  if(name==='Shu' && f.bimoOutside && !f.shuMet) return {
    lines:['Come here. Pspsps… Easy.'],
    action:'Pick up cat',
    inspect:['Easy. Let me see that collar…','Shu----','The rest is scratched off.', 'I’ll call you Shu for now.']
  };
}

// Station is isometric: screen-right is +x/-z. Distance, not map entry,
// controls audibility and a close source-identification remark.
export function animalCallProximity(at,pen){
  if(at.map!==0)return {gain:0,pan:0,near:false};
  if(at.building===pen.b)return {gain:1,pan:0,near:true};
  if(at.room>=0)return {gain:0,pan:0,near:false};
  const dx=pen.door[0]-at.x,dz=pen.door[1]-at.z,d=Math.hypot(dx,dz);
  return {gain:Math.max(0,1-d/45),pan:Math.max(-.8,Math.min(.8,(dx-dz)/(Math.max(1,d)*Math.SQRT2))),near:d<=12};
}
