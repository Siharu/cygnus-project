"""Full-game asset placement, overlap, and visual audit across all public maps & interiors.

Audits all 10 public exterior maps (0..8, 10) across key vantage points and all 21 public
interiors using headless Chrome + SwiftShader WebGL2 (one Chromium instance at a time).
Seeds each parent map cleanly in its own browser context so Chapter 1 travel gates never
block auditing and SwiftShader GPU memory stays bounded.

Excludes the hidden optional encounter (Map 9) to keep spoilers out of public audit logs.

Usage:
  python3 tools/full_game_audit.py --part exteriors_a   # Maps 1, 2, 3, 4 (or add 0)
  python3 tools/full_game_audit.py --part exteriors_b   # Maps 5, 6, 7, 8, 10
  python3 tools/full_game_audit.py --part interiors_a   # Map 0 (10 rooms) + Map 5 (rain_cabin)
  python3 tools/full_game_audit.py --part interiors_b   # Map 2 (4), Map 7 (3), Map 10 (3)
"""
from __future__ import annotations

import argparse
import functools
import http.server
import json
import mimetypes
import subprocess
import sys
import threading
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "review" / "full_game_audit"
OUT.mkdir(parents=True, exist_ok=True)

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
        return MIME_EXTRA.get(ext) or mimetypes.guess_type(path)[0] or "application/octet-stream"

    def log_message(self, format: str, *args) -> None:
        pass


def road_x_rr(z: float) -> float:
    return 9.0 * math.sin(z * 0.05 + 0.4) + 3.6 * math.sin(z * 0.12 + 2.0)


def road_x_emb(z: float) -> float:
    return (
        6.0 * math.sin((z - 6.0) * 0.028) * min(1.0, max(0.0, (10.0 - z) / 40.0))
        - max(0.0, -z - 30.0) * 0.17
        + 40.0 * (1.0 - math.cos(math.pi * min(1.0, max(0.0, (-z - 120.0) / 145.0)))) * 0.5
    )


import math  # noqa: E402


def make_seed(map_id: int, x: float, z: float) -> tuple[str, dict]:
    script = f"""
import {{ fresh, exportSaveData }} from './src/station/story/core.js';
const S = fresh();
Object.assign(S.flags, {{ chapterOne: true, chapterExpanded: true, arrived: true, relayChecked: true, survey: true }});
S.player = {{ map: {map_id}, room: -1, x: {x:.4f}, z: {z:.4f} }};
S.time.hour = 14;
Object.assign(S.settings, {{
  gfx: 1, envTier: 0, qShadows: false, qWeather: 0.35, qHalos: false,
  mute: true, vol: 0, calm: true, dev: true, devPlacement: false, devOverlap: false, devOversize: false
}});
console.log(JSON.stringify({{ seed: exportSaveData(S), settings: S.settings }}));
"""
    raw = subprocess.check_output(["node", "--input-type=module", "-e", script], cwd=str(ROOT), text=True)
    data = json.loads(raw.strip().splitlines()[-1])
    return data["seed"], data["settings"]


def wait_frames(page, count: int = 4, timeout_ms: int = 60000) -> None:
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


def sample_diagnostics(page) -> dict:
    page.evaluate(
        """() => {
          const s = window.__W.G.story.S.settings;
          s.dev = true; s.devOverlap = true; s.devOversize = true; s.devPlacement = false;
        }"""
    )
    wait_frames(page, 6, timeout_ms=60000)
    diag = page.evaluate("() => window.__W.assetDiagnostics()")
    page.evaluate(
        """() => {
          const s = window.__W.G.story.S.settings;
          s.devOverlap = false; s.devOversize = false;
        }"""
    )
    wait_frames(page, 3, timeout_ms=45000)
    return diag


def flush_report(out_json: Path, report: dict) -> None:
    out_json.write_text(json.dumps(report, indent=2))


