import test from 'node:test';
import assert from 'node:assert/strict';
import {createEncounterHud,createSecretRuntime} from '../src/station/secret_runtime.js';
function fakeDoc({coarse=true,osCalm=false,weatherCluster=false}={}){
  function element(tag){
    const listeners=new Map();
    return {tag,children:[],style:{cssText:''},attrs:{},hidden:false,textContent:'',
      appendChild(child){child.parent=this;this.children.push(child);return child;},append(...nodes){nodes.forEach(n=>this.appendChild(n));},
      setAttribute(k,v){this.attrs[k]=String(v);},remove(){if(this.parent)this.parent.children=this.parent.children.filter(c=>c!==this);},
      addEventListener(k,fn){if(!listeners.has(k))listeners.set(k,new Set());listeners.get(k).add(fn);},
      removeEventListener(k,fn){listeners.get(k)?.delete(fn);},fire(type,e={}){for(const fn of listeners.get(type)||[])fn({type,preventDefault(){},stopPropagation(){},...e});},
      hasPointerCapture(id){return this.capture===id;},setPointerCapture(id){this.capture=id;},releasePointerCapture(id){if(this.capture===id)this.capture=null;},
    }
  }
  const doc=element('document');doc.body=element('body');doc.head=element('head');doc.createElement=element;
  doc.defaultView=element('window');doc.defaultView.matchMedia=query=>({matches:query.includes('coarse')?coarse:query.includes('reduced-motion')?osCalm:false});
  doc.getElementById=id=>{const seek=n=>n.id===id?n:n.children.map(seek).find(Boolean);return seek(doc.body);};
  if(weatherCluster){const cluster=element('div');cluster.id='h-status';doc.body.appendChild(cluster);}
  return doc;
}
const active={stage:'combat',phase:1,mode:'tell',attack:{kind:'sweep'},health:18,maxHealth:18,vulnerable:false};
test('mobile controls are hidden until the active encounter, then support quick/held strike, roll, and cancel',()=>{
 const doc=fakeDoc(),events=[],hud=createEncounterHud(doc,{swing:()=>events.push('strike'),releaseSwing:()=>events.push('release'),cancelSwing:()=>events.push('cancel'),roll:()=>events.push('roll')});
 const status=doc.getElementById('encounter-status'),actions=doc.getElementById('encounter-actions'),vitals=doc.getElementById('encounter-vitals'),[attack,roll]=actions.children;
 assert.ok(status.hidden&&actions.hidden&&vitals.hidden);
 hud.update({stage:'scenic'},{show:false,armed:true});assert.ok(actions.hidden);
 hud.update(active,{show:true,armed:true,stamina:.21,hp:67,rollReady:false});
 assert.equal(actions.hidden,false);assert.equal(status.hidden,false);assert.equal(attack.attrs['aria-label'],'Strike, hold for a heavier attack');
 assert.equal(vitals.children[1].attrs['aria-valuenow'],'21');
 assert.equal(vitals.children[0].attrs['aria-valuenow'],'67');assert.equal(vitals.children[2].attrs['aria-label'],'Roll recharging');
 assert.equal(roll.attrs['aria-description'],'Roll recharging');
 const now={pointerId:4,button:0};
 attack.fire('pointerdown',now);attack.fire('pointerup',now);attack.fire('click',{detail:1});
 assert.deepEqual(events,['strike','release']);
 attack.fire('pointerdown',now);attack.fire('pointercancel',now);attack.fire('pointerup',now);
 assert.deepEqual(events,['strike','release','strike','cancel']);
 const r={pointerId:9,button:0};roll.fire('pointerdown',r);assert.equal(events.at(-1),'roll');roll.fire('pointerup',r);roll.fire('click',{detail:1});
 assert.equal(events.filter(e=>e==='roll').length,1);
 attack.fire('click',{detail:0});assert.deepEqual(events.slice(-2),['strike','release']);
 attack.fire('pointerdown',now);hud.hide();attack.fire('pointerup',now);
 assert.deepEqual(events.slice(-2),['strike','cancel']);assert.ok(actions.hidden&&status.hidden&&vitals.hidden);
 hud.update(active,{show:true,armed:false});assert.equal(attack.textContent,'Defend');
 doc.defaultView.fire('blur');
 hud.update({...active,stage:'transition'},{show:true,armed:false});assert.ok(actions.hidden&&!status.hidden);
 hud.dispose();assert.deepEqual(doc.body.children,[]);assert.deepEqual(doc.head.children,[]);
});
test('fine pointers retain existing keyboard input without extra controls',()=>{
 const doc=fakeDoc({coarse:false}),hud=createEncounterHud(doc,{swing(){},roll(){}});
 hud.update(active,{show:true,armed:true});
 assert.equal(doc.getElementById('encounter-status').hidden,false);assert.equal(doc.getElementById('encounter-actions').hidden,true);
 hud.dispose();
});
test('OS reduced motion reaches both model and VFX without relying on game settings',()=>{
 const doc=fakeDoc({osCalm:true}),poses=[],frames=[];
 const rt=createSecretRuntime({arena:{center:{x:8000,z:8000},radius:17,trigger:{z:8010},retreat:{z:8021},anchors:[]},document:doc,
   makeCreature:()=>({group:{},update:p=>poses.push(p)}),makeVfx:()=>({update:(s,dt,o)=>frames.push(o),setVisible(){}})});
 rt.setVisible(true);rt.update(.05,{P:{x:8000,z:8010},calm:false,reducedMotion:false});
 assert.equal(poses.at(-1).reducedMotion,true);assert.equal(frames.at(-1).calm,true);
 rt.dispose();
});

