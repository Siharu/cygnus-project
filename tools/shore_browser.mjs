// Actual staged-save shoreline contact check; no teleport or save mutation after boot.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {fresh,exportSaveData} from '../src/station/story/core.js';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),out=path.resolve(process.argv[2]||path.join(root,'../quest-qa/shore-live'));
fs.mkdirSync(out,{recursive:true});
const require=createRequire(path.join(process.env.QA_NODE_MODULES||'/tmp/regression-qa/node_modules','../package.json')),{chromium}=require('playwright'),sp=require('@sparticuz/chromium');
const types={html:'text/html',js:'text/javascript',mjs:'text/javascript',css:'text/css',json:'application/json',png:'image/png',jpg:'image/jpeg',webp:'image/webp',svg:'image/svg+xml',woff2:'font/woff2',glb:'model/gltf-binary',ogg:'audio/ogg',mp3:'audio/mpeg'};
const srv=http.createServer((req,res)=>{try{let url=decodeURIComponent(new URL(req.url,'http://localhost').pathname);if(url==='/')url='/index.html';const p=path.resolve(root,'.'+url);if(!p.startsWith(root+'/')){res.writeHead(403);return res.end()}const st=fs.statSync(p);res.setHeader('Content-Type',types[path.extname(p).slice(1)]||'application/octet-stream');res.setHeader('Content-Length',st.size);fs.createReadStream(p).pipe(res)}catch{res.writeHead(404);res.end()}});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+srv.address().port,errors=[],stages=[];
const browser=await chromium.launch({executablePath:await sp.executablePath(),args:[...sp.args,'--enable-unsafe-swiftshader','--use-angle=swiftshader'],headless:true});
const ctx=await browser.newContext({viewport:{width:640,height:360},deviceScaleFactor:1,reducedMotion:'reduce'});
const page=await ctx.newPage();
page.on('pageerror',e=>errors.push(String(e)));page.on('requestfailed',r=>{if(r.url().startsWith(url))errors.push(r.url()+': '+r.failure()?.errorText)});page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(url))errors.push(r.status()+' '+r.url())});
const S=fresh();Object.assign(S.flags,{chapterOne:true,chapterExpanded:true,cliffRopeTied:true,cityVisited:true,beyond:true,arrived:true,encounter:true,chase:true,escaped:true,stationReport:true,reportingStyle:'silent'});
S.player={map:2,room:-1,x:17,z:1125};S.places.city={state:'visited',source:'My own visit'};
Object.assign(S.settings,{gfx:1,envTier:0,qShadows:false,qWeather:.25,qHalos:false,mute:true,vol:0,calm:true,dev:false});S.time.hour=14;
const seed=exportSaveData(S);await ctx.addInitScript(({seed})=>{localStorage.setItem('drifter.auto',seed);localStorage.setItem('drifter.settings',JSON.stringify(JSON.parse(seed).settings))},{seed});
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const read=()=>page.evaluate(()=>{const w=window.__W,p=w?.P;return {map:w?.MAP,room:w?.room,busy:w?.busy,x:p?.x,z:p?.z,view:w?.view,surface:w?.CITY?.surfaceAt(p.x,p.z),marks:w?.footfallState?.(),exploration:w?.G?.story?.S?.exploration?.[2],ui:w?.G?.ui?.screen,near:w?.near?.n};});
const record=(name,s)=>{stages.push({name,state:s});console.log(name,JSON.stringify(s));fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({stages,errors},null,2));};
try{
 await page.goto(url+'/?nointro&weather=clear',{waitUntil:'domcontentloaded',timeout:180000});
 await page.waitForSelector('#menu [data-m="continue"]',{state:'visible',timeout:240000});await page.locator('#menu [data-m="continue"]').click({timeout:60000});
 await page.waitForFunction(()=>window.__W?.started&&window.__W.MAP===2&&!window.__W.busy,null,{timeout:300000});
 let before=await read();record('actual_shore_restored',before);assert.equal(before.surface,'sand');assert.equal(before.marks.length,0);
 await page.keyboard.down('d');const until=Date.now()+90000;
 let after;while(Date.now()<until){after=await read();if(after.marks.length>=3)break;await delay(400);}
 await page.keyboard.up('d');after=await read();record('normal_walk',after);
 assert.ok(Math.hypot(before.x-after.x,before.z-after.z)>.7);assert.ok(after.marks.length>0);assert.ok(after.marks.every(m=>m.life>=17));
 assert.ok(after.exploration?.rows?.some(Boolean));assert.equal(after.surface,'sand');
 const cdp=await ctx.newCDPSession(page);
 try{const screenshot=await Promise.race([cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true}),delay(20000).then(()=>{throw Error('screenshot timeout')})]);fs.writeFileSync(path.join(out,'shore_tracks.png'),Buffer.from(screenshot.data,'base64'));}catch(e){console.log('capture limitation',String(e));errors.push(String(e));}
 console.log('Actual normal input and sand prints passed');
}catch(e){errors.push(String(e));console.error(e);process.exitCode=1;}
finally{try{await page.keyboard.up('d')}catch{}fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({stages,errors},null,2));await browser.close();await new Promise(r=>srv.close(r))}
