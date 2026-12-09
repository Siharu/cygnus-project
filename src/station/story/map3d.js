// ===== FIELD CHART — painted on its own 2D canvas, drawn only while the map is open.
// Contoured ground, the game's own sprites, a knowledge fog and the live weather.
// WHAT is shown comes from chart_model.js (story state); the weather look comes from the game's WX (weather.js).
// One conversion: chart = REGION[map].at + (world position inside that map) scaled. Nothing else offsets positions.
import { PLACES as STORY_PLACES } from './content.js';
import { chartModel, weatherLook } from './chart_model.js';

export const REGION = { // where each playable section sits on the chart (chart units: +x east, -y north on screen)
  0: { at: [0, 0], c: [0, 0], half: [42, 36] },
  4: { at: [-9, 17], c: null, half: [14, 14] },
  1: { at: [-16, 40], c: null, half: [20, 20] },
  5: { at: [-26, 59], c: null, half: [13, 13] },
  3: { at: [24, 19], c: null, half: [8, 8] },
  2: { at: [38, 44], c: null, half: [22, 22] },
  6: { at: [6, 22], c: null, half: [11, 11] },
};
const S = .42, R = Math.SQRT1_2;
// world X/Z -> north-up chart axes (the field compass's north is world (.866,-.5))
export function project(map, x, z, bounds) {
  const g = REGION[map];
  if (map === 0) { const e = x * .866 + z * .5, n = x * .5 - z * .866; return [e * S, -n * S]; }
  const b = bounds[map]; if (!b) return [g.at[0], g.at[1]];
  const u = (x - (b.x0 + b.x1) / 2) / ((b.x1 - b.x0) / 2), v = (z - (b.z0 + b.z1) / 2) / ((b.z1 - b.z0) / 2);
  const e = u * .866 + v * .5, n = u * .5 - v * .866;
  return [g.at[0] + e * g.half[0] * R, g.at[1] - n * g.half[1] * R];
}
const P0=(x,z)=>project(0,x,z);

// sprite widths in the chart (px); the game art is shrunk to these once, then tinted into the night grade
const SPRITE_W = {
  bld_relay_station: 100, bld_residential_cottage: 150, bld_watchtower: 109, bld_water_tower: 95, bld_ruined_building: 150, bld_utility_shed: 120, bld_maintenance_depot: 150, bld_checkpoint_booth: 110,
  fol_round_canopy_tree: 89, fol_slim_canopy_tree: 59, fol_wide_branching_tree: 104, fol_young_tree: 65, fol_banyan_tree: 120, fol_dense_bush: 60, fol_low_wide_bush: 60, fol_fern_clump: 54,
  fol_tall_wild_grass: 54, fol_white_wildflower_patch: 54, fol_yellow_flower_patch: 54, fol_cattails: 50,
  rok_01: 130, rok_02: 130, rok_03: 129, rok_05: 130, rok_10: 130, rok_22: 110, rok_40: 110, rok_44: 110, rok_08: 120, rok_14: 120,
};
export const COLORS = { reported: '#8f9a9c', scouted: '#8fb3c4', visited: '#d8cfae', verified: '#e3a84e' };
const COL = { R: COLORS.reported, S: COLORS.scouted, V: COLORS.visited, X: COLORS.verified };

const mul=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const sm=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
const h2=(x,y)=>{let h=Math.imul(x|0,374761393)+Math.imul(y|0,668265263);h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296};
const vn=(x,y,per)=>{const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi,u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf);const w=per?(a=>((a%per)+per)%per):(a=>a);
 const a=h2(w(xi),w(yi)),b=h2(w(xi+1),w(yi)),c=h2(w(xi),w(yi+1)),d=h2(w(xi+1),w(yi+1));return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v};
const fbm=(x,y)=>vn(x,y)*.6+vn(x*2.1+7,y*2.1+3)*.3+vn(x*4.3+1,y*4.3+9)*.1;
const RING={c:[8,14],r:[68,58]}, ringR=(x,y)=>Math.hypot((x-RING.c[0])/RING.r[0],(y-RING.c[1])/RING.r[1]);
const SHEET={cx:0,cy:0,hx:15,hy:13};
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
// world extent & cartographic sector grid
const X0=-96,X1=112,Y0=-70,Y1=100, WW=X1-X0, WH=Y1-Y0;
function gridRef(x,y){
 const col=String.fromCharCode(65+Math.max(0,Math.min(6,Math.floor((x-X0)/30))));
 const row=String(1+Math.max(0,Math.min(5,Math.floor((y-Y0)/28)))).padStart(2,'0');
 return col+'-'+row;
}
// ---------- routes ----------
const ROUTES={
 sheetRoad:{pts:[P0(-36,16.5),P0(36,16.5)],need:null,kind:'road'},
 trail:{pts:[P0(-21,18),P0(-21,36),REGION[4].at,REGION[1].at],need:'trail',kind:'dash'},
 ovRoad:{pts:[P0(32,22),P0(32,36),REGION[3].at],need:'road',kind:'road2'},
 cityRoute:{pts:[REGION[3].at,[30,32],REGION[2].at],need:'city',kind:'city'},
 wetRoute:{pts:[REGION[1].at,[-21,50],REGION[5].at],need:'wet',kind:'dash'},
 embRoute:{pts:[P0(-11,15),[-1,16],REGION[6].at],need:'embank',kind:'dash'}};

