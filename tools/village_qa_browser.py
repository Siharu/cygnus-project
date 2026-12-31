"""End-to-end headless Chrome QA verification for Secluded Overgrown Village (Map 10) — Round 2.

Supports `--part exterior` (Wet Road -> Map 10 arrival -> landmarks -> rain/dusk, 01..07 incl.
03b_village_stone_effigy.png & 06c_village_root_hollow.png), `--part interiors` (resumes saved
Map 10 game directly via Continue -> enters/exits all 3 redesigned interiors -> returns to Wet
Road spawnEnd, 08..11), or `--part all`. Splitting avoids long SwiftShader shell timeouts.
"""
from __future__ import annotations

import argparse
import functools
import http.server
import json
import math
import mimetypes
import subprocess
import sys
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "review" / "village_qa"
OUT.mkdir(parents=True, exist_ok=True)

VILLAGE_ORIGIN = 9000
OX_RR, OZ_RR = 4000, 4000


def road_x(z: float) -> float:
    return 9.0 * math.sin(z * 0.05 + 0.4) + 3.6 * math.sin(z * 0.12 + 2.0)


MIME_EXTRA = {
    ".js": "text/javascript",
    ".mjs": "text/javascript",
    ".css": "text/css",
    ".json": "application/json",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".svg": "image/svg+xml",
    ".woff2": "font/woff2",
    ".glb": "model/gltf-binary",
    ".ogg": "audio/ogg",
    ".mp3": "audio/mpeg",
}


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def guess_type(self, path: str) -> str:
        ext = Path(path).suffix.lower()
        if ext in MIME_EXTRA:
            return MIME_EXTRA[ext]
        return mimetypes.guess_type(path)[0] or "application/octet-stream"

    def log_message(self, format: str, *args) -> None:
        pass


def make_seed(target_map: int, x: float, z: float) -> tuple[str, dict]:
    script = f"""
import {{ fresh, exportSaveData }} from './src/station/story/core.js';
const S = fresh();
Object.assign(S.flags, {{ chapterOne: true, chapterExpanded: true, arrived: true }});
S.player = {{ map: {target_map}, room: -1, x: {x:.6f}, z: {z:.6f} }};
S.time.hour = 14;
Object.assign(S.settings, {{
  gfx: 1, envTier: 0, qShadows: false, qWeather: 0.45, qHalos: false,
  mute: true, vol: 0, calm: false, dev: true, devPlacement: false, devOverlap: false, devOversize: false
}});
console.log(JSON.stringify({{ seed: exportSaveData(S), settings: S.settings }}));
"""
    raw = subprocess.check_output(["node", "--input-type=module", "-e", script], cwd=str(ROOT), text=True)
    data = json.loads(raw.strip().splitlines()[-1])
    return data["seed"], data["settings"]


def wait_frames(page, count: int = 4, timeout_ms: int = 45000) -> None:
    page.evaluate(
        """(n) => new Promise((resolve, reject) => {
          let left = n;
          const timer = setTimeout(() => reject(new Error('raf timeout')), %d);
          function step() {
            if (--left <= 0) { clearTimeout(timer); resolve(); return; }
            requestAnimationFrame(step);
          }
          requestAnimationFrame(step);
        })"""
        % timeout_ms,
        count,
    )


def get_state(page) -> dict:
    return page.evaluate(
        """() => {
          const w = window.__W;
          if (!w) return null;
          const pr = document.getElementById('pr');
          const d = (() => { try { return w.assetDiagnostics(); } catch { return null; } })();
          const parts = (d?.mapKey || '').split(':');
          return {
            map: w.MAP,
            room: w.IN,
            building: parts[1] === '9' && parts[2] !== 'null' ? parts[2] : null,
            busy: !!w.busy,
            x: +w.P.x.toFixed(3),
            z: +w.P.z.toFixed(3),
            near: w.near ? { n: w.near.n, t: w.near.t, to: w.near.to, b: w.near.b } : null,
            prompt: pr ? pr.innerText.trim() : '',
            wx: w.WX?.name ?? null,
            hour: w.TOD ? +w.TOD.hour.toFixed(2) : null,
            enemies: w.ENEMIES?.actors?.length ?? 0,
            diag: d,
          };
        }"""
    )


