// Renewable but bounded fuel at the abandoned forestry camp. No food is granted here.
export const CAMP_KINDLING = { id:'camp_kindling', def:{n:'Dry kindling', cat:'Supplies', d:'Cedar offcuts kept dry beneath the forestry camp tarp.'} };
export const CAMP_DAILY_WOOD = 2;
export function takeCampWood(story,day){
  day=Math.max(0,Math.floor(day)||0);
  const f=story.S.flags, prev=f['camp:woodDay'];
  if(Number.isFinite(prev)&&day<prev)return 'empty';
  const count=prev===day?Math.max(0,Number(f['camp:woodCount'])||0):0;
  if(count>=CAMP_DAILY_WOOD)return 'empty';
  if(!story.addItem(CAMP_KINDLING.id,CAMP_KINDLING.def))return 'full';
  f['camp:woodDay']=day;f['camp:woodCount']=count+1;
  return 'taken';
}
