// Deterministic, authored cartographic ink. No image, asset, network or ML
// input: landmarks are vector elevations; terrain strokes come from the
// chart's sampled height field and known region character.
const INK='#514331', DARK='#3e352a', PAPER='#d1c1a0', LIGHT='#e2d3b4', SHADE='#98866b', MID='#b09e80';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function hash(x,y,s=0){let n=(Math.imul(x|0,374761393)+Math.imul(y|0,668265263)+Math.imul(s|0,1274126177))|0;n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296;}
const lerp=(a,b,t)=>a+(b-a)*t;

// A deliberately sparse, coherent graphic vocabulary based on station
// architecture, not a game sprite or a top-down cartoon pictogram.
export function inkLandmarkPlan(key,seed=0){
 const w=120,h=key==='bld_relay_station'?150:key==='bld_water_tower'||key==='bld_watchtower'?125:85,cmd=[];
 const line=(a,b,c=INK,width=1.45)=>cmd.push({op:'line',a,b,c,width});
 const path=(pts,c=INK,width=1.2)=>cmd.push({op:'path',pts,c,width});
 const poly=(pts,fill=PAPER,c=INK,width=1.15)=>cmd.push({op:'poly',pts,fill,c,width});
 const ellipse=(x,y,rx,ry,fill=PAPER,c=INK,width=1.3)=>cmd.push({op:'ellipse',x,y,rx,ry,fill,c,width});
 const box=(x,y,ww,hh,fill=PAPER,c=INK,width=1.1)=>poly([[x,y],[x+ww,y],[x+ww,y+hh],[x,y+hh]],fill,c,width);
 function hatch(x,y,ww,hh,spacing=5,slope=.45,color='#75644d88'){
  for(let i=0;i<=ww;i+=spacing){
   let x0=x+i,x1=x0+hh*slope;
   if(x1>x+ww){const t=(x+ww-x0)/(x1-x0||1);line([x0,y],[x+ww,y+hh*t],color,.72);}
   else line([x0,y],[x1,y+hh],color,.72);
  }
  for(let j=spacing;j<hh;j+=spacing*1.1)line([x,y+j],[x+Math.min(ww,spacing*1.7),y+j+spacing*.22],color,.55);
 }
 function window(x,y,ww,hh){
  box(x,y,ww,hh,DARK,INK,1.2);box(x+2,y+2,ww-4,hh-4,SHADE,DARK,.7);
  line([x+ww/2,y+1],[x+ww/2,y+hh-1],LIGHT,1.15);line([x+1,y+hh/2],[x+ww-1,y+hh/2],LIGHT,1.05);
  line([x-1,y+hh+2],[x+ww+2,y+hh+2],INK,1.6);
 }
 function door(x,y,ww,hh){box(x,y,ww,hh,SHADE,INK,1.1);for(let j=3;j<ww;j+=3)line([x+j,y+1],[x+j,y+hh-1],DARK+'88',.65);line([x+ww-3,y+hh*.56],[x+ww-1,y+hh*.56],LIGHT,1.1);}
 function ground(y){
  for(let i=0;i<18;i++){const x=8+hash(i,seed,2)*104,yy=y+hash(i,seed,3)*5;line([x,yy],[x+2+hash(i,seed,4)*9,yy-.3+hash(i,2,seed)*1.3],'#6b594777',.7);}
 }
 function wall(x,y,ww,hh,depth=15,style='cottage'){
  const d=depth,dy=-d*.46;
  poly([[x+ww,y],[x+ww+d,y+dy],[x+ww+d,y+hh+dy],[x+ww,y+hh]],SHADE);
  hatch(x+ww+2,y+1,Math.max(3,d-4),Math.max(6,hh-7),4,.11);
  box(x,y,ww,hh,PAPER);
  for(let j=4;j<hh;j+=4.6)line([x+2,y+j],[x+ww-2,y+j+(j%3)*.15],'#79684e85',.72);
  line([x,y+hh-2],[x+ww,y+hh-2],DARK,1.5);
  if(style==='depot'){
   for(let k=0;k<2;k++){const xx=x+6+k*(ww*.42);box(xx,y+8,ww*.34,hh-10,SHADE);for(let z=y+11;z<y+hh-3;z+=3.2)line([xx+1,z],[xx+ww*.34-1,z],INK,.7);}
  }else{
   window(x+6,y+7,ww*.19,hh*.32);door(x+ww*.43,y+hh*.34,ww*.17,hh*.66);
   if(ww>35)window(x+ww*.72,y+7,ww*.17,hh*.32);
  }
  if(d>11)window(x+ww+4,y+hh*.20,d-7,hh*.35);
 }
 function gable(x,y,ww,depth,rise=18){
  const d=depth,dy=-d*.46,mid=x+ww*.48;
  poly([[mid,y-rise],[mid+d,y-rise+dy],[x+ww+d+4,y+dy],[x+ww+3,y]],MID);
  for(let i=0;i<7;i++){let t=(i+.15)/7;line([lerp(mid,x+ww+3,t),lerp(y-rise,y,t)],[lerp(mid+d,x+ww+d+4,t),lerp(y-rise+dy,y+dy,t)],INK+'99',.73);}
  poly([[x-3,y],[mid,y-rise],[x+ww+3,y]],LIGHT);
  line([x-4,y],[mid,y-rise-2],DARK,1.65);line([mid,y-rise-2],[x+ww+4,y],DARK,1.65);
  for(let j=0;j<7;j++){const r=(j+1)/8;line([lerp(mid,x,r),lerp(y-rise,y,r)],[lerp(mid,x+ww,r),lerp(y-rise,y,r)],'#89745c88',.65);}
  line([x-4,y],[x+ww+4,y],INK,1.5);
 }
 if(key==='bld_relay_station'){
  const base=105;wall(22,base,65,36,14,'depot');gable(22,base,65,14,15);
  // Relay mast: triangulated tapered steel frame, crossed tension braces,
  // antenna arms and separate overhead guy support. Keep the lattice airy.
  const cx=57,top=8,bottom=109,span=y=>4+(y-top)*.126;
  line([cx-span(bottom),bottom],[cx-2,top],DARK,2.0);line([cx+span(bottom),bottom],[cx+2,top],DARK,2.0);
  line([cx,top-5],[cx,bottom],INK,.82);
  for(let y=top+8;y<bottom-7;y+=10){
   const s0=span(y),s1=span(y+10);
   line([cx-s0,y],[cx+s0,y],DARK,1.1);
   line([cx-s0,y],[cx+s1,y+10],INK,1.05);line([cx+s0,y],[cx-s1,y+10],INK,1.05);
  }
  for(let i=0;i<4;i++){const y=12+i*9,arm=12+i*2;line([cx-arm,y],[cx+arm,y],DARK,1.3);line([cx-arm,y-3],[cx-arm,y+3],INK,.8);line([cx+arm,y-3],[cx+arm,y+3],INK,.8);}
  line([cx,8],[cx,2],DARK,1.7);ellipse(cx,3,1.4,1.6,'#865038',INK,.6);
  line([cx-2,20],[18,109],'#75644d88',.7);line([cx+2,20],[101,105],'#75644d88',.7);ground(143);
 }else if(key==='bld_water_tower'){
  // Oval metal tank over four crossed stilt supports.
  const cx=59,top=19,bottom=56;ellipse(cx,top,29,10,LIGHT,DARK,1.6);
  poly([[30,top],[88,top],[88,bottom-7],[80,bottom],[38,bottom],[30,bottom-7]],PAPER);
  ellipse(cx,top,29,9,LIGHT,INK,1.4);ellipse(cx,bottom-5,29,7,MID,INK,1.2);
  for(let i=1;i<=8;i++){const x=30+i*6.7;line([x,top+8],[x,bottom-10],i>5?INK+'bb':INK+'55',.8);}
  for(const yy of [31,45])line([31,yy],[87,yy],INK+'99',1.05);
  line([cx,10],[cx,4]);line([cx,4],[cx+9,4],INK,.8);
  for(const [x,x1] of [[39,25],[79,93],[49,43],[69,75]])line([x,bottom],[x1,116],DARK,1.7);
  for(const y of [72,91,110]){line([31,y],[87,y],INK,1.0);line([32,y],[88,y+15],INK,1.0);line([88,y],[32,y+15],INK,1.0);}
  line([38,59],[28,116],INK,1.0);line([41,59],[31,116],INK,.8);
  for(let i=0;i<12;i++)line([39-i*.72,60+i*4.6],[42-i*.72,60+i*4.6],INK,.7);
  ground(119);
 }else if(key==='bld_watchtower'){
  wall(33,30,51,32,13,'cottage');gable(33,30,51,13,18);
  box(37,37,42,15,SHADE);for(let k=0;k<3;k++)window(39+k*13,39,11,10);
  for(const [x,b] of [[35,23],[81,92],[47,42],[68,75]])line([x,62],[b,117],DARK,1.8);
  for(let y=68;y<111;y+=16){line([30,y],[88,y],INK,1);line([30,y],[88,y+16],INK,1);line([88,y],[30,y+16],INK,1);}
  for(let i=0;i<10;i++)line([44-i*.25,65+i*5],[48-i*.25,65+i*5],INK,.7);ground(119);
 }else if(key==='bld_ruined_building'){
  const x=17,y=26,ww=77,hh=49;
  poly([[x,y+12],[x+11,y+7],[x+11,y-3],[x+24,y+4],[x+36,y-7],[x+50,y+3],[x+59,y-2],[x+ww,y+7],[x+ww,y+hh],[x,y+hh]],MID);
  poly([[x+ww,y+7],[x+ww+12,y+1],[x+ww+12,y+hh-6],[x+ww,y+hh]],SHADE);
  for(let yy=y+13;yy<y+hh-4;yy+=7)for(let xx=x+4;xx<x+ww-4;xx+=11)line([xx,yy],[xx+8,yy],'#6d594d88',.65);
  for(let k=0;k<3;k++){window(x+8+k*22,y+13,13,12);window(x+8+k*22,y+31,13,12);}
  path([[x+ww-11,y+5],[x+ww-18,y+19],[x+ww-10,y+28],[x+ww-23,y+46]],DARK,1.5);ground(77);
 }else if(key.startsWith('rok_')){
  // Low boulder, angular facets and broken layered ink edges, not a circle.
  const y=60,dy=hash(seed,2)*9;
  poly([[12,y],[20,y-17],[36,y-31],[63,y-31-dy],[85,y-15],[105,y-4],[96,y+10],[30,y+12]],MID);
  poly([[36,y-31],[63,y-31-dy],[70,y-8],[42,y+5],[20,y-17]],LIGHT);
  poly([[70,y-8],[63,y-31-dy],[85,y-15],[105,y-4],[96,y+10],[42,y+5]],SHADE);
  for(let i=0;i<12;i++){const t=hash(i,seed,9);line([32+t*32,y-22+t*12],[40+t*38,y-10+t*17],'#63513d88',.85);}
  ground(74);
 }else {
  const isDepot=key==='bld_maintenance_depot',shed=key==='bld_utility_shed',booth=key==='bld_checkpoint_booth';
  const x=isDepot?12:booth?28:shed?22:17,ww=isDepot?82:booth?55:shed?62:73,depth=isDepot?17:14,y=isDepot?31:35;
  wall(x,y,ww,40,depth,isDepot?'depot':'cottage');
  gable(x,y,ww,depth,isDepot?12:21);
  if(!shed&&!isDepot&&!booth){box(x+ww*.71,y-26,8,16,MID);line([x+ww*.70,y-27],[x+ww*.84,y-27],DARK,1.8);}
  ground(77);
 }
 return {w,h,cmd};
}

