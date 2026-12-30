import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorldPrompt} from '../src/station/world_prompt.js';
function element(tag){
 const events=new Map(),classes=new Set(),attrs={},held=new Set();
 return {tag,hidden:false,children:[],textContent:'',classList:{toggle:(k,v)=>v?classes.add(k):classes.delete(k),contains:k=>classes.has(k)},attrs,
  append(...x){this.children.push(...x);},replaceChildren(...x){this.children=x;},setAttribute(k,v){attrs[k]=v;},
  addEventListener(k,f){events.set(k,[...(events.get(k)||[]),f]);},emit(type,p={}){for(const f of events.get(type)||[])f({type,detail:1,pointerId:1,pointerType:'touch',clientX:1,clientY:1,button:0,stopPropagation(){},...p});},
  setPointerCapture:i=>held.add(i),hasPointerCapture:i=>held.has(i),releasePointerCapture(i){held.delete(i);this.emit('lostpointercapture',{pointerId:i});},
  getBoundingClientRect:()=>({left:0,top:0,right:200,bottom:48}),blur(){this.blurred=true;}};
}
const model=(text,index=1,count=3)=>({text,interact:true,count,index,actionKey:'TAP',cycleKey:'NEXT'});
function fixture(touch=true){
 const doc=element('doc'),win=element('window'),root=element('div');doc.createElement=element;
 let selected={name:'Relay racks'};const actions=[],cycles=[],begins=[];
 const p=createWorldPrompt(root,{touch,snapshot:()=>selected,onBegin:e=>begins.push(e.pointerType),onAct:q=>actions.push(q.name),onCycle:q=>cycles.push(q.name),doc,win});
 p.update(model('Check relay racks'));let [plain,act,next]=root.children;
 return {doc,win,root,p,plain,act,next,actions,cycles,begins,select:n=>{selected={name:n};}};
}
const tap=button=>{button.emit('pointerdown');button.emit('pointerup');button.emit('click');};

test('entire nearby label and NEXT are separate native buttons with stable nodes',()=>{
 const f=fixture();assert.equal(f.act.tag,'button');assert.equal(f.next.tag,'button');assert.equal(f.act.children[0].textContent,'TAP');
 assert.equal(f.act.children[1].textContent,'Check relay racks');assert.equal(f.act.attrs['aria-label'],'Check relay racks');
 assert.equal(f.next.textContent,'↻ 1/3');
 tap(f.act);assert.deepEqual(f.actions,['Relay racks']);assert.deepEqual(f.cycles,[]);
 tap(f.next);assert.deepEqual(f.cycles,['Relay racks']);assert.deepEqual(f.actions,['Relay racks']);
 f.select('Check the sign-in history');f.p.update(model('Compare the operator sign-ins',2));
 assert.equal(f.root.children[1],f.act);assert.equal(f.root.children[2],f.next);assert.equal(f.next.textContent,'↻ 2/3');
 tap(f.act);assert.equal(f.actions.at(-1),'Check the sign-in history');
});

test('pressed target and prompt position are stable until release despite an updated focus',()=>{
 const f=fixture();f.act.emit('pointerdown');assert.equal(f.p.holding,true);
 f.select('Check the sign-in history');f.p.update(model('Compare the operator sign-ins',2));
 assert.equal(f.act.children[1].textContent,'Check relay racks');assert.equal(f.p.holding,true);
 f.act.emit('pointerup');assert.equal(f.p.holding,false);assert.equal(f.act.children[1].textContent,'Compare the operator sign-ins');
 f.act.emit('click');assert.deepEqual(f.actions,['Relay racks']);
 tap(f.next);assert.deepEqual(f.cycles,['Check the sign-in history']);
});