export function createMap({ images, bounds, weather, tod = null }) {
const WXIN=weather||{}, TODIN=tod||null;
const el=document.createElement('div');el.id='chart';
const cv=document.createElement('canvas');el.appendChild(cv);const ctx=cv.getContext('2d');
const view={x:0,y:10,z:8},layers={old:true,field:true},on={select:null,pin:null};
let IM=null,ground=null,fogC=null,sprites=[],marks=[],placed=[],CUR=null,sel=null,hover=null,W=0,H=0,dpr=1,lastT=0,groundKey='';
let layerOld=true,layerField=true,LOOK=weatherLook(WXIN,TODIN),cloud=null,grain=null;const drops=[],found={over:false,city:false,wet:false,emb:false,river:false};
const PLACES={};for(const[id,p]of Object.entries(STORY_PLACES))PLACES[id]={n:p.n,p:p.x!==undefined?P0(p.x,p.z):REGION[p.map].at,onOldMap:p.onOldMap};

// ---------- art ----------
function tint(img,w,col){const c=document.createElement('canvas');c.width=w;c.height=Math.max(1,Math.round(w*img.height/img.width));const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(img,0,0,c.width,c.height);x.globalCompositeOperation='source-atop';x.fillStyle=`rgba(${col})`;x.fillRect(0,0,c.width,c.height);return c}
function loadArt(){IM={};for(const k in SPRITE_W)IM[k]=tint(images[k],SPRITE_W[k],k.startsWith('bld')?'24,40,52,.14':k.startsWith('rok')?'40,62,80,.34':'24,48,56,.30')}
// ---------- static world ----------
function segDist(p,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1)));return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy)}
function nearRoute(p,w){for(const r of Object.values(ROUTES))for(let i=0;i<r.pts.length-1;i++)if(segDist(p,r.pts[i],r.pts[i+1])<w)return true;return false}
function regionOf(x,y){ // ground character at a world point; unvisited areas only show once reached
 return{sheet:1-sm(.9,1.1,Math.max(Math.abs(x-SHEET.cx)/SHEET.hx,Math.abs(y-SHEET.cy)/SHEET.hy)),meadow:1-sm(.7,1,dist([x,y],REGION[4].at)/11),silvan:1-sm(.75,1,dist([x,y],REGION[1].at)/18),
  wet:found.wet?1-sm(.7,1,dist([x,y],REGION[5].at)/10):0,emb:found.emb?1-sm(.7,1,dist([x,y],REGION[6].at)/9):0,
  over:found.over?1-sm(.7,1,dist([x,y],REGION[3].at)/8):0,city:found.city?1-sm(.7,1,dist([x,y],REGION[2].at)/13):0}}
