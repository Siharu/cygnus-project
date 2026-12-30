import {isAssistiveClick} from './touch.js';
// Real controls for the selected nearby interaction. Keep the DOM nodes stable
// across gameplay frames: replacing a button between touch-down and click can
// lose the native click or activate whatever moved beneath the finger.
export function createWorldPrompt(root,{touch=false,snapshot,onBegin=()=>{},onAct,onCycle,doc=globalThis.document,win=globalThis.window}){
 const make=(tag,cls)=>{const e=doc.createElement(tag);e.className=cls;return e;};
 const plain=make('span','pr-plain');
 const action=make('button',touch?'pr-act':'pr-desktop');
 action.type='button';
 const badge=make(touch?'span':'kbd','pr-key'),label=make('span','pr-label');
 action.append(badge,label);
 const cycle=make('button','pr-cycle');cycle.type='button';cycle.title='Cycle nearby interactions';
 root.replaceChildren(plain,action,cycle);root.hidden=true;
 const press=new Map(),selections=new Map();
 let pending=null,model=null;
 const apply=next=>{
  const {text='',interact=false,count=0,index=0,actionKey='',cycleKey=''}=next;
  root.hidden=!text;root.classList.toggle('pr-touch',touch&&interact);
  plain.hidden=interact;action.hidden=!interact;cycle.hidden=!interact||count<2;
  if(!interact)plain.textContent=text;
  else{badge.textContent=actionKey;label.textContent=text;action.setAttribute('aria-label',text);}
  if(count>1){cycle.textContent=touch?`↻ ${index}/${count}`:`${cycleKey} · ${index}/${count}`;cycle.setAttribute('aria-label',`Select next nearby interaction (${index} of ${count})`);}
  model=next;
 };
 function resetPress({discard=false}={}){
  const held=[...press];press.clear();selections.clear();
  for(const [id,p] of held){try{if(p.button.hasPointerCapture?.(id))p.button.releasePointerCapture(id);}catch{/* Already gone. */}}
  if(pending){const next=pending;pending=null;if(!discard)apply(next);}
 }
 win?.addEventListener('blur',()=>resetPress());
 win?.addEventListener('pagehide',()=>resetPress());
 doc.addEventListener?.('visibilitychange',()=>{if(doc.hidden)resetPress();});
 const stateKey=o=>[o.text,o.interact,o.count,o.index,o.actionKey,o.cycleKey].join('|');
 function update(next){
  if(!next.text){resetPress({discard:true});if(!model||stateKey(model)!==stateKey(next))apply(next);return;}
  if(press.size){pending=next;return;}
  if(!model||stateKey(model)!==stateKey(next))apply(next);
 }
 // Snapshot the visible object rather than trusting a newly sorted nearest
 // interaction when pointerup arrives. Keep placement locked during touch.
 function bind(button,handler){
  button.addEventListener('pointerdown',e=>{
   if((e.button!=null&&e.button!==0)||button.hidden||root.hidden||[...press.values()].some(p=>p.button===button))return;
   const p={button,x:e.clientX,y:e.clientY,target:snapshot()};
   selections.set(button,p);press.set(e.pointerId,p);
   try{button.setPointerCapture?.(e.pointerId);}catch{/* Browser already released. */}
   onBegin(e);
  });
  button.addEventListener('pointermove',e=>{
   const p=press.get(e.pointerId);if(p?.button!==button)return;
   if(Math.hypot(e.clientX-p.x,e.clientY-p.y)>16)p.target=null;
  });
  const finish=e=>{
   const p=press.get(e.pointerId);if(p?.button!==button)return;
   press.delete(e.pointerId);
   // A drag or canceled contact is never a TAP/NEXT, even if implicit touch
   // capture makes the browser subsequently target this button with a click.
   const r=button.getBoundingClientRect();
   if(e.type!=='pointerup'||Math.hypot(e.clientX-p.x,e.clientY-p.y)>16||e.clientX<r.left-3||e.clientX>r.right+3||e.clientY<r.top-3||e.clientY>r.bottom+3)p.target=null;
   // The native click follows pointerup. Text may change afterward, but the
   // button remains the same node and the snapshot still identifies it.
   if(!press.size&&pending){const next=pending;pending=null;apply(next);}
  };
  for(const t of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(t,finish);
  button.addEventListener('click',e=>{
   e.stopPropagation();
   const p=selections.get(button);selections.delete(button);
   if(button.hidden||root.hidden)return;
   // Keyboard/assistive activation should use the current visible focus.
   const assist=isAssistiveClick(e),q=assist?snapshot():p?.target;
   if(!assist)button.blur();if(q!=null)handler(q);
  });
 }
 bind(action,onAct);
 bind(cycle,onCycle);
 return {update,activate(){if(root.hidden||action.hidden||press.size)return false;const q=snapshot();if(q==null)return false;onAct(q);return true;},get holding(){return press.size>0;},get visible(){return !root.hidden;}};
}
