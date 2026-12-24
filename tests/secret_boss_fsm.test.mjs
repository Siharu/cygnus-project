import test from 'node:test';
import assert from 'node:assert/strict';
import {createSecretBoss,stepSecretBoss,resetSecretBoss,recordSecretDodge,secretDodgeBias,bossAttackHits,
  strikeSecretBoss,secretAnchorPrompt,interactSecretAnchor,phaseOneContact,secretAnchorStatus,SECRET_BOSS_CFG as C} from '../src/station/secret_boss_fsm.js';
const player=(x=8000,z=8000,evading=false)=>({x,z,evading});
const close=(a,b,epsilon=1e-6)=>Math.abs(a-b)<=epsilon;
function tick(s,time,p,extra={},fps=60){
  let events=[];const dt=1/fps;
  for(let t=0;t<time-1e-8;t+=dt)events.push(...stepSecretBoss(s,Math.min(dt,time-t),{player:p,...extra}));
  return events;
}
function advanceUntil(s,p,fn,limit=15,fps=60){
  const events=[];
  for(let i=0;i<limit*fps;i++){
    if(fn(s))return events;
    events.push(...stepSecretBoss(s,1/fps,{player:p,trigger:true}));
  }
  assert.fail('timed out: '+JSON.stringify({stage:s.stage,mode:s.mode,x:s.x,z:s.z,seq:s.seq}));
}
function landed(fps=60){
  const s=createSecretBoss();
  advanceUntil(s,player(),s=>s.stage==='combat',15,fps);return s;
}
test('scenic stays calm; pond emergence and locked airborne leap resolve exactly one real landing contact',()=>{
  for(const fps of [10,30,60,120]){
    const s=createSecretBoss(),p=player();
    assert.equal(tick(s,9,p,{},fps).length,0);assert.equal(s.stage,'scenic');assert.equal(s.visible,false);
    const a=tick(s,C.omen/2,p,{trigger:true},fps);
    assert.equal(a.filter(e=>e.type==='omen').length,1);assert.equal(a.filter(e=>e.type==='pond-emerge').length,1);
    assert.ok(s.red>0&&s.red<1);assert.equal(s.visible,true);assert.deepEqual({x:s.x,z:s.z},s.pond.water);
    const b=tick(s,C.omen/2+C.fall*.25,p,{trigger:true},fps);
    assert.equal(b.filter(e=>e.type==='fall').length,1);assert.equal(s.stage,'fall');assert.ok(s.y>0);assert.ok(s.z>s.pond.water.z);
    const target={x:s.introLeap.tx,z:s.introLeap.tz},away=player(target.x+5,target.z);
    const ev=tick(s,C.fall*.75+.02,away,{},fps);
    assert.equal(ev.filter(e=>e.type==='land').length,1);assert.equal(ev.find(e=>e.type==='land').harmless,true);
    assert.equal(ev.some(e=>e.type==='hurt'),false);assert.equal(s.stage,'combat');assert.equal(s.mode,'recovery');
    assert.equal(s.y,0);assert.equal(s.red,1);assert.deepEqual({x:s.x,z:s.z},target);
    const q=createSecretBoss(),hit=tick(q,C.omen+C.fall+.02,p,{trigger:true},fps);
    assert.equal(hit.filter(e=>e.type==='hurt').length,1);assert.equal(hit.find(e=>e.type==='land').hit,true);
    const r=createSecretBoss(),rolled=tick(r,C.omen+C.fall+.02,{...p,evading:true},{trigger:true},fps);
    assert.equal(rolled.some(e=>e.type==='hurt'),false);assert.equal(rolled.filter(e=>e.type==='roll-counter').length,1);
  }
});
test('a paused or inactive simulation neither triggers a cinematic nor consumes warning or attack time',()=>{
  const s=createSecretBoss(),p=player();
  assert.deepEqual(stepSecretBoss(s,.2,{player:p,trigger:true,paused:true}),[]);
  assert.deepEqual(stepSecretBoss(s,NaN,{player:p,trigger:true}),[]);
  assert.equal(s.stage,'scenic');
  stepSecretBoss(s,.1,{player:p,trigger:true});
  const before=JSON.stringify(s);
  stepSecretBoss(s,100,{player:p,trigger:true,paused:true});
  stepSecretBoss(s,.25,{player:p,active:false});
  assert.equal(JSON.stringify(s),before);
  stepSecretBoss(s,100,{player:p,trigger:true});
  assert.ok(close(s.stageT,.35)); // capped after tab suspension, not teleport
});
test('telegraph geometry has exact shared edges, heading +z, ring gap and decoy-safe circle',()=>{
  const shapes=[
    [{shape:'line',x:0,z:0,tx:0,tz:6,width:1.5},[[1.5,3,true],[1.5001,3,false],[0,-.01,false],[0,6.01,false]]],
    [{shape:'sector',x:0,z:0,angle:0,radius:5,halfAngle:Math.PI/4},[[0,5,true],[0,5.001,false],[3,3,true],[3,2,false],[0,-1,false],[0,0,true]]],
    [{shape:'ring',x:0,z:0,inner:2,radius:6,gap:0,halfAngle:.5},[[0,4,false],[4,0,true],[2,0,true],[1.99,0,false],[6,0,true],[6.01,0,false]]],
    [{shape:'circle',x:0,z:0,tx:2,tz:3,radius:3,decoys:[{x:10,z:10}]},[[2,6,true],[2,6.001,false],[10,10,false]]],
  ];
  for(const [a,samples] of shapes)for(const [x,z,expect] of samples)assert.equal(bossAttackHits(a,{x,z}),expect,JSON.stringify({a,x,z}));
});
test('each attack resolves one actual damage event at the contact boundary and honors roll age',()=>{
  for(const fps of [10,30,60,120]){
    const s=landed(fps),p=player(s.x,s.z+3.8);
    advanceUntil(s,p,s=>s.mode==='tell',15,fps);
    assert.equal(s.attack.kind,'sweep');
    const a=s.attack,events=tick(s,a.tell+a.active+.05,p,{},fps);
    assert.equal(events.filter(e=>e.type==='hurt').length,1);
    assert.equal(events.filter(e=>e.type==='impact').length,1);
    assert.equal(s.mode,'recovery');
    assert.equal(tick(s,.7,p,{},fps).filter(e=>e.type==='hurt').length,0);
    const q=landed(fps),p2=player(q.x,q.z+3.8,age=>age>=0&&age<=1/fps+1e-8);
    advanceUntil(q,p2,s=>s.mode==='tell',15,fps);
    const ev=tick(q,q.attack.tell+q.attack.active+.05,p2,{},fps);
    assert.equal(ev.filter(e=>e.type==='hurt').length,0);
    assert.equal(ev.find(e=>e.type==='impact').evaded,true);
  }
});
test('committed geometry is immutable across movement during honest tell and active displacement',()=>{
  const s=landed(),p=player(8000,7995);
  advanceUntil(s,p,s=>s.mode==='tell');
  const a=s.attack,serialized=JSON.stringify(a);
  tick(s,.25,player(7997,7992));
  assert.equal(JSON.stringify(s.attack),serialized);
  const ev=tick(s,a.tell+a.active+.05,player(7997,7992));
  assert.equal(JSON.stringify(ev.find(e=>e.type==='impact').attack),serialized);
});
test('history captures completed coherent actions only; short memory predicts a marked final lane',()=>{
  const s=landed();
  assert.equal(recordSecretDodge(s,{dx:.1,dz:0}),false);
  recordSecretDodge(s,{dx:1,dz:0});
  assert.equal(secretDodgeBias(s),null);
  recordSecretDodge(s,{dx:2,dz:0});
  assert.deepEqual(secretDodgeBias(s),{x:1,z:0});
  recordSecretDodge(s,{dx:-1,dz:0});
  assert.equal(secretDodgeBias(s),null);
  recordSecretDodge(s,{dx:1,dz:0});
  assert.equal(s.dodges.length,3);
  recordSecretDodge(s,{dx:1,dz:0});recordSecretDodge(s,{dx:1,dz:0});
  assert.deepEqual(secretDodgeBias(s),{x:1,z:0});
  // Force a genuine second phase state via paid heavy recovery contacts.
  const strike=()=>strikeSecretBoss(s,{x:s.x,z:s.z+1,reach:3,hasCrowbar:true,heavy:true});
  let transition=null;
  while(s.phase===1){
    advanceUntil(s,player(s.x,s.z+3),q=>q.vulnerable&&q.simTime>=q.nextStrikeAt);
    const ev=strike();assert.equal(ev.damage,2);transition=ev.transition;
  }
  assert.equal(transition,'phase');
  advanceUntil(s,player(s.x,s.z+3),s=>s.mode==='feint');
  const a=s.attack;
  assert.equal(a.kind,'false-lane');assert.equal(a.predicted,true);
  assert.notEqual(a.feintAngle,a.angle);
  const stable=JSON.stringify(a);
  recordSecretDodge(s,{dx:-1,dz:0});
  tick(s,a.feint+.02,player(s.x-4,s.z+1));
  if(s.mode==='orient'){assert.equal(JSON.stringify(s.pendingAttack),stable);advanceUntil(s,player(s.x-4,s.z+1),q=>q.mode==='tell');}
  assert.equal(s.mode,'tell');assert.equal(JSON.stringify(s.attack),stable);
});
test('melee respects range, facing, weapon and two paid contacts per opening with no same-frame repeats',()=>{
  const s=landed(),max=s.health;
  assert.equal(strikeSecretBoss(s,{x:s.x+10,z:s.z,reach:3,hasCrowbar:true}),null);
  assert.equal(strikeSecretBoss(s,{x:s.x+1,z:s.z,reach:3,hx:1,hz:0,hasCrowbar:true}),null);
  assert.equal(strikeSecretBoss(s,{x:s.x+1,z:s.z,reach:3,hasCrowbar:false}).reason,'bare');
  const e=strikeSecretBoss(s,{x:s.x+1,z:s.z,reach:3,hx:-1,hz:0,hasCrowbar:true});
  assert.equal(e.damage,1);assert.equal(s.health,max-1);
  assert.equal(strikeSecretBoss(s,{x:s.x+1,z:s.z,reach:3,hasCrowbar:true}).reason,'guarded');
  assert.equal(s.health,max-1);
  tick(s,C.hitGap+.01,player(s.x+1,s.z));
  assert.equal(strikeSecretBoss(s,{x:s.x+1,z:s.z,reach:3,hasCrowbar:true}).damage,1);
  assert.equal(strikeSecretBoss(s,{x:s.x+1,z:s.z,reach:3,hasCrowbar:true}).reason,'guarded');
  assert.equal(s.health,max-2);
});
test('anchors require the same physical anchor and a new boss recovery, with no crowbar dependency',()=>{
  const s=landed(),a=s.anchors[0],b=s.anchors[1];
  s.x=a.x+C.anchorBossRange+.01;s.z=a.z;
  assert.equal(secretAnchorPrompt(s,a),null);
  s.x=a.x+C.anchorBossRange;
  assert.equal(secretAnchorPrompt(s,b),null);
  assert.equal(secretAnchorPrompt(s,{x:a.x-C.anchorPlayerRange-.01,z:a.z}),null);
  assert.equal(secretAnchorPrompt(s,a),a);
  assert.equal(interactSecretAnchor(s,a).damage,2);
  assert.equal(interactSecretAnchor(s,a),null);
  assert.equal(s.health,C.maxHealth-2);
});
test('thresholds clamp heavy overflow, all three phases transform once, defeated persists and cannot refight',()=>{
  const s=landed();
  const phaseTransitions=[];
  const apply=(heavy)=>strikeSecretBoss(s,{x:s.x,z:s.z+1,reach:3,hasCrowbar:true,heavy});
  for(let i=0;i<40;i++){
    advanceUntil(s,player(s.x,s.z+3),q=>q.vulnerable&&q.simTime>=q.nextStrikeAt);
    const e=apply(i%3!==0);
    if(e.transition)phaseTransitions.push(e.transition);
    if(e.defeated)break;
  }
  assert.deepEqual(phaseTransitions,['phase','phase','defeated']);
  assert.equal(s.health,0);assert.equal(s.phase,3);assert.equal(s.defeated,true);
  assert.equal(s.stage,'victory');
  tick(s,C.victory+.05,player(),{trigger:true});
  assert.equal(s.stage,'defeated');assert.equal(s.visible,false);assert.equal(s.red,0);
  resetSecretBoss(s);
  assert.equal(s.stage,'defeated');
  assert.deepEqual(tick(s,10,player(),{trigger:true}),[]);
  assert.equal(createSecretBoss({defeated:true}).health,0);
});
test('retreat and downed reset safely with no carried combat, damage, or history',()=>{
  const s=landed();recordSecretDodge(s,{dx:1,dz:0});
  strikeSecretBoss(s,{x:s.x,z:s.z+1,reach:3,hasCrowbar:true});
  const e=stepSecretBoss(s,.01,{player:player(),retreat:true});
  assert.equal(e[0].reason,'retreat');assert.equal(s.stage,'scenic');
  assert.equal(s.health,C.maxHealth);assert.equal(s.attack,null);assert.equal(s.dodges.length,0);
  advanceUntil(s,player(),q=>q.stage==='combat');
  assert.equal(stepSecretBoss(s,.01,{player:player(),dead:true})[0].reason,'down');
  assert.equal(s.stage,'scenic');
});

