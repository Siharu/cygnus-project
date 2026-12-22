// Registered visible-surface atlas wardrobe. One composed texture per pose;
// no additional meshes, draw calls, skinning or change to the gait clock.
export const WARDROBE_SLOTS=Object.freeze(['transparent','skin','hair','detail','jacket','scarf','trousers','boots','backpack']);
export const OUTFITS=Object.freeze({
 default:Object.freeze({id:'default'}),
 // Deliberately a palette proof, not a newly sculpted winter coat.
 'winter-test':Object.freeze({id:'winter-test',palette:{jacket:[1.44,1.27,1.10,5],scarf:[.91,1.21,1.14,2],trousers:[.84,.91,1.05,4],boots:[.83,.88,.95,0],backpack:[.90,.93,1.03,2]}})
});
export const SLOT_INDEX=Object.freeze(Object.fromEntries(WARDROBE_SLOTS.map((name,id)=>[name,id])));
const clamp=n=>Math.max(0,Math.min(255,Math.round(n)));
export function resolveOutfit(outfit='default'){
 if(typeof outfit==='string'){
  if(!OUTFITS[outfit])throw new Error('Unknown Drifter outfit: '+outfit);
  return OUTFITS[outfit];
 }
 if(!outfit||typeof outfit!=='object')throw new TypeError('An outfit id or descriptor is required');
 return outfit;
}
export function tintRGB(rgb,palette){
 if(!palette)return rgb;
 const [r=1,g=1,b=1,offset=0]=palette;
 return [clamp(rgb[0]*r+offset),clamp(rgb[1]*g+offset),clamp(rgb[2]*b+offset)];
}
export function garmentColor(color,slot,outfit){
 const palette=outfit?.palette?.[slot];
 if(!palette)return color;
 const v=parseInt(color.slice(1),16);
 return '#'+tintRGB([v>>16,(v>>8)&255,v&255],palette).map(n=>n.toString(16).padStart(2,'0')).join('');
}
// Inputs are registered RGBA arrays. Mask red stores an exact integer slot id;
// alpha is 255 for labelled pixels. Replacement maps are authored against the
// same dimensions and frame origin, with transparency outside the garment.
export function composeWardrobePixels(source,mask,underlayer,outfit='default',replacements={}){
 outfit=resolveOutfit(outfit);
 if(source.length!==mask.length||source.length!==underlayer.length||source.length%4)throw new RangeError('Wardrobe atlas size mismatch');
 const pixels=new Uint8ClampedArray(source),slots=new Uint8Array(source.length/4);
 const hidden=new Set(outfit.hide||[]);
 const replacementNames=Object.keys(replacements);
 for(const name of replacementNames){
  if(!['jacket','scarf','trousers','boots','backpack'].includes(name))throw new Error('Cannot replace protected body slot: '+name);
  if(replacements[name].length!==source.length)throw new RangeError('Replacement atlas size mismatch: '+name);
 }
 for(let i=0;i<source.length;i+=4){
  if(!source[i+3])continue;
  const id=mask[i+3]?mask[i]:3,name=WARDROBE_SLOTS[id]||'detail';
  slots[i/4]=id;
  if(!['jacket','scarf','trousers','boots','backpack'].includes(name))continue;
  if(hidden.has(name)||replacements[name]){
   pixels.set(underlayer.subarray(i,i+4),i);
   slots[i/4]=underlayer[i+3]?SLOT_INDEX.detail:0;
  }else if(outfit.palette?.[name]){
   pixels.set(tintRGB(source.subarray(i,i+3),outfit.palette[name]),i);
  }
 }
 // Source-over authored pieces in dressing order. Exposed face/hair/skin
 // remains above garments by default; collars/hats need a bespoke head slot.
 for(const name of ['trousers','boots','jacket','backpack','scarf']){
  const layer=replacements[name];
  if(!layer||hidden.has(name))continue;
  for(let i=0;i<layer.length;i+=4){
   const id=slots[i/4],a=layer[i+3]/255;
   if(!a||id===SLOT_INDEX.skin||id===SLOT_INDEX.hair)continue;
   const bg=pixels[i+3]/255,alpha=a+bg*(1-a);
   for(let k=0;k<3;k++)pixels[i+k]=clamp((layer[i+k]*a+pixels[i+k]*bg*(1-a))/alpha);
   pixels[i+3]=clamp(alpha*255);slots[i/4]=SLOT_INDEX[name];
  }
 }
 return {pixels,slots};
}
function imagePixels(image,width,height){
 const cv=document.createElement('canvas');cv.width=width;cv.height=height;
 const g=cv.getContext('2d',{willReadFrequently:true});g.imageSmoothingEnabled=false;g.drawImage(image,0,0);
 return {cv,g,id:g.getImageData(0,0,width,height)};
}
export function composeWardrobeAtlas(image,mask,underlayer,outfit,animation){
 if(!image?.width||!mask||!underlayer||mask.width!==image.width||mask.height!==image.height||underlayer.width!==image.width||underlayer.height!==image.height)return {image,slots:null};
 const {width,height}=image;
 const src=imagePixels(image,width,height);
 const m=imagePixels(mask,width,height).id.data,b=imagePixels(underlayer,width,height).id.data;
 const replacements={};
 for(const [name,animations] of Object.entries(outfit.layers||{})){
  const layer=animations[animation];if(!layer)continue;
  if(layer.width!==width||layer.height!==height)throw new RangeError('Replacement '+name+' for '+animation+' does not match source atlas');
  replacements[name]=imagePixels(layer,width,height).id.data;
 }
 const composed=composeWardrobePixels(src.id.data,m,b,outfit,replacements);
 // The default is mathematically identical; keep the original source image
 // instead of another browser premultiply/unpremultiply cycle at its fringe.
 if(outfit===OUTFITS.default)return {image,slots:composed.slots};
 src.id.data.set(composed.pixels);src.g.putImageData(src.id,0,0);
 return {image:src.cv,slots:composed.slots};
}
export function cellWardrobeSlots(atlasSlots,atlasWidth,x,y,fw,fh,pad=1){
 if(!atlasSlots)return null;
 const width=fw+pad*2,out=new Uint8Array(width*(fh+pad*2));
 for(let row=0;row<fh;row++)out.set(atlasSlots.subarray((y+row)*atlasWidth+x,(y+row)*atlasWidth+x+fw),(row+pad)*width+pad);
 return out;
}
