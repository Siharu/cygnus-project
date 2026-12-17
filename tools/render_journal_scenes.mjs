// Offline journal scene renderer. Requires the same Playwright/Chromium tooling
// as env_check.mjs. No game runtime, build step, or source changes.
// node tools/render_journal_scenes.mjs [station silvan city relay sighting]
// Optional CHROMIUM_PATH and JOURNAL_OUT environment variables.
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const names = ['station','silvan','city','relay','sighting'];
const selected = process.argv.slice(2).length ? process.argv.slice(2) : names;
if (selected.some(n => !names.includes(n))) throw Error('Unknown scene: '+selected.join(', '));
const out = path.resolve(process.env.JOURNAL_OUT || path.join(root,'assets/game/journal'));
let pw;
try { pw = await import('playwright'); }
catch { pw = await import(new URL('file://'+path.join(execFileSync('npm',['root','-g'],{encoding:'utf8'}).trim(),'playwright','index.mjs')).href); }
const mime = {'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.png':'image/png','.jpg':'image/jpeg','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.glb':'model/gltf-binary','.mp3':'audio/mpeg','.ogg':'audio/ogg','.wav':'audio/wav'};
const server = http.createServer(async (req,res)=>{
  try {
    if(req.url==='/favicon.ico'){res.writeHead(204);res.end();return;}
    let requestPath=decodeURIComponent(new URL(req.url,'http://localhost').pathname);if(requestPath.endsWith('/'))requestPath+='index.html';
    const f=path.resolve(root,'.'+requestPath);
    if (!f.startsWith(root+path.sep)) {res.writeHead(403);res.end();return;}
    const bytes=await fs.readFile(f);
    res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'});res.end(bytes);
  } catch {res.writeHead(404);res.end('missing');}
});
await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
let browser;
try {
  browser=await pw.chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,
    args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
  const page=await browser.newPage({viewport:{width:864,height:540},deviceScaleFactor:1});
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{if(m.type()==='error') errors.push(m.text()+' ('+(m.location().url||'unknown resource')+')');});
  page.on('response',r=>{if(r.status()>=400) errors.push(r.status()+' '+r.url());});
  await page.goto('http://127.0.0.1:'+server.address().port+'/tools/journal_scenes.html');
  await page.waitForFunction(()=>typeof window.renderJournalScene==='function',{},{timeout:60000});
  await fs.mkdir(out,{recursive:true});
  const files=[];
  for(const name of selected){
    const data=await page.evaluate(n=>window.renderJournalScene(n),name);
    if(errors.length) throw Error(errors.join('\n'));
    const bytes=Buffer.from(data.split(',')[1],'base64');
    if(bytes.length<1024||bytes.toString('hex',0,8)!=='89504e470d0a1a0a'||bytes.readUInt32BE(16)!==432||bytes.readUInt32BE(20)!==270)
      throw Error('Invalid 432x270 PNG: '+name);
    files.push([name,bytes]);
  }
  // Do not replace existing images if any of the requested captures failed.
  for(const [name,bytes] of files){
    await fs.writeFile(path.join(out,name+'.png'),bytes);
    console.log(name+'.png: 432x270, '+bytes.length+' bytes');
  }
  if(process.env.JOURNAL_REFS){
    await page.close();
    const refs=path.resolve(process.env.JOURNAL_REFS);await fs.mkdir(refs,{recursive:true});
    const game=await browser.newPage({viewport:{width:864,height:540},deviceScaleFactor:1});
    const rootUrl='http://127.0.0.1:'+server.address().port+'/';
    try {
      await game.goto(rootUrl,{waitUntil:'load',timeout:120000});
      await game.waitForFunction(()=>window.__W&&window.__W.G,null,{timeout:120000});
      await game.evaluate(()=>{window.__W.G.story.S.settings.dev=true;window.__W.start();});
      await game.waitForTimeout(1500);
      for(let i=0;i<6;i++){await game.keyboard.press('Escape');await game.waitForTimeout(120);}
      for(const [m,h,w] of [[3,17.4,'cloudy'],[4,17,'mist'],[5,17.45,'overcast'],[1,16.1,'cloudy']]){
        await game.evaluate(async m=>{await window.__W.travel(m);},m);
        await game.waitForFunction(m=>window.__W.MAP===m&&!window.__W.busy,m,{timeout:120000});
        await game.evaluate(({h,w})=>{const W=window.__W;W.TOD.setHour(h);W.WX.load({name:w,timer:300});W.WX.set(w,true);},{h,w});
        await game.waitForTimeout(1400);
        await game.locator('canvas').first().screenshot({path:path.join(refs,'map-'+m+'.png'),timeout:30000});
        console.log('Reference map '+m+' captured');
      }
    } catch(e){await fs.writeFile(path.join(refs,'reference-error.txt'),String(e));console.error('Reference capture failed:',e);}
    finally{await game.close();}
  }
} finally {if(browser)await browser.close();await new Promise(ok=>server.close(ok));}
