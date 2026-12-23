"""Capture the live Deepwood renderer, with controlled camera positions and actual TOD/weather."""
import base64,functools,http.server,json,sys,threading,time
from pathlib import Path
from playwright.sync_api import sync_playwright
repo=Path(__file__).resolve().parents[1];out=Path(sys.argv[1]).resolve();out.mkdir(parents=True,exist_ok=True)
source=(repo/'src/station/main.js').read_text()
source=source.replace('function loop(now){requestAnimationFrame(loop);','let capturePaused=false,captureWarming=false,captureNow=0,captureStats={};function loop(now,manual=false){if(capturePaused&&!manual)return;if(!capturePaused)requestAnimationFrame(loop);')
source=source.replace("if(G.ui.screen!='map'){if(!CINE?.inFlight())","if(captureWarming){G.frame(dt,now/1000);return;}if(G.ui.screen!='map'){if(!CINE?.inFlight())")
source=source.replace('window.__W={',"""window.__cap={pause:()=>{capturePaused=true;captureNow=performance.now();last=captureNow;},warm:n=>{captureWarming=true;try{for(let i=0;i<n;i++){captureNow+=1000/30;loop(captureNow,true)}}finally{captureWarming=false}},step:()=>{captureNow+=1000/30;ren.info.autoReset=false;ren.info.reset();loop(captureNow,true);captureStats={...ren.info.render};ren.info.autoReset=true;return ren.domElement.toDataURL('image/png')},stats:()=>captureStats,skip:()=>CINE?.skip(),intro:()=>!!CINE};window.__W={""")
class Handler(http.server.SimpleHTTPRequestHandler):
 extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,'.js':'text/javascript','.mjs':'text/javascript','.glb':'model/gltf-binary','.webp':'image/webp'}
 def log_message(self,*a):pass
 def do_GET(self):
  if self.path.split('?')[0]=='/src/station/main.js':
   b=source.encode();self.send_response(200);self.send_header('Content-Type','text/javascript');self.send_header('Content-Length',str(len(b)));self.end_headers();self.wfile.write(b)
  else:super().do_GET()
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(repo)));threading.Thread(target=srv.serve_forever,daemon=True).start()
issues=[];render_stats={};start=time.monotonic()
def log(*a):print(round(time.monotonic()-start,1),*a,flush=True)
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--disable-background-networking','--autoplay-policy=no-user-gesture-required'])
 p=browser.new_page(viewport={'width':960,'height':540},device_scale_factor=1);p.set_default_timeout(180000)
 p.on('pageerror',lambda e:(issues.append(str(e)),log('ERROR',e)))
 p.on('console',lambda m:(issues.append(m.text),log('ERROR',m.text[:500])) if m.type=='error' else None)
 p.goto(f'http://127.0.0.1:{srv.server_port}/',wait_until='domcontentloaded')
 p.wait_for_function('window.__W&&window.__cap',timeout=180000,polling=300);log('BOOT')
 p.evaluate('()=>{__cap.pause();__W.start();}');p.wait_for_timeout(450)
 p.evaluate('()=>{__cap.skip();__cap.pause()}')
 p.wait_for_function('__W.started&&!__W.busy',polling=300,timeout=180000)
 p.evaluate('()=>{__cap.warm(30);__cap.skip()}');log('READY')
 p.evaluate('()=>{__W.G.story.S.settings.dev=true;return __W.travel(8)}');p.wait_for_function('__W.MAP===8&&!__W.busy',polling=300,timeout=180000);log('MAP',p.evaluate('()=>({map:__W.MAP,trees:__W.DEEPWOOD._debug.trees.length,grass:__W.DEEPWOOD._debug.grassCount,chunks:__W.DEEPWOOD._debug.grassChunks,secondaryLake:__W.DEEPWOOD._debug.secondaryLake,secondaryForest:__W.DEEPWOOD._debug.secondaryForest})'))
 def shot(name,x,z,h,weather='clear'):
  p.evaluate('([x,z,h,k])=>{__W.TOD.setHour(h);__W.WX.load({name:k,wet:k==="clear"?.1:.8,timer:120});__W.WX.set(k,true);__W.tp(x,z);__W.P.vx=__W.P.vz=0;__W.DEEPWOOD.reset();__cap.warm(36)}',[x,z,h,weather])
  s=p.evaluate('()=>__cap.step()');(out/(name+'.png')).write_bytes(base64.b64decode(s.split(',')[1]));render_stats[name]=p.evaluate('()=>__cap.stats()');log('SHOT',name,render_stats[name])
 wanted=set(sys.argv[2:])
 for name,x,z in [('tunnel',7000,7010),('owl-grove',7002.9193823,6940.795882),('grove',7002,6932),('ravine',6953,6889),('lake',7055,6877),('lake-approach',7047,6887),('grove-side',6998,6932),('balanced',6967,6835),('ridge',7014,6760)]:
  if not wanted or name in wanted:shot(name,x,z,12.5)
 if not wanted or 'grove-moonlight' in wanted:shot('grove-moonlight',7002,6932,0.75)
 if not wanted or 'grove-rain' in wanted:shot('grove-rain',7002,6932,12.5,'rain')
 (out/'report.json').write_text(json.dumps({'issues':issues,'shots':sorted(p.name for p in out.glob('*.png')),'map':8,'render_stats':render_stats},indent=2))
 browser.close()