function buildGround(){
 const PPU=8,w=WW*PPU,h=WH*PPU;ground=document.createElement('canvas');ground.width=w;ground.height=h;const g=ground.getContext('2d'),img=g.createImageData(w,h),d=img.data,elArr=new Float32Array(w*h),band=new Int16Array(w*h);
 for(let py=0;py<h;py++)for(let px=0;px<w;px++){const x=X0+px/PPU,y=Y0+py/PPU,r=ringR(x,y);
  let el=fbm(x*.045+11,y*.045+3)*.55+Math.exp(-(((r-1)/.2)**2))*.92+Math.max(0,r-1)*.42;
  const rg=regionOf(x,y);
  el*=1-.82*Math.max(rg.sheet,rg.meadow,rg.wet*.6,rg.emb*.65,rg.over*.25,rg.city,rg.silvan*.5);
  if(found.river){const ry=REGION[1].at[1]+Math.sin(((x-(REGION[1].at[0]-18))/36)*5)*2.2+1.6;const rd=Math.hypot((y-ry)*1.1,Math.max(0,Math.abs(x-REGION[1].at[0])-18));el-=Math.max(0,(1-rd/3.5)*.14)}
  if(found.city&&x>28&&y>52){const seaD=sm(52,68,y)*sm(26,44,x);el-=seaD*.25}
  elArr[py*w+px]=el;band[py*w+px]=Math.floor(el*15)}
 const mix=(c1,c2,t)=>[c1[0]+(c2[0]-c1[0])*t,c1[1]+(c2[1]-c1[1])*t,c1[2]+(c2[2]-c1[2])*t];
 for(let py=0;py<h;py++)for(let px=0;px<w;px++){const i=py*w+px,x=X0+px/PPU,y=Y0+py/PPU,b=band[i],rg=regionOf(x,y);
  const gx=(px>0&&px<w-1)?(elArr[i-1]-elArr[i+1])*19:0,gy=(py>0&&py<h-1)?(elArr[i-w]-elArr[i+w])*19:0;
  const hs=Math.max(-.22,Math.min(.24,(gx+gy)*.55)); // NW directional hillshade
  let c=mix([50,62,48],[98,105,96],Math.min(1,Math.max(0,b/13)));
  const nz=(vn(x*.9,y*.9)-.5)*9;c=[c[0]+nz+hs*42,c[1]+nz+hs*44,c[2]+nz*.8+hs*38];
  c=mix(c,[114,106,82],rg.sheet*.85);c=mix(c,[90,108,64],rg.meadow*.75);c=mix(c,[38,64,54],rg.silvan*.62);
  c=mix(c,[58,76,90],rg.wet*.72);c=mix(c,[118,112,84],rg.emb*.74);
  c=mix(c,[94,100,104],rg.over*.8);c=mix(c,[72,68,82],rg.city*.76);
  if(found.city){const bay=sm(54,60,y+Math.sin(x*.12)*2.4)*sm(26,34,x);if(bay>.02)c=mix(c,[28,50,68],bay*.88)}
  const e=(px<w-1&&band[i+1]!==b)||(py<h-1&&band[i+w]!==b);
  if(e){const idx=b%4===0;c=mix(c,idx?[205,216,198]:[160,176,160],idx?.34:.15)}
  d[i*4]=Math.max(0,Math.min(255,c[0]));d[i*4+1]=Math.max(0,Math.min(255,c[1]));d[i*4+2]=Math.max(0,Math.min(255,c[2]));d[i*4+3]=255}
 g.putImageData(img,0,0);
 // Station courtyard paved slab outline right onto ground canvas
 const poly=[P0(-22.5,-9.6),P0(-1.5,-9.6),P0(-1.5,5.4),P0(-22.5,5.4)].map(([px2,py2])=>[(px2-X0)*PPU,(py2-Y0)*PPU]);
 g.fillStyle='rgba(128,122,102,.32)';g.beginPath();poly.forEach(([qx,qy],k)=>k?g.lineTo(qx,qy):g.moveTo(qx,qy));g.closePath();g.fill();
 g.strokeStyle='rgba(205,196,165,.28)';g.lineWidth=1.4;g.stroke();
}
function buildSprites(){
 const R=mul(0x51A7),pick=a=>a[R()*a.length|0];sprites=[];
 const add=(k,x,y,hh,o={})=>{const im=IM[k];sprites.push({k,x,y,h:hh,w:hh*im.width/im.height,...o})};
 // mountain ring (the old sheet's wilderness wall)
 const rocks=['rok_01','rok_02','rok_03','rok_05','rok_10','rok_08','rok_14'];
 for(let i=0;i<120;i++){const a=i/120*6.283+(R()-.5)*.06,rr=1+(R()-.5)*.13,x=RING.c[0]+Math.cos(a)*RING.r[0]*rr,y=RING.c[1]+Math.sin(a)*RING.r[1]*rr;
  add(pick(rocks),x,y,5+R()*8,{ring:1,sh:1})}
 for(let i=0;i<46;i++){const a=R()*6.283,rr=1.12+R()*.2;add(pick(rocks),RING.c[0]+Math.cos(a)*RING.r[0]*rr,RING.c[1]+Math.sin(a)*RING.r[1]*rr,4+R()*6,{ring:1,sh:1})}
 // forest
 const trees=['fol_round_canopy_tree','fol_slim_canopy_tree','fol_wide_branching_tree','fol_young_tree'];
 let tries=0,n=0;
 while(n<760&&tries<20000){tries++;const x=X0+6+R()*(WW-12),y=Y0+6+R()*(WH-12),r=ringR(x,y);if(r>1.34)continue;
  const dens=fbm(x*.07+30,y*.07+9);if(R()>(r>1.04?.12:.2+dens*.95))continue;
  const rg=regionOf(x,y);if(rg.sheet>.05||rg.over>.05||rg.city>.04||rg.meadow>.35||nearRoute([x,y],2.6))continue;
  if(r>.9&&r<1.06&&R()<.7)continue;
  const sil=rg.silvan>.15;add(sil&&R()<.15?'fol_banyan_tree':pick(trees),x,y,sil?5.5+R()*3.4:4.6+R()*3,{tree:1,sway:R()*6.28,sil});n++;
  if(R()<.3)add(pick(['fol_dense_bush','fol_low_wide_bush','fol_fern_clump']),x+(R()-.5)*3,y+(R()-.5)*3,1.2+R()*.8,{small:1})}
 // meadow
 for(let i=0;i<70;i++){const a=R()*6.283,rr=Math.sqrt(R())*11,x=REGION[4].at[0]+Math.cos(a)*rr,y=REGION[4].at[1]+Math.sin(a)*rr;if(nearRoute([x,y],1.2))continue;
  add(pick(['fol_tall_wild_grass','fol_white_wildflower_patch','fol_yellow_flower_patch']),x,y,1+R()*.8,{small:1,meadow:1})}
 for(let i=0;i<4;i++)add(pick(trees),REGION[4].at[0]+(R()-.5)*20,REGION[4].at[1]+(R()-.5)*20,4.6+R()*2,{tree:1,sway:R()*6.28});
 // overlook: broken ground + a few cliff rocks
 for(let i=0;i<9;i++){const a=R()*6.283,rr=5+R()*3.5;add(pick(rocks),REGION[3].at[0]+Math.cos(a)*rr,REGION[3].at[1]+Math.sin(a)*rr,2.4+R()*3.2,{sh:1,over:1})}
 // river reeds in Silvan
 for(let i=0;i<16;i++){const t=i/15,x=REGION[1].at[0]-17+t*34,y=REGION[1].at[1]+Math.sin(t*5)*2.2+1.6;add('fol_cattails',x+R()-.5,y+(R()-.5)*1.2,1.1,{small:1,sil:1,river:1})}
 // THE STATION (exact BLD coordinates matching src/station/main.js)
 const st=P0(-14,-14);
 add('bld_relay_station',st[0],st[1]+3,21,{id:'station',glow:'red'});
 add('bld_utility_shed',...P0(0,-16),6.4);
 add('bld_maintenance_depot',...P0(-33,-8),8.6);
 add('bld_water_tower',...P0(9,-30),12.5);
 add('bld_watchtower',...P0(-27,6),10.5);
 add('bld_checkpoint_booth',...P0(-11.5,9.9),5.2);
 add('bld_residential_cottage',...P0(15,-3),7.4,{id:'cottage',glow:'warm'});
 add('bld_ruined_building',...P0(31,-14),8.2);
 // barriers
 for(const id of['block_w','block_e']){const p=PLACES[id].p;for(let i=0;i<5;i++)add(pick(rocks),p[0]+(R()-.5)*3.2,p[1]+(R()-.5)*3.2,2.6+R()*2.2,{sh:1,barrier:id})}
 // city (only revealed at stage 2): ruined blocks
 const cp=REGION[2].at;
 for(let gx=-10;gx<=10;gx+=5)for(let gy=-8;gy<=8;gy+=4.6){if(R()<.22)continue;add(R()<.8?'bld_ruined_building':'bld_utility_shed',cp[0]+gx+(R()-.5)*2,cp[1]+gy+(R()-.5)*1.4,5.2+R()*3.6,{city:1,tall:R()<.2})}
 add('bld_water_tower',cp[0]+8,cp[1]-12,11,{city:1});
 // unfound ground still reads as wilderness until discovered
 const V=mul(0x7EE5);
 for(const[key,id,rad,count]of[['hideCity',2,14,90],['hideOver',3,9,34]])for(let i=0;i<count;i++){const a=V()*6.283,rr=Math.sqrt(V())*rad,x=REGION[id].at[0]+Math.cos(a)*rr,y=REGION[id].at[1]+Math.sin(a)*rr;
  if(nearRoute([x,y],1.4))continue;add(trees[V()*trees.length|0],x,y,4.6+V()*3,{tree:1,sway:V()*6.28,[key]:1})}
 sprites.sort((a,b)=>a.y-b.y)}
