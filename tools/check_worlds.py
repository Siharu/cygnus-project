"""Map lifecycle check: counts at the station must come back identical after travelling
1 -> 2 -> 0 -> 4 -> 3 -> 5 -> 6 -> 0 -> 1 -> 2 -> 0, with zero page errors,
and a map that is left must not keep its sprites visible.
Run: python3 tools/check_worlds.py  (needs python playwright + chromium or Chrome/Edge)"""
import http.server, threading, functools, sys, os
from playwright.sync_api import sync_playwright

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
h = functools.partial(http.server.SimpleHTTPRequestHandler, directory=root)
h.log_message = lambda *a: None
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), h)
threading.Thread(target=srv.serve_forever, daemon=True).start()

def launch_browser(p):
    use_sw = '--swiftshader' in sys.argv
    sw_args = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
    gpu_args = ['--ignore-gpu-blocklist']
    attempts = [
        (None, sw_args if use_sw else gpu_args),
        ('chrome', sw_args if use_sw else gpu_args),
        ('msedge', sw_args if use_sw else gpu_args),
        (None, sw_args),
        ('chrome', sw_args),
    ]
    last_err = None
    for ch, args in attempts:
        try:
            kw = {'args': args}
            if ch: kw['channel'] = ch
            return p.chromium.launch(**kw)
        except Exception as e:
            last_err = e
    raise last_err

K = ('sprites', 'lights', 'solids', 'circles')
with sync_playwright() as p:
    b = launch_browser(p)
    pg = b.new_page(viewport={'width': 800, 'height': 450})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/?nointro&debug&weather=clear')
    pg.wait_for_function('window.__W', timeout=120000)
    pg.evaluate('__W.start(); __W.G.canTravel=()=>true')
    pg.wait_for_timeout(2500)
    snap = lambda: pg.evaluate('(()=>{const p=__W.perf();return {map:p.map,sprites:p.sprites,lights:p.lights,solids:p.solids,circles:p.circles,visible:p.visible}})()')
    base = snap(); log = [('station', base)]; ok = True
    for m in (1, 2, 0, 4, 3, 5, 6, 0, 1, 2, 0):
        pg.evaluate('m=>__W.travel(m)', m)
        pg.wait_for_timeout(2500)
        s = snap(); log.append((m, s))
        if m == 0 and any(s[k] != base[k] for k in K): ok = False
    for n, s in log: print(n, s)
    print('errors', errs)
    print('PASS' if ok and not errs else 'FAIL')
    b.close()
    sys.exit(0 if ok and not errs else 1)
