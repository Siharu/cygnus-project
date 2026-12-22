// Optional forgotten substructure below the western collapsed district.
export const CITY_UNDERGROUND_ID='city_underground';
export const CITY_COLLAPSE={x:-116,z:1028.5,r:1.15,returnAt:{x:-108,z:1028.5}};
export const CITY_UNDERGROUND_ROOM={name:'Beneath the ruined city',flatFloor:6.06,icx:3.22,icz:3.22,irx:5.72,irz:5.72,zm:.60,
 spawn:[3.65,3.65],exit:[4.7,4.7],exitLabel:'Climb the rusted ladder',tint:0x989c96,
 key:[0x8d9294,.36,3.8,4,3.8],acc:[0x6baaa4,1.5,-1.5,2.25,-1.35],
 items:[
 ...[-3.03,3.03].flatMap(x=>[-3.03,3.03].map(z=>({k:'ruin_s_floor_cracked',x,z,layer:'floor'}))),
 ...[-3.03,3.03].map(x=>({k:'ruin_s_right_wall_wide',x,z:-6.06,layer:'wall'})),
 ...[-3.03,3.03].map(z=>({k:'ruin_s_left_wall_broken',x:-6.06,z,layer:'wall',flip:true})),
 {k:'ruin_s_corner_column',x:-6.06,z:-6.06,layer:'wall'},
 {k:'ruin_p_rubble_pile',x:-4.65,z:-4.45,W:3.45,solid:[1.04,1.04]},
 {k:'ruin_p_rubble_pile',x:-4.55,z:4.45,W:3.0,solid:[.85,.85]},
 {k:'ruin_p_rubble_pile',x:4.35,z:-4.45,W:3.12,solid:[.90,.90]},
 {k:'wtower_p_vertical_ladder',x:5.45,z:4.95,W:1.9,solid:[.22,.28]},
 ],
 io:[{dx:.8,dz:.25,n:'The giant mushroom',t:'n',undergroundReveal:true,note:'It has grown through the broken concrete. The underside gives off a faint light. I cannot see where the stem ends beneath the floor. I do not know what it is.'}],
 glows:[]};
