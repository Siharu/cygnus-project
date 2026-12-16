#!/usr/bin/env python3
"""
Asset usage audit & runtime network manifest generator for A Different Sky.

Step 1 (C0 crawl):
  Serves the repo on a local ephemeral port and runs headless Chromium via
  Playwright across:
    - maps      (default /): boot, companions, Logbook, Bag (all ART props),
                             Map, maps 0-6, with OP-01..OP-08 story flags set
    - interiors (default /): boot, map 0, relay rooms 0-2, all 7 hub interiors
    - glb       (?glb):      verifies GLB companions load (0 sprite frames)
    - sprites   (?sprites):  verifies SpriteV2 companions load
    - v1        (?v1):       verifies SpriteV1 fallback companions load

  Writes every requested repo-relative asset path (HTTP 200 under assets/) to
  tools/asset_manifest.txt.

Step 2 (Source cross-reference):
  Cross-references every tracked file under assets/ against
  tools/asset_manifest.txt AND against source code (including pattern-built
  names like frame_00..07, SRC-NNN, FURN_DEFS, LAYOUT.DEFS, HUB.DEFS, ART,
  HD_SPEC, SHEETS).

  Respects hard protection rules:
    - Never flags anything under assets/enemies/ except previews/ and preview/
    - Never flags any .glb or .blend file
    - Never flags JS runtime modules under assets/companion/

Usage:
  flock /tmp/chromium.lock python3 tools/unused_assets.py
  # Or in short locked chunks (courteous on shared VMs):
  flock /tmp/chromium.lock python3 tools/unused_assets.py --modes maps --state /tmp/crawl.json
  flock /tmp/chromium.lock python3 tools/unused_assets.py --modes interiors --state /tmp/crawl.json
  flock /tmp/chromium.lock python3 tools/unused_assets.py --modes glb,sprites,v1 --state /tmp/crawl.json
  # Re-run offline source cross-reference against existing manifest:
  python3 tools/unused_assets.py --skip-crawl
"""

from __future__ import annotations

import argparse
import functools
import http.server
import json
import re
import socketserver
import subprocess
import sys
import threading
import time
import urllib.parse
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

ALL_MODES = ["maps", "interiors", "glb", "sprites", "v1"]
MAPS = [0, 1, 2, 3, 4, 5, 6]
RELAY_ROOMS = [0, 1, 2]
HUB_ROOMS = ["cottage", "booth", "wtower", "shed", "depot", "wtch", "ruin"]
OPTIONAL_HOST_RE = re.compile(r"fonts\.(googleapis|gstatic)\.com")

EXTRA_MIME = {
    ".mjs": "text/javascript",
    ".js": "text/javascript",
    ".css": "text/css",
    ".html": "text/html",
    ".json": "application/json",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".svg": "image/svg+xml",
    ".glb": "model/gltf-binary",
    ".woff2": "font/woff2",
    ".ttf": "font/ttf",
    ".mp3": "audio/mpeg",
    ".ogg": "audio/ogg",
    ".wav": "audio/wav",
}

ALL_BAG_ART = [
    "battery_pack",
    "chips_packet",
    "crowbar",
    "energy_drink",
    "fire_extinguisher",
    "first_aid_kit",
    "flashlight",
    "handheld_radio",
    "instant_noodles",
    "juice_carton",
    "medicine_bottle",
    "milk_carton",
    "sandwich",
    "snack_bar",
    "soda_can",
    "tinned_food",
    "water_bottle",
]

SETUP_STORY_JS = """
() => {
  const G = window.__W.G;
  const S = G.story.S;
  S.settings.dev = true;
  S.settings.gfx = 0.75;
  S.companion = 'Shu';
  Object.assign(S.flags, {
    stationReport: true,
    relayChecked: true,
    bimoOut: true,
    bimoScoutDemo: true,
    logbookReviewed: true,
    shuMet: true,
    chosen: true,
    mapSeen: true,
  });
  for (const id of ['OP-01','OP-02','OP-03','OP-04','OP-05','OP-06','OP-07','OP-08']) {
    S.done[id] = S.done[id] || 1;
  }
  window.__W.start();
}
"""


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass

    def guess_type(self, path):
        ext = Path(path).suffix.lower()
        if ext in EXTRA_MIME:
            return EXTRA_MIME[ext]
        return super().guess_type(path)


class ThreadedHTTPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def start_server(root: Path) -> tuple[ThreadedHTTPServer, int]:
    handler = functools.partial(QuietHandler, directory=str(root))
    srv = ThreadedHTTPServer(("127.0.0.1", 0), handler)
    port = srv.server_address[1]
    t = threading.Thread(target=srv.serve_forever, daemon=True)
    t.start()
    return srv, port


def run_crawl(root: Path, modes: list[str], timeout_ms: int = 120_000) -> dict:
    from playwright.sync_api import sync_playwright

    srv, port = start_server(root)
    base_url = f"http://127.0.0.1:{port}"
    mode_requests: dict[str, set[str]] = defaultdict(set)
    http_errors: list[dict] = []
    page_errors: list[dict] = []

    def attach_listeners(page, mode_name: str):
        def on_response(resp):
            url = resp.url
            if OPTIONAL_HOST_RE.search(url):
                return
            if not url.startswith(base_url):
                return
            parsed = urllib.parse.urlparse(url)
            rel = urllib.parse.unquote(parsed.path).lstrip("/")
            if not rel:
                rel = "index.html"
            if resp.status >= 400:
                if rel != "favicon.ico":
                    http_errors.append({"mode": mode_name, "status": resp.status, "path": rel})
                return
            if rel.startswith("assets/"):
                mode_requests[mode_name].add(rel)

        def on_pageerror(err):
            page_errors.append({"mode": mode_name, "error": str(err)[:300]})

        page.on("response", on_response)
        page.on("pageerror", on_pageerror)

    t_start = time.time()
    ts = lambda: f"+{time.time() - t_start:5.1f}s"
    # Small viewport keeps SwiftShader software WebGL fast while triggering identical asset requests
    vp = {"width": 320, "height": 180}

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(
                args=[
                    "--use-gl=swiftshader",
                    "--enable-webgl",
                    "--ignore-gpu-blocklist",
                ]
            )

            # ---- Mode: maps (default /, companions, UI screens, maps 0-6) ----
            if "maps" in modes:
                print(f"[{ts()}] [crawl] mode: maps (default /, maps 0-6 + UI)", flush=True)
                ctx = browser.new_context(viewport=vp)
                page = ctx.new_page()
                attach_listeners(page, "default")

                page.goto(base_url + "/", wait_until="load", timeout=timeout_ms)
                page.wait_for_function("() => window.__W && window.__W.G", timeout=timeout_ms)
                page.wait_for_function("() => !!(window.__W.SHU && window.__W.BIMO)", timeout=timeout_ms)
                print(f"[{ts()}]   [maps] companions ready", flush=True)

                page.evaluate(SETUP_STORY_JS)
                page.wait_for_timeout(600)
                for _ in range(3):
                    page.keyboard.press("Escape")
                    page.wait_for_timeout(120)

                # Logbook -> paper.js (book_spread, book_single, page_flip)
                page.keyboard.press("Tab")
                page.wait_for_timeout(350)
                page.keyboard.press("Escape")
                page.wait_for_timeout(150)

                # Bag (all ART props -> icons.js)
                for batch_start in range(0, len(ALL_BAG_ART), 12):
                    batch = ALL_BAG_ART[batch_start : batch_start + 12]
                    page.evaluate(
                        "(ids) => { window.__W.G.story.S.bag = ids.map(id => ({ id, qty: 1 })); }",
                        batch,
                    )
                    page.keyboard.press("b")
                    page.wait_for_timeout(400)
                    page.keyboard.press("Escape")
                    page.wait_for_timeout(120)

                # Field Chart / Map
                page.keyboard.press("g")
                page.wait_for_timeout(300)
                page.keyboard.press("Escape")
                page.wait_for_timeout(120)

                # Maps 0-6
                for m in MAPS:
                    print(f"[{ts()}]   [maps] map {m}", flush=True)
                    page.wait_for_function("() => !window.__W.busy", timeout=30_000)
                    page.evaluate("async (m) => { await window.__W.travel(m); }", m)
                    page.wait_for_function("(m) => window.__W.MAP == m && !window.__W.busy", arg=m, timeout=timeout_ms)
                    page.wait_for_timeout(400)
                    page.keyboard.down("w")
                    page.wait_for_timeout(300)
                    page.keyboard.up("w")
                    page.wait_for_timeout(200)

                print(f"[{ts()}]   [maps] done ({len(mode_requests['default'])} assets)", flush=True)
                ctx.close()

            # ---- Mode: interiors (default /, all 3 relay rooms + 7 hub interiors) ----
            if "interiors" in modes:
                print(f"[{ts()}] [crawl] mode: interiors (relay 0-2 + 7 hub rooms)", flush=True)
                ctx = browser.new_context(viewport=vp)
                page = ctx.new_page()
                attach_listeners(page, "default")

                page.goto(base_url + "/", wait_until="load", timeout=timeout_ms)
                page.wait_for_function("() => window.__W && window.__W.G", timeout=timeout_ms)
                page.evaluate(SETUP_STORY_JS)
                page.wait_for_timeout(500)
                for _ in range(3):
                    page.keyboard.press("Escape")
                    page.wait_for_timeout(120)

                # Bag (all ART props -> icons.js)
                for batch_start in range(0, len(ALL_BAG_ART), 12):
                    batch = ALL_BAG_ART[batch_start : batch_start + 12]
                    page.evaluate(
                        "(ids) => { window.__W.G.story.S.bag = ids.map(id => ({ id, qty: 1 })); }",
                        batch,
                    )
                    page.keyboard.press("b")
                    page.wait_for_timeout(400)
                    page.keyboard.press("Escape")
                    page.wait_for_timeout(120)

                for r in RELAY_ROOMS:
                    print(f"[{ts()}]   [interiors] relay {r}", flush=True)
                    page.wait_for_function("() => !window.__W.busy", timeout=15_000)
                    page.evaluate("(r) => window.__go(r)", r)
                    page.wait_for_function(
                        "(r) => window.__W.room === r && !window.__W.busy",
                        arg=r,
                        timeout=15_000,
                    )
                    page.wait_for_timeout(250)

                page.wait_for_function("() => !window.__W.busy", timeout=15_000)
                page.evaluate("() => window.__go(-1)")
                page.wait_for_function(
                    "() => window.__W.room === -1 && !window.__W.busy",
                    timeout=15_000,
                )

                for hid in HUB_ROOMS:
                    if page.evaluate("() => window.__W.room === 9"):
                        page.wait_for_function("() => !window.__W.busy", timeout=15_000)
                        page.evaluate("async () => { await window.__goB(null); }")
                    print(f"[{ts()}]   [interiors] hub {hid}", flush=True)
                    page.wait_for_function("() => !window.__W.busy", timeout=15_000)
                    page.evaluate("async (id) => { await window.__goB(id); }", hid)
                    page.wait_for_function(
                        "() => window.__W.room === 9 && !window.__W.busy",
                        timeout=15_000,
                    )
                    page.wait_for_timeout(250)

                print(f"[{ts()}]   [interiors] done ({len(mode_requests['default'])} default assets so far)", flush=True)
                ctx.close()

            # ---- Companion modes: ?glb, ?sprites, ?v1 ----
            for mode_name, query in [("glb", "?glb"), ("sprites", "?sprites"), ("v1", "?v1")]:
                if mode_name not in modes:
                    continue
                print(f"[{ts()}] [crawl] mode: {mode_name} ({query})", flush=True)
                ctx = browser.new_context(viewport=vp)
                page = ctx.new_page()
                attach_listeners(page, mode_name)

                page.goto(base_url + "/" + query, wait_until="load", timeout=timeout_ms)
                page.wait_for_function("() => window.__W && window.__W.G", timeout=timeout_ms)
                page.wait_for_function(
                    "() => !!(window.__W.SHU && window.__W.BIMO)",
                    timeout=timeout_ms,
                )
                page.evaluate(SETUP_STORY_JS)
                page.wait_for_timeout(300)
                print(f"[{ts()}]   [{mode_name}] done ({len(mode_requests[mode_name])} assets)", flush=True)
                ctx.close()

            browser.close()
    finally:
        srv.shutdown()
        srv.server_close()

    all_assets = set()
    for s in mode_requests.values():
        all_assets.update(s)

    return {
        "modes_completed": list(modes),
        "all_assets": sorted(all_assets),
        "mode_requests": {k: sorted(v) for k, v in mode_requests.items()},
        "http_errors": http_errors,
        "page_errors": page_errors,
    }


