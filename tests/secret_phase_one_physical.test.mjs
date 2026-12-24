import test from 'node:test';
import assert from 'node:assert/strict';
import {createSecretBoss,stepSecretBoss,phaseOneContactPose,phaseOneContact,bossAttackHits} from '../src/station/secret_boss_fsm.js';
const base={x:0,z:0,angle:0,physical:true,side:1,shape:'sector',kind:'sweep',arcHalfAngle:1.15,radius:5.43,halfAngle:1.62,tell:1.12,active:.28,recovery:1.06};
const charge={...base,kind:'lunge',shape:'line',tx:0,tz:6,width:2.11,laneStartPad:1.45,laneEndPad:3.06,active:.4};
const wave={...base,kind:'ground-pound',shape:'wave',inner:2.7,radius:6,waveHalfWidth:.45,active:.88};
const xy=(x,z)=>({x,z});
const make=(a,p=0)=>Object.assign(createSecretBoss({center:xy(0,0),spawn:xy(0,0),radius:15}),{stage:'combat',mode:'active',modeT:a.active*p,progress:p,attack:a,combo:[a.kind],faceAngle:a.angle});
const events=(s,dt,player,previousPlayer=player,extra={})=>stepSecretBoss(s,dt,{player,previousPlayer,...extra});
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
test('rake contact follows the moving forearm, not the terminal warning sector',()=>{
  const p=xy(0,3.2);
  assert.equal(bossAttackHits(base,p),true);
  assert.equal(phaseOneContact(base,0,.05,p,p),null);
  const t=phaseOneContact(base,0,1,p,p);
  assert.ok(t>.25&&t<.5,t);
  assert.equal(phaseOneContact(base,.8,1,p,p),null);
  const pose=phaseOneContactPose(base,.5);
  assert.equal(pose.angle,0);assert.equal(pose.arms[0].wrist.y,1.18);
  assert.ok(pose.arms[0].wrist.z>4.5);
});
test('charge damages only where a moving torso or claw actually passes, not behind rear edge',()=>{
  const p=xy(0,2);
  assert.ok(phaseOneContact(charge,0,.6,p,p)!==null);
  assert.equal(phaseOneContact(charge,.85,1,p,p),null);
  const at=phaseOneContactPose(charge,1);
  assert.equal(at.root.z,6);assert.equal(at.arms[0].wrist.z,2.2);
  assert.ok(bossAttackHits(charge,xy(0,8.8)));
});
test('crossing between frames is tested using actual previous and current player positions',()=>{
  const mid=phaseOneContactPose(base,.5);
  const p0=xy(-2,3.5),p1=xy(2,3.5);
  assert.equal(phaseOneContact(base,.5,.5,p0,p0),null);
  assert.equal(phaseOneContact(base,.5,.5,p1,p1),null);
  assert.ok(phaseOneContact(base,.5,.5,p0,p1)!==null);
  assert.ok(mid.arms.length===1);
});
test('ground pound has a visible radial front and safe inner area, not delayed full-disk damage',()=>{
  const p=xy(0,4.6),inner=xy(0,1.5);
  assert.equal(phaseOneContact(wave,0,.1,p,p),null);
  assert.equal(phaseOneContact(wave,0,1,inner,inner),null);
  assert.ok(phaseOneContact(wave,.2,.8,p,p)!==null);
  assert.equal(phaseOneContact(wave,.9,1,p,p),null);
  assert.ok(phaseOneContactPose(wave,.5).wave.outer>phaseOneContactPose(wave,.5).wave.inner);
  const s=make(wave);s.mode='tell';s.modeT=wave.tell-.01;
  const a=events(s,.02,p);assert.equal(a.filter(e=>e.type==='pound-land').length,1);assert.equal(a.filter(e=>e.type==='hurt').length,0);
  let hit=[];for(let i=0;i<50;i++)hit.push(...events(s,1/60,p));
  assert.equal(hit.filter(e=>e.type==='hurt').length,1);assert.equal(hit.filter(e=>e.type==='impact').length,1);
});
test('all first-phase physical families produce at most one damage and impact, and roll age uses crossing frame',()=>{
  for(const fps of [30,60,120])for(const [a,p] of [[base,xy(0,3.5)],[charge,xy(0,3.5)],[wave,xy(0,4.5)]]){
    const s=make(a),found=[];
    for(let i=0;i<Math.ceil((a.active+.2)*fps);i++)found.push(...events(s,1/fps,p));
    assert.equal(found.filter(e=>e.type==='hurt').length,1,a.kind);
    assert.equal(found.filter(e=>e.type==='impact').length,1,a.kind);
    const hit=found.find(e=>e.type==='impact');assert.ok(hit.contactProgress<1);
    assert.ok(hit.age>=0&&hit.age<=1/fps+1e-8);
    const r=make(a),ev=[];
    for(let i=0;i<Math.ceil((a.active+.2)*fps);i++)ev.push(...events(r,1/fps,{...p,evading:age=>age>=0&&age<=1/fps+1e-8}));
    assert.equal(ev.filter(e=>e.type==='hurt').length,0);assert.equal(ev.filter(e=>e.type==='roll-counter').length,1);
  }
});
test('phase-one turning is bounded before attack, harmless and locked during tell',()=>{
  const s=Object.assign(createSecretBoss({center:xy(0,0),spawn:xy(0,0)}),{stage:'combat',mode:'idle',modeT:.3,faceAngle:Math.PI});
  let locked=null,seenTurn=false,all=[];
  for(let i=0;i<100;i++){
    const prior=s.faceAngle,p=locked?xy(-3,0):xy(0,3);
    const ev=events(s,1/60,p);all.push(...ev);
    if(s.mode==='orient')seenTurn=true;
    assert.ok(Math.abs(wrap(s.faceAngle-prior))<=Math.PI*1.65/60+.016);
    if(s.mode==='tell'){if(!locked)locked=JSON.stringify(s.attack);else assert.equal(JSON.stringify(s.attack),locked);}
    if(s.mode==='active')break;
  }
  assert.ok(seenTurn);assert.ok(locked);assert.equal(all.some(e=>e.type==='hurt'),false);
});
test('blocked lunge path cannot commit through supplied terrain validator',()=>{
  const s=Object.assign(createSecretBoss({center:xy(0,0),spawn:xy(0,0)}),{stage:'combat',mode:'idle',modeT:.3,pattern:1,faceAngle:0});
  const ev=events(s,1/60,xy(0,3),xy(0,3),{canMove:()=>false});
  assert.ok(ev.some(e=>e.type==='cancel'));assert.equal(s.attack,null);assert.equal(s.mode,'idle');
});

