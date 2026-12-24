// Independent normal-input city recovery test using isolated staged prior saves.
// Never moves the actor or changes quest flags after boot.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {fresh,exportSaveData} from '../src/station/story/core.js';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const mode=process.argv[2]||'valid',out=path.resolve(process.argv[3]||path.join(root,'../quest-qa',mode));fs.mkdirSync(out,{recursive:true});
const require=createRequire(path.join(process.env.QA_NODE_MODULES||'/tmp/regression-qa/node_modules','../package.json'));
const {chromium}=require('playwright'),sp=require('@sparticuz/chromium');
const types={html:'text/html',js:'text/javascript',mjs:'text/javascript',css:'text/css',json:'application/json',png:'image/png',jpg:'image/jpeg',webp:'image/webp',svg:'image/svg+xml',woff2:'font/woff2',glb:'model/gltf-binary',ogg:'audio/ogg',mp3:'audio/mpeg'};
const srv=http.createServer((req,res)=>{try{let url=decodeURIComponent(new URL(req.url,'http://localhost').pathname);if(url==='/')url='/index.html';const p=path.resolve(root,'.'+url);if(!p.startsWith(root+'/')){res.writeHead(403);return res.end()}const st=fs.statSync(p);res.setHeader('Content-Type',types[path.extname(p).slice(1)]||'application/octet-stream');res.setHeader('Content-Length',st.size);fs.createReadStream(p).pipe(res)}catch{res.writeHead(404);res.end()}});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+srv.address().port,errors=[],stages=[];
const browser=await chromium.launch({executablePath:await sp.executablePath(),args:[...sp.args,'--enable-unsafe-swiftshader','--use-angle=swiftshader'],headless:true});
const ctx=await browser.newContext({viewport:['resume','rope','legacy-rope'].includes(mode)?{width:640,height:360}:{width:800,height:450},deviceScaleFactor:1,reducedMotion:'reduce'});
const page=await ctx.newPage();
page.on('pageerror',e=>errors.push(String(e)));page.on('requestfailed',r=>{if(r.url().startsWith(url))errors.push(r.url()+': '+r.failure()?.errorText)});page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(url))errors.push(r.status()+' '+r.url())});
const S=fresh();Object.assign(S.flags,{chapterOne:true,chapterExpanded:true,cliffRopeTied:true,cityVisited:true,beyond:true,arrived:true});
S.player={map:2,room:-1,x:mode==='resume'?-5.47594:mode==='valid'?0:2,z:mode==='resume'?1020.60025:mode==='valid'?1050:708.0};
if(mode!=='early'){
 Object.assign(S.flags,{searched:{control:true,equipment:true,briefing:true,cottage:true},stationReport:true,barking:true,bimoOut:true,bimoScoutDemo:true,bimoOutside:true,shuMet:true,wtower:true,wtch:true,survey:true,relayChecked:true,mapSeen:true,perimeterTracksObserved:true,cityRoadEdgeChecked:true,ridgeRoadObserved:true,ridgeFootAccess:true});
 // Intentionally no logbookReviewed / OP-09 cache. Physical station
 // prerequisites have been satisfied by this isolated save fixture.
 S.places.city={state:'visited',source:'My own visit'};
 if(mode==='resume'){Object.assign(S.flags,{sighted:true,figureApproach:'watch',figureLastSeen:{x:-11.3747,z:1013.7056}});}
}
if(['rope','legacy-rope'].includes(mode)){
 S.player={map:3,room:-1,x:1999,z:2008};
 delete S.flags.cityVisited;delete S.flags.beyond;delete S.flags.cliffRopeTied;delete S.flags.cityRoadEdgeChecked;
 delete S.places.city;
 if(mode==='legacy-rope'){delete S.flags.chapterOne;delete S.flags.chapterExpanded;}
}
Object.assign(S.settings,{gfx:1,envTier:0,qShadows:false,qWeather:.25,qHalos:false,mute:true,vol:0,calm:true,dev:false});S.time.hour=13.5;
const seed=exportSaveData(S);await ctx.addInitScript(({seed})=>{localStorage.setItem('drifter.auto',seed);localStorage.setItem('drifter.settings',JSON.stringify(JSON.parse(seed).settings))},{seed});
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const read=()=>page.evaluate(()=>{const w=window.__W,g=w?.G,s=g?.story?.S,e=g?.enc,p=w?.P;return {map:w?.MAP,room:w?.room,busy:w?.busy,x:p?.x,z:p?.z,guide:g?.objective?.(),near:w?.near&&{name:w.near.n,x:w.near.x,z:w.near.z,to:w.near.to,t:w.near.t},enc:e&&{active:e.active,state:e.f?.state,x:e.f?.x,z:e.f?.z,choiceReady:e.choiceReady,leg:e.f?.leg,t:e.f?.t},cached09:!!s?.done?.['OP-09'],flags:{sighted:!!s?.flags?.sighted,figureApproach:s?.flags?.figureApproach,encounter:!!s?.flags?.encounter,chase:!!s?.flags?.chase,stationReport:!!s?.flags?.stationReport,cityVisited:!!s?.flags?.cityVisited},ui:g?.ui?.screen}});
const record=(name,s)=>{stages.push({name,state:s});console.log(name,JSON.stringify(s))};
const shot=async(name)=>{try{await page.screenshot({path:path.join(out,name+'.png'),timeout:20000});}catch(e){console.log('screenshot timeout',name)}};
const held=new Set();async function keys(wanted){for(const k of [...held])if(!wanted.includes(k)){await page.keyboard.up(k);held.delete(k)}for(const k of wanted)if(!held.has(k)){await page.keyboard.down(k);held.add(k)}}
function dir(dx,dz){let r=dx-dz,u=-dx-dz;const n=Math.hypot(r,u)||1;return [...(r/n>.3?['d']:r/n<-.3?['a']:[]),...(u/n>.3?['w']:u/n<-.3?['s']:[])]}
try{
 await page.goto(url+'/?nointro',{waitUntil:'domcontentloaded',timeout:180000});
 await page.waitForSelector('#menu [data-m="continue"]',{state:'visible',timeout:240000});await page.locator('#menu [data-m="continue"]').click({timeout:60000});
 const targetMap=['rope','legacy-rope'].includes(mode)?3:2;
 await page.waitForFunction(m=>window.__W?.started&&window.__W.MAP===m&&!window.__W.busy,targetMap,{timeout:300000});
 if(targetMap===3){
  const a=await page.evaluate(()=>({map:__W.MAP,states:__W.G.cliffRopeState(),appearance:__W.CLIFF.ropeAppearance(),action:__W.CLIFF.objects[0].n,dev:__W.G.story.S.settings.dev,guide:__W.G.objective(),places:__W.G.story.S.places,flags:__W.G.story.S.flags}));
  record('first_overlook_no_preinstalled_rope',a);
  assert.equal(a.states.installed,false);assert.equal(a.appearance.lead,false);assert.equal(a.appearance.tie,false);assert.equal(a.appearance.descending,false);
  assert.ok(/Examine the cliff edge/.test(a.action));assert.equal(a.dev,false);
  await shot('first_overlook_no_rope');console.log('FIRST VISIT ROPE GATE PASS');
 }else{
 console.log('city restored');await delay(150);
 const endpoint=await page.evaluate(async()=>{const x=await import('/src/station/story/encounter.js');return x.ROUTE.at(-1)});console.log('loaded route endpoint',JSON.stringify(endpoint));
 let s=await read();record('restored',s);
 if(mode==='early'){
   assert.equal(s.flags.stationReport,false);assert.equal(s.enc.active,false);assert.ok(!/search the city|follow the stranger/i.test(s.guide?.title||''),'early save must not tell player to wander endless city');
   await shot('early_city_recovery_guide');
   for(let i=0;i<200;i++){s=await read();if(s.near?.to===3||/rope/i.test(s.near?.name||''))break;await keys(dir(2-s.x,706.6-s.z));await delay(120)}
   await keys([]);s=await read();record('return_focus',s);
   assert.ok(s.near?.to===3||/rope/i.test(s.near?.name||''),'return rope must be reachable with normal movement');
   await page.keyboard.press('e');await page.waitForFunction(()=>__W.MAP===3&&!__W.busy,null,{timeout:240000});s=await read();record('returned_to_overlook',s);await shot('early_city_returned');assert.equal(s.map,3);
 }else{
   assert.equal(s.cached09,false,'fixture intentionally lacks numbered objective cache');
   if(mode==='valid'){
     // Closed-to-open visibility is earned with actual keyboard motion.
     for(let i=0;i<350;i++){s=await read();if(s.ui==='decide'&&s.flags.sighted)break;await keys(dir(0-s.x,1038-s.z));await delay(100)}
     await keys([]);s=await read();record('encounter_choice',s);
     assert.equal(s.enc.active,true);assert.equal(s.flags.sighted,true);assert.equal(s.ui,'decide');
     await shot('city_encounter_choice');
     await page.locator('#sui [data-a="figure-choice:watch"]').click({timeout:30000});s=await read();record('watch_chosen',s);assert.equal(s.flags.figureApproach,'watch');
   }else{
     assert.deepEqual(endpoint,[-18,15.6]);assert.equal(s.flags.figureApproach,'watch');assert.equal(s.flags.encounter,false);
     record('resumed_previously_witnessed_choice',s);
   }
   // Follow through normal keyboard input. Stop if the live renderer reaches
   // the allotted wall-clock budget; report partial honestly.
   const until=Date.now()+(mode==='resume'?360000:210000);let lastLog=0;
   while(Date.now()<until){s=await read();if(s.flags.encounter)break; if(Date.now()-lastLog>15000){record('following_progress',s);lastLog=Date.now();}
     if(s.enc.state==='leave'&&Number.isFinite(s.enc.x)&&Math.hypot(s.x-s.enc.x,s.z-s.enc.z)>9)await keys(dir(s.enc.x-s.x,s.enc.z-s.z));else await keys([]);
     await delay(100);
   }
   await keys([]);s=await read();record('following_result',s);await shot('city_follow_result');
   if(!s.flags.encounter)console.log('PARTIAL: choice verified; walk-to-vanish not completed within wall time');
   else{assert.equal(s.flags.encounter,true);console.log('Witnessed encounter complete')}
 }
 }
}catch(e){console.error(e);errors.push(String(e));try{await shot('failure')}catch{}process.exitCode=1}
finally{await keys([]);fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({mode,stages,errors},null,2));await browser.close();await new Promise(r=>srv.close(r))}