def toggle_overlap_diag(page, enabled: bool) -> dict:
    page.evaluate(
        """(on) => {
          const s = window.__W.G.story.S.settings;
          s.dev = true;
          s.devOverlap = !!on;
        }""",
        enabled,
    )
    wait_frames(page, 6, timeout_ms=45000)
    return page.evaluate("() => window.__W.assetDiagnostics()")


def walk_frames(page, key: str, condition_js: str, max_frames: int = 16, timeout_ms: int = 30000) -> tuple[bool, int]:
    page.keyboard.down(key)
    frames = 0
    try:
        while frames < max_frames:
            wait_frames(page, 2, timeout_ms=timeout_ms)
            frames += 2
            if page.evaluate(condition_js):
                return True, frames
    finally:
        page.keyboard.up(key)
    return bool(page.evaluate(condition_js)), frames


def capture(page, name: str) -> str:
    wait_frames(page, 4, timeout_ms=45000)
    path = OUT / name
    page.screenshot(path=str(path), timeout=45000)
    print(f"CAPTURED {name}", flush=True)
    return str(path)


def enter_interior_at(page, door_lx: float, door_lz: float, building_id: str, shot_name: str, moves: list[dict]) -> dict:
    wx = VILLAGE_ORIGIN + door_lx
    wz = VILLAGE_ORIGIN + door_lz
    page.evaluate("([x, z]) => window.__W.tp(x, z)", [wx, wz])
    wait_frames(page, 4, timeout_ms=45000)
    st_before = get_state(page)
    print(f"At door {building_id}: {st_before['x']},{st_before['z']} near={st_before['near']}", flush=True)
    if not (st_before["near"] and st_before["near"].get("b") == building_id):
        raise RuntimeError(f"Door prompt not active for {building_id} at ({wx},{wz}): {st_before['near']}")

    page.keyboard.press("KeyE")
    page.wait_for_function("() => window.__W && window.__W.IN === 9 && !window.__W.busy", timeout=90000)
    wait_frames(page, 4, timeout_ms=45000)
    diag = toggle_overlap_diag(page, True)
    toggle_overlap_diag(page, False)
    st_in = get_state(page)
    print(f"Entered {building_id}: diag={json.dumps(diag)}", flush=True)
    capture(page, shot_name)

    # Brief real KeyW/KeyS movement check inside room, return to exit prompt.
    walk_frames(page, "KeyW", "() => window.__W.near && window.__W.near.t === 'n'", max_frames=8)
    after_w = get_state(page)
    if not page.evaluate("() => window.__W.near && /step back|outside|village green/i.test(window.__W.near.n || '')"):
        found, _ = walk_frames(page, "KeyS", "() => window.__W.near && /step back|outside|village green/i.test(window.__W.near.n || '')", max_frames=14)
        if not found:
            page.evaluate("([x, z]) => window.__W.tp(x, z)", [st_in["x"], st_in["z"] + 0.45])
            wait_frames(page, 3, timeout_ms=30000)
    st_exit = get_state(page)
    if not (st_exit["near"] and any(k in (st_exit["near"].get("n") or "").lower() for k in ("step back", "outside", "village green"))):
        raise RuntimeError(f"Exit prompt not active inside {building_id}: {st_exit}")

    page.keyboard.press("KeyE")
    page.wait_for_function("() => window.__W && window.__W.MAP === 10 && window.__W.IN === -1 && !window.__W.busy", timeout=90000)
    wait_frames(page, 4, timeout_ms=45000)
    st_out = get_state(page)
    err_m = round(math.hypot(st_out["x"] - wx, st_out["z"] - wz), 4)
    print(f"Exited {building_id}: err={err_m:.3f}m", flush=True)
    moves.append({
        "step": f"interior_{building_id}",
        "enter": "KeyE",
        "exit": "KeyS+KeyE",
        "afterKeyW": {"x": after_w["x"], "z": after_w["z"], "near": after_w["near"]},
        "returnErrorMeters": err_m,
    })
    return {"building": building_id, "shot": shot_name, "diagnostics": diag, "returnErrorMeters": err_m}


