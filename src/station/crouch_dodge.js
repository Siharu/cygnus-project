// One gesture, one action. A long press is never reinterpreted as a dodge,
// including when a slow frame delays its timer. State does not enter saves.
export const CROUCH_HOLD_MS = 165;
// Original field-control glyph: tucked head, bent lead arm and leg, with a
// motion arc. Decorative icon; the parent retains the accessible action label.
export const DODGE_ICON = `<svg viewBox="0 0 40 40" aria-hidden="true" focusable="false" class="dodge-glyph"><path class="dodge-trail" d="M5 25A15 15 0 0 1 21 5m-6 1 6-1-1 6M13 35a15 15 0 0 0 21-12m-1 6 1-6-6 1"/><path d="M23 9 28 11 30 15 27 19 22 19 19 16 19 12Z" fill="currentColor"/><path d="m18 18-7 7 5 6 8-2 3-5-6-4m-4 3 5 2 6-4m-12 10 6 3 7-4" fill="none" stroke="currentColor" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
export function createCrouchDodge({ready, onCrouch, onRoll,
 now=()=>performance.now(),after=setTimeout,cancelTimer=clearTimeout,holdMs=CROUCH_HOLD_MS}) {
 let active=null;
 function cancel(){
  if(!active)return false;
  const p=active;active=null;cancelTimer(p.timer);
  if(p.held)onCrouch(false);
  return true;
 }
 function sync(){
  if(!active)return;
  if(!ready(active.token)){cancel();return;}
  if(!active.held&&now()-active.start>=holdMs){
   active.held=true;onCrouch(true);
  }
 }
 function press(token){
  if(active||!ready(token))return false;
  const p=active={token,start:now(),held:false,timer:null};
  p.timer=after(()=>{if(active===p)sync();},holdMs);
  return true;
 }
 function release(token){
  if(active?.token!==token)return false;
  const tap=!active.held&&now()-active.start<holdMs&&ready(token);
  cancel();
  return tap?!!onRoll():false;
 }
 return {press,release,cancel,sync,get held(){return !!active?.held;},get token(){return active?.token??null;}};
}

// This button owns its pointer; it cannot trigger a world tap or swipe.
// Keyboard/assistive activation has the same one-roll fallback.
export function installDodgeButton({button,controller,ready}){
 let pointer=null;
 const releaseCapture=id=>{try{if(button.hasPointerCapture?.(id))button.releasePointerCapture(id);}catch{}};
 function down(e){
  if(e.button!==0||pointer!==null)return;
  e.preventDefault();e.stopPropagation();
  if(!controller.press('pointer:'+e.pointerId))return;
  pointer=e.pointerId;
  try{button.setPointerCapture(e.pointerId);}catch{}
 }
 function end(e){
  if(pointer!==e.pointerId)return;
  e.preventDefault();e.stopPropagation();
  const id=pointer;pointer=null;
  if(e.type==='pointerup')controller.release('pointer:'+id);
  else if(controller.token==='pointer:'+id)controller.cancel();
  releaseCapture(id);
 }
 function cancel(){
  if(pointer!==null){const id=pointer;pointer=null;
   if(controller.token==='pointer:'+id)controller.cancel();
   releaseCapture(id);
  }
  if(controller.token==='button:key')controller.cancel();
 }
 function key(e){
  if(!['Space','Enter','NumpadEnter'].includes(e.code))return;
  e.preventDefault();e.stopPropagation();
  if(e.type==='keydown'){if(!e.repeat)controller.press('button:key');}
  else controller.release('button:key');
 }
 function click(e){
  e.preventDefault();e.stopPropagation();
  if(e.detail===0&&controller.press('button:assist'))controller.release('button:assist');
 }
 const listeners=[['pointerdown',down],['pointerup',end],['pointercancel',end],['lostpointercapture',end],['keydown',key],['keyup',key],['click',click],['contextmenu',e=>e.preventDefault()],['blur',cancel]];
 for(const [name,fn] of listeners)button.addEventListener(name,fn);
 function sync(){
  const enabled=ready();
  button.hidden=!enabled;
  if(!enabled||(pointer!==null&&controller.token!=='pointer:'+pointer))cancel();
  button.setAttribute('aria-pressed',String(controller.held));
 }
 sync();
 return {sync,cancel,destroy(){cancel();for(const [name,fn] of listeners)button.removeEventListener(name,fn);}};
}
