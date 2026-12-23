import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const source=n=>readFileSync(new URL('../src/station/story/'+n,import.meta.url),'utf8');
test('field chart uses native game artwork and never generated map images',()=>{
 for(const name of ['map3d.js','survey_art.js','survey_ink.js']){
   const s=source(name);
   assert.doesNotMatch(s,/\bnew\s+Image\s*\(|\bcreateImageBitmap\s*\(|chart_atlas|assets\/game\/[^'"\s]+\.(?:png|webp|jpg|jpeg)/i,name);
 }
 const art=source('overhead_map_art.js');
 assert.doesNotMatch(art,/chart_atlas|generated_images|https?:\/\/|\bfetch\s*\(/i);
 assert.match(art,/assets\/game\/architecture\//);
 assert.equal(existsSync(new URL('../assets/game/chart_atlas/',import.meta.url)),false);
});