// A walking-only, zero-resource path using ACTUAL arena coordinates and
// telegraph footprints. It cannot teleport or modify boss state. At the
// honest tell it chooses a safe reachable patch, walks there, then returns
// to the real environmental catch during the opening. Use both stones as
// strain rises; a single-plate route is no longer the acceptable baseline.
// Retain original slow-walk hurt limits as a legacy difficulty regression.
function anchorOnlyRun(fps,speed,index){
  const s=createSecretBoss(),p=player(8000,8009),dt=1/fps;let anchor=s.anchors[index];
  let target=anchor,lastAttack=null,hurt=0,patterns=new Set(),hits=0,used=new Set(),healed=0;
  const d=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  function move(a,b){
    const len=d(a,b);if(len<1e-5)return;
    const k=Math.min(len,speed*dt)/len;a.x+=(b.x-a.x)*k;a.z+=(b.z-a.z)*k;
  }
  function physicalSafe(a,target){
    const q={x:p.x,z:p.z};
    for(let t=s.modeT;t<a.tell+a.active-1e-8;t+=dt){
      const prev={...q};move(q,target);
      if(t+dt>=a.tell){const u=Math.max(0,(t-a.tell)/a.active),v=Math.min(1,(t+dt-a.tell)/a.active);
        if(phaseOneContact(a,u,v,prev,q)!==null)return false;}
    }
    return true;
  }
  for(let i=0;i<fps*160&&!s.defeated;i++){
    if(s.mode==='tell'&&s.attack.id!==lastAttack){
      const a=s.attack;lastAttack=a.id;patterns.add(a.kind);
      const reach=speed*Math.max(0,a.tell+a.active-s.modeT-dt);
      let best=null,bestCost=Infinity;
      for(let ox=-Math.ceil(reach*2);ox<=Math.ceil(reach*2);ox++)for(let oz=-Math.ceil(reach*2);oz<=Math.ceil(reach*2);oz++){
        const q={x:p.x+ox*.5,z:p.z+oz*.5};
        if(d(q,p)>reach||d(q,s.center)>16.2||(!a.physical&&bossAttackHits(a,q)))continue;
        const cost=d(q,anchor)+d(q,p)*.14;
        if(cost<bestCost&&(!a.physical||physicalSafe(a,q))){bestCost=cost;best=q;}
      }
      target=best||anchor;
    }
    if(s.mode==='idle'||s.mode==='recovery'||s.stage!=='combat')target=anchor;
    const previousPlayer={x:p.x,z:p.z};move(p,target);
    for(const e of stepSecretBoss(s,dt,{player:p,previousPlayer,trigger:true})){if(e.type==='hurt')hurt++;if(e.type==='pond-heal')healed+=e.amount;}
    if(secretAnchorPrompt(s,p)){const e=interactSecretAnchor(s,p);assert.ok(e);hits++;used.add(e.anchorIndex);if(e.tier>=2)anchor=s.anchors[(e.anchorIndex+1)%s.anchors.length];target=anchor;}
  }
  return {s,hurt,hits,patterns,used,healed};
}
test('both starting plates can still win by walking and alternating; slower walking may take damage',()=>{
  for(const fps of [10,30,60,120])for(const speed of [2.8,4.6])for(const idx of [0,1]){
    const r=anchorOnlyRun(fps,speed,idx);
    assert.equal(r.s.defeated,true,JSON.stringify({fps,speed,idx}));
    assert.ok(r.hurt<=(speed===2.8?8:2),JSON.stringify({fps,speed,idx,hurt:r.hurt}));
    assert.equal(r.hits,15+r.healed/2);assert.equal(r.used.size,2);
    for(const kind of ['sweep','lunge','false-lane','root-ring','phantom-leap','fold-sweep'])assert.ok(r.patterns.has(kind),kind);
  }
});