def merge_crawl(prev: dict | None, curr: dict) -> dict:
    if not prev:
        return curr
    mode_requests: dict[str, set[str]] = defaultdict(set)
    for src in (prev, curr):
        for k, vals in src.get("mode_requests", {}).items():
            mode_requests[k].update(vals)
    all_assets = set()
    for s in mode_requests.values():
        all_assets.update(s)
    completed = sorted(set(prev.get("modes_completed", [])) | set(curr.get("modes_completed", [])))
    return {
        "modes_completed": completed,
        "all_assets": sorted(all_assets),
        "mode_requests": {k: sorted(v) for k, v in mode_requests.items()},
        "http_errors": prev.get("http_errors", []) + curr.get("http_errors", []),
        "page_errors": prev.get("page_errors", []) + curr.get("page_errors", []),
    }


def write_manifest(manifest_path: Path, crawl: dict) -> None:
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    default_reqs = crawl["mode_requests"].get("default", [])
    glb_reqs = crawl["mode_requests"].get("glb", [])
    sprites_reqs = crawl["mode_requests"].get("sprites", [])
    v1_reqs = crawl["mode_requests"].get("v1", [])

    default_glbs = [p for p in default_reqs if p.endswith(".glb")]
    default_v2 = [p for p in default_reqs if "SHU_BIMO_sprite_pack_v2/" in p]
    glb_glbs = [p for p in glb_reqs if p.endswith(".glb")]
    glb_sprites = [p for p in glb_reqs if "SHU_BIMO_sprite_pack" in p]
    v1_frames = [p for p in v1_reqs if "SHU_BIMO_sprite_pack/" in p]

    lines = [
        f"# Runtime asset manifest generated by tools/unused_assets.py on {now}",
        f"# Modes crawled: {', '.join(crawl.get('modes_completed', ALL_MODES))} (default maps 0-6, 10 interiors, Logbook/Bag/Map, ?glb, ?sprites, ?v1)",
        f"# Story flags enabled: OP-01..OP-08 (stationReport, relayChecked, bimoOut, bimoScoutDemo, logbookReviewed, shuMet, chosen, mapSeen)",
        f"# Total unique assets/ paths requested (HTTP 200): {len(crawl['all_assets'])}",
        f"# Mode counts: default={len(default_reqs)} (glbs={len(default_glbs)}, v2_frames={len(default_v2)}), ?glb={len(glb_reqs)} (glbs={len(glb_glbs)}, sprite_frames={len(glb_sprites)}), ?sprites={len(sprites_reqs)}, ?v1={len(v1_reqs)} (v1_frames={len(v1_frames)})",
        f"# Non-favicon HTTP>=400 errors: {len(crawl['http_errors'])}, page errors: {len(crawl['page_errors'])}",
    ]
    for rel in crawl["all_assets"]:
        lines.append(rel)
    manifest_path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def read_manifest(manifest_path: Path) -> set[str]:
    out = set()
    for line in manifest_path.read_text(encoding="utf-8").splitlines():
        s = line.strip()
        if s and not s.startswith("#"):
            out.add(s)
    return out


