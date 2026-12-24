// Chapter 1 regression QA, no game-source edits. Local, offline game assets.
// Mode radio isolates the actual radio, handover, story, guide and CSS in a
// real browser. Mode world boots the actual game; position/story prerequisites
// are seeded in localStorage before load, not changed during input assertions.
// npm install --prefix /tmp/regression-qa playwright @sparticuz/chromium
// QA_NODE_MODULES=/tmp/regression-qa/node_modules node tools/chapter1_regression_browser.mjs --mode radio --out ../chapter-qa/radio
// No route overrides or state mutation after the initial saved fixture.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
import {createStory,fresh,exportSaveData} from '../src/station/story/core.js';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const args=process.argv.slice(2),opt=(n,d)=>args.includes(n)?args[args.indexOf(n)+1]:d;
const MODE=opt('--mode','all'),OUT=path.resolve(opt('--out',path.join(ROOT,'../chapter-qa')));fs.mkdirSync(OUT,{recursive:true});
const modules=process.env.QA_NODE_MODULES || '/tmp/regression-qa/node_modules';
const require=createRequire(path.join(modules,'../package.json'));
let pw;try{pw=require('playwright')}catch{pw=await import('playwright')}
let launch={args:['--disable-gpu-sandbox','--no-sandbox','--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'],headless:true};
if(process.env.QA_CHROMIUM)launch.executablePath=process.env.QA_CHROMIUM;
else try{const sp=require('@sparticuz/chromium');launch={executablePath:await sp.executablePath(),args:[...sp.args,'--enable-unsafe-swiftshader','--use-angle=swiftshader'],headless:true}}catch{}
const TYPES={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.ttf':'font/ttf','.woff2':'font/woff2','.glb':'model/gltf-binary','.ogg':'audio/ogg','.mp3':'audio/mpeg','.wav':'audio/wav'};
const RAD_DOC=`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/src/station/style.css"><link rel="stylesheet" href="/src/station/story/story.css"><link rel="stylesheet" href="/src/station/story/radio.css"><style>body{background:#10171a}</style></head><body><script type="module">
import {createStory,createSaves} from '/src/station/story/core.js';
import {currentGuide} from '/src/station/story/guide.js';
import {createRadio} from '/src/station/story/radio.js';
import {handover} from '/src/station/story/handover.js';
const saves=createSaves(localStorage),story=createStory(saves.latest());
document.documentElement.style.setProperty('--text',story.S.settings.text);document.documentElement.style.setProperty('--hud',story.S.settings.hud);
const save=()=>saves.write('auto',story.S);
let radio;
radio=createRadio({story,handover,audio:()=>null,connected:()=>true,signal:()=>({bars:5,label:'STRONG'}),calm:()=>true,onChange:save});
window.qa={snapshot:()=>JSON.parse(JSON.stringify(story.S)),guide:()=>currentGuide(story.S,{map:0,room:0}),open:()=>radio.open('hq_missing')};
window.addEventListener('keydown', e=>{if(e.code==='Tab'){e.preventDefault();radio.focusStep(e.shiftKey?-1:1);return}if(['ArrowUp','ArrowDown','PageUp','PageDown','Home','End'].includes(e.code)){e.preventDefault();radio.scroll(e.code);return}if(e.code==='Escape')radio.close();else if(e.code==='KeyE'&&!e.repeat)radio.advance();});
let last=performance.now();setInterval(()=>{const now=performance.now();story.tick(Math.min(.2,(now-last)/1000));last=now;},50);
radio.open('hq_missing'); window.qaReady=true;
</script></body></html>`;
const UI_DOC=`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="/src/station/style.css"><link rel="stylesheet" href="/src/station/story/story.css"><link rel="stylesheet" href="/src/station/story/hud.css"><link rel="stylesheet" href="/src/station/story/items.css"><style>body{background:#172226}#chart{position:absolute;inset:0;background:#1b3438}</style></head>
<body><div id="msg"></div><div id="pr"></div><div id="pn" class="hide"></div><div id="wx"></div><div id="st"></div><button id="help-btn"></button><script type="module">
import {createStory,createSaves} from '/src/station/story/core.js';
import {createUI} from '/src/station/story/ui.js';
import {unlocks} from '/src/station/story/guide.js';
const saves=createSaves(localStorage),story=createStory(saves.latest());
for (const id of ['meadow','silvan','overlook','city'])story.place(id,'visited');
const chart=document.createElement('div');chart.id='chart';chart.setAttribute('aria-label','QA fixture chart backdrop – no terrain renderer');
const map={el:chart,layers:{old:true,field:true},on:{},focus:id=>window.qa.focused=id,zoom:()=>{},reset:()=>{},centreOnMe:()=>{},toggle:()=>{}};
const game={story,saves,map,connected:()=>true,canOpen:()=>true,mark(){},openMap(){},applySettings(){document.documentElement.style.setProperty('--text',story.S.settings.text);document.documentElement.style.setProperty('--hud',story.S.settings.hud)},savePrefs(){localStorage.setItem('drifter.settings',JSON.stringify(story.S.settings))}};
game.applySettings();const ui=createUI(game);window.qa={ui,settings:()=>({...story.S.settings}),focus:null};
addEventListener('keydown',e=>{if(ui.screen==='inspect'&&['ArrowUp','ArrowDown','PageUp','PageDown','Home','End'].includes(e.code)){const paper=document.querySelector('#sui.s-inspect .inspect-detail');e.preventDefault();if(e.code==='Home')paper.scrollTop=0;else if(e.code==='End')paper.scrollTop=paper.scrollHeight;else paper.scrollTop+=e.code==='ArrowDown'?40:e.code==='ArrowUp'?-40:(e.code==='PageDown'?1:-1)*paper.clientHeight*.85;return}if(e.code==='Escape')ui.close();else if(e.code==='KeyG')ui.open('map');else if(e.code==='KeyO')ui.open('menu',{tab:'Audio'});});
setInterval(()=>ui.hudUpdate({show:true,tools:unlocks(story.S),guide:null,focused:false,noteable:'',companion:'',mode:'',helpEligible:false,stamina:1}),50);
ui.open('menu',{tab:'Audio'});window.qaReady=true;
</script></body></html>`;
const srv=await new Promise(res=>{const s=http.createServer((req,rsp)=>{const u=new URL(req.url,'http://x'),p=decodeURIComponent(u.pathname);if(p==='/__qa_ui'){rsp.writeHead(200,{'content-type':'text/html'});rsp.end(UI_DOC);return}if(p==='/__qa_radio'){rsp.writeHead(200,{'content-type':'text/html'});rsp.end(RAD_DOC);return}const f=path.resolve(ROOT,'.'+(p.endsWith('/')?p+'index.html':p));if(!(f===ROOT||f.startsWith(ROOT+path.sep))){rsp.writeHead(403);rsp.end();return;}fs.stat(f,(e,st)=>{if(e||!st.isFile()){rsp.writeHead(404);rsp.end();return}rsp.writeHead(200,{'Content-Type':TYPES[path.extname(f).toLowerCase()]||'application/octet-stream','Content-Length':st.size});const stream=fs.createReadStream(f);stream.on('error',()=>rsp.destroy());stream.pipe(rsp)})});s.listen(0,'127.0.0.1',()=>res(s));});
const URL0='http://127.0.0.1:'+srv.address().port;
const reports=[],errors=[],shots=[];
let browser=await pw.chromium.launch(launch);
const shot=async(page,name)=>{const f=path.join(OUT,name+'.png');await page.screenshot({path:f,timeout:30000});shots.push(f);};
const check=async(name,f)=>{try{const detail=await f();reports.push({name,ok:true,detail});console.log('PASS',name,JSON.stringify(detail??''));}catch(e){reports.push({name,ok:false,error:e.message});console.error('FAIL',name,e.message)}};
function makeFixture(kind) {
 const s=createStory(fresh());for(const k of ['chapterOne','chapterExpanded','arrived'])s.flag(k);for(const k of ['control','equipment','briefing','cottage'])s.search(k);
 if(kind==='shu'){
  for(const k of ['stationReport','barking','bimoOut','bimoScoutDemo','bimoOutside','logbookReviewed'])s.flag(k);
  s.S.player={map:0,room:-1,x:-33.5,z:-3.6};
  assert.equal(!!s.S.flags.shuMet,false);
 }else if(kind.startsWith('barrier-')){
  // A save fixture places the actor on the open approach before inspection.
  // No road discovery flags/reports are introduced.
  s.S.player={map:0,room:-1,x:kind==='barrier-east'?29.5:-29.0,z:16.4};
 }else if(kind==='radio'){
  // The staged predecessor is obtained through the production story API:
  // a station report was sent and the unanswered HQ call is now incoming.
  const d=s.draft({type:'station'});s.transmit(d.id,true);s.tick(2);s.tick(6);
  assert.ok(s.S.msgs.find(m=>m.id==='hq_missing'));assert.equal(s.S.msgs.filter(m=>m.replyTo==='hq_missing').length,0);
  s.S.player={map:0,room:0,x:297.75,z:296.85};
 }else{
  // Staged prior progress unlocks the chart only, to exercise settings/chart
  // without forcing the entire chapter through slow cloud software WebGL.
  for(const k of ['stationReport','barking','bimoOut','bimoScoutDemo','bimoOutside','logbookReviewed','shuMet','wtower','wtch','survey','relayChecked','chosen','mapSeen'])s.flag(k);
  s.S.player={map:0,room:-1,x:-6.5,z:13.5};
 }
 Object.assign(s.S.settings,{gfx:1,envTier:0,qWeather:.3,qShadows:false,qHalos:false,mute:true,vol:0,calm:true,text:1.3,hud:1.3});
 return exportSaveData(s.S);
}
async function contextFor(kind,viewport,{hasTouch=false}={}){
 let ctx,page;
 try{if(!browser.isConnected())browser=await pw.chromium.launch(launch);ctx=await browser.newContext({viewport,hasTouch,deviceScaleFactor:1,reducedMotion:'reduce'});page=await ctx.newPage()}catch{if(browser.isConnected())await browser.close();browser=await pw.chromium.launch(launch);ctx=await browser.newContext({viewport,hasTouch,deviceScaleFactor:1,reducedMotion:'reduce'});page=await ctx.newPage()}
 page.on('pageerror',e=>{errors.push({kind,type:'page',error:e.message});console.log('PAGEERROR',kind,e.message)});
 page.on('requestfailed',r=>{if(r.url().startsWith(URL0))errors.push({kind,type:'request',error:r.url()+' '+r.failure()?.errorText})});
 page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(URL0))errors.push({kind,type:'response',error:r.status()+' '+r.url()})});
 // Initialize once: a reload must use the actual saved progression.
 const seed=makeFixture(kind);await ctx.addInitScript(({seed})=>{if(!localStorage.getItem('qa.seeded')){localStorage.setItem('drifter.auto',seed);localStorage.setItem('drifter.settings',JSON.stringify(JSON.parse(seed).settings));localStorage.setItem('qa.seeded','1');}},{seed});
 return {ctx,page};
}
const btn=(page,label)=>page.locator('#radio .answers button').filter({hasText:label}).first();
function q(page,k){return page.locator('#radio [data-question="'+k+'"]')}
async function inquiries(page){for(let i=0;i<15;i++){
 if(await q(page,'copy').count())return;
 const next=btn(page,/^Continue/);if(await next.count())await next.click();else{await page.waitForTimeout(200);}
 }throw Error('Not at question menu: '+await page.locator('#radio .answers').innerText());}
