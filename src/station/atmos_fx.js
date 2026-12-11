// Atmosphere FX built once at boot: fireflies, soft mist veils, light shafts.
// Split out of main.js (Wave 3). main.js still animates them each frame.
export function createAtmosFx({ T, sc, FXK, fbm, mulberry }) {
const FFN=FXK.ff,ffG=new T.BufferGeometry(),ffP=new Float32Array(FFN*3),ffS=[...Array(FFN)].map(()=>[Math.random()*6.28,Math.random()*6.28,.4+Math.random()*.8,Math.random()*52,Math.random()*52]);
 ffG.setAttribute('position',new T.BufferAttribute(ffP,3));
 const ff=new T.Points(ffG,new T.PointsMaterial({color:0xd8ff90,size:3,sizeAttenuation:false,transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false}));ff.frustumCulled=false;sc.add(ff);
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
 return { FFN, ffG, ffP, ffS, ff, MIST, shaftTex, SHAFT };
}
