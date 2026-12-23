// Node-only checks of cinematic timing, the shared rope trajectory and the
// camera/player handoff. Stub audio/airframe/DOM, use the actual r187 camera.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import T from '../lib/three-r187/bootstrap.js';
const url=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const stub=url(`
export const setWash=()=>{};
export function createHelicopter({T}) { return {
  sprite:new T.Sprite(), shadow:new T.Object3D(),
  update(){}, renderApproach(){},dispose(){},
}; }
export const createRotorAudio=()=>({update(){},squelch(){},stop(){}});
`);
const src=readFileSync(new URL('../src/station/story/intro.js',import.meta.url),'utf8');
const I=await import(url(src.replace(/'(\.\.\/wind|\.\/helicopter|\.\/rotor_audio)\.js'/g,JSON.stringify(stub))));
const drop={x:-6.5,z:13.5}, station={x:-14,z:-14};
const close=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,`${a} != ${b}`);

test('rope descent and survey run in first person until just before returning to the unchanged pilot conversation',()=>{
  assert.equal(I.arrivalFrame(I.T_POV_START-.01,drop,station).perspective,false);
  assert.equal(I.arrivalFrame(I.T_DOOR,drop,station).phase,'descent');
  assert.equal(I.arrivalFrame(I.T_ROPE+1,drop,station).phase,'descent');
  assert.equal(I.arrivalFrame(I.T_LAND,drop,station).phase,'look');
  assert.equal(I.arrivalFrame(I.T_POV_END-.01,drop,station).phase,'look');
  assert.equal(I.arrivalFrame(I.T_POV_END,drop,station).phase,'isometric');
  assert.ok(I.LINES.find(l=>l[2]==='Looks quiet.')[0]-I.T_POV_END>=.4);
  assert.ok(I.LINES.some(l=>l[0]<I.T_POV_START&&l[1]==='PILOT'&&l[2].includes('survey the island')&&l[2].includes('survivors')));
  assert.deepEqual(I.LINES.map(l=>l[1]),['PILOT','PILOT','DRIFTER','PILOT','DRIFTER','DRIFTER','PILOT',null,'PILOT',null]);
  assert.ok(I.LINES.some(l=>l[2]==='Looks quiet.')&&I.LINES.some(l=>l[2]==='I was told four guys would be here to show you around.'));
});

test('both projection cuts sit behind black and the reduced-motion version keeps its original isometric framing',()=>{
  for(const cut of [I.T_POV_START,I.T_POV_END]){
    assert.equal(I.arrivalFrame(cut,drop,station).veil,1);
    assert.equal(I.arrivalFrame(cut,drop,station,true).veil,0);
  }
  for(let t=0;t<=I.T_END;t+=.1)assert.equal(I.arrivalFrame(t,drop,station,true).perspective,false);
  assert.equal(I.arrivalFrame(I.T_ROPE+1,drop,station).veil,0);
  assert.equal(I.doorwayRigOpacity(26.7),1);
  assert.ok(I.doorwayRigOpacity(I.T_ROPE-.1)>0 && I.doorwayRigOpacity(I.T_ROPE-.1)<1);
  assert.equal(I.doorwayRigOpacity(28),0);
  assert.equal(I.arrivalFrame(I.T_LAND+1,drop,station).veil,0);
});

test('eye follows the real descending feet, settles at eye height and scans without moving the player',()=>{
  const start=I.arrivalFrame(I.T_ROPE,drop,station);
  assert.ok(start.position.y>7.2);
  assert.ok(start.target.y<start.position.y-6);
  let prev=I.descentPose(I.T_ROPE,drop).y;
  for(let t=I.T_ROPE+.02;t<I.T_LAND;t+=.02){
    const feet=I.descentPose(t,drop), eye=I.arrivalFrame(t,drop,station);
    assert.ok(feet.y<=prev+.012&&feet.y>=0);
    close(eye.position.y-feet.y,1.66);
    const separation=Math.hypot(eye.position.x-feet.x,eye.position.z-feet.z);
    assert.ok(separation<=.681);
    prev=feet.y;
  }
  const landing=I.arrivalFrame(I.T_LAND,drop,station);
  close(landing.position.x,drop.x);close(landing.position.z,drop.z);close(landing.position.y,1.66);
  const left=I.arrivalFrame(I.T_LAND+.8,drop,station),right=I.arrivalFrame(I.T_LAND+2,drop,station);
  close(left.position.x,right.position.x);close(left.position.z,right.position.z);
  for(const eye of [left,right])assert.ok(eye.position.y>1.45&&eye.position.y<1.67);
  assert.ok(Math.hypot(left.target.x-right.target.x,left.target.z-right.target.z)>5);
  assert.ok(I.arrivalFrame(I.T_POV_END-.4,drop,station).fov>=60);
});

