// Actual production browser regression. No real user save and no state mutation during normal gameplay.
// Usage: QA_NODE_MODULES=/tmp/regression-qa/node_modules node tools/dev_diagnostics_browser.mjs [output_dir]
// All diagnostic controls use real buttons; cross-map travel is a test-only ordinary transition after a seeded legal checkpoint.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {fresh,exportSaveData} from '../src/station/story/core.js';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),out=path.resolve(process.argv[2]||path.join(root,'../diagnostics-qa'));
fs.mkdirSync(out,{recursive:true});
const req=createRequire(path.join(process.env.QA_NODE_MODULES||'/tmp/regression-qa/node_modules','../package.json'));
const {chromium}=req('playwright'),sp=req('@sparticuz/chromium');
const types={html:'text/html',js:'text/javascript',mjs:'text/javascript',css:'text/css',json:'application/json',png:'image/png',jpg:'image/jpeg',webp:'image/webp',svg:'image/svg+xml',woff2:'font/woff2',glb:'model/gltf-binary',ogg:'audio/ogg',mp3:'audio/mpeg'};
const srv=http.createServer((r,res)=>{try{let u=decodeURIComponent(new URL(r.url,'http://localhost').pathname);if(u==='/')u='/index.html';const p=path.resolve(root,'.'+u);if(!p.startsWith(root+'/')){res.writeHead(403);return res.end()}const st=fs.statSync(p);res.setHeader('Content-Type',types[path.extname(p).slice(1)]||'application/octet-stream');res.setHeader('Content-Length',st.size);fs.createReadStream(p).pipe(res)}catch{res.writeHead(404);res.end()}});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+srv.address().port,errors=[],stages=[];
const browser=await chromium.launch({executablePath:await sp.executablePath(),args:[...sp.args,'--enable-unsafe-swiftshader','--use-angle=swiftshader'],headless:true});

