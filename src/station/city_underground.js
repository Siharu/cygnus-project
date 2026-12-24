import {CAVE_LAYOUT,CAVE_FUNGI,CAVE_SOLIDS,CAVE_DISCOVERIES,caveRecoverStand} from './cave_layout.js';
// Optional forgotten substructure below the western collapsed district.
export const CITY_UNDERGROUND_ID='city_underground';
export const CITY_COLLAPSE={x:-116,z:1028.5,r:1.15,returnAt:{x:-108,z:1028.5}};
// Keep the legacy room id and surface collapse. Existing underground saves
// re-enter the new cave at a safe point if their old room no longer exists.
export const CITY_UNDERGROUND_ROOM={
 name:'Beneath the ruined city',icx:1.7,icz:1.7,
 irx:Math.max(Math.abs(CAVE_LAYOUT.bounds.x0),Math.abs(CAVE_LAYOUT.bounds.x1)),
 irz:Math.max(Math.abs(CAVE_LAYOUT.bounds.z0),Math.abs(CAVE_LAYOUT.bounds.z1)),
 zm:.60,spawn:CAVE_LAYOUT.spawn,exit:CAVE_LAYOUT.exit,exitLabel:'Climb the rusted ladder',tint:0x999e98,
 key:[0x8099aa,.3,0,4,6],acc:[0x7ba699,.42,-10,3,-16],
 items:[{k:'wtower_p_vertical_ladder',x:0,z:8.7,W:1.85}],
 io:[...CAVE_FUNGI.map(f=>({dx:f.inspect.x,dz:f.inspect.z,n:f.title,t:'n',caveFungus:f.id,undergroundReveal:f.kind==='tower',note:f.note})),
     ...CAVE_DISCOVERIES.map(f=>({dx:f.x,dz:f.z,n:f.title,t:'n',caveDiscovery:f.id,note:f.note}))],
 glows:[]
};
export const CITY_UNDERGROUND_ENV={id:CITY_UNDERGROUND_ID,name:CITY_UNDERGROUND_ROOM.name,roofKind:'concrete',baseOpenness:0,windows:[],leaks:[],door:{pos:[0,0,8],facing:[0,0,1],exterior:false}};
export const UNDERGROUND_TRUNK={x:CAVE_SOLIDS[0].x,z:CAVE_SOLIDS[0].z,rx:CAVE_SOLIDS[0].r,rz:CAVE_SOLIDS[0].r};
const rnd=(x,y)=>{const n=Math.sin(x*127.1+y*311.7)*43758.5453;return n-Math.floor(n);};
export function shouldFallInCity(p,flags,{map,room,blocked=false,pursuit=false}={}){
 return map===2&&room<0&&!blocked&&!pursuit&&!flags.cityUndergroundFound&&Math.hypot(p.x-CITY_COLLAPSE.x,p.z-CITY_COLLAPSE.z)<CITY_COLLAPSE.r;
}
export function undergroundRestore(q,ix,iz){
 if(q?.map!==2||q.room!==9||q.building!==CITY_UNDERGROUND_ID)return null;
 const r=CITY_UNDERGROUND_ROOM,safe=caveRecoverStand(q.x-ix,q.z-iz);
 return {id:CITY_UNDERGROUND_ID,x:ix+(safe?.x??r.spawn[0]),z:iz+(safe?.z??r.spawn[1])};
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
