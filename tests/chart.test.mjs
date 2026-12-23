// node --test tests/chart.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  chartModel,
  weatherLook,
  MAJOR_PLACES,
  markTier,
  markPriority,
  layoutChartMarks,
  countOverlaps,
} from '../src/station/story/chart_model.js';
import {
  CHART_MOON_CYCLE_DAYS,
  moonPhaseInfo,
  moonPhaseSvg,
  moonHudIcon,
  moonLogbookLine,
  readChartEnv,
  worldDirToChartDir,
} from '../src/env/chart_env.js';
import { createDayNight } from '../src/station/day_night.js';
import { PLACES } from '../src/station/story/content.js';

// Use the production chart positions; do not duplicate the old compressed map.
import { REGION as PRODUCTION_REGION, project as projectChart } from '../src/station/story/map3d.js';
const REGION=Object.fromEntries(Object.entries(PRODUCTION_REGION).map(([id,r])=>[id,r.at]));
const P0=(x,z)=>projectChart(0,x,z,{});
function buildRealisticItems(z, W = 1280, H = 720, vx = 0, vy = 10) {
  const tf = ([x, y]) => [(x - vx) * z + W / 2, (y - vy) * z + H / 2];
  const states = {
    station: 'X', block_w: 'X', block_e: 'R', trail: 'V', road: 'V',
    meadow: 'V', silvan: 'S', overlook: 'V', city: 'X',
  };
  const items = [];
  for (const [id, p] of Object.entries(PLACES)) {
    const pt = p.x !== undefined ? P0(p.x, p.z) : REGION[p.map];
    const [sx, sy] = tf(pt);
    items.push({ id, sx, sy, n: p.n, k: states[id] || 'R', state: 'visited' });
  }
  const [px0, py0] = tf([-12, 12]);
  const [px1, py1] = tf([18, 24]);
  const [mx, my] = tf(P0(-6.5, 13.5));
  items.push({ id: 'pin0', sx: px0, sy: py0, n: 'Pin 1', k: 'pin', state: 'pin' });
  items.push({ id: 'pin1', sx: px1, sy: py1, n: 'Pin 2', k: 'pin', state: 'pin' });
  items.push({ id: 'me', sx: mx, sy: my, n: 'You', k: 'me', state: 'me' });
  return items;
}

test('label collision pass produces 0 overlaps at default, far, and close zooms', () => {
  for (const [label, z, vx, vy] of [
    ['far', 5.2, 4, 20],
    ['default', 9.2, 0, 10],
    ['close', 16.0, -4, 4],
  ]) {
    const items = buildRealisticItems(z, 1280, 720, vx, vy);
    const placed = layoutChartMarks(items, { zoom: z, width: 1280, height: 720 });
    assert.equal(countOverlaps(placed), 0, `${label} zoom should have 0 overlaps`);
    const me = placed.find(p => p.id === 'me');
    assert.ok(me && me.mode === 'full', `${label} zoom keeps You visible as full label`);
  }

  // Also test tightly stacked pins & narrow mobile viewport
  const stacked = [
    { id: 'me', sx: 195, sy: 340, n: 'You', k: 'me', state: 'me' },
    { id: 'pin0', sx: 198, sy: 342, n: 'Pin 1', k: 'pin', state: 'pin' },
    { id: 'pin1', sx: 200, sy: 344, n: 'Pin 2', k: 'pin', state: 'pin' },
    { id: 'pin2', sx: 196, sy: 338, n: 'Pin 3', k: 'pin', state: 'pin' },
    { id: 'station', sx: 190, sy: 330, n: 'Relay station', k: 'X', state: 'verified' },
    { id: 'block_w', sx: 192, sy: 345, n: 'West boulder barrier', k: 'X', state: 'verified' },
  ];
  const mobile = layoutChartMarks(stacked, { zoom: 9.2, width: 390, height: 780 });
  assert.equal(countOverlaps(mobile), 0, 'stacked marks on mobile viewport have 0 overlaps');
});

