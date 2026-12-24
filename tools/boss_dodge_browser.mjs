// Actual staged optional encounter input check. Normal C and movement input first;
// the optional --near-trigger switch stages a second fixture solely for the live
// pond animation on software-rendering test computers. No hidden entrance revealed.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {fresh,exportSaveData} from '../src/station/story/core.js';
import {SECRET_MAP,SECRET_SPAWN,SECRET_VISITED} from '../src/station/secret_access.js';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),out=path.resolve(process.argv[2]||path.join(root,'../boss-live'));
fs.mkdirSync(out,{recursive:true});
const require=createRequire(path.join(process.env.QA_NODE_MODULES||'/tmp/regression-qa/node_modules','../package.json')),{chromium}=require('playwright'),sp=require('@sparticuz/chromium');
const types={html:'text/html',js:'text/javascript',mjs:'text/javascript',css:'text/css',json:'application/json',png:'image/png',jpg:'image/jpeg',webp:'image/webp',svg:'image/svg+xml',woff2:'font/woff2',glb:'model/gltf-binary',ogg:'audio/ogg',mp3:'audio/mpeg'};
const srv=http.createServer((req,res)=>{try{let url=decodeURIComponent(new URL(req.url,'http://localhost').pathname);if(url==='/')url='/index.html';const p=path.resolve(root,'.'+url);if(!p.startsWith(root+'/')){res.writeHead(403);return res.end()}const st=fs.statSync(p);res.setHeader('Content-Type',types[path.extname(p).slice(1)]||'application/octet-stream');res.setHeader('Content-Length',st.size);fs.createReadStream(p).pipe(res)}catch{res.writeHead(404);res.end()}});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+srv.address().port,errors=[],stages=[];
const browser=await chromium.launch({executablePath:await sp.executablePath(),args:[...sp.args,'--enable-unsafe-swiftshader','--use-angle=swiftshader'],headless:true});
const ctx=await browser.newContext({viewport:{width:480,height:270},deviceScaleFactor:1,reducedMotion:'reduce'});
const page=await ctx.newPage();
page.on('pageerror',e=>errors.push(String(e)));page.on('requestfailed',r=>{if(r.url().startsWith(url))errors.push(r.url()+': '+r.failure()?.errorText)});page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(url))errors.push(r.status()+' '+r.url())});
const S=fresh();Object.assign(S.flags,{chapterOne:true,arrived:true,[SECRET_VISITED]:true,reportingStyle:'silent'});
S.player={map:SECRET_MAP,room:-1,...SECRET_SPAWN};
Object.assign(S.settings,{gfx:1,envTier:0,qShadows:false,qWeather:.25,qHalos:false,mute:true,vol:0,calm:true,dev:true});S.time.hour=14;
const seed=exportSaveData(S);await ctx.addInitScript(({seed})=>{localStorage.setItem('drifter.auto',seed);localStorage.setItem('drifter.settings',JSON.stringify(JSON.parse(seed).settings))},{seed});
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const read=()=>page.evaluate(()=>{const w=window.__W,p=w?.P;return {map:w?.MAP,busy:w?.busy,x:p?.x,z:p?.z,sneak:w?.G?.sneak,start:p?.rollStart,until:p?.rollUntil,dx:p?.rollDx,dz:p?.rollDz,rx:p?.rollX,rz:p?.rollZ,stamina:w?.G?.story?.S?.vit?.stamina,boss:w?.optionalEncounterTest,hp:w?.G?.story?.S?.vit?.hp,ui:w?.G?.ui?.screen};});
const record=(name,state)=>{stages.push({name,state});console.log(name,JSON.stringify(state));fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({stages,errors},null,2));};
async function until(predicate,timeout=90000){const end=Date.now()+timeout;let s;while(Date.now()<end){s=await read();if(predicate(s))return s;await delay(140);}throw Error('State wait failed: '+JSON.stringify(s));}
const keys=['c','w','a','s','d'];
try {
 await page.goto(url+'/?nointro&weather=clear',{waitUntil:'domcontentloaded',timeout:180000});
 await page.waitForSelector('#menu [data-m="continue"]',{state:'visible',timeout:240000});await page.locator('#menu [data-m="continue"]').click({timeout:60000});
 await page.waitForFunction(()=>window.__W?.started&&window.__W.MAP===9&&!window.__W.busy,null,{timeout:300000});
 let initial=await read();record('optional arena restored',initial);
 await page.keyboard.down('c');let held=await until(s=>s.sneak);record('hold C crouches',held);assert.equal(held.start,initial.start);
 await page.keyboard.up('c');let released=await until(s=>!s.sneak);assert.equal(released.start,initial.start);record('release C stands without roll',released);
 // Orient with ordinary movement first so the measured evasive route is clear.
 await page.keyboard.down('w');await until(s=>s.z<initial.z-.4);await page.keyboard.up('w');
 await page.keyboard.press('c',{delay:15});let roll=await until(s=>s.start>initial.start);record('tap C begins paid roll',roll);
 let end=await until(s=>!s.sneak&&Math.hypot(s.x-s.rx,s.z-s.rz)>=3.1);await delay(1200);end=await read();record('short roll travel',end);assert.ok(Math.hypot(end.x-end.rx,end.z-end.rz)<4.1);
 let s=end;
 // Over a minute of software-rendering wall time can equal only one second
 // of game time. The explicit optional fixture still requires ordinary input
 // to cross the real trigger; it does not assert that the entire approach ran.
 if(process.argv.includes('--near-trigger')){
  await page.evaluate(({x,z})=>{if(!window.__W.G.inDeveloperSandbox())throw Error('dev fixture required');window.__W.tp(x,z);},{x:SECRET_SPAWN.x,z:SECRET_SPAWN.z-16.6});
  record('staged near trigger (dev test only)',await read());
 }
 // Move toward the trigger using only live screen-relative keys.
 let heldKey=null,deadline=Date.now()+150000;
 while(Date.now()<deadline){
   s=await read();if(s.boss?.stage&&s.boss.stage!=='scenic')break;
   const next=s.x>SECRET_SPAWN.x+1.6?'a':s.x<SECRET_SPAWN.x-1.6?'d':'w';
   if(next!==heldKey){if(heldKey)await page.keyboard.up(heldKey);await page.keyboard.down(next);heldKey=next;}
   await delay(220);
 }
 if(heldKey)await page.keyboard.up(heldKey);
 record('approach result',s);assert.notEqual(s.boss?.stage,'scenic','trigger not reached within live approach budget');
 if(s.boss?.stage==='omen'||s.boss?.stage==='fall'){let stage=await until(q=>q.boss?.stage==='fall'||q.boss?.stage==='combat',180000);record('pond launch',stage);}
 const combat=await until(q=>q.boss?.stage==='combat',240000);record('arrival in combat',combat);
 assert.deepEqual(errors,[],'page/runtime errors during actual play');
 const cdp=await ctx.newCDPSession(page);try{const shot=await Promise.race([cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true}),delay(25000).then(()=>{throw Error('capture timeout')})]);fs.writeFileSync(path.join(out,'encounter.png'),Buffer.from(shot.data,'base64'));}catch(e){errors.push(String(e));}
} catch(e){errors.push(String(e));console.error(e);process.exitCode=1}
finally {for(const k of keys)try{await page.keyboard.up(k)}catch{}fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({stages,errors},null,2));await browser.close();await new Promise(r=>srv.close(r));}
