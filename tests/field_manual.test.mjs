import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import { renderFieldManual, fieldManualLessons, DODGE_SVG } from '../src/station/story/field_manual.js';
import { fieldHelpCandidate } from '../src/station/story/field_help.js';

test('guide draws distinct native instructional plates and respects keyboard rebinding',()=>{
 const opts={keys:{up:'ArrowUp',act:'KeyZ',sneak:'KeyJ',log:'KeyY'},unlocked:{}};
 const html=renderFieldManual(opts);
 assert.match(html,/↑\/A\/S\/D/);assert.match(html,/Z · X/);assert.match(html,/J \(tap\)/);assert.match(html,/Y<\/span>/);
 assert.equal((html.match(/class="field-plate"/g)||[]).length,8);
 const names=[...html.matchAll(/src="(assets\/game\/tutorial\/[^"]+)"/g)].map(m=>m[1]);
 assert.equal(new Set(names).size,8);
 for(const f of [...names,'assets/game/tutorial/book.webp','assets/game/tutorial/bag.webp','assets/game/tutorial/chart.webp']){
  const bytes=readFileSync(new URL('../'+f,import.meta.url));
  assert.equal(bytes.toString('ascii',0,4),'RIFF');
  assert.equal(bytes.toString('ascii',8,12),'WEBP');
 }

 assert.ok(!html.includes('manual-book')&&!html.includes('manual-chart')&&!html.includes('manual-bag'));
 assert.ok(!/Bimo|Shu|WNCORE|city|station|cottage|Strayed|Husk/i.test(html));
});
test('mobile guide distinguishes tap roll and hold crouch; known tools unlock only their own cards',()=>{
 const opts={touch:true,unlocked:{assignments:true,bag:true}};
 const lessons=fieldManualLessons(opts);
 assert.match(lessons.find(l=>l.id==='roll').input,/Tap dodge/);
 assert.match(lessons.find(l=>l.id==='crouch').input,/Hold dodge/);
 assert.equal(lessons.find(l=>l.id==='book').title,'Assignment');
 assert.ok(lessons.some(l=>l.id==='bag'));
 assert.ok(!lessons.some(l=>l.id==='chart'));
 assert.match(renderFieldManual({touch:false,unlocked:{log:true,map:true}}),/Logbook/);
 assert.match(DODGE_SVG,/<svg/);assert.match(DODGE_SVG,/aria-hidden="true"/);
});
test('field hint retains full instruction and concise display text',()=>{
 const hint=fieldHelpCandidate({eligible:true,guide:{title:'Field work'},touch:true,tools:{assignments:true}});
 assert.match(hint.text,/RX → LOG/);
 assert.match(hint.short,/book icon/);
});
test('HUD uses existing gated logbook action, guide management screen and unchanged dodge controller',()=>{
 const src=p=>readFileSync(new URL(p,import.meta.url),'utf8');
 const ui=src('../src/station/story/ui.js'),main=src('../src/station/main.js'),game=src('../src/station/story/game.js'),css=src('../src/station/story/hud.css');
 assert.match(ui,/id="h-logbook" type="button" data-a="open:log"/);
 assert.match(ui,/bookAvailable=!!s.show&&!!\(s.tools.log\|\|s.tools.assignments\)/);
 assert.match(ui,/manual\(\)\{return/);assert.match(ui,/screen==='manual'/);
 assert.match(game,/if\(ui.screen==='manual'\)\{/);assert.match(game,/ui.menuFocus\(e.shiftKey\?-1:1\)/);
 assert.match(main,/button.innerHTML=DODGE_SVG/);assert.match(main,/installDodgeButton\(\{button,controller:crouchDodge/);
 assert.match(css,/body.touch-hud \.touch-dodge svg/);
});
