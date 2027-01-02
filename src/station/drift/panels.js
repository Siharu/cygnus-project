// Original 96px square tiles. Atlas coordinates are shared by the city model and both playable decks.
import {generator} from './layout.js'
export const names=['plate','deck','hull','glass','door','cream','stack','paw','crate','cargo','lamp','rail','floor','cabin','rug','bunk','food','stove','wood','chart','motor','dial','locker','bench','console','desk','linen','table','vent','iron','red','ocean']
export function panels(factory){
 const cv=factory?factory(768,384):document.createElement('canvas')
 cv.width=768;cv.height=384;cv._key='ship_panels'
 const g=cv.getContext('2d'),rng=generator(4242),ink='171f26',rim='9f997b',br='c88547',white='ffe8ac',rust='95482e'
 function r(c,x,y,w,h){g.fillStyle='#'+c;g.fillRect(Math.floor(x),Math.floor(y),Math.ceil(w),Math.ceil(h))}
 function line(c,x,y,u,v,w=1){
  let n=Math.hypot(u-x,v-y)
  for(let i=0;i<=n;i++)r(c,x+(u-x)*i/n,y+(v-y)*i/n,w,w)
 }
 function ring(c,x,y,s){for(let v=-s;v<=s;v++){let dx=Math.round(Math.sqrt(s*s-v*v));r(c,x-dx,y+v,dx*2+1,1)}}
 function frame(x,y,w,h,c){
  r(ink,x,y,w,h);r('ffffff56',x,y,w-2,h-2);r(c,x+2,y+2,w-5,h-5)
 }
 function glass(x,y,w,h){
  frame(x,y,w,h,'16212c');r('34505c',x+4,y+4,w-10,h*.38)
  for(let a=0;a<w/4;a++)line('80968d65',x+w/2+a,y+4,x+5+a,y+h-6)
  r('131e26',x+w*.6,y,w*.05,h);r(br,x+5,y+h-3,w-10,1)
 }
 const colors='454f51 545959 28353f b3ae90 908a74 b8b59d b44a2c 293338 80563e 894534 f19b46 867255 704e37 7d816e 823f35 48545b 302624 505657 61412c cbbb8c 395251 3a4545 4f6562 5f4033 1d323b 725038 b9ab8e 764935 434f51 263338 9f4029 477784'.split(' ')
 names.forEach((key,i)=>{
  g.save();g.translate(i%8*96,(i>>3)*96);g.beginPath();g.rect(0,0,96,96);g.clip()
  let c=colors[i];r(c,0,0,96,96)
  if(i<10||[13,20,22,28].includes(i)){
   for(let y=0;y<96;y+=i===1?24:48){
    r('00000060',0,y,96,2);r('fff6be42',0,y+2,96,1)
    let x=(y+24)%96;r('00000060',x,y,2,48);for(let j=0;j<96;j+=12){r('191920a0',j,y+5,2,3);r('fff1cd',j,y+5,2,1)}
   }
   for(let i=0;i<50;i++){let x=rng()*96,y=rng()*96;r('53291850',x,y,2,rng()*20);r('bd5e304a',x,y,4,3)}
  }
  if(key==='hull'){r('8c3928',0,71,96,25);r('b26240',0,71,96,2);r('d6b981',0,11,96,4);for(let x of [22,70]){ring(rim,x,26,7);ring(ink,x,26,6);ring('4b7072',x,26,3)}}
  if(i===3){glass(3,13,90,57);r('394944',0,79,96,14)}
  if(i===4){frame(16,3,64,93,'354543');frame(21,7,56,88,'77796a');ring(ink,48,27,14);ring(br,48,27,11);ring('243338',48,27,9);ring(ink,48,63,15);ring('797865',48,63,12);for(let j=0;j<3;j++){let u=Math.cos(j*2.09)*13,v=Math.sin(j*2.09)*13;line(ink,48-u,63-v,48+u,63+v,3)}}
  if(i===6){r(ink,0,0,96,18);r('e3cb92',0,23,96,8)}
  if(i===7){r(rust,0,3,96,6);r(rust,0,87,96,6);for(let j=-2;j<=2;j++){let x=46+16*j,y=21+5*j*j;ring(white,x+1,y,5);for(let t=0;t<27;t++)r(white,x-j*t*.45+Math.sin(t*.2)*2,y+9+t,4,2)}ring(white,47,59,13);ring(ink,47,59,7);ring(br,47,59,4)}
  if(i===8||i===9||i===28){
   for(let x=0;x<96;x+=12){r('00000060',x,0,4,96);r('ffffff55',x+4,0,1,96)}
   for(let y of [0,87])r(ink,0,y,96,8)
   if(i===8){line('ad7845',2,10,88,80,7);line('ad7845',2,80,88,10,7)}
   if(i===9){r('cfbb8a',8,11,22,19);r(ink,10,15,16,3)}
  }
  if(i===10){frame(3,3,90,90,br);r(white,13,13,70,70)}
  if([12,15,18,23,25,27].includes(i)){
   for(let y=0;y<96;y+=12){r('271e22',0,y,96,2);r('b2886455',0,y+2,96,1);r(ink,(y*3)%96,y,1,12)}
  }
  if(i===13){r('324643',0,58,96,38);r('be975c',0,56,96,2);glass(22,7,53,40)}
  if(i===14){for(let x of [3,8,86,91])r('d4a761',x,0,2,96);for(let y=0;y<96;y+=24)for(let x=0;x<96;x+=24){line('c68855',x,y+11,x+11,y);line('c68855',x+11,y,x+23,y+11);line('c68855',x,y+11,x+11,y+23);line('c68855',x+11,y+23,x+23,y+11)}}
  if(i===15)for(let y of [3,47]){frame(0,y,96,44,'21292c');r('b0b09c',5,y+23,83,9);r('e3d4bb',8,y+17,25,9);r('476064',36,y+19,51,14);r('718881',37,y+19,9,13)}
  if(i===16)for(let y=0;y<96;y+=32){for(let x=3;x<88;x+=13){let a=rng()*9;r([rust,'445b46','91764b'][rng()*3|0],x,y+3+a,11,21-a);r('d6b878',x,y+12,11,7);r(rim,x,y+2+a,11,2)}r('956040',0,y+24,96,5)}
  if(i===17||i===21)for(let y of [24,72])for(let x of [24,72]){
   ring(ink,x,y,21);ring(i===17?rust:rim,x,y,16);ring(i===17?ink:'d3cfad',x,y,13);if(i===21)line(ink,x,y+5,x+6,y-8,2)
  }
  if(i===19||i===25){if(i===25)r('dac996',12,8,62,73);for(let y=13;y<75;y+=7)r('73533e99',15,y,27+rng()*27,1);if(i===19)for(let j=0;j<59;j++)r('566f67',65+11*Math.cos(j*.12),20+j,14,2);line(rust,21,63,68,36,2);ring(rust,68,36,4)}
  if(i===20||i===22)for(let x=0;x<96;x+=32){frame(x,0,32,96,c);for(let y=9;y<29;y+=4)r(ink,x+6,y,19,2);r(br,x+3,46,6,11);if(i===20){ring(ink,x+15,70,12);ring(rim,x+15,70,8)}}
  if(i===24){glass(4,3,87,52);for(let x=9;x<88;x+=10){r('97cf99',x,63,5,5);r(rust,x,74,6,6)}}
  if(i===26){frame(4,9,38,78,'eee2c1');r('627878',49,0,47,96);r('496361',53,0,6,96)}
  if(i===27){for(let x of [23,72]){ring('cac299',x,42,17);ring('eee0c5',x,42,12);ring(ink,x,75,10);ring('a99574',x,75,8);ring('4b3630',x,75,6)}}
  for(let j=0;j<920;j++)r(j%2?'12142229':'fff6de1c',rng()*96,rng()*96,rng()*3,1)
  g.restore()
 })
 return cv
}
