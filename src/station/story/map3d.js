import { rose } from './survey_art.js';
import { createOverheadArt, buildOverheadLayer } from './overhead_map_art.js';
// ===== FIELD CHART — painted on its own 2D canvas, drawn only while the map is open.
// Native ground and overhead environment textures, local lamp glow,
// a knowledge fog, live weather, time-of-day cartographic grade, and 16-day moon phase.
// WHAT is shown comes from chart_model.js (story state); environment comes from src/env/chart_env.js (ENV -> TOD/WX fallback).
// One conversion: chart = REGION[map].at + (world position inside that map) scaled. Nothing else offsets positions.
import { PLACES as BASE_STORY_PLACES } from './content.js';
import { EXTRA_CHART_PLACES, CHART_REGION_IDS, regionSurveyed, surveyCells } from './chart_exploration.js';
export const CHART_PLACES={...BASE_STORY_PLACES,...EXTRA_CHART_PLACES};
const STORY_PLACES=CHART_PLACES;
import { chartModel, weatherLook, layoutChartMarks } from './chart_model.js';
import { readChartEnv, moonPhaseSvg, moonLogbookLine } from '../../env/chart_env.js';

// Local station coordinates retain their real ground scale. Inter-section
// placement is a schematic geographic survey: the island traverses much
// farther than the compressed gameplay travel scenes can literally depict.
export const REGION = {
  0:{at:[0,0],c:[0,0],half:[42,36]},
  4:{at:[-13,42],c:null,half:[14,14]},
  1:{at:[-28,102],c:null,half:[20,20]},
  5:{at:[-42,148],c:null,half:[13,13]},
  3:{at:[32,27],c:null,half:[13,10]},
  2:{at:[46,52],c:null,half:[22,22]},
  6:{at:[6,22],c:null,half:[11,11]},
  7:{at:[12,34],c:null,half:[8,8]},
  10:{at:[-67,166],c:null,half:[13,13]},
  12:{at:[10,56],c:null,half:[10,12]},
  13:{at:[15,81],c:null,half:[12,12]},
  16:{at:[88,52],c:null,half:[16,9]},
  17:{at:[60,138],c:null,half:[26,27]},
  14:{at:[47,88],c:null,half:[11,5]},
  15:{at:[67,90],c:null,half:[7,6]},
  18:{at:[72,101],c:null,half:[4.2,3.5]},
  19:{at:[84,101],c:null,half:[4.2,3.5]},
  20:{at:[96,101],c:null,half:[4.2,3.5]},
  21:{at:[72,115],c:null,half:[4.2,3.5]},
  22:{at:[84,115],c:null,half:[4.2,3.5]},
  26:{at:[96,166],c:null,half:[13,13]},
  23:{at:[96,115],c:null,half:[4.2,3.5]},
  8:{at:[-47,104],c:null,half:[14,19]},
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
const P0 = (x, z) => project(0, x, z);
// A hearsay link is a schematic lead to its reported fix, never a surveyed route.
export function reportedChartLink(start,base,offset){
  return offset && offset.every(Number.isFinite)
    ? [start,[base[0]+offset[0],base[1]+offset[1]]]
    : null;
}
export function trackedChartPoint(target, model, bounds, flags={}) {
  if(!target || !REGION[target.map] || !Number.isFinite(target.x) || !Number.isFinite(target.z)
    || target.room>=0) return null;
  const area={1:'silvan',2:'city',3:'overlook',4:'meadow'}[target.map];
  const known=target.map===0 || area && ['V','X'].includes(model?.st?.[area])
    || regionSurveyed(model?.exploration,target.map)
    || target.map===7 && !!flags.baseVisited
    || target.map===8 && !!flags.deepwoodVisited;
  if(!known || target.map!==0 && !bounds[target.map]) return null;
  if(target.map!==0){
    const b=bounds[target.map];
    if(target.x<b.x0 || target.x>b.x1 || target.z<b.z0 || target.z>b.z1) return null;
  }
  const pt=project(target.map,target.x,target.z,bounds);
  return pt.every(Number.isFinite)?pt:null;
}

// A literal overhead environmental chart, not a paper illustration.
export const COLORS={reported:'#a5b0af',scouted:'#83bfca',visited:'#e0d8b8',verified:'#ffc37f'};
const INK='#d7e2d6';
const COL = { R: COLORS.reported, S: COLORS.scouted, V: COLORS.visited, X: COLORS.verified };

const mul = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const h2 = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const vn = (x, y, per) => {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const w = per ? (a => ((a % per) + per) % per) : (a => a);
  const a = h2(w(xi), w(yi)), b = h2(w(xi + 1), w(yi)), c = h2(w(xi), w(yi + 1)), d = h2(w(xi + 1), w(yi + 1));
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
const fbm = (x, y) => vn(x, y) * .6 + vn(x * 2.1 + 7, y * 2.1 + 3) * .3 + vn(x * 4.3 + 1, y * 4.3 + 9) * .1;
// A soft, layered overhead cloud bank independent of unknown terrain.
// Opacity is exclusively controlled by the survey mask: no cloud gap
// can expose an unsurveyed landmark, a coastline, or the underlying map.
const CLOUD_SPAN=256, CLOUD_PPU=2;
export function surveyCloudPixel(x,y,coverage) {
  // Tileable world-space fractal clouds. Each octave has a different
  // lattice period, with broad banks and finer billowing edges.
  const u=x/CLOUD_SPAN,v=y/CLOUD_SPAN;
  const octave=(period,ox,oy)=>vn(u*period+ox,v*period+oy,period);
  const broad=octave(7,3,5);
  const middle=octave(15,7,11);
  const wisps=octave(31,13,17);
  const fine=octave(63,19,23);
  const detail=octave(127,23,41);
  const cloud=.34*broad+.30*middle+.20*wisps+.11*fine+.05*detail;
  const bank=sm(.24,.76,cloud);
  const upper=sm(.36,.73,.48*middle+.34*wisps+.18*fine);
  const veil=sm(.24,.77,.67*broad+.33*octave(11,9,2));
  const brightness=.18+.46*bank+.23*upper+.13*veil;
  const tint=[30,44,49], crest=[134,150,153];
  return [...tint.map((c,i)=>Math.round(c+(crest[i]-c)*brightness)),Math.round(255*(1-Math.max(0,Math.min(1,coverage))))];
}
// Chart relief is schematic, not a survey of the island's perimeter. Two open
// escarpments and broken spurs run through otherwise rolling terrain.
export function surveyRelief(x, y) {
  const ridgeWest = -29 + y * .27 + Math.sin(y * .075) * 8 + Math.sin(y * .18 + 1) * 3;
  const ridgeEast = 42 - y * .29 + Math.sin(y * .069 + 2) * 6;
  const serration=.47+.27*vn(y*.11+8,3)+.24*vn(y*.23+3,7);
  const west=Math.exp(-(((x-ridgeWest)/9.7)**2))*(serration+.32*fbm(x*.14+3,y*.14));
  const east = Math.exp(-(((x-ridgeEast)/13.5)**2)) * (.28 + fbm(x*.11+17,y*.11+4)*.53);
  return .08 + fbm(x*.047+11,y*.047+3)*.58 + west*.78 + east*.57;
}
export function surveyCoverage(x,y,holes,corridors=[]) {
  // Boundaries of available field observations, NOT coastline or walkable bounds.
  // No hole = no drawn terrain, including underlying invented/geographically unverified detail.
  let coverage = 0;
  const edge=(fbm(x*.11+4,y*.11+11)-.5)*.22+(vn(x*.28+20,y*.28)-.5)*.035;
  for (const [p, radius] of holes) {
    const angle=Math.atan2(y-p[1],x-p[0]);
    const shape=.96+.045*Math.sin(angle*3+.8)+.025*Math.sin(angle*5-1.2);
    const d=Math.hypot(x-p[0],y-p[1])/(radius*shape)+edge;
    coverage = Math.max(coverage, 1-sm(.76,1.03,d));
  }
  for(const [a,b,r] of corridors){
    const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1)));
    const d=Math.hypot(x-a[0]-dx*t,y-a[1]-dy*t)/r+edge;
    coverage=Math.max(coverage,1-sm(.48,1.,d));
  }
  return coverage;
}
const SHEET = { cx: 0, cy: 0, hx: 15, hy: 13 };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
// world extent & cartographic sector grid
const X0=-112,X1=112,Y0=-74,Y1=185,WW=X1-X0,WH=Y1-Y0;
const COLS=Math.ceil(WW/30),ROWS=Math.ceil(WH/28);
// Rasterise only the actual sampled cells once, on opening a changed chart.
// No per-pixel scan across every recorded cell; the same lookup masks both
// the overhead artwork and opaque shroud, including when maps are unloaded.
export function buildExplorationCoverage(exploration={}){
  const ppu=2,w=WW*ppu,h=WH*ppu,data=new Uint8Array(w*h);
  let samples=0;
  for(const [key,rec] of Object.entries(exploration)){
    const m=Number(key);
    if(!REGION[m]||!Number.isInteger(m))continue;
    const b=rec?.bounds;if(!b)continue;
    for(const cell of surveyCells(rec)){
      const [cx,cy]=project(m,cell.x,cell.z,{[m]:b});
      if(!Number.isFinite(cx)||!Number.isFinite(cy))continue;
      samples++;
      const r=m===0?2.4:3.25,ix=(cx-X0)*ppu,iy=(cy-Y0)*ppu,rr=r*ppu;
      const x0=Math.max(0,Math.floor(ix-rr)),x1=Math.min(w-1,Math.ceil(ix+rr));
      const y0=Math.max(0,Math.floor(iy-rr)),y1=Math.min(h-1,Math.ceil(iy+rr));
      for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
        const v=Math.round(255*(1-sm(.69,1,Math.hypot(x-ix,y-iy)/rr)));
        const j=y*w+x;if(v>data[j])data[j]=v;
      }
    }
  }
  return {samples,at(x,y){
    const i=Math.round((x-X0)*ppu),j=Math.round((y-Y0)*ppu);
    return i>=0&&i<w&&j>=0&&j<h?data[j*w+i]/255:0;
  }};
}
export function gridRef(x,y) {
  const col = String.fromCharCode(65 + Math.max(0, Math.min(COLS-1,Math.floor((x-X0)/30))));
  const row = String(1 + Math.max(0, Math.min(ROWS-1,Math.floor((y-Y0)/28)))).padStart(2, '0');
  return col + '-' + row;
}
// ---------- routes ----------
const trailToMeadow=[P0(-21,18),P0(-21,36),[-5,29],REGION[4].at];
const trailToSilvan=[...trailToMeadow,[-17,61],[-23,82],REGION[1].at];
// Authored route links are approximate between sections, never claimed
// exact distances. Within station we preserve the real baked road.
export const ROUTES={
 sheetRoad:{pts:[P0(-49,16.5),P0(49,16.5)],need:null,kind:'road'},
 trail:{pts:trailToSilvan,need:'trail',kind:'dash'},
 ovRoad:{pts:[P0(32,22),P0(32,36),REGION[3].at],need:'road',kind:'road2'},
 cityRoute:{pts:[REGION[3].at,[39,40],REGION[2].at],need:'city',kind:'city'},
 wetRoute:{pts:[REGION[1].at,[-35,123],REGION[5].at],need:'wet',kind:'dash'},
 embRoute:{pts:[P0(-11,15),[-1,16],REGION[6].at],need:'embank',kind:'dash'},
};
export const trailChartPoints=includeSilvan=>includeSilvan?trailToSilvan:trailToMeadow;