def capture_spot(page, label: str, shot_name: str, report: dict, out_json: Path, x: float | None = None, z: float | None = None) -> dict:
    if x is not None and z is not None:
        page.evaluate("([px, pz]) => window.__W.tp(px, pz)", [x, z])
        wait_frames(page, 5, timeout_ms=60000)
    diag = sample_diagnostics(page)
    page.screenshot(path=str(OUT / shot_name), timeout=60000)
    state = page.evaluate("() => ({ map: window.__W.MAP, room: window.__W.IN, x: +window.__W.P.x.toFixed(2), z: +window.__W.P.z.toFixed(2) })")
    entry = {"label": label, "shot": shot_name, "state": state, "diag": diag}
    report["checks"].append(entry)
    flush_report(out_json, report)
    ov = diag.get("overlap", 0)
    oz = diag.get("oversize", 0)
    pr = diag.get("pairs", 0)
    print(f"[{label}] shot={shot_name} state=({state['map']},{state['room']},{state['x']},{state['z']}) cand={diag.get('candidates')} overlap={ov} oversize={oz} pairs={pr} trunc={diag.get('truncated')} issues={len(diag.get('issues') or [])}", flush=True)
    if ov > 0 or oz > 0:
        print(f"  ISSUES: {json.dumps((diag.get('issues') or [])[:12])}", flush=True)
    return entry


def with_map_context(browser, base_url: str, map_id: int, start_x: float, start_z: float, report: dict, fn) -> None:
    ctx = browser.new_context(viewport={"width": 1280, "height": 720})
    page = ctx.new_page()
    tag = f"m{map_id}"
    page.on("pageerror", lambda e: report["consoleErrors"].append(f"[{tag}] pageerror: {e}"))
    page.on("console", lambda m: report["consoleErrors"].append(f"[{tag}] console.error: {m.text}") if m.type == "error" else None)
    page.on("requestfailed", lambda r: report["networkErrors"].append(f"[{tag}] FAIL {r.url}: {r.failure}") if r.url.startswith(base_url) else None)
    page.on("response", lambda r: report["networkErrors"].append(f"[{tag}] {r.status} {r.url}") if r.status >= 400 and r.url.startswith(base_url) else None)
    try:
        seed, settings = make_seed(map_id, start_x, start_z)
        page.add_init_script(
            f"""
            if (!localStorage.getItem('qa-ctx-{map_id}')) {{
                localStorage.clear();
                localStorage.setItem('drifter.auto', {json.dumps(seed)});
                localStorage.setItem('drifter.settings', {json.dumps(json.dumps(settings))});
                localStorage.setItem('qa-ctx-{map_id}', '1');
            }}
            """
        )
        page.goto(f"{base_url}/?nointro", wait_until="domcontentloaded", timeout=180000)
        page.wait_for_selector('#menu [data-m="continue"]:not([disabled])', state="visible", timeout=240000)
        page.locator('#menu [data-m="continue"]').click(timeout=60000)
        page.wait_for_function("(m) => window.__W?.started && window.__W.MAP === m && !window.__W.busy", arg=map_id, timeout=300000)
        page.evaluate("() => window.__W.TOD.setHour(14)")
        wait_frames(page, 6, timeout_ms=60000)
        fn(page)
    except Exception as e:
        msg = f"[{tag}] FATAL: {e}"
        report["fatal"].append(msg)
        print(msg, flush=True)
    finally:
        ctx.close()


def enter_and_audit(page, label: str, shot_name: str, report: dict, out_json: Path, *, relay_room: int | None = None, building: str | None = None) -> None:
    if relay_room is not None:
        page.evaluate("(r) => window.__go(r)", relay_room)
        page.wait_for_function("(r) => window.__W && window.__W.IN === r && !window.__W.busy", arg=relay_room, timeout=120000)
    else:
        page.evaluate("(b) => window.__goB(b)", building)
        page.wait_for_function("() => window.__W && window.__W.IN === 9 && !window.__W.busy", timeout=120000)
    wait_frames(page, 6, timeout_ms=60000)
    capture_spot(page, label, shot_name, report, out_json)
    page.evaluate("() => { if (window.__W.IN >= 0 && window.__W.IN < 3) window.__go(-1); else window.__goB(null); }")
    page.wait_for_function("() => window.__W && window.__W.IN === -1 && !window.__W.busy", timeout=120000)
    wait_frames(page, 4, timeout_ms=60000)


