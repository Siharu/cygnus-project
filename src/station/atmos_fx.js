import { createFireflies } from '../env/fireflies.js';
import { moisture } from '../env/moisture.js';
// Atmosphere FX built once at boot: fireflies, soft mist veils, light shafts.
// Split out of main.js (Wave 3). main.js still animates them each frame.
export function createAtmosFx({ T, sc, FXK, fbm, mulberry }) {
 const ffG=new T.BufferGeometry(),ffP=new Float32Array(FXK.ff*3),ffC=new Float32Array(ffP.length);
 const insects=createFireflies(FXK.ff,moisture);
 ffG.setAttribute('color',new T.BufferAttribute(ffC,3));
 function updateFireflies(t,dt,map,env,tod,player,out){
   const count=out?insects(t,dt,map,env,tod.daylight,player,ffP,ffC):0;
   ff.visible=count>0;
   ffG.setDrawRange(0,count);
   if(!count) return;
   ff.material.color.copy(tod.moteC);
   ffG.attributes.position.needsUpdate=ffG.attributes.color.needsUpdate=true;
 }
 ffG.setAttribute('position',new T.BufferAttribute(ffP,3));
 const ff=new T.Points(ffG,new T.PointsMaterial({vertexColors:true,color:0xd8ff90,size:1.5,sizeAttenuation:false,transparent:true,opacity:.72,blending:T.AdditiveBlending,depthWrite:false,fog:false}));ff.frustumCulled=false;sc.add(ff);
 const mistTexList=[0,1,2].map(v=>{const W=256,H=128,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d'),im=g.createImageData(W,H),d=im.data;
  const ox=3.7+v*17.3,oy=1.9+v*11.1;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   const nx=(x/W-.5)*2,ny=(y/H-.5)*2;
   // Smooth Gaussian-like horizontal veil falloff (no hard oval blob edges or lumpy smoke holes)
   const rx=Math.max(0,1-nx*nx),ry=Math.max(0,1-ny*ny);
   const env=rx*rx*ry*ry;if(env<=.002)continue;
   // Very gentle, broad atmospheric banding rather than high-contrast puff clouds
   const n=fbm(x*.013+ox,y*.026+oy)*.7+fbm(x*.028+ox+9.4,y*.048+oy+5.2)*.3;
   const veil=env*(.58+.42*Math.max(0,Math.min(1,n)));
   const o=(y*W+x)*4;d[o]=178;d[o+1]=194;d[o+2]=210;d[o+3]=Math.round(veil*150)}
  g.putImageData(im,0,0);return new T.CanvasTexture(c)});
 const MIST=[...Array(FXK.mist)].map((_,i)=>{const low=i%3<2,s=new T.Sprite(new T.SpriteMaterial({map:mistTexList[i%mistTexList.length],transparent:true,opacity:(low?.052:.034)+Math.random()*.038,depthWrite:false,fog:false}));const z=(low?20:28)+Math.random()*18;s.scale.set(z*2.75,z*(low?.36:.48),1);s.frustumCulled=false;sc.add(s);return {s,o:s.material.opacity,x:Math.random()*96-48,z:Math.random()*96-48,v:.05+Math.random()*.09,y:low?.25+Math.random()*1.1:1.4+Math.random()*2.2,ph:Math.random()*6.28}});
 const shaftTex=(()=>{const c=document.createElement('canvas');c.width=64;c.height=256;const g=c.getContext('2d');const gh=g.createLinearGradient(0,0,64,0);gh.addColorStop(0,'rgba(255,255,255,0)');gh.addColorStop(.5,'rgba(255,255,255,1)');gh.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gh;g.fillRect(0,0,64,256);g.globalCompositeOperation='destination-in';const gv=g.createLinearGradient(0,0,0,256);gv.addColorStop(0,'rgba(0,0,0,0)');gv.addColorStop(.25,'rgba(0,0,0,1)');gv.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gv;g.fillRect(0,0,64,256);return new T.CanvasTexture(c)})();
 const SHAFT=[];{const r=mulberry(909);for(let i=0;i<FXK.shaft;i++){const a=r()*6.28,d=22+r()*22,m=new T.SpriteMaterial({map:shaftTex,color:0xaac8e0,blending:T.AdditiveBlending,transparent:true,depthWrite:false,opacity:.05,fog:false});m.rotation=-.5;const s=new T.Sprite(m);const w=2+r()*4;s.scale.set(w,22+r()*8,1);s.center.set(.5,.2);s.position.set(-10+Math.cos(a)*d,0,-8+Math.sin(a)*d);s.frustumCulled=false;sc.add(s);SHAFT.push({s,ph:r()*9,b:.045+r()*.05})}}
 return { updateFireflies, ff, MIST, shaftTex, SHAFT };
}

