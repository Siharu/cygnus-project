// Invisible touch controls: left half = floating stick (drag far = run, double-tap = rest),
// right half = tap examine/close, hold swing, swipe to roll, top-right corner = logbook.
// Split out of main.js (Wave 3).  installTouch({ K, playing: () => started, palClick })
export function installTouch({ K, playing, palClick, roll, swing, releaseSwing, cancelSwing }) {
// sent from the page body, like a real key press, so the story's capture listener sees it before the game does.
 // Sent on window itself, the tap that opened a screen was handed on and closed it again at once.
 const key=(c,t='keydown')=>document.body.dispatchEvent(new KeyboardEvent(t,{code:c,bubbles:true}));
 let L=null,Rr=null,lastTap=0;const dirs=['KeyW','KeyA','KeyS','KeyD','ShiftLeft'];
 const clr=()=>dirs.forEach(c=>K[c]=0);
 addEventListener('pointerdown',e=>{if(e.pointerType!='touch'||!playing())return;if(e.target.closest&&e.target.closest('#pn,#ov,#nav-hud,#help-btn,#sui,#radio,#pr button,#shud button,#wx-toggle,#intro'))return;
  if(e.clientX>innerWidth*.7&&e.clientY<innerHeight*.16){key('Tab');return}
  if(e.clientX<innerWidth/2){if(!L)L={id:e.pointerId,ox:e.clientX,oy:e.clientY,t:performance.now(),mv:0}}
  else if(!Rr){Rr={id:e.pointerId,x:e.clientX,y:e.clientY,t:performance.now(),sw:false,tm:setTimeout(()=>{if(Rr&&!Rr.sw&&!Rr.mv){Rr.sw=true;if(swing)swing();else key('Space')}},380)}}},{passive:true});
 addEventListener('pointermove',e=>{if(e.pointerType!='touch')return;
  if(L&&e.pointerId==L.id){let dx=e.clientX-L.ox,dy=e.clientY-L.oy,m=Math.hypot(dx,dy);L.mv=Math.max(L.mv,m);
   if(m>110){L.ox+=dx/m*(m-110);L.oy+=dy/m*(m-110);dx=e.clientX-L.ox;dy=e.clientY-L.oy;m=110}
   clr();if(m>14){const nx=dx/m,ny=dy/m;K.KeyD=nx>.38;K.KeyA=nx<-.38;K.KeyS=ny>.38;K.KeyW=ny<-.38;K.ShiftLeft=m>80}}
  if(Rr&&e.pointerId==Rr.id&&!Rr.sw){
   const d=Math.hypot(e.clientX-Rr.x,e.clientY-Rr.y);
   if(d>24){Rr.mv=1;clearTimeout(Rr.tm)}
   if(d>55&&!Rr.rolled){Rr.rolled=true;if(roll)roll();else key('KeyV')}
  }},{passive:true});
 const up=e=>{if(e.pointerType!='touch')return;
  {const q=L&&e.pointerId==L.id?L:Rr&&e.pointerId==Rr.id?Rr:null;
   if(q&&e.type=='pointerup'&&!q.sw&&performance.now()-q.t<300&&!(q==L?L.mv>=12:Rr.mv)&&palClick(e.clientX,e.clientY)){if(q==L){clr();L=null}else{clearTimeout(Rr.tm);Rr=null}return}}
  if(L&&e.pointerId==L.id){clr();const n=performance.now();if(L.mv<12&&n-L.t<250){if(n-lastTap<350){key('KeyR');lastTap=0}else lastTap=n}L=null}
  if(Rr&&e.pointerId==Rr.id){clearTimeout(Rr.tm);
   if(Rr.sw){if(e.type==='pointercancel'&&cancelSwing)cancelSwing();else if(releaseSwing)releaseSwing();else key('Space','keyup')}
   else if(e.type==='pointerup'&&!Rr.mv&&performance.now()-Rr.t<380){key('KeyE')}Rr=null}};
 addEventListener('pointerup',up);addEventListener('pointercancel',up);
 document.body.style.touchAction='manipulation';document.querySelector('body > canvas')?.style.setProperty('touch-action','none');
 document.addEventListener('touchmove',e=>{if(!(e.target.closest&&e.target.closest('.lg>div,.help,#sui main,#sui .book .list,#sui .book .page,.rx-main,.rx-text,.rx-att')))e.preventDefault()},{passive:false}); // notebook leaves and modal content scroll naturally

}
