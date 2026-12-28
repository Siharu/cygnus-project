import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createObjectivePresentation,createAutosavePulse,fieldTipDuration} from '../src/station/story/hud_presentation.js';
import {fieldHelpCandidate,fieldHelpFlag} from '../src/station/story/field_help.js';
import {placeOverlay} from '../src/station/story/overlay_coordinator.js';
import {createWorldPrompt} from '../src/station/world_prompt.js';

const guide={title:'Find the four operators',text:'Check the cottage and tower.'};
test('objective detail and pulse expire even when the same objective is updated every frame',()=>{
 const p=createObjectivePresentation();
 assert.deepEqual(p.update('objective A',0),{expanded:true,manual:false,pulse:true});
 for(let t=16;t<=6400;t+=16){const s=p.update('objective A',t);assert.equal(s.expanded,true);if(t>320)assert.equal(s.pulse,false);}
 assert.deepEqual(p.update('objective A',6501),{expanded:false,manual:false,pulse:false});
});
test('objective detail is always retrievable and new content resets its reading window',()=>{
 const p=createObjectivePresentation();
 p.update('A',0);
 assert.equal(p.toggle(50).expanded,false);
 assert.equal(p.update('A',1000).expanded,false);
 assert.equal(p.toggle(1000).manual,true);
 assert.equal(p.update('A',30000).expanded,true);
 assert.equal(p.update('B',30001).expanded,true);
 assert.equal(p.state(30001).manual,false);
 assert.equal(p.update('',30002).expanded,false);
 assert.equal(p.update('B',40000).expanded,true);
});
test('autosave frequent 4s checkpoint cadence produces at most one brief notice in 12s',()=>{
 const p=createAutosavePulse();
 const shown=[];
 for(let t=0;t<60000;t+=4000)if(p.shouldShow(t))shown.push(t);
 assert.deepEqual(shown,[0,12000,24000,36000,48000]);
 assert.ok(p.durationMs<=1000);
 assert.ok(p.durationMs*shown.length/60000<.085);
});
test('mobile first-use guidance is brief, scaled and does not reveal game locations',()=>{
 const args={eligible:true,guide,tools:{assignments:true},touch:true,flags:{},vit:{water:1,food:1}};
 const a=fieldHelpCandidate(args);
 assert.equal(a.id,'assignment-menu');assert.match(a.text,/RX → LOG → Logbook \(Assignment\)/);
 assert.equal(fieldHelpCandidate({...args,flags:{[fieldHelpFlag(a.id)]:true}}).id,'status');
 assert.equal(fieldHelpCandidate({...args,eligible:false}),null);
 const b=fieldHelpCandidate({...args,flags:{assignmentBriefOpened:true}});
 assert.equal(b.id,'status');assert.match(b.text,/radio signal/);
 assert.ok(fieldTipDuration({touch:true})<fieldTipDuration({touch:false}));
 assert.ok(fieldTipDuration({touch:true,largeText:true})>fieldTipDuration({touch:true}));
});
test('reserve warning remains higher priority than introductory tip',()=>{
 const a=fieldHelpCandidate({eligible:true,guide,touch:true,tools:{assignments:true},flags:{},vit:{food:.17,water:.9}});
 assert.equal(a.id,'reserves');
});