EXTERIOR_PLANS = {
    "exteriors_m4": [
        (4, 3000.0, 3020.0, [
            ("m4_meadow_south", "ext_m4_meadow_south.png", 3000.0, 3020.0),
            ("m4_meadow_mid", "ext_m4_meadow_mid.png", 3000.0, 2960.0),
        ]),
    ],
    "exteriors_m5": [
        (5, 4000.0 + road_x_rr(18.0), 4018.0, [
            ("m5_wetroad_south", "ext_m5_wetroad_south.png", 4000.0 + road_x_rr(18.0), 4018.0),
            ("m5_wetroad_cabin", "ext_m5_wetroad_cabin.png", 4000.0 + road_x_rr(-28.0), 3972.0),
            ("m5_wetroad_north", "ext_m5_wetroad_north.png", 4000.0 + road_x_rr(-104.0), 3896.0),
        ]),
    ],
    "exteriors_m6": [
        (6, 5000.0 + road_x_emb(12.0), 5012.0, [
            ("m6_embankment_south", "ext_m6_embankment_south.png", 5000.0 + road_x_emb(12.0), 5012.0),
            ("m6_embankment_floodplain", "ext_m6_embankment_floodplain.png", 5000.0 + road_x_emb(-175.0), 4825.0),
            ("m6_embankment_north", "ext_m6_embankment_north.png", 5000.0 + road_x_emb(-252.0), 4748.0),
        ]),
    ],
    "exteriors_m7": [
        (7, 6000.0, 6018.0, [
            ("m7_base_south", "ext_m7_base_south.png", 6000.0, 6018.0),
            ("m7_base_yard", "ext_m7_base_yard.png", 6000.0, 5998.0),
        ]),
    ],
    "exteriors_m8": [
        (8, 7000.0, 7010.0, [
            ("m8_deepwood_spawn", "ext_m8_deepwood_spawn.png", None, None),
            ("m8_deepwood_mid", "ext_m8_deepwood_mid.png", 7000.0, 6915.0),
        ]),
    ],
    "exteriors_m10": [
        (10, 9000.0, 9010.0, [
            ("m10_village_green", "ext_m10_village_green.png", 9000.0, 9010.0),
            ("m10_village_hollow", "ext_m10_village_hollow.png", 9000.5, 8976.6),
        ]),
    ],
    "exteriors_m5_m6": [
        (5, 4000.0 + road_x_rr(18.0), 4018.0, [
            ("m5_wetroad_south", "ext_m5_wetroad_south.png", 4000.0 + road_x_rr(18.0), 4018.0),
            ("m5_wetroad_cabin", "ext_m5_wetroad_cabin.png", 4000.0 + road_x_rr(-28.0), 3972.0),
            ("m5_wetroad_north", "ext_m5_wetroad_north.png", 4000.0 + road_x_rr(-104.0), 3896.0),
        ]),
        (6, 5000.0 + road_x_emb(12.0), 5012.0, [
            ("m6_embankment_south", "ext_m6_embankment_south.png", 5000.0 + road_x_emb(12.0), 5012.0),
            ("m6_embankment_floodplain", "ext_m6_embankment_floodplain.png", 5000.0 + road_x_emb(-175.0), 4825.0),
            ("m6_embankment_north", "ext_m6_embankment_north.png", 5000.0 + road_x_emb(-252.0), 4748.0),
        ]),
    ],
    "exteriors_m7_m8_m10": [
        (7, 6000.0, 6018.0, [
            ("m7_base_south", "ext_m7_base_south.png", 6000.0, 6018.0),
            ("m7_base_yard", "ext_m7_base_yard.png", 6000.0, 5998.0),
        ]),
        (8, 7000.0, 7010.0, [
            ("m8_deepwood_spawn", "ext_m8_deepwood_spawn.png", None, None),
            ("m8_deepwood_mid", "ext_m8_deepwood_mid.png", 7000.0, 6915.0),
        ]),
        (10, 9000.0, 9010.0, [
            ("m10_village_green", "ext_m10_village_green.png", 9000.0, 9010.0),
            ("m10_village_hollow", "ext_m10_village_hollow.png", 9000.5, 8976.6),
        ]),
    ],
    "exteriors_a": [
        (1, 912.0, 0.0, [
            ("m1_silvan_west", "ext_m1_silvan_west.png", 912.0, 0.0),
            ("m1_silvan_river", "ext_m1_silvan_river.png", 986.0, 0.0),
            ("m1_silvan_east", "ext_m1_silvan_east.png", 1085.0, 0.0),
        ]),
        (2, 0.0, 1020.0, [
            ("m2_city_central", "ext_m2_city_central.png", 0.0, 1020.0),
            ("m2_city_north_avenue", "ext_m2_city_north_avenue.png", 0.0, 895.0),
            ("m2_city_seafront", "ext_m2_city_seafront.png", 0.0, 1140.0),
        ]),
        (3, 2000.0, 2008.0, [
            ("m3_overlook", "ext_m3_overlook.png", None, None),
        ]),
        (4, 3000.0, 3020.0, [
            ("m4_meadow_south", "ext_m4_meadow_south.png", 3000.0, 3020.0),
            ("m4_meadow_mid", "ext_m4_meadow_mid.png", 3000.0, 2960.0),
        ]),
    ],
    "exteriors_b": [
        (5, 4000.0 + road_x_rr(18.0), 4018.0, [
            ("m5_wetroad_south", "ext_m5_wetroad_south.png", 4000.0 + road_x_rr(18.0), 4018.0),
            ("m5_wetroad_cabin", "ext_m5_wetroad_cabin.png", 4000.0 + road_x_rr(-28.0), 3972.0),
            ("m5_wetroad_north", "ext_m5_wetroad_north.png", 4000.0 + road_x_rr(-104.0), 3896.0),
        ]),
        (6, 5000.0 + road_x_emb(12.0), 5012.0, [
            ("m6_embankment_south", "ext_m6_embankment_south.png", 5000.0 + road_x_emb(12.0), 5012.0),
            ("m6_embankment_floodplain", "ext_m6_embankment_floodplain.png", 5000.0 + road_x_emb(-175.0), 4825.0),
            ("m6_embankment_north", "ext_m6_embankment_north.png", 5000.0 + road_x_emb(-252.0), 4748.0),
        ]),
        (7, 6000.0, 6018.0, [
            ("m7_base_south", "ext_m7_base_south.png", 6000.0, 6018.0),
            ("m7_base_yard", "ext_m7_base_yard.png", 6000.0, 5998.0),
        ]),
        (8, 7000.0, 7010.0, [
            ("m8_deepwood_spawn", "ext_m8_deepwood_spawn.png", None, None),
            ("m8_deepwood_mid", "ext_m8_deepwood_mid.png", 7000.0, 6915.0),
        ]),
        (10, 9000.0, 9010.0, [
            ("m10_village_green", "ext_m10_village_green.png", 9000.0, 9010.0),
            ("m10_village_hollow", "ext_m10_village_hollow.png", 9000.5, 8976.6),
        ]),
    ],
}

