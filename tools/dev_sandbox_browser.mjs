// Production entry point, isolated staged save, normal settings buttons.
// Never expose the optional encounter's route or modify a real user save.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {fresh,exportSaveData} from '../src/station/story/core.js';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),out=path.resolve(process.argv[2]||path.join(root,'../dev-qa'));
fs.mkdirSync(out,{recursive:true});
const req=createRequire(path.join(process.env.QA_NODE_MODULES||'/tmp/regression-qa/node_modules','../package.json'));
const {chromium}=req('playwright'),sp=req('@sparticuz/chromium');
const types={html:'text/html',js:'text/javascript',mjs:'text/javascript',css:'text/css',json:'application/json',png:'image/png',jpg:'image/jpeg',webp:'image/webp',svg:'image/svg+xml',woff2:'font/woff2',glb:'model/gltf-binary',ogg:'audio/ogg',mp3:'audio/mpeg'};
const srv=http.createServer((r,res)=>{try{let u=decodeURIComponent(new URL(r.url,'http://localhost').pathname);if(u==='/')u='/index.html';const p=path.resolve(root,'.'+u);if(!p.startsWith(root+'/')){res.writeHead(403);return res.end()}const st=fs.statSync(p);res.setHeader('Content-Type',types[path.extname(p).slice(1)]||'application/octet-stream');res.setHeader('Content-Length',st.size);fs.createReadStream(p).pipe(res)}catch{res.writeHead(404);res.end()}});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+srv.address().port,errors=[],stages=[];
const browser=await chromium.launch({executablePath:await sp.executablePath(),args:[...sp.args,'--enable-unsafe-swiftshader','--use-angle=swiftshader'],headless:true});
const ctx=await browser.newContext({viewport:{width:800,height:450},deviceScaleFactor:1,reducedMotion:'reduce'});
const page=await ctx.newPage();
page.on('pageerror',e=>errors.push(String(e)));page.on('requestfailed',r=>{if(r.url().startsWith(url))errors.push(r.url()+': '+r.failure()?.errorText)});page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(url))errors.push(r.status()+' '+r.url())});
const S=fresh();Object.assign(S.flags,{chapterOne:true,chapterExpanded:true,arrived:true});
S.player={map:2,room:-1,x:0,z:1030};
Object.assign(S.settings,{gfx:1,envTier:0,qShadows:false,qWeather:.25,qHalos:false,mute:true,vol:0,calm:true,dev:false});
S.time.hour=14;
const seed=exportSaveData(S);const pref={...S.settings,dev:true};
await ctx.addInitScript(({seed,pref})=>{if(!localStorage.getItem('fixture-initialized')){localStorage.setItem('drifter.auto',seed);localStorage.setItem('drifter.settings',JSON.stringify(pref));localStorage.setItem('fixture-initialized','1');}},{seed,pref});
const state=()=>page.evaluate(()=>{const w=window.__W,g=w?.G;return {map:w?.MAP,room:w?.room,busy:w?.busy,dev:g?.story.S.settings.dev,sandbox:g?.inDeveloperSandbox(),wx:w?.WX.name,tools:g?.developerStatus?.(),actors:w?.ENEMIES.actors.map(a=>({kind:a.kind,tag:a.developerSpawned,visible:a.mesh.visible})),visited:g?.story.S.flags.cityUndergroundFound||false,save:localStorage.getItem('drifter.auto')};});
const record=(label,s)=>{const {save,...rest}=s;stages.push({label,state:rest,saveUnchangedFromFixture:save===seed});console.log(label,JSON.stringify(rest));fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({stages,errors},null,2));};
const choose=async action=>page.locator('#sui [data-set-act="'+action+'"]').click({timeout:60000});
async function openDisplay(){await page.keyboard.press('o');await page.locator('#sui [data-a="mtab:Display"]').click({timeout:60000});const closed=page.locator('#sui details.devbox:not([open]) > summary');if(await closed.count())await closed.click();await page.locator('#sui [data-set-act="toggle:dev"]').waitFor({state:'visible',timeout:60000});}
async function capture(name){try{const cdp=await ctx.newCDPSession(page);const result=await Promise.race([cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true}),new Promise((_,bad)=>setTimeout(()=>bad(Error('capture timed out')),25000))]);fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(result.data,'base64'));await cdp.detach();}catch(e){console.log('Capture limit',name,String(e));}}
try{
 await page.goto(url+'/?nointro',{waitUntil:'domcontentloaded',timeout:180000});
 console.log('started loading');await page.waitForSelector('#menu [data-m="continue"]',{state:'visible',timeout:240000});
 console.log('title loaded');await page.locator('#menu [data-m="continue"]').click({timeout:60000});
 await page.waitForFunction(()=>window.__W?.started&&__W.MAP===2&&!__W.busy&&__W.G?.story.S.settings.dev,null,{timeout:300000});
 let before=await state();record('normal diagnostics loaded',before);assert.equal(before.sandbox,false);
 await openDisplay();
 await choose('dev-weather:rain');
 let w=await state();record('forced rain',w);assert.equal(w.sandbox,true);assert.equal(w.wx,'rain');assert.equal(w.tools.weatherOverride,'rain');const sandboxSeed=w.save;
 await page.locator('#sui [data-set-act="dev-kind:skoth"]').scrollIntoViewIfNeeded();await capture('dev-weather-and-enemies');
 await choose('dev-kind:skoth');await choose('dev-number:2');await choose('dev-spawn');
 await page.waitForFunction(()=>__W.ENEMIES.developerCount===2&&__W.ENEMIES.actors.filter(a=>a.developerSpawned&&a.mesh.visible).length===2,null,{timeout:120000});
 let s=await state();record('actual two spawned actors',s);assert.equal(s.save,sandboxSeed);assert.equal(s.actors.length,2);await capture('dev-actors-live');
 await openDisplay();await choose('dev-clear');
 s=await state();record('test actors cleared',s);assert.equal(s.tools.enemyCount,0);assert.equal(s.save,sandboxSeed);
 await choose('dev-weather:auto');s=await state();assert.equal(s.tools.weatherOverride,'auto');record('dynamic weather restored',s);
 await choose('go:city_underground');
 await page.waitForFunction(()=>__W.MAP===2&&__W.room===9&&!__W.busy,null,{timeout:240000});
 s=await state();record('actual underground jump',s);assert.equal(s.visited,false);assert.equal(s.save,sandboxSeed);
 await openDisplay();await choose('toggle:dev');
 await page.locator('#sui [data-set-act="dev-end"]').waitFor({state:'visible',timeout:60000});
 assert.equal((await state()).sandbox,true);
 await choose('dev-end');
 await page.waitForSelector('#menu [data-m="continue"]',{state:'visible',timeout:240000});
 let after=await page.evaluate(()=>({save:localStorage.getItem('drifter.auto'),dev:JSON.parse(localStorage.getItem('drifter.settings')).dev}));
 record('return to normal title',after);assert.equal(after.save,sandboxSeed);assert.equal(after.dev,false);
 assert.deepEqual(errors,[]);console.log('Developer sandbox actual UI and save isolation PASS');
}catch(e){errors.push(String(e));console.error(e);process.exitCode=1}
finally{fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({stages,errors},null,2));await browser.close();await new Promise(r=>srv.close(r));}