test('progressive disclosure and visual hierarchy prioritize You > pins > major verified > minor', () => {
  assert.ok(MAJOR_PLACES.has('station') && MAJOR_PLACES.has('city'));
  assert.equal(markTier({ id: 'me', k: 'me' }), 0);
  assert.equal(markTier({ id: 'pin0', k: 'pin' }), 1);
  assert.equal(markTier({ id: 'station', k: 'X' }), 2);
  assert.equal(markTier({ id: 'silvan', k: 'S' }), 3);
  assert.equal(markTier({ id: 'block_w', k: 'X' }), 4);

  assert.ok(markPriority({ id: 'me', k: 'me' }) > markPriority({ id: 'pin0', k: 'pin' }));
  assert.ok(markPriority({ id: 'pin0', k: 'pin' }) > markPriority({ id: 'station', k: 'X' }));
  assert.ok(markPriority({ id: 'station', k: 'X' }) > markPriority({ id: 'block_w', k: 'X' }));
  assert.ok(markPriority({ id: 'block_w', k: 'R' }, 'block_w') > markPriority({ id: 'me', k: 'me' }, 'block_w'));

  // Far zoom hides minor route/barrier markers unless selected
  const farItems = buildRealisticItems(5.0, 1280, 720, 4, 20);
  const far = layoutChartMarks(farItems, { zoom: 5.0, width: 1280, height: 720 });
  assert.equal(far.find(p => p.id === 'block_w').mode, 'hidden');
  assert.equal(far.find(p => p.id === 'station').mode, 'full');

  const farSel = layoutChartMarks(farItems, { zoom: 5.0, width: 1280, height: 720, selectedId: 'block_w' });
  assert.equal(farSel.find(p => p.id === 'block_w').mode, 'full');

  // Default zoom shows major landmarks as full labels and minor barriers as compact pins
  const defItems = buildRealisticItems(9.2, 1280, 720, 0, 25);
  const def = layoutChartMarks(defItems, { zoom: 9.2, width: 1280, height: 720 });
  assert.equal(def.find(p => p.id === 'station').mode, 'full');
  assert.equal(def.find(p => p.id === 'city').mode, 'full');
  assert.equal(def.find(p => p.id === 'block_w').mode, 'compact');

  // Close zoom promotes minor landmarks to full labels
  const closeItems = buildRealisticItems(16.0, 1280, 720, -4, 4);
  const close = layoutChartMarks(closeItems, { zoom: 16.0, width: 1280, height: 720 });
  assert.equal(close.find(p => p.id === 'block_w').mode, 'full');
  assert.equal(countOverlaps(close), 0);
});

test('16-day moon cycle info, SVG, HUD icon, and next-full-moon logbook line', () => {
  assert.equal(CHART_MOON_CYCLE_DAYS, 16);

  const newMoon = moonPhaseInfo(0.0);
  assert.equal(newMoon.name, 'New moon');
  assert.equal(newMoon.roundedDays, 8);
  assert.match(newMoon.logbookText, /Next full moon in 8 days/);

  const firstQ = moonPhaseInfo(0.25);
  assert.equal(firstQ.name, 'First quarter');
  assert.equal(firstQ.roundedDays, 4);
  assert.match(firstQ.logbookText, /Next full moon in 4 days/);

  const fullMoon = moonPhaseInfo(0.5);
  assert.equal(fullMoon.name, 'Full moon');
  assert.equal(fullMoon.isFullNow, true);
  assert.equal(fullMoon.roundedDays, 0);
  assert.match(fullMoon.logbookText, /Full moon.*Next full moon in 16 days/);

  const lastQ = moonPhaseInfo(0.75);
  assert.equal(lastQ.name, 'Last quarter');
  assert.equal(lastQ.roundedDays, 12);
  assert.match(lastQ.logbookText, /Next full moon in 12 days/);

  // SVG & HUD / Logbook HTML helpers
  for (const p of [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875]) {
    const svg = moonPhaseSvg(p);
    assert.ok(svg.startsWith('<svg') && svg.endsWith('</svg>'));
  }
  const hud = moonHudIcon({ moon: { phase: 0.25 } });
  assert.match(hud, /hud-moon/);
  assert.match(hud, /Next full moon in 4 days/);

  const logLine = moonLogbookLine({ moon: { phase: 0.25 } });
  assert.match(logLine, /pgs-moon/);
  assert.match(logLine, /First quarter · Next full moon in 4 days/);
  assert.doesNotMatch(logLine, /immune|veil|true world|alternate sky|yesterday|tomorrow|tonight/i);
});

