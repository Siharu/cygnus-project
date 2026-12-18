// Worn pry bar, canteen, hiking boot and a marked Husk file.
const marks = [
  ['........www..','.......wssw..','......ws..s..','.....ws......','....ws.......','...rs........','..rr.........','.sr..........','.ss..........','.rs..........','.ws..........','..ww.........'],
  ['.....www.....','.....sds.....','....sssss....','...whhhhhs...','..whhhsdhhs..','..whhhsdhhs..','..whhhsdhhs..','..whhhsdhhs..','..whhhsdhhs..','..shhhsdhhs..','...sssssss...','.............'],
  ['..sss........','..hwwss......','..hhhsw......','..hhhsw......','..hshhsw.....','..hshhhsw....','..shhhhhswww.','.shhsshhhhhs.','.sssssssssss.','.wwwwwwwwwww.','.ss.ss.ss.ss.','.............'],
  ['..ssssss.....','.swwwwwwss...','.swhhhhhhhs..','.swhddddhhs..','.swhdwwdhhs..','.swhddddhhs..','.swhhddhhhs..','.swhddddhhs..','.swhhhhhhhs..','.swhrrrrrrs..','.ssssssssss..','.............']
];
const palette={w:'#d2cebb',s:'#666e6e',d:'#252b2c',r:'#c66644'};
export function paintBadge(canvas,index) {
  const g=canvas.getContext('2d');
  marks[index].forEach((row,y)=>[...row].forEach((pixel,x)=>{
    if(pixel==='.') return;
    g.fillStyle=palette[pixel] || canvas.dataset.ink;
    g.fillRect(x,y,1,1);
  }));
}

// Rotate overlapping ink currents at different rates on a coarse pixel grid.
export function paintInk(canvas, phase) {
  const {width:w,height:h}=canvas, g=canvas.getContext('2d');
  const frame=g.createImageData(w,h);
  for(let y=0,i=0;y<h;y++) for(let x=0;x<w;x++,i+=4) {
    const dx=x-w*.48, dy=y-h*.52;
    const r=Math.hypot(dx,dy);
    const a=Math.atan2(dy,dx);
    const bend=.45*Math.sin(a*4+r*.08-phase)+.23*Math.sin(a*7-r*.12+phase);
    const curl=3*a+r*.22+bend-2*phase;
    const mist=Math.sin(curl)+.52*Math.sin(2*curl+phase+r*.1)+.24*Math.sin(5*curl-3*a);
    const fade=Math.min(1,r/27,Math.max(0,(83-r)/22));
    const v=5*Math.floor(Math.max(0,2.1+2.3*mist+((x+y)%2)*.55)*fade);
    frame.data[i]=v;
    frame.data[i+1]=v*1.12;
    frame.data[i+2]=v*1.24;
    frame.data[i+3]=255;
  }
  g.putImageData(frame,0,0);
}

export function animateInk(canvas, calm) {
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  function tick() {
    if(!canvas.isConnected) return;
    paintInk(canvas,performance.now()*Math.PI/4000);
    if(!calm && !reduced.matches) setTimeout(tick,80);
  }
  tick();
}
