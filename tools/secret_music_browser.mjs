// Real Chromium decoding, phase switching and mixer signal verification using
// the production offline launcher, with a muted monitoring output.
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const require=createRequire(path.join(process.env.QA_NODE_MODULES||'/tmp/regression-qa/node_modules','../package.json'));
const {chromium}=require('playwright'),sp=require('@sparticuz/chromium');
const server=spawn('python3',['-B','scripts/play_offline.py','--port','0','--no-browser'],{cwd:root,stdio:['ignore','pipe','pipe']});
let url,buf='';for await (const c of server.stdout){buf+=String(c);const m=buf.match(/Open: (http:\/\/127\.0\.0\.1:\d+\/)/);if(m){url=m[1];break;}}
assert.ok(url,'offline launcher started');
const browser=await chromium.launch({executablePath:await sp.executablePath(),args:[...sp.args],headless:true});
const page=await browser.newPage(),errors=[];
page.on('pageerror',e=>errors.push(String(e)));page.on('response',r=>{if(r.status()>=400&&r.url().includes('/audio/boss/'))errors.push(r.status()+' '+r.url())});
const read=()=>page.evaluate(()=>{const b=new Float32Array(window.a.fftSize);window.a.getFloatTimeDomainData(b);return {state:window.ctrl.inspect(),rms:Math.sqrt(b.reduce((s,x)=>s+x*x,0)/b.length),context:window.ac.state};});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const until=async pred=>{let s;const end=Date.now()+20000;while(Date.now()<end){s=await read();if(pred(s))return s;await wait(100);}throw Error(JSON.stringify(s));};
try{
 await page.goto(url+'src/station/style.css',{waitUntil:'domcontentloaded'});await page.setContent('<button id="start">Start verified tracks</button>');
 await page.evaluate(async()=>{
  const {createSecretMusic}=await import('/src/station/secret_music.js');
  const button=document.getElementById('start');
  button.onclick=async()=>{
   const ac=window.ac=new AudioContext();await ac.resume();
   const bus=window.bus=ac.createGain(),a=window.a=ac.createAnalyser(),silent=ac.createGain();
   silent.gain.value=0;bus.connect(a);a.connect(silent);silent.connect(ac.destination);
   window.ctrl=createSecretMusic({ac,output:bus});
   window.phase=1;window.stage='omen';window.paused=false;window.enabled=true;
   window.timer=setInterval(()=>window.ctrl.update({phase:window.phase,stage:window.stage},{paused:window.paused,enabled:window.enabled}),16);
  };
 });
 await page.locator('#start').click();
 let s=await until(s=>s.state.tracks[0]?.playing&&s.state.tracks[0]?.offset>.10&&s.rms>0.0005);
 console.log('phase I streamed signal',JSON.stringify(s));assert.equal(s.context,'running');
 const offset=s.state.tracks[0].offset;
 await page.evaluate(()=>{window.phase=2;window.stage='transition';});
 s=await until(s=>s.state.tracks[0]?.offset>offset+.25&&s.rms>.0005);assert.equal(s.state.tracks[1],null);console.log('phase II continuous',JSON.stringify(s));
 await page.evaluate(()=>{window.phase=3;window.stage='transition';});
 s=await until(s=>s.state.selected===1&&s.state.tracks[1]?.playing&&s.rms>.0005);
 console.log('phase III crossfade and signal',JSON.stringify(s));assert.equal(s.state.tracks[0].paused,true);
 await page.evaluate(()=>window.paused=true);await wait(300);s=await read();const paused=s.state.tracks[1].offset;assert.ok(s.state.tracks.every(t=>t.paused));await wait(500);s=await read();assert.ok(Math.abs(s.state.tracks[1].offset-paused)<.06);assert.ok(s.rms<.0005);
 await page.evaluate(()=>window.paused=false);s=await until(s=>s.state.tracks[1].offset>paused+.12&&s.rms>.0005);
 console.log('resume retained offset',JSON.stringify(s));
 await page.evaluate(()=>window.stage='victory');await wait(250);s=await read();assert.equal(s.state.selected,-1);assert.ok(s.state.tracks.every(t=>t.paused));assert.ok(s.rms<.0005);assert.deepEqual(errors,[]);
 console.log('PASS: actual local tracks, phase progression, pause/resume and victory silence');
}catch(e){console.error(e);process.exitCode=1;}finally{await browser.close();server.kill();}