test('combos commit multiple honest tells with short guarded links and longer terminal recovery',()=>{
  const s=landed(),p=player(s.x,s.z+2);
  const ev=tick(s,27,p);
  const tells=ev.filter(e=>e.type==='tell');
  const links=ev.filter(e=>e.type==='recover'&&e.link);
  const final=ev.filter(e=>e.type==='recover'&&!e.link);
  assert.ok(links.length>=1);assert.ok(final.length>=4);
  assert.ok(links.every(e=>e.duration<.40));assert.ok(final.every(e=>e.duration>=.95));
  assert.equal(new Set(tells.map(e=>e.attack.id)).size,tells.length);
  assert.ok(tells.every(e=>e.attack.tell>=1.35&&e.attack.tell<=1.40));
  assert.deepEqual(new Set(tells.map(e=>e.attack.kind)),new Set(['sweep','lunge','ground-pound']));
  assert.ok(ev.some(e=>e.type==='reposition'));
});
test('a timed roll through the marked footprint earns a real longer counter opening, not a free hit',()=>{
  const s=landed(),p=player(s.x,s.z+3.5);
  advanceUntil(s,p,q=>q.mode==='tell');
  const a=s.attack;
  const ev=tick(s,a.tell+a.active+.02,{...p,evading:true});
  assert.ok(ev.some(e=>e.type==='roll-counter'));
  assert.equal(ev.some(e=>e.type==='hurt'),false);
  assert.equal(s.rollEvades,1);
  assert.ok(s.recoverFor>=a.recovery+C.rollOpeningBonus-1e-7);
  assert.equal(s.health,C.maxHealth);
  const hit=strikeSecretBoss(s,{x:s.x,z:s.z+2,reach:3,hasCrowbar:true});
  assert.equal(hit.counter,true);assert.equal(hit.damage,2);assert.equal(s.rollCounterOpening,false);
  tick(s,C.hitGap+.01,p);
  const follow=strikeSecretBoss(s,{x:s.x,z:s.z+2,reach:3,hasCrowbar:true});
  assert.equal(follow.counter,false);assert.equal(follow.damage,1);
  const q=landed();advanceUntil(q,p,q=>q.mode==='tell');
  const e=tick(q,q.attack.tell+q.attack.active+.02,{...p,evading:false});
  assert.ok(e.some(e=>e.type==='hurt'));assert.equal(q.rollEvades,0);
});
test('only quick attacks in the safe flank of an honest tell can contact outside recovery',()=>{
  const s=landed(),p=player(s.x,s.z+2.8);
  advanceUntil(s,p,q=>q.mode==='tell');
  const a=s.attack;
  const side={x:s.x-Math.sin(a.angle)*2,z:s.z-Math.cos(a.angle)*2,reach:3,hasCrowbar:true};
  assert.equal(bossAttackHits(a,side),false);
  assert.equal(strikeSecretBoss(s,{...side,heavy:true}).reason,'guarded');
  const first=strikeSecretBoss(s,side);assert.equal(first.damage,1);assert.equal(first.flank,true);
  assert.equal(strikeSecretBoss(s,side).reason,'guarded');assert.equal(s.mode,'tell');
});

