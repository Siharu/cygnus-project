// Conservative evidence gate for the actual overlook view. A visit or an
// invisible, powered skyline is not sufficient evidence of lighting.
export function visibleSkyline({x,y,z,mist=0,storm=0,daylight=0,twilight=0,moon=0,light=0}={}){
  if(![x,y,z].every(Number.isFinite)||Math.abs(x)>.95||Math.abs(y)>.95||z< -1||z>1)return null;
  if(mist>.66||storm>.64)return null;
  const powered=light>=.14;
  if(!powered&&daylight+.6*twilight+.2*moon<.18)return null;
  return {visible:true,powered};
}