const css=readFileSync(new URL('../src/station/story/hud.css',import.meta.url),'utf8');
const ui=readFileSync(new URL('../src/station/story/ui.js',import.meta.url),'utf8');
test('layout source retains live status receiver controls, touch focus and modal controls',()=>{
 assert.match(ui,/el\('h-status'\)/);assert.match(ui,/toggleWeather\.id = 'wx-toggle'/);
 assert.match(ui,/cluster\.classList\.toggle\('hide',!s\.show\)/);
 assert.match(ui,/objectiveEl\.addEventListener\('click'/);
 assert.match(ui,/new ResizeObserver\(syncTouchRail\)/);
 assert.match(ui,/miniWx\.render\(now,/);
 assert.match(css,/body\.touch-hud #pr\.pr-touch \.pr-act\{[\s\S]*?min-height:44px;min-width:44px;/);
 assert.match(css,/body\.touch-hud #pr\.pr-touch \.pr-cycle\{[\s\S]*?min-width:44px;min-height:44px/);
 assert.match(css,/body\.touch-hud \.touch-dodge\{[\s\S]*?min-width:44px;min-height:44px/);
 assert.match(css,/body\.touch-hud #h-dock-toggle,body\.touch-hud #shud #h-dock button,body\.touch-hud #help-btn\{[\s\S]*?width:44px!important;height:44px!important/);
 assert.match(css,/body\.touch-hud #playtest-debugger\{top:calc\(var\(--hud-top\) \+ 52px\)/);
 assert.match(ui,/'touch-dodge','playtest-debugger'/);
});

// A synthetic geometry sweep evaluates the actual CSS action rail constraints.
// It intentionally does NOT claim a browser measured the elements' text layout.
function box(left,top,width,height){return {left,top,right:left+width,bottom:top+height};}
const overlap=(a,b,gap=0)=>a.left<b.right+gap&&a.right>b.left-gap&&a.top<b.bottom+gap&&a.bottom>b.top-gap;
for(const [W,H,inset,hud] of [[320,568,[0,0,0,0],1],[393,720,[20,8,24,8],1.3],[768,1024,[0,0,0,0],1.3],[667,375,[8,24,8,24],1],[844,390,[0,35,20,35],1.3]]){
 test(`mobile geometry model: ${W}×${H}, HUD ${hud}×, safe margins ${inset.join('/')}`,()=>{
  const [t,r,b,l]=inset.map(n=>Math.max(10,n)),landscape=W>H&&H<=480;
  const statusW=Math.min(W*.5,136*hud);
  const status=box(l,t,statusW,44),menu=box(W-r-44,t,44,44),debug=box(W-r-62,t+52,62,44);
  const railW=landscape?Math.min(.6*W,W-128):W-l-r-62;
  const rail=box(landscape?(W-railW)/2:l,H-b-54,railW,54);
  const dodge=box(W-r-54,H-b-48,54,48);
  const objective=box(l,status.bottom+7,landscape?Math.min(270,.4*W):Math.min(252,W-l-r-72),44);
  const compassW=Math.max(0,W-l-r-statusW-60);
  const compass=box(W-r-52-Math.min(156,compassW),t,Math.min(156,compassW),44);
  const panels=[status,menu,debug,rail,dodge,objective,compass];
  panels.forEach(p=>{assert.ok(p.left>=l-1e-6);assert.ok(p.right<=W-r+1e-6);assert.ok(p.top>=t-1e-6);assert.ok(p.bottom<=H-b+1e-6);});
  assert.ok(!overlap(menu,debug,7));assert.ok(!overlap(rail,dodge,7));
  assert.ok(!overlap(status,compass));assert.ok(!overlap(compass,menu,7));assert.ok(!overlap(objective,debug,7));
  for(const wanted of [{x:dodge.left+20,y:dodge.top+22},{x:debug.left+25,y:debug.top+24},{x:rail.right-20,y:rail.top+22}]){
   const pos=placeOverlay(wanted,{width:47,height:33},{left:l,top:t,right:W-r,bottom:H-b},panels);
   assert.ok(pos);
   const marker=box(pos.x-23.5,pos.y-16.5,47,33);
   for(const occupied of panels)assert.equal(overlap(marker,occupied,5.99),false);
  }
 });
}

// Exercise the actual prompt module with a fake minimal DOM: native event
// handler attachment, snapshot persistence and drag/cancel behavior.
class Fake{
 constructor(tag){this.tagName=tag;this.children=[];this.listeners=new Map();this.attrs={};this.classes=new Set();this.classList={toggle:(c,on)=>on?this.classes.add(c):this.classes.delete(c)};this.hidden=false;}
 append(...children){this.children.push(...children);}
 replaceChildren(...children){this.children=children;}
 setAttribute(k,v){this.attrs[k]=v;}
 addEventListener(name,fn){if(!this.listeners.has(name))this.listeners.set(name,[]);this.listeners.get(name).push(fn);}
 emit(type,other={}){for(const fn of this.listeners.get(type)||[])fn({type,stopPropagation(){},pointerId:1,clientX:10,clientY:10,detail:1,...other});}
 getBoundingClientRect(){return box(0,0,100,48);}
 blur(){}
}
test('actual touch prompt retains selected object between pointerdown and click, cancels a drag, and cycles',()=>{
 const doc=new Fake('doc'), win=new Fake('win'), root=new Fake('div');
 doc.createElement=(tag)=>new Fake(tag);
 let target='table',calls=[];
 const p=createWorldPrompt(root,{touch:true,snapshot:()=>target,onAct:q=>calls.push(['act',q]),onCycle:q=>calls.push(['cycle',q]),doc,win});
 const next=text=>({text,interact:true,count:2,index:1,actionKey:'TAP',cycleKey:'NEXT'});
 p.update(next('Examine table'));
 const [,action,cycle]=root.children;
 assert.equal(cycle.textContent,'↻ 1/2');
 action.emit('pointerdown');target='bed';p.update(next('Examine bed'));
 assert.equal(action.children[1].textContent,'Examine table');
 action.emit('pointerup');action.emit('click');
 assert.deepEqual(calls,[['act','table']]);assert.equal(action.children[1].textContent,'Examine bed');
 action.emit('pointerdown');action.emit('pointermove',{clientX:65});action.emit('pointerup',{clientX:65});action.emit('click');
 assert.equal(calls.length,1);
 cycle.emit('pointerdown');cycle.emit('pointerup');cycle.emit('click');
 assert.deepEqual(calls[1],['cycle','bed']);
 cycle.emit('pointerdown');cycle.emit('pointercancel');cycle.emit('click');
 assert.equal(calls.length,2);
 action.emit('click',{detail:0});assert.deepEqual(calls[2],['act','bed']);
});
