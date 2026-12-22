import test from 'node:test';
import assert from 'node:assert/strict';
import {WOODLAND_ART,WOODLAND_SPEC,routeClear,woodlandRoute,woodlandActor,stepWoodland} from '../src/station/woodland.js';
const fixed=()=>.5;
const route=[[0,0],[10,0]];
const env=(x=20,z=20,rain=0)=>({P:{x,z},rain,disturbance:0,climate:{alarm:rain},lampFactor:.5});
const threat=(c,e)=>({x:e.P.x,z:e.P.z,d:Math.hypot(c.x-e.P.x,c.z-e.P.z)});
test('woodland fallback sheets have five complete frames and dark/fur highlights',()=>{
  for(const [kind,frames] of Object.entries(WOODLAND_ART)){
    assert.equal(frames.length,5);
    for(const rows of frames){
      assert.ok(rows.every(r=>r.length===rows[0].length));
      assert.match(rows.join(''),/k/);
      assert.match(rows.join(''),/[bcro]/);
    }
    assert.ok(WOODLAND_SPEC[kind].sh>0);
  }
});
test('route samples entire segment, not just endpoints',()=>{
  assert.equal(routeClear([0,0],[10,0],x=>Math.abs(x-5)>.6),false);
  assert.equal(routeClear([0,0],[10,0],()=>true),true);
  assert.equal(woodlandRoute(0,0,()=>false,fixed),null);
  const r=woodlandRoute(0,0,()=>true,fixed,8);
  assert.ok(r&&routeClear(r[0],r[1],()=>true));
});
for(const kind of ['fox','hare']){
  test(kind+' wanders, alerts, bolts from drifter and hides without leaving habitat',()=>{
    const c=woodlandActor(kind,route,fixed);
    let e=env(),res;
    for(let j=0;j<100;j++){
      res=stepWoodland(c,.1,e,threat(c,e),fixed);
      assert.equal(res.visible,true);
      assert.ok(c.x>=0&&c.x<=10&&c.z===0);
    }
    e=env(c.x,c.z+WOODLAND_SPEC[kind].bolt+1);
    res=stepWoodland(c,.1,e,threat(c,e),fixed);
    assert.equal(c.state,'alert');assert.equal(res.frame,1);
    e=env(c.x,c.z+.8);
    res=stepWoodland(c,.1,e,threat(c,e),fixed);
    assert.equal(c.state,'flee');assert.equal(res.rustle,true);
    for(let i=0;i<30&&c.state!=='gone';i++)res=stepWoodland(c,.1,e,threat(c,e),fixed);
    assert.equal(c.state,'gone');assert.equal(res.visible,false);
    assert.ok(c.x===0||c.x===10);
    e=env(50,0);
    for(let i=0;i<40;i++)stepWoodland(c,1,e,threat(c,e),fixed);
    assert.notEqual(c.state,'gone');
    assert.equal(c.gone,0);
  });
  test(kind+' seeks cover during a storm, then waits safely out of sight',()=>{
    const c=woodlandActor(kind,route,fixed); const e=env(40,0,.9);
    for(let i=0;i<30;i++)stepWoodland(c,.1,e,threat(c,e),fixed);
    assert.equal(c.state,'gone');
    for(let i=0;i<60;i++)assert.equal(stepWoodland(c,1,e,threat(c,e),fixed).visible,false);
    assert.equal(c.state,'gone');
  });
}

test('native critter renderer creates and updates both mammals with real Three sprites',async()=>{
  const { createRequire }=await import('node:module');
  const T=createRequire(import.meta.url)('../lib/three.min.js');
  const old=globalThis.document;
  globalThis.document={createElement:()=>({width:1,height:1,getContext:()=>({fillRect(){},createRadialGradient:()=>({addColorStop(){}}),beginPath(){},ellipse(){},fill(){},moveTo(){},lineTo(){},closePath(){},stroke(){},arc(){}})})};
  try{
    const {createCritters}=await import('../src/station/critters.js');
    const scene=new T.Scene(), crit=createCritters({T,sc:scene,habitat:{foxes:[route],hares:[[[0,4],[10,4]]],elev:()=>0}});
    assert.equal(crit.counts.fox,1);assert.equal(crit.counts.hare,1);
    const e={...env(13,15),tint:[.7,.8,.9],shadows:true,pals:[],tier:1};
    crit.update(0,.1,e);
    assert.ok(crit.list.every(c=>c.s.isSprite&&c.s.visible&&c.sh.visible));
    crit.setVisible(false);
    crit.update(1,.1,e);
    assert.equal(scene.children[0].visible,false);
  }finally{globalThis.document=old}
});