// ---------- fog of knowledge (low res, upscaled smooth) ----------
function buildFog(){
 const PPU=2,w=WW*PPU|0,h=WH*PPU|0;fogC=document.createElement('canvas');fogC.width=w;fogC.height=h;const g=fogC.getContext('2d'),img=g.createImageData(w,h),d=img.data,holes=CUR.fog.map(([id,r])=>{const o=CUR.off[id]||[0,0],p=PLACES[id].p;return[[p[0]+o[0],p[1]+o[1]],r]});
 if(found.wet)holes.push([REGION[5].at,14]);if(found.emb)holes.push([REGION[6].at,13]);
 for(let py=0;py<h;py++)for(let px=0;px<w;px++){const x=X0+px/PPU,y=Y0+py/PPU,r=ringR(x,y);
  let a=.40+.50*sm(.92,1.3,r);let hole=0;for(const[p,rr]of holes)hole=Math.max(hole,1-sm(rr*.55,rr,Math.hypot(x-p[0],y-p[1])));
  a=a*(1-hole*.92);const i=(py*w+px)*4;d[i]=7;d[i+1]=12;d[i+2]=15;d[i+3]=a*255}
 g.putImageData(img,0,0)}
// ---------- drawing ----------
const tf=(x,y)=>[(x-view.x)*view.z+W/2,(y-view.y)*view.z+H/2];
function path(pts){ctx.beginPath();pts.forEach((p,i)=>{const q=tf(p[0],p[1]);i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1])})}
function smooth(pts){ // catmull-ish via quadratic midpoints
 ctx.beginPath();let q=pts.map(p=>tf(p[0],p[1]));ctx.moveTo(q[0][0],q[0][1]);for(let i=1;i<q.length-1;i++){const mx=(q[i][0]+q[i+1][0])/2,my=(q[i][1]+q[i+1][1])/2;ctx.quadraticCurveTo(q[i][0],q[i][1],mx,my)}ctx.lineTo(q[q.length-1][0],q[q.length-1][1])}
function drawGrid(){
 const dl=LOOK.daylight||0;
 ctx.save();
 ctx.strokeStyle=`rgba(216,207,174,${dl>.5?.14:.09})`;ctx.lineWidth=1;ctx.setLineDash([4,8]);
 for(let c=0;c<=7;c++){const x=X0+c*30,sx=tf(x,Y0)[0];if(sx<-20||sx>W+20)continue;ctx.beginPath();ctx.moveTo(sx,0);ctx.lineTo(sx,H);ctx.stroke()}
 for(let r=0;r<=6;r++){const y=Y0+r*28,sy=tf(X0,y)[1];if(sy<-20||sy>H+20)continue;ctx.beginPath();ctx.moveTo(0,sy);ctx.lineTo(W,sy);ctx.stroke()}
 ctx.setLineDash([]);
 if(view.z>=5.5){
  ctx.font='700 10px Silk,monospace';ctx.fillStyle=`rgba(216,207,174,${dl>.5?.52:.36})`;
  ctx.textAlign='center';
  for(let c=0;c<7;c++){const x=X0+c*30+15,sx=tf(x,0)[0];if(sx>40&&sx<W-40)ctx.fillText(String.fromCharCode(65+c),sx,64)}
  ctx.textAlign='left';
  for(let r=0;r<6;r++){const y=Y0+r*28+14,sy=tf(0,y)[1];if(sy>80&&sy<H-90)ctx.fillText(String(r+1).padStart(2,'0'),12,sy)}
 }
 ctx.restore();
}
function drawRoutes(t){
 for(const[k,r]of Object.entries(ROUTES)){
  const RT=k==='wetRoute'?{show:found.wet,known:found.wet}:k==='embRoute'?{show:found.emb,known:found.emb}:CUR.routes[k];
  if(!RT||!RT.show)continue;
  const known=RT.known;
  ctx.lineCap='round';ctx.lineJoin='round';
  if(r.kind==='road'||r.kind==='road2'){smooth(r.pts);ctx.strokeStyle='rgba(30,26,18,.55)';ctx.lineWidth=1.9*view.z;ctx.stroke();ctx.strokeStyle='#a89c78';ctx.lineWidth=1.25*view.z;ctx.stroke();ctx.strokeStyle='rgba(235,224,190,.5)';ctx.lineWidth=.35*view.z;ctx.setLineDash([2.2*view.z,1.6*view.z]);ctx.stroke();ctx.setLineDash([])}
  else{smooth(r.pts);ctx.strokeStyle=r.kind==='city'?(known?'#e3a84e':'#8fb3c4'):'#c8bc98';ctx.lineWidth=Math.max(1.5,.28*view.z);if(!known||r.kind==='dash')ctx.setLineDash([.9*view.z,.7*view.z]);if(r.kind==='city'&&known){ctx.shadowColor='#e3a84e';ctx.shadowBlur=10}ctx.stroke();ctx.setLineDash([]);ctx.shadowBlur=0}}}