export const CITY_UNDERGROUND_ENV={id:CITY_UNDERGROUND_ID,name:CITY_UNDERGROUND_ROOM.name,roofKind:'concrete',baseOpenness:0,windows:[],leaks:[],door:{pos:[4.7,0,4.7],facing:[0,0,1],exterior:false}};
export const UNDERGROUND_TRUNK={x:-1.5,z:-1.35,rx:.95,rz:.95};
const rnd=(x,y)=>{const n=Math.sin(x*127.1+y*311.7)*43758.5453;return n-Math.floor(n);};
export function shouldFallInCity(p,flags,{map,room,blocked=false,pursuit=false}={}){
 return map===2&&room<0&&!blocked&&!pursuit&&!flags.cityUndergroundFound&&Math.hypot(p.x-CITY_COLLAPSE.x,p.z-CITY_COLLAPSE.z)<CITY_COLLAPSE.r;
}
export function undergroundRestore(q,ix,iz){
 if(q?.map!==2||q.room!==9||q.building!==CITY_UNDERGROUND_ID)return null;
 const r=CITY_UNDERGROUND_ROOM,x=q.x-ix,z=q.z-iz;
 const safe=Number.isFinite(x+z)&&Math.abs(x)<=r.irx&&Math.abs(z)<=r.irz&&![...r.items.filter(i=>i.solid).map(i=>({x:i.x,z:i.z,rx:i.solid[0],rz:i.solid[1]})),UNDERGROUND_TRUNK].some(i=>Math.abs(x-i.x)<i.rx+.4&&Math.abs(z-i.z)<i.rz+.4);
 return {id:CITY_UNDERGROUND_ID,x:ix+(safe?x:r.spawn[0]),z:iz+(safe?z:r.spawn[1])};
}
// Grounded, subtly asymmetric mushroom. Real cap, ribbed gills and stem.
export function buildUndergroundGrowth(T,parent){
 const group=new T.Group();group.position.set(UNDERGROUND_TRUNK.x,0,UNDERGROUND_TRUNK.z);parent.add(group);
 const mat=(em=0x000000,amount=0)=>new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,emissive:em,emissiveIntensity:amount,fog:false});
 const stem=mat(0x29312f,.14),skin=mat(0x302b24,.09),gill=mat(0x357b72,.39);
 function lathe(profile,material,base,kind,root=group){
  const geo=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),64),p=geo.attributes.position,uv=geo.attributes.uv,colors=[];
  for(let i=0;i<p.count;i++){
   let x=p.getX(i),y=p.getY(i),z=p.getZ(i),r=Math.hypot(x,z),a=Math.atan2(x,z),u=uv.getX(i);
   const wobble=1+.045*Math.sin(a*5+y*.8)+.026*Math.sin(a*11-.7+y),bend=.13*y*Math.sin(y*.55);
   p.setXYZ(i,x*wobble+bend,y+(kind!=='stem'?.12*Math.sin(a*3+.4)*Math.min(1,r):0),z*wobble-.06*y*y/4);
   const noise=rnd(Math.floor(u*64),Math.floor(y*18)),vein=.68+.32*Math.sin(a*(kind==='stem'?18:26)+Math.sin(y*3));
   let k=kind==='gill'?.82+.18*noise:kind==='stem'?.70+.24*noise+.12*vein:.65+.25*noise+.13*vein;
   const c=new T.Color(base);c.multiplyScalar(k);colors.push(c.r,c.g,c.b);
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));p.needsUpdate=true;geo.computeVertexNormals();
  const m=new T.Mesh(geo,material);m.castShadow=m.receiveShadow=true;root.add(m);return m;
 }
 function fungus(root,scale=1){
  lathe([[.77,0],[.66,.13],[.57,.48],[.37,1.3],[.36,2.15],[.42,2.62],[.61,2.91],[.78,3.02]],stem,0xa1987c,'stem',root);
  lathe([[.66,2.91],[.94,2.80],[1.28,2.77],[1.72,2.69],[2.07,2.57],[2.25,2.62]],gill,0x73978a,'gill',root);
  lathe([[2.25,2.62],[2.19,2.92],[2.04,3.19],[1.73,3.49],[1.36,3.72],[.88,3.91],[.4,4.02],[.0,4.05]],skin,0x80725a,'cap',root);
  const verts=[],cols=[],col=new T.Color(0x609c8d);
  for(let i=0;i<44;i++){const a=i*Math.PI*2/44,c=Math.cos(a),s=Math.sin(a),n=.018;
   for(const [r,y,off] of [[.74,2.80,0],[2.13,2.54,0],[1.65,2.50,n],[.74,2.80,0],[1.65,2.50,n],[1.1,2.61,n]]){verts.push(c*r+.13*y*Math.sin(y*.55)+s*off,y+.12*Math.sin(a*3+.4)*Math.min(1,r),s*r-.06*y*y/4-c*off);cols.push(col.r,col.g,col.b);}}
  const gg=new T.BufferGeometry();gg.setAttribute('position',new T.Float32BufferAttribute(verts,3));gg.setAttribute('color',new T.Float32BufferAttribute(cols,3));gg.computeVertexNormals();root.add(new T.Mesh(gg,gill));root.scale.setScalar(scale);
 }
 fungus(group);for(const [x,z,s] of [[-1.35,.65,.27],[1.15,-.85,.19],[-.7,1.32,.14]]){const little=new T.Group();little.position.set(x,0,z);group.add(little);fungus(little,s);}
 const cv=document.createElement('canvas');cv.width=cv.height=64;const ctx=cv.getContext('2d'),g=ctx.createRadialGradient(32,32,1,32,32,31);
 g.addColorStop(0,'rgba(111,183,161,.48)');g.addColorStop(.43,'rgba(76,138,127,.23)');g.addColorStop(1,'rgba(33,57,54,0)');ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
 const tex=new T.CanvasTexture(cv);const spill=new T.Mesh(new T.PlaneGeometry(8.2,8.2),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,opacity:.72,blending:T.AdditiveBlending,fog:false}));spill.rotation.x=-Math.PI/2;spill.position.set(0,.025,0);spill.renderOrder=-5;group.add(spill);
 const light=new T.PointLight(0x70a99d,3.2,8,2);light.position.set(.22,2.5,0);group.add(light);
 const dust=[];for(let i=0;i<38;i++)dust.push((rnd(i,1)-.5)*4.4,.2+rnd(i,3)*2.75,(rnd(i,7)-.5)*4.4);
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(dust,3));const spores=new T.Points(geo,new T.PointsMaterial({color:0x9ab7a9,size:.036,transparent:true,opacity:.35,depthWrite:false,fog:false}));group.add(spores);
 return {update(t){spores.position.y=.13*Math.sin(t*.17);spores.rotation.y=.04*Math.sin(t*.11);}};
}
// Irregular broken pavement surface. The authored side route is the only fall.
export function buildCityCollapse(T,grp){
 const c=document.createElement('canvas');c.width=c.height=128;
 const g=c.getContext('2d');g.translate(64,64);
 const path=(r,scale=1)=>{g.beginPath();for(let i=0;i<32;i++){const a=i/32*Math.PI*2,rr=r*(.8+.28*rnd(i,17));const x=Math.cos(a)*rr,z=Math.sin(a)*rr*scale;i?g.lineTo(x,z):g.moveTo(x,z);}g.closePath();};
 g.fillStyle='#3a3832';path(55,.84);g.fill();
 g.fillStyle='#272723';path(42,.84);g.fill();
 g.fillStyle='#101618';path(32,.87);g.fill();
 g.fillStyle='#05090c';path(24,.85);g.fill();
 for(let i=0;i<30;i++){const a=rnd(i,2)*Math.PI*2,r=36+rnd(i,4)*18;g.strokeStyle=i%2?'#171a19':'#767064';g.lineWidth=rnd(i,3)*1.8+.3;g.beginPath();g.moveTo(Math.cos(a)*31,Math.sin(a)*26);g.lineTo(Math.cos(a+.1)*r,Math.sin(a+.1)*r*.82);g.stroke();}
 const t=new T.CanvasTexture(c);t.magFilter=t.minFilter=T.NearestFilter;t.generateMipmaps=false;
 const m=new T.Mesh(new T.PlaneGeometry(5.7,5.7).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:t,transparent:true,alphaTest:.15,depthWrite:true,fog:true}));
 m.position.set(CITY_COLLAPSE.x,.03,CITY_COLLAPSE.z);grp.add(m);
 return {x:CITY_COLLAPSE.x,z:CITY_COLLAPSE.z,n:'Crumbling pavement',t:'x',collapse:true};
}