INTERIOR_PLANS = {
    "interiors_m0_a": [
        (0, 0.0, 6.0, [
            ("int_m0_relay0", "int_m0_relay0.png", 0, None),
            ("int_m0_relay1", "int_m0_relay1.png", 1, None),
            ("int_m0_relay2", "int_m0_relay2.png", 2, None),
            ("int_m0_cottage", "int_m0_cottage.png", None, "cottage"),
            ("int_m0_booth", "int_m0_booth.png", None, "booth"),
        ]),
    ],
    "interiors_m0_b": [
        (0, 0.0, 6.0, [
            ("int_m0_wtower", "int_m0_wtower.png", None, "wtower"),
            ("int_m0_shed", "int_m0_shed.png", None, "shed"),
            ("int_m0_depot", "int_m0_depot.png", None, "depot"),
            ("int_m0_wtch", "int_m0_wtch.png", None, "wtch"),
            ("int_m0_ruin", "int_m0_ruin.png", None, "ruin"),
        ]),
    ],
    "interiors_m5": [
        (5, 4000.0 + road_x_rr(-28.0), 3972.0, [
            ("int_m5_rain_cabin", "int_m5_rain_cabin.png", None, "rain_cabin"),
        ]),
    ],
    "interiors_m2": [
        (2, 0.0, 1020.0, [
            ("int_m2_city_office", "int_m2_city_office.png", None, "city_office"),
            ("int_m2_city_shop", "int_m2_city_shop.png", None, "city_shop"),
            ("int_m2_city_flat", "int_m2_city_flat.png", None, "city_flat"),
            ("int_m2_city_underground", "int_m2_city_underground.png", None, "city_underground"),
        ]),
    ],
    "interiors_m7_m10": [
        (7, 6000.0, 6018.0, [
            ("int_m7_army_command", "int_m7_army_command.png", None, "army_command"),
            ("int_m7_army_mess", "int_m7_army_mess.png", None, "army_mess"),
            ("int_m7_army_stores", "int_m7_army_stores.png", None, "army_stores"),
        ]),
        (10, 9000.0, 9010.0, [
            ("int_m10_village_hall", "int_m10_village_hall.png", None, "village_hall"),
            ("int_m10_village_gardener", "int_m10_village_gardener.png", None, "village_gardener"),
            ("int_m10_village_east_house", "int_m10_village_east_house.png", None, "village_east_house"),
        ]),
    ],
    "interiors_a": [
        (0, 0.0, 6.0, [
            ("int_m0_relay0", "int_m0_relay0.png", 0, None),
            ("int_m0_relay1", "int_m0_relay1.png", 1, None),
            ("int_m0_relay2", "int_m0_relay2.png", 2, None),
            ("int_m0_cottage", "int_m0_cottage.png", None, "cottage"),
            ("int_m0_booth", "int_m0_booth.png", None, "booth"),
            ("int_m0_wtower", "int_m0_wtower.png", None, "wtower"),
            ("int_m0_shed", "int_m0_shed.png", None, "shed"),
            ("int_m0_depot", "int_m0_depot.png", None, "depot"),
            ("int_m0_wtch", "int_m0_wtch.png", None, "wtch"),
            ("int_m0_ruin", "int_m0_ruin.png", None, "ruin"),
        ]),
        (5, 4000.0 + road_x_rr(-28.0), 3972.0, [
            ("int_m5_rain_cabin", "int_m5_rain_cabin.png", None, "rain_cabin"),
        ]),
    ],
    "interiors_b": [
        (2, 0.0, 1020.0, [
            ("int_m2_city_office", "int_m2_city_office.png", None, "city_office"),
            ("int_m2_city_shop", "int_m2_city_shop.png", None, "city_shop"),
            ("int_m2_city_flat", "int_m2_city_flat.png", None, "city_flat"),
            ("int_m2_city_underground", "int_m2_city_underground.png", None, "city_underground"),
        ]),
        (7, 6000.0, 6018.0, [
            ("int_m7_army_command", "int_m7_army_command.png", None, "army_command"),
            ("int_m7_army_mess", "int_m7_army_mess.png", None, "army_mess"),
            ("int_m7_army_stores", "int_m7_army_stores.png", None, "army_stores"),
        ]),
        (10, 9000.0, 9010.0, [
            ("int_m10_village_hall", "int_m10_village_hall.png", None, "village_hall"),
            ("int_m10_village_gardener", "int_m10_village_gardener.png", None, "village_gardener"),
            ("int_m10_village_east_house", "int_m10_village_east_house.png", None, "village_east_house"),
        ]),
    ],
}


