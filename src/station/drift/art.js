// Small pixel cutouts, created once at section load in the same projection as the station art.
import {generator} from './layout.js'
export function paintArt(key,makeCanvas){
 const size={rib:[326,260],bell:[326,260],husk:[172,232],spindle:[172,232],wreck:[275,219],coach:[243,168],gantry:[120,202],signal:[43,114],skiff:[138,84],arch:[272,218],tilt:[174,210],needle:[148,232],cairn:[180,252],turq:[180,213],violet:[198,211],shard:[94,140]}
 const [w,h]=size[key],C=makeCanvas?makeCanvas(w,h):document.createElement('canvas')
 C.width=w;C.height=h;C._key='drift_'+key
 // The exact projected shape calls feed a shadow-only physical proxy for
 // legacy geology; retain original art and procedural random sequence.
 const shadowParts=/^(turq|violet|shard|needle|tilt|cairn)$/.test(key)?[]:null;
 if(shadowParts)C._shadowParts=shadowParts
 const g=C.getContext('2d'),R=generator(key.charCodeAt(1)*591+w)
 function poly(c,...p){
  g.beginPath();for(let j=0;j<p.length;j+=2)g.lineTo(Math.round(p[j]),Math.round(p[j+1]))
  g.closePath();g.fillStyle='#'+c;g.fill()
 }
 function stroke(c,s,...p){
  g.beginPath();for(let j=0;j<p.length;j+=2)g.lineTo(Math.round(p[j]),Math.round(p[j+1]))
  g.lineWidth=s;g.strokeStyle='#'+c;g.stroke()
 }
 function rect(c,x,y,a,b){g.fillStyle='#'+c;g.fillRect(Math.round(x),Math.round(y),Math.round(a),Math.round(b))}
 const ink='161a21',rust='99513a',gold='dba25c'
 function basalt(x,y,W,H,lean=0,glint=false){
  if(shadowParts)shadowParts.push({kind:'basalt',x,y,w:W,h:H,lean});
  let L=x-W*.5,A=x+W*.5,T=y-H,F=lean*H
  let a=L+F+W*.08,b=A+F-W*.13,m=x+F+W*(R()-.52)*.33,p=x+W*.05
  poly('121922',L,y-H*.06,L-W*.04,T+H*.44,a-1,T+5,m,T,b+1,T+H*.06,A+W*.06,y-H*.2,A,y-4,p,y+2)
  poly('39444a',L,y-H*.05,a,T+H*.09,m,T+H*.14,p,y)
  poly('23303a',p,y,m,T+H*.14,b,T+H*.06,A,y-4)
  poly(glint?'729189':'6a716c',a,T+H*.09,m,T,b,T+H*.06,m,T+H*.15)
  poly('505957',a,T+H*.09,m,T+H*.15,L+W*.16,y-H*.17,L,y-H*.34)
  for(let k=0;k<25;k++){
   let u=R()*.88+.06,v=R()*.69+.13,q=L+u*W+F*(1-v),z=T+H*v,d=(.03+.14*R())*H
   stroke(u>.56?'19212c':R()<.55?'313942':'626963',1+R()*2,q,z,q-d*lean,z+d)
  }
  for(let k=0;k<8;k++){
   let v=.16+R()*.78,q=L+F*(1-v),z=T+H*v
   stroke('1c232a',1+R()*2,q,z,q+W*.24,z+W*.05,q+W*.46,z-W*.014)
   stroke('6a7062',1,q,z-1,q+W*.17,z+W*.023)
  }
  if(glint)stroke('88b8ab',1.5,a,T+H*.1,m,T+.15*H,m-F*.18,T+.31*H)
 }
 function stoneFan(x,y,s){
  for(let i=0;i<12;i++)basalt(x+(R()-.5)*s,y+R()*s*.075,(.12+R()*.16)*s,(.05+R()*.17)*s,.06)
 }
 function prism(x,y,H,width,lean,violet){
  if(shadowParts)shadowParts.push({kind:'prism',x,y,w:width,h:H,lean});
  const p=violet?['211f40','533c77','795795','bd80c8','edb9de','ffe5d3']:['0e303a','145267','238590','65b8af','ade5cd','f5edc9']
  const vx=x+lean*H,vy=y-H,m=x-width*.12,s=vx-width*.15-lean*H*.21,z=vy+H*.22
  poly(p[0],x-width*.45,y-width*.1,s-width*.41,z,vx,vy,s+width*.65,z+5,x+width*.5,y-3,m,y+4)
  poly(p[2],x-width*.45,y-3,s-width*.41,z,s,z+H*.066,m,y+2)
  poly(p[1],s,z+H*.066,s+width*.65,z+5,x+width*.5,y-2,m,y+2)
  poly(p[4],s-width*.41,z,vx,vy,s,z+H*.066)
  poly(p[3],vx,vy,s+width*.65,z+5,s,z+H*.066)
  poly(p[3],s-width*.39,z,s,z+H*.065,x-width*.32,y-H*.25)
  poly(p[2],s+width*.6,z+6,m,y-8,x+width*.41,y-H*.22)
  stroke(p[5],1.5,s-width*.4,z,vx,vy,s,z+H*.066,s+width*.62,z+5)
  stroke(p[4],1,s,z+H*.066,m,y)
  for(let j=0;j<21;j++){
   let u=R()*.7+.27,X=x+lean*H*(1-u)+(R()-.48)*width*.72,Y=vy+H*u
   stroke(R()<.22?p[4]:p[1],1,X,Y,X+2,Y-1,X+width*.15,Y-1)
   if(R()<.3)stroke(p[3],1,X,Y,X+H*.09*lean,Y-H*.09)
  }
 }
 if(key==='spindle'||key==='husk'){
  const red=key==='husk'
  for(let j=0;j<9;j++){
   let x=84+(R()-.5)*96,y=198+R()*21,z=32+R()*107
   for(let [c,w] of [['171827',9],[red?'853834':'51646b',6],[red?'ca6143':'bcba97',2]])
    stroke(c,w,x,y,91+(x-84)*.31,160,x+15,z+32,x+4,z)
   for(let i=0;i<9;i++)rect(red?'6c2926':'647575',x+4+R()*16,z+R()*56,2,8+R()*22)
  }
  for(let j=0;j<16;j++){
   let y=37+9*j,w=9+Math.sin(j*.21)*29
   for(let s of [-1,1]){
    stroke('161820',6,85,y,85+w*s,y+10,85+w*s*1.3,y+23,85+w*s*.82,y+32)
    stroke(red?'c15746':'cccca9',3,85,y,85+w*s,y+10,85+w*s*1.3,y+23,85+w*s*.82,y+32)
   }
  }
  stoneFan(86,210,119)
 }else if(key==='rib'||key==='bell'){
  const deep=key==='bell'
  for(let s of [-1,1]){
   for(let j=0;j<10;j++){
    let x=163+s*(128-5*j),y=226-j*16
    basalt(x,y,32+R()*22,38+R()*44,-s*.22)
    stroke('41313a',3,x,y-23,x-s*9,y+17,x-s*22,y+54)
   }
   for(let j=0;j<8;j++){
    let y=232-j*16,x=163+s*(101-j*2),z=38+j*7
    for(let [c,w] of [['151721',15],[deep?'8c4340':'667d82',11],[deep?'d2875d':'b2cbc1',4]]){
     stroke(c,w,x,y,x+s*19,y-32,x+s*7,y-z,x-s*14,y-z-21,x-s*56,y-z-42,x-s*77,y-z-52)
    }
    stroke('372127',2,x+s*7,y-z,x-s*19,y-z-14,x-s*33,y-z+28+R()*24)
   }
   stoneFan(163+s*97,234,90)
  }
  for(let j=0;j<35;j++){
   let x=92+R()*145
   stroke('33212b',2,x,32,x-12,58,x+6,100+R()*85)
  }
  if(deep){
   for(let i=0;i<119;i++){
    let a=i/119,W=Math.sqrt(1-(a*2-1)**2)*(27+9*Math.sin(a*8)),x=163+Math.cos(a*6)*6
    rect('2b1527',x-W,44+i,W*2,1);rect('902e39',x-W,44+i,W*1.18,1)
    rect('ff6a38',x-W*.68+Math.sin(i*.18)*5,44+i,W*.41,1);rect('ffd87c',x-W*.45,44+i,4,1)
   }
   for(let j=0;j<23;j++){
    let x=148+R()*29
    stroke(j%4?'802333':'e45039',2,x,138,x+13,163,x-9,172+j,x+10,177+R()*65)
   }
  }else for(let j=0;j<8;j++){g.save();g.translate(133+8*j,33+R()*16);g.scale(1,-1);prism(0,0,51+R()*61,14,R()*.23-.12,false);g.restore()}
 }else if(key==='wreck'){
  for(let i=0;i<10;i++)basalt(30+R()*196,194,33+R()*37,70+R()*112,.1)
  poly('221c25',17,96,232,57,263,166,56,197)
  for(let j=0;j<38;j++){
   let x=21+5.53*j,y=96-j
   stroke(j%4===0?'663329':'92452f',5,x,y,x+36,y+93)
   stroke('352b31',2,x+16,y+43,x+18,y+52+R()*42)
  }
  for(let j=0;j<6;j++){let x=55+32*j,y=126-6*j;rect('c7834c',x,y,21,22);rect('0e1119',x+3,y+3,15,16);rect('882830',x+6,y+8,6,4)}
  stoneFan(140,189,191)
 }else if(key==='arch'){
  for(let side of [-1,1]){
   for(let i=0;i<7;i++){
    let a=i*.22,x=136+side*99*Math.cos(a),y=182-135*Math.sin(a)
    basalt(x,y,51+R()*16,42+R()*21,-side*.38*Math.sin(a),true)
   }
   for(let j=0;j<5;j++)prism(136+side*(90+R()*22),192,25+R()*50,10+R()*9,-side*R()*.43,false)
   stoneFan(136+side*96,197,59)
  }
  basalt(136,55,46,48,0,true)
  for(let j=-2;j<=2;j++){
   g.save();g.translate(136+j*16,43);g.scale(1,-1);prism(0,0,26+R()*43,11,j*.04,true);g.restore()
  }
 }else if(['turq','violet','shard'].includes(key)){
  const v=key==='violet'
  basalt(w*.5,h*.9,w*.64,h*.23)
  for(let i=0;i<11;i++){
   let a=(i%2===0?-1:1)*(.05+.46*R())
   prism(w*(.49+.43*a),h*(.86+.007*i),h*(i===4?.81:.14+R()*.46),w*(.058+R()*.145),i===4?-.095:a,v)
  }
  stoneFan(w*.5,h*.94,w*.68)
 }else if(key==='needle'||key==='tilt'||key==='cairn'){
  const cairn=key==='cairn',lean=key==='tilt'?.31:-.105
  for(let j=0;j<7;j++){
   let r=R(),x=w*((lean>0?.34:.56)+(r-.5)*.52)
   basalt(x,h*.91,w*(.14+R()*.24),h*(j===1?(cairn?.40:.87):.14+R()*(cairn?.22:.46)),lean,j===1)
  }
  if(cairn){
   basalt(94,117,127,41,-.2,true);basalt(80,80,89,57,.15);basalt(82,28,40,23,.04,true)
   prism(77,142,39,12,.26,false)
  }
  stoneFan(w*.5,h*.94,w*.68)
 }else if(key==='coach'){
  const face=(u,v)=>[45+u,55+u*.57-v]
  function panel(c,x,y,a,b){poly(c,...face(x,y),...face(x+a,y),...face(x+a,y+b),...face(x,y+b))}
  for(const x of [54,69,185,200]){
   let [X,Y]=face(x-45,-1);rect(ink,X,Y-6,11,13);rect('58514a',X+2,Y-3,5,6)
  }
  panel('492e27',0,1,152,50);panel('96513a',0,8,152,39);panel('d8af74',0,18,152,4);panel('313035',0,0,152,7)
  poly('343439',197,142,236,120,236,67,197,89)
  poly('716957',45,5,84,-17,236,67,197,90)
  for(let i=0;i<15;i++)stroke('534e45',1.5,46+10*i,5+5.6*i,85+10*i,-16+5.6*i)
  for(let i=0;i<9;i++){
   let x=5+i*16
   panel('d39a69',x,23,13,19);panel('192125',x+1,24,11,17);panel('475657',x+2,30,8,10)
   panel('a6ae94',x+2,38,7,1);panel(ink,x+5,25,1,16)
   if(i===3||i===8)panel('443932',x-1,6,14,38)
   for(let j=0;j<14;j++)panel(R()<.5?'663b2e':'ad6841',x+R()*12,8+R()*15,1+2*R(),2+9*R())
  }
  poly(ink,203,134,230,119,230,82,203,97);rect(gold,201,105,3,4);rect(gold,231,87,3,4)
 }else if(key==='signal'||key==='gantry'){
  const tall=key==='gantry',x=w/2
  rect(ink,x-4,20,8,h-28);rect('80583b',x-3,20,3,h-28)
  if(tall){
   for(const y of [24,51]){
    stroke(ink,6,8,y+15,112,y-7)
    for(let a=13;a<111;a+=22){rect('393732',a,y+7-a*.21,5,9);rect('ad9571',a,y+7-a*.21,4,2)}
    stroke(rust,3,20,y+13,x,y+50,100,y-3)
   }
   for(let y=68;y<187;y+=9)rect('51483a',x-9,y,17,2)
  }else{
   rect(ink,10,4,23,40);rect('51403a',12,6,18,35);rect('1b1c1b',14,9,14,28)
   rect('f45b38',17,12,8,7);rect('ffbd69',18,12,4,3);rect('344239',17,27,8,7)
  }
 }else{
  poly('21282b',4,37,41,15,134,48,119,69,93,78,21,60)
  poly('985942',4,37,94,62,133,48,117,67,92,73,18,55)
  poly('e1c199',4,35,41,12,134,46,94,64)
  poly('323838',11,35,43,16,125,46,93,58)
  for(let i=0;i<4;i++)stroke('97765b',5,23+i*18,38+i*5,49+i*18,23+i*6)
  rect(ink,111,38,14,14);rect(rust,110,35,15,6);rect(gold,23,28,9,8)
 }
 const data=g.getImageData(0,0,w,h),s=data.data
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(y*w+x)*4
  if(s[i+3]<110){s[i+3]=0;continue}
  const a=.83+R()*.27+.06*Math.sin(.06*x+.29*y)+.06*Math.sin(.8*y)
  for(let k=0;k<3;k++)s[i+k]=Math.round(s[i+k]*a/6)*6
  s[i+3]=255
 }
 g.putImageData(data,0,0)
 return C
}
