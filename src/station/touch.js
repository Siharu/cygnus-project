// The visible game canvas owns world gestures. Menus, sliders, journal and
// chart controls are separate DOM surfaces and keep their native scrolling.
export function isPrimaryTouch(win = globalThis.window) {
 const media=win?.matchMedia?.bind(win);
 if(media?.('(pointer: coarse)').matches)return true;
 if(media?.('(pointer: fine)').matches)return false;
 return !!(win?.navigator?.maxTouchPoints || (win&&'ontouchstart' in win));
}
// Chromium can synthesize a touch PointerEvent click with detail===0.
 // That is still a pointer click, not a second keyboard/assistive activation.
export const isAssistiveClick=e=>e.detail===0&&!e.pointerType&&!e.sourceCapabilities?.firesTouchEvents;
const DIRECTIONS=['up','down','left','right','run'];
export function installTouch({surface,playing,act,palClick=()=>false,rest,roll,swing,releaseSwing,cancelSwing,
 win=globalThis.window,doc=globalThis.document,now=()=>performance.now(),after=setTimeout,cancelTimer=clearTimeout}) {
 // Action state is independent of keyboard codes: rebinding WASD on a PC must
 // not break mobile movement or clear a simultaneous hardware keyboard input.
 const moving=Object.fromEntries(DIRECTIONS.map(k=>[k,false]));
 let left=null,right=null,lastTap=-Infinity;
 function clearMove(){for(const d of DIRECTIONS)moving[d]=false;}
 const capture=id=>{try{surface.setPointerCapture?.(id);}catch{/* Pointer already gone. */}};
 const release=id=>{try{if(surface.hasPointerCapture?.(id))surface.releasePointerCapture(id);}catch{/* Already released. */}};
 const active=()=>playing()&&!doc.hidden;
 function reset(){
  const a=left,b=right;left=right=null;lastTap=-Infinity;clearMove();
  if(a)release(a.id);
  if(b){cancelTimer(b.timer);if(b.swinging)cancelSwing?.();release(b.id);}
 }
 function sync(){if(!active())reset();}
 function down(e){
  if(e.pointerType!=='touch'||!active())return;
  const rect=surface.getBoundingClientRect(),mid=rect.left+rect.width/2;
  if(e.clientX<mid){
   if(left)return;
   left={id:e.pointerId,x:e.clientX,y:e.clientY,start:now(),distance:0};capture(e.pointerId);
  }else{
   if(right)return;
   const p=right={id:e.pointerId,x:e.clientX,y:e.clientY,start:now(),moved:false,rolled:false,swinging:false};
   capture(e.pointerId);
   p.timer=after(()=>{if(right===p&&!p.moved&&!p.swinging&&active()){p.swinging=true;swing?.();}},380);
  }
 }
 function move(e){
  if(e.pointerType!=='touch')return;
  if(!active()){reset();return;}
  if(left?.id===e.pointerId){
   let dx=e.clientX-left.x,dy=e.clientY-left.y,m=Math.hypot(dx,dy);left.distance=Math.max(left.distance,m);
   // A floating stick follows larger movements while maintaining a finite run zone.
   if(m>110){left.x+=dx/m*(m-110);left.y+=dy/m*(m-110);dx=e.clientX-left.x;dy=e.clientY-left.y;m=110;}
   clearMove();
   if(m>14){const nx=dx/m,ny=dy/m;moving.right=nx>.38;moving.left=nx<-.38;moving.down=ny>.38;moving.up=ny<-.38;moving.run=m>80;}
  }
  if(right?.id===e.pointerId&&!right.swinging){
   const d=Math.hypot(e.clientX-right.x,e.clientY-right.y);
   if(d>24){right.moved=true;cancelTimer(right.timer);}
   if(d>55&&!right.rolled){right.rolled=true;roll?.();}
  }
 }
 function up(e){
  if(left?.id!==e.pointerId&&right?.id!==e.pointerId)return;
  const completed=e.type==='pointerup'&&active();
  if(left?.id===e.pointerId){
   const p=left;left=null;clearMove();release(p.id);
   if(!completed){lastTap=-Infinity;return;}
   if(p.distance<12&&now()-p.start<250){
    if(palClick(e.clientX,e.clientY)){lastTap=-Infinity;return;}
    const n=now();if(n-lastTap<350){lastTap=-Infinity;rest?.();}else lastTap=n;
   }else lastTap=-Infinity;
  }
  if(right?.id===e.pointerId){
   const p=right;right=null;cancelTimer(p.timer);release(p.id);
   if(p.swinging){if(completed)releaseSwing?.();else cancelSwing?.();}
   else if(completed&&!p.moved&&now()-p.start<380){if(!palClick(e.clientX,e.clientY))act?.();}
  }
 }
 // Capture only a pointer that STARTED on the canvas; UI hits never become
 // a world action, even if the finger drags outside the panel before lifting.
 const listeners=[[surface,'pointerdown',down],[surface,'pointermove',move],[surface,'pointerup',up],
  [surface,'pointercancel',up],[surface,'lostpointercapture',up],[win,'blur',reset],[win,'resize',reset],
  [win,'pagehide',reset],[doc,'visibilitychange',sync]];
 for(const [target,type,fn] of listeners)target.addEventListener(type,fn,{passive:true});
 surface.style.touchAction='none';
 return {isDown:action=>active()&&!!moving[action],sync,reset,destroy(){reset();for(const [target,type,fn] of listeners)target.removeEventListener(type,fn);}};
}