test('faster pursuit is grounded, bounded and collision-aware while preserving honest commitment',()=>{
  for(const fps of [30,60,120]){
    const s=landed(fps);s.mode='idle';s.modeT=0;s.everEngaged=true;
    const p=player(s.x,s.z+12),start=s.z;
    tick(s,.5,p,{},fps);
    // With 8m/s max pace and 68m/s², half a second covers about
    // 3.5m from rest. Old 6.75m/s chase stayed below 3.0m here.
    assert.ok(s.z-start>3.3&&s.z-start<=4.01,JSON.stringify({fps,d:s.z-start}));
    assert.equal(s.mode,'idle');assert.equal(s.attack,null);
    const before=s.z;tick(s,.2,p,{canMove:()=>false},fps);
    assert.equal(s.z,before);assert.equal(s.pursuitV,0);
    advanceUntil(s,p,s=>s.mode==='tell',15,fps);
    assert.equal(s.attack.tell,1.40);
    assert.equal(s.attack.active,.36);
    assert.equal(s.attack.recovery,.98);
  }
});

test('ground pound front reaches the entire dry arena at fixed propagation speed without any persistent full-disk hit',()=>{
 const s=landed(),p=player(s.x,s.z+3);
 Object.assign(s,{stage:'combat',mode:'idle',modeT:.2,phase:1,pattern:2,x:s.center.x-10,z:s.center.z,faceAngle:Math.PI/2});
 const near=player(s.x+3,s.z);advanceUntil(s,near,q=>q.mode==='tell');
 const a=s.attack;assert.equal(a.kind,'ground-pound');assert.equal(a.tell,1.35);
 assert.ok(Math.abs((a.radius-a.inner)/a.active-C.poundWaveSpeed)<1e-8);
 const far=player(s.center.x+C.dryRadius,s.center.z);
 assert.ok(bossAttackHits(a,far));const hit=phaseOneContact(a,0,1,far,far);
 assert.ok(hit>.85&&hit<1);assert.equal(phaseOneContact(a,0,.3,far,far),null);
 assert.equal(phaseOneContact(a,.5,1,near,near),null);
});