def run_exterior(page, base_url: str, report: dict) -> None:
    page.goto(f"{base_url}/?nointro", wait_until="domcontentloaded", timeout=180000)
    page.wait_for_selector('#menu [data-m="continue"]:not([disabled])', state="visible", timeout=240000)
    page.locator('#menu [data-m="continue"]').click(timeout=60000)
    page.wait_for_function("() => window.__W?.started && window.__W.MAP === 5 && !window.__W.busy", timeout=240000)
    wait_frames(page, 5)
    page.evaluate("() => window.__W.TOD.setHour(14)")
    st0 = get_state(page)
    print("Loaded Map 5:", json.dumps(st0), flush=True)

    reached, wf = walk_frames(page, "KeyW", "() => window.__W.near && window.__W.near.to === 10", max_frames=12)
    st_mid = get_state(page)
    rr_method = "KeyW"
    if not reached:
        page.evaluate("([x, z]) => window.__W.tp(x, z)", [OX_RR + road_x(-108.0), OZ_RR - 108.0])
        wait_frames(page, 3)
        reached, wf2 = walk_frames(page, "KeyW", "() => window.__W.near && window.__W.near.to === 10", max_frames=10)
        wf += wf2
        rr_method = f"KeyW({st0['z']}->{st_mid['z']})+tp(-108)+KeyW"
    st1 = get_state(page)
    report["moves"].append({"step": "wetroad_north_walk", "method": rr_method, "reached": reached, "near": st1["near"]})
    report["shots"].append(capture(page, "01_wetroad_north_exit.png"))
    if not reached:
        raise RuntimeError(f"Wet Road north exit prompt not reached: {st1}")

    page.keyboard.press("KeyE")
    page.wait_for_function("() => window.__W?.MAP === 10 && window.__W.IN === -1 && !window.__W.busy", timeout=240000)
    wait_frames(page, 6, timeout_ms=60000)
    page.evaluate("() => window.__W.TOD.setHour(14)")
    wait_frames(page, 4)
    st_v0 = get_state(page)
    print("Arrived Map 10:", json.dumps(st_v0), flush=True)
    if st_v0["enemies"] != 0:
        report["errors"].append(f"Expected 0 enemies on Map 10, got {st_v0['enemies']}")
    report["shots"].append(capture(page, "02_village_arrival_day.png"))

    report["exteriorDiagnosticsDay"] = toggle_overlap_diag(page, True)
    toggle_overlap_diag(page, False)
    print("Exterior diagnostics (day):", json.dumps(report["exteriorDiagnosticsDay"]), flush=True)

    # Central green & stone well (brief real KeyW walk first).
    walk_frames(page, "KeyW", f"() => window.__W.P.z <= {VILLAGE_ORIGIN + 10.5}", max_frames=10)
    st_w = get_state(page)
    if st_w["z"] > VILLAGE_ORIGIN + 12.0:
        page.evaluate("([x, z]) => window.__W.tp(x, z)", [VILLAGE_ORIGIN + 0.0, VILLAGE_ORIGIN + 10.0])
        wait_frames(page, 3)
    report["moves"].append({"step": "green_and_well", "method": f"KeyW(9034->{st_w['z']})+tp_fallback"})
    report["shots"].append(capture(page, "03_village_green_and_well.png"))

    # Close-up of Moss-Veiled Stone Effigy landmark.
    page.evaluate("([x, z]) => window.__W.tp(x, z)", [VILLAGE_ORIGIN - 7.0, VILLAGE_ORIGIN - 3.8])
    wait_frames(page, 4)
    report["shots"].append(capture(page, "03b_village_stone_effigy.png"))

    # Gardener's Cottage (narrowed bay porch) & derelict Kitchen Garden.
    page.evaluate("([x, z]) => window.__W.tp(x, z)", [VILLAGE_ORIGIN - 12.0, VILLAGE_ORIGIN + 7.5])
    wait_frames(page, 4)
    report["shots"].append(capture(page, "04_village_gardener_cottage_and_garden.png"))

    # Communal Hall (tightened proportions + raised porch + crooked belfry!).
    page.evaluate("([x, z]) => window.__W.tp(x, z)", [VILLAGE_ORIGIN + 0.0, VILLAGE_ORIGIN - 7.0])
    wait_frames(page, 4)
    report["shots"].append(capture(page, "05_village_communal_hall_exterior.png"))

    # East Cottage (sagged bay porch) + Herb Garden + SE boarded cottage + overturned handcart.
    page.evaluate("([x, z]) => window.__W.tp(x, z)", [VILLAGE_ORIGIN + 12.5, VILLAGE_ORIGIN + 10.5])
    wait_frames(page, 4)
    report["shots"].append(capture(page, "06_village_east_cottage_and_ruin.png"))

    # NW collapsed stone ruin + dead tree + rubble + briars.
    page.evaluate("([x, z]) => window.__W.tp(x, z)", [VILLAGE_ORIGIN - 15.8, VILLAGE_ORIGIN - 11.5])
    wait_frames(page, 4)
    report["shots"].append(capture(page, "06b_village_nw_ruin.png"))

    # Pale-Blossom Root Hollow (ancient banyan, dead stumps, seepage basin, pale wildflowers/reeds, broken walls).
    page.evaluate("([x, z]) => window.__W.tp(x, z)", [VILLAGE_ORIGIN + 0.5, VILLAGE_ORIGIN - 23.4])
    wait_frames(page, 5)
    report["shots"].append(capture(page, "06c_village_root_hollow.png"))

    # Rain + dusk (18:30) using real UI dev-weather:rain control + TOD.setHour(18.5).
    page.evaluate("([x, z]) => window.__W.tp(x, z)", [VILLAGE_ORIGIN - 3.0, VILLAGE_ORIGIN + 4.5])
    page.keyboard.press("KeyO")
    page.locator('#sui [data-a="mtab:Display"]').click(timeout=60000)
    closed = page.locator('#sui details.devbox:not([open]) > summary')
    if closed.count():
        closed.click()
    page.locator('#sui [data-set-act="dev-weather:rain"]').click(timeout=60000)
    page.keyboard.press("Escape")
    page.evaluate("() => window.__W.TOD.setHour(18.5)")
    wait_frames(page, 8, timeout_ms=60000)
    report["shots"].append(capture(page, "07_village_rain_dusk.png"))
    report["exteriorDiagnosticsRainDusk"] = toggle_overlap_diag(page, True)
    toggle_overlap_diag(page, False)