def collect_pattern_referenced_assets(root: Path) -> set[str]:
    """
    Reconstruct every asset path built dynamically from code tables/patterns
    (e.g. walk_${i}, SRC-NNN, FURN_DEFS, LAYOUT.DEFS, HUB.DEFS, ART, HD_SPEC, SHEETS).
    """
    refs: set[str] = set()

    # 1. Companion v1 + v2 frame patterns (companion_assets.js, bimo_assets.js)
    dirs = ["up", "up_right", "right", "down_right", "down", "down_left", "left", "up_left"]
    shu_rows = [6, 6, 6, 5, 5, 5, 5, 5, 5]
    bimo_rows = [6, 6, 6, 4, 5, 5, 5, 5]
    for pack in ("SHU_BIMO_sprite_pack", "SHU_BIMO_sprite_pack_v2"):
        for who, rows in (("shu", shu_rows), ("bimo", bimo_rows)):
            for kind in ("walk", "run"):
                for d in dirs:
                    for i in range(8):
                        refs.add(f"assets/companion/{pack}/{who}/{kind}/{d}/frame_{i:02d}.png")
            for ri, count in enumerate(rows, start=1):
                for fi in range(1, count + 1):
                    refs.add(
                        f"assets/companion/{pack}/{who}/previous_atlas/frames/row_{ri:02d}/frame_{fi:02d}.png"
                    )

    # 2. Companion JS & GLB files
    for p in (root / "assets/companion").glob("*.js"):
        refs.add(p.relative_to(root).as_posix())
    refs.add("assets/companion/final/shu.glb")
    refs.add("assets/companion/final/Bimo.glb")

    # 3. src/station/city_catalog.js -> SRC-NNN_MasterSheetA_Extract.png
    cat_txt = (root / "src/station/city_catalog.js").read_text(encoding="utf-8")
    for m in re.finditer(r"^\s*p(\d+)\s*:", cat_txt, re.M):
        num = int(m.group(1))
        refs.add(f"assets/DRIFTER_POI_Asset_Library_v2/Individual_PNGs/SRC-{num:03d}_MasterSheetA_Extract.png")

    # 4. src/station/furniture.js -> FURN_DEFS keys -> assets/game/furniture/<k>.png
    furn_txt = (root / "src/station/furniture.js").read_text(encoding="utf-8")
    m_defs = re.search(r"export const FURN_DEFS\s*=\s*(\{.*?\});", furn_txt, re.S)
    if m_defs:
        for k in json.loads(m_defs.group(1)).keys():
            refs.add(f"assets/game/furniture/{k}.png")

    # 5. src/station/interior_layout.js -> LAYOUT.DEFS keys -> assets/game/interior/<k>.png
    int_txt = (root / "src/station/interior_layout.js").read_text(encoding="utf-8")
    m_lay = re.search(r"export const LAYOUT\s*=\s*(\{.*\});", int_txt, re.S)
    if m_lay:
        lay = json.loads(m_lay.group(1))
        for k in lay.get("DEFS", {}).keys():
            refs.add(f"assets/game/interior/{k}.png")

    # 6. src/station/interiors_hub_layout.js -> HUB.DEFS keys -> assets/game/interior_hub/<k>.png
    hub_txt = (root / "src/station/interiors_hub_layout.js").read_text(encoding="utf-8")
    m_hub_defs = re.search(r"DEFS:\s*\{(.*?)\n\s*\},", hub_txt, re.S)
    if m_hub_defs:
        for m in re.finditer(r'"([^"]+)"\s*:\s*\{', m_hub_defs.group(1)):
            refs.add(f"assets/game/interior_hub/{m.group(1)}.png")

    # 7. src/station/story/items.js -> ART array -> assets/game/props/<id>.png
    items_txt = (root / "src/station/story/items.js").read_text(encoding="utf-8")
    m_art = re.search(r"export const ART\s*=\s*\[(.*?)\];", items_txt, re.S)
    if m_art:
        for m in re.finditer(r"'([^']+)'", m_art.group(1)):
            refs.add(f"assets/game/props/{m.group(1)}.png")

    # 8. src/station/critters.js -> HD_SPEC keys -> assets/game/critters/<k>.png
    crit_txt = (root / "src/station/critters.js").read_text(encoding="utf-8")
    m_hd = re.search(r"const HD_SPEC\s*=\s*\{(.*?)\};", crit_txt, re.S)
    if m_hd:
        for m in re.finditer(r"^\s*([a-zA-Z0-9_]+)\s*:", m_hd.group(1), re.M):
            refs.add(f"assets/game/critters/{m.group(1)}.png")

    # 9. src/station/enemies.js -> SHEETS files -> assets/enemies/spritesheets/<file>
    en_txt = (root / "src/station/enemies.js").read_text(encoding="utf-8")
    for m in re.finditer(r"file:\s*'([^']+)'", en_txt):
        refs.add(f"assets/enemies/spritesheets/{m.group(1)}")

    # 10. src/station/assets.js -> u('...') + direct player_roll
    as_txt = (root / "src/station/assets.js").read_text(encoding="utf-8")
    for m in re.finditer(r"u\('([^']+)'\)", as_txt):
        refs.add(f"assets/game/{m.group(1)}")
    refs.add("assets/drifter_player_complete_animations_8d/drifter_player_roll_8d.png")

    # 11. Direct single-file loaders (checkpoint.js, city.js/main.js, story/paper.js)
    refs.update(
        {
            "assets/HUB/03_Checkpoint_Gate/Corrected_Crosswise/DRIFTER_Checkpoint_Gate_Raised_Crosswise.png",
            "assets/HUB/03_Checkpoint_Gate/Corrected_Crosswise/DRIFTER_Checkpoint_Gate_Lowered_Crosswise.png",
            "assets/city/sign_unknown.png",
            "assets/game/journal/book_spread.png",
            "assets/game/journal/book_single.png",
            "assets/game/journal/page_flip.png",
        }
    )

    return refs