test('pond recovery is collision-aware, releases one batch, heals only two HP without crossing phase and cannot repeat',()=>{
 const s=landed(),bank=s.pond.bank,p=player(s.x,s.z+3);
 Object.assign(s,{phase:2,health:18,mode:'recovery',modeT:0,recoverFor:.1,attack:null,everEngaged:true});
 let ev=tick(s,.2,p);assert.equal(s.mode,'pond-retreat');assert.equal(ev.filter(e=>e.type==='pond-retreat').length,1);
 const origin={x:s.x,z:s.z};ev=tick(s,.3,p,{canMove:()=>false});assert.deepEqual({x:s.x,z:s.z},origin);
 ev=tick(s,5,p,{canMove:()=>true});assert.ok(ev.some(e=>e.type==='pond-drink'));assert.ok(ev.some(e=>e.type==='parasite-release'&&e.count===5));
 ev.push(...tick(s,3,p,{canMove:()=>true}));assert.equal(ev.filter(e=>e.type==='parasite-release').length,1);assert.equal(ev.filter(e=>e.type==='pond-heal').length,1);
 assert.equal(s.phase,2);assert.equal(s.health,20);assert.equal(ev.find(e=>e.type==='pond-heal').amount,2);
 s.health=18;assert.equal(tick(s,15,p).some(e=>e.type==='pond-retreat'),false);
});