// Where a ground-standing light shaft has to point on screen so that it runs along the light's own direction.
// Parallel rays meet at one vanishing point on screen: the projection of the light itself, which is the moon (or sun)
// when it is the active body. A shaft is a screen-facing billboard, so all it needs is its screen angle
// (SpriteMaterial.rotation: 0 = straight up, positive leans left) and how far the vanishing point is from its foot.
//   e            camera matrixWorld elements (right e[0..2], up e[4..6], back e[8..10], position e[12..14])
//   (fx,fy,fz)   the shaft's foot, world space
//   (lx,ly,lz)   world direction toward the light (need not be unit length)
// Fills and returns o: ok (false: foot behind the camera, or the light is behind the view plane)
//   ang    screen angle toward the light's vanishing point, clamped to +-72 degrees
//   front  0..1, how much the light is in front of the camera (0 behind or far off to the side, 1 within ~53 degrees of dead ahead)
//   len    distance from the foot to the vanishing point, in world units at the foot's depth
//   zc, yc the foot's depth and height in camera space (for fitting the beam to the frame)
export function shaftAim(o, e, fx, fy, fz, lx, ly, lz) {
  const vx = fx - e[12], vy = fy - e[13], vz = fz - e[14];
  const zc = -(vx * e[8] + vy * e[9] + vz * e[10]), xc = vx * e[0] + vy * e[1] + vz * e[2], yc = vx * e[4] + vy * e[5] + vz * e[6];
  const ll = Math.hypot(lx, ly, lz) || 1;
  const lzc = -(lx * e[8] + ly * e[9] + lz * e[10]) / ll, lxc = (lx * e[0] + ly * e[1] + lz * e[2]) / ll, lyc = (lx * e[4] + ly * e[5] + lz * e[6]) / ll;
  const k = Math.max(0, Math.min(1, (lzc - .2) / .4));
  o.zc = zc; o.yc = yc; o.front = k * k * (3 - 2 * k);
  o.ok = zc > .5 && lzc > .05;
  if (!o.ok) { o.ang = 0; o.len = 0; return o; }
  const du = lxc / lzc - xc / zc, dv = lyc / lzc - yc / zc;   // foot -> vanishing point in screen units (equal scale on both axes)
  o.ang = Math.max(-1.25, Math.min(1.25, Math.atan2(-du, dv)));
  o.len = zc * Math.hypot(du, dv);
  return o;
}

// Orthographic / isometric camera variant of shaftAim: all parallel rays share one screen-space direction.
// Projects the world-space key light direction (lx, ly, lz) onto the camera's right/up plane (e[0..2], e[4..6]).
//   e            camera matrixWorld elements (right e[0..2], up e[4..6], back e[8..10])
//   (lx,ly,lz)   world direction toward the light (need not be unit length)
// Fills and returns o:
//   ok           false below the horizon or down the view axis
//   ang          SpriteMaterial.rotation (0 = straight up, positive leans left)
//   front        0..1 smooth horizon fade (0 at/below horizon, 1 once clearly above)
//   lxc,lyc,lzc  camera-space unit components of the light direction
export function shaftAimOrtho(o, e, lx, ly, lz) {
  const ll = Math.hypot(lx, ly, lz) || 1;
  const nx = lx / ll, ny = ly / ll, nz = lz / ll;
  const lxc = nx * e[0] + ny * e[1] + nz * e[2];
  const lyc = nx * e[4] + ny * e[5] + nz * e[6];
  const lzc = -(nx * e[8] + ny * e[9] + nz * e[10]);
  o.lxc = lxc; o.lyc = lyc; o.lzc = lzc;
  const k = Math.max(0, Math.min(1, (ny - .01) / .07));
  // A beam seen end-on has no stable direction. Fade before it can flip.
  o.len = Math.hypot(lxc, lyc);
  o.front = k * k * (3 - 2 * k) * Math.min(1, o.len * 5);
  o.ok = ny > .01 && o.len > 1e-5;
  o.ang = o.ok ? Math.atan2(-lxc, lyc) : 0;
  return o;
}
