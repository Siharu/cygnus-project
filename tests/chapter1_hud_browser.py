"""Isolated actual DOM/CSS test; no game renderer, no web deployment."""
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
import os, re
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server = ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT)))
Thread(target=server.serve_forever,daemon=True).start()
url = f'http://127.0.0.1:{server.server_port}/'
html = re.sub(r'<script type="module">.*?</script>','',(ROOT/'index.html').read_text(),flags=re.S)
html = html.replace('</head>','<link rel="stylesheet" href="/src/station/story/hud.css"></head>')
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
    for w,h,scale in [(320,568,1.3),(393,720,1.3),(667,375,1),(844,390,1.3),(640,360,1),(1280,720,1.3)]:
        ctx=browser.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True)
        page=ctx.new_page()
        page.route(url,lambda r:r.fulfill(status=200,content_type='text/html',body=html))
        page.goto(url)
        page.evaluate("""async ({scale})=>{
          document.body.className='touch-hud';
          document.documentElement.style.setProperty('--hud',scale);
          document.documentElement.style.setProperty('--text',scale);
          const {createWorldPrompt}=await import('/src/station/world_prompt.js');
          document.getElementById('ov').classList.add('hide');
          const labels=['Scan','Examine kitchen table with a very long wrapped inspection label','Leave'];
          const calls=[];let idx=0;const model=()=>({text:labels[idx],interact:true,count:3,index:idx+1,actionKey:'TAP'});
          const prompt=createWorldPrompt(document.getElementById('pr'),{touch:true,snapshot:()=>idx,onAct:()=>calls.push('wrong-action'),onCycle:(i)=>{calls.push(i);idx=(idx+1)%labels.length;prompt.update(model());}});
          prompt.update(model());window.calls=calls;
        }""",{'scale':scale})
        page.evaluate('document.fonts.ready')
        cycle=page.locator('.pr-cycle')
        base=cycle.bounding_box()
        assert base['width']>=44 and base['height']>=44,(w,h,base)
        x=base['x']+base['width']/2;y=base['y']+base['height']/2
        for i in range(3):
            page.touchscreen.tap(x,y)
            after=cycle.bounding_box()
            assert after==base,(w,h,i,after,base)
        assert page.evaluate('window.calls')==[0,1,2],(w,h,page.evaluate('window.calls'))
        page.evaluate("""async ()=>{
           document.body.className='titling';document.getElementById('ov').classList.remove('hide');
           document.getElementById('ovs').remove();document.getElementById('ov').classList.add('live');
           const {createTitleMenu}=await import('/src/station/title_menu.js');
           const {fresh,createSaves}=await import('/src/station/story/core.js');
           const s=fresh(),saves=createSaves(localStorage);saves.write('auto',s);
           createTitleMenu({game:{story:{S:s},saves},start:()=>{},touch:true});
        }""")
        page.evaluate('document.fonts.ready')
        bounds=page.evaluate("""()=>{
          const box=e=>{const r=e.getBoundingClientRect();return {t:r.top,b:r.bottom,h:r.height,w:r.width,l:r.left,r:r.right}};
          return {menu:box(document.getElementById('menu')),footer:box(document.getElementById('foot')),
            buttons:[...document.querySelectorAll('#menu button')].map(box)};
        }""")
        for b in bounds['buttons']:
            assert b['h']>=44 and b['b']<=bounds['menu']['b']+.1 and b['t']>=bounds['menu']['t']-.1,(w,h,b,bounds)
            assert b['b']<=bounds['footer']['t']+.1,(w,h,b,bounds)
        assert bounds['footer']['b']<=h+.1,(w,h,bounds)
        print(f'{w}x{h} scale {scale}: 3 same-point native touch cycles; stable {base}; all six title actions clear footer')
        ctx.close()

    # Selected checkpoint from in-game load gets an explicit confirmation, never latest fallback.
    ctx=browser.new_context(viewport={'width':640,'height':360})
    page=ctx.new_page();page.route(url,lambda r:r.fulfill(status=200,content_type='text/html',body=html));page.goto(url)
    page.evaluate("""async ()=>{
      const {createTitleMenu}=await import('/src/station/title_menu.js');
      const {fresh,createSaves}=await import('/src/station/story/core.js');
      const s=fresh(),saves=createSaves(localStorage);
      s.player={map:0,room:1,x:0,z:0};saves.write('slot2',s);
      s.player={map:0,room:-1,x:0,z:0};saves.write('auto',s);
      localStorage.setItem('drifter.pending','slot2');
      document.getElementById('ovs').remove();document.getElementById('ov').classList.add('live');
      window.started=0;createTitleMenu({game:{story:{S:s},saves},start:()=>window.started++,touch:false});
    }""")
    assert 'Slot 2' in page.locator('#tp').inner_text()
    assert 'Equipment room' in page.locator('#tp').inner_text()
    page.locator('[data-p="resume-pending"]').click()
    assert page.evaluate("window.started===1&&localStorage.getItem('drifter.pending')==='slot2'")
    print('exact selected slot remains pending through confirmation; title does not substitute autosave')
    browser.close()
server.shutdown()
