import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const SHOTS = opt('--shots');
const BLOCK = opt('--block');   // glob on the file name
const blockRe = BLOCK ? new RegExp('/' + BLOCK.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*') + '(\\?|$)') : null;
const blocked = u => blockRe && blockRe.test(u);
const MAPS = [3,2];
const RELAY_ROOMS = [0, 1, 2];
const HUB_ROOMS = ['cottage', 'booth', 'wtower', 'shed', 'depot', 'wtch', 'ruin'];
// hosts the game may reach for but does not need (fonts); failures there are not errors
const OPTIONAL_HOST = /fonts\.(googleapis|gstatic)\.com/;

async function loadPlaywright() {
  try { return await import('playwright'); } catch {}
  try {
    const g = createRequire(import.meta.url)('child_process').execSync('npm root -g').toString().trim();
    return await import(path.join(g, 'playwright', 'index.mjs'));
  } catch {}
  console.error('Playwright not found. Install it with: npm i -g playwright && npx playwright install chromium');
  process.exit(2);
}

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
function serve() {
  return new Promise(res => {
    const srv = http.createServer((req, rsp) => {
      let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (p.endsWith('/')) p += 'index.html';
      const f = path.join(ROOT, p);
      if (!f.startsWith(ROOT)) { rsp.writeHead(403); return rsp.end(); }
      fs.readFile(f, (e, buf) => {
        if (e) { rsp.writeHead(404); return rsp.end('not found'); }
        rsp.writeHead(200, { 'content-type': TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream' });
        rsp.end(buf);
      });
    });
    srv.listen(0, '127.0.0.1', () => res(srv));
  });
}

const { chromium } = await loadPlaywright();
const srv = opt('--url') ? null : await serve();
const URL0 = opt('--url') || `http://127.0.0.1:${srv.address().port}/`;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

const browser = await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
const page = await browser.newPage({ viewport: { width: 864, height: 486 } });
let stop = 'boot';
const problems = [];
const add = (kind, msg) => problems.push({ stop, kind, msg: String(msg).slice(0, 300) });
page.on('pageerror', e => add('page', e.message));
page.on('console', m => {
  const t = m.text();
  if (OPTIONAL_HOST.test(t) || /ERR_TUNNEL|ERR_NAME_NOT_RESOLVED/.test(t)) return;
  if (/GL Driver Message \(OpenGL, Performance/.test(t)) return;   // driver performance hints (software GL), not errors
  if (blockRe && /ERR_FAILED|Failed to load resource/.test(t)) return;   // the files we blocked on purpose
  if (m.type() === 'error') add('console', t);
  else if (/WebGL|GL_INVALID|GL ERROR/i.test(t)) add('webgl', t);
});
if (blockRe) await page.route(u => blocked(u.href), r => r.abort());
page.on('requestfailed', r => { if (!OPTIONAL_HOST.test(r.url()) && !blocked(r.url())) add('request', r.url() + ' ' + (r.failure()?.errorText || '')); });
page.on('response', r => { if (r.status() >= 400 && !OPTIONAL_HOST.test(r.url())) add('asset', r.status() + ' ' + r.url()); });


if(!SHOTS)throw Error('Supply --shots directory');
await page.addInitScript(()=>{
  const get=HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext=function(type,opts,...rest){
    const isGL=/^(webgl2?|experimental-webgl)$/.test(type);
    const ctx=get.call(this,type,isGL?{...opts,preserveDrawingBuffer:true}:opts,...rest);
    if(isGL&&ctx){window.__referenceGL=this;}
    return ctx;
  };
});
await page.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());
async function snap(name){
  const data=await page.evaluate(()=>{
    const cv=window.__referenceGL;if(!cv)throw Error('No WebGL canvas tracked');
    return cv.toDataURL('image/png');
  });
  const bytes=Buffer.from(data.split(',')[1],'base64');
  if(bytes.length<15000){
    console.log('Canvas too small; using compositor screenshot for '+name);
    const cdp=await page.context().newCDPSession(page);
    const shot=await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:false});
    fs.writeFileSync(path.join(SHOTS,name+'.png'),Buffer.from(shot.data,'base64'));
    await cdp.detach();return;
  }
  fs.writeFileSync(path.join(SHOTS,name+'.png'),bytes);
  console.log('Captured '+name+' '+bytes.length+' bytes');
}
async function weather(h,w){
  await page.evaluate(({h,w})=>{const W=window.__W;W.TOD.setHour(h);if(!W.WX.load({name:w,timer:300}))throw Error('weather '+w);W.WX.set(w,true);},{h,w});
  await page.waitForTimeout(2200);
}
try{
  await page.goto(URL0,{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.__W?.G,null,{timeout:120000});
  await page.evaluate(()=>{window.__W.G.story.S.settings.dev=true;window.__W.start();});
  await page.waitForTimeout(2500);
  for(let i=0;i<6;i++){await page.keyboard.press('Escape');await page.waitForTimeout(150);}
  for(const [m,name,h,w] of [[3,'overlook',17.4,'cloudy'],[2,'city',17.45,'overcast'],[0,'station',17.45,'overcast']]){
    stop=name;
    try{
      await page.evaluate(async m=>{if(window.__W.MAP!==m)await window.__W.travel(m);},m);
      await page.waitForFunction(m=>window.__W.MAP===m&&!window.__W.busy,m,{timeout:120000});
      console.log('Entered map '+m);
      await weather(h,w);
      if(m!==0){await snap(name);if(m===3){await weather(15,'overcast');await snap('overlook-overcast');}if(m===2){await weather(18.1,'cloudy');await snap('city-dusk');}}
    }catch(e){add('capture',String(e));console.error(name,e);}
  }
  stop='relay1-equipment';
  await page.waitForFunction(()=>window.__W.MAP===0&&!window.__W.busy,null,{timeout:120000});
  // Rooms are zero-based: 1 is the second floor, Equipment room.
  await page.evaluate(()=>window.__go(1));
  await page.waitForFunction(()=>window.__W.room===1&&!window.__W.busy,null,{timeout:120000});
  await weather(18.25,'rain');await snap('relay-second-floor');
  await weather(12,'overcast');await snap('relay-second-floor-overcast');
}finally{
  fs.writeFileSync(path.join(SHOTS,'diagnostics.json'),JSON.stringify(problems,null,2));
  await browser.close();srv?.close();
}