def load_source_corpus(root: Path) -> str:
    """Concatenate runtime & test source code (excluding docs/ and blender build tools)."""
    chunks = []
    scan_paths: list[Path] = []
    if (root / "index.html").is_file():
        scan_paths.append(root / "index.html")
    for folder in ("src", "tests", "scripts"):
        base = root / folder
        if base.is_dir():
            for p in base.rglob("*"):
                if p.is_file() and p.suffix in {".js", ".mjs", ".css", ".html", ".py", ".json"}:
                    scan_paths.append(p)
    comp = root / "assets/companion"
    if comp.is_dir():
        for p in comp.glob("*.js"):
            scan_paths.append(p)
    for p in sorted(scan_paths):
        try:
            chunks.append(p.read_text(encoding="utf-8", errors="ignore"))
        except OSError:
            pass
    return "\n".join(chunks)


def is_protected(rel: str) -> str | None:
    """Hard protection rules from CLEANUP_PLAN / Agent 7 brief."""
    low = rel.lower()
    if low.endswith(".glb"):
        return "hard_rule:glb"
    if low.endswith(".blend") or low.endswith(".blend1"):
        return "hard_rule:blend"
    if rel.startswith("assets/enemies/"):
        if rel.startswith("assets/enemies/previews/") or rel.startswith("assets/enemies/preview/"):
            return None
        return "hard_rule:enemies"
    if rel.startswith("assets/companion/") and rel.endswith(".js"):
        return "runtime:companion_js"
    if rel in {
        "assets/README.md",
        "assets/game/interior/README.md",
        "assets/game/furniture/manifest.json",
    }:
        return "docs:asset_kit"
    return None


