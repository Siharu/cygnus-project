// A miniature view west from the relay. All coordinates are physical art pixels.
export function createMiniWeather(container) {
  const cv = document.createElement('canvas');
  cv.id = 'wx-mini';
  cv.width = 54;
  cv.height = 23;
  cv.setAttribute('aria-hidden','true');
  container.prepend(cv);
  const g = cv.getContext('2d');
  const rect = (x,y,w,h,c) => { g.fillStyle=c; g.fillRect(Math.round(x),Math.round(y),w,h); };
  let last = -Infinity, offset = 0;
  function render(now, {hour, wx, moonPhase=.5, flash=0, wind=0}) {
    const calm = document.body.classList.contains('calm-ui') || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (now-last < 100) return;
    if (!calm) offset += Math.min(250,now-last)*wind*.002;
    last = now;
    const night = hour < 5.5 || hour >= 20.5;
    const dusk = !night && (hour < 7.5 || hour >= 17);
    const rain = ['drizzle','rain','storm'].includes(wx);
    const grey = rain || wx==='overcast';
    const sky = grey ? ['#26334a','#607686','#98acac'] : night ? ['#111831','#2c4067','#63708d'] :
      dusk ? ['#5c496c','#be6b6b','#ffbd73'] : ['#347098','#68adbf','#c4dcc9'];
    rect(0,0,54,23,sky[0]);
    for (let x=0;x<54;x++) {
      rect(x,6+x%2,1,16,sky[1]);
      rect(x,12+x%2,1,11,sky[2]);
    }
    if (!grey) {
      if (night) for (const x of [3,10,19,25,30,46,51]) rect(x,x*5%11,1,1,'#eee1ba');
      const phase=moonPhase*2*Math.PI;
      for(let y=-5;y<=5;y++) for(let x=-5;x<=5;x++) {
        const z=27-x*x-y*y;
        if(z>=0 && (!night || x*Math.sin(phase)>=Math.sqrt(z)*Math.cos(phase)))
          rect(37+x,(dusk?12:8)+y,1,1,night?'#dceafa':'#ffedac');
      }
    }
    for(let i=0;i<(grey?10:wx==='cloudy'?5:1);i++) {
      const x=((i*23+offset+28)%80+80)%80-22, y=3+i*7%11;
      rect(x+4,y-2,7,3,sky[2]); rect(x+2,y,14,2,sky[2]);
      rect(x,y+1,19,2,grey?'#435364':night?'#526381':'#ffefd7');
    }
    for(let x=0;x<54;x++) {
      const ridge=16+3*Math.sin(x*.19+2)+Math.sin(x*.8);
      rect(x,ridge,1,13,'#344457');
      rect(x,20+2*Math.sin(x*.14-1),1,8,'#131e2a');
    }
    if(wx==='mist') for(let i=0;i<3;i++) rect(i*12,13+i*3,36,2,'#cadbdc99');
    for(let i=0;i<5;i++) rect(11-i,7+i*3,1+i*2,1,'#141823');
    for(let i=0;i<14;i++) for(const side of [-1,1]) rect(11+side*Math.floor(i/4),7+i,1,1,'#141823');
    rect(11,5,1,2,'#ff7650');
    if(rain) for(let i=0;i<(wx==='drizzle'?10:26);i++) {
      const y=(i*13+(calm?0:now*.034))%23;
      for(let j=0;j<3;j++) rect(((i*17+(y+j)*wind*.3)%54+54)%54,y+j,1,1,'#bfe6f7aa');
    }
    if(!calm && flash>.15) rect(0,0,54,23,'#e3f4ff55');
  }
  return {el:cv,render};
}