export function createMap({ images, bounds, weather, tod = null, env = null, stationChart=null, worldForChart=null }) {
  const WXIN = weather || {}, TODIN = tod || null, ENVIN = env || null;
  const el = document.createElement('div'); el.id = 'chart';
  const cv = document.createElement('canvas'); el.appendChild(cv); const ctx = cv.getContext('2d');
  const view = { x: 0, y: 10, z: 8 }, layers = { old: true, field: true }, on = { select: null, pin: null };

  let ground=null,lampLayer=null,sceneStats={},artRevision=-1,regionData=[],knowledge=null;
  const art=createOverheadArt(images||{});
  let cloudTile=null,cloudPixels=null;
  let tracked = null, trackedFlags = {}, fogC = null, marks = [], placed = [], CUR = null, sel = null, hover = null;
  let W = 0, H = 0, dpr = 1, groundKey='', wxCache='';
  let layerOld = true, layerField = true, storySettings = null, qualityOverride = null;
  let LOOK = weatherLook(WXIN, TODIN);
  let CENV = readChartEnv({ env: ENVIN, tod: TODIN, wx: WXIN });
  const found = { over: false, city: false, wet: false, emb: false, base: false, river: false, deep: false };
  const perfStats = { lastFrameMs: 0, avgFrameMs: 0, reliefBakes: 0, lastReliefMs: 0 };

  const PLACES = {};
  for (const [id, p] of Object.entries(STORY_PLACES)) {
    PLACES[id] = { n: p.n, p: p.x !== undefined ? P0(p.x, p.z) : REGION[p.map].at, onOldMap: p.onOldMap };
  }

  // ---------- static world ----------
  function segDist(p, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
  }
  function nearRoute(p, w) {
    for (const r of Object.values(ROUTES)) for (let i = 0; i < r.pts.length - 1; i++) if (segDist(p, r.pts[i], r.pts[i + 1]) < w) return true;
    return false;
  }
  function regionOf(x, y) { // ground character at a world point; unvisited areas only show once reached
    // Broken forest margins across every biome, stable at every zoom.
    const edge = (vn(x*.21,y*.21)-.5)*.27 + (vn(x*.49,y*.49)-.5)*.09;
    return {
      sheet: 1 - sm(.57, 1.25, Math.hypot((x - SHEET.cx) / SHEET.hx, (y - SHEET.cy) / SHEET.hy) + edge),
      meadow: 1 - sm(.48, 1.18, edge + dist([x, y], REGION[4].at) / 11),
      silvan: 1 - sm(.48, 1.18, edge + dist([x, y], REGION[1].at) / 18),
      wet: found.wet ? 1 - sm(.48, 1.18, edge + dist([x, y], REGION[5].at) / 10) : 0,
      emb: found.emb ? 1 - sm(.48, 1.18, edge + dist([x, y], REGION[6].at) / 9) : 0,
      over: found.over ? 1 - sm(.48, 1.18, edge + dist([x, y], REGION[3].at) / 19) : 0,
      city: found.city ? 1 - sm(.48, 1.18, edge + dist([x, y], REGION[2].at) / 13) : 0,
    };
  }
  function sampleElev(x, y, rg) {
    let el = surveyRelief(x,y);
    el *= 1 - .82 * Math.max(rg.sheet, rg.meadow, rg.wet * .6, rg.emb * .65, rg.over * .25, rg.city, rg.silvan * .5);
    if (found.river) {
      const ry = REGION[1].at[1] + Math.sin(((x - (REGION[1].at[0] - 18)) / 36) * 5) * 2.2 + 1.6;
      const rd = Math.hypot((y - ry) * 1.1, Math.max(0, Math.abs(x - REGION[1].at[0]) - 18));
      el -= Math.max(0, (1 - rd / 3.5) * .14);
    }
    if (found.city && x > 28 && y > 52) {
      const seaD = sm(52, 68, y) * sm(26, 44, x);
      el -= seaD * .25;
    }
    return el;
  }

  function buildGround(){
    const t0=performance.now();
    const visited=id=>['V','X'].includes(CUR.st[id]);
    const knownRoutes=[ROUTES.sheetRoad];
    if(CUR.routes.trail.known&&visited('meadow'))knownRoutes.push({...ROUTES.trail,pts:trailChartPoints(visited('silvan'))});
    if(CUR.routes.ovRoad.known&&found.over)knownRoutes.push(ROUTES.ovRoad);
    if(CUR.routes.cityRoute.known&&found.city&&found.over)knownRoutes.push(ROUTES.cityRoute);
    if(found.wet&&visited('silvan'))knownRoutes.push(ROUTES.wetRoute);
    if(found.emb)knownRoutes.push(ROUTES.embRoute);
    const regions=regionData;
    const riverPoints=[];
    for(let i=0;i<=24;i++){const u=i/24;riverPoints.push([REGION[1].at[0]-18+u*36,REGION[1].at[1]+Math.sin(u*5)*2.2+1.6]);}
    const {holes,corridors,footprint}=knowledge||chartKnowledge();
    const result=buildOverheadLayer({art,station:stationChart,regions,project,bounds,extent:{x0:X0,y0:Y0,x1:X1,y1:Y1},knownRoutes,river:found.river,riverPoints,nearRoute:(x,y,r)=>nearRoute([x,y],r),regionOf,overlook:found.over?REGION[3].at:null,knownCover:(x,y)=>Math.max(surveyCoverage(x,y,holes,corridors),footprint.at(x,y))});

    ground=result.land;lampLayer=result.lights;sceneStats=result.stats;artRevision=art.revision;
    perfStats.reliefBakes++;perfStats.lastReliefMs=+(performance.now()-t0).toFixed(2);
  }

  // ---------- survey knowledge mask (same evidence holes, opaque unsurveyed ground) ----------
  function chartKnowledge(){
    const holes = CUR.fog.filter(([id])=>{
      if(id==='station')return true; // known original station sheet
      if(CUR.st[id]==='S'||CUR.st[id]==='R')return false; // approximate lead, not firsthand terrain
      const m=STORY_PLACES[id]?.map;
      // Specific physical observations retain their own modest reveal;
      // regional visits use the actual walking survey, except old saves.
      return m===0 || CUR.exploration?.[m]?.prior===true;
    }).map(([id,r])=>{const o=CUR.off[id]||[0,0],p=PLACES[id].p;return [[p[0]+o[0],p[1]+o[1]],r];});
    const footprint=buildExplorationCoverage(CUR.exploration);
    // Join only genuinely walked/known route segments with ink wash.
    // A report without observation never earns a painted corridor.
    const corridors=[];
    const join=(points,r=4.4)=>{for(let i=1;i<points.length;i++)corridors.push([points[i-1],points[i],r]);};
    const visited=id=>['V','X'].includes(CUR.st[id]);
    if(CUR.routes.trail.known&&visited('meadow'))join(trailChartPoints(visited('silvan')));
    if(CUR.routes.ovRoad.known&&found.over)join(ROUTES.ovRoad.pts);
    if(CUR.routes.cityRoute.known&&found.city&&found.over)join(ROUTES.cityRoute.pts);
    if(found.wet&&visited('silvan'))join(ROUTES.wetRoute.pts);
    if(found.emb)join(ROUTES.embRoute.pts);

    return {holes,corridors,footprint};
  }
  function buildCloudTile(){
    if(cloudTile)return;
    const size=CLOUD_SPAN*CLOUD_PPU;
    cloudTile=document.createElement('canvas');cloudTile.width=cloudTile.height=size;
    const g=cloudTile.getContext('2d'),img=g.createImageData(size,size);
    cloudPixels=img.data;
    for(let py=0;py<size;py++)for(let px=0;px<size;px++){
      const i=(py*size+px)*4;
      cloudPixels.set(surveyCloudPixel(X0+px/CLOUD_PPU,Y0+py/CLOUD_PPU,0),i);
    }
    g.putImageData(img,0,0);
  }
  function buildFog() {
    buildCloudTile();
    const PPU = 2, w = WW * PPU | 0, h = WH * PPU | 0;
    fogC = document.createElement('canvas'); fogC.width = w; fogC.height = h;
    const g = fogC.getContext('2d'), img = g.createImageData(w, h), d = img.data;
    const {holes,corridors,footprint}=knowledge||chartKnowledge();
    for (let py=0;py<h;py++) for(let px=0;px<w;px++){
      const x=X0+px/PPU,y=Y0+py/PPU;
      const cover=Math.max(surveyCoverage(x,y,holes,corridors),footprint.at(x,y));
      const i=(py*w+px)*4;
      const size=CLOUD_SPAN*CLOUD_PPU;
      const ci=((py%size)*size+(px%size))*4;
      d[i]=cloudPixels[ci];d[i+1]=cloudPixels[ci+1];d[i+2]=cloudPixels[ci+2];
      d[i+3]=Math.round(255*(1-cover));
    }
    g.putImageData(img, 0, 0);
  }

  // ---------- drawing ----------
  const tf = (x, y) => [(x - view.x) * view.z + W / 2, (y - view.y) * view.z + H / 2];
  function path(pts) { ctx.beginPath(); pts.forEach((p, i) => { const q = tf(p[0], p[1]); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); }
  function smooth(pts) {
    ctx.beginPath(); let q = pts.map(p => tf(p[0], p[1])); ctx.moveTo(q[0][0], q[0][1]);
    for (let i = 1; i < q.length - 1; i++) { const mx = (q[i][0] + q[i + 1][0]) / 2, my = (q[i][1] + q[i + 1][1]) / 2; ctx.quadraticCurveTo(q[i][0], q[i][1], mx, my); }
    ctx.lineTo(q[q.length - 1][0], q[q.length - 1][1]);
  }

  function headerHeight() {
    const hdr = document.querySelector('#sui.s-map header');
    return hdr ? Math.max(44, Math.ceil(hdr.getBoundingClientRect().bottom + 4)) : 52;
  }

  function drawGrid(E, hdrH) {
    ctx.save();
    ctx.strokeStyle = 'rgba(190,208,186,.10)';
    ctx.lineWidth = 1; ctx.setLineDash([1, 7]);
    for (let c = 0; c <= COLS; c++) { const x = X0 + c * 30, sx = tf(x, Y0)[0]; if (sx < -20 || sx > W + 20) continue; ctx.beginPath(); ctx.moveTo(sx, hdrH); ctx.lineTo(sx, H); ctx.stroke(); }
    for (let r = 0; r <= ROWS; r++) { const y = Y0 + r * 28, sy = tf(X0, y)[1]; if (sy < hdrH || sy > H + 20) continue; ctx.beginPath(); ctx.moveTo(0, sy); ctx.lineTo(W, sy); ctx.stroke(); }
    ctx.setLineDash([]);
    if (view.z >= 5) {
      ctx.font = '700 9px Silk,monospace';
      ctx.fillStyle='rgba(180,199,181,.58)';
      ctx.textAlign = 'center';
      for (let c = 0; c < COLS; c++) { const x = X0 + c * 30 + 15, sx = tf(x, 0)[0]; if (sx > 48 && sx < W - 48) ctx.fillText(String.fromCharCode(65 + c), sx, hdrH + 13); }
      ctx.textAlign = 'left';
      for (let r = 0; r < ROWS; r++) { const y = Y0 + r * 28 + 14, sy = tf(0, y)[1]; if (sy > hdrH + 26 && sy < H - 70) ctx.fillText(String(r + 1).padStart(2, '0'), 10, sy); }
    }
    ctx.restore();
  }

  function drawRoutes(t,E){
    for(const [k,r] of Object.entries(ROUTES)){
      const RT=CUR.routes[k];if(!RT?.show||RT.known)continue;
      if(k==='cityRoute'||k==='ovRoad'){
        const area=k==='cityRoute'?'city':'overlook',base=PLACES[area].p;
        const approximate=reportedChartLink(r.pts[0],base,CUR.off[area]);if(!approximate)continue;
        path(approximate);
      }else continue;
      ctx.strokeStyle=COL.R;ctx.lineWidth=1.5;ctx.setLineDash([4,6]);ctx.stroke();ctx.setLineDash([]);
    }
  }

  function drawReportZones(t) {
    ctx.save(); ctx.lineWidth = 1.4;
    // reported / scouted regions are only ever ringed, never filled
    for (const m of marks) {
      if (m.id === 'me' || m.k === 'pin') continue;
      if (m.sheet && !layerOld || !m.sheet && !layerField) continue;
      if (!['city', 'silvan', 'overlook', 'meadow'].includes(m.id)) continue;
      if (m.k === 'R' || m.k === 'S') {
        const rx = ({ city: 11, silvan: 14, overlook: 6, meadow: 10 })[m.id], [x, y] = tf(m.x, m.y);
        ctx.strokeStyle = COL[m.k]; ctx.setLineDash([6, 5]); ctx.lineDashOffset = -t * .01;
        ctx.beginPath(); ctx.ellipse(x, y, rx * view.z, rx * .82 * view.z, 0, 0, 6.283); ctx.stroke();
        ctx.setLineDash([]); ctx.lineDashOffset = 0;
      }
    }
    ctx.restore();
  }
  // ---------- marks & decluttered hierarchy ----------
  function glyph(m, gx, gy, c, sz = 1) {
    ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = 1.8; ctx.setLineDash([]);
    if (m.k === 'R') { ctx.font = `700 ${Math.round(13 * sz)}px Pix,monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', gx, gy + 1); }
    else if (m.k === 'S') { ctx.setLineDash([2, 2]); ctx.beginPath(); ctx.arc(gx, gy, 4.4 * sz, 0, 6.283); ctx.stroke(); ctx.setLineDash([]); }
    else if (m.k === 'V') { ctx.beginPath(); ctx.arc(gx, gy, 4 * sz, 0, 6.283); ctx.fill(); }
    else if (m.k === 'X') { ctx.beginPath(); ctx.moveTo(gx - 4.5 * sz, gy); ctx.lineTo(gx - 1.2 * sz, gy + 3.5 * sz); ctx.lineTo(gx + 4.8 * sz, gy - 4.2 * sz); ctx.stroke(); }
    else if (m.k==='track') { ctx.strokeRect(gx-4*sz,gy-4*sz,8*sz,8*sz); ctx.fillRect(gx-1,gy-1,2,2); }
    else if (m.k === 'me') { ctx.beginPath(); ctx.moveTo(gx, gy - 5 * sz); ctx.lineTo(gx + 4.8 * sz, gy + 4 * sz); ctx.lineTo(gx - 4.8 * sz, gy + 4 * sz); ctx.closePath(); ctx.fill(); }
    else { ctx.beginPath(); ctx.moveTo(gx, gy - 4.6 * sz); ctx.lineTo(gx + 4.6 * sz, gy); ctx.lineTo(gx, gy + 4.6 * sz); ctx.lineTo(gx - 4.6 * sz, gy); ctx.closePath(); ctx.fill(); }
  }

  function drawPlacedMark(pl, t, E) {
    const m = pl.m, [bx, by, bw, bh] = pl.box;
    const isSel = sel === m.id, isHov = hover === m.id;
    const dl = E.weights.daylight;
    const c = m.k === 'me' ? '#a0ebaa' : m.k === 'pin' ? '#e2b5df' : m.k==='track'?'#9cf1e9':COL[m.k];
    const ax = pl.anchorX, ay = pl.anchorY;

    // Anchor pip & subtle pulsing ring for "You"
    if (m.k === 'me') {
      const pulse = 0.5 + 0.5 * Math.sin(t * 0.0045);
      ctx.strokeStyle = `rgba(145,228,155,${(0.28 + 0.35 * pulse).toFixed(2)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(ax, ay, 7 + pulse * 5, 0, 6.283); ctx.stroke();
    }

    // Leader line from box closest edge to anchor point
    if (pl.stem) {
      const cx = Math.max(bx, Math.min(bx + bw, ax));
      const cy = Math.max(by, Math.min(by + bh, ay));
      ctx.strokeStyle = c; ctx.lineWidth = isSel ? 2 : 1.4;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ax, ay); ctx.stroke();
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.arc(ax, ay, m.k === 'me' ? 3.2 : 2.5, 0, 6.283); ctx.fill();
    }

    // Compact badge mode (subtle dot/square for minor marks at default zoom or fallback)
    if (pl.mode === 'compact') {
      const bg='rgba(12,25,24,.88)';
      const bd=isSel?'#ffc37f':isHov?'#f4e4c5':c;
      ctx.fillStyle = bg; ctx.strokeStyle = bd; ctx.lineWidth = isSel ? 2.2 : 1.5;
      ctx.fillRect(bx, by, bw, bh); ctx.strokeRect(bx, by, bw, bh);
      glyph(m, bx + bw / 2, by + bh / 2, c, bw <= 15 ? 0.72 : 0.88);
      m.box = pl.box;
      return;
    }

    // Full label pill with clear hierarchy (You > Pins > Verified/Major > Minor)
    const bg=m.k==='me'?'rgba(12,40,26,.92)':m.k==='track'?'rgba(12,41,43,.92)':'rgba(13,26,28,.87)';
    const bd=isSel?'#ffc37f':isHov?'#eee1bc':c;
    ctx.fillStyle = bg; ctx.strokeStyle = bd; ctx.lineWidth=isSel?1.7:1;
    ctx.fillRect(bx, by, bw, bh); ctx.strokeRect(bx, by, bw, bh);

    // Subtle left accent bar on You / Verified / Pin
    if (pl.tier <= 2 || isSel) {
      ctx.fillStyle = c;
      ctx.fillRect(bx + 1, by + 1, 2.5, bh - 2);
    }

    const txt = m.n + (m.contra ? ' ≠' : '');
    const fs = pl.tier === 0 ? 14 : pl.tier <= 2 ? 13 : 12;
    ctx.font = `700 ${fs}px Pix,monospace`; ctx.textBaseline = 'middle';
    glyph(m, bx + 12, by + bh / 2, c, pl.tier <= 2 ? 0.92 : 0.8);
    ctx.fillStyle=m.k==='me'?'#c1f1c4':m.k==='track'?'#b4f2eb':INK;
    ctx.textAlign = 'left';
    ctx.fillText(txt, bx + 22, by + bh / 2 + 0.5);
    m.box = pl.box;
  }

  // ---------- moon phase dial on chart canvas (bottom-right above compass) ----------
  function drawMoonWidget(E) {
    const info = E.moon.info;
    const dl = E.weights.daylight;
    ctx.save();
    ctx.font = '700 8px Silk,monospace';
    const titleStr = info.name.toUpperCase();
    const tw = Math.ceil(ctx.measureText(titleStr).width);
    const w = Math.max(154, tw + 50), h = 42;
    const x = W - w - 12, y = H - 218;
    ctx.fillStyle='rgba(12,25,28,.79)';
    ctx.strokeStyle='rgba(171,185,159,.43)';
    ctx.lineWidth = 1.2;
    ctx.fillRect(x, y, w, h); ctx.strokeRect(x, y, w, h);

    // Draw exact 16-day lunar phase disc on canvas
    const cx = x + 20, cy = y + h / 2, R = 10.5;
    ctx.fillStyle='#1c3032';
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.283); ctx.fill();
    // Subtle earthshine
    ctx.fillStyle = 'rgba(130,158,194,.16)';
    ctx.beginPath(); ctx.arc(cx, cy, R - 0.8, 0, 6.283); ctx.fill();

    const p = info.phase;
    if (Math.abs(p - 0.5) < 0.015) {
      ctx.fillStyle = '#efe6cb';
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.283); ctx.fill();
    } else if (p >= 0.015 && p <= 0.985) {
      const waxing = p < 0.5;
      const rx = Math.abs(Math.cos(p * Math.PI * 2)) * R;
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.283); ctx.clip();
      ctx.fillStyle = '#efe6cb';
      ctx.beginPath();
      // Lit outer semicircle
      ctx.arc(cx, cy, R, -Math.PI / 2, Math.PI / 2, !waxing);
      // Terminator ellipse
      const bulgeLit = waxing ? p >= 0.25 : p < 0.75;
      if (bulgeLit) {
        ctx.ellipse(cx, cy, rx, R, 0, Math.PI / 2, -Math.PI / 2, !waxing);
      } else {
        ctx.ellipse(cx, cy, rx, R, 0, Math.PI / 2, -Math.PI / 2, waxing);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.strokeStyle='rgba(181,198,175,.63)'; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.283); ctx.stroke();

    // Phase name + next full moon countdown
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.font = '700 8px Silk,monospace';
    ctx.fillStyle=INK;
    ctx.fillText(titleStr, x + 38, y + 9);
    ctx.font = '400 11px Pix,monospace';
    ctx.fillStyle='#a9c0b6';
    ctx.fillText(info.shortNextFull === info.name ? E.wx.label : info.shortNextFull, x + 38, y + 22);
    ctx.restore();
  }

  function drawFrame(t,E){
    if(W>=700&&H>430){drawMoonWidget(E);rose(ctx,W-68,H-116);}
    if(W<700)return;
    const u=Math.max(36,Math.min(140,10*view.z)),units=Math.round(u/view.z*2.4);
    ctx.strokeStyle='rgba(195,216,198,.64)';ctx.lineWidth=1.5;
    ctx.beginPath();ctx.moveTo(W-18-u,H-50);ctx.lineTo(W-18,H-50);
    ctx.moveTo(W-18-u,H-54);ctx.lineTo(W-18-u,H-46);ctx.moveTo(W-18,H-54);ctx.lineTo(W-18,H-46);ctx.stroke();
    ctx.fillStyle=INK;ctx.font='700 11px Pix,monospace';ctx.textAlign='right';ctx.fillText(Math.hypot(view.x,view.y)<22&&view.z>=8?'~'+units+'m LOCAL':'RELATIVE SCALE',W-18,H-59);
  }

  function buildMarks(story, player) {
    marks = [];
    for (const m of CUR.marks) {
      const P = PLACES[m.id]; let [x, y] = P.p; if (m.off) { x += m.off[0]; y += m.off[1]; }
      marks.push({ id: m.id, x, y, n: P.n, name: P.n, k: m.k, state: m.state, source: m.source, contra: m.contradicted, contradicted: m.contradicted, sheet: !!P.onOldMap });
    }
    story.S.pins.forEach((q, i) => marks.push({ id: 'pin' + i, pinIndex: i, x: q.x, y: q.y, n: 'Pin ' + (i + 1), name: 'My pin ' + (i + 1), k: 'pin', state: 'pin' }));
    if (player && REGION[player.map]) { // An uncharted encounter has no player marker.
      let [x, y] = project(player.map, player.x, player.z, bounds);
      // Exterior anchor already corresponds to the actual building/entrance.
      // Layout collision avoidance puts the label beside it without changing coordinates.
      marks.push({ id: 'me', x, y, n: 'You', name: 'You', k: 'me', state: 'me' });
    }
  }

  function setTrackedTarget(target,label='Tracked objective') {
    tracked=target?{target,label}:null;
    marks=marks.filter(m=>m.id!=='tracked');
    const p=tracked && trackedChartPoint(tracked.target,CUR,bounds,trackedFlags);
    if(p) marks.push({id:'tracked',x:p[0],y:p[1],n:'Objective',name:tracked.label,k:'track',state:'assignment',source:'Current tracked objective'});
  }

  function rebuild(story, player) {
    storySettings = story?.S?.settings || storySettings;
    CUR=chartModel(story.S,STORY_PLACES);
    trackedFlags=story.S.flags||{};
    found.over=['V','X'].includes(CUR.st.overlook);found.city=CUR.city==='ruins';
    found.wet=regionSurveyed(CUR.exploration,5);found.emb=regionSurveyed(CUR.exploration,6);
    found.base=regionSurveyed(CUR.exploration,7)||!!trackedFlags.baseVisited;
    found.deep=regionSurveyed(CUR.exploration,8)||!!trackedFlags.deepwoodVisited;
    found.river=['V','X'].includes(CUR.st.silvan);
    const visited=id=>['V','X'].includes(CUR.st[id]);
    const areas=[[1,visited('silvan')],[2,found.city],[3,found.over],[4,visited('meadow')],[5,found.wet],[6,found.emb],[7,found.base],[8,found.deep],[10,regionSurveyed(CUR.exploration,10)],[12,regionSurveyed(CUR.exploration,12)],[13,regionSurveyed(CUR.exploration,13)],...[14,15,16,17,18,19,20,21,22,23,26].map(i=>[i,regionSurveyed(CUR.exploration,i)])];
    regionData=areas.filter(([,known])=>known).map(([id])=>[id,worldForChart?.(id)]).filter(([,info])=>info);
    const key=JSON.stringify([CUR.st,CUR.off,CUR.exploration,found,bounds,regionData.map(([id])=>id)]);
    if(key!==groundKey||!ground||!fogC||art.ready&&art.revision!==artRevision){
      groundKey=key;knowledge=chartKnowledge();buildGround();buildFog();
    }
    buildMarks(story, player); setTrackedTarget(tracked?.target,tracked?.label);
  }

  function resize() {
    const d = Math.min(2, devicePixelRatio || 1);
    if (W === innerWidth && H === innerHeight && d === dpr) return;
    dpr = d; W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr;
  }

  function render(t = performance.now() / 1000) {
    if (!CUR) return;
    const ft0 = performance.now();
    resize();
    t*=1000;
    LOOK = weatherLook(WXIN, TODIN);
    CENV = readChartEnv({ env: ENVIN, tod: TODIN, wx: WXIN, settings: storySettings, qualityOverride });

    // Update header weather + moon phase strip only when string changes
    const wxEl = document.getElementById('chart-wx');
    if (wxEl) {
      const info = CENV.moon.info;
      const wxKey = `${CENV.time.clockStr}|${CENV.time.phaseName}|${CENV.wx.label}|${Math.round(info.phase * 32)}`;
      if (!wxEl.firstChild || wxKey !== wxCache) {
        wxCache = wxKey;
        const mSvg = moonPhaseSvg(info.phase, { size: 14, lit: '#ece1c4', dark: '#0c1320', rim: '#8fb3c4', cls: 'chart-moon-ico' });
        wxEl.innerHTML = `${mSvg}<span>${CENV.time.clockStr} ${CENV.time.phaseName} · ${CENV.wx.label}</span>`;
        wxEl.title = info.logbookText;
      }
    }

    const hdrH = headerHeight();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // The same world-anchored cloud texture fills the entire viewport,
    // including outside the finite ground canvas. No rectangular sheet edge.
    buildCloudTile();
    const cloudOrigin=tf(X0,Y0);
    const cloudSize=CLOUD_SPAN*view.z;
    const cloudX=cloudOrigin[0]+Math.floor(-cloudOrigin[0]/cloudSize)*cloudSize;
    const cloudY=cloudOrigin[1]+Math.floor(-cloudOrigin[1]/cloudSize)*cloudSize;
    ctx.imageSmoothingEnabled=true;
    for(let x=cloudX;x<W;x+=cloudSize)for(let y=cloudY;y<H;y+=cloudSize)
      ctx.drawImage(cloudTile,x,y,cloudSize,cloudSize);

    if(art.ready&&art.revision!==artRevision)buildGround();
    const a=tf(X0,Y0),b=tf(X1,Y1);ctx.imageSmoothingEnabled=true;
    ctx.drawImage(ground,a[0],a[1],b[0]-a[0],b[1]-a[1]);
    if(lampLayer){ctx.save();ctx.globalCompositeOperation='screen';ctx.globalAlpha=.12+.78*CENV.weights.lampGlow;ctx.drawImage(lampLayer,a[0],a[1],b[0]-a[0],b[1]-a[1]);ctx.restore();}
    // Unobserved terrain dissolves into a layered atmospheric cloud bank. It is not a
    // coastline, and the mask is the same evidence model as before.
    ctx.globalAlpha=1;ctx.drawImage(fogC,a[0],a[1],b[0]-a[0],b[1]-a[1]);

    // Routes are evidence overlays, unlike speculative terrain; a reported road
    // should remain visible even when no ground observations establish its surroundings.
    drawRoutes(t,CENV);

    // Drifting cloud shadows + mist + weather overlay
    // The atlas records weather in the header, not simulated weather on the page.

    // Post-processing grade, vignette, grain, moon dial & compass
    drawFrame(t, CENV);
    drawGrid(CENV, hdrH);
    drawReportZones(t);
    // Registration ticks on the sheet, separate from the moving sector grid.
    ctx.save();
    ctx.fillStyle='rgba(175,193,180,.22)';
    for(let i=0;i<W;i+=12) ctx.fillRect(i,hdrH,1,i%60 ? 3 : 8);
    for(let i=hdrH;i<H;i+=12) ctx.fillRect(0,i,(i-hdrH)%60 ? 3 : 8,1);
    ctx.restore();

    // A fixed unobtrusive chart annotation clarifies that the shaded margins
    // signify missing observations, not an island boundary or surrounding water.
    ctx.save();
    ctx.font='700 10px Silk,monospace'; ctx.textAlign='left';
    ctx.fillStyle='rgba(210,222,206,.76)';
    ctx.fillText('SURVEY EXTENT · OPEN SECTOR',16,hdrH+32);
    ctx.font='10px Pix,monospace'; ctx.fillStyle='rgba(172,201,188,.76)';
    ctx.fillText('Shrouded ground: not surveyed',16,hdrH+48);
    ctx.fillText('Travel spacing is approximate',16,hdrH+63);
    ctx.restore();

    // Static ink markings, not a lit miniature world.
    // Printed chart marks stay still and never cast scene-like lamp glows.

    // Decluttered marks with progressive disclosure + zero-overlap collision pass (drawn crisp above grade/fog)
    for (const m of marks) m.box = null;
    placed = [];
    if (layerField || layerOld) {
      const visible = [];
      for (const m of marks) {
        if (m.sheet && !layerOld && m.k !== 'me') continue;
        if (!m.sheet && !layerField && m.k !== 'me') continue;
        if ((m.k === 'pin'||m.k==='track') && !layerField) continue;
        const [sx, sy] = tf(m.x, m.y);
        visible.push({ ...m, _ref: m, sx, sy });
      }
      const layout = layoutChartMarks(visible, {
        zoom: view.z,
        width: W,
        height: H,
        headerH: hdrH,
        footerH: 46,
        selectedId: sel,
        hoverId: hover,
        measureWidth: (txt, tier) => {
          const fs = tier === 0 ? 14 : tier <= 2 ? 13 : 12;
          ctx.font = `700 ${fs}px Pix,monospace`;
          return Math.ceil(ctx.measureText(txt).width) + 30;
        },
      });
      // Draw lowest priority first so selected/hovered/You draw cleanly on top
      const drawOrder = layout.filter(p => p.mode !== 'hidden' && p.box).reverse();
      for (const pl of drawOrder) {
        pl.m = pl.m._ref;
        drawPlacedMark(pl, t, CENV);
        placed.push(pl.box);
      }
    }

    const ms = performance.now() - ft0;
    perfStats.lastFrameMs = +ms.toFixed(2);
    perfStats.avgFrameMs = +(perfStats.avgFrameMs ? perfStats.avgFrameMs * 0.85 + ms * 0.15 : ms).toFixed(2);
  }

  // ---------- view + input: drag to pan, wheel or pinch to zoom, tap a mark, double-click to pin ----------
  function zoom(f, px = innerWidth / 2, py = innerHeight / 2) {
    const w = innerWidth, h = innerHeight, bx = view.x + (px - w / 2) / view.z, by = view.y + (py - h / 2) / view.z;
    view.z = Math.min(26, Math.max(1.8, view.z * f));
    view.x = bx - (px - w / 2) / view.z; view.y = by - (py - h / 2) / view.z;
  }
  function reset(){
    const points=[[-34,-31],[34,32],...ROUTES.sheetRoad.pts];
    for(const [p,r] of chartKnowledge().holes){points.push([p[0]-r,p[1]-r],[p[0]+r,p[1]+r]);}
    for(const m of marks)if(m.k!=='pin'&&m.k!=='me')points.push([m.x,m.y]);
    const minX=Math.min(...points.map(p=>p[0])),maxX=Math.max(...points.map(p=>p[0]));
    const minY=Math.min(...points.map(p=>p[1])),maxY=Math.max(...points.map(p=>p[1]));
    const z=Math.max(1.8,Math.min(11,(innerHeight-150)/(maxY-minY+9),(innerWidth-48)/(maxX-minX+9)));
    Object.assign(view,{x:(minX+maxX)/2,y:(minY+maxY)/2,z});
  }
  function centre() { reset(); if(!found.over&&!found.river&&!found.city&&!found.wet&&!found.emb){view.x=0;view.y=1;view.z=Math.max(3.6,Math.min(15,innerHeight/49,innerWidth/57));} const m = marks.find(m => m.id === 'me'); if (m && Math.hypot(m.x, m.y) > 20) { view.x = m.x; view.y = m.y; } }
  function centreOnMe() { const m = marks.find(m => m.id === 'me'); if (m) { view.x = m.x; view.y = m.y; } }
  function focus(id) {
    const hitM = marks.find(m => m.id === id); if(!hitM)return;
    view.x = hitM.x; view.y = hitM.y; view.z = Math.max(view.z, id === 'station' ? 12.5 : 10.5);
    sel = hitM.id; on.select?.(hitM);
  }
  function toggle(name) { layers[name] = !layers[name]; layerOld = layers.old; layerField = layers.field; return layers[name]; }
  const hit = e => [...marks].reverse().find(m => m.box && e.clientX >= m.box[0] && e.clientX <= m.box[0] + m.box[2] && e.clientY >= m.box[1] && e.clientY <= m.box[1] + m.box[3]);
  const touches = new Map(); let moved = 0, gap = 0;
  cv.addEventListener('pointerdown', e => { if (!touches.size) moved = 0; touches.set(e.pointerId, [e.clientX, e.clientY]); gap = 0; try { cv.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } cv.classList.add('drag'); });
  cv.addEventListener('pointermove', e => {
    const was = touches.get(e.pointerId);
    if (!was) { const h = hit(e); hover = h ? h.id : null; cv.style.cursor = h ? 'pointer' : ''; return; }
    touches.set(e.pointerId, [e.clientX, e.clientY]); const dx = e.clientX - was[0], dy = e.clientY - was[1]; moved += Math.abs(dx) + Math.abs(dy);
    if (touches.size > 1) { const [p, q] = [...touches.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (gap && d) zoom(d / gap, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); gap = d; moved += 9; return; }
    view.x -= dx / view.z; view.y -= dy / view.z;
  });
  const lift = e => {
    if (!touches.delete(e.pointerId)) return;
    gap = 0; if (touches.size) return;
    cv.classList.remove('drag');
    if (e.type === 'pointerup' && moved < 8) { const h = hit(e); sel = h ? h.id : null; on.select?.(h || null); }
  };
  cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);
  cv.addEventListener('wheel', e => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX, e.clientY); }, { passive: false });
  cv.addEventListener('dblclick', e => on.pin?.([view.x + (e.clientX - innerWidth / 2) / view.z, view.y + (e.clientY - innerHeight / 2) / view.z]));

  return {
    el, view, layers, on, rebuild, render, zoom, reset, centre, centreOnMe, focus, toggle, gridRef, setTrackedTarget,
    setQualityTier(t) { qualityOverride = t === null || t === undefined ? null : Math.max(0, Math.min(2, Math.round(+t))); },
    moonLogbookHtml() { return moonLogbookLine(ENVIN, TODIN); },
    get env() { return CENV; },
    get perf(){return {...perfStats,...sceneStats};},
    get overheadReady(){return art.ready;},
    get items() { return marks; },
    get model() { return CUR; },
    get look() { return LOOK; },
  };
}
