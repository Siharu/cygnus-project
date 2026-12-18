// Two-colour hatching and stepped silhouettes, stamped once per species.
// All stamps are anchored at the foot so that trails and landmarks still align.
function stamp(w,h,paint) {
  const canvas=document.createElement('canvas');
  canvas.width=w; canvas.height=h;
  const g=canvas.getContext('2d');
  paint((x,y,c,width=1,height=1)=>{
    g.fillStyle=c;
    g.fillRect(Math.round(x),Math.round(y),width,height);
  });
  return canvas;
}

export function pine(seed) {
  const ink='#132f32', shade='#245052', sun=seed%2?'#8aa673':'#65a288';
  return stamp(21,27,put=>{
    put(9,19,ink,3,8);
    put(9,22,'#c09664',1,4);
    for(let tier=0;tier<3;tier++){
      const radius=5+tier*2, top=tier*6;
      for(let x=-radius;x<=radius;x++){
        const y=top+Math.round(Math.abs(x)*(10-tier)/radius);
        const foot=top+10+(x*x+seed)%3;
        put(10+x,y,ink,1,foot-y+1);
        if(Math.abs(x)<radius){
          put(10+x,y+1,x<=0?'#42786a':shade,1,foot-y-1);
          if(x<=0 || (x+seed)%4===0) put(10+x,y+1,sun,1,1+(x*x+seed)%2);
          if(x<0 && foot-y>5) put(10+x,foot-2,shade);
        }
      }
    }
  });
}

export function crag(seed) {
  return stamp(51,34,put=>{
    const peak=19+seed*2;
    for(let x=0;x<51;x++) {
      const dx=x-peak;
      const top=Math.min(30,Math.round(Math.abs(dx)*(dx<0?28/peak:30/(51-peak))+Math.abs(Math.sin(x*.46+seed))*3));
      const foot=31+(x*7+seed)%3;
      put(x,top,'#182f38',1,foot-top+1);
      for(let y=top+1;y<foot;y++){
        const fault=dx+Math.round(2*Math.sin(y*.7+seed)-y*.23);
        const hatch=(x+Math.floor(y*.7)+seed)%6;
        let color=fault<0 ? (hatch===0?'#577376':'#85958a') : (hatch===0?'#506775':'#314956');
        if(y<9+Math.sin(x*2)*3) color=fault<0?'#f5e5bb':'#9ab4ae';
        if(y===top+1 && dx<0) color='#edd6a7';
        if(y>24 && (x+y)%3) color='#304c50';
        put(x,y,color);
      }
    }
  });
}

// Engraved two-tone compass card, with the four intercardinal points in brass.
export function rose(g,x,y) {
  g.save();
  g.translate(x,y);
  g.fillStyle='#101e25ee'; g.strokeStyle='#d9b778'; g.lineWidth=1;
  for(const radius of [39,34]) {
    g.beginPath(); g.arc(0,0,radius,0,2*Math.PI); g.fill(); g.stroke();
  }
  for(let i=0;i<64;i++) {
    g.fillStyle='#d9b778'; g.fillRect(-.5,-34,1,i%4?2:5); g.rotate(Math.PI/32);
  }
  for(let i=0;i<8;i++){
    for(const side of [-1,1]){
      g.fillStyle=side===1?'#886647':i===0?'#ff8458':i%2?'#dbaf70':'#fff1c7';
      g.beginPath(); g.moveTo(0,0); g.lineTo(side*5,-5); g.lineTo(0,i%2?-18:-30); g.fill();
    }
    g.rotate(Math.PI/4);
  }
  g.fillStyle='#fff1c7'; g.font='12px Silk,monospace'; g.textAlign='center'; g.fillText('N',0,-44);
  g.restore();
}

// Ruined shoreline blocks, with missing windows, staggered roofs and aerials.
export function cityBlock(seed) {
  return stamp(24,32,put=>{
    const roof=seed%3+3;
    for(let x=1;x<23;x++){
      const top=roof+Math.round(Math.abs(11-x)*.4);
      const base=31-Math.round(Math.abs(14-x)*.4);
      put(x,top,'#152531',1,base-top+1);
      if(x===1 || x===22) continue;
      put(x,top+1,'#b6b09a',1,7);
      const y0=roof+9-Math.round(Math.abs(14-x)*.36);
      put(x,y0,x<14?'#65727a':'#384453',1,base-y0);
      for(let y=y0+2;y<base-2;y+=5){
        put(x,y-1,x<14?'#919188':'#57616a');
        if(x%4<2) put(x,y,(seed+x+y)%9===0?'#ffbe69':'#202e37',1,3);
      }
    }
    put(7,roof+1,'#495361',6,4);
    put(7,roof,'#d6c59e',6);
    if(seed%2) put(16,0,'#222b36',1,roof+4);
    else put(3,roof+6,'#28353c',4,5);
  });
}