test('readChartEnv prefers ENV contract, falls back to TOD/WX, and quality tier 0 drops bloom & grain', () => {
  // ENV contract direct read
  const customDensity = (u, v) => 0.42;
  const fromEnv = readChartEnv({
    env: {
      time: { hour: 0.5, day: 4, phaseName: 'NIGHT' },
      sun: { dir: [0, -0.5, 0.86], up: false, elev: -0.5, color: 0x334466, intensity: 0 },
      moon: { dir: [-0.2, 0.3, 0.93], up: true, phase: 0.5, illum: 1, color: 0x88aadd, intensity: 0.9 },
      key: { dir: [-0.2, 0.3, 0.93], body: 'moon', color: 0x88aadd, intensity: 0.85, shadowStrength: 0.7 },
      cloud: { coverage: 0.6, density: customDensity, speed: 1.4, dirx: 0.8, dirz: 0.6 },
      wx: { name: 'storm', rain: 0.9, wet: 1, fog: 0.5, mist: 0.4, storm: 0.95, lightning: 0.8, flash: 0.2 },
      wind: { dirx: 0.8, dirz: 0.6, speed: 3.1, gust: 0.8 },
      quality: { tier: 0 },
    },
  });
  assert.equal(fromEnv.key.body, 'moon');
  assert.equal(fromEnv.cloud.densityFn, customDensity);
  assert.equal(fromEnv.wx.storm, 0.95);
  assert.equal(fromEnv.quality.tier, 0);
  assert.equal(fromEnv.quality.enableBloom, false);
  assert.equal(fromEnv.quality.enableGrain, false);
  assert.equal(fromEnv.grade.grainAlpha, 0);
  assert.equal(fromEnv.quality.cloudLayers, 1);

  // Fallback to TOD & WX across noon vs midnight
  const todDay = createDayNight({ search: '?hour=12.5' });
  const todNight = createDayNight({ search: '?hour=0.5&moon=0.5' });
  const clearWx = { name: 'clear', label: 'CLEAR', cloud: 0.1, rain: 0, wet: 0, fogW: 0, windNow: 1 };

  const envDay = readChartEnv({ tod: todDay, wx: clearWx });
  const envNight = readChartEnv({ tod: todNight, wx: clearWx });
  assert.equal(envDay.key.body, 'sun');
  assert.equal(envNight.key.body, 'moon');
  assert.ok(envDay.weights.daylight > 0.9);
  assert.ok(envNight.weights.night > 0.9);
  assert.ok(envDay.grade.vignetteAlpha < envNight.grade.vignetteAlpha, 'night vignette stronger than day');
  assert.ok(envDay.grade.grainAlpha < envNight.grade.grainAlpha, 'night grain stronger than day');
  assert.ok(envNight.weights.lampGlow > envDay.weights.lampGlow, 'lamps glow at night, not clear noon');
  assert.equal(envDay.quality.enableBloom, true);
  assert.equal(envDay.quality.enableGrain, true);

  // Chart light direction is unit-length
  const cdir = worldDirToChartDir([0.5, 0.4, 0.76]);
  assert.ok(Math.abs(Math.hypot(...cdir) - 1) < 1e-5);
});

test('chartModel knowledge-fog and unlock semantics remain unchanged', () => {
  const fresh = chartModel({ places: { station: { state: 'verified' } } }, PLACES);
  assert.equal(fresh.city, 'none');
  assert.equal(fresh.river, false);
  assert.equal(fresh.routes.cityRoute.show, false);
  assert.deepEqual(fresh.fog, [['station', 30]]);

  const mid = chartModel({
    places: {
      station: { state: 'verified' },
      meadow: { state: 'visited' },
      silvan: { state: 'scouted' },
      city: { state: 'reported' },
    },
  }, PLACES);
  assert.equal(mid.city, 'ring');
  assert.equal(mid.river, true);
  assert.equal(mid.routes.trail.known, true); // derived from meadow visited
  assert.equal(weatherLook({ rain: 0.5 }).rainN, 110);
});

