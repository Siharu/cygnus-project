// Isolated production geometry/material preview. Contains no route/arena details.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const OUT=path.resolve(process.argv[2]||path.join(ROOT,'../parasite-preview'));
fs.mkdirSync(OUT,{recursive:true});
const require=createRequire(path.join(process.env.QA_NODE_MODULES||'/tmp/regression-qa/node_modules','../package.json'));
const {chromium}=require('playwright');
const html=`<!doctype html><html><head><meta charset="utf-8"><link rel="icon" href="data:,"><style>
body{background:#1c2022;color:#d7cfb9;margin:0;padding:24px;font:14px Georgia,serif}h1{font-size:23px;letter-spacing:.09em;font-weight:normal;margin:0 0 7px}p{margin:5px 0 14px;color:#a9a59a;font:13px monospace}main{display:flex;gap:8px}section{width:365px}img,canvas{display:block;border:1px solid #3a3a35}.label{margin:7px 7px 18px;font:13px monospace;color:#c5bdac}.foot{margin-top:10px;letter-spacing:.03em}
</style><script type="importmap">{"imports":{"three":"/lib/three-r187/build/three.module.js","three/addons/":"/lib/three-r187/examples/jsm/"}}</script></head><body>
<h1>PARASITIC OFFSHOOTS</h1><p>Production mesh preview · native clustered pigment · articulated crawling anatomy</p><main id="row"></main><div id="wide"></div><p class="foot">Three silhouettes, shared grounded locomotion. Shown enlarged above and as a five-member approach below.</p>
<script type="module">
import * as T from 'three';
import {createParasiteVisual} from '/src/station/secret_parasites.js';
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(1);renderer.outputColorSpace=T.LinearSRGBColorSpace;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
function stage(){
 const scene=new T.Scene();scene.background=new T.Color(0x292829);
 scene.add(new T.HemisphereLight(0xc1bac4,0x65564f,1.3));
 const sun=new T.DirectionalLight(0xf2d7be,2.2);sun.position.set(-3,6,4);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-7;sun.shadow.camera.right=7;sun.shadow.camera.top=7;sun.shadow.camera.bottom=-7;sun.shadow.bias=-.0005;scene.add(sun);
 const rim=new T.DirectionalLight(0x839baf,.5);rim.position.set(3,2,-4);scene.add(rim);
 const data=new Uint8Array(64*64*4);for(let y=0;y<64;y++)for(let x=0;x<64;x++){const n=(((x*9329)^(y*4447)^((x>>1)*(y>>1)*31))>>>0)%13,c=39+n;data.set([c+3,c,c-3,255],4*(y*64+x))}
 const tex=new T.DataTexture(data,64,64);tex.wrapT=tex.wrapS=T.RepeatWrapping;tex.repeat.set(9,9);tex.magFilter=T.NearestFilter;tex.needsUpdate=true;
 const g=new T.Mesh(new T.PlaneGeometry(25,25),new T.MeshStandardMaterial({map:tex,roughness:1}));g.rotateX(-Math.PI/2);g.receiveShadow=true;g.position.y=-.01;scene.add(g);
 return scene;
}
function camera(w,h,width,targetY=.24){const c=new T.OrthographicCamera(-width/2,width/2,width*h/w/2,-width*h/w/2,.1,85);c.position.set(3,3.6,5.1);c.lookAt(0,targetY,0);return c;}
function snap(scene,c,w,h,el){renderer.setSize(w,h);renderer.render(scene,c);const im=new Image();im.src=renderer.domElement.toDataURL('image/png');el.append(im);}
const names=['01 · split shell','02 · axial spines','03 · swollen flank'];
for(let i=0;i<3;i++){const scene=stage(),v=createParasiteVisual(T,i);scene.add(v.group);v.pose({h:-.3+(.4*i),mode:i===1?'tell':'chase',t:.25,age:.41+i*.12,moving:i!==1});const s=document.createElement('section');document.querySelector('#row').append(s);snap(scene,camera(364,277,2.4),364,277,s);const tag=document.createElement('div');tag.className='label';tag.textContent=names[i];s.append(tag);}
const scene=stage();
for(let i=0;i<5;i++){const v=createParasiteVisual(T,i%3);scene.add(v.group);v.group.position.set((i-2)*1.8,0,Math.sin(i*1.3)*1.2);v.pose({h:-.3+i*.33,mode:i===2?'tell':'chase',t:.25,age:.8+i*.17,moving:true});}
snap(scene,camera(1111,275,12),1111,275,document.querySelector('#wide'));
window.qaReady=true;
</script></body></html>`;
const server=await new Promise(resolve=>{const s=http.createServer((req,res)=>{const pathname=new URL(req.url,'http://localhost').pathname;if(pathname==='/'){res.writeHead(200,{'Content-Type':'text/html'});return res.end(html);}const f=path.resolve(ROOT,'.'+decodeURIComponent(pathname));if(!f.startsWith(ROOT+path.sep)||!fs.existsSync(f)){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':f.endsWith('.js')?'text/javascript':'application/octet-stream'});fs.createReadStream(f).pipe(res)});s.listen(0,'127.0.0.1',()=>resolve(s))});
const errors=[];let browser;
try{
 browser=await chromium.launch({executablePath:process.env.QA_CHROMIUM||"/tmp/chromium",headless:true,args:['--no-sandbox','--disable-gpu-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1160,height:735},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
 await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.qaReady===true,undefined,{timeout:90000});
 await page.screenshot({path:path.join(OUT,'parasite_models.png'),timeout:30000});
 if(errors.length)throw new Error(errors.join('\n'));
 console.log('PASS WebGL production parasite meshes');
}catch(e){console.log(errors);throw e;}finally{await browser?.close();server.close();}
