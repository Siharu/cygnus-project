// Literal overhead chart artwork. All raster detail comes from existing game
// tiles, native foliage, rocks and the authored architecture roof textures.
// No generated imagery, external art, or reference artwork enters this map.
import { RUNS } from '../fences.js';

export const OVERHEAD_ROOF_FILES=Object.freeze({
 station:'office',shed:'fuel',depot:'warehouse',wtower:'fuel',
 wtch:'cottage',booth:'fuel',cottage:'cottage',ruin:'ruin',
 office:'office',warehouse:'warehouse',shop:'shop',
});
export const OVERHEAD_ROOF_PATHS=Object.freeze([...new Set(Object.values(OVERHEAD_ROOF_FILES))].map(k=>'assets/game/architecture/'+k+'/roof.png'));
export const OVERHEAD_NATIVE_KEYS=Object.freeze([
 ...['grass','soil','pave','asphalt'].flatMap(k=>[0,1,2,3].map(i=>'tile_'+k+i)),
 ...['round_canopy_tree','slim_canopy_tree','wide_branching_tree','banyan_tree','young_tree','sapling','dense_bush','low_wide_bush','fern_clump','creeping_groundcover','thorny_shrub','tropical_banana_plant','cattails','tall_wild_grass','broadleaf_plant','fallen_leafy_branch','flowering_bush','marsh_reeds','white_wildflower_patch','yellow_flower_patch'].map(k=>'fol_'+k),
 'rok_01','rok_02','rok_03','rok_04','rok_05','rok_08','rok_09','rok_10','rok_12','rok_14','rok_16','rok_17','rok_18','rok_20','rok_22','rok_23','rok_28','rok_31','rok_33','rok_35','rok_37','rok_38','rok_40','rok_41','rok_42','rok_43','rok_44','rok_45','rok_47',
]);
const NATIVE_SET=new Set(OVERHEAD_NATIVE_KEYS);
const TREE=['fol_banyan_tree','fol_round_canopy_tree','fol_wide_branching_tree','fol_slim_canopy_tree'];
const BUSH=['fol_dense_bush','fol_low_wide_bush','fol_fern_clump'];
const ROCK=['rok_01','rok_02','rok_04','rok_08'];
export const STATION_CHART_FALLBACK=Object.freeze({
 station:{x:-14,z:-14,rx:3.2,rz:3.2,h:24},shed:{x:0,z:-16,rx:3,rz:3,h:7.4},
 depot:{x:-33,z:-8,rx:6,rz:3.2,h:9.2},wtower:{x:9,z:-30,rx:2.4,rz:2.4,h:15.5},
 wtch:{x:-27,z:6,rx:2.2,rz:2.2,h:13.5},booth:{x:-11.5,z:9.9,rx:3,rz:3,h:8.2},
 cottage:{x:15,z:-3,rx:4,rz:3.6,h:9},ruin:{x:31,z:-14,rx:5,rz:4.5,h:10.5},
});
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function rng(seed){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};}
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
function sw(im){return im?.naturalWidth||im?.width||0;}
function sh(im){return im?.naturalHeight||im?.height||0;}
export function canopyCrop(key,w,h){
 if(!key.startsWith('fol_')||!w||!h)return [0,0,w,h];
 const ratio=key.includes('banyan')?.70:key.includes('wide_branch')?.63:key.includes('slim')?.72:key.includes('tree')?.80:key.includes('sapling')?.74:1;
 return [0,0,w,Math.round(h*ratio)];
}
export function createOverheadArt(images={}){
 const roofs={},crowns={},tiles={};let revision=0,settled=0;
 const names=[...new Set(Object.values(OVERHEAD_ROOF_FILES))];
 if(typeof Image!=='undefined')for(const name of names){
   // Explicit, audited local roof whitelist; no arbitrary file lookup.
   const im=new Image();im.onload=()=>{roofs[name]=im;revision++;settled++;};im.onerror=()=>{settled++;};
   im.src=new URL('../../../assets/game/architecture/'+name+'/roof.png',import.meta.url).href;
 }
 function tile(kind){
   if(tiles[kind])return tiles[kind];
   const c=canvas(256,256),g=c.getContext('2d');const R=rng(kind.length*31);
   g.fillStyle={grass:'#3b4935',soil:'#6b5944',pave:'#53574f',asphalt:'#454c4b'}[kind]||'#354038';g.fillRect(0,0,256,256);
   for(let j=0;j<4;j++)for(let i=0;i<4;i++){
     const key='tile_'+kind+Math.floor(R()*4),im=images[key];
     if(sw(im)){g.filter='brightness(1.19) saturate(.93)';g.drawImage(im,i*64,j*64,64,64);g.filter='none';}
   }
   return tiles[kind]=c;
 }
 function crown(key){
   if(crowns[key])return crowns[key];
   const im=NATIVE_SET.has(key)?images[key]:null;if(!sw(im))return null;
   const [sx,sy,w,h]=canopyCrop(key,sw(im),sh(im));
   const c=canvas(Math.max(1,w),Math.max(1,h)),g=c.getContext('2d');
   g.filter='saturate(.85) brightness(1.05)';g.drawImage(im,sx,sy,w,h,0,0,w,h);g.filter='none';
   // Only the foliage crown is visible overhead. Fade the cut margin rather
   // than printing its side-view trunk or an artificial flat crop edge.
   if(h<sh(im)){g.globalCompositeOperation='destination-in';const f=g.createLinearGradient(0,0,0,h);f.addColorStop(0,'#fff');f.addColorStop(.82,'#fff');f.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=f;g.fillRect(0,0,w,h);}
   return crowns[key]=c;
 }
 return {images,roofs,tile,crown,get revision(){return revision;},get ready(){return settled===names.length;},get loadedRoofCount(){return Object.keys(roofs).length;}};
}
const surfaceKind=s=>s==='asphalt'||s==='wet'?'asphalt':s==='paving'||s==='concrete'||s==='board'||s==='wood'?'pave':s==='earth'||s==='sand'?'soil':'grass';
function path(g,pts){g.beginPath();pts.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));}
function smoothPath(g,pts){if(pts.length<2)return;g.beginPath();g.moveTo(...pts[0]);for(let i=1;i<pts.length-1;i++){const a=pts[i],b=pts[i+1];g.quadraticCurveTo(a[0],a[1],(a[0]+b[0])/2,(a[1]+b[1])/2);}g.lineTo(...pts.at(-1));}
function pattern(g,art,kind,size=11.76){
 const p=g.createPattern(art.tile(kind),'repeat');
 if(p?.setTransform&&typeof DOMMatrix!=='undefined')p.setTransform(new DOMMatrix().scale(size/256));return p||'#475241';
}
function drawPath(g,art,pts,road=false){
 smoothPath(g,pts);g.lineJoin='round';g.lineCap='round';
 g.strokeStyle='rgba(16,24,24,.32)';g.lineWidth=road?2.25:1.30;g.stroke();
 g.strokeStyle=pattern(g,art,'soil');g.lineWidth=road?1.94:1.08;g.stroke();
 if(road){g.strokeStyle=pattern(g,art,'asphalt');g.lineWidth=1.55;g.stroke();}
}
// The rope ledge looks out over a large lower valley. Its playable walk
// strip is small, but the visible escarpment is not: draw a long broken
// rock face, aligned with the chart's projected world X axis. This is
// observed relief, not a claim about the island boundary or coastline.
export function overlookEscarpment(center){
 const along=[.866,-.5],out=[-.5,-.866],edge=[],foot=[];
 for(let i=0;i<=38;i++){
   const u=-19+i,jag=1.32*Math.sin(u*.37)+.67*Math.sin(u*1.16+.6)+.37*Math.sin(u*2.1);
   const depth=6.3+2.0*Math.sin(u*.21+1.4)+1.05*Math.cos(u*.7);
   const x=center[0]+along[0]*u+out[0]*(3+jag),y=center[1]+along[1]*u+out[1]*(3+jag);
   edge.push([x,y]);foot.push([x+out[0]*depth,y+out[1]*depth]);
 }
 return {edge,foot,out,along};
}
function paintEscarpment(g,art,center){
 const {edge,foot,out}=overlookEscarpment(center);
 // A broad shadowed lower valley, fading into the survey shroud. This
 // illustrates the observed drop, not a precise coastline or unseen city.
 const far=foot.map((p,i)=>[p[0]+out[0]*(11+2.1*Math.sin(i*.3)),p[1]+out[1]*(11+2.1*Math.sin(i*.3))]);
 g.save();path(g,[...foot,...far.slice().reverse()]);g.closePath();
 const valley=g.createLinearGradient(center[0]+out[0]*7,center[1]+out[1]*7,center[0]+out[0]*23,center[1]+out[1]*23);
 valley.addColorStop(0,'rgba(7,23,28,.63)');valley.addColorStop(.38,'rgba(25,52,51,.45)');valley.addColorStop(1,'rgba(31,55,54,0)');
 g.fillStyle=valley;g.fill();
 // Exposed strata: existing cracked paving/rock texture with soil
 // weathering, then overlapping native stone detail bound to the face.
 g.save();path(g,[...edge,...foot.slice().reverse()]);g.closePath();g.clip();
 const loX=Math.min(...edge.map(p=>p[0]),...foot.map(p=>p[0]))-2,hiX=Math.max(...edge.map(p=>p[0]),...foot.map(p=>p[0]))+2;
 const loY=Math.min(...edge.map(p=>p[1]),...foot.map(p=>p[1]))-2,hiY=Math.max(...edge.map(p=>p[1]),...foot.map(p=>p[1]))+2;
 g.fillStyle=pattern(g,art,'pave',8.6);g.fillRect(loX,loY,hiX-loX,hiY-loY);
 g.globalAlpha=.39;g.fillStyle=pattern(g,art,'soil',10.8);g.fillRect(loX,loY,hiX-loX,hiY-loY);g.globalAlpha=1;
 const shade=g.createLinearGradient(center[0]+out[0]*2,center[1]+out[1]*2,center[0]+out[0]*13,center[1]+out[1]*13);
 shade.addColorStop(0,'rgba(186,180,145,.15)');shade.addColorStop(.4,'rgba(38,52,45,.19)');shade.addColorStop(1,'rgba(5,18,26,.64)');
 g.fillStyle=shade;g.fillRect(loX,loY,hiX-loX,hiY-loY);
 const R=rng(8201);
 for(let i=0;i<edge.length-1;i++){
   const a=edge[i],b=edge[i+1],c=foot[i+1],d=foot[i];
   // Wide overlapping strata, irregular sizes and orientation, on the
   // cliff face itself; no toy row of boulders.
   if(i%2===0){
    for(const t of [.22,.60,.86]){
     const im=art.images[ROCK[Math.floor(R()*ROCK.length)]];if(!sw(im))continue;
     const x=a[0]+(d[0]-a[0])*t+(R()-.5)*1.2,y=a[1]+(d[1]-a[1])*t+(R()-.5)*.8;
     const w=2.0+R()*2.6;
     g.save();g.translate(x,y);g.rotate((R()-.5)*1.7);g.globalAlpha=.57+R()*.25;
     g.drawImage(im,-w/2,-w*.40,w,w*.80);g.restore();
    }
   }
   g.beginPath();g.moveTo(...a);g.lineTo(...b);g.lineTo(...c);g.lineTo(...d);g.closePath();
   g.fillStyle=i%4===0?'rgba(171,159,124,.08)':i%3===0?'rgba(11,24,26,.25)':'rgba(30,42,37,.12)';g.fill();
   if(i%2===0){path(g,[a,[a[0]*.45+d[0]*.55+.12,a[1]*.45+d[1]*.55],d]);g.strokeStyle='rgba(6,16,19,.42)';g.lineWidth=.12;g.stroke();}
 }
 g.restore();
 // Upper lip catches diffuse daylight and moss; lower foot is an irregular
 // shaded contact, rather than a hard line or paved embankment.
 path(g,foot);g.strokeStyle='rgba(6,20,25,.57)';g.lineWidth=.60;g.stroke();
 path(g,edge);g.strokeStyle='rgba(12,25,25,.64)';g.lineWidth=.55;g.stroke();
 path(g,edge);g.strokeStyle='rgba(159,151,115,.64)';g.lineWidth=.21;g.stroke();
 for(let i=1;i<edge.length;i+=3){const p=edge[i];rockAt(g,art,ROCK[i%ROCK.length],p[0]+out[0]*.21,p[1]+out[1]*.21,1.45+(i%5)*.30,333+i);}
 g.restore();
}
function drawWater(g,art,pts,width=.95){
 smoothPath(g,pts);g.lineCap='round';g.strokeStyle='rgba(19,28,24,.66)';g.lineWidth=width+1;g.stroke();
 g.strokeStyle=pattern(g,art,'soil');g.lineWidth=width+.55;g.stroke();
 g.strokeStyle='#314e51';g.lineWidth=width;g.stroke();
 g.strokeStyle='rgba(137,173,163,.22)';g.lineWidth=width*.42;g.stroke();
}
function drawStationFallback(g,art,project){
 // Fixture and legacy API fallback: actual authored station coordinates,
 // no extra structures. Live game uses its original baked ground instead.
 const p=(x,z)=>project(0,x,z,{}),rect=(x0,z0,x1,z1,kind)=>{
   path(g,[p(x0,z0),p(x1,z0),p(x1,z1),p(x0,z1),p(x0,z0)]);g.fillStyle=pattern(g,art,kind);g.fill();
 };
 rect(-49,11,49,22.2,'soil');rect(-49,13.4,49,19.8,'asphalt');
 rect(-22.5,-9.6,-1.5,5.4,'pave');rect(-15,5,-8,13.6,'pave');
 rect(-22.6,22,-19.4,36.5,'soil');rect(30.4,22,33.6,36.5,'soil');
 for(const b of Object.values(STATION_CHART_FALLBACK))rect(b.x-b.rx-1.1,b.z-b.rz-1.1,b.x+b.rx+1.1,b.z+b.rz+1.1,'soil');
 rect(-19,-19,-9,-9,'pave');
}
function roof(g,art,id,b,project){
 const [x,y]=project(0,b.x,b.z,{}),w=b.rx*2*.42,h=b.rz*2*.42;
 g.save();g.translate(x,y);g.rotate(-Math.PI/6);
 const im=art.roofs[OVERHEAD_ROOF_FILES[id]||'cottage'];
 const cast=clamp((b.h||7)*.035,.23,.76);
 g.fillStyle='rgba(10,16,15,.24)';g.fillRect(-w*.5+cast*.7,-h*.5+cast,w+.31,h+.34);
 g.fillStyle='rgba(10,16,15,.45)';g.fillRect(-w*.5+.16,-h*.5+.22,w+0.19,h+0.20);
 if(id==='wtower'){
   const r=Math.max(w,h)*.58;g.fillStyle='#343b38';g.beginPath();g.ellipse(.13,.20,r+.1,r+.12,0,0,Math.PI*2);g.fill();
   g.save();g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.clip();
   g.fillStyle='#81847a';g.fillRect(-r,-r,2*r,2*r);
   if(im)g.drawImage(im,-r,-r,2*r,2*r);g.restore();
   g.strokeStyle='#9b9b83';g.lineWidth=.09;g.beginPath();g.arc(0,0,r-.04,0,Math.PI*2);g.stroke();
   g.fillStyle='#565a51';g.fillRect(-r*.31,-r*.28,r*.62,r*.56);g.strokeStyle='#282f2e';g.strokeRect(-r*.31,-r*.28,r*.62,r*.56);
 }else{
   g.fillStyle='#55594f';g.fillRect(-w/2-.06,-h/2-.06,w+.12,h+.12);
   if(im)g.drawImage(im,-w/2,-h/2,w,h);else{g.fillStyle=pattern(g,art,'pave');g.fillRect(-w/2,-h/2,w,h);}
   g.strokeStyle='#303732';g.lineWidth=.08;g.strokeRect(-w/2,-h/2,w,h);
   if(id==='station'){
     // The tall station mast is viewed down its axis: equipment base,
     // four struts and a small red beacon, never an upright silhouette.
     g.strokeStyle='#343a39';g.lineWidth=.085;g.strokeRect(-.49,-.49,.98,.98);
     path(g,[[-.49,-.49],[.49,.49],[-.49,.49],[.49,-.49]]);g.stroke();
     g.fillStyle='#a59c72';g.fillRect(-.13,-.13,.26,.26);g.fillStyle='#b46c42';g.fillRect(-.067,-.067,.134,.134);
   }
 }
 g.restore();
}
function drawFence(g,project){
 for(const [x0,z0,x1,z1] of RUNS){
   const a=project(0,x0,z0,{}),b=project(0,x1,z1,{}),l=Math.hypot(b[0]-a[0],b[1]-a[1]);
   path(g,[[a[0]+.13,a[1]+.17],[b[0]+.13,b[1]+.17]]);g.strokeStyle='rgba(8,14,14,.52)';g.lineWidth=.18;g.stroke();
   path(g,[a,b]);g.strokeStyle='#706b54';g.lineWidth=.095;g.stroke();
   for(let i=0;i<=l;i+=.67){const t=i/l;g.fillStyle='#958774';g.fillRect(a[0]+(b[0]-a[0])*t-.06,a[1]+(b[1]-a[1])*t-.06,.12,.12);}
 }
}
function crownAt(g,art,key,x,y,w,seed=0){
 const im=art.crown(key);if(!im)return;
 const R=rng(seed),tree=key.includes('tree')||key.includes('banyan')||key.includes('sapling');
 const depth=w*(tree?.73+.18*R():.63+.28*R());
 g.save();g.translate(x,y);g.rotate(R()*Math.PI*2);
 g.fillStyle=tree?'rgba(4,12,12,.37)':'rgba(9,17,13,.30)';
 g.beginPath();g.ellipse(.19,.25,w*.49,depth*.48,0,0,Math.PI*2);g.fill();
 g.fillStyle='rgba(7,15,13,.14)';g.beginPath();g.ellipse(.32,.37,w*.54,depth*.52,0,0,Math.PI*2);g.fill();
 // Rotate an existing leaf crown, not a full side-view tree sprite. Different
 // actual tree assets provide genuine varied foliage; no artificial trunks.
 g.drawImage(im,-w/2,-depth/2,w,depth);
 g.restore();
}
function rockAt(g,art,key,x,y,w,seed){
 const im=NATIVE_SET.has(key)?art.images[key]:null;if(!sw(im))return;
 const R=rng(seed);g.save();g.translate(x,y);g.rotate(R()*Math.PI*2);
 g.fillStyle='rgba(6,14,14,.47)';g.beginPath();g.ellipse(.1,.16,w*.5,w*.39,0,0,Math.PI*2);g.fill();
 g.filter='saturate(.70) brightness(.91)';g.drawImage(im,-w/2,-w*.37,w,w*.74);g.restore();
}
function lamp(g,x,y,r,color,weight){
 const hex=(color>>16&255)+','+(color>>8&255)+','+(color&255);
 const grad=g.createRadialGradient(x,y,0,x,y,r);grad.addColorStop(0,'rgba('+hex+','+Math.min(.48,.28*weight)+')');grad.addColorStop(.23,'rgba('+hex+','+Math.min(.25,.17*weight)+')');grad.addColorStop(1,'rgba('+hex+',0)');
 g.fillStyle=grad;g.fillRect(x-r,y-r,2*r,2*r);
}
function fallbackObjects(){
 const out=[],R=rng(442);
 for(let i=0;i<2200&&out.length<240;i++){const x=-63+126*R(),z=-63+126*R();if(Math.abs(z-16.5)<4.1||Math.abs(x+21)<3&&z>20||Math.hypot(x+10,z+8)<27||Object.values(STATION_CHART_FALLBACK).some(b=>Math.abs(x-b.x)<b.rx+3&&Math.abs(z-b.z)<b.rz+3))continue;
   const tree=R()<.65;out.push({key:(tree?TREE:BUSH)[Math.floor(R()*(tree?TREE:BUSH).length)],x,z,w:tree?8+R()*6:2+R()*3,h:tree?12:4});
 }return out;
}
function paintActualRegion(g,art,info,map,project,bounds){
 if(!info?.bounds||typeof info.surfaceAt!=='function')return;
 const b=info.bounds,N=42;
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
   const x0=b.x0+(b.x1-b.x0)*i/N,x1=b.x0+(b.x1-b.x0)*(i+1)/N;
   const z0=b.z0+(b.z1-b.z0)*j/N,z1=b.z0+(b.z1-b.z0)*(j+1)/N;
   const kind=surfaceKind(info.surfaceAt((x0+x1)/2,(z0+z1)/2));
   if(kind==='grass')continue;
   path(g,[[x0,z0],[x1,z0],[x1,z1],[x0,z1]].map(p=>project(map,...p,bounds)));g.closePath();
   g.fillStyle=pattern(g,art,kind);g.fill();
 }
}
export function buildOverheadLayer({art,station,regions,project,bounds,extent,knownRoutes,river,riverPoints,nearRoute,regionOf,overlook=null,knownCover=()=>1}){
 const {x0,y0,x1,y1}=extent,ppu=8,W=(x1-x0)*ppu,H=(y1-y0)*ppu;
 const land=canvas(W,H),g=land.getContext('2d'),lights=canvas(W,H),lg=lights.getContext('2d');
 for(const ctx of [g,lg]){ctx.scale(ppu,ppu);ctx.translate(-x0,-y0);ctx.imageSmoothingEnabled=true;}
 g.fillStyle=pattern(g,art,'grass');g.fillRect(x0,y0,x1-x0,y1-y0);
 // Existing texture variants plus quiet natural variation in the forest floor.
 const R=rng(31577);
 for(let i=0;i<460;i++){
   const x=x0+(x1-x0)*R(),y=y0+(y1-y0)*R(),rx=1.5+R()*6,ry=1.1+R()*4;
   if(R()<.36){g.save();g.beginPath();g.ellipse(x,y,rx,ry,R()*6,0,Math.PI*2);g.clip();g.globalAlpha=.14+R()*.17;g.fillStyle=pattern(g,art,'soil');g.fillRect(x-rx*1.4,y-ry*1.4,rx*2.8,ry*2.8);g.restore();}
 }
 // A true textured route bed, not a white diagram over the environment.
 for(const r of knownRoutes)drawPath(g,art,r.pts,r.kind==='road'||r.kind==='road2');
 for(const [m,info] of regions)paintActualRegion(g,art,info,m,project,bounds);
 if(river){
  drawWater(g,art,riverPoints);
  // The three charted Silvan crossings retain their actual known positions.
  for(const t of [.24,.50,.76]){
   const k=Math.max(1,Math.min(riverPoints.length-2,Math.round(t*(riverPoints.length-1))));
   const p=riverPoints[k],a=riverPoints[k-1],b=riverPoints[k+1],angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
   g.save();g.translate(...p);g.rotate(angle);
   g.fillStyle='rgba(7,13,13,.62)';g.fillRect(-.41,-1.12,.98,2.32);
   g.fillStyle='#786448';g.fillRect(-.34,-1.08,.68,2.16);
   for(let yy=-1.0;yy<1.08;yy+=.18){g.fillStyle=yy%2>.1?'#98815b':'#8b7451';g.fillRect(-.30,yy,.60,.14);}
   g.strokeStyle='#4b402f';g.lineWidth=.075;g.strokeRect(-.34,-1.08,.68,2.16);g.restore();
  }
 }
 // A known vista depicts a substantial broken escarpment and lower valley.
 if(overlook)paintEscarpment(g,art,overlook);
 // Exact baked ground map with the chart's existing world->north-up transform.
 if(station?.ground&&station.half){
   const h=station.half;
   g.save();g.transform(.866*.42,-.5*.42,.5*.42,.866*.42,0,0);g.filter='brightness(1.16) saturate(.96)';g.drawImage(station.ground,-h,-h,2*h,2*h);g.restore();
 }else drawStationFallback(g,art,project);
 // Ambient forest colour is carried by the native tiles; no global dark/green filter.
 drawFence(g,project);
 // Known station buildings retain their exact authored footprints.
 for(const [id,b] of Object.entries(station?.buildings||STATION_CHART_FALLBACK))roof(g,art,id,b,project);
 const props=[],lamps=[];
 for(const s of station?.objects||fallbackObjects()){
   const [x,y]=project(0,s.x,s.z,bounds);const size=(s.w||s.h*.7||2)*.42;
   props.push({key:s.key,x,y,w:size});
 }
 for(const l of station?.lamps||[{x:-11,z:-15,c:0xffb868,I:2.4,R:13},{x:-33,z:-3,c:0xffb060,I:1.5,R:12},{x:16.4,z:1.6,c:0xffc070,I:1.6,R:12}]){
  const [x,y]=project(0,l.x,l.z,bounds);lamps.push({x,y,r:(l.R||12)*.42*.64,color:l.c||0xffb868,weight:l.I||1});
 }
 for(const [m,info] of regions){
   if(!info?.bounds)continue;
   const b=info.bounds,p0=project(m,b.x0,b.z0,bounds),px=project(m,b.x0+1,b.z0,bounds),pz=project(m,b.x0,b.z0+1,bounds);
   const s=(Math.hypot(px[0]-p0[0],px[1]-p0[1])+Math.hypot(pz[0]-p0[0],pz[1]-p0[1]))/2;
   for(const o of info.objects||[]){const [x,y]=project(m,o.x,o.z,bounds);props.push({key:o.key,x,y,w:clamp((o.w||o.h*.7||2)*s,.25,4.2)});}
   for(const l of info.lamps||[]){const [x,y]=project(m,l.x,l.z,bounds);lamps.push({x,y,r:clamp((l.R||12)*s*.7,1.2,4),color:l.c||0xffb868,weight:l.I||1});}
 }
 // Unloaded charted forest receives only a schematic native canopy bed.
 // It never invents buildings or exact props beyond available world data.
 const regionBounds=regions.filter(([,o])=>o?.bounds).map(([m,o])=>{const b=o.bounds,p=[[b.x0,b.z0],[b.x1,b.z0],[b.x1,b.z1],[b.x0,b.z1]].map(q=>project(m,...q,bounds));return [Math.min(...p.map(q=>q[0])),Math.min(...p.map(q=>q[1])),Math.max(...p.map(q=>q[0])),Math.max(...p.map(q=>q[1]))];});
 const seeded=rng(8331);
 for(let i=0;i<10500;i++){
   const x=x0+(x1-x0)*seeded(),y=y0+(y1-y0)*seeded();
   if(knownCover(x,y)<.025)continue;
   // Station has actual object positions; do not sprinkle fake ones on its footprint.
   const wx=(x*.866-y*.5)/.42,wz=(x*.5+y*.866)/.42;
   if(Math.abs(wx)<68&&Math.abs(wz)<68)continue;
   if(regionBounds.some(b=>x>=b[0]&&x<=b[2]&&y>=b[1]&&y<=b[3]))continue;
   const rg=regionOf(x,y);
   if(rg.meadow>.4||rg.city>.25||rg.over>.22||seeded()>.39)continue;
   const tree=seeded()<.72,key=(tree?TREE:BUSH)[Math.floor(seeded()*(tree?TREE:BUSH).length)],w=tree?1.8+seeded()*2.5:.6+seeded()*1.1;
   if(nearRoute(x,y,1.20+w*.48))continue;
   props.push({key,x,y,w});
 }
 // Ground props first, crowns afterwards so canopy overlap creates depth.
 props.filter(p=>p.key.startsWith('rok_')).forEach((p,i)=>rockAt(g,art,p.key,p.x,p.y,clamp(p.w,.28,4.6),i+517));
 props.filter(p=>p.key.startsWith('fol_')).sort((a,b)=>a.w-b.w).forEach((p,i)=>crownAt(g,art,p.key,p.x,p.y,clamp(p.w,.28,7.5),i+477));
 // Cached localized real lamp pools (rendered with TOD-scaled opacity).
 for(const l of lamps)lamp(lg,l.x,l.y,l.r,l.color,l.weight);
 return {land,lights,stats:{objects:props.length,stationObjects:station?.objects?.length||0,stationGround:!!station?.ground,lamps:lamps.length,actualRegions:regions.length}};
}