def classify_assets(root: Path, manifest: set[str]) -> dict:
    tracked = subprocess.check_output(
        ["git", "ls-files"], cwd=str(root), text=True
    ).splitlines()
    asset_files = [
        rel for rel in tracked if rel.startswith("assets/") and (root / rel).is_file()
    ]

    pattern_refs = collect_pattern_referenced_assets(root)
    corpus = load_source_corpus(root)

    requested = []
    source_referenced = []
    protected_unused = []
    confirmed_unused = []

    for rel in sorted(asset_files):
        sz = (root / rel).stat().st_size
        if rel in manifest:
            requested.append({"path": rel, "bytes": sz})
            continue

        prot = is_protected(rel)

        in_pattern = rel in pattern_refs
        sub_after_assets = rel[len("assets/"):]
        in_literal = sub_after_assets in corpus

        if in_pattern or in_literal:
            reason = "pattern" if in_pattern else "literal"
            source_referenced.append({"path": rel, "bytes": sz, "reason": reason, "protected": prot})
        elif prot:
            protected_unused.append({"path": rel, "bytes": sz, "reason": prot})
        else:
            confirmed_unused.append({"path": rel, "bytes": sz})

    return {
        "total_asset_files": len(asset_files),
        "total_asset_bytes": sum((root / r).stat().st_size for r in asset_files),
        "requested": requested,
        "source_referenced": source_referenced,
        "protected_unused": protected_unused,
        "confirmed_unused": confirmed_unused,
    }


