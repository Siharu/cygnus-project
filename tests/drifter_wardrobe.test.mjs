import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inflateSync} from 'node:zlib';
import {composeWardrobePixels,OUTFITS,SLOT_INDEX,WARDROBE_SLOTS,resolveOutfit,garmentColor,cellWardrobeSlots} from '../src/station/drifter_wardrobe.js';
const root=new URL('../',import.meta.url);
const dir=new URL('assets/game/drifter_wardrobe/',root);
const manifest=JSON.parse(readFileSync(new URL('manifest.json',dir)));
// The committed atlases are non-interlaced RGBA8 PNGs. Decode with node:zlib
// to verify actual shipped pixels; no browser or png dependency is required.
function png(url){
 const b=readFileSync(url);let pos=8,width,height,parts=[];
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
const animations=Object.entries(manifest.atlases);
test('all six original sheets and their wardrobe layers have exact registered frames',()=>{
 assert.deepEqual(manifest.slots,WARDROBE_SLOTS);
 let frameCount=0;
 for(const [name,spec] of animations){
  const source=png(new URL(spec.source,root)),mask=png(new URL(name+'/mask.png',dir)),under=png(new URL(name+'/underlayer.png',dir));
  assert.equal(source.width,64*spec.cols);assert.equal(source.height,96*spec.rows);
  assert.deepEqual([mask.width,mask.height,under.width,under.height],[source.width,source.height,source.width,source.height]);
  assert.equal(spec.anchors.length,spec.rows);
  for(const row of spec.anchors){assert.equal(row.length,spec.cols);for(const a of row){assert.equal(a.shoulders.length,2);assert.ok(a.head.every(Number.isFinite)&&a.hip.every(Number.isFinite)&&a.axis.every(Number.isFinite));}}
  const layers=WARDROBE_SLOTS.slice(1).map(slot=>png(new URL(name+'/'+slot+'.png',dir)).pixels);
  for(let i=0;i<source.pixels.length;i+=4){
   const a=source.pixels[i+3],tag=mask.pixels[i];
   if(!a){assert.equal(mask.pixels[i+3],0);continue;}
   assert.ok(tag>=1&&tag<=8);assert.equal(mask.pixels[i+3],255);
   assert.equal(layers[tag-1][i],source.pixels[i]);assert.equal(layers[tag-1][i+1],source.pixels[i+1]);
   assert.equal(layers[tag-1][i+2],source.pixels[i+2]);assert.equal(layers[tag-1][i+3],a);
   for(let j=0;j<layers.length;j++)if(j!==tag-1)assert.equal(layers[j][i+3],0);
  }
  const d=composeWardrobePixels(source.pixels,mask.pixels,under.pixels);
  assert.deepEqual(d.pixels,source.pixels);
  frameCount+=spec.cols*spec.rows;
 }
 assert.equal(frameCount,304);
});
test('winter proof changes only actual clothing slots, retains body, silhouette and every frame',()=>{
 for(const [name,spec] of animations){
  const s=png(new URL(spec.source,root)).pixels,m=png(new URL(name+'/mask.png',dir)).pixels,u=png(new URL(name+'/underlayer.png',dir)).pixels;
  const w=composeWardrobePixels(s,m,u,'winter-test').pixels;
  let changed=0;
  for(let i=0;i<s.length;i+=4){
   assert.equal(w[i+3],s[i+3]);
   const different=w[i]!==s[i]||w[i+1]!==s[i+1]||w[i+2]!==s[i+2];
   if(different){assert.ok(m[i]>=SLOT_INDEX.jacket);changed++;}
  }
  assert.ok(changed>1000,name);
 }
});
test('hidden garments expose a clothed base; replacements keep skin and hair above the garment',()=>{
 const src=Uint8ClampedArray.of(200,140,110,255,30,30,40,255,30,110,140,255,170,140,100,255);
 const mask=Uint8ClampedArray.of(1,1,1,255,2,2,2,255,4,4,4,255,8,8,8,255);
 const under=Uint8ClampedArray.of(200,140,110,255,30,30,40,255,42,48,60,255,48,53,62,255);
 const hide=composeWardrobePixels(src,mask,under,{hide:['jacket','backpack']});
 assert.deepEqual(hide.pixels,under);
 const layer=Uint8ClampedArray.of(240,240,240,255,240,240,240,255,100,130,155,255,0,0,0,0);
 const result=composeWardrobePixels(src,mask,under,{id:'new-coat'},{jacket:layer});
 assert.deepEqual([...result.pixels.slice(0,8)],[...src.slice(0,8)]);
 assert.deepEqual([...result.pixels.slice(8,12)],[100,130,155,255]);
 assert.throws(()=>composeWardrobePixels(src,mask,under,{}, {skin:layer}),/protected/);
 assert.throws(()=>composeWardrobePixels(src,mask,under,{}, {jacket:layer.slice(0,4)}),/size mismatch/);
});
test('frame mask padding and gesture garment palette are deterministic',()=>{
 const ids=Uint8Array.of(0,1,2,3,4,5,6,7);
 assert.deepEqual([...cellWardrobeSlots(ids,4,1,0,2,2,1)],[0,0,0,0,0,1,2,0,0,5,6,0,0,0,0,0]);
 assert.equal(garmentColor('#354954','jacket',OUTFITS.default),'#354954');
 assert.notEqual(garmentColor('#354954','jacket',OUTFITS['winter-test']),'#354954');
 assert.throws(()=>resolveOutfit('unknown'),/Unknown/);
});

test('player sprite factory switches dressed textures for every existing animation without adding drawables',async t=>{
 const {createPlayerSprites}=await import('../src/station/player_sprites.js');
 class Canvas{
  _width=1;_height=1;pixels=new Uint8ClampedArray(4);
  get width(){return this._width;}set width(v){this._width=v;this.reset();}
  get height(){return this._height;}set height(v){this._height=v;this.reset();}
  reset(){this.pixels=new Uint8ClampedArray(this.width*this.height*4);}
  getContext(){
   const self=this;
   return {
    drawImage(src,...args){
     const [sx,sy,sw,sh,dx,dy,dw,dh]=args.length===2?[0,0,src.width,src.height,args[0],args[1],src.width,src.height]:args;
     for(let y=0;y<dh;y++)for(let x=0;x<dw;x++){
      const i=((sy+Math.floor(y*sh/dh))*src.width+sx+Math.floor(x*sw/dw))*4,j=((dy+y)*self.width+dx+x)*4;
      self.pixels.set(src.pixels.subarray(i,i+4),j);
     }
    },
    getImageData(){return {data:new Uint8ClampedArray(self.pixels)};},
    putImageData(id){self.pixels.set(id.data);}
   };
  }
 }
 function image(width,height,color){const c=new Canvas();c.width=width;c.height=height;for(let i=0;i<c.pixels.length;i+=4)c.pixels.set(color,i);return c;}
 globalThis.document={createElement:()=>new Canvas()};t.after(()=>delete globalThis.document);
 const T={CanvasTexture:class{constructor(image){this.image=image;this.userData={};}dispose(){this.disposed=true;}},NearestFilter:1};
 const IM={player:image(8,8,[30,100,140,255]),player_idle:image(6,8,[30,100,140,255]),player_run:image(8,8,[30,100,140,255]),player_swing:image(6,8,[30,100,140,255]),player_roll:image(64,8,[30,100,140,255]),player_climb:image(64,2,[30,100,140,255])};
 for(const [name,src] of [['walk',IM.player],['idle',IM.player_idle],['run',IM.player_run],['swing',IM.player_swing],['roll',IM.player_roll],['climb',IM.player_climb]]){
  IM['wardrobe_'+name+'_mask']=image(src.width,src.height,[4,4,4,255]);
  IM['wardrobe_'+name+'_underlayer']=image(src.width,src.height,[42,48,60,255]);
 }
 const PSPR=createPlayerSprites(T,IM,{outline:false});
 const samples={};for(const [state,len] of Object.entries({idle:6,walking:8,running:8,swinging:6,resting:6,rolling:8,climbing:8,sliding:8})){
  assert.equal(PSPR.FR[state].length,8);assert.equal(PSPR.FR[state][0].length,len);
  samples[state]=PSPR.FR[state][0][0];assert.equal(samples[state].userData.outfit.id,'default');
 }
 const pixel=[...samples.walking.image.pixels];
 assert.throws(()=>PSPR.setOutfit({id:'broken',layers:{jacket:{idle:image(2,2,[0,0,0,255])}}}),/does not match/);
 assert.equal(PSPR.outfit.id,'default');assert.equal(PSPR.FR.walking[0][0],samples.walking);assert.ok(!samples.walking.disposed);
 PSPR.setOutfit('winter-test');
 for(const state of Object.keys(samples)){
  assert.notEqual(PSPR.FR[state][0][0],samples[state]);assert.ok(samples[state].disposed);
  assert.equal(PSPR.FR[state][0][0].userData.outfit.id,'winter-test');
 }
 assert.notDeepEqual([...PSPR.FR.walking[0][0].image.pixels],pixel);
 PSPR.setOutfit('default');
 assert.deepEqual([...PSPR.FR.walking[0][0].image.pixels],pixel);
});

test('discarding outfit source textures also releases their cached gesture textures',async t=>{
 const {poseTexture,disposePoseTextures}=await import('../src/station/drifter_poses.js');
 const ctx={translate(){},drawImage(){}};
 globalThis.document={createElement:()=>({getContext:()=>ctx})};t.after(()=>delete globalThis.document);
 const T={CanvasTexture:class{constructor(image){this.image=image;}dispose(){this.disposed=true;}},NearestFilter:1};
 const source={image:{},userData:{outfit:OUTFITS.default}};
 const first=poseTexture(T,source,0,'pet',0);
 assert.equal(poseTexture(T,source,0,'pet',0),first);
 disposePoseTextures(source);assert.ok(first.disposed);
 assert.notEqual(poseTexture(T,source,0,'pet',0),first);
});