test('rope stays legible in actual portrait and landscape camera projections',()=>{
  const t=28,eye=I.arrivalFrame(t,drop,station),f=I.flight(t);
  for(const aspect of [390/844,16/9]){
    const camera=new T.PerspectiveCamera(eye.fov,aspect,.12,900);
    camera.position.set(eye.position.x,eye.position.y,eye.position.z);
    camera.lookAt(eye.target.x,eye.target.y,eye.target.z);camera.updateMatrixWorld(true);
    let visible=0;
    for(let i=0;i<=20;i++){
      const k=i/20, point=new T.Vector3(drop.x+(f.x-.4)*k,(f.y-.9)*k,drop.z+(f.z+.4)*k).project(camera);
      if(Math.abs(point.x)<1&&Math.abs(point.y)<1&&Math.abs(point.z)<1)visible++;
    }
    assert.ok(visible>=10,`rope out of frame at aspect ${aspect}: ${visible} points`);
  }
});

function fakeDOM() {
  const klass=new Set();
  const ui={dataset:{},style:{setProperty(){}},firstChild:{style:{}},remove(){this.removed=true;}};
  const sub={},locator={style:{}},button={addEventListener(_,f){this.click=f;}};
  ui.querySelector=s=>s==='p'?sub:s==='button'?button:locator;
  globalThis.document={hidden:false,createElement(tag){
    if(tag!=='canvas')return ui;
    return {getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})};
  },body:{appendChild(){},classList:{add:c=>klass.add(c),remove:c=>klass.delete(c)}}};
  globalThis.innerWidth=390;globalThis.innerHeight=844;
  return {ui,klass,button};
}

test('real camera switches projection on descent, ground survey, and returns before dialogue',()=>{
  const old={doc:globalThis.document,width:globalThis.innerWidth,height:globalThis.innerHeight,performance:globalThis.performance};
  const {ui,klass}=fakeDOM();
  let now=0; globalThis.performance={now:()=>now};
  const sc=new T.Scene(), cam=new T.OrthographicCamera(-6,6,8,-8,.1,400), cp={x:0,z:0},P={...drop,vx:3,vz:2};
  const ps=new T.Mesh(new T.PlaneGeometry(1,2),new T.MeshLambertMaterial({transparent:false}));
  const psh=new T.Object3D(),pL=new T.PointLight();
  sc.fog=new T.FogExp2(0x222222,.04); sc.add(ps,psh,pL);
  const FR={sliding:[[null]],idle:[[null],[null]]};
  let done=0,skyShown=0,skyHidden=0,skyDisposed=0;
  const makeSky=()=>({show(){skyShown++;},hide(){skyHidden++;},dispose(){skyDisposed++;}});
  try{
    const cine=I.playIntro({T,sc,ren:{},cam,cp,P,ps,psh,pL,FR,PH:2.215,MIST:[],bias:1.96,station,makeSky},()=>done++);
    function advance(t){while(now<t*1000){now+=Math.min(200,t*1000-now);sc.fog.density=.04;cine.update();}}
    advance(26.7);
    assert.equal(sc.getObjectByName('arrival doorway rig').visible,true);
    advance(I.T_ROPE+.8);
    assert.equal(sc.getObjectByName('arrival doorway rig').visible,false);
    assert.equal(cine.firstPerson(),true);assert.equal(ui.dataset.shot,'descent');
    assert.equal(ps.visible,false);assert.equal(psh.visible,false);
    assert.equal(cine.applyCamera(),true);
    assert.equal(cam.userData.sea,true);
    assert.ok(cam.position.y>5&&cam.position.y<9);
    close(cam.projectionMatrix.elements[11],-1);
    for(const n of cam.projectionMatrixInverse.elements)assert.ok(Number.isFinite(n));
    advance(I.T_LAND+1);
    assert.equal(ui.dataset.shot,'look');
    assert.ok(cine.applyCamera());assert.ok(cam.position.y<1.7);
    advance(I.T_POV_END+.2);
    assert.equal(cine.firstPerson(),false);assert.equal(cine.applyCamera(),false);assert.equal(ps.visible,true);
    advance(I.T_END+.2);cine.skip();cine.skip();
    assert.equal(done,1);assert.equal(klass.has('cine'),false);assert.ok(ui.removed);
    assert.ok(skyShown>=2);assert.ok(skyHidden>=1);assert.equal(skyDisposed,1);
    assert.deepEqual(P,{...drop,vx:0,vz:0});close(cp.x,drop.x-1.96);close(cp.z,drop.z-1.96);
    close(cam.projectionMatrix.elements[11],0);assert.equal(cam.userData.sea,false);assert.equal(cam.zoom,1);
    assert.equal(ps.visible,true);assert.equal(psh.visible,true);close(ps.position.y,2.215/2);
    assert.equal(sc.children.length,3);
  }finally{
    globalThis.document=old.doc;globalThis.innerWidth=old.width;globalThis.innerHeight=old.height;globalThis.performance=old.performance;
  }
});

