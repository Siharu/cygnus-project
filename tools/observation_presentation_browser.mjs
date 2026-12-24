// Lightweight browser integration test for the actual station UI and CSS.
// This deliberately mounts production components against a plain fixture
// backdrop. It is not a full rendered-game screenshot or route playthrough.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const args=process.argv.slice(2),out=path.resolve(args[0]||path.join(ROOT,'../chapter-qa/observation_browser'));
fs.mkdirSync(out,{recursive:true});
const modules=process.env.QA_NODE_MODULES||'/tmp/regression-qa/node_modules',require=createRequire(path.join(modules,'../package.json'));
const {chromium}=require('playwright');const sp=require('@sparticuz/chromium');
const doc=`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/src/station/style.css"><link rel="stylesheet" href="/src/station/story/story.css"><link rel="stylesheet" href="/src/station/story/hud.css"><link rel="stylesheet" href="/src/station/story/items.css"><style>body{background:#172226}</style></head>
<body><div id="msg"></div><div id="pr"></div><div id="pn" class="hide"></div><div id="wx"></div><div id="st"></div><button id="help-btn"></button><script type="module">
import {createStory,createSaves} from '/src/station/story/core.js';
import {createUI} from '/src/station/story/ui.js';
const story=createStory(),saves=createSaves(localStorage),game={story,saves,connected:()=>true,canOpen:()=>true,mark(){},map:{on:{}}};
document.documentElement.style.setProperty('--text',1.3);document.documentElement.style.setProperty('--hud',1);
const ui=createUI(game);let confirmed=0,taken=0;const copy='Two sets of boot prints lead southwest, roughly in the direction of the ranger tower. I can’t say who left them or when.';
window.qa={ui,confirmed:()=>confirmed,taken:()=>taken,supply(){ui.open('inspect',{type:'supply',id:'water_bottle',title:'Water bottle',text:'Sealed drinking water.',def:{n:'Water bottle',cat:'Supplies',use:{water:.25}},canTake:()=>true,onTake(){taken++;return true}})},open(){ui.open('inspect',{type:'evidence',title:'Boot tracks',text:copy,confirmLabel:'Record tracks',onConfirm(){confirmed++}})},document(){ui.open('inspect',{type:'evidence',presentation:'document',title:'Station map',text:'A physical survey sheet. I cannot see a date.'})},long(){ui.open('inspect',{type:'evidence',title:'Field observation',text:copy.repeat(12),confirmLabel:'Record tracks',onConfirm(){confirmed++}})}};
window.addEventListener('keydown',e=>{if(ui.screen==='inspect'&&e.code==='Tab'){e.preventDefault();ui.itemFocus(e.shiftKey?-1:1);return;}if(ui.screen==='inspect'&&e.code==='Escape'){ui.close();e.preventDefault();}if(ui.screen==='inspect'&&['Home','End'].includes(e.code)){e.preventDefault();const paper=document.querySelector('.inspect-detail');paper.scrollTop=e.code==='Home'?0:paper.scrollHeight}});
window.qaReady=true;</script></body></html>`;
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.svg':'image/svg+xml'};
const server=await new Promise(resolve=>{const s=http.createServer((req,res)=>{
 const p=decodeURIComponent(new URL(req.url,'http://local').pathname);
 if(p==='/'){res.writeHead(200,{'Content-Type':'text/html'});return res.end(doc);}
 const f=path.resolve(ROOT,'.'+p);if(!f.startsWith(ROOT+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end();}
 res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res);
 });s.listen(0,'127.0.0.1',()=>resolve(s));});