test('survey terrain is open, and unobserved land never receives a terrain reveal', async () => {
  const { surveyRelief,surveyCoverage,trackedChartPoint,project }=await import('../src/station/story/map3d.js');
  const holes=[[[0,0],30]];
  assert.equal(surveyCoverage(0,0,holes),1);
  assert.equal(surveyCoverage(60,0,holes),0);
  assert.equal(surveyCoverage(-60,0,holes),0);
  assert.equal(surveyCoverage(100,70,[]),0);
  assert.equal(surveyCoverage(38,44,holes),0);
  assert.ok(surveyCoverage(38,44,[...holes,[[38,44],17]])>.99);
  const values=Array.from({length:16},(_,i)=>surveyRelief(8+68*Math.cos(i*Math.PI/8),14+58*Math.sin(i*Math.PI/8)));
  assert.ok(Math.max(...values)-Math.min(...values)>.3,'former circular ridge perimeter has varied open relief');
  const bounds={2:{x0:-10,x1:10,z0:-10,z1:10},8:{x0:-10,x1:10,z0:-10,z1:10}};
  const city={map:2,room:-1,x:3,z:4};
  assert.equal(trackedChartPoint(city,{st:{}},bounds),null);
  assert.equal(trackedChartPoint(city,{st:{city:'R'}},bounds),null);
  assert.deepEqual(trackedChartPoint(city,{st:{city:'V'}},bounds),project(2,3,4,bounds));
  assert.equal(trackedChartPoint({map:0,room:1,x:3,z:4},{},bounds),null);
  assert.equal(trackedChartPoint({map:8,room:-1,x:1,z:1},{},bounds),null);
  assert.ok(trackedChartPoint({map:8,room:-1,x:1,z:1},{},bounds,{deepwoodVisited:true}));
  assert.equal(trackedChartPoint({map:0,room:-1,x:Infinity,z:4},{},bounds),null);
});

test('unverified route only draws schematic links to an approximate reported fix', async()=>{
  const {reportedChartLink}=await import('../src/station/story/map3d.js');
  assert.equal(reportedChartLink([1,2],[20,30],null),null);
  assert.deepEqual(reportedChartLink([1,2],[20,30],[-4,5]),[[1,2],[16,35]]);
  assert.equal(reportedChartLink([1,2],[20,30],[Infinity,0]),null);
});

test('hand-inked atlas supplies distinct landmarks in one stable palette without game sprite imports', async()=>{
 const {surveyGlyphPixels,SURVEY_INK}=await import('../src/station/story/survey_art.js');
 const keys=['bld_relay_station','bld_water_tower','bld_watchtower','bld_residential_cottage','bld_maintenance_depot','bld_utility_shed','bld_checkpoint_booth','bld_ruined_building','fol_round_canopy_tree','fol_slim_canopy_tree','rok_01','fol_tall_wild_grass'];
 const colors=new Set(Object.values(SURVEY_INK)), ids=new Set();
 for(const [i,key] of keys.entries()){
  const g=surveyGlyphPixels(key,i);
  assert.equal(g.cells.length,g.w*g.h);
  assert.ok(g.cells.some(c=>c===null));
  assert.ok(g.cells.some(c=>c===SURVEY_INK.ink||c===SURVEY_INK.deep));
  assert.ok(g.cells.every(c=>c===null||colors.has(c)));
  assert.deepEqual(g,surveyGlyphPixels(key,i),'fixed atlas has no time or random animation');
  ids.add(JSON.stringify(g));
 }
 assert.equal(ids.size,keys.length,'all landmark classes retain recognizable distinct marks');
});

test('atlas paper corridors reveal only explicitly charted route ribbons',async()=>{
 const {surveyCoverage}=await import('../src/station/story/map3d.js');
 const holes=[[[0,0],10],[[30,0],10]];
 assert.equal(surveyCoverage(15,0,holes),0);
 assert.ok(surveyCoverage(15,0,holes,[[[0,0],[30,0],4.4]])>.95);
 assert.equal(surveyCoverage(15,10,holes,[[[0,0],[30,0],4.4]]),0);
});