def summarize_by_dir(items: list[dict], depth: int = 3) -> list[tuple[str, int, int]]:
    agg: dict[str, list[int]] = defaultdict(lambda: [0, 0])
    for it in items:
        parts = Path(it["path"]).parts
        k = "/".join(parts[: min(depth, len(parts) - 1)])
        agg[k][0] += 1
        agg[k][1] += it["bytes"]
    return sorted(((k, v[0], v[1]) for k, v in agg.items()), key=lambda x: -x[2])


def print_report(result: dict) -> None:
    mb = lambda b: b / (1024 * 1024)
    print("\n=== ASSET AUDIT SUMMARY ===")
    print(
        f"Total tracked assets/: {result['total_asset_files']} files, "
        f"{mb(result['total_asset_bytes']):.2f} MB"
    )
    for key, label in [
        ("requested", "Requested at runtime (manifest)"),
        ("source_referenced", "Not requested, referenced in source"),
        ("protected_unused", "Unused, protected by policy (enemies/glb/blend)"),
        ("confirmed_unused", "CONFIRMED UNUSED (never requested & never in source)"),
    ]:
        lst = result[key]
        total_b = sum(x["bytes"] for x in lst)
        print(f"  {label:52s}: {len(lst):4d} files  ({mb(total_b):6.2f} MB)")

    print("\n--- Source-referenced (not requested in crawl) by dir ---")
    for d, cnt, sz in summarize_by_dir(result["source_referenced"]):
        print(f"  {mb(sz):6.2f} MB  ({cnt:3d} files)  {d}")

    print("\n--- Confirmed unused by dir ---")
    for d, cnt, sz in summarize_by_dir(result["confirmed_unused"]):
        print(f"  {mb(sz):6.2f} MB  ({cnt:3d} files)  {d}")


def main() -> int:
    ap = argparse.ArgumentParser(description="Crawl runtime asset requests and identify unused assets.")
    ap.add_argument("--out", default="tools/asset_manifest.txt", help="Path to write/read manifest")
    ap.add_argument(
        "--modes",
        default=",".join(ALL_MODES),
        help="Comma-separated subset of modes to crawl: maps,interiors,glb,sprites,v1",
    )
    ap.add_argument(
        "--state",
        help="Optional JSON state file to persist & merge incremental mode crawls across runs",
    )
    ap.add_argument("--skip-crawl", action="store_true", help="Reuse existing manifest instead of running Chromium")
    ap.add_argument("--json", dest="json_out", help="Optional path to write full JSON classification")
    args = ap.parse_args()

    manifest_path = ROOT / args.out
    crawl = None
    if not args.skip_crawl:
        modes = [m.strip() for m in args.modes.split(",") if m.strip()]
        bad = [m for m in modes if m not in ALL_MODES]
        if bad:
            print(f"Unknown mode(s): {bad}. Choose from {ALL_MODES}", file=sys.stderr)
            return 2
        prev = None
        if args.state and Path(args.state).is_file():
            prev = json.loads(Path(args.state).read_text(encoding="utf-8"))
        t0 = time.time()
        curr = run_crawl(ROOT, modes)
        crawl = merge_crawl(prev, curr)
        if args.state:
            Path(args.state).write_text(json.dumps(crawl, indent=2) + "\n", encoding="utf-8")
        write_manifest(manifest_path, crawl)
        dt = time.time() - t0
        print(f"[crawl] wrote {manifest_path.relative_to(ROOT)} ({len(crawl['all_assets'])} assets) in {dt:.1f}s")
        if crawl["http_errors"]:
            print("[crawl] WARNING HTTP errors:", crawl["http_errors"])
        if crawl["page_errors"]:
            print("[crawl] WARNING page errors:", crawl["page_errors"])

    if not manifest_path.is_file():
        print(f"Manifest not found: {manifest_path}", file=sys.stderr)
        return 2

    manifest = read_manifest(manifest_path)
    result = classify_assets(ROOT, manifest)
    if crawl is not None:
        result["crawl_meta"] = {
            "modes_completed": crawl.get("modes_completed", []),
            "mode_counts": {k: len(v) for k, v in crawl["mode_requests"].items()},
            "http_errors": crawl["http_errors"],
            "page_errors": crawl["page_errors"],
        }

    print_report(result)

    if args.json_out:
        Path(args.json_out).write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
        print(f"\nWrote JSON classification to {args.json_out}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
