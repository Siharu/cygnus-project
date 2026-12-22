import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const base=new URL('../assets/game/locations/experiment/',import.meta.url);
test('army sprite atlas contains anchored Blender bakes for every native model placement',()=>{
 const manifest=JSON.parse(fs.readFileSync(new URL('army_style.json',base),'utf8'));
 const png=fs.readFileSync(new URL('army_style_atlas.png',base));
 assert.equal(png.toString('hex',0,8),'89504e470d0a1a0a');
 const width=png.readUInt32BE(16),height=png.readUInt32BE(20);
 const code=fs.readFileSync(new URL('../src/station/experiment_base.js',import.meta.url),'utf8');
 for(const [,name,turn] of code.matchAll(/put\('(\w+)',-?[\d.]+,-?[\d.]+(?:,(-?\d+))?/g)){
   const t=((Number(turn??0)%4)+4)%4;
   assert.ok(manifest[name+'_'+t],name+'_'+t);
 }
 const rects=[];
 for(const m of Object.values(manifest)){
   const [x,y,w,h]=m.rect;
   assert.ok(x>=0&&y>=0&&x+w<=width&&y+h<=height);
   assert.equal(m.w,w);assert.equal(m.h,h);
   assert.ok(m.ppm>0 && m.anchor.every(a=>a>=0&&a<=1));
   for(const r of rects)assert.ok(x+w<=r[0]||r[0]+r[2]<=x||y+h<=r[1]||r[1]+r[3]<=y);
   rects.push(m.rect);
 }
 assert.equal(rects.length,16);
});

test('command-post window normal mask matches its Blender sprite dimensions',()=>{
 const manifest=JSON.parse(fs.readFileSync(new URL('army_style.json',base),'utf8'));
 const image=fs.readFileSync(new URL('command_post_glass.png',base));
 const m=manifest.command_post_0;
 assert.equal(image.toString('hex',0,8),'89504e470d0a1a0a');
 assert.equal(image.readUInt32BE(16),m.w);
 assert.equal(image.readUInt32BE(20),m.h);
 assert.ok(image.length>1000);
});