function drawSprite(s,t){const im=IM[s.k],[sx,sy]=tf(s.x,s.y),hp=s.h*view.z,wp=s.w*view.z;
 if(sx<-wp||sx>W+wp||sy<-20||sy>H+hp+20)return;
 let a=1;if(s.city&&CUR.city!=='ruins')return;
  if(s.over&&!found.over)return;if(s.hideCity&&found.city)return;if(s.hideOver&&found.over)return;
 if(s.river&&!CUR.river)return;
 if(s.tall)a=.95;
 // soft ground shadow
 if(s.tree||s.sh||s.id||s.city){ctx.fillStyle='rgba(6,10,12,.35)';ctx.beginPath();ctx.ellipse(sx+wp*.05,sy,wp*.36,Math.max(2,hp*.07),0,0,6.283);ctx.fill()}
 ctx.globalAlpha=a;let dx=0;if(s.tree)dx=Math.sin(t*.0009+s.sway)*wp*.012;ctx.drawImage(im,sx-wp/2+dx,sy-hp,wp,hp);ctx.globalAlpha=1}
function drawGlows(t){
 const k=Math.max(.25,1-(LOOK.daylight||0)*.65);
 const st=P0(-14,-14),[sx,sy]=tf(st[0],st[1]+3),p=.55+.45*Math.sin(t*.0032);
 ctx.globalCompositeOperation='lighter';
 let g=ctx.createRadialGradient(sx,sy-21*view.z*.93,0,sx,sy-21*view.z*.93,view.z*3.2);g.addColorStop(0,`rgba(255,60,40,${.55*p*k})`);g.addColorStop(1,'rgba(255,60,40,0)');ctx.fillStyle=g;ctx.fillRect(sx-view.z*4,sy-21*view.z*.93-view.z*4,view.z*8,view.z*8);
 const c=P0(15,-3),[cx,cy]=tf(c[0],c[1]);g=ctx.createRadialGradient(cx,cy-view.z*3,0,cx,cy-view.z*3,view.z*7);g.addColorStop(0,`rgba(255,170,70,${.28*k})`);g.addColorStop(1,'rgba(255,170,70,0)');ctx.fillStyle=g;ctx.fillRect(cx-view.z*8,cy-view.z*10,view.z*16,view.z*14);
 ctx.globalCompositeOperation='source-over'}
function drawZones(t){ctx.lineWidth=1.5;
 // reported / scouted regions are only ever ringed, never filled
 for(const m of marks){if(m.id==='me'||m.k==='pin')continue;if(!['city','silvan','overlook','meadow'].includes(m.id))continue;
  if(m.k==='R'||m.k==='S'){const rx=({city:11,silvan:14,overlook:6,meadow:10})[m.id],[x,y]=tf(m.x,m.y);ctx.strokeStyle=COL[m.k];ctx.setLineDash([6,5]);ctx.lineDashOffset=-t*.01;ctx.beginPath();ctx.ellipse(x,y,rx*view.z,rx*.82*view.z,0,0,6.283);ctx.stroke();ctx.setLineDash([]);ctx.lineDashOffset=0}}
 // compound perimeter fence & internal footpaths between buildings
 if(layerOld){
  const fence=[P0(-41.5,-35.5),P0(20.5,-35.5),P0(20.5,11.8),P0(-41.5,11.8)];
  path([...fence,fence[0]]);ctx.strokeStyle='rgba(205,194,160,.28)';ctx.lineWidth=1.2;ctx.setLineDash([4,4]);ctx.stroke();ctx.setLineDash([]);
  const walks=[[P0(-14,-14),P0(0,-16),P0(9,-30)],[P0(-14,-14),P0(-33,-8),P0(-27,6)],[P0(-11.5,9.9),P0(-14,-14)],[P0(0,-16),P0(15,-3),P0(31,-14)]];
  ctx.strokeStyle='rgba(176,162,126,.42)';ctx.lineWidth=Math.max(1,.22*view.z);
  for(const w of walks){path(w);ctx.stroke()}
  ctx.lineWidth=1.5;
 }
 // Silvan river + 3 wooden bridges
 if(CUR.river){
  const rAt=u2=>[REGION[1].at[0]-18+u2*36,REGION[1].at[1]+Math.sin(u2*5)*2.2+1.6];
  const pts=[];for(let i=0;i<=16;i++)pts.push(rAt(i/16));
  smooth(pts);ctx.strokeStyle='rgba(110,164,190,.82)';ctx.lineWidth=.95*view.z;ctx.lineCap='round';ctx.stroke();
  for(const bu of[.24,.50,.76]){const p=rAt(bu),p2=rAt(bu+.02),dx=p2[0]-p[0],dy=p2[1]-p[1],len=Math.hypot(dx,dy)||1;
   const nx=-dy/len,ny=dx/len,[bx,by]=tf(p[0],p[1]),bw=1.55*view.z,bl=.7*view.z;
   ctx.save();ctx.translate(bx,by);ctx.rotate(Math.atan2(ny,nx));
   ctx.fillStyle='#8c6f4a';ctx.strokeStyle='#231810';ctx.lineWidth=1;
   ctx.fillRect(-bw,-bl*.5,bw*2,bl);ctx.strokeRect(-bw,-bl*.5,bw*2,bl);
   ctx.restore()}
 }
 // Overlook cliff escarpment hachures
 if(found.over){
  const oc=REGION[3].at;ctx.strokeStyle='rgba(216,207,174,.55)';ctx.lineWidth=1.2;
  const arc=[];for(let i=0;i<=10;i++){const a=-.4+i*.17;arc.push([oc[0]+Math.cos(a)*6.5,oc[1]+Math.sin(a)*5.5+2.5])}
  path(arc);ctx.stroke();
  for(let i=1;i<arc.length;i++){const p=arc[i],dx=p[0]-oc[0],dy=p[1]-(oc[1]+2),l=Math.hypot(dx,dy)||1;
   path([p,[p[0]+dx/l*1.8,p[1]+dy/l*1.8]]);ctx.stroke()}
 }
 // City coastline & coastal pier
 if(CUR.city==='ruins'){
  const coastPts=[[25,57],[33,55],[41,57.5],[51,54.5],[62,56.5]];
  smooth(coastPts);ctx.strokeStyle='rgba(148,192,216,.55)';ctx.lineWidth=Math.max(1.5,.35*view.z);ctx.stroke();
  const [px0,py0]=tf(41,57),[px1,py1]=tf(46,66);
  ctx.strokeStyle='#9a825c';ctx.lineWidth=Math.max(2,.5*view.z);ctx.beginPath();ctx.moveTo(px0,py0);ctx.lineTo(px1,py1);ctx.stroke();
  ctx.strokeStyle='#241b12';ctx.lineWidth=1;ctx.stroke();
 }
 // Cartographic elevation spot markers
 if(view.z>=6){
  const spots=[[0,-42,'412m Ridge'],[P0(-14,-14)[0]+7,P0(-14,-14)[1]-5,'284m']];
  if(CUR.river)spots.push([REGION[1].at[0]-12,REGION[1].at[1]-6,'190m River']);
  if(CUR.city==='ruins')spots.push([47,62,'14m Coast']);
  ctx.font='700 9px Silk,monospace';ctx.fillStyle='rgba(216,207,174,.58)';ctx.textAlign='left';
  for(const[sx0,sy0,lbl]of spots){const[sx,sy]=tf(sx0,sy0);ctx.fillText('▲ '+lbl,sx,sy)}
 }
}