export function inkLandmark(key,seed=0){
 const plan=inkLandmarkPlan(key,seed),c=document.createElement('canvas');c.width=plan.w*2;c.height=plan.h*2;
 const g=c.getContext('2d');g.scale(2,2);g.lineJoin='round';g.lineCap='round';
 for(const q of plan.cmd){
  g.beginPath();
  if(q.op==='line'){g.moveTo(...q.a);g.lineTo(...q.b);}
  else if(q.op==='ellipse')g.ellipse(q.x,q.y,q.rx,q.ry,0,0,Math.PI*2);
  else {q.pts.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));if(q.op==='poly')g.closePath();}
  if(q.fill){g.fillStyle=q.fill;g.fill();}
  if(q.c){g.strokeStyle=q.c;g.lineWidth=q.width;g.stroke();}
 }
 return c;
}

// Pure terrain stroke field. Every line is driven by sampled elevation and
// known biome character. No arbitrary mountain pictures or repeated stamps.
export function surveyInkStrokes({x0,y0,x1,y1,elevation,region,nearRoute,step=.70}){
 const hatch=[],wood=[];
 for(let iy=0,y=y0; y<y1; y+=step,iy++)for(let ix=0,x=x0;x<x1;x+=step,ix++){
  const xx=x+(hash(ix,iy,1)-.5)*step*.75,yy=y+(hash(ix,iy,2)-.5)*step*.75;
  const e=elevation(xx,yy),dx=(elevation(xx+.35,yy)-elevation(xx-.35,yy))/.7,dy=(elevation(xx,yy+.35)-elevation(xx,yy-.35))/.7;
  const slope=Math.hypot(dx,dy),rg=region(xx,yy),open=1-Math.max(rg.sheet||0,rg.meadow||0,rg.city||0);
  if(e>.24&&slope>.018&&hash(ix,iy,3)<clamp(slope*16,.10,.91)&&!nearRoute(xx,yy,.7)){
   const ux=-dx/slope,uy=-dy/slope,len=clamp(.27+slope*9+hash(ix,iy,5)*.53,.30,1.6);
   hatch.push({x:xx,y:yy,dx:ux*len,dy:uy*len,alpha:clamp(.13+slope*3.6,.14,.43),weight:.055+hash(ix,iy,4)*.045,e});
  }
  // Fine twig-and-canopy hatching, clustered by observed woodland density;
  // no outline circles or identical conifer glyphs.
  const density=clamp(open*(rg.silvan*.68||0)+open*(.25+hash(Math.floor(ix/8),Math.floor(iy/8),17)*.30),0,.85);
  if(e<.69&&open>.62&&!nearRoute(xx,yy,1.0)&&hash(ix,iy,6)<density*.26){
   const scale=.24+hash(ix,iy,7)*.25;
   wood.push({x:xx,y:yy,scale,seed:Math.floor(hash(ix,iy,8)*10000)});
  }
 }
 return {hatch,wood};
}

// Engraved ridge crowns are contour cross-sections sampled from the same
// elevation function. Mild, deterministic pen serration is proportional to
// relief; flat ground never invents a mountain.
export function surveyRidgeProfiles({x0,x1,rows,elevation,step=.65,scale=17}){
 return rows.map((y,j)=>{
  const points=[];
  for(let i=0,x=x0;x<=x1+.01;x+=step,i++){
   const e=elevation(x,y),relief=Math.max(0,e-.34),sharpen=Math.max(0,e-.48);
   const jag=(hash(i,j,24)-.48)*sharpen*4.3;
   const height=relief*scale+jag;
   points.push({x,y:y-height,base:y+Math.max(0,e-.42)*1.4,e});
  }
  return {y,points};
 });
}
