import test from 'node:test';
import assert from 'node:assert/strict';
import {cleanCutoutRGBA,coverageMipRGBA} from '../src/station/deepwood_native_art.js';
import fs from 'node:fs';
import {inflateSync} from 'node:zlib';
test('native cutout removes detached opaque matte pixels while retaining visible painted contour, interior green and warm bark',()=>{
 const d=new Uint8Array(7*7*4);
 const set=(x,y,v)=>d.set(v,(y*7+x)*4);const get=(arr,x,y)=>Array.from(arr.slice((y*7+x)*4,(y*7+x)*4+4));
 set(0,0,[110,112,110,255]); // Detached matte.
 set(3,2,[99,101,99,255]); // Grey perimeter with colored local neighbors.
 set(2,3,[37,87,27,255]);set(4,3,[40,83,25,255]);set(3,4,[95,69,36,255]);
 set(3,3,[54,92,20,255]);set(2,2,[50,64,20,255]);set(4,2,[52,85,22,255]);
 const a=cleanCutoutRGBA(d,7,7);
 assert.equal(get(a,0,0)[3],0);
 assert.ok(get(a,3,2)[1]>get(a,3,2)[0]);assert.equal(get(a,3,2)[3],255);
 assert.deepEqual(get(a,3,3),[54,92,20,255]);assert.deepEqual(get(a,3,4),[95,69,36,255]);
 assert.deepEqual(get(d,0,0),[110,112,110,255],'does not mutate source');
});
test('alpha-weighted mips exclude invisible white/black RGB and retain coverage',()=>{
 const d=new Uint8Array([30,110,45,255,255,255,255,0,0,0,0,0,30,90,35,255]);
 const m=coverageMipRGBA(d,2,2);assert.deepEqual([m.width,m.height],[1,1]);
 assert.deepEqual(Array.from(m.data),[30,100,40,128]);
});
test('odd mip dimensions cover all source texels',()=>{
 const d=new Uint8Array([10,20,30,0,10,20,30,0,60,70,80,255]);
 const m=coverageMipRGBA(d,3,1);assert.deepEqual(Array.from(m.data),[60,70,80,85]);
});
test('tree sprites gain true authored source resolution, not a 112px old texture',()=>{
 for(let i=0;i<3;i++){
  const child=n=>fs.readFileSync(new URL('../assets/game/deepwood_art/'+n+'_'+i+'.png',import.meta.url));
  const tr=child('ancient_trunk'),cr=child('ancient_crown'),md=child('ancient_medium');assert.equal(md.readUInt32BE(16),640);assert.equal(md.readUInt32BE(20),840);assert.equal(tr.readUInt32BE(16),384);assert.equal(tr.readUInt32BE(20),1536);assert.equal(cr.readUInt32BE(16),704);assert.equal(cr.readUInt32BE(20),688);
 }
});

function pngAlphaCoverage(buf){
 const w=buf.readUInt32BE(16),h=buf.readUInt32BE(20),stride=w*4,idat=[];
 for(let o=8;o+12<=buf.length;){const n=buf.readUInt32BE(o),k=buf.toString('ascii',o+4,o+8);if(k==='IDAT')idat.push(buf.subarray(o+8,o+8+n));o+=n+12;}
 const raw=inflateSync(Buffer.concat(idat)),prev=new Uint8Array(stride),row=new Uint8Array(stride);let count=0,corner=-1;
 const paeth=(a,b,c)=>{const p=a+b-c,aa=Math.abs(p-a),bb=Math.abs(p-b),cc=Math.abs(p-c);return aa<=bb&&aa<=cc?a:bb<=cc?b:c;};
 for(let y=0;y<h;y++){
  const at=y*(stride+1),f=raw[at];
  for(let x=0;x<stride;x++){
   const a=x>=4?row[x-4]:0,b=prev[x],c=x>=4?prev[x-4]:0;
   const add=f===1?a:f===2?b:f===3?Math.floor((a+b)/2):f===4?paeth(a,b,c):0;
   row[x]=(raw[at+1+x]+add)&255;
   if((x&3)===3){if(y===0&&x===3)corner=row[x];if(row[x])count++;}
  }
  prev.set(row);
 }
 return {coverage:count/(w*h),corner};
}
test('large trunk and branching medium PNGs retain actual clear alpha, never rectangular silhouette',()=>{
 for(const k of ['ancient_trunk','ancient_medium'])for(let i=0;i<3;i++){
  const p=fs.readFileSync(new URL('../assets/game/deepwood_art/'+k+'_'+i+'.png',import.meta.url));
  const q=pngAlphaCoverage(p);assert.equal(q.corner,0);assert.ok(q.coverage>.12&&q.coverage<.55,k+' '+i+' '+q.coverage);
 }
});