function glyph(m,gx,gy,c){ctx.strokeStyle=c;ctx.fillStyle=c;ctx.lineWidth=2;ctx.setLineDash([]);
 if(m.k==='R'){ctx.font='700 15px Pix';ctx.textAlign='center';ctx.fillText('?',gx,gy+1)}else if(m.k==='S'){ctx.setLineDash([2,2]);ctx.beginPath();ctx.arc(gx,gy,5,0,6.283);ctx.stroke();ctx.setLineDash([])}
 else if(m.k==='V'){ctx.beginPath();ctx.arc(gx,gy,4.5,0,6.283);ctx.fill()}else if(m.k==='X'){ctx.beginPath();ctx.moveTo(gx-5,gy);ctx.lineTo(gx-1.5,gy+4);ctx.lineTo(gx+5,gy-5);ctx.stroke()}
 else if(m.k==='me'){ctx.beginPath();ctx.moveTo(gx,gy-5);ctx.lineTo(gx+5,gy+4);ctx.lineTo(gx-5,gy+4);ctx.fill()}else{ctx.beginPath();ctx.moveTo(gx,gy-5);ctx.lineTo(gx+5,gy);ctx.lineTo(gx,gy+5);ctx.lineTo(gx-5,gy);ctx.fill()}}
function mark(m,x,y,sel,lift=0,full=true){
 ctx.font='700 15px Pix,monospace';ctx.textBaseline='middle';const c=m.k==='me'?'#7fe08a':m.k==='pin'?'#d8a8e0':COL[m.k];
 const bg=m.k==='me'?'rgba(8,16,12,.9)':m.k==='pin'?'rgba(20,16,10,.9)':'rgba(10,15,18,.9)',bd=m.k==='me'?'#7fe08a':m.k==='pin'?'#d8a8e0':(sel?'#e0a642':'#3a484d');
 if(!full){const s=22,lx=x-s/2,yy=y-s-8;ctx.fillStyle=bg;ctx.strokeStyle=bd;ctx.lineWidth=2;ctx.fillRect(lx,yy,s,s);ctx.strokeRect(lx,yy,s,s);glyph(m,x,yy+s/2,c);ctx.strokeStyle=c;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x,yy+s);ctx.lineTo(x,y);ctx.stroke();ctx.fillStyle=c;ctx.fillRect(x-2,y-2,4,4);m.box=[lx,yy,s,s];return}
 const txt=m.n+(m.contra?' ≠':''),tw=ctx.measureText(txt).width,pad=7,gw=14,w=tw+pad*2+gw,h=24,lx=x-w/2;
 const yy=m.k==='me'?y+12:y-h-10-lift;ctx.fillStyle=bg;ctx.strokeStyle=bd;ctx.lineWidth=sel?3:2;ctx.fillRect(lx,yy,w,h);ctx.strokeRect(lx,yy,w,h);
 glyph(m,lx+pad+5,yy+h/2,c);ctx.fillStyle='#e9dfc2';ctx.textAlign='left';ctx.fillText(txt,lx+pad+gw+2,yy+h/2+1);m.box=[lx,yy,w,h];
 if(m.k!=='me'){ctx.strokeStyle=c;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x,yy+h);ctx.lineTo(x,y);ctx.stroke();ctx.fillStyle=c;ctx.fillRect(x-2,y-2,4,4)}}
function drawFrame(t){
 // time-of-day cartographic grade + vignette + grain
 const dl=LOOK.daylight||0,tw=LOOK.twilight||0;
 const r=Math.round(18+dl*186+tw*110),gr=Math.round(34+dl*158+tw*54),b=Math.round(46+dl*116+tw*30);
 const al=(0.15-dl*.08+tw*.03).toFixed(3);
 ctx.fillStyle=`rgba(${r},${gr},${b},${al})`;ctx.fillRect(0,0,W,H);
 const vigA=(0.82-dl*.36-tw*.16).toFixed(2);
 const g=ctx.createRadialGradient(W/2,H/2,Math.min(W,H)*.28,W/2,H/2,Math.max(W,H)*.80);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,`rgba(2,5,7,${vigA})`);ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
 ctx.globalAlpha=.06;ctx.drawImage(grain,-(Math.random()*256|0),-(Math.random()*256|0),W+256,H+256);ctx.globalAlpha=1;
 // compass + scale
 const cx=W-50,cy=W<700?H-190:H-120;ctx.save();ctx.translate(cx,cy);ctx.strokeStyle='rgba(233,223,194,.55)';ctx.fillStyle='rgba(233,223,194,.55)';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(0,0,30,0,6.283);ctx.stroke();ctx.beginPath();ctx.moveTo(0,-30);ctx.lineTo(7,0);ctx.lineTo(0,30);ctx.lineTo(-7,0);ctx.closePath();ctx.stroke();ctx.beginPath();ctx.moveTo(0,-30);ctx.lineTo(7,0);ctx.lineTo(-7,0);ctx.fillStyle='#e0a642';ctx.fill();ctx.fillStyle='rgba(233,223,194,.8)';ctx.font='700 13px Silk,monospace';ctx.textAlign='center';ctx.fillText('N',0,-40);ctx.restore();
 if(W<700)return;
 const u=10*view.z;ctx.strokeStyle='rgba(233,223,194,.6)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(W-40-u,H-52);ctx.lineTo(W-40,H-52);ctx.moveTo(W-40-u,H-57);ctx.lineTo(W-40-u,H-47);ctx.moveTo(W-40,H-57);ctx.lineTo(W-40,H-47);ctx.stroke();ctx.fillStyle='rgba(233,223,194,.7)';ctx.font='700 12px Pix';ctx.textAlign='right';ctx.fillText('10 chart units (~24m)',W-40,H-62)}
