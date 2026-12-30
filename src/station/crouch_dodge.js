import {isAssistiveClick} from './touch.js';
// One gesture, one action. A long press is never reinterpreted as a dodge,
// including when a slow frame delays its timer. State does not enter saves.
export const CROUCH_HOLD_MS = 165;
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
export function installDodgeButton({button,controller,ready,rollAvailable=()=>true}){
 let pointer=null,mode=null;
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
  if(isAssistiveClick(e)&&controller.press('button:assist'))controller.release('button:assist');
 }
 const listeners=[['pointerdown',down],['pointerup',end],['pointercancel',end],['lostpointercapture',end],['keydown',key],['keyup',key],['click',click],['contextmenu',e=>e.preventDefault()],['blur',cancel]];
 for(const [name,fn] of listeners)button.addEventListener(name,fn);
 function sync(){
  const enabled=ready();
  button.hidden=!enabled;
  // Use the exact world roll gate, without changing the gesture or adding
  // cooldown flicker. Crouch remains available in otherwise safe rooms.
  const nextMode=enabled&&rollAvailable();
  if(mode!==nextMode){
   mode=nextMode;
   button.setAttribute('data-roll-available',String(mode));
   button.setAttribute('aria-label',mode?'Dodge: tap to roll, hold to crouch':'Crouch: hold to crouch; rolling unavailable here');
   button.title=mode?'Tap to roll · hold to crouch':'Hold to crouch · rolling unavailable here';
  }
  if(!enabled||(pointer!==null&&controller.token!=='pointer:'+pointer))cancel();
  button.setAttribute('aria-pressed',String(controller.held));
 }
 sync();
 return {sync,cancel,destroy(){cancel();for(const [name,fn] of listeners)button.removeEventListener(name,fn);}};
}
