// Production asset/material isolated comparison, not a full game playthrough.
// QA_NODE_MODULES=/tmp/regression-qa/node_modules QA_CHROMIUM=/tmp/chromium node tools/native_prop_finish_browser.mjs ../prop-finish-qa
import path from 'node:path';
import fs from 'node:fs';
import http from 'node:http';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const OUT=path.resolve(process.argv[2]||path.join(ROOT,'../prop-finish-qa'));
fs.mkdirSync(OUT,{recursive:true});
const require=createRequire(path.join(process.env.QA_NODE_MODULES||'/tmp/regression-qa/node_modules','../package.json'));
const {chromium}=require('playwright');
const html=`<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#272c2c;color:white;font:14px monospace}canvas{display:block}main{display:grid;grid-template-columns:1fr 1fr}section{text-align:center}p{margin:8px}</style>
<main><section><p>Baseline · same geometry, original atlas</p><div id="before"></div></section><section><p>Revised · native material, same geometry</p><div id="after"></div></section></main>
<link rel="icon" href="data:,"><script type="importmap">{"imports":{"three":"/lib/three-r187/build/three.module.js","three/addons/":"/lib/three-r187/examples/jsm/"}}</script>
<script type="module">
import T from '/lib/three-r187/bootstrap.js';
import {loadDepot} from '/src/station/depot.js';
const image=new Image();image.src='/assets/game/bld_maintenance_depot.png';await image.decode();
const map=new T.Texture(image);map.magFilter=map.minFilter=T.LinearFilter;map.generateMipmaps=false;map.needsUpdate=true;
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setPixelRatio(1);renderer.outputColorSpace=T.LinearSRGBColorSpace;
function snap(id,scene,camera,w,h){renderer.setSize(w,h);renderer.render(scene,camera);const im=new Image();im.src=renderer.domElement.toDataURL('image/png');im.style.display='block';document.querySelector('#'+id).append(im);}
for(const id of ['before','after']){
 const scene=new T.Scene();scene.background=new T.Color(0x303436);
 const camera=new T.OrthographicCamera(-7.4,7.4,5.15,-5.15,.1,100);
 camera.position.set(18,15,19);camera.lookAt(0,2.9,0);
 const s=new T.Sprite(new T.SpriteMaterial({map}));s.position.set(0,0,0);
 const depot=await loadDepot(T,{s});
 if(id==='before'){depot.material.onBeforeCompile=()=>{};depot.material.customProgramCacheKey=()=> 'original';for(const plant of depot.children)plant.visible=false;}
 scene.add(depot);
 const plane=new T.Mesh(new T.PlaneGeometry(50,50),new T.MeshBasicMaterial({color:0x2d3030}));plane.rotateX(-Math.PI/2);plane.position.y=-.025;scene.add(plane);

 // Match the production shared tint, not an artificial showroom light.
 s.material.color.setRGB(.90,.87,.82);
 snap(id,scene,camera,600,420);
 // In-game-scale second view: same real camera and asset, wider frustum.
 const wide=camera.clone();wide.left=-17.0;wide.right=17.0;wide.top=5.67;wide.bottom=-5.67;wide.updateProjectionMatrix();snap(id,scene,wide,600,200);

}
window.qaReady=true;
</script>`;
const doc=html;
const types={'.js':'text/javascript','.png':'image/png','.glb':'model/gltf-binary','.html':'text/html'};
const server=await new Promise(resolve=>{const s=http.createServer((req,res)=>{const pathname=new URL(req.url,'http://localhost').pathname;if(pathname==='/'){res.writeHead(200,{'Content-Type':'text/html'});return res.end(doc);}const f=path.resolve(ROOT,'.'+decodeURIComponent(pathname));if(!f.startsWith(ROOT+path.sep)||!fs.existsSync(f)){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res)});s.listen(0,'127.0.0.1',()=>resolve(s))});
const errors=[];
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.QA_CHROMIUM||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-gpu-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1200,height:660},deviceScaleFactor:1});
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});page.on('console',e=>{if(e.type()==='error'){errors.push(e.text());console.error(e.text())}});
 await page.goto('http://127.0.0.1:'+server.address().port,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.qaReady===true,undefined,{timeout:90000});
 await page.screenshot({path:path.join(OUT,'native_prop_before_after.png'),timeout:30000});
 fs.writeFileSync(path.join(OUT,'report.json'),JSON.stringify({errors,productionAsset:true,fullGame:false},null,2));
 if(errors.length)throw new Error(errors.join('\n'));
 console.log('PASS actual WebGL native depot before/after comparison');
}catch(e){fs.writeFileSync(path.join(OUT,'report.json'),JSON.stringify({errors,error:e.message,productionAsset:true,fullGame:false},null,2));throw e;}finally{await browser?.close();server.close();}