async function safeAction(page,key){assert.equal(await q(page,'copy').isEnabled(),key==='copy');await q(page,key).click();let back;
 for(let i=0;i<100;i++){
   back=btn(page,key==='copy'?/^End transmission/:/^Back to questions/);
   if(await back.count()){await back.click();return}
   const next=btn(page,/^Continue/);if(await next.count())await next.click();else if(await btn(page,/^Close link/).count())await page.waitForTimeout(150);
   else await page.waitForTimeout(150);
 }
 throw Error('response acknowledgement timed out for '+key+' '+await page.locator('#radio .answers').innerText().catch(()=>'(closed)'));}
async function rects(page){return page.evaluate(()=>{
 const selector='#radio .field-set, #radio .plate button, #radio .answers button';
 return [...document.querySelectorAll(selector)].map(e=>{let r=e.getBoundingClientRect();return {text:e.textContent.trim(),x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom,view:[innerWidth,innerHeight],hit:!!(e.disabled||e.contains(document.elementFromPoint(r.x+r.width/2,Math.min(innerHeight-2,r.y+r.height/2))))}})
})}
async function radio(){
 const {ctx,page}=await contextFor('radio',{width:960,height:540});
 try{
  await page.goto(URL0+'/__qa_radio');await page.waitForFunction(()=>window.qaReady);await inquiries(page);
  await check('radio-opening-controls-and-gate',async()=>{assert.equal(await q(page,'copy').isEnabled(),false);const n=await page.evaluate(()=>qa.snapshot().msgs.filter(m=>m.replyTo==='hq_missing').length);assert.equal(n,0);for(const k of ['who','when','what'])assert.equal(await q(page,k).isEnabled(),true);await page.keyboard.press('e');assert.equal(await page.evaluate(()=>qa.snapshot().msgs.filter(m=>m.replyTo==='hq_missing').length),0);await shot(page,'radio_opening_960x540');return await rects(page)});
  for(const [w,h] of [[320,568],[390,844],[568,320],[1280,720]]){
   await page.setViewportSize({width:w,height:h});await page.waitForTimeout(250);
   await check('radio-layout-'+w+'x'+h,async()=>{
    const data=await rects(page);const dialog=data[0];assert.ok(dialog.x>=-1&&dialog.y>=-1&&dialog.right<=w+1&&dialog.bottom<=h+1,'dialog clipped '+JSON.stringify(dialog));
    const rows=data.slice(1).filter(r=>r.text.match(/Who|How long|What did|Understood/i));assert.equal(rows.length,4);
    // A row may scroll in the dialogue, but its button must be retrievable,
    // stay inside horizontal bounds and retain at least a 44 px hit area.
    for(const k of ['who','when','what','copy']){await q(page,k).scrollIntoViewIfNeeded();const box=await q(page,k).boundingBox();assert.ok(box.x>=-1&&box.x+box.width<=w+1&&box.height>=44,'radio row hitbox '+k+' '+JSON.stringify(box));}
    await shot(page,'radio_footer_'+w+'x'+h);await q(page,'who').scrollIntoViewIfNeeded();await shot(page,'radio_opening_'+w+'x'+h);return rows;
   });
  }
  await check('radio-modal-focus-and-scroll',async()=>{
   await page.setViewportSize({width:320,height:568});await page.waitForTimeout(250);
   const scroll=()=>page.evaluate(()=>{const el=[...document.querySelectorAll('#radio .comms,#radio .field-set,#radio .rx-main,#radio .rx-text,#radio .rx-att')].find(e=>e.scrollHeight>e.clientHeight+1);return el&&{y:el.scrollTop,max:el.scrollHeight-el.clientHeight};});
   await page.keyboard.press('Home');const initial=await scroll();assert.equal(initial.y,0);
   await page.keyboard.press('PageDown');const pageDown=await scroll();assert.ok(pageDown.y>0);
   await page.keyboard.press('End');const end=await scroll();assert.ok(end.y>=end.max-2);
   await page.keyboard.press('Home');assert.equal((await scroll()).y,0);
   await q(page,'who').focus();const focused=[];
   for(let i=0;i<8;i++){await page.keyboard.press('Tab');const x=await page.evaluate(()=>({within:document.activeElement.closest('#radio')!==null,disabled:document.activeElement.disabled,text:document.activeElement.innerText}));assert.equal(x.within,true);assert.equal(x.disabled,false);assert.notEqual(x.text,'Understood.');focused.push(x.text);}
   await page.keyboard.press('Shift+Tab');assert.equal(await page.evaluate(()=>!!document.activeElement.closest('#radio')),true);
   assert.ok(focused.some(t=>t.includes('What did'))&&focused.some(t=>t.includes('Close link')));
   return {initial,pageDown,end,focused};
  });
  await page.setViewportSize({width:960,height:540});
  await check('radio-ask-what-first',async()=>{await safeAction(page,'what');await inquiries(page);assert.equal(await q(page,'what').isEnabled(),false);assert.equal(await q(page,'copy').isEnabled(),false);const s=await page.evaluate(()=>qa.snapshot());assert.equal(s.msgs.filter(m=>m.replyTo==='hq_missing').length,1);assert.equal(s.msgs.find(m=>m.id==='hq_missing_what').read,true);await shot(page,'radio_one_answer');return await page.evaluate(()=>qa.guide())});
  await check('radio-reload-after-question',async()=>{await page.reload();await page.waitForFunction(()=>window.qaReady);await inquiries(page);assert.equal(await q(page,'what').isEnabled(),false);assert.equal(await q(page,'copy').isEnabled(),false);assert.equal(await q(page,'who').isEnabled(),true);return await page.evaluate(()=>qa.guide())});
  await check('radio-ask-who-second',async()=>{await safeAction(page,'who');await inquiries(page);assert.equal(await q(page,'who').isEnabled(),false);assert.equal(await q(page,'copy').isEnabled(),false);return await page.evaluate(()=>qa.guide())});
  await check('radio-ask-when-third',async()=>{await safeAction(page,'when');await inquiries(page);for(const k of ['who','when','what'])assert.equal(await q(page,k).isEnabled(),false);assert.equal(await q(page,'copy').isEnabled(),true);const g=await page.evaluate(()=>qa.guide());assert.notEqual(g.title,'Search the station grounds');await shot(page,'radio_all_questions_asked');return g});
  await check('radio-understood-final-receipt',async()=>{await safeAction(page,'copy');await page.waitForSelector('#radio',{state:'detached'});const s=await page.evaluate(()=>qa.snapshot());assert.deepEqual(s.msgs.filter(m=>m.replyTo==='hq_missing').map(m=>m.replyKey),['what','who','when','copy']);assert.equal(s.msgs.find(m=>m.id==='hq_missing_copy').read,true);const g=await page.evaluate(()=>qa.guide());assert.equal(g.title,'Search the station grounds');return g});
 }finally{await ctx.close()}
}
async function slider(page,selector,key='vol'){
 const el=page.locator(selector+' input[data-set-range="'+key+'"]').first();await el.waitFor({state:'visible',timeout:30000});await el.scrollIntoViewIfNeeded();
 const metrics=await el.evaluate(e=>({appearance:getComputedStyle(e).appearance,h:e.getBoundingClientRect().height,w:e.getBoundingClientRect().width,fill:e.style.getPropertyValue('--range-fill'),name:e.labels?.[0]?.textContent,step:+e.step,max:+e.max,min:+e.min}));
 assert.equal(metrics.appearance,'none');assert.ok(metrics.h>=44);assert.ok(metrics.name);
 await el.focus();await el.press('End');assert.equal(Number(await el.inputValue()),metrics.max);await el.press('ArrowLeft');assert.equal(Number(await el.inputValue()),metrics.max-metrics.step);
 const got=await el.evaluate(e=>({fill:e.style.getPropertyValue('--range-fill'),aria:e.getAttribute('aria-valuetext'),value:+e.value}));assert.ok(Math.abs(parseFloat(got.fill)-100*(got.value-metrics.min)/(metrics.max-metrics.min))<1);assert.equal(got.aria,got.value+'%');
 return {...metrics,...got};
}
async function world(){
 const {ctx,page}=await contextFor('world',{width:800,height:450});
 try{
  await page.goto(URL0+'/?nointro',{waitUntil:'domcontentloaded',timeout:180000});
  await page.waitForSelector('#menu [data-m="settings"]',{state:'visible',timeout:180000});
  await check('live-title-slider',async()=>{await page.locator('#menu [data-m="settings"]').click();const g=await slider(page,'#tp','vol');await shot(page,'live_title_slider');return g});
  await check('live-title-mobile-slider',async()=>{
    await page.setViewportSize({width:390,height:844});await page.waitForTimeout(350);const g=await slider(page,'#tp','vol');await shot(page,'live_title_slider_390x844');return g;
  });
  await page.setViewportSize({width:800,height:450});await page.locator('#tp [data-p="back"]').click();await page.locator('#menu [data-m="continue"]').click();await page.waitForFunction(()=>window.__W?.started&&window.__W.G.unlocked().map&&!window.__W.busy,null,{timeout:180000});
  await check('live-game-slider',async()=>{
   await page.keyboard.press('o');await page.locator('#sui [data-a="mtab:Audio"]').click();const g=await slider(page,'#sui','volMusic');await shot(page,'live_game_slider');await page.keyboard.press('Escape');return g;
  });
  await check('live-chart-controls',async()=>{
   await page.keyboard.press('g');await page.waitForSelector('#sui.s-map header .m-focus',{state:'visible',timeout:45000});const data=[];
   for(const [w,h] of [[800,450],[390,844],[568,320],[320,568]]){
    await page.setViewportSize({width:w,height:h});await page.waitForTimeout(350);
    const d=await page.locator('#sui.s-map header .m-focus').evaluate(e=>({view:[innerWidth,innerHeight],overflowX:getComputedStyle(e).overflowX,overflowY:getComputedStyle(e).overflowY,scrollWidth:e.scrollWidth,clientWidth:e.clientWidth,scrollHeight:e.scrollHeight,clientHeight:e.clientHeight,select:getComputedStyle(e.querySelector('button')).userSelect,button:[...e.querySelectorAll('button')].map(b=>({t:b.textContent,w:b.getBoundingClientRect().width,h:b.getBoundingClientRect().height}))}));
    assert.ok(d.overflowY==='hidden'||d.overflowY==='clip','vertical scrollbar still possible '+JSON.stringify(d));assert.equal(d.select,'none');assert.ok(d.scrollHeight<=d.clientHeight+2,'nested vertical overflow '+JSON.stringify(d));
    await shot(page,'live_chart_'+w+'x'+h);data.push(d);
   }
   await page.keyboard.press('Escape');return data;
  });
  await check('live-overlay-queue-instrumentation',async()=>{
   await page.setViewportSize({width:800,height:450});await page.evaluate(()=>{__W.G.ui.announce('question','Where are they?');__W.G.ui.fieldToast('Bimo went inside.')});
   const visible=()=>page.evaluate(()=>['msg','h-unlock','snote'].filter(id=>{const e=document.getElementById(id),s=e&&getComputedStyle(e);return e&&e.getClientRects().length&&s.visibility!=='hidden'&&!e.hidden&&!e.classList.contains('hide')&&Number(s.opacity)>.08}));
   await page.waitForTimeout(450);const a=await visible();assert.ok(a.length===1&&a[0]==='msg','queue overlap '+JSON.stringify(a));await shot(page,'live_toast_field');
   await page.waitForTimeout(5000);const b=await visible();assert.ok(!b.includes('msg')&&b.length<=1,'queue overlap '+JSON.stringify(b));await shot(page,'live_toast_next');return {syntheticPresentationalTrigger:true,before:a,after:b};
  });
 }finally{await ctx.close()}
}
async function barrier(){
 for(const side of [opt('--side','east')]){
  const {ctx,page}=await contextFor('barrier-'+side,{width:640,height:360});
  try{
   await page.goto(URL0+'/?nointro',{waitUntil:'domcontentloaded',timeout:180000});await page.waitForSelector('#menu [data-m="continue"]',{state:'visible',timeout:180000});
   await page.locator('#menu [data-m="continue"]').click();await page.waitForFunction(()=>window.__W?.started&&!__W.busy,null,{timeout:120000});
   await check('road-'+side+'-actual-input',async()=>{
    const snap=()=>page.evaluate(()=>({x:__W.P.x,z:__W.P.z,near:__W.near&&{n:__W.near.n,side:__W.near.barrierSide,x:__W.near.x,z:__W.near.z},flags:__W.G.story.S.flags,places:__W.G.story.S.places,notes:__W.G.story.S.notes}));
    console.log('ROAD START',side,JSON.stringify(await snap()));
    await page.waitForFunction(()=>Math.abs(__W.P.x)>20,null,{timeout:120000});let before=await snap();console.log('ROAD SAVE RESTORED',side,JSON.stringify({x:before.x,z:before.z,near:before.near}));
    assert.equal(!!before.flags.boulders,false);assert.equal(!!before.flags.ridgeRoadObserved,false);assert.ok(!before.notes.some(n=>n.location==='block_e'||n.location==='block_w'));
    if(before.near?.side!==side){
     // Actual directional input from the approach, never teleport or set
     // interaction target. East is +x, West is -x with both iso keys.
     const keys=side==='east'?['d','s']:['w','a'];
     for(const k of keys)await page.keyboard.down(k);
     try{await page.waitForFunction(side=>__W.near?.barrierSide===side,side,{timeout:90000})}
     finally{for(const k of keys)await page.keyboard.up(k)}
    }
    before=await snap();assert.equal(before.near?.side,side,JSON.stringify(before.near));assert.ok(Math.hypot(before.x-before.near.x,before.z-before.near.z)<2.61);
    console.log('ROAD READY',side,JSON.stringify({x:before.x,z:before.z,near:before.near}));await page.keyboard.press('e');console.log('ROAD POST KEY',side,JSON.stringify(await snap()));await page.waitForFunction(()=>!!__W.G.story.S.flags.boulders,null,{timeout:120000});const after=await snap();
    const loc=side==='east'?'block_e':'block_w';assert.equal(after.places[loc]?.state,'verified');assert.ok(after.notes.some(n=>n.location===loc));
    if(side==='east'){assert.equal(after.flags.ridgeRoadObserved,true);assert.ok(after.notes.some(n=>n.id==='survey-ridge-road-obstruction'));}
    else assert.equal(!!after.flags.ridgeRoadObserved,false);
    const data={before:{x:before.x,z:before.z,near:before.near},after:{verified:after.places[loc]?.state,ridgeRoadObserved:!!after.flags.ridgeRoadObserved,notes:after.notes.filter(n=>n.location===loc).map(n=>n.id)}};
    console.log('ROAD VERIFIED',side,JSON.stringify(data));try{await shot(page,'actual_'+side+'_road_observation')}catch(e){data.captureError=e.message;}return data;
   });
  }finally{await ctx.close()}
 }
}
async function shu(){
 const {ctx,page}=await contextFor('shu',{width:640,height:360});
 try{
  await page.goto(URL0+'/?nointro',{waitUntil:'domcontentloaded',timeout:180000});await page.waitForSelector('#menu [data-m="continue"]',{state:'visible',timeout:180000});await page.locator('#menu [data-m="continue"]').click();await page.waitForFunction(()=>window.__W?.started&&!__W.busy,null,{timeout:180000});
  await check('shu-actual-interaction-and-release',async()=>{
   const snap=()=>page.evaluate(()=>({player:[__W.P.x,__W.P.z],near:__W.near&&{n:__W.near.n,p:__W.near.pal?.n},room:__W.room,phase:__W.interactionState,shu:__W.SHU&&{...__W.SHU.state,meshY:__W.SHU.mesh?.position.y},met:!!__W.G.story.S.flags.shuMet}));
   await page.waitForFunction(()=>__W.P.x<-25&&__W.near?.n?.includes('maintenance depot'),null,{timeout:45000});const door=await snap();assert.equal(door.met,false);
   await page.keyboard.press('e');await page.waitForFunction(()=>__W.room===9&&!__W.busy&&__W.SHU?.state?.x>200,null,{timeout:120000});console.log('SHU room entered',JSON.stringify(await snap()));
   // Real sprite click when in visual range, otherwise keyboard approach.
   const locate=()=>page.evaluate(()=>{for(let y=16;y<innerHeight-16;y+=8)for(let x=16;x<innerWidth-16;x+=8)if(__W.palAt(x,y)?.n==='Shu'&&document.elementFromPoint(x,y)?.tagName==='CANVAS')return [x,y];return null;});
   const inRange=()=>page.evaluate(()=>Math.hypot(__W.P.x-__W.SHU.state.x,__W.P.z-__W.SHU.state.z)<=4.4);
   if(!(await inRange())){await page.keyboard.down('d');await page.keyboard.down('s');try{await page.waitForFunction(()=>Math.hypot(__W.P.x-__W.SHU.state.x,__W.P.z-__W.SHU.state.z)<=4.4,null,{timeout:80000})}finally{await page.keyboard.up('d');await page.keyboard.up('s')}}
   const pos=await locate();if(pos)await page.mouse.click(...pos);else{
    await page.waitForFunction(()=>__W.near?.pal?.n==='Shu',null,{timeout:45000});
    await page.keyboard.press('e');
   }
   const pick=page.locator('#field-lines button').filter({hasText:'Pick up cat'});await pick.waitFor({state:'visible',timeout:45000});
   const initial=await snap();assert.equal(initial.met,false);await pick.click();console.log('SHU pickup input',JSON.stringify(await snap()));
   await page.waitForFunction(()=>__W.interactionState?.phase==='held'&&document.getElementById('field-lines'),null,{timeout:180000});
   const held=await snap();assert.equal(held.met,false);assert.equal(held.phase.phase,'held');console.log('SHU HELD',JSON.stringify(held));let captureErrors=[];
   try{await shot(page,'actual_shu_held')}catch(e){captureErrors.push(e.message);}
   for(let i=0;i<7;i++){const next=page.locator('#field-lines button').filter({hasText:/^Continue/}).first();if(await next.count())await next.click();else break;}
   const put=page.locator('#field-lines button').filter({hasText:'Put her down'});await put.waitFor({state:'visible',timeout:60000});await put.click();const lowering=await snap();console.log('SHU lowering input',JSON.stringify(lowering));assert.equal(lowering.met,false);
   await page.waitForFunction(()=>__W.G.story.S.flags.shuMet&&!__W.interactionState,null,{timeout:180000});const released=await snap();assert.equal(released.met,true);assert.equal(released.phase,null);assert.ok(Math.hypot(released.shu.x-held.phase.ground.x,released.shu.z-held.phase.ground.z)<.2,'cat release footprint moved too far');
   console.log('SHU RELEASED',JSON.stringify(released));try{await shot(page,'actual_shu_released')}catch(e){captureErrors.push(e.message);}
   return {door,initial,held,lowering,released,captureErrors};
  });
 }finally{await ctx.close()}
}
async function inspectOnly(){
 const {ctx,page}=await contextFor('world',{width:640,height:360});
 try{await page.goto(URL0+'/__qa_ui');await page.waitForFunction(()=>window.qaReady);
  await check('isolated-inspection-focus-art-not-fullscreen-border',async()=>{
   // Production observation/paper UI seeded as a presentation fixture;
   // a long note forces its scrollable reading surface to receive focus.
   await page.keyboard.press('Escape');
   await page.evaluate(()=>qa.ui.open('inspect',{title:'Road blockade',text:'The paved road ends at piled rocks. I could continue on foot along the unmarked path, but I wouldn’t send a vehicle this way.'}));
   const read=()=>page.locator('.inspect-surface').evaluate(e=>{const paper=e.querySelector('.inspect-detail'),text=e.querySelector('.specimen-note'),b=e.querySelector('button'),r=b.getBoundingClientRect(),p=paper.getBoundingClientRect();return {outline:getComputedStyle(e).outlineStyle,focus:document.activeElement.tagName,buttonOutline:getComputedStyle(b).outlineStyle,paper:[paper.scrollHeight,paper.clientHeight,paper.scrollTop],paperBottom:p.bottom,paperTop:p.top,text:[text.scrollWidth,text.clientWidth],button:{x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom,hit:b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}}});
   const m=await read();assert.equal(m.outline,'none');assert.equal(m.focus,'BUTTON');assert.notEqual(m.buttonOutline,'none');
   assert.ok(m.button.hit&&m.button.y>=0&&m.button.bottom<=360&&m.button.x>=0&&m.button.right<=640,'CTA clipped '+JSON.stringify(m));assert.ok(m.paperBottom<=m.button.y+1&&m.text[0]<=m.text[1]+1,'paper/button overlap or text x clips');await shot(page,'isolated_road_observation_cta_visible');
   await page.locator('.inspect-actions button').click();assert.equal(await page.locator('.inspect-surface').count(),0);
   await page.evaluate(()=>qa.ui.open('inspect',{title:'Long observation',text:'Read the field note carefully. The paved road is obstructed. '.repeat(18)}));
   const long=await read();assert.ok(long.paper[0]>long.paper[1]);assert.equal(long.paper[2],0);await page.keyboard.press('End');const last=await read();assert.ok(last.paper[2]>=last.paper[0]-last.paper[1]-2);assert.ok(last.button.hit&&last.button.bottom<=360);
   await page.keyboard.press('Home');assert.equal((await read()).paper[2],0);await shot(page,'isolated_long_observation_cta_visible');return {compact:m,long,afterScroll:last};
  });
 }finally{await ctx.close()}
}
async function uiOnly(){
 const {ctx,page}=await contextFor('world',{width:390,height:844},{hasTouch:true});
 try{
  await page.goto(URL0+'/__qa_ui');await page.waitForFunction(()=>window.qaReady);
  await check('isolated-game-slider-touch',async()=>{
   const e=page.locator('#sui input[data-set-range="vol"]');await e.scrollIntoViewIfNeeded();const r=await e.boundingBox();await page.touchscreen.tap(r.x+r.width*.3,r.y+r.height/2);const value=Number(await e.inputValue());assert.ok(value>=10&&value<=50,'touch did not alter actual range: '+value);
   const settings=await page.evaluate(()=>qa.settings());assert.equal(settings.vol,value/100);
   const data=await slider(page,'#sui','vol');assert.equal((await page.evaluate(()=>qa.settings())).vol,.95);await shot(page,'isolated_game_slider_touch');return {tap:value,...data};
  });
  await page.keyboard.press('Escape');await page.keyboard.press('g');
  for(const [w,h] of [[320,568],[390,844],[568,320],[800,450],[1280,720]]){
   await page.setViewportSize({width:w,height:h});await page.waitForTimeout(150);
   await check('isolated-chart-'+w+'x'+h,async()=>{
    const data=await page.locator('#sui.s-map header .m-focus').evaluate(e=>({view:[innerWidth,innerHeight],overflowY:getComputedStyle(e).overflowY,scrollWidth:e.scrollWidth,clientWidth:e.clientWidth,scrollHeight:e.scrollHeight,clientHeight:e.clientHeight,select:getComputedStyle(e.querySelector('button')).userSelect,buttons:[...e.querySelectorAll('button')].map(b=>({t:b.textContent,w:b.getBoundingClientRect().width,h:b.getBoundingClientRect().height}))}));
    assert.ok(['hidden','clip'].includes(data.overflowY));assert.equal(data.select,'none');assert.ok(data.scrollHeight<=data.clientHeight+2,'nested y overflow');
    for(const b of data.buttons)assert.ok(b.h>=44&&b.w>=44,'touch target undersize '+JSON.stringify(b));
    const station=page.locator('#sui [data-a="mfocus:station"]');await station.scrollIntoViewIfNeeded();await station.tap();assert.equal(await page.evaluate(()=>qa.focused),'station');
    // Verify normal keyboard focus traverses the scrollable strip.
    await station.focus();for(let i=0;i<4;i++)await page.keyboard.press('Tab');
    const key=await page.evaluate(()=>{const e=document.activeElement,b=e.getBoundingClientRect(),p=e.closest('.m-focus'),r=p?.getBoundingClientRect();return {a:e.dataset.a,scroll:p?.scrollLeft,bounds:r&&[b.left,b.right,r.left,r.right]}});
    assert.equal(key.a,'mfocus:city');assert.ok(key.bounds[0]>=key.bounds[2]-1&&key.bounds[1]<=key.bounds[3]+1,'last focus stays clipped '+JSON.stringify(key));
    await page.locator('#sui [data-a="mfocus:city"]').tap();assert.equal(await page.evaluate(()=>qa.focused),'city');data.keyboard=key;
    await shot(page,'isolated_chart_'+w+'x'+h);return data;
   });
  }
  await page.keyboard.press('Escape');await page.setViewportSize({width:800,height:450});
  await check('isolated-overlay-priority',async()=>{
   // Intentionally exercise competing notifications via public UI hooks;
   // this verifies presentation priority, not a story event.
   const active=()=>page.evaluate(()=>['msg','h-unlock','snote'].filter(id=>{const e=document.getElementById(id),s=e&&getComputedStyle(e);return e&&e.getClientRects().length&&s.visibility!=='hidden'&&!e.hidden&&!e.classList.contains('hide')&&Number(s.opacity)>.08}));
   await page.evaluate(()=>{
    window.overlayHistory=[];
    const read=()=>['msg','h-unlock','snote'].filter(id=>{const e=document.getElementById(id),s=e&&getComputedStyle(e);return e&&e.getClientRects().length&&s.visibility!=='hidden'&&!e.hidden&&!e.classList.contains('hide')&&Number(s.opacity)>.08});
    const iv=setInterval(()=>{const a=read(),text=a.map(id=>document.getElementById(id).textContent).join('|');if(a.length&&JSON.stringify(a)!==JSON.stringify(window.overlayHistory.at(-1)?.a))window.overlayHistory.push({a,text});},30);
    window.stopOverlayProbe=()=>clearInterval(iv);
    qa.ui.announce('question','Where are they?');qa.ui.fieldToast('Bimo went inside.')
   });await page.waitForTimeout(400);
   const first=await active();assert.deepEqual(first,['msg']);assert.equal(await page.locator('#msg').innerText(),'Bimo went inside.');await shot(page,'isolated_priority_field_toast');
   await page.waitForFunction(()=>window.overlayHistory.some(r=>r.a.includes('h-unlock')&&r.text.includes('Where are they?')),null,{timeout:20000});
   const history=await page.evaluate(()=>{window.stopOverlayProbe();return window.overlayHistory});assert.ok(history.every(r=>r.a.length===1),'competing overlay '+JSON.stringify(history));
   const second=history.find(r=>r.a.includes('h-unlock')).a;assert.deepEqual(second,['h-unlock']);if((await active()).includes('h-unlock'))await shot(page,'isolated_priority_question_toast');return {first,second,history,scope:'presentational fixture'};
  });
 }finally{await ctx.close()}
}
try{
 if(MODE==='all'||MODE==='radio')await radio();
 if(MODE==='all'||MODE==='ui')await uiOnly();
 if(MODE==='barrier')await barrier();
 if(MODE==='shu')await shu();
 if(MODE==='inspect')await inspectOnly();
 if(MODE==='all'||MODE==='world')await world();
}catch(e){reports.push({name:MODE+'-fatal',ok:false,error:e.stack});console.error(e)}
finally{await browser.close();await new Promise(r=>srv.close(r));fs.writeFileSync(path.join(OUT,'report.json'),JSON.stringify({scope:MODE,notes:'Radio uses real production modules in a lightweight browser fixture; world runs production index and renderer. Saves seeded only before first load. Overlay test intentionally calls presentation APIs; not full gameplay chronology.',reports,errors,shots},null,2));}
process.exitCode=reports.some(x=>!x.ok)||errors.length?1:0;
