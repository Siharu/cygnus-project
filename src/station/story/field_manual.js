// Native-art field manual plates from approved character, prop and field artwork.
// The illustrations teach controls without revealing undiscovered terrain.
// Uses the same input table and unlocks as the live controls. Rendering is pure and
// never changes discoveries, save fields, or world input.
import { buildKeyList, known, TAPS, keyLabel } from './controls.js';
import { DEFAULT_KEYS } from './core.js';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
export const DODGE_SVG='<svg viewBox="0 0 40 40" aria-hidden="true" fill="none" class="dodge-glyph"><path stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" d="M7 27a14 14 0 0 1 15-20m0 0-5-2m5 2-2 5M8 29h5m-2 5h13m6-5h4M12 22l6-7 7 2 5 8-4 3-6-5-4 4-4-5Z"/><circle cx="28" cy="13" r="3" fill="currentColor" stroke="none"/><path d="M6 18H2m5 4H4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
// The low crouched silhouette is displayed only where a roll cannot be used.
export const CROUCH_SVG='<svg viewBox="0 0 40 40" aria-hidden="true" fill="none" class="crouch-glyph"><path stroke="currentColor" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round" d="m12 29 4-9 10 1 4 7-6 2-5-5-3 4-5 3m7-13-3-3-7 3M5 34h30M7 6v9m-3-3 3 3 3-3"/><circle cx="28" cy="13" r="4" fill="currentColor"/></svg>';


const plates=new Set(['move','interact','receiver','roll','crouch','marker','book','exposure','reserves','chart','bag']);
export function fieldDiagram(id){
 const plate=plates.has(id)?id:'book';
 return '<img class="field-plate" src="assets/game/tutorial/'+plate+'.webp" width="512" height="224" alt="" decoding="async">';
}
const item=(id,title,input,text)=>({id,title,input,text});
export function fieldManualLessons({touch=false,keys={},unlocked={}}={}){
 const b={...DEFAULT_KEYS,...keys},key=id=>keyLabel(b[id]);
 const move=buildKeyList(b)[0][0];
 const list=[
  item('move','Walk & run',touch?'Drag on left side · farther to run':move+' · '+key('run'),'Move in screen directions. Run only when you need speed; release to stop.'),
  item('interact','Inspect & interact',touch?'Tap the action · ↻ to cycle':key('act')+' · '+key('focus'),'Select the nearby object, then inspect or interact. Cycle when several objects are close.'),
  item('receiver','Pocket receiver',touch?'RX':key('log'),'Check time, weather and five radio-signal pips. Signal is reception, not health. Use the device for field status and settings.'),
  item('roll','Roll / dodge',touch?'Tap dodge button or swipe right side':key('sneak')+' (tap) · '+key('roll'),'Roll when available. A roll is directional and costs stamina; it is not available in every scene.'),
  item('crouch','Crouch quietly',touch?'Hold dodge button':key('sneak')+' (hold)','Stay low and move quietly while holding the control. Release to stand.'),
  item('reserves','Food & water','Reserves appear when low','Eat and drink before reserves run low. Values are percentages, not a countdown.'),
  item('exposure','Weather exposure','Damp · chilled · cold','Find shelter and rest indoors when cold. The warning reflects your current state.'),
  item('marker','Field marker','Amber arrow · metres','Follow the current route step through paths and gates. A route marker is not an interaction.')
 ];
 if(unlocked.assignments||unlocked.log)list.push(item('book',unlocked.log?'Logbook':'Assignment','Book icon · Receiver LOG','Open the book to read instructions or recorded findings. No future destination is revealed.'));
 if(unlocked.bag)list.push(item('bag','Field bag',touch?'Menu → Bag':key('bag'),'Check carried supplies and select food or water.'));
 if(unlocked.map)list.push(item('chart','Field chart',touch?'Menu → Chart':key('map'),'Read surveyed ground; drag and zoom independently.'));
 return list;
}
export function renderFieldManual(options={}){
 const lessons=fieldManualLessons(options);
 const table=(options.touch?TAPS:buildKeyList(options.keys)).filter(k=>known(k,options.unlocked));
 return '<div class="manual-intro"><small>DRIFTER FIELD MANUAL</small><p>Illustrated controls · '+(options.touch?'touch':'keyboard & mouse')+'</p><p>Illustrated with your field equipment. Only available tools are shown.</p></div><div class="manual-lessons">'+lessons.map(l=>'<article id="manual-'+l.id+'" class="manual-lesson">'+fieldDiagram(l.id)+'<div><h3>'+esc(l.title)+'</h3><span class="manual-key">'+esc(l.input)+'</span><p>'+esc(l.text)+'</p></div></article>').join('')+'</div><details class="manual-reference"><summary>All controls for this device</summary><dl>'+table.map(([key,desc])=>'<dt><kbd>'+esc(key)+'</kbd></dt><dd>'+esc(desc)+'</dd>').join('')+'</dl></details>';
}