test('prompt drag/cancel/release outside/hidden and blur do not activate or leave prompt locked',()=>{
 const f=fixture();f.next.emit('pointerdown');f.next.emit('pointermove',{clientX:60});f.next.emit('pointerup',{clientX:60});f.next.emit('click');
 assert.deepEqual(f.cycles,[]);assert.equal(f.p.holding,false);
 f.act.emit('pointerdown');f.act.emit('pointercancel');f.act.emit('click');assert.deepEqual(f.actions,[]);
 f.act.emit('pointerdown',{clientX:198});f.act.emit('pointerup',{clientX:205});f.act.emit('click');assert.deepEqual(f.actions,[]);
 f.next.emit('pointerdown',{pointerType:'mouse'});f.win.emit('blur');f.next.emit('click');assert.equal(f.p.holding,false);assert.deepEqual(f.cycles,[]);
 f.act.emit('pointerdown');f.p.update({...model(''),interact:false});assert.equal(f.p.visible,false);assert.equal(f.p.holding,false);
 f.select('New scene');f.p.update(model('New scene'));f.act.emit('pointerup');f.act.emit('click');assert.deepEqual(f.actions,[]);
});

test('desktop focus keyboard activation uses current focus, retains the keyboard prompt and hides unavailable next',()=>{
 const f=fixture(false);assert.equal(f.act.tag,'button');assert.equal(f.act.children[0].tag,'kbd');
 f.select('new focus');f.p.update({...model('new focus',2),actionKey:'E',cycleKey:'X'});f.next.emit('click',{detail:0,pointerType:''});assert.deepEqual(f.cycles,['new focus']);
 f.act.emit('pointerdown',{pointerType:'mouse'});f.select('other focus');f.p.update(model('other focus'));f.act.emit('pointerup',{pointerType:'mouse'});f.act.emit('click');assert.deepEqual(f.actions,['new focus']);
 assert.equal(f.p.activate(),true);assert.deepEqual(f.actions,['new focus','other focus']);
 f.act.emit('click',{detail:0,pointerType:''});assert.deepEqual(f.actions,['new focus','other focus','other focus']);

 f.p.update(model('single',1,1));assert.equal(f.next.hidden,true);f.next.emit('click',{detail:0,pointerType:''});assert.equal(f.cycles.length,1);
 f.p.update({text:'Drag down to climb',interact:false});assert.equal(f.plain.hidden,false);assert.equal(f.act.hidden,true);assert.equal(f.plain.textContent,'Drag down to climb');assert.equal(f.p.activate(),false);
});

test('mobile interaction buttons always anchor in the lower safe area; desktop placement stays adaptive', async()=>{
 const {readFileSync}=await import('node:fs');
 const main=readFileSync(new URL('../src/station/main.js',import.meta.url),'utf8');
 const css=readFileSync(new URL('../src/station/story/hud.css',import.meta.url),'utf8');
 const start=main.indexOf('function placePr()'),mobile=main.indexOf("if(el.classList.contains('pr-touch'))",start),projection=main.indexOf('const actor=projectedActorRect()',start);
 assert.ok(start>=0&&mobile>start&&projection>mobile,'mobile controls return before player projection');
 assert.match(main.slice(mobile,projection),/el\.style\.removeProperty\('bottom'\);el\.style\.removeProperty\('left'\);prPosition=null;return;/);
 assert.match(main.slice(projection),/placeOverlay\(/);
 assert.match(css,/#pr\.pr-touch\{bottom:max\(54px,8vh,calc\(env\(safe-area-inset-bottom\)/);
 assert.match(css,/@media\(max-height:500px\) and \(orientation:landscape\)\{\s*#pr\.pr-touch\{bottom:max\(14px,/);
});

test('detail-zero touch click uses captured interaction, not changed focus; canceled touch stays canceled',()=>{
 const f=fixture();
 f.act.emit('pointerdown');f.select('New focus');f.p.update(model('New focus'));
 f.act.emit('pointerup');f.act.emit('click',{detail:0,pointerType:'touch'});
 assert.deepEqual(f.actions,['Relay racks']);
 f.act.emit('pointerdown');f.act.emit('pointercancel');f.act.emit('click',{detail:0,pointerType:'touch'});
 assert.deepEqual(f.actions,['Relay racks']);
 f.act.emit('click',{detail:0,pointerType:''});assert.deepEqual(f.actions,['Relay racks','New focus']);
});