test('native atlas landmark plans are detailed, deterministic authored vector commands without bitmap dependencies',async()=>{
 const {inkLandmarkPlan,surveyInkStrokes}=await import('../src/station/story/survey_ink.js');
 const keys=['bld_relay_station','bld_water_tower','bld_watchtower','bld_residential_cottage','bld_maintenance_depot','bld_utility_shed','bld_checkpoint_booth','bld_ruined_building','rok_01'];
 const plans=keys.map((k,i)=>inkLandmarkPlan(k,i));
 for(const [i,p] of plans.entries()){
  assert.ok(p.cmd.length>25, 'detailed vector plan '+keys[i]);
  assert.deepEqual(p,inkLandmarkPlan(keys[i],i));
  assert.ok(p.cmd.every(c=>['line','path','poly','ellipse'].includes(c.op)));
 }
 assert.equal(new Set(plans.map(p=>JSON.stringify(p))).size,keys.length);
 const o={x0:-6,y0:-6,x1:6,y1:6,elevation:(x,y)=>.46+x*.03+y*.01,region:()=>({sheet:0,meadow:0,city:0,silvan:.5}),nearRoute:()=>false,step:.72};
 const a=surveyInkStrokes(o);assert.ok(a.hatch.length>0&&a.wood.length>0);
 assert.deepEqual(a,surveyInkStrokes(o));
 for(const s of a.hatch)assert.ok(s.dx*.03+s.dy*.01<0,'etched strokes follow true downslope gradient');
 assert.equal(surveyInkStrokes({...o,nearRoute:()=>true}).hatch.length,0);
});

test('native ridge profiles follow supplied elevation; flat ground never grows an imaginary peak',async()=>{
 const {surveyRidgeProfiles}=await import('../src/station/story/survey_ink.js');
 const flat=surveyRidgeProfiles({x0:-4,x1:4,rows:[0],elevation:()=>.20});
 assert.ok(flat[0].points.every(p=>p.y===0));
 const hill={x0:-4,x1:4,rows:[0,2],elevation:(x,y)=>.25+.8*Math.exp(-((x-1)**2)/3)*(.9+y*.04)};
 const crest=surveyRidgeProfiles(hill);
 assert.deepEqual(crest,surveyRidgeProfiles(hill));
 assert.ok(Math.min(...crest[0].points.map(p=>p.y))<-6);
 const peak=crest[0].points.reduce((a,b)=>a.y<b.y?a:b);
 assert.ok(Math.abs(peak.x-1)<1.6);
});

