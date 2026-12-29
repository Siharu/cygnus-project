import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';import {selectB8Frame,b8SocketInLegacySpace,b8Geometry} from '../src/station/drifter_b8.js';
const url=new URL('../assets/game/drifter_b8/',import.meta.url),read=f=>readFileSync(new URL(f,url)),json=f=>JSON.parse(read(f)),sha=b=>createHash('sha256').update(b).digest('hex');
const m=json('manifest.json'),s=json(m.interactionSockets),g=json(m.locomotionGrips);
const core={idle:1,walk:28,run:16,crouch:1,enter:8,sneak:28,roll:20,gather:30};
test('V4.1 manifests use complete lossless atlas and exact authored frame dimensions',()=>{
 for(const [k,n] of Object.entries(core)){const a=m.motions[k];assert.equal(a.file,'v41-'+k+'.webp');assert.equal(a.frames,n);assert.equal(a.directions,8);assert.equal(a.fps,24);assert.ok(a.cols*a.rows>=n*8);const b=read(a.file);assert.equal(b.length,a.bytes);assert.equal(sha(b),a.sha256);assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.toString('ascii',8,12),'WEBP');}
 assert.equal(sha(read(m.interactionSockets)),m.interactionSocketsSha256);assert.equal(sha(read(m.locomotionGrips)),m.locomotionGripsSha256);
});
test('V4.1 actual grip socket rows align to the new locomotion dimensions',()=>{
 for(const k of ['idle','walk','run']){const a=m.motions[k];assert.equal(g[k].length,8);
 for(let dir=0;dir<8;dir++){assert.equal(g[k][dir].length,a.frames);for(const frame of g[k][dir]){assert.ok(frame.right.every(Number.isFinite));assert.ok(frame.right[0]>=0&&frame.right[0]<a.cellWidth&&frame.right[1]>=0&&frame.right[1]<a.cellHeight);}}}
});
test('V4.1 roll uses unchanged combat interval and traverses animation endpoints',()=>{
 for(const dur of [.48,.56])for(let dir=0;dir<8;dir++){
 const input={an:'rolling',dir,rollStart:2,rollUntil:2+dur};
 assert.equal(selectB8Frame({...input,clock:2},m).frame,0);assert.ok(selectB8Frame({...input,clock:2+dur/2},m).frame>=9);assert.equal(selectB8Frame({...input,clock:2+dur-.0001},m).frame,19);}
});
test('pickup uses new projected hand sockets at physical contact, exact old gesture clock and safe fallback',()=>{
 const a=m.motions.gather;for(let dir=0;dir<8;dir++){
 const r=s.gather[dir];assert.equal(r.length,30);const target=b8SocketInLegacySpace(r[14].right,a);
 const input={an:'idle',dir,gestureAction:'gather',allowTargetPose:true,target};
 assert.equal(selectB8Frame({...input,gestureAge:0},m,s).frame,0);
 assert.equal(selectB8Frame({...input,gestureAge:.4},m,s).frame,14);
 assert.equal(selectB8Frame({...input,gestureAge:10/12-.0001},m,s).frame,29);
 assert.equal(selectB8Frame({...input,gestureAge:.4,target:{x:999,y:999}},m,s),null);
 assert.equal(selectB8Frame({...input,gestureAge:.4,pairView:true},m,s),null);}
});
test('receiver and native companion layer pages remain the pre-existing contract',()=>{
 assert.equal(m.motions.recv.file,'recv.webp');assert.equal(m.motions.recv.frames,80);assert.equal(m.motions.recv.sha256,'e42a61d13a18e504f7f937d4b96787abac54b2a2b35765bd263edc7e3d4ba588');
 for(const k of ['BimoGreetingHuman','BimoGreetingDog','BimoGreetingHands','ShuGreetingHuman','ShuGreetingCat','ShuGreetingHands']){
  const a=m.motions[k];assert.equal(a.files.length,8);for(const p of a.assets??a.pages??a.fileInfo??[]){assert.equal(sha(read(p.file)),p.sha256)}
  for(let d=0;d<8;d++)assert.equal(a.files[d],k+'-'+d+'.webp');
 }
 for(const k of ['petbimo','petbimo_hands','petshu','petshu_hands','carry','carry_hands','lift','lift_hands'])assert.equal(m.motions[k].file,k+'.webp');
});