MIXED_PLANS = {
    "verify_m0_ext": [
        (0, 0.0, 6.0, [
            ("ext", "m0_station_yard", "ext_m0_station_yard.png", 0.0, 6.0),
            ("ext", "m0_station_west_depot", "ext_m0_station_west_depot.png", -24.0, -2.0),
            ("ext", "m0_station_east_cottage_ruin", "ext_m0_station_east_cottage_ruin.png", 19.4, -2.0),
        ]),
    ],
    "verify_m0_int": [
        (0, 0.0, 6.0, [
            ("relay", "int_m0_relay0", "int_m0_relay0.png", 0, None),
            ("relay", "int_m0_relay2", "int_m0_relay2.png", 2, None),
            ("bld", "int_m0_booth", "int_m0_booth.png", None, "booth"),
            ("bld", "int_m0_shed", "int_m0_shed.png", None, "shed"),
            ("bld", "int_m0_depot", "int_m0_depot.png", None, "depot"),
            ("bld", "int_m0_wtch", "int_m0_wtch.png", None, "wtch"),
            ("bld", "int_m0_ruin", "int_m0_ruin.png", None, "ruin"),
        ]),
    ],
    "verify_m1_m2": [
        (1, 1085.0, 0.0, [
            ("ext", "m1_silvan_east", "ext_m1_silvan_east.png", 1085.0, 0.0),
        ]),
        (2, 0.0, 1020.0, [
            ("ext", "m2_city_central", "ext_m2_city_central.png", 0.0, 1020.0),
            ("bld", "int_m2_city_underground", "int_m2_city_underground.png", None, "city_underground"),
        ]),
    ],
    "verify_m5_m7": [
        (5, 4000.0 + road_x_rr(18.0), 4018.0, [
            ("ext", "m5_wetroad_south", "ext_m5_wetroad_south.png", 4000.0 + road_x_rr(18.0), 4018.0),
            ("ext", "m5_wetroad_north", "ext_m5_wetroad_north.png", 4000.0 + road_x_rr(-104.0), 3896.0),
        ]),
        (7, 6000.0, 6018.0, [
            ("bld", "int_m7_army_mess", "int_m7_army_mess.png", None, "army_mess"),
            ("bld", "int_m7_army_stores", "int_m7_army_stores.png", None, "army_stores"),
        ]),
    ],
}