test('skipping midair immediately restores the grounded player and orthographic projection',()=>{
  const old={doc:globalThis.document,width:globalThis.innerWidth,height:globalThis.innerHeight,performance:globalThis.performance};
  const {ui,klass}=fakeDOM();
  let now=0;globalThis.performance={now:()=>now};
  const sc=new T.Scene();sc.fog=new T.FogExp2(0x222222,.04);
  const cam=new T.OrthographicCamera(-6,6,8,-8,.1,400),cp={x:0,z:0},P={...drop,vx:5,vz:1};
  const ps=new T.Mesh(new T.PlaneGeometry(1,2),new T.MeshLambertMaterial({transparent:false}));
  const psh=new T.Object3D(),pL=new T.PointLight(),FR={sliding:[[null]],idle:[[null],[null]]};
  sc.add(ps,psh,pL);let done=0;
  try{
    const cine=I.playIntro({T,sc,ren:{},cam,cp,P,ps,psh,pL,FR,PH:2.215,MIST:[],bias:1.96,station},()=>done++);
    for(;now<(I.T_ROPE+.8)*1000;){now+=200;sc.fog.density=.04;cine.update();}
    assert.equal(cine.firstPerson(),true);assert.ok(cine.applyCamera());assert.equal(ps.visible,false);
    cine.skip();cine.skip();
    assert.equal(done,1);assert.ok(ui.removed);assert.equal(klass.has('cine'),false);
    assert.equal(ps.visible,true);assert.equal(psh.visible,true);
    close(ps.position.y,2.215/2);close(ps.position.x,drop.x);close(ps.position.z,drop.z);
    close(cam.projectionMatrix.elements[11],0);assert.equal(cam.userData.sea,false);assert.equal(cam.zoom,1);
    assert.deepEqual(P,{...drop,vx:0,vz:0});assert.equal(sc.children.length,3);
  }finally{globalThis.document=old.doc;globalThis.innerWidth=old.width;globalThis.innerHeight=old.height;globalThis.performance=old.performance;}
});

test('main reapplies the POV after aim and uses perspective-aware world post processing',()=>{
  const main=readFileSync(new URL('../src/station/main.js',import.meta.url),'utf8');
  assert.match(main,/aim\(\);const introPOV=CINE\?\.applyCamera\(\)\|\|false/);
  assert.match(main,/LIGHT\.updatePostCloud\(\{[^\n]*view:introPOV\?1:view/);
  assert.match(main,/if\(puddleMirrorFailed\|\|IN>=0\|\|view>0\|\|CINE\?\.firstPerson\(\)/);
});