test('real close player strike interrupts pond channel, while bare whiffs and out-of-range strikes cannot',()=>{
 const s=landed(),bank=s.pond.bank;
 Object.assign(s,{phase:3,health:8,x:bank.x,z:bank.z,mode:'recovery',modeT:0,recoverFor:.01,attack:null,everEngaged:true});
 const p=player(bank.x,bank.z+2);tick(s,.2,p);assert.equal(s.mode,'pond-drink');
 assert.equal(strikeSecretBoss(s,{x:bank.x+10,z:bank.z,reach:3,hasCrowbar:true}),null);
 const blocked=strikeSecretBoss(s,{x:p.x,z:p.z,reach:3,hasCrowbar:false});assert.equal(blocked.type,'block');assert.equal(s.mode,'pond-drink');
 const strike=strikeSecretBoss(s,{x:p.x,z:p.z,reach:3,hasCrowbar:true});assert.equal(strike.damage,1);assert.equal(s.pondChannel,null);
 const ev=tick(s,.2,p);assert.ok(ev.some(e=>e.type==='pond-interrupted'&&e.reason==='strike'));
 assert.equal(ev.some(e=>e.type==='pond-heal'||e.type==='parasite-release'),false);assert.equal(s.health,7);
 assert.equal(s.pondAttempts[2],true);
});
