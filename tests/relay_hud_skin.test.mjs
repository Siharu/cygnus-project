import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const source=p=>readFileSync(new URL(p,import.meta.url),'utf8');
test('skin references actual extracted stock and tapes, keeps notes independent of digital type',()=>{
 const css=source('../src/station/story/scattered_pages.css');
 for(const name of ['relay-notebook','relay-paper-interior','relay-tape-1','relay-tape-2']){
 assert.ok(existsSync(new URL('../assets/game/scattered_pages/'+name+'.webp',import.meta.url)));
 assert.match(css,new RegExp(name+'\\.webp'));
 }
 for(const name of ['WNCORE-Relay','WNCORE-Relay-Break'])assert.ok(existsSync(new URL('../src/station/story/fonts/'+name+'.ttf',import.meta.url)));
 assert.match(css,/scatter-paper p[^{}]*\{[^}]*DrifterInk/);
});
