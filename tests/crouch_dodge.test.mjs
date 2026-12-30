import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createCrouchDodge,installDodgeButton,CROUCH_HOLD_MS} from '../src/station/crouch_dodge.js';
import {buildKeyList,known,rebindKey} from '../src/station/story/controls.js';
function fixture(){
 let now=0,allowed=true,rolls=0,held=[],key='key:KeyC',next=0,timers=new Map();
 const controller=createCrouchDodge({
  ready:t=>allowed&&(!t.startsWith('key:')||t===key),onCrouch:v=>held.push(v),onRoll:()=>{rolls++;return true;},
  now:()=>now,after:(fn,ms)=>{timers.set(++next,{fn,at:now+ms});return next;},cancelTimer:id=>timers.delete(id)
 });
 return {controller,held,get rolls(){return rolls;},get allowed(){return allowed;},set allowed(v){allowed=v;},set key(v){key=v;},
  advance(ms,fire=true){now+=ms;if(fire)for(const [id,t] of [...timers])if(t.at<=now){timers.delete(id);t.fn();}}};
}
test('tap dispatches exactly once and repeat/mismatched releases do not rearm',()=>{
 const f=fixture(),c=f.controller;assert.ok(c.press('key:KeyC'));assert.equal(c.press('key:KeyC'),false);
 f.advance(84);assert.equal(c.release('key:KeyV'),false);assert.ok(c.release('key:KeyC'));assert.equal(c.release('key:KeyC'),false);f.advance(200);
 assert.equal(f.rolls,1);assert.deepEqual(f.held,[]);
});
test('hold crouches only once, then stands without a roll',()=>{
 const f=fixture(),c=f.controller;c.press('key:KeyC');f.advance(CROUCH_HOLD_MS-1);assert.equal(c.held,false);f.advance(1);assert.ok(c.held);
 f.advance(80);c.sync();assert.deepEqual(f.held,[true]);c.release('key:KeyC');assert.deepEqual(f.held,[true,false]);assert.equal(f.rolls,0);
});
test('long press release with delayed timer never accidentally rolls',()=>{
 const f=fixture(),c=f.controller;c.press('key:KeyC');f.advance(CROUCH_HOLD_MS,false);c.release('key:KeyC');assert.equal(f.rolls,0);assert.deepEqual(f.held,[]);
});
test('closing or opening overlays, travel, blur and hidden cancel pending and active hold even when readiness returns before release',()=>{
 const f=fixture(),c=f.controller;c.press('key:KeyC');f.advance(45);c.cancel();c.release('key:KeyC');assert.equal(f.rolls,0);
 c.press('key:KeyC');f.advance(200);f.allowed=false;c.sync();f.allowed=true;c.release('key:KeyC');assert.deepEqual(f.held,[true,false]);assert.equal(f.rolls,0);assert.equal(c.token,null);
});
test('rebinding cancels old gesture, new binding works and help always shows the action',()=>{
 const f=fixture(),c=f.controller;c.press('key:KeyC');f.key='key:KeyZ';c.sync();c.release('key:KeyC');assert.equal(f.rolls,0);
 assert.equal(c.press('key:KeyC'),false);assert.ok(c.press('key:KeyZ'));f.advance(45);c.release('key:KeyZ');assert.equal(f.rolls,1);
 const r=rebindKey(undefined,'sneak','KeyZ');assert.ok(r.ok);const row=buildKeyList(r.bindings).find(x=>x[1]==='tap roll / hold crouch');assert.equal(row[0],'Z');assert.ok(known(row,{}));
});
class Button extends EventTarget{
 hidden=false;capture=null;attrs={};setPointerCapture(id){this.capture=id;}hasPointerCapture(id){return this.capture===id;}releasePointerCapture(){this.capture=null;}
 setAttribute(k,v){this.attrs[k]=v;}
 send(type,p={}){const e=new Event(type,{cancelable:true});Object.assign(e,p);this.dispatchEvent(e);return e;}
}
test('mobile button owns one pointer and canceled pointer or lost capture never rolls',()=>{
 const f=fixture(),button=new Button,ui=installDodgeButton({button,controller:f.controller,ready:()=>f.allowed!==false});
 const ev={button:0,pointerId:1};button.send('pointerdown',ev);f.advance(40);button.send('pointerup',ev);button.send('click',{detail:1});assert.equal(f.rolls,1);
 button.send('pointerdown',ev);f.advance(200);ui.sync();assert.equal(button.attrs['aria-pressed'],'true');button.send('lostpointercapture',ev);assert.equal(f.rolls,1);assert.deepEqual(f.held,[true,false]);
 button.send('pointerdown',ev);button.send('pointercancel',ev);f.advance(200);assert.equal(f.rolls,1);
 button.send('click',{detail:0});assert.equal(f.rolls,2);
 button.send('pointerdown',ev);f.advance(200);f.allowed=false;ui.sync();assert.ok(button.hidden);assert.equal(f.controller.held,false);f.allowed=true;ui.sync();button.send('pointerup',ev);assert.equal(f.rolls,2);ui.destroy();
});
test('production input calls paid roll from shared controller, keeps V alternate and touch swipe; story no longer consumes crouch as a toggle',()=>{
 const main=readFileSync(new URL('../src/station/main.js',import.meta.url),'utf8'),game=readFileSync(new URL('../src/station/story/game.js',import.meta.url),'utf8');
 assert.match(main,/onRoll:tryRoll/);assert.match(main,/roll'\)\|\|'KeyV'\)&&!e.repeat\)tryRoll/);assert.match(main,/roll:tryRoll/);
 assert.match(main,/crouchDodge\.release\('key:'\+e\.code\)/);assert.match(main,/G\?\.setCrouch\(value\)/);assert.doesNotMatch(game,/toggleSneak|\['sneak', 'sneak'\]/);
});

test('native synthesized touch detail-zero clicks cannot roll twice or turn a hold into a roll',()=>{
 const f=fixture(),button=new Button,ui=installDodgeButton({button,controller:f.controller,ready:()=>true});
 const ev={button:0,pointerId:1,pointerType:'touch'};
 button.send('pointerdown',ev);f.advance(40);button.send('pointerup',ev);
 button.send('click',{detail:0,pointerType:'touch'});assert.equal(f.rolls,1);
 button.send('pointerdown',ev);f.advance(200);ui.sync();button.send('pointerup',ev);
 button.send('click',{detail:0,pointerType:'touch'});assert.equal(f.rolls,1);assert.deepEqual(f.held,[true,false]);
 button.send('click',{detail:0,sourceCapabilities:{firesTouchEvents:true}});assert.equal(f.rolls,1);
 button.send('click',{detail:0,pointerType:''});assert.equal(f.rolls,2);
 ui.destroy();
});

test('scene-aware mobile mode advertises only hold in safe areas, then rolls when legal without changing gesture rules',async()=>{
 const {canRollInScene}=await import('../src/station/combat_melee.js');
 let scene={map:0,indoors:false},crouching=[],rolls=0,now=0,enabled=true,timers=new Map(),seq=0;
 const legal=()=>canRollInScene(scene);
 const controller=createCrouchDodge({ready:()=>enabled,onCrouch:v=>crouching.push(v),onRoll:()=>{if(!legal())return false;rolls++;return true;},now:()=>now,after:fn=>{timers.set(++seq,fn);return seq},cancelTimer:id=>timers.delete(id)});
 const button=new Button,ui=installDodgeButton({button,controller,ready:()=>enabled,rollAvailable:legal});
 const ev={button:0,pointerId:2,pointerType:'touch'};
 assert.equal(button.attrs['data-roll-available'],'false');
 assert.match(button.attrs['aria-label'],/hold to crouch.*rolling unavailable/);assert.match(button.title,/rolling unavailable/);
 button.send('pointerdown',ev);now+=40;button.send('pointerup',ev);assert.equal(rolls,0);
 button.send('pointerdown',ev);now+=200;controller.sync();ui.sync();assert.equal(button.attrs['aria-pressed'],'true');
 button.send('pointerup',ev);assert.deepEqual(crouching,[true,false]);assert.equal(rolls,0);
 scene={map:3,rope:false};ui.sync();
 assert.equal(button.attrs['data-roll-available'],'true');assert.match(button.attrs['aria-label'],/tap to roll/);
 button.send('pointerdown',ev);now+=40;button.send('pointerup',ev);assert.equal(rolls,1);
 scene={map:2,cityAllowed:true,pursuit:true};ui.sync();assert.equal(button.attrs['data-roll-available'],'false');
 scene={map:2,cityAllowed:true,pursuit:false};ui.sync();assert.equal(button.attrs['data-roll-available'],'true');
 scene={map:2,cityAllowed:true,indoors:true};ui.sync();assert.equal(button.attrs['data-roll-available'],'false');
 enabled=false;ui.sync();assert.equal(button.hidden,true);
 ui.destroy();
});
