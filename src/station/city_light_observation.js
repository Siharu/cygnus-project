// Return only the state of an actual nearby visible fixture, never the
// entire electrical grid. A lamp naturally turned off in daylight is unknown.
export function visibleCityLight({distance,projection,clear,renderI,lampFactor,mist=0,storm=0}={}){
 const p=projection;
 if(!clear||!(distance<=16)||!p||![p.x,p.y,p.z].every(Number.isFinite)||Math.abs(p.x)>.92||Math.abs(p.y)>.92||p.z< -1||p.z>1)return null;
 if(distance>8&&(mist>.7||storm>.7))return null;
 if(renderI>=.18)return {visible:true,powered:true};
 if(lampFactor>=.38&&renderI<=.025)return {visible:true,powered:false};
 return null;
}