test('uncoached-style family cue policy has distinct walk answers without contact prediction',()=>{
  // This is deliberately a small synthetic response drill, not a player.
  // Each fixed direction depends only on the visible family/heading and
  // player's starting position. It never enumerates future attack geometry.
  const scenarios=[
    {a:base,p:xy(0,3.2),dir:xy(0,1)},       // raised rake: step away
    {a:charge,p:xy(0,3.0),dir:xy(1,0)},    // forward brace: sidestep
    {a:wave,p:xy(0,4.6),dir:xy(0,1)},      // expanding wave: stay ahead
    {a:wave,p:xy(0,2.0),dir:xy(0,-1),stopping:true},     // near inner edge: step inside
  ];
  for(const fps of [30,60,120])for(const {a,p,dir,stopping} of scenarios){
    const s=make(a);s.mode='tell';s.modeT=0;s.progress=0;
    const q={...p,vx:0,vz:0},found=[],dt=1/fps;
    for(let t=0;t<a.tell+a.active+.01;t+=dt){
      const prev={x:q.x,z:q.z};
      if(t>=.25){
        const speed=stopping&&q.z<1.58?0:4.6;
        q.vx+=(dir.x*speed-q.vx)*Math.min(1,dt*12);q.vz+=(dir.z*speed-q.vz)*Math.min(1,dt*12);
        q.x+=q.vx*dt;q.z+=q.vz*dt;
      }
      found.push(...events(s,dt,q,prev));
    }
    assert.equal(found.filter(e=>e.type==='hurt').length,0,a.kind+' '+fps+' '+JSON.stringify(p));
    assert.equal(found.filter(e=>e.type==='roll-counter').length,0);
  }
});

test('resonance strain is local, renewable, visible and relieved by the opposing stone without an equipped weapon',async()=>{
 const {secretAnchorStatus,interactSecretAnchor,secretAnchorPrompt,SECRET_BOSS_CFG:C}=await import('../src/station/secret_boss_fsm.js');
 const s=createSecretBoss({center:xy(0,0),spawn:xy(0,0),radius:15,anchors:[xy(-5,0),xy(5,0)]});
 s.stage='combat';s.mode='recovery';
 function opening(i){
   const a=s.anchors[i];Object.assign(s,{x:a.x,z:a.z,vulnerable:true,spent:false,anchorSpent:false,link:false,openingHits:0});
   return a;
 }
 const first=interactSecretAnchor(s,opening(0));assert.equal(first.damage,2);assert.equal(first.cooldown,C.anchorRecharge);
 assert.equal(secretAnchorStatus(s,0).ready,false);assert.equal(secretAnchorStatus(s,0).tier,1);
 assert.equal(secretAnchorStatus(s,1).ready,true);assert.equal(secretAnchorPrompt(s,opening(0)),null);
 s.simTime=s.anchorReadyAt[0]+.01;
 const repeat=interactSecretAnchor(s,opening(0));assert.equal(repeat.tier,2);assert.ok(repeat.cooldown>first.cooldown);
 const opposite=interactSecretAnchor(s,opening(1));assert.equal(opposite.alternating,true);assert.equal(opposite.damage,2);
 assert.equal(secretAnchorStatus(s,0).tier,1);assert.equal(secretAnchorStatus(s,1).tier,1);
 assert.ok(secretAnchorStatus(s,0).remaining<=C.anchorRecharge+1e-8);
 s.simTime+=C.anchorStrainRecover*4;
 for(const i of [0,1]){const status=secretAnchorStatus(s,i);assert.equal(status.tier,0);assert.equal(status.strain,0);assert.equal(status.ready,true);}
 const fresh=interactSecretAnchor(s,opening(0));assert.equal(fresh.cooldown,C.anchorRecharge);
});
