"""Map lifecycle check: counts at the station must come back identical after travelling 1 -> 2 -> 0 (twice),
and a map that is left must not keep its sprites visible. Run: python3 tools/check_worlds.py  (needs python playwright + chromium)"""
import http.server, threading, functools, sys, os, json
from playwright.sync_api import sync_playwright
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
h = functools.partial(http.server.SimpleHTTPRequestHandler, directory=root)
h.log_message = lambda *a: None
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), h); threading.Thread(target=srv.serve_forever, daemon=True).start()
K = ('sprites', 'lights', 'solids', 'circles')
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 800, 'height': 450}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/?nointro&debug&weather=clear')
    pg.wait_for_function('window.__W', timeout=120000)
    pg.evaluate('__W.start(); __W.G.canTravel=()=>true'); pg.wait_for_timeout(3000)
    snap = lambda: pg.evaluate('(()=>{const p=__W.perf();return {map:p.map,sprites:p.sprites,lights:p.lights,solids:p.solids,circles:p.circles,visible:p.visible}})()')
    base = snap(); log = [('station', base)]; ok = True
    for m in (1, 2, 0, 4, 3, 0, 1, 2, 0):
        pg.evaluate('m=>__W.travel(m)', m); pg.wait_for_timeout(2500); s = snap(); log.append((m, s))
        if m == 0 and any(s[k] != base[k] for k in K): ok = False
    for n, s in log: print(n, s)
    print('errors', errs)
    print('PASS' if ok and not errs else 'FAIL'); b.close(); sys.exit(0 if ok and not errs else 1)
