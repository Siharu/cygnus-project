import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {installTouch,isPrimaryTouch} from '../src/station/touch.js';

function target(){
 const listeners=new Map();
 return {listeners,style:{},addEventListener(type,fn){const a=listeners.get(type)||[];a.push(fn);listeners.set(type,a);},removeEventListener(type,fn){listeners.set(type,(listeners.get(type)||[]).filter(f=>f!==fn));},emit(type,props={}){for(const fn of [...(listeners.get(type)||[])])fn({type,...props});}};
}
function fixture(){
 const window=target(),document=target(),surface=target();document.hidden=false;
 const capture=new Set();Object.assign(surface,{getBoundingClientRect:()=>({left:0,width:400}),setPointerCapture:id=>capture.add(id),hasPointerCapture:id=>capture.has(id),releasePointerCapture:id=>capture.delete(id)});
 let playing=true,t=1000,next=0,pal=false;
 const jobs=new Map(),calls=[];
 const input=installTouch({surface,playing:()=>playing,palClick:()=>{if(pal)calls.push('companion');return pal;},act:()=>calls.push('act'),rest:()=>calls.push('rest'),roll:()=>calls.push('roll'),swing:()=>calls.push('swing'),releaseSwing:()=>calls.push('release'),cancelSwing:()=>calls.push('cancel'),win:window,doc:document,now:()=>t,after:(fn,ms)=>{const id=++next;jobs.set(id,{fn,t:t+ms});return id;},cancelTimer:id=>jobs.delete(id)});
 const pointer=(type,id,x,y,extra={})=>surface.emit(type,{pointerType:'touch',pointerId:id,clientX:x,clientY:y,...extra});
 const advance=ms=>{t+=ms;for(const [id,j] of [...jobs])if(j.t<=t){jobs.delete(id);j.fn();}};
 return {window,document,surface,capture,calls,input,pointer,advance,play:v=>{playing=v;},pal:v=>{pal=v;}};
}

test('touch ownership stays on canvas; title/settings controls do not synthesize game events',()=>{
 const f=fixture();assert.equal(f.surface.style.touchAction,'none');
 assert.equal(f.document.listeners.has('touchmove'),false);
 assert.equal(f.window.listeners.has('pointerdown'),false);
 assert.equal(f.window.listeners.has('pointermove'),false);
 f.window.emit('pointerdown',{pointerType:'touch',pointerId:1,clientX:350,clientY:200});
 f.window.emit('pointerup',{pointerType:'touch',pointerId:1,clientX:350,clientY:200});
 f.play(false);f.pointer('pointerdown',2,300,200);f.advance(500);f.pointer('pointerup',2,300,200);
 assert.deepEqual(f.calls,[]);assert.equal(f.capture.size,0);
 f.play(true);f.pointer('pointerdown',3,300,200,{pointerType:'mouse'});f.advance(500);f.pointer('pointerup',3,300,200,{pointerType:'mouse'});
 assert.deepEqual(f.calls,[]);
});

test('floating movement uses actions independently of physical keyboard bindings, plus multi-touch',()=>{
 const f=fixture();f.pointer('pointerdown',1,90,160);f.pointer('pointermove',1,120,60);
 assert.ok(f.input.isDown('up'));assert.ok(f.input.isDown('run'));assert.equal(f.input.isDown('KeyW'),false);
 f.pointer('pointerdown',2,310,180);f.advance(30);f.pointer('pointerup',2,310,180);
 assert.deepEqual(f.calls,['act']);assert.ok(f.input.isDown('up'));assert.ok(f.capture.has(1));
 f.pointer('pointerup',1,120,60);assert.equal(f.input.isDown('up'),false);assert.equal(f.input.isDown('run'),false);assert.equal(f.capture.size,0);
});

test('cancel and lost pointer capture never trigger rest, interact or a charged attack',()=>{
 const f=fixture();f.pointer('pointerdown',1,90,200);f.pointer('pointercancel',1,90,200);
 f.advance(50);f.pointer('pointerdown',2,90,200);f.pointer('pointerup',2,90,200);
 assert.deepEqual(f.calls,[]);
 f.pointer('pointerdown',3,310,180);f.advance(400);assert.deepEqual(f.calls,['swing']);
 f.pointer('lostpointercapture',3,310,180,{pointerType:''});
 assert.deepEqual(f.calls,['swing','cancel']);assert.equal(f.capture.size,0);
});