const snapshots=[];
let ctx,page;
const report=(label,data)=>{snapshots.push({label,data});console.log(label,JSON.stringify(data));fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({snapshots,errors},null,2));};
const context=async(pref,seed=null,holdBegin=false)=>{
 ctx=await browser.newContext({viewport:{width:800,height:450},deviceScaleFactor:1,reducedMotion:'reduce'});
 page=await ctx.newPage();
 page.on('pageerror',e=>errors.push(String(e)));page.on('requestfailed',r=>{if(r.url().startsWith(url))errors.push(r.url()+': '+r.failure()?.errorText)});page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(url))errors.push(r.status()+' '+r.url())});
 await ctx.addInitScript(({pref,seed,holdBegin})=>{if(!localStorage.getItem('qa:initialized')){localStorage.clear();if(seed)localStorage.setItem('drifter.auto',seed);if(pref)localStorage.setItem('drifter.settings',JSON.stringify(pref));localStorage.setItem('qa:initialized','1');}
  if(holdBegin){const timeout=window.setTimeout.bind(window);window.setTimeout=function(fn,ms,...args){if(typeof fn==='function'&&/G\.begin\(\)/.test(String(fn))){window.__qaHeldBegin=true;return timeout(fn,1500,...args);}return timeout(fn,ms,...args);};}
 },{pref,seed,holdBegin});
};
const ready=()=>page.waitForSelector('#menu [data-m="new"]',{state:'visible',timeout:240000});
const state=()=>page.evaluate(()=>{const w=window.__W,g=w?.G,s=g?.story.S;return {started:w?.started,map:w?.MAP,room:w?.room,x:w?.P.x,z:w?.P.z,busy:w?.busy,dev:s?.settings.dev,sandbox:g?.inDeveloperSandbox(),chapterOne:s?.flags.chapterOne===true,expanded:s?.flags.chapterExpanded===true,flags:JSON.stringify(s?.flags),done:JSON.stringify(s?.done),bag:JSON.stringify(s?.bag),objective:g?.objective()?.title,save:localStorage.getItem('drifter.auto'),prefs:localStorage.getItem('drifter.settings'),cine:document.body.classList.contains('cine'),diagnostics:w?.assetDiagnostics?.()||null,scene:w?.perf?.()};});
const collect=async label=>{const s=await state();report(label,{...s,save:s.save?'<present>':null});return s;};
const openDisplay=async()=>{await page.keyboard.press('o');await page.locator('#sui [data-a="mtab:Display"]').click({timeout:60000});const closed=page.locator('#sui details.devbox:not([open]) > summary');if(await closed.count())await closed.click();await page.locator('#sui [data-set-act="toggle:dev"]').waitFor({state:'visible',timeout:60000});};
const choose=async action=>page.locator('#sui [data-set-act="'+action+'"]').click({timeout:60000});
const checkSame=(a,b)=>{for(const k of ['map','room','flags','done','bag','objective'])assert.equal(a[k],b[k],k+' changed by diagnostics');assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<.05,'actor moved when toggling diagnostics');assert.equal(b.sandbox,false);};
const prefs={gfx:1,envTier:0,qShadows:false,qWeather:.25,qHalos:false,mute:true,vol:0,calm:true};
try{
 // A cold start with no save must retain the clean Chapter 1 helicopter intro both with and without diagnostics.
 for(const dev of [false,true]){
   await context({...prefs,dev},null,true);
   await page.goto(url+'/',{waitUntil:'domcontentloaded',timeout:180000});await ready();
   assert.equal((await state()).save,null);
   await page.locator('#menu [data-m="new"]').click({timeout:60000});
   // Deterministic race injection for builds still scheduling begin with a timeout.
   const pre=await page.evaluate(()=>({held:!!window.__qaHeldBegin,flags:__W.G.story.S.flags,save:localStorage.getItem('drifter.auto')}));
   if(pre.held) {
    const forced=await page.evaluate(()=>{__W.G.frame(.016,performance.now()/1000);return {save:localStorage.getItem('drifter.auto'),chapterExpanded:!!__W.G.story.S.flags.chapterExpanded};});
    if(!forced.chapterExpanded)assert.equal(forced.save,null,'first actual story frame wrote blank autosave before begin');
  }
   await page.waitForFunction(()=>__W?.started&&__W.G.story.S.flags.chapterExpanded&&document.body.classList.contains('cine'),null,{timeout:180000});
   const s=await collect('cold opening dev='+dev);assert.equal(s.sandbox,false);assert.equal(s.chapterOne,true);assert.equal(s.expanded,true);assert.equal(s.cine,true);assert.equal(s.save,null,'autosave before helicopter arrival');
   await ctx.close();ctx=null;
 }
 // Mid-game toggle: actual Continue from sealed Chapter 1 save, no diagnostic sandbox side effects.
 const S=fresh();Object.assign(S.flags,{chapterOne:true,chapterExpanded:true,arrived:true});S.player={map:0,room:-1,x:0,z:6}; Object.assign(S.settings,{...prefs,dev:false});S.time.hour=14;
 await context({...prefs,dev:false},exportSaveData(S),false);
 await page.goto(url+'/?nointro',{waitUntil:'domcontentloaded',timeout:180000});await ready();
 await page.locator('#menu [data-m="continue"]').click({timeout:60000});
 await page.waitForFunction(()=>__W?.started&&__W.MAP===0&&!__W.busy&&__W.G.story.S.flags.chapterExpanded,null,{timeout:180000});
 await openDisplay();
 const before=await collect('normal before toggle');assert.equal(before.dev,false);assert.equal(before.sandbox,false);assert.ok(before.objective,'missing objective before diagnostics');assert.ok(before.diagnostics,'overlay inspect hook missing');
 assert.equal(before.diagnostics.enabled,false);
 await choose('toggle:dev');
 await page.waitForFunction(()=>__W.assetDiagnostics?.().enabled===true,null,{timeout:60000});
 const on=await collect('diagnostics on');assert.equal(on.dev,true);checkSame(before,on);
 assert.ok(on.diagnostics.counts||on.diagnostics.refreshes>0,'diagnostic overlay failed to build');
 assert.equal(await page.evaluate(()=>__W.G.canTravel(6)),false,'diagnostics bypasses station quest gate');
 for(const flag of ['devPlacement','devOverlap','devOversize']){const b=page.locator('#sui [data-set-act="toggle:'+flag+'"]');assert.equal(await b.isVisible(),true);await choose('toggle:'+flag);await choose('toggle:'+flag);}
 await choose('toggle:dev');
 await page.waitForFunction(()=>__W.assetDiagnostics?.().enabled===false,null,{timeout:60000});
 const off=await collect('diagnostics off');assert.equal(off.dev,false);checkSame(before,off);
 await page.waitForTimeout(500);assert.equal((await state()).diagnostics.refreshes,off.diagnostics.refreshes,'disabled overlay keeps scanning');
 assert.equal(page.url().includes('nointro'),true,'unexpected reload / navigation');assert.equal((await state()).started,true);
 assert.equal(JSON.parse(off.prefs).dev,false);
 await page.keyboard.press('Escape');
 await page.waitForFunction(()=>__W?.G?.ui?.screen==null||!__W.G.ui.screen,null,{timeout:60000});
 await page.waitForFunction(()=>!__W.busy&&!!localStorage.getItem('drifter.auto'),null,{timeout:60000});
 // Verify real HUD appears, not just guide computed in JS.
 assert.equal(await page.getByText('DEVELOPER SANDBOX · NOT SAVING',{exact:true}).count(),0);
 await openDisplay();await choose('toggle:dev');await page.waitForFunction(()=>__W.assetDiagnostics?.().enabled===true,null,{timeout:60000});
 await page.keyboard.press('Escape');await collect('diagnostics on during normal gameplay');
 await ctx.close();ctx=null;
 // Stable legal checkpoint for ordinary public map transitions. No developer teleport.
 const M=fresh();Object.assign(M.flags,{chapterOne:true,chapterExpanded:true,arrived:true,relayChecked:true,survey:true});M.player={map:0,room:-1,x:0,z:6};
 Object.assign(M.settings,{...prefs,dev:true});M.time.hour=14;
 await context({...prefs,dev:true},exportSaveData(M),false);
 await page.goto(url+'/?nointro',{waitUntil:'domcontentloaded',timeout:180000});await ready();
 await page.locator('#menu [data-m="continue"]').click({timeout:60000});
 await page.waitForFunction(()=>__W?.started&&!__W.busy&&__W.assetDiagnostics?.().enabled===true,null,{timeout:180000});
 const station=await collect('map lifecycle station diagnostic on');
 assert.equal(station.map,0);assert.equal(station.sandbox,false);
 assert.equal(await page.evaluate(()=>__W.G.canTravel(6)),true,'fixture must admit legal embankment walk');
 await page.evaluate(()=>__W.travel(6,false,false));
 await page.waitForFunction(()=>__W.MAP===6&&!__W.busy&&__W.assetDiagnostics?.().enabled===true,null,{timeout:240000});
 const emb=await collect('map lifecycle embankment diagnostic on');assert.equal(emb.sandbox,false);assert.ok(emb.diagnostics.refreshes>station.diagnostics.refreshes,'transition failed to trigger new diagnostic frame');
 if(station.diagnostics.mapKey!=null&&emb.diagnostics.mapKey!=null)assert.notEqual(emb.diagnostics.mapKey,station.diagnostics.mapKey,'stale diagnostic map key');
 await openDisplay();await choose('toggle:dev');await page.waitForFunction(()=>__W.assetDiagnostics?.().enabled===false,null,{timeout:60000});await page.keyboard.press('Escape');
 await page.evaluate(()=>__W.travel(0,false,false));
 await page.waitForFunction(()=>__W.MAP===0&&!__W.busy&&__W.assetDiagnostics?.().enabled===false,null,{timeout:240000});
 const back=await collect('map lifecycle station diagnostic off');assert.equal(back.sandbox,false);
 await openDisplay();await choose('toggle:dev');await page.waitForFunction(()=>__W.assetDiagnostics?.().enabled===true,null,{timeout:60000});
 const restored=await collect('map lifecycle station diagnostics re-enabled');assert.equal(restored.sandbox,false);assert.ok(restored.diagnostics.refreshes>back.diagnostics.refreshes);
 if(restored.diagnostics.mapKey!=null&&station.diagnostics.mapKey!=null)assert.equal(restored.diagnostics.mapKey,station.diagnostics.mapKey,'return retains wrong diagnostics map');
 // Leave this fixture disposable; no hidden encounter route ever inspected.
 assert.deepEqual(errors,[]);console.log('Developer diagnostics browser regression PASS');
}catch(e){errors.push(String(e));console.error(e);process.exitCode=1}
finally{fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({snapshots,errors},null,2));if(ctx)await ctx.close();await browser.close();await new Promise(r=>srv.close(r));}
