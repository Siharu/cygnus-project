import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createOverlayQueue, placeOverlay } from '../src/station/story/overlay_coordinator.js';
const put = (q, kind, key, now, ms=1000) => q.push(kind,key,key,ms,now);
const key = event => event?.key ?? null;
test('discovery and Bimo line never occupy competing rails; visible remainder resumes',()=>{
  const q=createOverlayQueue();
  q.update(0,'world');
  assert.equal(key(put(q,'unlock','Where are they?',0)), 'Where are they?');
  assert.equal(key(put(q,'field','Bimo went inside.',200,4200)), 'Bimo went inside.');
  assert.equal(key(q.update(4399)), 'Bimo went inside.');
  assert.equal(key(q.update(4400)), 'Where are they?');
  assert.equal(key(q.update(5199)), 'Where are they?');
  assert.equal(q.update(5200),null);
});
test('field speech wins regardless of enqueue order, ordinary discoveries are FIFO',()=>{
  const q=createOverlayQueue(); q.update(0,'world');
  put(q,'field','Bimo',0,200);
  put(q,'unlock','Chart',10);
  put(q,'unlock','Question',15);
  assert.equal(key(q.update(19)),'Bimo');
  assert.equal(key(q.update(200)),'Chart');
  assert.equal(key(q.update(1200)),'Question');
  assert.equal(q.update(2200),null);
});
test('field/radio cutscenes pause discoveries and speech; direct menu feedback is separate',()=>{
  const q=createOverlayQueue(); q.update(0,'world');
  put(q,'unlock','Question',0);
  assert.equal(q.update(300,'blocked'),null);
  assert.equal(put(q,'field','A line',350),null);
  assert.equal(q.has('field'),true);
  assert.equal(q.update(5000,'menu'),null);
  assert.equal(key(put(q,'notice','Saved.',5000)), 'Saved.');
  assert.equal(key(q.update(5999,'menu')),'Saved.');
  assert.equal(q.update(6000,'blocked'),null);
  assert.equal(key(q.update(10000,'world')),'A line');
  assert.equal(key(q.update(11000)),'Question');
  assert.equal(key(q.update(11699)),'Question');
  assert.equal(q.update(11700),null);
  assert.equal(q.has('field'),false);
});
test('deduplicates repeated signals; newer same-channel feedback replaces stale speech',()=>{
  const q=createOverlayQueue(); q.update(0,'world');
  put(q,'unlock','Question',0);
  put(q,'unlock','Question',500);
  assert.equal(q.update(1000),null); // repeated string does not extend its lifetime
  put(q,'field','first',1100);
  assert.equal(key(put(q,'field','newer',1200)),'newer');
  assert.equal(q.update(2200),null);
});
test('clear resets active and pending notifications',()=>{
 const q=createOverlayQueue(); q.update(0,'world'); put(q,'field','first',0);put(q,'unlock','second',10);
 q.clear(50);assert.equal(q.update(51),null);assert.equal(q.has('field'),false);assert.equal(q.has('unlock'),false);
});

const V={left:0,top:0,right:320,bottom:240};
const S={width:100,height:30};
const noOverlap=(p,s,r,g=6)=>p.x+s.width/2<=r.left-g+1e-6||p.x-s.width/2>=r.right+g-1e-6||p.y+s.height/2<=r.top-g+1e-6||p.y-s.height/2>=r.bottom+g-1e-6;
test('safe placement reclamps around clustered obstacles and notch on every axis',()=>{
 const view={left:24,top:14,right:305,bottom:219};
 const obs=[{left:0,top:0,right:175,bottom:150},{left:100,top:132,right:310,bottom:175}];
 const p=placeOverlay({x:-40,y:-20},S,view,obs);
 assert.ok(p);
 assert.ok(p.x-S.width/2>=view.left+6 && p.x+S.width/2<=view.right-6);
 assert.ok(p.y-S.height/2>=view.top+6 && p.y+S.height/2<=view.bottom-6);
 assert.ok(obs.every(r=>noOverlap(p,S,r)));
});
test('uses nearest free position and keeps centered prompts when fixedX requested',()=>{
 const p=placeOverlay({x:160,y:120},S,V,[{left:100,top:90,right:220,bottom:150}],{fixedX:true});
 assert.equal(p.x,160);
 assert.ok(p.y===69 || p.y===171);
});
test('reports genuinely impossible layout instead of covering gameplay controls',()=>{
 assert.equal(placeOverlay({x:160,y:120},S,V,[V]),null);
 assert.equal(placeOverlay({x:160,y:120},{width:400,height:20},V),null);
});
test('clamps at every edge of tiny portrait and landscape widths',()=>{
 for(const viewport of [{left:10,top:20,right:310,bottom:560},{left:30,top:0,right:560,bottom:300}]){
   for(const x of [-999,999])for(const y of [-999,999]){
      const p=placeOverlay({x,y},S,viewport);
      assert.ok(p.x-S.width/2>=viewport.left+6 && p.x+S.width/2<=viewport.right-6);
      assert.ok(p.y-S.height/2>=viewport.top+6 && p.y+S.height/2<=viewport.bottom-6);
   }
 }
});
