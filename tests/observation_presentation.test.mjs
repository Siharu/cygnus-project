import test from 'node:test';
import assert from 'node:assert/strict';
import {observationPresentation,renderSceneObservation} from '../src/station/story/observation_presentation.js';
const esc=s=>String(s??'').replace(/[&<>"]/g,v=>'&#'+v.charCodeAt(0)+';');
const btn=(act,label,cls='')=>`<button type="button" data-a="${act}" class="${cls}">${label}</button>`;
test('observations and evidence are scene captions; explicit physical documents alone use paper',()=>{
 assert.equal(observationPresentation({type:'observation'}),'scene');
 assert.equal(observationPresentation({type:'evidence',confirmLabel:'Record tracks'}),'scene');
 assert.equal(observationPresentation({type:'evidence',presentation:'document'}),'document');
 for(const type of ['keepsake','supply','reward'])assert.equal(observationPresentation({type}),'item');
});
test('scene caption preserves exact clue, escapes copy, and offers explicit confirmation and defer',()=>{
 let invoked=0;
 const arg={type:'evidence',title:'Boot <tracks>',text:'One\nTwo & three.',confirmLabel:'Record >',onConfirm(){invoked++}};
 const html=renderSceneObservation(arg,{btn,esc});
 assert.match(html,/role="dialog"/);
 assert.match(html,/Boot &#60;tracks&#62;/);
 assert.match(html,/One\nTwo &#38; three\./);
 assert.match(html,/data-a="inspect-confirm"[^>]*>Record &#62;</);
 assert.match(html,/data-a="close"[^>]*>Leave it for now</);
 assert.doesNotMatch(html,/inspect-slip|inspection_slip|specimen-kind/);
 assert.equal(invoked,0);
});
test('ordinary observations dismiss normally without inventing another evidence action',()=>{
 const html=renderSceneObservation({title:'Road blockade',text:'The road is obstructed.'},{btn,esc});
 assert.match(html,/data-a="close"[^>]*>Continue</);
 assert.doesNotMatch(html,/inspect-confirm/);
});
