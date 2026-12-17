// Original 64 px material studies for the modular relay kit. No source sprites.
// Run from repository root with Node and ImageMagick.
import {execFileSync} from 'node:child_process';
const pixels=Buffer.alloc(512*256*3);
let tile=0, seed=739;
const rand=n=>Math.floor(n*((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296));
const ink=0x17151c, iron=0x49434a, gold=0xc09157, rust=0x915439, light=0xe2c292;
function rect(x,y,w,h,c){
  if (!Number.isInteger(c)) throw new Error("Missing colour on tile "+tile);
  for(let j=Math.max(0,y);j<Math.min(y+h,64);j++)
    for(let i=Math.max(0,x);i<Math.min(x+w,64);i++)
      pixels.writeUIntBE(c,3*((tile>>3)*32768+j*512+(tile%8)*64+i),3);
}
function panel(x,y,w,h,c,rim=0x82736a){
  rect(x,y,w,h,ink);rect(x+1,y+1,w-3,h-3,rim);rect(x+2,y+2,w-4,h-4,c);
}
function led(x,y,c){rect(x-1,y-1,6,6,ink);rect(x,y,4,4,c);rect(x,y,3,1,0xfff7c3)}
function slots(x,y,n,w){
  for(let i=0;i<n;i++){rect(x,y+4*i,w,3,0x796a62);rect(x,y+4*i,w,2,ink)}
}
function dial(x,y,r,c){
  for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
    const d=Math.hypot(i,j);
    if(d<=r)rect(x+i,y+j,1,1,d>r-2?ink:d>r-4?c:0x37313a);
  }
  rect(x-1,y-r+2,2,r-2,light);
}
for(;tile<32;tile++){
  panel(0,0,64,64,iron);
  for(const x of [4,57])for(const y of [4,57])rect(x,y,2,2,light);
  switch(tile){
    case 0: case 1: // oak boards and end grain
      for(let y=0;y<64;y+=16){
        panel(0,y,64,17,[0x684631,0x785637,0x59402f,0x694932][y/16],gold);
        for(let j=0;j<33;j++)rect(rand(64),y+2+rand(13),rand(16),1,j%2?0x4e332a:0x92633f);
        for(const x of [3,59])rect(x,y+7,2,2,ink);
      }
      for(const x of [1,56])for(const y of [1,54]){
        panel(x,y,7,9,0x635041);rect(x+2,y+2,2,2,light);
      }
      for(let n=0;n<15;n++)rect(rand(57),rand(62),rand(6),1,0xd09d66);
      break;
    case 2: slots(9,11,11,46);break;
    case 3: // rear hatch
      panel(7,8,50,47,0x34313a);slots(13,13,4,38);
      panel(13,35,17,11,light);dial(44,41,8,gold);break;
    case 4: case 5: case 6: { // radar, spectrum and contour display
      panel(4,5,56,49,0x0b2634,ink);
      for(let i=9;i<54;i+=7){rect(i,8,1,42,0x174556);rect(7,i,49,1,0x174556)}
      for(let x=8;x<56;x++){
        if(tile===4){
          for(let y=8;y<50;y++){
            const r=Math.hypot(x-32,y-29);
            if(r<21 && r%7<1)rect(x,y,1,1,0x499aa0);
          }
          if(x>=32&&x<48)rect(x,60-x,2,2,0xa9f4cd);
        }else if(tile===5){
          const h=3+rand(9)+Math.floor(23*Math.exp(-((x-28)**2)/50));
          rect(x,48-h,1,h,0x277393);rect(x,46-h,1,3,0x9defff);
        }else for(let j=0;j<3;j++)rect(x,17+j*12+Math.round(4*Math.sin(x*.4+j)+rand(4)),1,3,0x72d9ee);
      }
      rect(9,9,12,2,0xb9ebea);led(51,56,0x94fda4);rect(9,56,17,2,gold);break;
    }
    case 7: // receiver
      panel(5,7,54,22,0xce863e);rect(9,11,45,11,0xffd985);
      for(let x=10;x<54;x+=3)rect(x,11,1,x%2?6:3,ink);
      rect(36,9,2,16,rust);dial(16,44,12,gold);dial(47,44,12,gold);led(30,37,0xfe6527);break;
    case 8: // keycaps
      for(let y=6;y<56;y+=11)for(let x=4;x<58;x+=6)panel(x,y,6,10,x===52?rust:0x666062);
      panel(17,50,28,10,iron);break;
    case 9: // operator log
      panel(0,0,64,64,0xd7bb88);rect(9,2,1,60,rust);
      for(let y=9;y<56;y+=5)rect(14,y,16+rand(25),2,0x765847);
      rect(40,4,16,7,rust);break;
    case 10: case 11: case 12:
      panel(4,4,56,56,0x272630);
      for(let y=8;y<56;y+=16){
        panel(7,y,50,15,iron);
        rect(10,y+3,18,4,y===20?light:ink);
        for(let x=34;x<54;x+=7)led(x,y+4,[0xf39139,0x8bde89,0x2d3637,0x4fdaee][rand(4)]);
      }break;
    case 13: dial(32,32,29,0x918474);slots(13,17,8,39);rect(30,6,4,52,ink);break;
    case 14: // leather piping and repairs
      panel(1,1,62,62,0x533c39,0xca8b59);panel(4,4,56,56,0x42333a);
      for(let i=9;i<57;i+=4){rect(i,7,2,1,gold);rect(7,i,1,2,gold);rect(55,i,1,2,gold)}
      rect(42,47,13,7,0x775042);break;
    case 15: panel(2,2,60,60,0x28232b);break;
    case 16: panel(0,0,64,64,0x493e37);panel(9,19,46,26,gold);
      rect(15,25,33,4,ink);rect(15,32,21,4,ink);rect(4,5,12,5,rust);break;
    case 17: panel(0,0,64,64,0xa87342,light);break;
    case 18: panel(0,0,64,64,0x803526);break;
    case 19: panel(0,0,64,64,0x22353a);dial(31,31,24,0x77b7af);break;
    case 25:
      panel(0,0,64,64,0x684331);
      for(let i=0;i<35;i++)rect(rand(64),rand(64),2,rand(30),i%2?0x49302a:0x856041);
      for(const y of [0,53]){panel(0,y,64,11,iron);rect(10,y+3,13,3,gold)}
      break;
    case 26: panel(0,0,64,64,ink);panel(3,7,18,50,rust);panel(42,7,18,50,gold);break;
    case 27:
      panel(0,0,64,64,0x4a3333,gold);panel(4,5,56,54,0x352831);
      for(const x of [12,46]){rect(x,25,5,39,ink);rect(x,25,4,3,gold)}
      panel(22,16,20,8,0x88674a);break;
    case 28:
      panel(2,2,60,60,0x3c3942);slots(10,9,7,44);panel(9,43,23,11,0xb89a72);
      for(const x of [3,57])for(const y of [3,57])rect(x,y,4,4,gold);
      break;
    default: // alternating shelves, rails, painted panels and cable looms
      if(tile%2)slots(12,8,4,40);
      if(tile%3===0)for(let j=0;j<5;j++)for(let y=0;y<64;y++)
        rect(8+j*10+Math.round(4*Math.sin(y*.14+j)),y,3,1,j%2?rust:ink);
      if(tile%4===0)panel(8,42,26,11,gold);
  }
  if(tile===24){
    for(let j=0;j<4;j++)for(let y=0;y<64;y++)rect(7+13*j+Math.floor(Math.sin(y*.16)*6),y,4,1,j%2?0x467b85:0xbb5225);
  }
  // Broken edges, clustered scuffs and low-contrast grain.
  for(let i=0;i<28;i++)rect(rand(64),rand(2)?1:62,rand(5),1,i%2?ink:gold);
  for(let i=0;i<4096;i++){
    const p=3*((tile>>3)*32768+(i>>6)*512+(tile%8)*64+i%64);
    const d=rand(21)-10+(rand(29)===0?rand(55)-24:0);
    for(let k=0;k<3;k++)pixels[p+k]=Math.max(0,Math.min(255,pixels[p+k]+d));
  }
}
// Spare tiles duplicate shared materials so wear never reaches the desks.
for(const [source,target] of [[2,21],[22,29],[23,30],[3,31],[15,18]]){
  for(let y=0;y<64;y++){
    const row=id=>3*((id>>3)*32768+y*512+(id%8)*64);
    pixels.copy(pixels,row(target),row(source),row(source)+192);
  }
}
for(tile of [21,29,30,31,18,13,16,28]){
  for(let i=0;i<28;i++){
    const x=rand(58)+2,y=i<12?(i%2?3:58):rand(56)+4;
    const width=rand(6)+2;
    for(let j=0;j<width;j++){
      const v=y+rand(3);
      rect(x+j,v,1,1+rand(3),0x27232b);
      if(!rand(3))rect(x+j,v+2,1,1,0xa88367);
    }
  }
  for(const x of [4,55])for(const y of [4,55]){
    rect(x-1,y-1,6,6,ink);rect(x,y,4,3,0xb8a38a);rect(x+1,y+1,3,1,iron);
  }
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){
    const p=3*((tile>>3)*32768+y*512+(tile%8)*64+x);
    const edge=Math.min(x,y,63-x,63-y);
    const mottling=Math.sin(x*.32+y*.17)+Math.sin(x*.12-y*.42)+Math.cos(x*.59+y*.33);
    const d=Math.round(mottling*.85)*7+(edge<3?-21:edge===3?22:0);
    for(let k=0;k<3;k++)pixels[p+k]=Math.max(0,Math.min(255,pixels[p+k]+d));
  }
}
execFileSync('convert',['-size','512x256','-depth','8','rgb:-','-strip','assets/game/interior/relay_atlas.png'],{input:pixels});
