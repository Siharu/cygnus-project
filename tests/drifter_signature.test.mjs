import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {selectB8Frame,b8SocketInLegacySpace,b8Geometry,createDrifterB8} from '../src/station/drifter_b8.js';
const url=new URL('../assets/game/drifter_b8/',import.meta.url),read=f=>readFileSync(new URL(f,url)),json=f=>JSON.parse(read(f)),sha=b=>createHash('sha256').update(b).digest('hex');
const m=json('manifest-signature-v4.json'),old=json('manifest.json'),s=json(m.interactionSockets),g=json(m.locomotionGrips);
const animals=new Set(['BimoGreetingDog','ShuGreetingCat']);
test('signature pack retains every existing motion clock and exactly verified atlas pages',()=>{
 assert.equal(m.revision,'drifter-signature-canonical-v4');
 assert.deepEqual(Object.keys(m.motions),Object.keys(old.motions));
 for(const [k,a] of Object.entries(m.motions)){
  assert.equal(a.frames,old.motions[k].frames,k);
  assert.equal(a.directions,8,k);assert.equal(a.fps,24,k);
  if(animals.has(k)){assert.deepEqual(a,old.motions[k]);continue;}
  if(a.directionPacked===false){
   assert.equal(a.files.length,8,k);
   assert.equal(a.pages.length,8,k);
   for(const page of a.pages){assert.ok(page.file.startsWith('signature-'));const b=read(page.file);assert.equal(b.length,page.bytes);assert.equal(sha(b),page.sha256);}
  }else{
   assert.ok(a.file.startsWith('signature-'),k);const b=read(a.file);
   assert.equal(b.length,a.bytes,k);assert.equal(sha(b),a.sha256,k);
   assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.toString('ascii',8,12),'WEBP');
  }
 }
 assert.equal(sha(read(m.interactionSockets)),m.interactionSocketsSha256);
 assert.equal(sha(read(m.locomotionGrips)),m.locomotionGripsSha256);
});
test('real projection sockets and registered ground anchor for every locomotion frame',()=>{
 for(const k of ['idle','walk','run']){
  const a=m.motions[k];assert.equal(g[k].length,8);
  for(let d=0;d<8;d++){
   assert.equal(g[k][d].length,a.frames);
   for(let f=0;f<a.frames;f++){
    const p=g[k][d][f].right;assert.ok(p.every(Number.isFinite));assert.ok(p[0]>=0&&p[0]<a.cellWidth&&p[1]>=0&&p[1]<a.cellHeight);
    const chosen=selectB8Frame({dir:d,an:k==='idle'?'idle':k==='run'?'running':'walking',phase:f/a.frames*8,weaponId:'crowbar'},m,null,g);
    assert.ok(chosen&&chosen.grip,k);
   }
  }
  const geo=b8Geometry({width:a.cellWidth,height:a.cellHeight,anchorY:a.anchorY});assert.ok(Number.isFinite(geo.centerY));
 }
});
test('actual gesture sockets remain bounded; preserve safe target gating and receiver frame 40',()=>{
 for(const k of ['reach','gather','petbimo','petshu','lift','carry']){
  const a=m.motions[k];assert.equal(s[k].length,8,k);
  for(let d=0;d<8;d++){
   assert.equal(s[k][d].length,a.frames,k);
   const q=s[k][d][Math.floor((a.frames-1)/2)],target=b8SocketInLegacySpace(k==='lift'||k==='carry'?q.center:q.right,a);
   const gestureAction=['petbimo','petshu'].includes(k)?'pet':k==='carry'?'hold':k;
   const input={dir:d,an:'idle',gestureAction,pet:k==='petbimo'?'Bimo':'Shu',gestureAge:0,allowTargetPose:true,target};
   assert.equal(selectB8Frame(input,m,s)?.kind,k);
   assert.equal(selectB8Frame({...input,target:{x:999,y:999}},m,s),null);
  }
 }
 for(let dir=0;dir<8;dir++){
  const r={dir,an:'idle',gestureAction:'receiver',gestureAge:99};
  assert.equal(selectB8Frame({...r,receiverPhase:'draw'},m,s).frame,40);
  assert.equal(selectB8Frame({...r,receiverPhase:'read'},m,s).frame,40);
  assert.equal(selectB8Frame({...r,receiverPhase:'stow'},m,s).frame,79);
 }
});
test('default loader uses signature manifest but remains lazy, unsupported poses fail safely',async()=>{
 let fetched=[];
 const b8=createDrifterB8({}, {loadJSON:async url=>{fetched.push(url);return m},loadImage:async()=>{throw Error('intentional missing mock')},createCanvas:()=>({})});
 assert.equal(fetched.length,0);assert.equal(b8.frame({dir:0,an:'idle'}),null);
 await new Promise(r=>setTimeout(r,0));assert.ok(fetched[0].endsWith('manifest-signature-v4.json'));
 assert.equal(b8.frame({dir:0,an:'climbing'}),null);b8.dispose();
});
