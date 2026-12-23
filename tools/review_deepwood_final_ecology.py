"""Capture the live Deepwood renderer, with controlled camera positions and actual TOD/weather."""
import base64,functools,http.server,json,sys,threading,time
from pathlib import Path
from playwright.sync_api import sync_playwright
repo=Path(__file__).resolve().parents[1];out=Path(sys.argv[1]).resolve();out.mkdir(parents=True,exist_ok=True)
source=(repo/'src/station/main.js').read_text()
source=source.replace('function loop(now){requestAnimationFrame(loop);','let capturePaused='+('true' if '--skip-title-render' in sys.argv else 'false')+',captureWarming=false,captureNow=0,captureStats={};function loop(now,manual=false){if(capturePaused&&!manual)return;if(!capturePaused)requestAnimationFrame(loop);')
source=source.replace("if(G.ui.screen!='map'){if(!CINE?.inFlight())","if(captureWarming){G.frame(dt,now/1000);return;}if(G.ui.screen!='map'){if(!CINE?.inFlight())")
source=source.replace('window.__W={',"""window.__cap={shadow:v=>{setCfg.qShadows=!!v},pause:()=>{capturePaused=true;captureNow=performance.now();last=captureNow;},warm:n=>{captureWarming=true;try{for(let i=0;i<n;i++){captureNow+=1000/30;loop(captureNow,true)}}finally{captureWarming=false}},step:()=>{captureNow+=1000/30;ren.info.autoReset=false;ren.info.reset();loop(captureNow,true);captureStats={...ren.info.render};ren.info.autoReset=true;return ren.domElement.toDataURL('image/png')},stats:()=>captureStats,skip:()=>CINE?.skip(),intro:()=>!!CINE};window.__W={""")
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
 p.goto(f'http://127.0.0.1:{srv.server_port}/',wait_until='domcontentloaded');log('DOM LOADED')
 p.wait_for_function('window.__W&&window.__cap',timeout=300000,polling=300);log('BOOT')
 p.evaluate('()=>{__cap.pause();__W.start();}');p.wait_for_timeout(450)
 p.evaluate('()=>{__cap.skip();__cap.pause()}')
 p.wait_for_function('__W.started&&!__W.busy',polling=300,timeout=180000)
 p.evaluate('()=>{__cap.warm(30);__cap.skip()}');log('READY')
 p.evaluate('()=>{__W.G.story.S.settings.dev=true;return __W.travel(8)}');p.wait_for_function('__W.MAP===8&&!__W.busy',polling=300,timeout=180000);log('MAP',p.evaluate('()=>({map:__W.MAP,trees:__W.DEEPWOOD._debug.trees.length,grass:__W.DEEPWOOD._debug.grassCount,chunks:__W.DEEPWOOD._debug.grassChunks,secondaryLake:__W.DEEPWOOD._debug.secondaryLake,secondaryForest:__W.DEEPWOOD._debug.secondaryForest})'))
 # Real final map, actual game loop and shared day/night shading.
 data=p.evaluate("""()=>({counts:__W.DEEPWOOD._debug.wildlife.counts,trees:__W.DEEPWOOD._debug.trees.length,owl:__W.DEEPWOOD._debug.wildlife.owlPerch,macaws:__W.DEEPWOOD._debug.wildlife.list.filter(a=>a.kind==='bird_macaw').map(a=>a.perch)})""")
 log('FINAL MAP',data);assert data['trees']==692 and data['counts'].get('bird_macaw')==3 and data['counts'].get('bird_white_owl')==1
 assert all(q.get('surfaceY') is not None for q in [data['owl'],*data['macaws']])
 def frame(name,x,z,h=12.5,hx=0,hz=-1,weather='clear',warm=30,shadows=True):
  p.evaluate("""([x,z,h,hx,hz,k,n,s])=>{__cap.shadow(s);__W.TOD.setHour(h);__W.WX.load({name:k,wet:k==='clear'?.1:.8,timer:120});__W.WX.set(k,true);__W.tp(x,z);__W.P.hx=hx;__W.P.hz=hz;__W.P.vx=__W.P.vz=0;__W.DEEPWOOD.reset();__cap.warm(n)}""",[x,z,h,hx,hz,weather,warm,shadows])
  save(name)
 def save(name):
  s=p.evaluate('()=>__cap.step()');(out/(name+'.png')).write_bytes(base64.b64decode(s.split(',')[1]));render_stats[name]=p.evaluate('()=>__cap.stats()')
  log('SHOT',name,render_stats[name])
 def lighting():
  return p.evaluate("""()=>{const w=__W.DEEPWOOD._debug.wildlife;return w.list.filter(a=>a.s.visible).map(a=>({kind:a.kind,state:a.state,x:a.x,z:a.z,tint:a.s.material.color.toArray(),key:a.spriteKey?.value.toArray(),contact:a.sh.visible,contactY:a.sh.position.y,cast:a.cast?.visible??false,castOpacity:a.cast?.material.opacity??0,castPoints:a.cast?.visible?Array.from(a.cast.geometry.attributes.position.array):null,perchY:a.perch?.surfaceY??null}));}""")
 # Match original tree critique cameras, with actual animals left untouched.
 if '--apple-only' not in sys.argv: frame('tunnel',7000,7010)
 frame('owl-grove',7002.9193823,6940.795882,hx=3.398,hz=-6.51)
 owl_lit=lighting();log('OWL LIGHT',[q for q in owl_lit if q['kind']=='bird_white_owl'])
 line=p.evaluate("()=>({flag:!!__W.G.story.S.flags.deepwoodOwlSeen,text:document.getElementById('msg').textContent})")
 log('MASCOT LINE',line);assert line['flag']
 if '--apple-only' not in sys.argv: frame('lake-approach',7047,6887)
 if '--trees-only' in sys.argv or '--apple-only' in sys.argv:
  # Exercise the new nested fruit crowns via an actual keyboard harvest, not
  # merely a staged ripe flag. Group by material to verify all three crown
  # parts (9 angled faces) change together, with only one pickup awarded.
  apple=p.evaluate("()=>__W.DEEPWOOD._debug.fruitSites.find(q=>q.id==='dw-apple-grove')")
  def fruit_state():
   return p.evaluate("""async()=>{const d=__W.DEEPWOOD._debug,s=d.fruitSites.find(q=>q.id==='dw-apple-grove');
    const {planDeepwoodFruitCrownParts}=await import('/src/station/deepwood_fruit.js');
    const expected=planDeepwoodFruitCrownParts(s,d.fruit.crowns[d.fruitSites.filter(q=>q.species==='apple').indexOf(s)]).length*3;
    const groups=new Map();for(const o of d.wildlife.group.parent.children)if(o.name==='Deepwood apple native fruit'){
    const g=groups.get(o.material.uuid)||{material:o.material.uuid,map:o.material.map.uuid,count:0,d:Infinity};
    g.count++;g.d=Math.min(g.d,Math.hypot(s.x-o.position.x,s.z-o.position.z));groups.set(o.material.uuid,g);}
    return {expected,ripe:d.fruit.isRipe(s.id),group:[...groups.values()].sort((a,b)=>a.d-b.d)[0],
      near:__W.near?.forageId,bag:__W.G.story.S.bag.filter(i=>i.id==='deepwood_apple').reduce((n,i)=>n+i.qty,0),
      day:__W.TOD.save().day,harvestDay:__W.G.story.S.flags['forage:'+s.id]};}""")
  frame('apple-ripe',7000+apple['ix'],7000+apple['iz'],hx=apple['x']-apple['ix'],hz=apple['z']-apple['iz'])
  before=fruit_state();log('FRUIT BEFORE',before)
  assert before['near']=='dw-apple-grove' and before['ripe'] and before['group']['count']==before['expected'] and before['expected']>=9
  p.keyboard.press('e');p.wait_for_timeout(350);p.evaluate('()=>__cap.warm(3)')
  after=fruit_state();log('FRUIT AFTER',after)
  assert not after['ripe'] and after['harvestDay']==after['day'] and after['bag']==before['bag']+1
  assert after['group']['count']==before['expected'] and after['group']['material']==before['group']['material'] and after['group']['map']!=before['group']['map']
  if '--skip-harvest-capture' not in sys.argv: save('apple-harvested')
  (out/'report.json').write_text(json.dumps({'issues':issues,'shots':sorted(p.name for p in out.glob('*.png')),'map':8,'render_stats':render_stats,'mapData':data,'line':line,'owlDay':owl_lit,'harvestBefore':before,'harvestAfter':after},indent=2))
  browser.close()
  sys.exit(0)
 # Real bird shade/ref poses from the earlier live captures.
 frame('macaw-day',7003.4778316,6916.2302998,hx=6.894,hz=-4.549)
 macaw_lit=lighting();log('MACAW LIGHT',[q for q in macaw_lit if q['kind']=='bird_macaw'])
 frame('raven-day',6965.9679552,6834.8878432,hx=-3.076,hz=-6.121)
 raven_lit=lighting();log('RAVEN LIGHT',[q for q in raven_lit if q['kind']=='bird_raven'])
 # Graphics setting verification at the SAME live location and state.
 p.evaluate("()=>{__cap.shadow(false);__cap.warm(2)}");save('raven-shadows-off')
 off=lighting();assert all(not q['cast'] and not q['contact'] for q in off);log('SHADOWS OFF',off)
 p.evaluate("()=>{__cap.shadow(true);__cap.warm(2)}")
 # A natural night view: owl remains visible, diurnal birds roost, art is
 # illuminated according to the actual moon/sky rather than a filter.
 frame('owl-night',7002.9193823,6940.795882,h=.75,hx=3.398,hz=-6.51,warm=16)
 night=lighting();log('NIGHT LIGHT',[q for q in night if q['kind']=='bird_white_owl'])
 # Storm reduces shadows and all birds retreat in the actual actor update.
 storm=p.evaluate("""()=>{const w=__W.DEEPWOOD._debug.wildlife,cam={x:__W.P.x,y:9,z:__W.P.z+10};
 for(let i=0;i<35;i++)w.update(i*.12,cam,{name:'storm',rain:1,windNow:3,black:0,flash:0},__W.TOD,__W.P,{dt:.12,storm:1,shadowWeight:0});
 return w.list.filter(a=>a.kind.startsWith('bird')).map(a=>({kind:a.kind,state:a.state,visible:a.s.visible,contact:a.sh.visible,cast:a.cast?.visible??false}));}""")
 assert all(q['state']=='hidden' and not q['visible'] and not q['cast'] and not q['contact'] for q in storm)
 log('STORM BIRDS',len(storm))
 (out/'report.json').write_text(json.dumps({'issues':issues,'shots':sorted(p.name for p in out.glob('*.png')),'map':8,'render_stats':render_stats,'mapData':data,'line':line,'owlDay':owl_lit,'macawDay':macaw_lit,'ravenDay':raven_lit,'shadowsOff':off,'owlNight':night,'storm':storm},indent=2))
 browser.close()