def run_interiors(page, base_url: str, report: dict) -> None:
    page.goto(f"{base_url}/?nointro", wait_until="domcontentloaded", timeout=180000)
    page.wait_for_selector('#menu [data-m="continue"]:not([disabled])', state="visible", timeout=240000)
    page.locator('#menu [data-m="continue"]').click(timeout=60000)
    page.wait_for_function("() => window.__W?.started && window.__W.MAP === 10 && !window.__W.busy", timeout=240000)
    wait_frames(page, 5)
    page.evaluate("() => window.__W.TOD.setHour(14)")
    wait_frames(page, 3)
    report["savedMap10ContinueWorked"] = True
    print("Resumed saved Map 10 game:", json.dumps(get_state(page)), flush=True)

    # All 3 redesigned interiors via real KeyE entry/exit.
    report["interiors"]["village_hall"] = enter_interior_at(page, 0.0, -9.5, "village_hall", "08_interior_communal_hall.png", report["moves"])
    report["interiors"]["village_gardener"] = enter_interior_at(page, -14.2, 5.5, "village_gardener", "09_interior_gardener_cottage.png", report["moves"])
    report["interiors"]["village_east_house"] = enter_interior_at(page, 18.0, 1.8, "village_east_house", "10_interior_east_house.png", report["moves"])
    for bid, info in report["interiors"].items():
        if info["returnErrorMeters"] > 0.6:
            report["errors"].append(f"Door return mismatch for {bid}: {info['returnErrorMeters']}m")

    # Return to Wet Road (Map 5 spawnEnd) via south exit + real KeyE.
    page.evaluate("([x, z]) => window.__W.tp(x, z)", [VILLAGE_ORIGIN + 0.0, VILLAGE_ORIGIN + 38.5])
    wait_frames(page, 4)
    st_exit = get_state(page)
    print("South exit:", json.dumps(st_exit["near"]), flush=True)
    page.keyboard.press("KeyE")
    page.wait_for_function("() => window.__W?.MAP === 5 && window.__W.IN === -1 && !window.__W.busy", timeout=240000)
    wait_frames(page, 5, timeout_ms=60000)
    page.evaluate("() => window.__W.TOD.setHour(14)")
    wait_frames(page, 3)
    st_ret = get_state(page)
    z_err = round(abs(st_ret["z"] - (OZ_RR - 104.0)), 3)
    report["wetRoadReturn"] = st_ret
    report["wetRoadZError"] = z_err
    report["shots"].append(capture(page, "11_return_wetroad_north.png"))
    if z_err > 2.5:
        report["errors"].append(f"Wet Road return zErr={z_err}m > 2.5m")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--part", choices=("exterior", "interiors", "all"), default="all")
    args = ap.parse_args()

    if args.part == "interiors":
        seed, settings = make_seed(10, VILLAGE_ORIGIN + 0.0, VILLAGE_ORIGIN - 9.5)
    else:
        seed, settings = make_seed(5, OX_RR + road_x(-103.0), OZ_RR - 103.0)

    handler = functools.partial(QuietHandler, directory=str(ROOT))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base_url = f"http://127.0.0.1:{server.server_port}"

    report: dict = {
        "part": args.part,
        "shots": [],
        "moves": [],
        "interiors": {},
        "consoleErrors": [],
        "networkErrors": [],
        "errors": [],
    }

    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path="/usr/bin/google-chrome",
            headless=True,
            args=[
                "--no-sandbox",
                "--enable-unsafe-swiftshader",
                "--use-angle=swiftshader",
                "--use-gl=angle",
                "--ignore-gpu-blocklist",
            ],
        )
        ctx = browser.new_context(viewport={"width": 1280, "height": 720}, device_scale_factor=1)
        page = ctx.new_page()
        page.on("console", lambda m: report["consoleErrors"].append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: report["errors"].append(f"pageerror: {e}"))
        page.on("requestfailed", lambda r: report["networkErrors"].append(f"failed: {r.url} ({r.failure})") if r.url.startswith(base_url) else None)
        page.on("response", lambda r: report["networkErrors"].append(f"http {r.status}: {r.url}") if r.url.startswith(base_url) and r.status >= 400 else None)

        ctx.add_init_script(
            f"""(() => {{
              if (!localStorage.getItem('village-qa-r2-{args.part}')) {{
                localStorage.setItem('drifter.auto', {json.dumps(seed)});
                localStorage.setItem('drifter.settings', {json.dumps(json.dumps(settings))});
                localStorage.setItem('village-qa-r2-{args.part}', '1');
              }}
            }})();"""
        )

        try:
            if args.part in ("exterior", "all"):
                run_exterior(page, base_url, report)
            if args.part in ("interiors", "all"):
                run_interiors(page, base_url, report)
        except Exception as exc:
            report["errors"].append(f"exception: {exc!r}")
        finally:
            report["ok"] = not (report["errors"] or report["consoleErrors"] or report["networkErrors"])
            out_json = OUT / f"qa_r2_{args.part}.json"
            out_json.write_text(json.dumps(report, indent=2) + "\n")
            browser.close()
            server.shutdown()

    print(f"QA R2 ({args.part}) OK={report['ok']} errors={report['errors']} console={report['consoleErrors']} net={report['networkErrors']}", flush=True)
    return 0 if report["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