test('overhead environmental chart is limited to audited existing game imagery and crops tree canopies',async()=>{
 const {OVERHEAD_ROOF_PATHS,OVERHEAD_NATIVE_KEYS,STATION_CHART_FALLBACK,canopyCrop}=await import('../src/station/story/overhead_map_art.js');
 const {existsSync,readFileSync}=await import('node:fs');
 for(const path of OVERHEAD_ROOF_PATHS){assert.match(path,/^assets\/game\/architecture\/(office|fuel|warehouse|cottage|ruin|shop)\/roof\.png$/);assert.ok(existsSync(new URL('../'+path,import.meta.url)));}
 for(const key of OVERHEAD_NATIVE_KEYS){
  assert.match(key,/^(tile_(grass|soil|pave|asphalt)[0-3]|fol_[a-z_]+|rok_\d\d)$/);
  const path='../assets/game/'+key+(key.startsWith('tile_')?'.jpg':'.png');
  assert.ok(existsSync(new URL(path,import.meta.url)),path);
 }
 assert.ok(canopyCrop('fol_wide_branching_tree',100,100)[3]<canopyCrop('fol_dense_bush',100,100)[3]);
 assert.equal(STATION_CHART_FALLBACK.station.x,-14);assert.equal(STATION_CHART_FALLBACK.station.z,-14);
 const source=readFileSync(new URL('../src/station/story/overhead_map_art.js',import.meta.url),'utf8');
 assert.doesNotMatch(source,/chart_atlas|generated_images|https?:\/\//);
});


test('revised chart retains exact station projection while expanding schematic southbound travel',async()=>{
 const {REGION,project,trailChartPoints,ROUTES,gridRef,surveyCoverage}=await import('../src/station/story/map3d.js');
 assert.deepEqual(project(0,-14,-14,{}),[(-14*.866-14*.5)*.42,-(-14*.5+14*.866)*.42]);
 assert.ok(Math.hypot(...REGION[4].at)>40);
 assert.ok(Math.hypot(REGION[1].at[0]-REGION[4].at[0],REGION[1].at[1]-REGION[4].at[1])>55);
 assert.ok(REGION[5].at[1]>REGION[1].at[1]+30);
 assert.deepEqual(trailChartPoints(false).at(-1),REGION[4].at);
 assert.deepEqual(trailChartPoints(true).at(-1),REGION[1].at);
 assert.deepEqual(ROUTES.sheetRoad.pts,[project(0,-49,16.5,{}),project(0,49,16.5,{})]);
 const {readFileSync}=await import('node:fs');
 const source=readFileSync(new URL('../src/station/story/map3d.js',import.meta.url),'utf8');
 assert.doesNotMatch(source,/ROAD_CONTINUATIONS|drawRoadContinuations/,'no synthetic road extension overlay');
 for(const x of [-125,125])assert.equal(surveyCoverage(...project(0,x,16.5,{}),[[project(0,-14,-9,{}),30]]),0,'unknown road remains concealed');
 assert.notEqual(gridRef(0,180),gridRef(0,80),'expanded chart grid has additional rows');
});
test('overlook is an extensive irregular observed escarpment without prematurely revealing city',async()=>{
 const {overlookEscarpment}=await import('../src/station/story/overhead_map_art.js');
 const {REGION}=await import('../src/station/story/map3d.js');
 const {edge,foot}=overlookEscarpment(REGION[3].at);
 assert.ok(Math.hypot(edge.at(-1)[0]-edge[0][0],edge.at(-1)[1]-edge[0][1])>34,'substantial cliff edge');
 assert.ok(foot.some((p,i)=>Math.hypot(p[0]-edge[i][0],p[1]-edge[i][1])>5),'distinct face depth');
 assert.notDeepEqual(edge,foot);
 const reported=chartModel({places:{overlook:{state:'reported'}}},PLACES);
 assert.equal(reported.fog.some(([id])=>id==='overlook'),false);
 const scouted=chartModel({places:{overlook:{state:'scouted'}}},PLACES);assert.deepEqual(scouted.fog.find(([id])=>id==='overlook'),['overlook',11]);
 const visited=chartModel({places:{overlook:{state:'visited'}}},PLACES);assert.deepEqual(visited.fog.find(([id])=>id==='overlook'),['overlook',24]);
 assert.equal(visited.city,'none');assert.equal(visited.routes.cityRoute.show,false);
});

test('native layered chart clouds never disclose unknown ground or shade fully surveyed ground',async()=>{
 const {surveyCloudPixel}=await import('../src/station/story/map3d.js');
 const palette=[];
 for(let y=-80;y<185;y+=7)for(let x=-110;x<112;x+=7){
   const fog=surveyCloudPixel(x,y,0);
   assert.equal(fog[3],255);
   assert.equal(surveyCloudPixel(x,y,1)[3],0);
   assert.equal(surveyCloudPixel(x,y,.5)[3],128);
   assert.deepEqual(fog,surveyCloudPixel(x,y,0));
   assert.deepEqual(fog,surveyCloudPixel(x+256,y+256,0),"world-space cloud tile is seamless");
   assert.ok(fog.slice(0,3).every(c=>c>30&&c<155));
   assert.ok(Math.abs(fog[0]-surveyCloudPixel(x+.25,y,0)[0])<10,'soft continuous cloud edges');
   palette.push(fog[0]);
 }
 assert.ok(Math.max(...palette)-Math.min(...palette)>25,'clouds have visible tonal variation');
});