def main() -> None:
    global OUT
    choices = sorted(set(EXTERIOR_PLANS.keys()) | set(INTERIOR_PLANS.keys()) | set(MIXED_PLANS.keys()))
    parser = argparse.ArgumentParser()
    parser.add_argument("--part", choices=choices, required=True)
    parser.add_argument("--out", default=str(OUT), help="Output directory for screenshots and JSON")
    args = parser.parse_args()

    OUT = Path(args.out).resolve()
    OUT.mkdir(parents=True, exist_ok=True)
    out_json = OUT / f"results_{args.part}.json"
    handler = functools.partial(QuietHandler, directory=str(ROOT))
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base_url = f"http://127.0.0.1:{srv.server_port}"

    report: dict = {"part": args.part, "startedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "checks": [], "consoleErrors": [], "networkErrors": [], "fatal": []}
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(
                executable_path="/usr/bin/google-chrome",
                args=["--no-sandbox", "--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--use-gl=angle", "--ignore-gpu-blocklist"],
            )
            if args.part in EXTERIOR_PLANS:
                for map_id, sx, sz, spots in EXTERIOR_PLANS[args.part]:
                    def run_spots(page, _spots=spots):
                        for label, shot, px, pz in _spots:
                            capture_spot(page, label, shot, report, out_json, px, pz)
                    with_map_context(browser, base_url, map_id, sx, sz, report, run_spots)
                    flush_report(out_json, report)
            elif args.part in INTERIOR_PLANS:
                for map_id, sx, sz, rooms in INTERIOR_PLANS[args.part]:
                    def run_rooms(page, _rooms=rooms):
                        for label, shot, r, b in _rooms:
                            enter_and_audit(page, label, shot, report, out_json, relay_room=r, building=b)
                    with_map_context(browser, base_url, map_id, sx, sz, report, run_rooms)
                    flush_report(out_json, report)
            else:
                for map_id, sx, sz, items in MIXED_PLANS[args.part]:
                    def run_mixed(page, _items=items):
                        for item in _items:
                            kind = item[0]
                            if kind == "ext":
                                _, label, shot, px, pz = item
                                capture_spot(page, label, shot, report, out_json, px, pz)
                            else:
                                _, label, shot, r, b = item
                                enter_and_audit(page, label, shot, report, out_json, relay_room=r, building=b)
                    with_map_context(browser, base_url, map_id, sx, sz, report, run_mixed)
                    flush_report(out_json, report)
            browser.close()
    finally:
        flush_report(out_json, report)
        print(f"WROTE {out_json} (checks={len(report['checks'])}, console={len(report['consoleErrors'])}, net={len(report['networkErrors'])}, fatal={len(report['fatal'])})", flush=True)
        srv.shutdown()


if __name__ == "__main__":
    main()
