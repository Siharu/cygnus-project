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
 # Run every deer against the actual map's collision and open-terrain
 # checks, not synthetic straight-line pursuit. These clones do not alter
 # the live scene actors used by the gameplay snapshots below.
 chase=p.evaluate("""async()=>{const {createWildlifeActor,stepWildlifeActor}=await import('/src/station/deepwood_wildlife.js');
 const {dwNearest,DW_X,DW_Z}=await import('/src/station/deepwood_layout.js');
 const map=__W.DEEPWOOD,list=map._debug.wildlife.list.filter(q=>q.kind.startsWith('deer'));
 return list.map(q=>{const a=createWildlifeActor({kind:q.kind,x:q.home.x,z:q.home.z,nodes:q.nodes,seed:q.seed,scale:q.scale,group:q.group}),n=dwNearest(a.x,a.z);
 let P={x:n.px-n.dx/n.len*12+DW_X,z:n.pz-n.dz/n.len*12+DW_Z};map.col(P,.4);
 let closest=Infinity,stared=false,fled=false,clear=true,maxStep=0;
 for(let i=0;i<150;i++){const from={x:a.x,z:a.z},p={x:P.x-DW_X,z:P.z-DW_Z},d=Math.hypot(p.x-a.x,p.z-a.z)||1,step=Math.min(d,.05*9.4);
 P.x+=(a.x-p.x)*step/d;P.z+=(a.z-p.z)*step/d;map.col(P,.4);
 stepWildlifeActor(a,.05,{P:{x:P.x-DW_X,z:P.z-DW_Z},sprint:true,daylight:1},q.open);
 const separation=Math.hypot(P.x-DW_X-a.x,P.z-DW_Z-a.z);
 closest=Math.min(closest,separation);stared||=a.state==='alert'&&a.frame===7;fled||=a.state==='flee';
 clear&&=q.open(a.x,a.z);maxStep=Math.max(maxStep,Math.hypot(a.x-from.x,a.z-from.z));}
 return {kind:a.kind,group:a.group,closest,stared,fled,clear,maxStep,speed:a.sp.flee};});}""")
 log('LIVE LAYOUT CHASE',chase)
 assert len(chase)==10 and all(a['closest']>1.4 and a['clear'] and a['maxStep']<=a['speed']*.05+.001 for a in chase)
 assert all(a['stared'] for a in chase if a['fled'])
 def save(name):
  s=p.evaluate('()=>__cap.step()')
  (out/(name+'.png')).write_bytes(base64.b64decode(s.split(',')[1]))
  render_stats[name]=p.evaluate('()=>__cap.stats()')
  log('SHOT',name,render_stats[name])
 # Approach the existing lakeside herd; their positions are unchanged.
 p.evaluate("""()=>{__W.TOD.setHour(12.5);__W.WX.load({name:'clear',wet:.1,timer:120});__W.WX.set('clear',true);__W.tp(7047,6887);__W.P.vx=__W.P.vz=0;__W.DEEPWOOD.reset();__cap.warm(7);}""")
 target=p.evaluate("""()=>__W.DEEPWOOD._debug.wildlife.list.filter(a=>a.group==='lake-bank').map(a=>({kind:a.kind,state:a.state,frame:a.frame,direction:a.renderSector,body:[a.bodyX,a.bodyZ],x:a.x,z:a.z}))""")
 log('STARE BEFORE RENDER',target)
 save('deer-stare')
 stare=p.evaluate("""()=>__W.DEEPWOOD._debug.wildlife.list.filter(a=>a.group==='lake-bank').map(a=>({kind:a.kind,state:a.state,frame:a.frame,direction:a.renderSector,body:[a.bodyX,a.bodyZ],x:a.x,z:a.z,visible:a.s.visible}))""")
 log('STARE',stare)
 assert any(a['state']=='alert' and a['frame']==7 and a['visible'] for a in stare)
 before=p.evaluate("()=>({x:__W.P.x,z:__W.P.z})")
 # Real W/Shift input through the game's own move and animal update loops.
 p.keyboard.down('Shift');p.keyboard.down('w')
 p.evaluate("()=>__cap.warm(15)")
 save('deer-bolt')
 bolt=p.evaluate("""()=>({player:{x:__W.P.x,z:__W.P.z,v:Math.hypot(__W.P.vx,__W.P.vz)},deer:__W.DEEPWOOD._debug.wildlife.list.filter(a=>a.group==='lake-bank').map(a=>({kind:a.kind,state:a.state,frame:a.frame,direction:a.renderSector,body:[a.bodyX,a.bodyZ],x:a.x,z:a.z}))})""")
 log('BOLT',bolt)
 p.evaluate("()=>__cap.warm(55)")
 p.keyboard.up('w');p.keyboard.up('Shift')
 end=p.evaluate("""()=>({player:{x:__W.P.x,z:__W.P.z},deer:__W.DEEPWOOD._debug.wildlife.list.filter(a=>a.group==='lake-bank').map(a=>({kind:a.kind,state:a.state,x:a.x,z:a.z})),bag:__W.G.story.S.bag.map(a=>a.id)})""")
 log('PURSUIT END',end)
 assert ((bolt['player']['x']-before['x'])**2+(bolt['player']['z']-before['z'])**2)**.5>1
 assert any(a['state']=='flee' and a['frame'] in (5,6) for a in bolt['deer'])
 assert not any('deer' in item for item in end['bag'])
 (out/'report.json').write_text(json.dumps({'issues':issues,'shots':sorted(p.name for p in out.glob('*.png')),'map':8,'render_stats':render_stats,'chases':chase,'stare':stare,'bolt':bolt,'pursuit':end},indent=2))
 browser.close()
