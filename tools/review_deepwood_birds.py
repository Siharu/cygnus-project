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
 eco=p.evaluate("""()=>({counts:__W.DEEPWOOD._debug.wildlife.counts,macaws:__W.DEEPWOOD._debug.wildlife.list.filter(a=>a.kind==='bird_macaw').map(a=>({x:a.x,z:a.z,perch:a.perch,alt:a.alt})),ravens:__W.DEEPWOOD._debug.wildlife.list.filter(a=>a.kind==='bird_raven').map(a=>({x:a.x,z:a.z,home:a.home}))})""")
 log('BIRDS',eco)
 assert eco['counts'].get('bird_macaw')==3 and eco['counts'].get('bird_raven')==3
 assert all(q['perch'].get('surfaceY') is not None for q in eco['macaws'])
 def setup(x,z,hx,hz,warm=7):
  p.evaluate("""([x,z,hx,hz,n])=>{__W.TOD.setHour(12.5);__W.WX.load({name:'clear',wet:.1,timer:120});__W.WX.set('clear',true);__W.tp(x,z);__W.P.hx=hx;__W.P.hz=hz;__W.P.vx=__W.P.vz=0;__W.DEEPWOOD.reset();__cap.warm(n);}""",[x,z,hx,hz,warm])
 def save(name):
  ss=p.evaluate('()=>__cap.step()');(out/(name+'.png')).write_bytes(base64.b64decode(ss.split(',')[1]));render_stats[name]=p.evaluate('()=>__cap.stats()');log('SHOT',name,render_stats[name])
 # Find an actual unobstructed perch from the trail, never move the bird.
 candidate=p.evaluate("""async()=>{const {dwNearest,DW_X,DW_Z}=await import('/src/station/deepwood_layout.js');const {owlSightClear}=await import('/src/station/deepwood_wildlife.js');const D=__W.DEEPWOOD._debug;
 for(const a of D.wildlife.list.filter(a=>a.kind==='bird_macaw')){const n=dwNearest(a.x,a.z);for(const zoff of [6,8,10,12,-7,-9]){const q=dwNearest(n.px,n.pz+zoff),dx=a.x-q.px,dz=a.z-q.pz,p={x:DW_X+q.px,z:DW_Z+q.pz,hx:dx,hz:dz};if(Math.hypot(dx,dz)>6&&Math.hypot(dx,dz)<13&&owlSightClear(p,a,D.trees,D.rockSites))return {...p,ax:a.x,az:a.z};}}return null;}""")
 assert candidate;log('MACAW CAMERA',candidate)
 setup(candidate['x'],candidate['z'],candidate['hx'],candidate['hz']);save('macaw-perch')
 # For the raven, favor one in the camera's natural route sightline.
 rv=p.evaluate("""async()=>{const {dwNearest,DW_X,DW_Z}=await import('/src/station/deepwood_layout.js');
 const birds=__W.DEEPWOOD._debug.wildlife.list.filter(a=>a.kind==='bird_raven');
 const a=birds.map(a=>({a,n:dwNearest(a.x,a.z)})).sort((a,b)=>a.n.d-b.n.d)[0];
 const q=dwNearest(a.n.px,a.n.pz+7);return {x:DW_X+q.px,z:DW_Z+q.pz,hx:a.a.x-q.px,hz:a.a.z-q.pz,ax:a.a.x,az:a.a.z};}""")
 log('RAVEN CAMERA',rv);setup(rv['x'],rv['z'],rv['hx'],rv['hz']);save('raven')
 # Check actual final wildlife and weather, including the three parrots.
 birds=p.evaluate("""()=>{const w=__W.DEEPWOOD._debug.wildlife,cam={x:__W.P.x,y:9,z:__W.P.z+10};for(let i=0;i<35;i++)w.update(i*.12,cam,{name:'storm',rain:1,windNow:3,black:0,flash:0},__W.TOD,__W.P,{dt:.12,storm:1});return w.list.filter(a=>a.kind.startsWith('bird')).map(a=>({kind:a.kind,state:a.state,alt:a.alt,visible:a.s.visible}));}""")
 log('STORM',birds);assert all(b['state']=='hidden' and not b['visible'] for b in birds)
 (out/'report.json').write_text(json.dumps({'issues':issues,'shots':sorted(p.name for p in out.glob('*.png')),'render_stats':render_stats,'ecology':eco,'macawCamera':candidate,'ravenCamera':rv,'birds':birds},indent=2))
 browser.close()
