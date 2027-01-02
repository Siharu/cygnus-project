import {BACKROOM_ORIGIN,BACKROOM_CELL,backroomCell,wallsAtCell} from './backrooms_layout.js';
export const BACKROOM_CAMERA={height:2.30,distance:4.4,near:.10,far:80,fov:64};
const PI2=Math.PI*2;
const angleDiff=(a,b)=>((a-b+Math.PI)%PI2+PI2)%PI2-Math.PI;
export function backroomWallHit(x,z,dx,dz,limit,probe=.16){
 // Swept point against the same canonical world walls as movement. Test all
 // cells touched by the short camera arm, including edges across chunks.
 const loX=backroomCell(Math.min(x,x+dx*limit))-1,hiX=backroomCell(Math.max(x,x+dx*limit))+1;
 const loZ=backroomCell(Math.min(z,z+dz*limit))-1,hiZ=backroomCell(Math.max(z,z+dz*limit))+1;
 let best=limit;
 for(let i=loX;i<=hiX;i++)for(let j=loZ;j<=hiZ;j++)for(const w of wallsAtCell(i,j)){
  const wx=w.x+BACKROOM_ORIGIN,wz=w.z+BACKROOM_ORIGIN;
  let lo=0,hi=best;
  for(const [p,v,a,b] of [[x,dx,wx-w.rx-probe,wx+w.rx+probe],[z,dz,wz-w.rz-probe,wz+w.rz+probe]]){
   if(Math.abs(v)<1e-8){if(p<a||p>b){lo=1;hi=-1;break}}
   else {let k=(a-p)/v,l=(b-p)/v;if(k>l)[k,l]=[l,k];lo=Math.max(lo,k);hi=Math.min(hi,l);}
  }
  if(hi>=lo&&hi>=0)best=Math.min(best,Math.max(0,lo-.065));
 }
 return best;
}
export function backroomCameraState(){return {yaw:null,distance:BACKROOM_CAMERA.distance,close:false}}
export function backroomCameraPose(P,state,{dt=0,quiet=false,aspect=1.78}={}){
 // Facing is authored by the existing native movement controller, using a
 // camera-relative heading latched while keys are held. Smooth only the camera.
 const hx=P.hx||0,hz=P.hz??1;
 const heading=Math.hypot(hx,hz)>.05?Math.atan2(-hx,-hz):state.yaw??Math.PI;
 if(state.yaw===null)state.yaw=heading;
 else state.yaw+=angleDiff(heading,state.yaw)*(quiet?1:1-Math.exp(-7.5*Math.max(0,dt)));
 const bx=Math.sin(state.yaw),bz=Math.cos(state.yaw),max=BACKROOM_CAMERA.distance;
 const clear=backroomWallHit(P.x,P.z,bx,bz,max,.19);
 // Pull in immediately for walls; drift out gently once the path is open.
 state.distance=Math.min(clear,state.distance+(max-state.distance)*(1-Math.exp(-5*Math.max(0,dt))));
 if(state.distance<.9)state.close=true;else if(state.distance>1.45)state.close=false;
 // When a wall is directly behind Drifter, shift to his eye position instead
 // of placing a huge cut-through sprite between the camera and the player.
 const d=state.close?0:Math.max(.02,state.distance);
 const y=state.close?1.66:Math.min(2.52,BACKROOM_CAMERA.height+(aspect<1?.12:0));
 const aim=state.close?{x:P.x-bx*4,y:1.65,z:P.z-bz*4}:{x:P.x-bx*2.3,y:1.30,z:P.z-bz*2.3};
 return {yaw:state.yaw,position:{x:P.x+bx*d,y,z:P.z+bz*d},target:aim,insideActor:state.close,distance:d};
}
