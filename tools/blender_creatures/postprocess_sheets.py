#!/usr/bin/env python3
"""
Post-process Cycles 2x raw renders into crisp Cygnus HD-2D pixel-art 8-direction spritesheets,
Stage 2 review contact sheets (Scale vs Drifter, Studio/Cygnus/Clay presentation, 8-dir turnarounds,
animated idle GIF), and verify exported .glb binaries + write creatures_manifest.json.
"""
import json, shutil, struct
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path("/home/antigravity/Siharu/cygnus-project")
ENEMIES_DIR = ROOT / "assets/enemies"
RAW_DIR = ROOT / ".tmp_creature_renders"
PREV_DIR = ENEMIES_DIR / "previews"
PREV_DIR.mkdir(parents=True, exist_ok=True)
MAN_DIR = ENEMIES_DIR / "manifests"
MAN_DIR.mkdir(parents=True, exist_ok=True)

OUTLINE = (11, 14, 19, 255)  # #0B0E13 — matches src/station/player_sprites.js
DIRS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"]

CREATURES = [
    {
        "id": "husk_skoth",
        "name": "Skoth",
        "category": "husks",
        "subtitle": "The First Rejection (Human-looking Husk)",
        "cell": (64, 96),
        "actions": [("idle", 6), ("walk", 8), ("attack_primary", 6)],
        "blend": "assets/enemies/blender_source/husks/husk_skoth.blend",
        "glb": "assets/enemies/models_glb/husks/husk_skoth.glb",
        "atlas": "assets/enemies/textures/husk_skoth_atlas.png",
        "preserve_white": False,
        "provisional": False,
        "notes": "Human proportions with failing balance: cervical kink left, dropped right shoulder with elongated dragging arm, spasmed left arm, torn slate coat showing bruised ribs.",
    },
    {
        "id": "husk_jawie",
        "name": "Jawie",
        "category": "husks",
        "subtitle": "Aggressive Rejection (Heavy Split-Jaw Husk)",
        "cell": (96, 96),
        "actions": [("idle", 6), ("walk", 8), ("attack_primary", 6), ("attack_secondary", 6)],
        "blend": "assets/enemies/blender_source/husks/husk_jawie.blend",
        "glb": "assets/enemies/models_glb/husks/husk_jawie.glb",
        "atlas": "assets/enemies/textures/husk_jawie_atlas.png",
        "preserve_white": False,
        "provisional": False,
        "notes": "Forward-loaded non-human anatomy dominated by a split crushing mandible with calcified teeth, bull-thick corded neck hump, and hypertrophied right battering-ram arm.",
    },
    {
        "id": "infected_the_talk",
        "name": "They Talk",
        "category": "infected",
        "subtitle": "Human-Looking Infected (Eyeshine & Scar Tells)",
        "cell": (64, 96),
        "actions": [("idle", 6), ("walk", 8), ("special", 6)],
        "blend": "assets/enemies/blender_source/infected/infected_the_talk.blend",
        "glb": "assets/enemies/models_glb/infected/infected_the_talk.glb",
        "atlas": "assets/enemies/textures/infected_the_talk_atlas.png",
        "preserve_white": False,
        "provisional": False,
        "notes": "Strictly recognisably human survivor silhouette in worn olive parka. Tells: pale-amber cat eyeshine, healed black swollen bite scar on right neck, sudden 36-deg head-cock snap in special.",
    },
    {
        "id": "ghuul_specimen_b",
        "name": "Ghuul Specimen B",
        "category": "ghuuls",
        "subtitle": "Open-Back Threadbound (+ Rain of Obsedia Brown Hair)",
        "cell": (96, 112),
        "actions": [("idle", 6), ("walk", 8), ("special", 6), ("obsedia_idle", 6)],
        "blend": "assets/enemies/blender_source/ghuuls/ghuul_specimen_b.blend",
        "glb": "assets/enemies/models_glb/ghuuls/ghuul_specimen_b.glb",
        "glb_obsedia": "assets/enemies/models_glb/ghuuls/ghuul_specimen_b_obsedia.glb",
        "atlas": "assets/enemies/textures/ghuul_specimen_b_atlas.png",
        "atlas_obsedia": "assets/enemies/textures/ghuul_specimen_b_obsedia_atlas.png",
        "preserve_white": True,
        "provisional": True,
        "notes": "Visual exploration specimen (not formal biological subtype). Pure-white alabaster skin with cool-grey shadow clusters, white hair (swaps to brown in Rain of Obsedia), flickering brown/black eyes, cracked-open splayed rib-flaps held by 8 physical tissue threads.",
    },
]


