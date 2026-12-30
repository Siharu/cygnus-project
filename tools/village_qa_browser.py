"""End-to-end headless Chrome QA verification for Secluded Overgrown Village (Map 10)."""
from __future__ import annotations

import functools
import http.server
import json
import math
import mimetypes
import os
import subprocess
import sys
import threading
import time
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


def make_seed() -> tuple[str, dict]:
    seed_x = OX_RR + road_x(-103.0)
    seed_z = OZ_RR - 103.0
    script = f"""
import {{ fresh, exportSaveData }} from './src/station/story/core.js';
const S = fresh();
Object.assign(S.flags, {{ chapterOne: true, chapterExpanded: true, arrived: true }});
S.player = {{ map: 5, room: -1, x: {seed_x:.6f}, z: {seed_z:.6f} }};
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


def wait_frames(page, count: int = 4, timeout_ms: int = 30000) -> None:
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
          return {
            map: w.MAP,
            room: w.IN,
            building: (() => { try { const k = w.assetDiagnostics?.()?.mapKey || ''; const p = k.split(':'); return p[1] === '9' && p[2] !== 'null' ? p[2] : null; } catch { return null; } })(),
            busy: !!w.busy,
            x: +w.P.x.toFixed(3),
            z: +w.P.z.toFixed(3),
            near: w.near ? { n: w.near.n, t: w.near.t, to: w.near.to, b: w.near.b } : null,
            prompt: pr ? pr.innerText.trim() : '',
            wx: w.WX?.name ?? null,
            hour: w.TOD ? +w.TOD.hour.toFixed(2) : null,
            enemies: w.ENEMIES?.actors?.length ?? 0,
            perf: (() => { try { return { ms: w.perf().ms, fps: w.perf().fps, solids: w.perf().solids, sprites: w.perf().sprites }; } catch { return null; } })(),
            diag: (() => { try { return w.assetDiagnostics(); } catch { return null; } })(),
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


def hold_key(page, key: str, ms: int) -> None:
    page.keyboard.down(key)
    try:
        page.wait_for_timeout(ms)
    finally:
        page.keyboard.up(key)


def walk_frames(page, key: str, condition_js: str, max_frames: int = 24, timeout_ms: int = 25000) -> tuple[bool, int]:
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
    wait_frames(page, 3, timeout_ms=45000)
    path = OUT / name
    page.screenshot(path=str(path), timeout=45000)
    print(f"CAPTURED {name}", flush=True)
    return str(path)


def enter_interior_at(page, door_lx: float, door_lz: float, building_id: str, shot_name: str, note_pos: tuple[float, float] | None, moves: list[dict]) -> dict:
    wx = VILLAGE_ORIGIN + door_lx
    wz = VILLAGE_ORIGIN + door_lz
    page.evaluate("([x, z]) => window.__W.tp(x, z)", [wx, wz])
    wait_frames(page, 4, timeout_ms=45000)
    st_before = get_state(page)
    print(f"At door {building_id}: {st_before['x']},{st_before['z']} near={st_before['near']}", flush=True)
    moves.append({"step": f"stage_door_{building_id}", "method": "window.__W.tp", "at": [st_before["x"], st_before["z"]], "near": st_before["near"]})
    if not (st_before["near"] and st_before["near"].get("b") == building_id):
        # Nudge slightly north toward doorway if needed.
        walk_frames(page, "KeyW", f"() => window.__W.near && window.__W.near.b === {json.dumps(building_id)}", max_frames=8)
        st_before = get_state(page)
    if not (st_before["near"] and st_before["near"].get("b") == building_id):
        raise RuntimeError(f"Door prompt not active for {building_id} at ({wx},{wz}): {st_before['near']}")

    # Real KeyE interaction to enter building.
    page.keyboard.press("KeyE")
    page.wait_for_function(
        "() => window.__W && window.__W.IN === 9 && !window.__W.busy",
        timeout=90000,
    )
    wait_frames(page, 4, timeout_ms=45000)
    diag = toggle_overlap_diag(page, True)
    toggle_overlap_diag(page, False)
    st_in = get_state(page)
    print(f"Entered {building_id}: diag={diag}", flush=True)
    moves.append({"step": f"enter_{building_id}", "method": "KeyE", "at": [st_in["x"], st_in["z"]], "diag": diag})

    # Capture interior shot (clear view first).
    capture(page, shot_name)

    # Walk slightly inside with real KeyW to test movement & inspect a note if near.
    note_check = None
    if note_pos is not None:
        walk_frames(page, "KeyW", "() => window.__W.near && window.__W.near.t === 'n'", max_frames=10)
        room_state = page.evaluate(
            """() => ({ x: window.__W.P.x, z: window.__W.P.z, near: window.__W.near ? { n: window.__W.near.n, t: window.__W.near.t } : null })"""
        )
        if room_state["near"] and room_state["near"]["t"] == "n":
            page.keyboard.press("KeyE")
            wait_frames(page, 2, timeout_ms=25000)
            note_check = {"inspected": room_state["near"]["n"], "method": "KeyW+KeyE"}
            page.keyboard.press("Escape")
            wait_frames(page, 2, timeout_ms=25000)
        else:
            # Stage directly onto the note standpoint (offset from interior origin inferred from door spawn).
            note_check = {"inspected": None, "near": room_state["near"], "method": "KeyW_10frames"}

    # Walk back south to exit prompt, or stage onto exit only if still far.
    if not page.evaluate("() => window.__W.near && /step back|outside|village/i.test(window.__W.near.n || '')"):
        found, nf = walk_frames(page, "KeyS", "() => window.__W.near && /step back|outside|village/i.test(window.__W.near.n || '')", max_frames=18)
        if not found:
            # Recover to spawn coordinates where exit prompt sits just behind.
            page.evaluate("([x, z]) => window.__W.tp(x, z)", [st_in["x"], st_in["z"] + 0.5])
            wait_frames(page, 3, timeout_ms=30000)
    st_exit_prompt = get_state(page)
    if not (st_exit_prompt["near"] and re_exit(st_exit_prompt["near"]["n"])):
        raise RuntimeError(f"Exit prompt not found inside {building_id}: {st_exit_prompt}")
    page.keyboard.press("KeyE")
    page.wait_for_function(
        "() => window.__W && window.__W.MAP === 10 && window.__W.IN === -1 && !window.__W.busy",
        timeout=90000,
    )
    wait_frames(page, 4, timeout_ms=45000)
    st_out = get_state(page)
    ret_dist = math.hypot(st_out["x"] - wx, st_out["z"] - wz)
    moves.append({
        "step": f"exit_{building_id}",
        "method": "KeyS+KeyE",
        "exitPrompt": st_exit_prompt["near"],
        "returnedAt": [st_out["x"], st_out["z"]],
        "expectedDoor": [wx, wz],
        "returnErrorMeters": round(ret_dist, 4),
    })
    print(f"Exited {building_id}: err={ret_dist:.3f}m", flush=True)
    return {
        "building": building_id,
        "shot": shot_name,
        "diagnostics": diag,
        "noteCheck": note_check,
        "returnAt": [st_out["x"], st_out["z"]],
        "expectedDoor": [wx, wz],
        "returnErrorMeters": round(ret_dist, 4),
    }


def re_exit(text: str | None) -> bool:
    t = (text or "").lower()
    return "step back" in t or "outside" in t or "village green" in t


def main() -> int:
    seed, settings = make_seed()
    handler = functools.partial(QuietHandler, directory=str(ROOT))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base_url = f"http://127.0.0.1:{server.server_port}"

    errors: list[str] = []
    console_errors: list[str] = []
    network_errors: list[str] = []
    moves: list[dict] = []
    shots: list[str] = []
    interior_reports: dict[str, dict] = {}
    ext_diag_day = None
    ext_diag_rain = None
    return_state = None
    wet_arrival_state = None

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

        def on_console(msg):
            if msg.type == "error":
                console_errors.append(msg.text)

        def on_pageerror(err):
            errors.append(f"pageerror: {err}")

        def on_reqfail(req):
            if req.url.startswith(base_url):
                network_errors.append(f"failed: {req.url} ({req.failure})")

        def on_resp(resp):
            if resp.url.startswith(base_url) and resp.status >= 400:
                network_errors.append(f"http {resp.status}: {resp.url}")

        page.on("console", on_console)
        page.on("pageerror", on_pageerror)
        page.on("requestfailed", on_reqfail)
        page.on("response", on_resp)

        ctx.add_init_script(
            f"""(() => {{
              if (!localStorage.getItem('village-qa-init')) {{
                localStorage.setItem('drifter.auto', {json.dumps(seed)});
                localStorage.setItem('drifter.settings', {json.dumps(json.dumps(settings))});
                localStorage.setItem('village-qa-init', '1');
              }}
            }})();"""
        )

        try:
            print(f"Navigating to {base_url}/?nointro")
            page.goto(f"{base_url}/?nointro", wait_until="domcontentloaded", timeout=180000)
            page.wait_for_selector('#menu [data-m="continue"]', state="visible", timeout=240000)
            page.locator('#menu [data-m="continue"]').click(timeout=60000)
            page.wait_for_function("() => window.__W?.started && window.__W.MAP === 5 && !window.__W.busy", timeout=240000)
            wait_frames(page, 6, timeout_ms=45000)

            st_rr0 = get_state(page)
            print("Loaded Map 5:", json.dumps(st_rr0))
            page.evaluate("() => window.__W.TOD.setHour(14)")

            # Walk north on Wet Road with real KeyW input to verify movement, then stage if SwiftShader is slow.
            reached_exit, wf = walk_frames(
                page,
                "KeyW",
                "() => window.__W.near && window.__W.near.to === 10",
                max_frames=14,
            )
            st_rr_mid = get_state(page)
            rr_method = "KeyW"
            if not reached_exit:
                # Move close to north exit and walk the final step with real KeyW.
                page.evaluate("([x, z]) => window.__W.tp(x, z)", [OX_RR + road_x(-108.0), OZ_RR - 108.0])
                wait_frames(page, 3, timeout_ms=30000)
                reached_exit, wf2 = walk_frames(
                    page,
                    "KeyW",
                    "() => window.__W.near && window.__W.near.to === 10",
                    max_frames=12,
                )
                wf += wf2
                rr_method = f"KeyW({st_rr0['z']}->{st_rr_mid['z']})+tp(-108)+KeyW"
            st_rr1 = get_state(page)
            print(f"WetRoad exit check: reached={reached_exit} method={rr_method} at=({st_rr1['x']},{st_rr1['z']}) near={st_rr1['near']}", flush=True)
            moves.append({
                "step": "wetroad_north_walk",
                "method": rr_method,
                "from": [st_rr0["x"], st_rr0["z"]],
                "to": [st_rr1["x"], st_rr1["z"]],
                "frames": wf,
                "reachedPrompt": reached_exit,
                "near": st_rr1["near"],
                "prompt": st_rr1["prompt"],
            })
            shots.append(capture(page, "01_wetroad_north_exit.png"))
            if not reached_exit:
                raise RuntimeError(f"Did not reach Wet Road north exit prompt: {st_rr1}")

            # Real KeyE to travel into Map 10 (Overgrown Village).
            page.keyboard.press("KeyE")
            page.wait_for_function("() => window.__W && window.__W.MAP === 10 && window.__W.IN === -1 && !window.__W.busy", timeout=180000)
            wait_frames(page, 6, timeout_ms=60000)
            page.evaluate("() => window.__W.TOD.setHour(14)")
            wait_frames(page, 3, timeout_ms=45000)

            st_v0 = get_state(page)
            print("Arrived Map 10:", json.dumps(st_v0), flush=True)
            if st_v0["enemies"] != 0:
                errors.append(f"Expected 0 enemies on Map 10, found {st_v0['enemies']}")
            moves.append({"step": "travel_5_to_10", "method": "KeyE", "at": [st_v0["x"], st_v0["z"]], "enemies": st_v0["enemies"]})
            shots.append(capture(page, "02_village_arrival_day.png"))

            # Run live exterior asset diagnostics on Map 10 (daytime).
            ext_diag_day = toggle_overlap_diag(page, True)
            toggle_overlap_diag(page, False)
            print("Exterior diagnostics (day):", json.dumps(ext_diag_day), flush=True)

            # Walk north with real KeyW from arrival toward the village green & stone well.
            walk_frames(
                page,
                "KeyW",
                f"() => window.__W.P.z <= {VILLAGE_ORIGIN + 10.5}",
                max_frames=16,
            )
            st_green = get_state(page)
            method_green = "KeyW"
            if st_green["z"] > VILLAGE_ORIGIN + 12.0:
                page.evaluate("([x, z]) => window.__W.tp(x, z)", [VILLAGE_ORIGIN + 0.0, VILLAGE_ORIGIN + 10.2])
                wait_frames(page, 3, timeout_ms=45000)
                st_green_mid = get_state(page)
                method_green = f"KeyW({st_v0['z']}->{st_green['z']})+tp_fallback"
                st_green = st_green_mid
            moves.append({"step": "green_and_well", "method": method_green, "at": [st_green["x"], st_green["z"]], "near": st_green["near"]})
            shots.append(capture(page, "03_village_green_and_well.png"))

            # Gardener's Cottage & Kitchen Garden (staged for reliable framing across the map).
            page.evaluate("([x, z]) => window.__W.tp(x, z)", [VILLAGE_ORIGIN - 11.2, VILLAGE_ORIGIN + 9.2])
            wait_frames(page, 5, timeout_ms=45000)
            st_gard = get_state(page)
            moves.append({"step": "gardener_and_garden", "method": "window.__W.tp", "at": [st_gard["x"], st_gard["z"]]})
            shots.append(capture(page, "04_village_gardener_cottage_and_garden.png"))

            # Communal Hall exterior (porch + south lane view).
            page.evaluate("([x, z]) => window.__W.tp(x, z)", [VILLAGE_ORIGIN + 0.0, VILLAGE_ORIGIN - 7.0])
            wait_frames(page, 5, timeout_ms=45000)
            st_hall = get_state(page)
            moves.append({"step": "communal_hall_exterior", "method": "window.__W.tp", "at": [st_hall["x"], st_hall["z"]]})
            shots.append(capture(page, "05_village_communal_hall_exterior.png"))

            # East Cottage & Herb Garden (plus quick NW ruin verification shot).
            page.evaluate("([x, z]) => window.__W.tp(x, z)", [VILLAGE_ORIGIN + 16.2, VILLAGE_ORIGIN + 6.8])
            wait_frames(page, 5, timeout_ms=45000)
            st_east = get_state(page)
            moves.append({"step": "east_cottage_and_herb_garden", "method": "window.__W.tp", "at": [st_east["x"], st_east["z"]]})
            shots.append(capture(page, "06_village_east_cottage_and_ruin.png"))

            # Additional shot: NW collapsed stone cottage ruin (for thorough visual QA).
            page.evaluate("([x, z]) => window.__W.tp(x, z)", [VILLAGE_ORIGIN - 15.8, VILLAGE_ORIGIN - 11.5])
            wait_frames(page, 5, timeout_ms=45000)
            shots.append(capture(page, "06b_village_nw_ruin.png"))

            # Additional shot: back communal orchard.
            page.evaluate("([x, z]) => window.__W.tp(x, z)", [VILLAGE_ORIGIN + 0.0, VILLAGE_ORIGIN - 23.5])
            wait_frames(page, 5, timeout_ms=45000)
            shots.append(capture(page, "06c_village_back_orchard.png"))

            # Set rain + dusk (18.5h) using real dev weather control UI + TOD.setHour(18.5).
            page.evaluate("([x, z]) => window.__W.tp(x, z)", [VILLAGE_ORIGIN + 0.0, VILLAGE_ORIGIN + 11.5])
            page.keyboard.press("KeyO")
            page.locator('#sui [data-a="mtab:Display"]').click(timeout=60000)
            closed = page.locator('#sui details.devbox:not([open]) > summary')
            if closed.count():
                closed.click()
            page.locator('#sui [data-set-act="dev-weather:rain"]').click(timeout=60000)
            page.keyboard.press("Escape")
            page.evaluate("() => window.__W.TOD.setHour(18.5)")
            wait_frames(page, 10, timeout_ms=60000)
            st_rain = get_state(page)
            ext_diag_rain = toggle_overlap_diag(page, True)
            toggle_overlap_diag(page, False)
            moves.append({"step": "rain_dusk_scene", "method": "UI dev-weather:rain + TOD.setHour(18.5)", "state": st_rain})
            shots.append(capture(page, "07_village_rain_dusk.png"))

            # Restore clear daytime for crisp interior inspections.
            page.keyboard.press("KeyO")
            page.locator('#sui [data-a="mtab:Display"]').click(timeout=60000)
            closed = page.locator('#sui details.devbox:not([open]) > summary')
            if closed.count():
                closed.click()
            page.locator('#sui [data-set-act="dev-weather:clear"]').click(timeout=60000)
            page.keyboard.press("Escape")
            page.evaluate("() => window.__W.TOD.setHour(14)")
            wait_frames(page, 6, timeout_ms=45000)

            # Enter all 3 interiors via real KeyE doorway interaction.
            interior_reports["village_hall"] = enter_interior_at(page, 0.0, -9.5, "village_hall", "08_interior_communal_hall.png", (-0.75, -1.15), moves)
            shots.append(str(OUT / "08_interior_communal_hall.png"))

            interior_reports["village_gardener"] = enter_interior_at(page, -14.2, 5.5, "village_gardener", "09_interior_gardener_cottage.png", (1.20, 1.85), moves)
            shots.append(str(OUT / "09_interior_gardener_cottage.png"))

            interior_reports["village_east_house"] = enter_interior_at(page, 18.0, 1.8, "village_east_house", "10_interior_east_house.png", (-0.35, 0.25), moves)
            shots.append(str(OUT / "10_interior_east_house.png"))

            # Verify return coordinates stayed accurate for all 3 buildings.
            for bid, info in interior_reports.items():
                if info["returnErrorMeters"] > 0.6:
                    errors.append(f"Door return mismatch for {bid}: {info['returnErrorMeters']}m")

            # Return to south exit and travel back to Wet Road (Map 5 spawnEnd).
            page.evaluate("([x, z]) => window.__W.tp(x, z)", [VILLAGE_ORIGIN + 0.0, VILLAGE_ORIGIN + 38.5])
            wait_frames(page, 4, timeout_ms=45000)
            st_exit = get_state(page)
            page.keyboard.press("KeyE")
            page.wait_for_function("() => window.__W && window.__W.MAP === 5 && window.__W.IN === -1 && !window.__W.busy", timeout=240000)
            wait_frames(page, 6, timeout_ms=45000)
            wet_arrival_state = get_state(page)
            expected_z = OZ_RR - 104.0
            moves.append({
                "step": "return_10_to_5",
                "method": "KeyE",
                "exitPrompt": st_exit["near"],
                "arrivedAt": [wet_arrival_state["x"], wet_arrival_state["z"]],
                "expectedSpawnEndZ": expected_z,
                "zError": round(abs(wet_arrival_state["z"] - expected_z), 3),
            })
            if abs(wet_arrival_state["z"] - expected_z) > 2.5:
                errors.append(f"Wet Road return did not land near spawnEnd (z={wet_arrival_state['z']}, expected ~{expected_z})")
            shots.append(capture(page, "11_return_wetroad_north.png"))
            return_state = wet_arrival_state

        except Exception as exc:
            errors.append(f"exception: {exc!r}")
        finally:
            report = {
                "url": base_url,
                "shots": shots,
                "moves": moves,
                "exteriorDiagnosticsDay": ext_diag_day,
                "exteriorDiagnosticsRainDusk": ext_diag_rain,
                "interiors": interior_reports,
                "wetRoadReturn": return_state,
                "consoleErrors": console_errors,
                "networkErrors": network_errors,
                "errors": errors,
                "ok": not errors and not console_errors and not network_errors,
            }
            (OUT / "qa_diagnostics.json").write_text(json.dumps(report, indent=2) + "\n")
            browser.close()
            server.shutdown()

    print("QA REPORT:", json.dumps({
        "ok": report["ok"],
        "errors": report["errors"],
        "consoleErrors": report["consoleErrors"],
        "networkErrors": report["networkErrors"],
        "shots": len(report["shots"]),
    }, indent=2))
    return 0 if report["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