test('ordinary tap, companion tap, swipe, and hold are mutually exclusive',()=>{
 const f=fixture();f.pointer('pointerdown',1,330,210);f.advance(100);f.pointer('pointerup',1,330,210);
 f.pal(true);f.pointer('pointerdown',2,330,210);f.pointer('pointerup',2,330,210);f.pal(false);
 f.pointer('pointerdown',3,330,210);f.pointer('pointermove',3,250,210);f.pointer('pointermove',3,230,210);f.advance(1000);f.pointer('pointerup',3,230,210);
 f.pointer('pointerdown',4,330,210);f.advance(400);f.pointer('pointerup',4,330,210);
 assert.deepEqual(f.calls,['act','companion','roll','swing','release']);
});

test('gesture interruption and opening a screen clear all active actions',()=>{
 const f=fixture();f.pointer('pointerdown',1,50,150);f.pointer('pointermove',1,100,100);f.pointer('pointerdown',2,350,180);f.advance(400);
 assert.ok(f.input.isDown('right'));assert.deepEqual(f.calls,['swing']);
 f.play(false);f.input.sync();assert.equal(f.capture.size,0);assert.equal(f.input.isDown('right'),false);
 f.play(true);f.pointer('pointerup',2,350,180);assert.deepEqual(f.calls,['swing','cancel']);
 f.pointer('pointerdown',3,40,140);f.pointer('pointermove',3,40,210);f.window.emit('resize');assert.equal(f.input.isDown('down'),false);
 f.pointer('pointerdown',4,350,180);f.document.hidden=true;f.document.emit('visibilitychange');f.advance(500);assert.deepEqual(f.calls,['swing','cancel']);
});

test('two completed quick left taps rest once; a drag or canceled tap does not',()=>{
 const f=fixture();f.pointer('pointerdown',1,100,200);f.pointer('pointerup',1,100,200);f.advance(150);
 f.pointer('pointerdown',2,100,200);f.pointer('pointerup',2,100,200);assert.deepEqual(f.calls,['rest']);
 f.pointer('pointerdown',3,100,200);f.advance(100);f.pointer('pointerup',3,100,200);
 f.pointer('pointerdown',4,100,200);f.pointer('pointermove',4,100,250);f.pointer('pointerup',4,100,250);
 f.pointer('pointerdown',5,100,200);f.pointer('pointerup',5,100,200);assert.deepEqual(f.calls,['rest']);
});

test('primary touch hints distinguish handheld input from hybrid desktop mouse',()=>{
 const win=(fine,coarse)=>({navigator:{maxTouchPoints:5},matchMedia:s=>({matches:s==='(pointer: fine)'?fine:coarse})});
 assert.equal(isPrimaryTouch(win(false,true)),true);assert.equal(isPrimaryTouch(win(true,false)),false);
 assert.equal(isPrimaryTouch({navigator:{maxTouchPoints:5}}),true);
 assert.equal(isPrimaryTouch({navigator:{maxTouchPoints:0}}),false);
});

test('mobile menus retain dedicated pan regions; game input and chart canvas own only their surfaces',()=>{
 const read=p=>readFileSync(new URL('../src/station/'+p,import.meta.url),'utf8');
 const main=read('main.js'),css=read('style.css'),story=read('story/story.css'),hud=read('story/hud.css');
 assert.match(main,/touchInput\.isDown\(id\)/);assert.match(main,/surface:ren\.domElement/);assert.match(main,/touchInput\.sync\(\)/);
 assert.match(css,/#menu,#tp \.body[^{}]*\{touch-action:pan-y/);
 assert.match(css,/#tp input\[type=range\]\{touch-action:pan-y/);
 assert.match(story,/#sui\.s-map\{touch-action:auto\}/);
 assert.match(story,/#chart canvas\{[^{}]*touch-action:none/);
 assert.match(hud,/#h-dock\{touch-action:pan-y/);
});