def pixelize_and_outline(raw_path, cell_w, cell_h, preserve_white=False):
    """
    HD-2D Pixel Conversion Pipeline:
      1. Nearest-neighbour downsample from 2x Cycles+AO render.
      2. Crisp binary alpha snap + restrained pixel-cluster value stepping (preserving pure white highlights).
      3. Subtle internal limb/crevice separation on high-contrast interior edges (never swallows thin limbs).
      4. Crisp 1px 4-connected #0B0E13 outer silhouette outline.
    """
    im = Image.open(raw_path).convert("RGBA")
    if im.size != (cell_w, cell_h):
        im = im.resize((cell_w, cell_h), Image.NEAREST)

    px = im.load()
    step = 13 if not preserve_white else 11
    solid = [[False] * cell_w for _ in range(cell_h)]
    luma = [[0.0] * cell_w for _ in range(cell_h)]
    for y in range(cell_h):
        for x in range(cell_w):
            r, g, b, a = px[x, y]
            if a < 140:
                px[x, y] = (0, 0, 0, 0)
            else:
                solid[y][x] = True
                qr = min(255, int(round(r / step)) * step)
                qg = min(255, int(round(g / step)) * step)
                qb = min(255, int(round(b / step)) * step)
                if preserve_white and r > 220 and g > 222 and b > 226:
                    qr, qg, qb = max(qr, 240), max(qg, 243), max(qb, 248)
                px[x, y] = (qr, qg, qb, 255)
                luma[y][x] = 0.299 * qr + 0.587 * qg + 0.114 * qb

    out = im.copy()
    opx = out.load()

    # Pass 2: Restrained internal limb/crevice separation (only on thick interior pixels with strong luma jump)
    for y in range(1, cell_h - 1):
        for x in range(1, cell_w - 1):
            if not (solid[y][x] and solid[y - 1][x] and solid[y + 1][x] and solid[y][x - 1] and solid[y][x + 1]):
                continue  # skip thin 1-2px limbs/fingers so outlines never swallow them
            lv = luma[y][x]
            max_nb = max(luma[y - 1][x], luma[y + 1][x], luma[y][x - 1], luma[y][x + 1])
            if max_nb - lv > 44.0 and lv < 115.0:
                r, g, b, _ = px[x, y]
                opx[x, y] = (int(r * 0.62 + 11 * 0.38), int(g * 0.62 + 14 * 0.38), int(b * 0.62 + 19 * 0.38), 255)

    # Pass 3: Crisp 1px #0B0E13 outer silhouette outline (4-connected)
    for y in range(cell_h):
        for x in range(cell_w):
            if solid[y][x]:
                continue
            if ((x > 0 and solid[y][x - 1]) or
                (x + 1 < cell_w and solid[y][x + 1]) or
                (y > 0 and solid[y - 1][x]) or
                (y + 1 < cell_h and solid[y + 1][x])):
                opx[x, y] = OUTLINE
    return out


