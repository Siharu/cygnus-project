import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {DODGE_ICON} from '../src/station/crouch_dodge.js';
import {fieldHelpCandidate,fieldHelpFlag} from '../src/station/story/field_help.js';
const source=p=>readFileSync(new URL(p,import.meta.url),'utf8');
test('dodge glyph is decorative and the production button keeps accessible tap/hold semantics',()=>{
 assert.match(DODGE_ICON,/<svg[^>]*aria-hidden="true"[^>]*focusable="false"/);
 assert.match(DODGE_ICON,/dodge-trail/);
 const main=source('../src/station/main.js');
 assert.match(main,/button.innerHTML=DODGE_ICON/);
 assert.match(main,/aria-label','Dodge: tap to roll, hold to crouch'/);
 assert.doesNotMatch(main,/<span>Dodge<\/span>/);
 const flags={[fieldHelpFlag('status')]:true};
 const tip=fieldHelpCandidate({eligible:true,touch:true,tools:{sneak:true},guide:{title:'Check'},flags});
 assert.equal(tip.id,'dodge');assert.match(tip.text,/Hold it to crouch/);
 flags[fieldHelpFlag('dodge')]=true;
 assert.equal(fieldHelpCandidate({eligible:true,touch:true,tools:{sneak:true},guide:{title:'Check'},flags}),null);
});
test('skin references actual extracted stock and tapes, keeps notes independent of digital type',()=>{
 const css=source('../src/station/story/scattered_pages.css');
 for(const name of ['relay-notebook','relay-paper-interior','relay-tape-1','relay-tape-2']){
 assert.ok(existsSync(new URL('../assets/game/scattered_pages/'+name+'.webp',import.meta.url)));
 assert.match(css,new RegExp(name+'\\.webp'));
 }
 for(const name of ['WNCORE-Relay','WNCORE-Relay-Break'])assert.ok(existsSync(new URL('../src/station/story/fonts/'+name+'.ttf',import.meta.url)));
 assert.match(css,/scatter-paper p[^{}]*\{[^}]*DrifterInk/);
});
