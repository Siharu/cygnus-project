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
// Coalescence conserves projected bead area until the bounded maximum.
export function mergeReceiverDrops(drops){
 for(let i=drops.length-1;i>=0;i--){const a=drops[i];for(let j=i-1;j>=0;j--){const b=drops[j];if(a.oil!==b.oil)continue;const limit=(a.r+b.r)*.61;if((a.x-b.x)**2+(a.y-b.y)**2>limit*limit)continue;const wa=a.r*a.r,wb=b.r*b.r,total=wa+wb;b.x=(a.x*wa+b.x*wb)/total;b.y=(a.y*wa+b.y*wb)/total;b.r=Math.min(15,Math.sqrt(total));b.v=Math.max(a.v,b.v,b.r>7?10:0);b.life=Math.max(a.life,b.life);b.age=Math.max(a.age,b.age);drops.splice(i,1);break;}}
 return drops;
}
export function createReceiverEffects(caseEl,{reduced=()=>false,allowRain=()=>true,allowGlitch=()=>true,state=newReceiverPhysics()}={}){
 const canvas=caseEl.querySelector('.receiver-rain'),g=canvas?.getContext('2d'),s=state;
 const drops=[];let raf=0,prev=0,carry=0,weather={},exposure=0,disposed=false,active=false,lastDraw=-Infinity,dirty=false,lastMerge=-Infinity;
 let randomState=18271;const rand=()=>{randomState=(Math.imul(randomState,1664525)+1013904223)>>>0;return randomState/4294967296;};
 // Rounded, irregular glass beads refract the underlying display rather than
 // looking like identical white dots. Radius and aspect are authored per impact.
 function beadPath(d){const r=d.r,ax=d.aspect||.86,x=d.x,y=d.y;g.beginPath();g.moveTo(x-r*.93,y-r*ax*.24);g.bezierCurveTo(x-r*.95,y-r*ax*.87,x-r*.18,y-r*ax*1.08,x+r*.34,y-r*ax*.86);g.bezierCurveTo(x+r*1.04,y-r*ax*.7,x+r*1.08,y+r*ax*.15,x+r*.83,y+r*ax*.51);g.bezierCurveTo(x+r*.28,y+r*ax*1.04,x-r*.76,y+r*ax*.81,x-r*.93,y-r*ax*.24);g.closePath();}
 function draw(){if(!g||(!drops.length&&!dirty&&s.wet<.015))return;g.clearRect(0,0,960,640);dirty=drops.length>0||s.wet>.015;if(!allowRain())return;
  g.save();g.beginPath();[[44,181],[115,77],[645,77],[659,50],[870,50],[922,117],[920,501],[867,576],[143,576],[139,383],[43,282]].forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.clip();
  const shine=.45+.55*clamp(weather.shine??.8);
  if(s.wet>.015){const film=g.createLinearGradient(0,70,770,580);film.addColorStop(0,`rgba(203,223,224,${s.wet*.075*shine})`);film.addColorStop(.35,`rgba(133,171,177,${s.wet*.025*shine})`);film.addColorStop(.7,`rgba(9,25,30,${s.wet*.035})`);film.addColorStop(1,`rgba(172,205,220,${s.wet*.045*shine})`);g.fillStyle=film;g.fillRect(0,0,960,640);}
  for(const d of drops){const a=Math.min(.95,d.life)*(.5+s.wet*.43);if(a<.01)continue;const dark=d.oil,r=d.r,x=d.x,y=d.y;
   if(d.age<.14){const k=1-d.age/.14;g.beginPath();g.moveTo(x,y-22*k);g.lineTo(x,y);g.strokeStyle=dark?`rgba(57,39,68,${a*k})`:`rgba(219,238,239,${a*k*.75*shine})`;g.lineWidth=Math.max(1,r*.23);g.stroke();}
   if(d.v>8){g.beginPath();g.moveTo(x,y-Math.min(44,d.v*.31));g.lineTo(x,y);g.strokeStyle=dark?`rgba(38,24,50,${a*.31})`:`rgba(172,218,223,${a*.20*shine})`;g.lineWidth=Math.max(1,r*.46);g.stroke();}
   // Shaded lower rim, transparent centre, sharp elongated sky reflection.
   beadPath(d);const glass=g.createRadialGradient(x-r*.27,y-r*.29,r*.08,x+r*.18,y+r*.34,r*1.18);
   glass.addColorStop(0,dark?`rgba(81,58,91,${a*.45})`:`rgba(230,246,244,${a*.25*shine})`);
   glass.addColorStop(.48,dark?`rgba(25,17,32,${a*.58})`:`rgba(167,204,207,${a*.035})`);
   glass.addColorStop(.83,dark?`rgba(12,7,18,${a*.83})`:`rgba(27,47,49,${a*.28})`);
   glass.addColorStop(1,dark?`rgba(80,53,105,${a*.58})`:`rgba(13,30,34,${a*.53})`);g.fillStyle=glass;g.fill();
   g.strokeStyle=dark?`rgba(124,91,150,${a*.42*shine})`:`rgba(13,35,37,${a*.48})`;g.lineWidth=Math.max(.7,r*.075);g.stroke();
   g.beginPath();g.ellipse(x-r*.30,y-r*.34,r*.39,Math.max(.55,r*.16),-.32,0,Math.PI*2);g.fillStyle=dark?`rgba(194,157,194,${a*.61*shine})`:`rgba(242,252,249,${a*.88*shine})`;g.fill();
   if(r>5){g.beginPath();g.ellipse(x+r*.52,y+r*.34,r*.13,r*.20,.35,0,Math.PI*2);g.fillStyle=dark?`rgba(112,90,155,${a*.33})`:`rgba(192,226,223,${a*.34*shine})`;g.fill();}
  }
  g.restore();
 }
 function tick(now){if(disposed||!active)return;const dt=prev?Math.min(.1,(now-prev)/1000):0;prev=now;const motion=!reduced();stepReceiverPhysics(s,dt,weather,motion);exposure+=dt;
  const style=caseEl.style;style.setProperty('--strap-angle',s.angle.toFixed(2)+'deg');style.setProperty('--strap-wet',s.wet.toFixed(3));style.setProperty('--receiver-oil',s.oil.toFixed(3));
  const f=receiverInterference(exposure,s.oil,motion&&allowGlitch());style.setProperty('--receiver-tear',f.tear.toFixed(3));style.setProperty('--receiver-dim',f.dim.toFixed(3));style.setProperty('--receiver-offset',f.offset.toFixed(2)+'px');
  if(allowRain()){
   if(motion){carry+=clamp(weather.fall)*dt*22;while(carry>=1){carry--;if(drops.length<72){const isOil=rand()<weather.black, surface=rand(),glass=surface<.6;const r=1.5+Math.pow(rand(),2.15)*(glass?12.5:7.5);const x=surface<.4?158+rand()*518:surface<.6?208+rand()*605:75+rand()*815;const y=surface<.4?159+rand()*145:surface<.6?390+rand()*146:65+rand()*475;drops.push({x,y,r,aspect:.61+rand()*.46,v:r>7?6+rand()*14:rand()<.2?5+rand()*11:0,life:1.3+rand()*3.5,oil:isOil,age:0});}}}
   for(let i=drops.length-1;i>=0;i--){const d=drops[i];if(motion){d.age+=dt;if(d.v>0)d.v=Math.min(115,d.v+dt*22);d.y+=d.v*dt;d.life-=dt*(weather.fall>.05?.46:1);}if(d.y>590||d.life<=0)drops.splice(i,1);}
   if(motion&&now-lastMerge>=140){mergeReceiverDrops(drops);lastMerge=now;}
   if(now-lastDraw>=31){draw();lastDraw=now;}
  } else {drops.length=0;carry=0;draw();}
  raf=requestAnimationFrame(tick);
 }
 return {update(w){weather=w||{};},start(){if(active)return;active=true;prev=0;s.angle=0;s.speed=0;if(!reduced())tugReceiver(s,-85);raf=requestAnimationFrame(tick);},tug(k){if(!reduced())tugReceiver(s,k);},dispose(){disposed=true;active=false;cancelAnimationFrame(raf);drops.length=0;}};
}
