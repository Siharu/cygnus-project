import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inflateSync} from 'node:zlib';
import {crowbarPose,crowbarMetal,composeCrowbarPixels,createCrowbarFrame,CROWBAR_SIDE_PAD} from '../src/station/drifter_crowbar.js';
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
function cell(atlas,dir,frame){
 const out=new Uint8ClampedArray(66*98*4);
 for(let y=0;y<96;y++){const s=((dir*96+y)*atlas.width+frame*64)*4;out.set(atlas.pixels.subarray(s,s+64*4),((y+1)*66+1)*4);}
 return out;
}
test('all 224 armed frames have source-art-connected grip, visible metal and unchanged hand pixels',()=>{
 let count=0;
 for(const [state,file,cols] of [['idle','player_idle.png',6],['walking','player.png',8],['running','player_run.png',8],['swinging','player_swing.png',6]]){
  const atlas=png(file);
  for(let dir=0;dir<8;dir++)for(let frame=0;frame<cols;frame++){
   const src=cell(atlas,dir,frame),pose=crowbarPose(state,dir,frame),a=composeCrowbarPixels(src,66,98,state,dir,frame);
   assert.equal(a.width,66+2*CROWBAR_SIDE_PAD);assert.equal(a.height,98);
   let held=0,visible=0;
   for(let y=0;y<98;y++)for(let x=0;x<a.width;x++){
    const i=(y*a.width+x)*4,sx=x-CROWBAR_SIDE_PAD;
    const j=(y*66+sx)*4,inCell=sx>=0&&sx<66;
    if(Math.abs(sx-pose.x)<=3&&Math.abs(y-pose.y)<=4&&inCell&&src[j+3]>128){held++;assert.deepEqual(a.pixels.subarray(i,i+4),src.subarray(j,j+4));}
    if(a.pixels[i+3]&&(!inCell||!src[j+3]||a.pixels[i]!==src[j]||a.pixels[i+1]!==src[j+1]||a.pixels[i+2]!==src[j+2]))visible++;
   }
   assert.ok(held>=5, state+' hand '+dir+':'+frame);
   assert.ok(visible>=12,state+' visible iron '+dir+':'+frame);
   count++;
  }
 }
 assert.equal(count,224);
});
test('all metal silhouettes fit the padded sprite cell, including long diagonal swings',()=>{
 const margin=16,w=66+2*CROWBAR_SIDE_PAD+2*margin,h=98+2*margin;
 for(const [state,cols] of [['idle',6],['walking',8],['running',8],['swinging',6]])for(let dir=0;dir<8;dir++)for(let frame=0;frame<cols;frame++){
  const pose=crowbarPose(state,dir,frame),raw=crowbarMetal(w,h,{...pose,x:pose.x+CROWBAR_SIDE_PAD+margin,y:pose.y+margin});
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(raw[(y*w+x)*4+3])
   assert.ok(x>=margin&&x<w-margin&&y>=margin&&y<h-margin,state+' clipped '+dir+':'+frame);
 }
});
test('crowbar artwork is dark opaque weathered metal; unsupported or hand-occupied poses are unarmed',()=>{
 const p=crowbarPose('swinging',2,2),iron=crowbarMetal(66+2*CROWBAR_SIDE_PAD,98,{...p,x:p.x+CROWBAR_SIDE_PAD});
 const colors=new Set();
 for(let i=0;i<iron.length;i+=4)if(iron[i+3]){assert.equal(iron[i+3],255);assert.ok(Math.max(...iron.subarray(i,i+3))<=137);colors.add(iron.slice(i,i+3).join(','));}
 assert.ok(colors.size>=4);
 for(const state of ['rolling','climbing','sliding','resting','sneaking','idle-gesture']){
  assert.equal(crowbarPose(state,2,0),null);
  assert.equal(composeCrowbarPixels(new Uint8ClampedArray(66*98*4),66,98,state,2,0),null);
 }
});
test('compositor reuses one texture, rebuilds on mutable wind version and skips unsupported states',t=>{
 const sourceRGBA=new Uint8ClampedArray(66*98*4);let reads=0,draws=0;
 sourceRGBA.set([201,148,116,255],(60*66+19)*4);
 const source={version:1,image:{width:66,height:98,getContext:()=>({getImageData(){reads++;return{data:sourceRGBA};}})}};
 globalThis.document={createElement:()=>({getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){draws++;}})})};t.after(()=>delete globalThis.document);
 const T={NearestFilter:1,CanvasTexture:class{constructor(image){this.image=image;this.userData={};}}};
 const frame=createCrowbarFrame(T),a=frame(source,'idle',0,0);
 assert.equal(a.image.width,66+2*CROWBAR_SIDE_PAD);assert.ok(a.userData.crowbar);
 assert.equal(frame(source,'idle',0,0),a);assert.equal(reads,1);
 source.version++;assert.equal(frame(source,'idle',0,0),a);assert.equal(reads,2);
 assert.equal(frame(source,'walking',0,1),a);assert.equal(draws,3);
 assert.equal(frame(source,'climbing',0,0),source);assert.equal(reads,3);
});
test('crown shard keeps native hand registration in all carried and attack facings without clipping', async()=>{
 const {crownShardPixels,CROWN_SHARD_ID}=await import('../src/station/secret_weapon.js');
 const margin=16,w=66+2*CROWBAR_SIDE_PAD+2*margin,h=98+2*margin;
 let count=0;
 for(const [state,file,cols] of [['idle','player_idle.png',6],['walking','player.png',8],['running','player_run.png',8],['swinging','player_swing.png',6]]){
  const atlas=png(file);
  for(let dir=0;dir<8;dir++)for(let frame=0;frame<cols;frame++){
   const src=cell(atlas,dir,frame),pose=crowbarPose(state,dir,frame),a=composeCrowbarPixels(src,66,98,state,dir,frame,null,CROWN_SHARD_ID);
   const raw=crownShardPixels(w,h,{...pose,x:pose.x+CROWBAR_SIDE_PAD+margin,y:pose.y+margin});
   let held=0,visible=0;
   for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(raw[(y*w+x)*4+3])assert.ok(x>=margin&&x<w-margin&&y>=margin&&y<h-margin,state+' clipped '+dir+':'+frame);
   for(let y=0;y<98;y++)for(let x=0;x<a.width;x++){
    const i=(y*a.width+x)*4,sx=x-CROWBAR_SIDE_PAD,j=(y*66+sx)*4,inCell=sx>=0&&sx<66;
    if(Math.abs(sx-pose.x)<=3&&Math.abs(y-pose.y)<=4&&inCell&&src[j+3]>128){held++;assert.deepEqual(a.pixels.subarray(i,i+4),src.subarray(j,j+4));}
    if(a.pixels[i+3]&&(!inCell||!src[j+3]||a.pixels[i]!==src[j]||a.pixels[i+1]!==src[j+1]||a.pixels[i+2]!==src[j+2]))visible++;
   }
   assert.ok(held>=5);assert.ok(visible>=12,state+' visible shard '+dir+':'+frame);count++;
  }
 }
 assert.equal(count,224);
});