def inspect_glb(glb_path):
    """Parse glTF 2.0 binary JSON chunk directly to verify real meshes, skins, joints, textures, and clips."""
    data = Path(glb_path).read_bytes()
    magic, version, total_len = struct.unpack_from("<4sII", data, 0)
    assert magic == b"glTF" and version == 2, f"Invalid GLB header in {glb_path}"
    chunk_len, chunk_type = struct.unpack_from("<II", data, 12)
    assert chunk_type == 0x4E4F534A, f"Missing JSON chunk in {glb_path}"
    j = json.loads(data[20:20 + chunk_len].decode("utf-8"))
    tris = 0
    for mesh in j.get("meshes", []):
        for prim in mesh.get("primitives", []):
            acc_idx = prim.get("indices")
            if acc_idx is not None:
                tris += j["accessors"][acc_idx]["count"] // 3
    joints = sum(len(s.get("joints", [])) for s in j.get("skins", []))
    clips = [a.get("name", f"clip_{i}") for i, a in enumerate(j.get("animations", []))]
    return {
        "bytes": len(data),
        "triangles": tris,
        "bones": joints,
        "materials": len(j.get("materials", [])),
        "images": len(j.get("images", [])),
        "clips": clips,
    }


def assemble_all():
    manifest = {
        "project": "Cygnus / A Different Sky",
        "stage": "Stage 2 Prototype Review Milestone",
        "camera": {
            "projection": "orthographic",
            "pitch_deg": 35.264,
            "px_per_projected_meter": 55.0,
            "directions_row_order": DIRS,
            "mirrored": False,
            "outline_hex": "#0B0E13",
        },
        "creatures": [],
    }

    # Assemble 8-dir sheets for each creature & action
    idle_frames_by_creature = {}
    turnarounds = {}
    for c in CREATURES:
        cid = c["id"]
        cw, ch = c["cell"]
        sheet_dir = ENEMIES_DIR / "spritesheets" / c["category"]
        sheet_dir.mkdir(parents=True, exist_ok=True)
        sheets_meta = {}

        for aname, nframes in c["actions"]:
            sheet = Image.new("RGBA", (cw * nframes, ch * 8), (0, 0, 0, 0))
            for r_idx, dname in enumerate(DIRS):
                for f_idx in range(nframes):
                    raw_fp = RAW_DIR / cid / aname / f"r{r_idx}_{dname}_f{f_idx:02d}.png"
                    cell = pixelize_and_outline(raw_fp, cw, ch, preserve_white=c["preserve_white"])
                    sheet.paste(cell, (f_idx * cw, r_idx * ch))
                    if aname == "idle":
                        if r_idx == 3:  # SE view for animated idle preview
                            idle_frames_by_creature.setdefault(cid, []).append(cell)
                        if f_idx == 0:
                            turnarounds.setdefault(cid, []).append(cell)
                    if cid == "ghuul_specimen_b" and aname == "obsedia_idle" and f_idx == 0:
                        turnarounds.setdefault("ghuul_specimen_b_obsedia", []).append(cell)

            out_sheet = sheet_dir / f"{cid}_{aname}_8d.png"
            sheet.save(out_sheet)
            sheets_meta[aname] = {
                "file": str(out_sheet.relative_to(ROOT)),
                "cols": nframes,
                "rows": 8,
                "cell_w": cw,
                "cell_h": ch,
            }

        glb_stats = inspect_glb(ROOT / c["glb"])
        entry = {
            "id": cid,
            "name": c["name"],
            "category": c["category"],
            "subtitle": c["subtitle"],
            "provisional": c["provisional"],
            "cell_w": cw,
            "cell_h": ch,
            "blend_source": c["blend"],
            "glb": c["glb"],
            "glb_verified": glb_stats,
            "texture_atlas": c["atlas"],
            "spritesheets": sheets_meta,
            "notes": c["notes"],
        }
        if "glb_obsedia" in c:
            entry["glb_obsedia"] = c["glb_obsedia"]
            entry["glb_obsedia_verified"] = inspect_glb(ROOT / c["glb_obsedia"])
            entry["texture_atlas_obsedia"] = c["atlas_obsedia"]
        manifest["creatures"].append(entry)
        print(f"Verified {cid}: {glb_stats['triangles']} tris, {glb_stats['bones']} bones, {len(glb_stats['clips'])} clips ({', '.join(glb_stats['clips'])})")

    (MAN_DIR / "creatures_manifest.json").write_text(json.dumps(manifest, indent=2))

    # ---- Preview 1: 1:1 Scale & Style Comparison vs Drifter, Bimo & Shu on Dark Cygnus Backdrop ----
    scale_im = Image.new("RGB", (960, 296), (18, 24, 34))
    drw = ImageDraw.Draw(scale_im)
    # Subtle Cygnus slate floor band
    drw.rectangle([0, 214, 960, 296], fill=(26, 33, 44))
    drw.line([0, 214, 960, 214], fill=(42, 54, 70), width=1)
    drw.rectangle([0, 0, 960, 26], fill=(12, 16, 24))
    drw.text((12, 7), "CYGNUS STAGE 2 - 1:1 PIXEL SCALE COMPARISON (2x NEAREST) vs DRIFTER, BIMO & SHU", fill=(225, 222, 212))

    # Grab Drifter SE frame (row 3, col 0) + Bimo + Shu
    drifter_sheet = Image.open(ROOT / "assets/game/player_idle.png").convert("RGBA")
    dfw, dfh = drifter_sheet.width // 6, drifter_sheet.height // 8
    drifter_se = drifter_sheet.crop((0, 3 * dfh, dfw, 4 * dfh))
    shu_im = Image.open(ROOT / "assets/companion/SHU_BIMO_sprite_pack_v2/shu/walk/down_right/frame_00.png").convert("RGBA")
    bimo_im = Image.open(ROOT / "assets/companion/SHU_BIMO_sprite_pack_v2/bimo/walk/down_right/frame_00.png").convert("RGBA")

    # Ground line at y = 252 (all sprites zoomed 2x NEAREST so crisp pixels are clearly inspectable!)
    ground_y = 252
    lineup = [
        ("Shu (ref)", shu_im, 1.0, 14),
        ("Bimo (ref)", bimo_im, 1.0, 98),
        ("Drifter (ref)", drifter_se, 2.0, 224),
        ("Skoth", turnarounds["husk_skoth"][3], 2.0, 354),
        ("They Talk", turnarounds["infected_the_talk"][3], 2.0, 480),
        ("Jawie", turnarounds["husk_jawie"][3], 2.0, 594),
        ("Ghuul B", turnarounds["ghuul_specimen_b"][3], 2.0, 766),
    ]
    for lbl, spr, mul, x0 in lineup:
        bb = spr.getbbox()
        foot_off = (spr.height - bb[3]) if bb else 0
        sw, sh = int(round(spr.width * mul)), int(round(spr.height * mul))
        sp2 = spr.resize((sw, sh), Image.NEAREST)
        y_top = ground_y - sh + int(round(foot_off * mul))
        scale_im.paste(sp2, (x0, y_top), sp2)
        drw.text((x0 + max(0, sw // 2 - len(lbl) * 3), 266), lbl, fill=(210, 214, 224))
    scale_im.save(PREV_DIR / "stage2_scale_comparison.png")

    # ---- Preview 2: Presentation Sheet (Studio Front/Back, Dark Cygnus Front/Back, Viewport Clay) ----
    pw, ph = 220, 264
    cols_p = 5
    rows_p = 4
    pres = Image.new("RGB", (cols_p * pw, rows_p * (ph + 24) + 28), (12, 15, 22))
    pdr = ImageDraw.Draw(pres)
    pdr.rectangle([0, 0, pres.width, 28], fill=(16, 20, 30))
    headers = ["Neutral Studio (Front)", "Neutral Studio (Back)", "Dark Cygnus (Front)", "Dark Cygnus (Back)", "Viewport Clay Mesh"]
    for ci, htxt in enumerate(headers):
        pdr.text((ci * pw + 12, 8), htxt, fill=(225, 222, 212))
    for ri, c in enumerate(CREATURES):
        cid = c["id"]
        y0 = 28 + ri * (ph + 24)
        pdr.rectangle([0, y0, pres.width, y0 + 24], fill=(20, 25, 36))
        pdr.text((12, y0 + 6), f"{c['name']} - {c['subtitle']}", fill=(235, 228, 210))
        keys = ["studio_front", "studio_back", "cygnus_front", "cygnus_back", "viewport_clay"]
        for ci, k in enumerate(keys):
            im = Image.open(RAW_DIR / "present" / f"{cid}_{k}.png").convert("RGB").resize((pw, ph), Image.LANCZOS)
            pres.paste(im, (ci * pw, y0 + 24))
    pres.save(PREV_DIR / "stage2_presentation_sheet.png")

    # ---- Preview 3: True 8-Direction Turnarounds (N..NW) for all 4 Prototypes + Ghuul B Obsedia ----
    turn_rows = [
        ("Skoth (64x96)", "husk_skoth"),
        ("They Talk (64x96)", "infected_the_talk"),
        ("Jawie (96x96)", "husk_jawie"),
        ("Ghuul Specimen B (96x112)", "ghuul_specimen_b"),
        ("Ghuul B - Rain of Obsedia (Brown Hair)", "ghuul_specimen_b_obsedia"),
    ]
    tw, th = 196, 228
    tsheet = Image.new("RGB", (8 * tw, len(turn_rows) * (th + 26) + 28), (20, 26, 38))
    tdr = ImageDraw.Draw(tsheet)
    tdr.rectangle([0, 0, tsheet.width, 28], fill=(12, 16, 24))
    for ci, dname in enumerate(DIRS):
        tdr.text((ci * tw + tw // 2 - 8, 8), dname, fill=(225, 222, 212))
    for ri, (label, key) in enumerate(turn_rows):
        y0 = 28 + ri * (th + 26)
        tdr.rectangle([0, y0, tsheet.width, y0 + 26], fill=(14, 18, 28))
        tdr.text((12, y0 + 7), label, fill=(235, 228, 210))
        for ci, cell in enumerate(turnarounds[key]):
            c2 = cell.resize((cell.width * 2, cell.height * 2), Image.NEAREST)
            cx = ci * tw + (tw - c2.width) // 2
            cy = y0 + 26 + (th - c2.height)
            tsheet.paste(c2, (cx, cy), c2)
    tsheet.save(PREV_DIR / "stage2_turnarounds_8d.png")

    # ---- Preview 4: Animated Idle Preview GIF (all 4 prototypes side-by-side at 2x NEAREST) ----
    gif_frames = []
    n_f = 6
    gw, gh = 820, 268
    for fi in range(n_f):
        fr = Image.new("RGB", (gw, gh), (18, 24, 34))
        fd = ImageDraw.Draw(fr)
        fd.rectangle([0, 214, gw, gh], fill=(26, 33, 44))
        fd.line([0, 214, gw, 214], fill=(42, 54, 70))
        fd.rectangle([0, 0, gw, 24], fill=(12, 16, 24))
        fd.text((12, 6), f"STAGE 2 PROTOTYPES - IDLE ANIMATION PREVIEW (frame {fi+1}/{n_f})", fill=(225, 222, 212))
        spots = [
            ("Skoth", "husk_skoth", 40),
            ("They Talk", "infected_the_talk", 205),
            ("Jawie", "husk_jawie", 360),
            ("Ghuul B", "ghuul_specimen_b", 560),
        ]
        for lbl, cid, x0 in spots:
            spr = idle_frames_by_creature[cid][fi]
            c2 = spr.resize((spr.width * 2, spr.height * 2), Image.NEAREST)
            fr.paste(c2, (x0, 242 - c2.height), c2)
            fd.text((x0 + c2.width // 2 - len(lbl) * 3, 246), lbl, fill=(215, 218, 226))
        gif_frames.append(fr)
    gif_frames[0].save(
        PREV_DIR / "stage2_idle_preview.gif",
        save_all=True, append_images=gif_frames[1:], duration=180, loop=0, optimize=True,
    )

    print("Saved Stage 2 spritesheets, manifest, and all 4 visual previews in", PREV_DIR)


if __name__ == "__main__":
    assemble_all()
