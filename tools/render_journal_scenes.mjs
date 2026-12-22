// Offline journal scene renderer. Requires the same Playwright/Chromium tooling
// as env_check.mjs. No game runtime, build step, or source changes.
// node tools/render_journal_scenes.mjs [station silvan relay sighting]
// Optional CHROMIUM_PATH and JOURNAL_OUT environment variables.
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const names = ['station','silvan','relay','sighting'];
// city.png now comes from the actual built city; never overwrite with the legacy vignette.
const selected = process.argv.slice(2).length ? process.argv.slice(2) : names;
if (selected.includes('city')) throw Error('city.png is a real field capture; see tools/JOURNAL_SCENES.md.');
if (selected.some(n => !names.includes(n))) throw Error('Unknown scene: '+selected.join(', '));
const out = path.resolve(process.env.JOURNAL_OUT || path.join(root,'assets/game/journal'));
let pw;
try { pw = await import('playwright'); }
catch { pw = await import(new URL('file://'+path.join(execFileSync('npm',['root','-g'],{encoding:'utf8'}).trim(),'playwright','index.mjs')).href); }
const mime = {'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.png':'image/png','.jpg':'image/jpeg','.json':'application/json'};
const server = http.createServer(async (req,res)=>{
  try {
    if(req.url==='/favicon.ico'){res.writeHead(204);res.end();return;}
    const f=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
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
} finally {if(browser)await browser.close();await new Promise(ok=>server.close(ok));}