const url='http://127.0.0.1:'+server.address().port;
const launch={headless:true,executablePath:await sp.executablePath(),args:sp.args.filter(a=>a!=='--hide-scrollbars'),ignoreDefaultArgs:['--hide-scrollbars']};
let browser;
const report=[],errors=[];
try{
 for(const [w,h] of [[640,360],[320,568],[390,844],[568,320],[960,540]].filter(([w,h])=>!args[1]||args[1]===w+'x'+h)){
  browser=await chromium.launch(launch);
  const ctx=await browser.newContext({viewport:{width:w,height:h},hasTouch:w<700,deviceScaleFactor:1});
  const page=await ctx.newPage();page.on('pageerror',e=>errors.push(String(e)));await page.goto(url);await page.waitForFunction(()=>window.qaReady);
  await page.evaluate(()=>qa.open());
  const measure=()=>page.evaluate(()=>{const surface=document.querySelector('.scene-observation'),root=surface.parentElement,paper=surface.querySelector('.inspect-detail'),p=paper.getBoundingClientRect(),r=root.getBoundingClientRect(),buttons=[...surface.querySelectorAll('button')].map(b=>{const q=b.getBoundingClientRect();return {name:b.textContent,x:q.x,y:q.y,width:q.width,height:q.height,bottom:q.bottom,right:q.right,hit:b.contains(document.elementFromPoint(q.x+q.width/2,q.y+q.height/2))}});return {root:[r.x,r.y,r.width,r.height],paper:[paper.scrollHeight,paper.clientHeight,paper.scrollTop],outline:getComputedStyle(surface).outlineStyle,buttons,textWidth:[paper.scrollWidth,paper.clientWidth],paperBottom:p.bottom}});
  const short=await measure(),allVisible=m=>m.buttons.every(b=>b.x>=0&&b.y>=0&&b.right<=w&&b.bottom<=h&&b.width>=44&&b.height>=44&&b.hit)&&m.root[1]>=h*.4;
  assert.ok(allVisible(short),JSON.stringify({w,h,short}));assert.equal(short.outline,'none');assert.equal(await page.evaluate(()=>qa.confirmed()),0);
  assert.equal(await page.locator('.inspect-slip').count(),0);
  if(w===640||w===390||w===568)await page.screenshot({path:path.join(out,`scene_caption_${w}x${h}.png`)});
  const press=label=>{const b=page.getByRole('button',{name:label});return w<700?b.tap():b.click();};
  await press('Leave it for now');assert.equal(await page.evaluate(()=>qa.confirmed()),0);
  await page.evaluate(()=>qa.open());await press('Record tracks');assert.equal(await page.evaluate(()=>qa.confirmed()),1);
  await page.evaluate(()=>qa.long());const long=await measure();assert.ok(allVisible(long));assert.ok(long.paper[0]>long.paper[1]);await page.keyboard.press('End');const last=await measure();assert.equal(last.paper[2],last.paper[0]-last.paper[1]);assert.ok(allVisible(last));await page.keyboard.press('Home');assert.equal((await measure()).paper[2],0);await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>qa.confirmed()),1);
  await page.evaluate(()=>qa.document());assert.equal(await page.locator('.document-view .inspect-slip').count(),1);assert.equal(await page.locator('.scene-observation').count(),0);
  if(w===640||w===390)await page.screenshot({path:path.join(out,`document_${w}x${h}.png`)});
  await page.keyboard.press('Escape');await page.evaluate(()=>qa.supply());
  await page.waitForFunction(()=>!!document.querySelector('.item-view .inspect-art img'));
  assert.equal(await page.locator('.item-view .inspect-art img').count(),1);
  assert.equal(await page.locator('.item-view .inspect-text').evaluate(e=>getComputedStyle(e).borderImageSource),'none');
  assert.equal(await page.evaluate(()=>qa.taken()),0);
  if(w===390)await page.screenshot({path:path.join(out,'physical_item_390x844.png')});
  await press('Leave it here');assert.equal(await page.evaluate(()=>qa.taken()),0);
  await page.evaluate(()=>qa.supply());await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.dataset.a),'inspect-take');await page.keyboard.press('Enter');assert.equal(await page.evaluate(()=>qa.taken()),1);
  report.push({viewport:[w,h],short,long,last,recorded:1,documentPreserved:true,itemArtPreserved:true,interaction:w<700?'touch':'click',keyboardTake:true});console.log('PASS',w,h);await ctx.close();await browser.close();
 }
 assert.equal(errors.length,0,errors.join('\n'));
}finally{if(browser?.isConnected())await browser.close();await new Promise(r=>server.close(r));fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({report,errors},null,2));}
