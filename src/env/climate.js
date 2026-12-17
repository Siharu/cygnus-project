// Session history in simulation seconds. Pressure is a normalized proxy for
// cloud loading, not a second weather clock or a forecast of scripted events.
const unit=x=>Math.max(0,Math.min(1,x));
const approach=(x,target,dt,tau)=>target+(x-target)*Math.exp(-dt/tau);
export function createClimate(){
  return {pressure:1,trend:0,humidity:0,visibility:1,haze:0,alarm:0,sunlight:0,initialized:false};
}
export function stepClimate(c,profile,env,dt,film,soil){
  if(!(dt>0) || !Number.isFinite(dt))return;
  if(env.wx.name==='black'){
    c.alarm=1;
    c.haze=c.sunlight=c.visibility=0;
    return;
  }
  const rain=unit(env.wx.rain), cloud=unit(env.cloud.coverage);
  const sun=unit(env.sun.dir.y)*(1-cloud);
  const target=1-unit(.58*cloud+.24*rain+.18*(env.wx.storm||0));
  const humidity=unit(.55*profile.humidity+.25*cloud+.38*rain-.14*sun);
  if(!c.initialized){
    c.pressure=target;
    c.humidity=humidity;
    c.initialized=true;
  }
  c.pressure=approach(c.pressure,target,dt,36);
  c.trend=target-c.pressure;
  c.humidity=approach(c.humidity,humidity,dt,humidity>c.humidity?18:80);
  c.sunlight=sun;
  const dawn=unit(1-Math.abs((env.time?.hour??12)-6.5)/3);
  c.haze=unit((c.humidity+.18*film+.16*soil-.38)*2)*dawn*(1-rain)*.28/(1+.4*env.wind.speed);
  c.visibility=unit(1-c.haze-.44*rain-.4*(env.wx.mist||0));
  c.alarm=unit(Math.max(rain,(-c.trend-.16)*2*cloud,env.wx.storm||0));
}
export function butterflyActivity(c,disturbance,wind){
  return unit((c.sunlight-.08)*3)*(1-c.alarm)*(1-disturbance)**2*unit((2.2-wind)/1.2);
}
