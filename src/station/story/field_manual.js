// Field guide artwork is schematic, not a screenshot or reveal of undiscovered terrain.
// Uses the same input table and unlocks as the live controls. Rendering is pure and
// never changes discoveries, save fields, or world input.
import { buildKeyList, known, TAPS, keyLabel } from './controls.js';
import { DEFAULT_KEYS } from './core.js';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
export const DODGE_SVG='<svg viewBox="0 0 40 40" aria-hidden="true" fill="none" class="dodge-glyph"><path stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" d="M7 27a14 14 0 0 1 15-20m0 0-5-2m5 2-2 5M8 29h5m-2 5h13m6-5h4M12 22l6-7 7 2 5 8-4 3-6-5-4 4-4-5Z"/><circle cx="28" cy="13" r="3" fill="currentColor" stroke="none"/><path d="M6 18H2m5 4H4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

const diagrams={
  move:'<path d="M21 48 64 20 106 48 64 76Z" class="grid"/><path d="m64 42 0-21m0 0-6 7m6-7 6 7M53 49H31m0 0 7-6m-7 6 7 6M76 49h21m0 0-7-6m7 6-7 6M64 56v17m0 0-6-7m6 7 6-7"/><circle cx="64" cy="41" r="6" class="person"/><path d="M61 43v9m6-9v9M59 50l-4 6m12-6 4 6" class="person"/>',
  interact:'<path d="m18 55 37-20 38 19-37 22Z" class="grid"/><path d="M48 29 75 39v31L48 60zm27 10 16-9v30l-16 10M48 29l16-9 27 10" class="person"/><path d="m36 38 6 6-6 6-6-6Z" class="accent"/><path d="M93 20h18v13H93zM97 24h10m-10 5h7M99 34l-7 7"/>',
  receiver:'<rect x="22" y="11" width="84" height="60" rx="5" class="device"/><rect x="30" y="18" width="60" height="25" rx="1" class="screen"/><path d="M36 28h21m-21 5h12m26 3v-4m4 4v-8m4 8V25m4 11V21" class="screenink"/><path d="M31 49h58v13H31zM45 50v12m15-12v12m15-12v12" class="device"/><path d="M96 21v18m-3-14h6m-6 5h6m-6 5h6M17 35q-8 0-8 18l8 8" class="accent"/>',
  roll:'<path d="M12 63h104m-86-6h20m-7-34-8-10m8 10-12-1m12 1 2-12M26 55a32 32 0 0 1 69-20" class="grid"/><path d="M44 53l17-19 18 4 11 18-10 5-16-11-11 10Z" class="person"/><circle cx="83" cy="28" r="9" class="person"/><path d="M94 22q10 7 13 22m0 0-8-8m8 8 5-10" class="accent"/>',
  crouch:'<path d="M10 66h108" class="grid"/><circle cx="75" cy="25" r="9" class="person"/><path d="M69 34l-20 7-13 20m13-20 23 11 10 13M72 35l13 11-17 13M35 62h17m30 4h16" stroke-width="5" class="person"/><path d="M32 20v20m-6-7 6 7 6-7" class="accent"/>',
  marker:'<path d="M13 57 38 43 50 48 76 33 115 48" class="grid"/><path d="M26 55v-8m0 0 11-6m11 5 14-8m14 0 12-3" stroke-dasharray="3 5"/><path d="m85 18 14 5-14 17-14-17z" class="accent"/><path d="M78 52v-8h15v8" class="person"/>',
  book:'<path d="M20 17q27-8 44 4 17-12 44-4v47q-25-7-44 3-20-10-44-3Z" class="device"/><path d="M64 23v43M30 28l24 3m-24 7 24 3m-24 7 18 2m26-18 24-3m-24 13 24-3m-24 13 16-2"/><path d="M96 20v27l-6-4-6 4V18" class="accent"/>',
  exposure:'<path d="M23 18q10 18 10 22a10 10 0 1 1-20 0q0-4 10-22Zm43 2v26q8 4 8 11a12 12 0 1 1-24 0q0-7 8-11V20a4 4 0 0 1 8 0Z" class="person"/><path d="M97 13v48m0 0-7-8m7 8 7-8M26 49h5m32 3V33" class="accent"/>',
  reserves:'<path d="M15 24h98v12H15zM15 48h98v12H15z" class="grid"/><path d="M18 27h53v6H18zM18 51h28v6H18z" fill="#cbb078" stroke="none"/><path d="M83 22v16M50 46v16" class="accent"/>',
  chart:'<path d="M19 16 49 22 79 16l30 6v45l-30-6-30 6-30-6Z" class="device"/><path d="M49 22v45m30-51v45M22 54l16-12 20 7 19-18 28 16" class="grid"/><path d="M84 24q-9 0-9 9l9 12 9-12q0-9-9-9Z" class="accent"/>',
  bag:'<path d="M46 19v-6h36v6M36 20h56l6 42-9 8H39l-9-8z" class="device"/><path d="M40 39h48v22H40zM49 43v11m30-11v11M45 27h38" class="person"/><path d="M49 47h4m23 0h4" class="accent"/>'
};
export function fieldDiagram(id){
 const path=diagrams[id]||diagrams.book;
 return '<svg viewBox="0 0 128 80" class="field-diagram" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+path+'</svg>';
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
 return '<div class="manual-intro"><small>DRIFTER FIELD MANUAL</small><p>Illustrated controls · '+(options.touch?'touch':'keyboard & mouse')+'</p><p>Only available field tools are shown. These diagrams explain inputs, not undiscovered places.</p></div><div class="manual-lessons">'+lessons.map(l=>'<article id="manual-'+l.id+'" class="manual-lesson">'+fieldDiagram(l.id)+'<div><h3>'+esc(l.title)+'</h3><span class="manual-key">'+esc(l.input)+'</span><p>'+esc(l.text)+'</p></div></article>').join('')+'</div><details class="manual-reference"><summary>All controls for this device</summary><dl>'+table.map(([key,desc])=>'<dt><kbd>'+esc(key)+'</kbd></dt><dd>'+esc(desc)+'</dd>').join('')+'</dl></details>';
}