test('one compact boss rail, phase notches, cue accessible but visually absent; player vitals belong to normal receiver',()=>{
 const doc=fakeDoc({weatherCluster:true,coarse:false}),cluster=doc.getElementById('h-status'),hud=createEncounterHud(doc,{});
 const vitals=doc.getElementById('encounter-vitals'),root=doc.getElementById('encounter-status'),bar=root.children[1],cue=root.children[2];
 assert.equal(vitals.parent,cluster);assert.ok(vitals.hidden);
 hud.update({...active,health:12,maxHealth:30,phase:2},{show:true,armed:true,stamina:.73,hp:83,rollReady:true});
 assert.equal(root.children.length,3);assert.equal(root.children[0].children[0].textContent,'THE UNSAINTED');
 assert.equal(root.children[0].children[1].textContent,'II / III');
 assert.equal(bar.attrs.role,'progressbar');assert.equal(bar.attrs['aria-valuenow'],'12');
 assert.equal(bar.children[0].style.width,'40%');
 assert.equal(bar.children.slice(1).length,2);assert.ok(bar.children.slice(1).every(n=>n.attrs['aria-hidden']==='true'));
 assert.equal(cue.className,'encounter-sr');assert.equal(cue.attrs['aria-live'],'polite');assert.equal(cue.textContent,'One arm draws back.');
 assert.equal(vitals.children[0].children[1].textContent,'83');assert.equal(vitals.children[1].children[1].textContent,'73');
 assert.equal(vitals.children[2].className,'encounter-roll encounter-sr');
 assert.equal(vitals.children[2].attrs['aria-label'],'Roll available');
 hud.update({...active,health:9,maxHealth:30,phase:3},{show:true,armed:false,stamina:.08,hp:24,rollReady:false});
 assert.equal(vitals.children[0].attrs['data-level'],'critical');assert.equal(vitals.children[1].attrs['data-level'],'critical');
 assert.equal(vitals.children[1].className,'encounter-value encounter-sr');assert.equal(vitals.children[2].className,'encounter-roll encounter-sr');assert.equal(vitals.children[2].textContent,'Roll wait');
 assert.equal(bar.attrs['aria-valuetext'],'30 percent, phase 3 of 3');
 hud.hide();assert.ok(vitals.hidden&&root.hidden);
 hud.dispose();assert.deepEqual(cluster.children,[]);assert.deepEqual(doc.body.children,[cluster]);
});
test('missing optional vitals or readiness do not leave stale visible values; pause and reopen restore semantics',()=>{
 const doc=fakeDoc(),hud=createEncounterHud(doc,{});
 hud.update(active,{show:true,armed:true,stamina:.8,hp:50,rollReady:false});
 const v=doc.getElementById('encounter-vitals'),roll=doc.getElementById('encounter-actions').children[1];
 assert.equal(v.children[0].hidden,false);assert.equal(v.children[2].hidden,false);
 hud.update(active,{show:true,armed:true});assert.ok(v.children[0].hidden&&v.children[2].hidden);assert.equal(roll.attrs['data-ready'],'unknown');
 hud.hide();hud.update(active,{show:true,armed:true,stamina:.8,hp:50,rollReady:false});
 assert.ok(!v.children[0].hidden&&!v.children[2].hidden);assert.equal(v.children[0].attrs['aria-valuenow'],'50');
 assert.equal(roll.attrs['data-ready'],'false');hud.dispose();
});

test('stamina and roll text stay visually hidden by default and can be shown without resetting meters',()=>{
 const doc=fakeDoc({weatherCluster:true}),hud=createEncounterHud(doc,{});
 const v=doc.getElementById('encounter-vitals'),[hp,sta,roll]=v.children;
 const options={show:true,armed:true,hp:55,stamina:.19,rollReady:false};
 hud.update(active,options);
 assert.equal(hp.className,'encounter-value');assert.equal(sta.className,'encounter-value encounter-sr');assert.equal(sta.attrs['aria-valuenow'],'19');assert.equal(roll.className,'encounter-roll encounter-sr');
 hud.update(active,{...options,showStamina:true});
 assert.equal(sta.className,'encounter-value');assert.equal(roll.className,'encounter-roll');assert.equal(sta.attrs['aria-valuenow'],'19');
 hud.update(active,options);
 assert.equal(sta.className,'encounter-value encounter-sr');assert.equal(roll.className,'encounter-roll encounter-sr');
 assert.equal(roll.attrs['aria-label'],'Roll recharging');hud.dispose();
});

test('the normal universal stamina meter owns stamina in encounters without duplication',()=>{
 const doc=fakeDoc({weatherCluster:true}),cluster=doc.getElementById('h-status'),global=doc.createElement('div');
 global.id='h-stamina';cluster.appendChild(global);
 const hud=createEncounterHud(doc,{});
 hud.update(active,{show:true,armed:true,hp:70,stamina:.5,rollReady:false,showStamina:true});
 const v=doc.getElementById('encounter-vitals');
 assert.equal(v.children[1].hidden,true);
 assert.equal(global.hidden,false);assert.equal(v.children[0].hidden,false);
 hud.dispose();assert.equal(cluster.children[0],global);
});
