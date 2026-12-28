// Receiver-only presentation. All quantities come from the shared world sampler;
// no condition, signal, quest or save data is written here.
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,Number(x)||0));
export function receiverWeather(env={},light={}){
 const wx=env.wx||{}, roof=clamp(env.exposure?.roofed??(env.interior?.id?1:0));
 const rain=clamp(wx.rain), fall=clamp(env.exposure?.wetFall??rain*(1-roof));
 const black=clamp(light.blackRain??wx.black??(/^black(?:\s+rain)?$/i.test(wx.name||'')?1:0));
 return {fall,black:black*(rain>0?clamp(fall/rain):0),wind:clamp((env.wind?.speed||0)/3.5)*(1-roof)*(1-clamp(env.exposure?.lee)),windX:clamp(env.wind?.dirx,-1,1)};
}
export function newReceiverPhysics(){return {angle:0,speed:0,wet:0,oil:0};}
export function stepReceiverPhysics(s,dt,weather={},motion=true){
 dt=clamp(dt,0,.1);const fall=clamp(weather.fall),black=clamp(weather.black),wind=clamp(weather.wind);
 const target=fall>0?Math.min(1,fall*1.6):0;
 s.wet=target+(s.wet-target)*Math.exp(-dt*(fall>0?1.15:.075));
 const targetOil=black>0?black:0;s.oil=targetOil+(s.oil-targetOil)*Math.exp(-dt*(black>0?1.5:.18));
 if(!motion){s.angle=0;s.speed=0;return s;}
 // Damped, weighted fabric pendulum. Wet fabric is slightly heavier.
 const rest=wind*2.1*clamp(weather.windX,-1,1);
 const n=Math.max(1,Math.ceil(dt/.016)),d=dt/n;
 for(let i=0;i<n;i++){s.speed+=(-23*(s.angle-rest)-(5.4+s.wet*1.5)*s.speed)*d;s.angle=clamp(s.angle+s.speed*d,-15,15);}
 return s;
}
export function tugReceiver(s,kick=70){s.speed=clamp(s.speed+kick,-125,125);return s;}
// Sparse irregular failures, not strobing. One bounded, eased dip per 2.4s window.
export function receiverInterference(seconds,oil,enabled=true){
 if(!enabled||oil<.06)return {tear:0,dim:1,offset:0};
 const window=Math.floor(seconds/2.4),seed=(Math.sin(window*73.17+5.2)*43758.5453)%1;
 const start=.25+Math.abs(seed)*1.25,t=seconds-window*2.4-start,duration=.40+.15*oil;
 const pulse=t>=0&&t<duration?Math.sin(Math.PI*t/duration)**2:0;
 return {tear:oil*pulse,dim:1-.42*oil*pulse,offset:(window%2===0?1:-1)*oil*pulse*3.5};
}
export function createReceiverEffects(caseEl,{reduced=()=>false,allowRain=()=>true,allowGlitch=()=>true,state=newReceiverPhysics()}={}){
 const canvas=caseEl.querySelector('.receiver-rain'),g=canvas?.getContext('2d'),s=state;
 const drops=[];let raf=0,prev=0,carry=0,weather={},exposure=0,disposed=false,active=false,lastDraw=-Infinity,dirty=false;
 let randomState=18271;const rand=()=>{randomState=(Math.imul(randomState,1664525)+1013904223)>>>0;return randomState/4294967296;};
 function draw(){if(!g||(!drops.length&&!dirty))return;g.clearRect(0,0,960,640);dirty=drops.length>0;if(!allowRain())return;
  g.save();g.beginPath();[[44,181],[115,77],[645,77],[659,50],[870,50],[922,117],[920,501],[867,576],[143,576],[139,383],[43,282]].forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.clip();
  for(const d of drops){const a=Math.min(.9,d.life)*(.5+s.wet*.4);if(a<.01)continue;const dark=d.oil;if(d.age<.12){const k=1-d.age/.12;g.beginPath();g.moveTo(d.x,d.y-18*k);g.lineTo(d.x,d.y);g.strokeStyle=dark?`rgba(57,39,68,${a*k})`:`rgba(219,238,239,${a*k*.7})`;g.lineWidth=1.3;g.stroke();}g.beginPath();g.ellipse(d.x,d.y,d.r,d.r*.8,0,0,Math.PI*2);g.fillStyle=dark?`rgba(22,17,29,${a*.72})`:`rgba(174,207,213,${a*.21})`;g.fill();g.strokeStyle=dark?`rgba(97,69,130,${a*.48})`:`rgba(13,31,35,${a*.5})`;g.lineWidth=1;g.stroke();g.beginPath();g.ellipse(d.x-d.r*.22,d.y-d.r*.3,d.r*.35,d.r*.15,-.3,0,Math.PI*2);g.fillStyle=dark?`rgba(180,146,181,${a*.5})`:`rgba(224,242,238,${a*.78})`;g.fill();if(d.v>8){g.beginPath();g.moveTo(d.x,d.y-Math.min(27,d.v*.18));g.lineTo(d.x,d.y);g.strokeStyle=dark?`rgba(38,24,50,${a*.22})`:`rgba(166,220,223,${a*.26})`;g.lineWidth=Math.max(1,d.r*.45);g.stroke();}}
  g.restore();
 }
 function tick(now){if(disposed||!active)return;const dt=prev?Math.min(.1,(now-prev)/1000):0;prev=now;const motion=!reduced();stepReceiverPhysics(s,dt,weather,motion);exposure+=dt;
  const style=caseEl.style;style.setProperty('--strap-angle',s.angle.toFixed(2)+'deg');style.setProperty('--strap-wet',s.wet.toFixed(3));style.setProperty('--receiver-oil',s.oil.toFixed(3));
  const f=receiverInterference(exposure,s.oil,motion&&allowGlitch());style.setProperty('--receiver-tear',f.tear.toFixed(3));style.setProperty('--receiver-dim',f.dim.toFixed(3));style.setProperty('--receiver-offset',f.offset.toFixed(2)+'px');
  if(allowRain()){
   if(motion){carry+=clamp(weather.fall)*dt*13;while(carry>=1){carry--;if(drops.length<42){const isOil=rand()<weather.black;drops.push({x:75+rand()*815,y:65+rand()*475,r:2.2+rand()*4.1,v:rand()<.45?5+rand()*22:0,life:1+rand()*2.5,oil:isOil,age:0});}}}
   for(let i=drops.length-1;i>=0;i--){const d=drops[i];if(motion){d.age+=dt;if(d.v>0)d.v=Math.min(115,d.v+dt*22);d.y+=d.v*dt;d.life-=dt*(weather.fall>.05?.46:1);}if(d.y>590||d.life<=0)drops.splice(i,1);}
   if(now-lastDraw>=31){draw();lastDraw=now;}
  } else {drops.length=0;carry=0;draw();}
  raf=requestAnimationFrame(tick);
 }
 return {update(w){weather=w||{};},start(){if(active)return;active=true;prev=0;s.angle=0;s.speed=0;if(!reduced())tugReceiver(s,-85);raf=requestAnimationFrame(tick);},tug(k){if(!reduced())tugReceiver(s,k);},dispose(){disposed=true;active=false;cancelAnimationFrame(raf);drops.length=0;}};
}
