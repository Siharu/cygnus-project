"""Native meadow-only light-direction regression capture. Requires Playwright
and a Chromium executable. CHROMIUM_PATH and MEADOW_QA_OUT are optional.
The serialized fixture starts the actual game; only diagnostic solar azimuth
is overridden, in the browser, after the normal camera transition.
"""
from playwright.sync_api import sync_playwright
import subprocess,json,threading,http.server,functools,pathlib,time,base64,os,shutil
repo=pathlib.Path(__file__).resolve().parents[1];out=pathlib.Path(os.environ.get('MEADOW_QA_OUT',repo/'review'/'meadow_directional'));out.mkdir(parents=True,exist_ok=True)
seed=json.loads(subprocess.check_output(['node','--input-type=module','-e',"""import {fresh,exportSaveData} from './src/station/story/core.js'; const S=fresh(); Object.assign(S.flags,{chapterOne:true,chapterExpanded:true,arrived:true}); S.player={map:10,room:-1,x:9091,z:9025};S.time.hour=12.5;Object.assign(S.settings,{gfx:1,envTier:1,qShadows:true,qWeather:.65,qHalos:true,mute:true,vol:0,calm:false,dev:false});console.log(JSON.stringify({seed:exportSaveData(S),settings:S.settings}));"""],text=True))
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(repo)));threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or ('/tmp/chromium' if pathlib.Path('/tmp/chromium').is_file() else shutil.which('chromium')),headless=True,args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--use-gl=angle','--ignore-gpu-blocklist','--disable-dev-shm-usage'])
 pg=b.new_page(viewport={'width':640,'height':360})
 errors=[];pg.on('pageerror',lambda ex:errors.append(str(ex)));pg.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' else None);pg.on('response',lambda r:errors.append(str(r.status)+' '+r.url) if r.status>=400 else None)
 pg.add_init_script(f"localStorage.setItem('drifter.auto',{json.dumps(seed['seed'])}); localStorage.setItem('drifter.settings',{json.dumps(json.dumps(seed['settings']))})")
 print('Starting Chromium',flush=True)
 pg.goto(f'http://127.0.0.1:{server.server_port}/?nointro',wait_until='domcontentloaded',timeout=180000)
 print('Page loaded',flush=True)
 pg.wait_for_selector('#menu [data-m="continue"]:not([disabled])',state='visible',timeout=240000);pg.locator('#menu [data-m="continue"]').click(timeout=60000)
 print('Continue clicked',flush=True)
 pg.wait_for_function('()=>__W.MAP===10&&!__W.busy&&__W.started',timeout=240000)
 print('Loaded map 10',flush=True)
 pg.evaluate('()=>{__W.WX.load({name:"clear",wet:0,timer:500});__W.TOD.setHour(12.5)}')
 pg.wait_for_function('()=>__W.view===1 && [...document.body.children].filter(e=>e.style.position==="fixed" && e.style.pointerEvents==="none" && ["4","5"].includes(e.style.zIndex)).every(e=>Number(getComputedStyle(e).opacity)<.015)',timeout=360000,polling=1000)
 print('Camera settled',flush=True)
 def snap(name):
  result=pg.evaluate("""()=>new Promise(resolve=>requestAnimationFrame(()=>{
    const canvas=[...document.querySelectorAll('canvas')].sort((a,b)=>b.clientWidth*b.clientHeight-a.clientWidth*a.clientHeight)[0];
    resolve({png:canvas.toDataURL(),map:__W.MAP,view:__W.view,hour:__W.TOD.hour,p:{x:__W.P.x,z:__W.P.z},sun:__W.TOD.sunDir.toArray(),day:__W.TOD.daylight,weather:__W.WX.name,w:canvas.width,h:canvas.height})
  }))""")
  raw=base64.b64decode(result.pop('png').split(',')[1]);(out/(name+'.png')).write_bytes(raw)
  print(name,result,'errors',len(errors),'bytes',len(raw),flush=True);return result
 results=[snap('01-midday')];(out/'trace.json').write_text(json.dumps({'frames':results,'errors':errors},indent=2))
 if errors:
  print(errors[:10],flush=True);(out/'trace.json').write_text(json.dumps({'frames':results,'errors':errors},indent=2));b.close();raise SystemExit(1)
 # Diagnostic only: same game camera, time, exposure, weather and sun elevation,
 # reverse the shared world vector after the native day/night updater.
 pg.evaluate('''()=>{const tod=__W.TOD; const update=tod.update.bind(tod);window.qaSunSide=1;tod.update=(...a)=>{const result=update(...a);const x=0,z=window.qaSunSide*.8660254,y=.5;tod.sunDir.set(x,y,z);tod.lightDir.set(x,y,z);tod.sunLocal.set(x,y,z);return result;};}''')
 results.append(snap('02-sun-north'));(out/'trace.json').write_text(json.dumps({'frames':results,'errors':errors},indent=2))
 pg.evaluate('()=>{window.qaSunSide=-1}')
 results.append(snap('03-sun-south'))
 (out/'trace.json').write_text(json.dumps({'frames':results,'errors':errors},indent=2))
 print('FINAL',len(errors),errors[:10],flush=True);b.close()
