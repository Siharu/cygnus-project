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
 # The white owl exists on actual branch geometry in the final map.
 eco=p.evaluate("""()=>({counts:__W.DEEPWOOD._debug.wildlife.counts,perch:__W.DEEPWOOD._debug.wildlife.owlPerch,hasLine:!!__W.G.story.S.flags.deepwoodOwlSeen})""")
 log('ECOLOGY',eco)
 assert eco['counts'].get('bird_white_owl')==1 and eco['counts'].get('bird_raven')>=2 and eco['counts'].get('bird_woodpecker')>=2 and eco['counts'].get('bird_goldfinch')>=3
 assert eco['hasLine'] is False
 # Find a clear, physically reachable view from the real trail, without
 # moving the owl. Stay beyond its startle range and orient Drifter to it.
 candidates=p.evaluate("""async()=>{const {dwNearest,DW_X,DW_Z}=await import('/src/station/deepwood_layout.js');const {owlSightClear}=await import('/src/station/deepwood_wildlife.js');
 const d=__W.DEEPWOOD._debug,a=d.wildlife.list.find(q=>q.kind==='bird_white_owl'),n=dwNearest(a.x,a.z);
 return [6,8,10,4,-7,-9].map(offset=>{const q=dwNearest(n.px,n.pz+offset),dx=a.x-q.px,dz=a.z-q.pz;return {x:DW_X+q.px,z:DW_Z+q.pz,hx:dx,hz:dz,d:Math.hypot(dx,dz)};}).filter(p=>p.d>6.1&&p.d<13&&owlSightClear(p,a,d.trees,d.rockSites));}""")
 log('CLEAR APPROACHES',candidates)
 assert candidates
 for candidate in candidates:
  got=p.evaluate("""v=>{__W.TOD.setHour(12.5);__W.WX.load({name:'clear',wet:.1,timer:120});__W.WX.set('clear',true);__W.tp(v.x,v.z);__W.P.hx=v.hx;__W.P.hz=v.hz;__W.P.vx=__W.P.vz=0;__W.DEEPWOOD.reset();for(let i=0;i<40&&__W.DEEPWOOD._debug.wildlife.owlSightProgress()<.25;i++)__cap.warm(1);return {flag:!!__W.G.story.S.flags.deepwoodOwlSeen,progress:__W.DEEPWOOD._debug.wildlife.owlSightProgress(),shown:__W.DEEPWOOD.owlSighting(),text:document.getElementById('msg').textContent,owl:__W.DEEPWOOD._debug.wildlife.list.find(q=>q.kind==='bird_white_owl').state};}""",candidate)
  log('CANDIDATE',candidate,got)
  if got['progress']>=.25:break
 assert got['progress']>=.25,got
 s=p.evaluate("()=>__cap.step()");(out/'white-owl.png').write_bytes(base64.b64decode(s.split(',')[1]));render_stats['white-owl']=p.evaluate('()=>__cap.stats()')
 # Capture actual DOM UI if it remains up while the first render completes.
 ui=p.evaluate("()=>({text:document.getElementById('msg').textContent,opacity:getComputedStyle(document.getElementById('msg')).opacity,flag:!!__W.G.story.S.flags.deepwoodOwlSeen})")
 log('OWL LINE',ui)
 assert ui['flag'] and ui['text']=='Oh look, our mascot. Hah…',ui
 p.wait_for_timeout(100)
 if p.evaluate("()=>Number(getComputedStyle(document.getElementById('msg')).opacity)")>.1:p.screenshot(path=str(out/'white-owl-line.png'))
 # Back away and return; the saved flag must prevent a new quip.
 repeated=p.evaluate("""v=>{document.getElementById('msg').textContent='';__W.tp(v.x,v.z+28);__cap.warm(10);__W.tp(v.x,v.z);__W.P.hx=v.hx;__W.P.hz=v.hz;__cap.warm(18);return {flag:!!__W.G.story.S.flags.deepwoodOwlSeen,text:document.getElementById('msg').textContent};}""",candidate)
 log('RETURN VISIT',repeated);assert repeated['flag'] and repeated['text']!='Oh look, our mascot. Hah…'
 if 'owl-only' in sys.argv:
  (out/'report.json').write_text(json.dumps({'issues':issues,'shots':sorted(p.name for p in out.glob('*.png')),'map':8,'render_stats':render_stats,'ecology':eco,'line':ui,'repeat':repeated},indent=2))
  browser.close();sys.exit(0)
 # The same lakeside direction and natural deer positions show size revision.
 p.evaluate("""()=>{__W.tp(7047,6887);__W.P.vx=__W.P.vz=0;__W.DEEPWOOD.reset();__cap.warm(7);}""")
 s=p.evaluate("()=>__cap.step()");(out/'larger-deer.png').write_bytes(base64.b64decode(s.split(',')[1]));render_stats['larger-deer']=p.evaluate('()=>__cap.stats()')
 scale=p.evaluate("""()=>__W.DEEPWOOD._debug.wildlife.list.filter(a=>a.kind.startsWith('deer')).map(a=>({kind:a.kind,worldHeight:a.s.scale.y,baseHeight:a.sp.h}))""")
 log('DEER SIZE',scale);assert all(a['baseHeight']>2.46 for a in scale)
 # All bird sprites seek cover in storms, including the owl, without fresh ascent.
 birds=p.evaluate("""()=>{const w=__W.DEEPWOOD._debug.wildlife,cam={x:__W.P.x,y:9,z:__W.P.z+10};for(let i=0;i<35;i++)w.update(i*.12,cam,{name:'storm',rain:1,windNow:3,black:0,flash:0},__W.TOD,__W.P,{dt:.12,storm:1});return w.list.filter(a=>a.kind.startsWith('bird')).map(a=>({kind:a.kind,state:a.state,alt:a.alt,visible:a.s.visible}));}""")
 log('STORM BIRDS',birds)
 assert all(b['state']=='hidden' and not b['visible'] for b in birds)
 (out/'report.json').write_text(json.dumps({'issues':issues,'shots':sorted(p.name for p in out.glob('*.png')),'map':8,'render_stats':render_stats,'ecology':eco,'line':ui,'repeat':repeated,'deerScale':scale,'birds':birds},indent=2))
 browser.close()