function drawClouds(t){ // two drifting fog layers with parallax
 for(const[o,sp,al,sc]of[[0,.004,.20,1.6],[1,-.0026,.15,2.4]]){const w=512*sc*1.0;const ox=((-view.x*view.z*.3*(o+1)+t*sp*40)%w+w)%w,oy=((-view.y*view.z*.3*(o+1)+t*sp*14)%w+w)%w;ctx.globalAlpha=Math.min(.7,al*LOOK.cloudA*(1-(LOOK.daylight||0)*.25));
  for(let x=-w+ox;x<W;x+=w)for(let y=-w+oy;y<H;y+=w)ctx.drawImage(cloud,x,y,w,w)}ctx.globalAlpha=1}
// ---------- weather over the chart ----------
function drawWeather(dt){
 if(LOOK.dark>.01){ctx.fillStyle=`rgba(${LOOK.dim},${LOOK.dark})`;ctx.fillRect(0,0,W,H)}
 if(LOOK.wet>.01){ctx.fillStyle=`rgba(70,100,120,${LOOK.wet*.06})`;ctx.fillRect(0,0,W,H)}
 const n=Math.min(LOOK.rainN,drops.length||0);ctx.strokeStyle='rgba(185,205,220,.38)';ctx.lineWidth=1;ctx.beginPath();
 for(let i=0;i<n;i++){const d=drops[i];d.y+=d.v*dt;d.x+=d.v*dt*LOOK.slant;if(d.y>H+20){d.y=-20;d.x=Math.random()*(W+200)-100}ctx.moveTo(d.x,d.y);ctx.lineTo(d.x+d.l*LOOK.slant,d.y+d.l)}ctx.stroke();
 if(LOOK.flash>.01){ctx.fillStyle=`rgba(205,222,255,${LOOK.flash*.38})`;ctx.fillRect(0,0,W,H)}}
function makeTex(){cloud=document.createElement('canvas');cloud.width=cloud.height=256;let g=cloud.getContext('2d'),im=g.createImageData(256,256);
 for(let y=0;y<256;y++)for(let x=0;x<256;x++){const n=vn(x/32,y/32,8)*.55+vn(x/16+3,y/16+5,16)*.3+vn(x/8+9,y/8+1,32)*.15,a=sm(.38,.78,n);const i=(y*256+x)*4;im.data[i]=170;im.data[i+1]=190;im.data[i+2]=196;im.data[i+3]=a*200}g.putImageData(im,0,0);
 grain=document.createElement('canvas');grain.width=grain.height=256;g=grain.getContext('2d');im=g.createImageData(256,256);for(let i=0;i<256*256;i++){const v=Math.random()*255;im.data[i*4]=im.data[i*4+1]=im.data[i*4+2]=v;im.data[i*4+3]=255}g.putImageData(im,0,0)}
function buildMarks(story,player){marks=[];
 for(const m of CUR.marks){const P=PLACES[m.id];let[x,y]=P.p;if(m.off){x+=m.off[0];y+=m.off[1]}
  marks.push({id:m.id,x,y,n:P.n,name:P.n,k:m.k,state:m.state,source:m.source,contra:m.contradicted,contradicted:m.contradicted,sheet:!!P.onOldMap})}
 story.S.pins.forEach((q,i)=>marks.push({id:'pin'+i,pinIndex:i,x:q.x,y:q.y,n:'My pin '+(i+1),name:'My pin '+(i+1),k:'pin',state:'pin'}));
 if(player){let[x,y]=project(player.map,player.x,player.z,bounds);if(player.indoors){x+=7;y+=3.4} // inside the tower: stand beside its mark, not under it
  marks.push({id:'me',x,y,n:'You',name:'You',k:'me',state:'me'})}}
function rebuild(story,player){
 if(!IM){loadArt();makeTex();buildSprites();for(let i=0;i<260;i++)drops.push({x:Math.random()*(innerWidth+200)-100,y:Math.random()*innerHeight,v:700+Math.random()*500,l:10+Math.random()*10})}
 CUR=chartModel(story.S,STORY_PLACES);
 found.over=!!CUR.st.overlook;found.city=CUR.city==='ruins';found.wet=!!bounds[5];found.emb=!!bounds[6];found.river=!!CUR.river;
 const key=[found.over,found.city,found.wet,found.emb,found.river].join(',');if(key!==groundKey){groundKey=key;buildGround()}
 buildMarks(story,player);buildFog()}
