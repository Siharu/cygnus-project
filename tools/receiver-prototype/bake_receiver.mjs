import {createRequire} from 'node:module'; const {createCanvas,loadImage}=createRequire(import.meta.url)('@napi-rs/canvas');
import fs from 'node:fs';
import assert from 'node:assert/strict';
globalThis.document={createElement:(tag)=>{if(tag!=='canvas')throw Error(tag);return createCanvas(1,1);}};
const root='../ads-debugger-work/';
const {bakeCell}=await import(root+'src/station/player_sprites.js');
const {composeWardrobeAtlas,cellWardrobeSlots,resolveOutfit}=await import(root+'src/station/drifter_wardrobe.js');
const {drawPose,interactionPoseRig}=await import('./drifter_receiver_poses.mjs');
const [idle,mask,under,shell]=await Promise.all([loadImage(root+'assets/game/player_idle.png'),loadImage(root+'assets/game/drifter_wardrobe/idle/mask.png'),loadImage(root+'assets/game/drifter_wardrobe/idle/underlayer.png'),loadImage('receiver-shell.png')]);
const atlas=composeWardrobeAtlas(idle,mask,under,resolveOutfit('default'),'idle');
const cw=98,frames=16,board=createCanvas(cw*frames,cw*8),bg=board.getContext('2d');bg.imageSmoothingEnabled=false;
const overview=createCanvas(98*4*3,98*8+32),og=overview.getContext('2d');og.fillStyle='#14202a';og.fillRect(0,0,overview.width,overview.height);og.font='12px monospace';og.fillStyle='#decaab';for(let k=0;k<4;k++)og.fillText(['REST','REACH','DRAW','CHECK'][k],k*294+8,18);
const len=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);let checks=0,clips=0,rows=[];
for(let d=0;d<8;d++){
 const cell=bakeCell(atlas.image,0,d*96,64,96,true,undefined,d===6?'idle':null);
 const slots=cellWardrobeSlots(atlas.slots,atlas.image.width,0,d*96,64,96,1);
 const resting=interactionPoseRig(d,'receiverDraw',0,null);let oldSocket=null,maxJump=0;
 for(let f=0;f<frames;f++){
  const rig=interactionPoseRig(d,'receiverDraw',f,null),rev=interactionPoseRig(d,'receiverStow',15-f,null);
  for(let i=0;i<2;i++){for(let k=0;k<3;k++){assert.ok(Math.abs(len(rig.arms[i][k],rig.arms[i][k+1])-len(resting.arms[i][k],resting.arms[i][k+1]))<1e-6);checks++;}assert.deepEqual(rig.feet[i],resting.feet[i]);checks++;}
  assert.equal(rig.radioVisible,rev.radioVisible);assert.ok(len(rig.radioSocket,rev.radioSocket)<1e-6);checks+=2;
  if(oldSocket)maxJump=Math.max(maxJump,len(rig.radioSocket,oldSocket));oldSocket=rig.radioSocket;
  const cv=drawPose(cell,d,'receiverDraw',f,'default',null,{image:shell},slots);bg.drawImage(cv,f*cw,d*cw);
  const a=cv.getContext('2d').getImageData(0,0,98,98).data;for(let i=0;i<98;i++){for(const [x,y] of [[0,i],[97,i],[i,0],[i,97]])if(a[(y*98+x)*4+3]>128)clips++;}
  if([0,5,10,15].includes(f)){const col=[0,5,10,15].indexOf(f);for(let j=0;j<3;j++){og.imageSmoothingEnabled=false;}og.drawImage(cv,col*294+90,d*98+30,98,98);}
 }
 rows.push({direction:d,maxSocketStep:+maxJump.toFixed(2),finalSocket:oldSocket});
}
assert.equal(clips,0);fs.writeFileSync('receiver-poses.png',board.toBuffer('image/png'));fs.writeFileSync('receiver-pose-review.png',overview.toBuffer('image/png'));console.log(JSON.stringify({frames:128,boneAndFootChecks:checks,clippedPixels:clips,rows},null,2));
