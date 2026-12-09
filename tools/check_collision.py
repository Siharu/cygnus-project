"""Collision velocity check (PLAN.md Task 2):
1. Standing player placed inside each station building collider must never gain speed (> 0.1).
2. Walking and running into walls must never exceed run speed (7.2).
Run: python3 tools/check_collision.py"""
import http.server, threading, functools, sys, os
from playwright.sync_api import sync_playwright

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
h = functools.partial(http.server.SimpleHTTPRequestHandler, directory=root)
h.log_message = lambda *a: None
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), h)
threading.Thread(target=srv.serve_forever, daemon=True).start()

def launch_browser(p):
    for ch in (None, 'chrome', 'msedge'):
        try:
            kw = {'args': ['--ignore-gpu-blocklist']}
            if ch: kw['channel'] = ch
            return p.chromium.launch(**kw)
        except Exception:
            pass
    return p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])

with sync_playwright() as p:
    b = launch_browser(p)
    pg = b.new_page(viewport={'width': 800, 'height': 450})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/?nointro&debug&weather=clear')
    pg.wait_for_function('window.__W', timeout=120000)
    pg.evaluate('__W.start()')
    pg.wait_for_timeout(1500)
    ok = True
    # 1. Place standing player inside every station building collider
    blds = pg.evaluate('Object.entries(__W.BLD).map(([id,b])=>({id,x:b.x,z:b.z}))')
    for bl in blds:
        pg.evaluate('b=>{__W.P.vx=0;__W.P.vz=0;__W.P.x=b.x;__W.P.z=b.z;}', bl)
        pg.wait_for_timeout(120)
        spd = pg.evaluate('Math.hypot(__W.P.vx, __W.P.vz)')
        print(f"stand-in {bl['id']}: speed={spd:.3f}")
        if spd > 0.1: ok = False
    # 2. Run into station wall
    pg.evaluate('()=>{const b=__W.BLD.station;__W.P.x=b.x;__W.P.z=b.z+b.rz+0.8;__W.P.vx=0;__W.P.vz=0;}')
    pg.keyboard.down('ShiftLeft')
    pg.keyboard.down('KeyW')
    max_run = 0.0
    for _ in range(15):
        pg.wait_for_timeout(50)
        v = pg.evaluate('Math.hypot(__W.P.vx, __W.P.vz)')
        if v > max_run: max_run = v
    pg.keyboard.up('KeyW')
    pg.keyboard.up('ShiftLeft')
    print(f"run-into-wall max speed={max_run:.3f}")
    if max_run > 7.25: ok = False
    print('errors', errs)
    print('PASS' if ok and not errs else 'FAIL')
    b.close()
    sys.exit(0 if ok and not errs else 1)