function resize(){const d=Math.min(2,devicePixelRatio||1);if(W===innerWidth&&H===innerHeight&&d===dpr)return;dpr=d;W=innerWidth;H=innerHeight;cv.width=W*dpr;cv.height=H*dpr}
function render(t=performance.now()/1000){
 if(!CUR)return;resize();const dt=Math.min(.1,Math.max(0,t-lastT));lastT=t;t*=1000;LOOK=weatherLook(WXIN,TODIN);
 const wx=document.getElementById('chart-wx');const wxTxt=(LOOK.clockStr?LOOK.clockStr+' '+LOOK.phase+' · ':'')+LOOK.label;if(wx&&wx.textContent!==wxTxt)wx.textContent=wxTxt;
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#0b1013';ctx.fillRect(0,0,W,H);
 const a=tf(X0,Y0),b=tf(X1,Y1);ctx.imageSmoothingEnabled=true;ctx.drawImage(ground,a[0],a[1],b[0]-a[0],b[1]-a[1]);
 drawGrid();drawZones(t);drawRoutes(t);
 for(const s of sprites){if(!layerOld&&(s.ring||s.tree||s.small||s.id||s.barrier||(!s.city&&!s.river)))continue;drawSprite(s,t)}
 if(layerOld)drawGlows(t);
 // knowledge fog
 ctx.globalAlpha=1;ctx.drawImage(fogC,a[0],a[1],b[0]-a[0],b[1]-a[1]);
 drawClouds(t);drawWeather(dt);
 // marks
 for(const m of marks)m.box=null;
 placed=[];if(layerField||layerOld){const isFull=m=>m.id===sel||m.id===hover||view.z>=15;const order=[...marks].sort((a,b)=>(isFull(a)?1:0)-(isFull(b)?1:0)||a.y-b.y);
  for(const m of order){if(m.sheet&&!layerOld&&m.k!=='me')continue;if(!m.sheet&&!layerField&&m.k!=='me')continue;if(m.k==='pin'&&!layerField)continue;const[x,y]=tf(m.x,m.y),full=isFull(m);let lift=0;
   if(full){ctx.font='700 15px Pix,monospace';const ww=ctx.measureText(m.n+(m.contra?' ≠':'')).width+28;for(let k=0;k<8;k++){const bx=x-ww/2,by=(m.k==='me'?y+12:y-34)-lift;if(placed.some(p=>bx<p[0]+p[2]+4&&bx+ww+4>p[0]&&by<p[1]+p[3]+3&&by+24+3>p[1]))lift+=(m.k==='me'?-27:27);else break}}
   mark(m,x,y,sel===m.id,lift,full);if(full)placed.push(m.box)}}
 drawFrame(t)}
// ---------- view + input: drag to pan, wheel or pinch to zoom, tap a mark, double-click to pin ----------
function zoom(f,px=innerWidth/2,py=innerHeight/2){const w=innerWidth,h=innerHeight,bx=view.x+(px-w/2)/view.z,by=view.y+(py-h/2)/view.z;view.z=Math.min(26,Math.max(3.2,view.z*f));view.x=bx-(px-w/2)/view.z;view.y=by-(py-h/2)/view.z}
function reset(){Object.assign(view,{x:0,y:10,z:Math.min(9.2,Math.max(6.8,innerWidth/120))})}
function centre(){reset();const m=marks.find(m=>m.id==='me');if(m&&Math.hypot(m.x,m.y)>20){view.x=m.x;view.y=m.y}}
function centreOnMe(){const m=marks.find(m=>m.id==='me');if(m){view.x=m.x;view.y=m.y}}
function focus(id){const p=id==='wetroad'?REGION[5].at:id==='embankment'?REGION[6].at:(PLACES[id]?.p||REGION[0].at);view.x=p[0];view.y=p[1];view.z=Math.max(view.z,id==='station'?12.5:10.5);const hitM=marks.find(m=>m.id===id);if(hitM){sel=hitM.id;on.select?.(hitM)}}
function toggle(name){layers[name]=!layers[name];layerOld=layers.old;layerField=layers.field;return layers[name]}
const hit=e=>[...marks].reverse().find(m=>m.box&&e.clientX>=m.box[0]&&e.clientX<=m.box[0]+m.box[2]&&e.clientY>=m.box[1]&&e.clientY<=m.box[1]+m.box[3]);
const touches=new Map();let moved=0,gap=0;
cv.addEventListener('pointerdown',e=>{if(!touches.size)moved=0;touches.set(e.pointerId,[e.clientX,e.clientY]);gap=0;try{cv.setPointerCapture(e.pointerId)}catch{/* pointer already gone */}cv.classList.add('drag')});
cv.addEventListener('pointermove',e=>{const was=touches.get(e.pointerId);
 if(!was){const h=hit(e);hover=h?h.id:null;cv.style.cursor=h?'pointer':'';return}
 touches.set(e.pointerId,[e.clientX,e.clientY]);const dx=e.clientX-was[0],dy=e.clientY-was[1];moved+=Math.abs(dx)+Math.abs(dy);
 if(touches.size>1){const[p,q]=[...touches.values()],d=Math.hypot(p[0]-q[0],p[1]-q[1]);if(gap&&d)zoom(d/gap,(p[0]+q[0])/2,(p[1]+q[1])/2);gap=d;moved+=9;return}
 view.x-=dx/view.z;view.y-=dy/view.z});
const lift=e=>{if(!touches.delete(e.pointerId))return;gap=0;if(touches.size)return;cv.classList.remove('drag');if(e.type==='pointerup'&&moved<8){const h=hit(e);sel=h?h.id:null;on.select?.(h||null)}};
cv.addEventListener('pointerup',lift);cv.addEventListener('pointercancel',lift);
cv.addEventListener('wheel',e=>{e.preventDefault();zoom(e.deltaY<0?1.12:1/1.12,e.clientX,e.clientY)},{passive:false});
cv.addEventListener('dblclick',e=>on.pin?.([view.x+(e.clientX-innerWidth/2)/view.z,view.y+(e.clientY-innerHeight/2)/view.z]));
return{el,view,layers,on,rebuild,render,zoom,reset,centre,centreOnMe,focus,toggle,gridRef,get items(){return marks},get model(){return CUR},get look(){return LOOK}};
}
