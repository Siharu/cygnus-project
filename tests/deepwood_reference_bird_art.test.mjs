import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inflateSync} from 'node:zlib';
const root=new URL('../assets/game/',import.meta.url);
function png(file){
 const b=readFileSync(new URL(file,root));let pos=8,width,height,parts=[];
 while(pos<b.length){const n=b.readUInt32BE(pos),kind=b.toString('ascii',pos+4,pos+8),d=b.subarray(pos+8,pos+8+n);pos+=12+n;
  if(kind==='IHDR'){width=d.readUInt32BE(0);height=d.readUInt32BE(4);assert.equal(d[8],8);assert.equal(d[9],6);assert.equal(d[12],0);}
  if(kind==='IDAT')parts.push(d);
 }
 const raw=inflateSync(Buffer.concat(parts)),stride=width*4,pixels=new Uint8ClampedArray(stride*height);
 function paeth(a,b,c){const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);return pa<=pb&&pa<=pc?a:pb<=pc?b:c;}
 for(let y=0,src=0;y<height;y++){
  const filter=raw[src++];
  for(let x=0;x<stride;x++){
   const i=y*stride+x,a=x>=4?pixels[i-4]:0,b=y>0?pixels[i-stride]:0,c=y>0&&x>=4?pixels[i-stride-4]:0;
   const unfilter=filter===0?0:filter===1?a:filter===2?b:filter===3?Math.floor((a+b)/2):paeth(a,b,c);
   pixels[i]=(raw[src++]+unfilter)&255;
  }
 }
 return {width,height,pixels};
}

// These checks guard sprite rendering defects; anatomy and style still require visual review.
for(const [species,size] of [['white_owl',96],['raven',96],['macaw',96],['woodpecker',60],['goldfinch',60]]) {
 test(species+' six frames keep a hard transparent gutter, joined silhouette and planted perch feet',()=>{
  const {width,height,pixels}=png('critters/bird_'+species+'.png');
  assert.equal(width,size*6);assert.equal(height,size);
  for(let frame=0;frame<6;frame++){
   const mask=new Set(); let bottom=-1;
   for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const a=pixels[(y*width+frame*size+x)*4+3];
    assert.ok(a===0||a===255,species+' soft alpha halo frame '+frame);
    if(a){assert.ok(x>=2&&y>=2&&x<size-2&&y<size-2,species+' clipped cell '+frame);mask.add(y*size+x);bottom=Math.max(bottom,y);}
   }
   assert.ok(mask.size>0);
   // Eight-connected pixels permit diagonal feather tips but catch disconnected claws.
   const stack=[mask.values().next().value]; mask.delete(stack[0]);
   while(stack.length){
    const p=stack.pop(),x=p%size,y=Math.floor(p/size);
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
     const xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=size||yy>=size)continue;
     const j=yy*size+xx;if(mask.delete(j))stack.push(j);
    }
   }
   assert.equal(mask.size,0,species+' detached sprite fragments '+frame);
   if(frame<3)assert.equal(bottom,size-3,species+' unplanted perch frame '+frame);
  }
 });
}
