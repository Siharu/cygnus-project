// A peripheral animal silhouette, never a combat encounter or an objective.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=v=>{const t=clamp(v);return t*t*(3-2*t)};
export const CAVE_GLIMPSE_SLOTS=Object.freeze([
 {id:'north-rim',x:58,z:-29,dx:1,dz:0,half:3.7},
 {id:'east-rim',x:98,z:-5,dx:0,dz:1,half:3.4},
 {id:'south-rim',x:72,z:21,dx:-1,dz:0,half:3.8},
]);
const BODY=25,SPEED=6.5;
export function createCaveCreatureSchedule(seed=0x9d14b2e3){
 let rng=seed>>>0;const rand=()=>{rng=(Math.imul(1664525,rng)+1013904223)>>>0;return rng/4294967296};
 let spent=0,next=12+13*rand(),count=0,active=null,cue=null;
 function reset(){spent=0;next=12+13*rand();count=0;active=null;cue=null}
 function tick(dt,p,eligible,enabled=true){
  if(!enabled||!p||!Number.isFinite(p.x)||!Number.isFinite(p.z)){active=null;cue=null;return null;}
  dt=clamp(Number.isFinite(dt)?dt:0,0,.12);
  const chamber=p.x>=38&&p.x<=101&&p.z>=-35&&p.z<=25;
  if(chamber)spent+=dt;
  if(active){const q=active.slot,d=Math.hypot(p.x-q.x,p.z-q.z),before=active.head;
   active.head+=dt*SPEED*(d<16?1.75:1);
   if(!active.cued&&before<q.half&&active.head>=-q.half*.25){active.cued=true;if(d>13&&eligible(q))cue={id:q.id,x:q.x,z:q.z,gain:clamp(1-d/50,.05,.65)};}
   if(active.head-BODY>q.half+2){active=null;return null;}return active;
  }
  if(!chamber||count>=2||spent<next)return null;
  const start=Math.floor(rand()*CAVE_GLIMPSE_SLOTS.length);
  for(let i=0;i<CAVE_GLIMPSE_SLOTS.length;i++){const slot=CAVE_GLIMPSE_SLOTS[(start+i)%CAVE_GLIMPSE_SLOTS.length],d=Math.hypot(p.x-slot.x,p.z-slot.z);if(d<22||d>47||!eligible(slot))continue;
   count++;next=spent+50+50*rand();active={slot,head:-slot.half-2,phase:rand()*6.283,cued:false};return active;}
  next=spent+2+3*rand();return null;
 }
 return {tick,reset,takeCue(){const e=cue;cue=null;return e},get count(){return count}};
}
export function buildCaveCreature(T,parent,{floorHeight=()=>0,seed=0x9d14b2e3}={}){
 const schedule=createCaveCreatureSchedule(seed),N=55,R=12,n=N*R;
 const pos=new Float32Array(n*3),col=new Float32Array(n*3),mask=new Float32Array(n),idx=[];
 for(let i=0;i<N-1;i++)for(let j=0;j<R;j++){const a=i*R+j,b=i*R+(j+1)%R,c=a+R,d=b+R;idx.push(a,c,b,b,c,d)}
 const geo=new T.BufferGeometry();geo.setIndex(idx);geo.setAttribute('position',new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage));geo.setAttribute('color',new T.BufferAttribute(col,3).setUsage(T.DynamicDrawUsage));geo.setAttribute('visibilityMask',new T.BufferAttribute(mask,1).setUsage(T.DynamicDrawUsage));
 const mat=new T.MeshStandardMaterial({vertexColors:true,color:0x858176,roughness:.84,metalness:.05,side:T.DoubleSide,emissive:0x303735,emissiveIntensity:.12,fog:true});
 mat.onBeforeCompile=sh=>{sh.vertexShader='attribute float visibilityMask; varying float vCreatureMask;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvCreatureMask=visibilityMask;');sh.fragmentShader='varying float vCreatureMask;\n'+sh.fragmentShader.replace('#include <alphatest_fragment>',`#include <alphatest_fragment>\nfloat grain=fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.9898,78.233)))*43758.5453);if(vCreatureMask<=grain*.99)discard;`);};mat.customProgramCacheKey=()=> 'cave-rim-body-v1';
 const mesh=new T.Mesh(geo,mat);mesh.name='unidentified peripheral movement';mesh.visible=false;mesh.frustumCulled=false;parent.add(mesh);const projected=new T.Vector3();
 function update(dt,t,{player,camera,reducedMotion=false,paused=false}={}){
  if(reducedMotion){schedule.reset();mesh.visible=false;return;}if(paused)return;
  function peripheral(q){if(!camera)return false;projected.set(q.x,floorHeight(q.x,q.z)+1.2,q.z);parent.localToWorld(projected);projected.project(camera);const a=Math.abs(projected.x),b=Math.abs(projected.y);return projected.z>=-1&&projected.z<=1&&a<=1.04&&b<=1.04&&(a>=.47||b>=.55);}
  const e=schedule.tick(dt,player,peripheral,!!camera);if(!e){mesh.visible=false;return;}
  const q=e.slot;if(Math.hypot(player.x-q.x,player.z-q.z)<13){mesh.visible=false;return;}mesh.visible=true;
  const ux=-q.dz,uz=q.dx;
  for(let i=0;i<N;i++){const f=i/(N-1),s=e.head-f*BODY,phase=s*.28+e.phase-e.head*.17,curve=.56*Math.sin(phase)+.26*Math.sin(phase*.49+1.7),x=q.x+q.dx*s+ux*curve,z=q.z+q.dz*s+uz*curve;
   const y=floorHeight(x,z)+1.02+.12*Math.sin(phase*.74),en=.83+.17*Math.sin(Math.PI*f),gate=smooth((q.half-Math.abs(s))/1.6),end=smooth(f/.11)*smooth((1-f)/.12),m=gate*end*smooth((Math.hypot(player.x-x,player.z-z)-10)/6);
   for(let j=0;j<R;j++){const a=j/R*6.2831853,k=i*R+j,b=k*3,fold=1+.09*Math.sin(s*1.23+Math.cos(2*a)*.9)+.055*Math.sin(s*.57+a*3),w=en*fold*(1+.1*Math.sin(a+phase*.2));
    pos[b]=x+ux*Math.cos(a)*1.30*w;pos[b+1]=y+Math.sin(a)*.91*w;pos[b+2]=z+uz*Math.cos(a)*1.30*w;
    const mottled=.085+.065*(.5+.5*Math.sin(s*2.19+a*4.7+e.phase))+.04*Math.max(0,Math.sin(a));col[b]=mottled*.83;col[b+1]=mottled*.96;col[b+2]=mottled*.89;mask[k]=m;
   }
  }
  geo.attributes.position.needsUpdate=true;geo.attributes.color.needsUpdate=true;geo.attributes.visibilityMask.needsUpdate=true;geo.computeVertexNormals();
 }
 return {mesh,update,reset(){schedule.reset();mesh.visible=false},takeCue:()=>schedule.takeCue(),dispose(){parent.remove(mesh);geo.dispose();mat.dispose()}};
}
