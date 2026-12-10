#!/usr/bin/env python3
"""
Universal Cygnus Enemy Post-Processor & Manifest Builder (Batches 1-4 + Stage 2).
Assembles crisp nearest-neighbor outlined 8-direction transparent PNG sprite sheets,
5-column Presentation Sheets (Studio Front/Back, Dark Cygnus Front/Back, Viewport Clay),
8-Direction Turnarounds, Animation Contact Sheets, and verifies every exported .glb into
assets/enemies/manifests/creatures_manifest.json.
"""
import json, sys
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path("/home/antigravity/Siharu/cygnus-project")
sys.path.insert(0, str(ROOT / "tools/blender_creatures"))
from postprocess_sheets import pixelize_and_outline, inspect_glb, DIRS

ENEMIES_DIR = ROOT / "assets/enemies"
RAW_DIR = ROOT / ".tmp_creature_renders"
PREV_DIR = ENEMIES_DIR / "previews"
PREV_DIR.mkdir(parents=True, exist_ok=True)
MAN_PATH = ENEMIES_DIR / "manifests/creatures_manifest.json"

REGISTRY = {
    # ---- BATCH 1 ----
    "husk_glowbub": {
        "batch": "batch1", "name": "Glowbub", "category": "husks", "classification": "husk_non_human",
        "body_plan": "Folded tripod carapace + articulated neck stalk + non-glowing matte sensory light-dish",
        "cell": (96, 96), "actions": [("idle", 6), ("walk", 6), ("attack_primary", 6), ("special", 6)],
        "provisional": False, "preserve_white": False,
        "notes": "Obsessive fixation Husk. Holds sensory dish locked toward external light even while body creeps sideways; light-failure special sweeps dark air before relocating.",
    },
    "husk_white": {
        "batch": "batch1", "name": "White", "category": "husks", "classification": "husk_non_human",
        "body_plan": "Crouched vibration-sensing leaper with cold ashen skin, shock-white hair, and calcified blade-fingers",
        "cell": (112, 112), "actions": [("idle", 6), ("run", 6), ("attack_primary", 6), ("special", 6)],
        "provisional": False, "preserve_white": True,
        "notes": "Sensory overload Husk. Clearly distinct from Ghuuls (ashen-slate skin, white hair only). Calcified ivory blade-fingers press to ground to sense vibrations and launch bounding pounces.",
    },
    "husk_oldbones": {
        "batch": "batch1", "name": "Oldbones", "category": "husks", "classification": "husk_non_human",
        "body_plan": "Massive reinforced domed cranium + extruded articulated hardened ivory spinal lance",
        "cell": (96, 128), "actions": [("idle", 6), ("walk", 6), ("attack_primary", 6), ("attack_secondary", 6)],
        "provisional": False, "preserve_white": False,
        "notes": "Structural rejection Husk originating from elderly. Heavy armored head dominates silhouette; articulated exposed bone spine whips forward in spinal strikes.",
    },
    # ---- BATCH 2 ----
    "husk_disabled_blind": {
        "batch": "batch2", "name": "Disabled - Blind", "category": "husks", "classification": "husk_non_human",
        "body_plan": "Eyeless scarred faceplate + flaring cartilaginous auditory acoustic dishes",
        "cell": (96, 96), "actions": [("idle", 6), ("walk", 6), ("attack_primary", 6), ("special", 6)],
        "provisional": False, "preserve_white": False,
        "notes": "Compensatory rejection (Blind). Large dual acoustic flange crests replace eyes; cautious pause-and-listen gait with abrupt directional sound snaps.",
    },
    "husk_disabled_deaf": {
        "batch": "batch2", "name": "Disabled - Deaf", "category": "husks", "classification": "husk_non_human",
        "body_plan": "Tall crane-necked high-vantage perched body + multifaceted optical cluster dome",
        "cell": (96, 112), "actions": [("idle", 6), ("walk", 6), ("attack_primary", 6), ("special", 6)],
        "provisional": False, "preserve_white": False,
        "notes": "Compensatory rejection (Deaf). Tall stilted frame with scanning multi-lens optical head crest (not giant human eyes); tracks distant targets independently of torso.",
    },
    "husk_disabled_crippled": {
        "batch": "batch2", "name": "Disabled - Crippled", "category": "husks", "classification": "husk_non_human",
        "body_plan": "Twisted low horizontal torso supported by five asymmetric mutated runner-limbs",
        "cell": (112, 96), "actions": [("idle", 6), ("walk", 6), ("run", 6), ("attack_primary", 6)],
        "provisional": False, "preserve_white": False,
        "notes": "Compensatory rejection (Crippled). Five mismatched multi-jointed support limbs with calcified runner spurs; folds compactly and explodes into low-to-ground sprints.",
    },
    "husk_noire": {
        "batch": "batch2", "name": "Noire", "category": "husks", "classification": "husk_non_human",
        "body_plan": "Razor-low obsidian folded ambush predator with reverse-jointed scissor limbs",
        "cell": (96, 80), "actions": [("idle", 6), ("walk", 6), ("run", 6), ("attack_primary", 6)],
        "provisional": False, "preserve_white": False,
        "notes": "Temporal rejection nocturnal ambush hunter. Absolute stillness in folded posture followed by explosive horizontal extension; includes 3-specimen synchronized pack demo.",
    },
    "husk_aquatic": {
        "batch": "batch2", "name": "Aquatic", "category": "husks", "classification": "husk_non_human",
        "body_plan": "Heavy low-slung seabed bottom-walker with weighted anchor-limbs & shovel jaw",
        "cell": (96, 96), "actions": [("idle", 6), ("walk", 6), ("attack_primary", 6), ("feed", 6)],
        "provisional": False, "preserve_white": False,
        "notes": "Environmental rejection underwater walker (not a fish-person or mermaid). Weighted anchor limbs grip underwater surfaces for slow persistent strides and close-range fish bites.",
    },
    # ---- BATCH 3 ----
    "husk_bloater": {
        "batch": "batch3", "name": "Bloater", "category": "husks", "classification": "husk_non_human",
        "body_plan": "Split-chest muscular vocal chamber framed by splayed ribs & distended throat",
        "cell": (96, 112), "actions": [("idle", 6), ("walk", 6), ("attack_primary", 8), ("special", 6)],
        "provisional": False, "preserve_white": False,
        "notes": "Vocal rejection Husk. Dense striated oral & throat muscle chamber (no poison/exploding sacs/glow). Multi-stage Full Scream animation attracts nearby Husks.",
    },
    "husk_jawie": {
        "batch": "batch3", "name": "Jawie", "category": "husks", "classification": "husk_non_human",
        "body_plan": "Forward-loaded muscular hump, split crushing mandible & hypertrophied ram arm",
        "cell": (96, 96), "actions": [("idle", 6), ("walk", 6), ("attack_primary", 6), ("attack_secondary", 6), ("attack_tertiary", 6)],
        "provisional": False, "preserve_white": False,
        "notes": "Aggressive rejection Husk (expanded Batch 3 animation suite: Barrier Ram, Jaw Strike, Repeated Double-Impact, Barrier Frustration idle, Notice, Hit Front/Back, Stagger, Wake).",
    },
    # ---- BATCH 4 (Infected) ----
    "infected_the_think": {
        "batch": "batch4", "name": "They Think", "category": "infected", "classification": "infected_human",
        "body_plan": "Human-looking survivor in dark weathered field trench coat",
        "cell": (64, 96), "actions": [("idle", 6), ("walk", 6), ("attack_primary", 6), ("special", 6)],
        "provisional": False, "preserve_white": False,
        "notes": "Strategic infiltration Infected. Recognisably human; calculating idle scans, tactical feint-and-grab, infiltration door-assessment special.",
    },
    "infected_the_talk": {
        "batch": "batch4", "name": "They Talk", "category": "infected", "classification": "infected_human",
        "body_plan": "Human-looking survivor in worn olive parka (eyeshine + neck bite scar)",
        "cell": (64, 96), "actions": [("idle", 6), ("walk", 6), ("talk", 6), ("special", 6)],
        "provisional": False, "preserve_white": False,
        "notes": "Social imitation Infected (expanded Batch 4 animation suite: Waiting, Conversation, False Friendliness, Talk, Sudden Bite, Enjoyment, Social Deception).",
    },
    "infected_the_trick": {
        "batch": "batch4", "name": "They Trick", "category": "infected", "classification": "infected_human",
        "body_plan": "Skinwalker-proportioned human in faded rust cardigan (long neck, uneven shoulders)",
        "cell": (64, 96), "actions": [("idle", 6), ("walk", 6), ("attack_primary", 6), ("special", 6)],
        "provisional": False, "preserve_white": False,
        "notes": "Voice imitation Infected. Human silhouette with subtly wrong neck/shoulder proportions and 3 distinct voice-imitating mouth/head posture states.",
    },
    "infected_the_build": {
        "batch": "batch4", "name": "They Build", "category": "infected", "classification": "infected_human",
        "body_plan": "Human-looking survivor in utility work vest with dexterous hands & held timber scrap",
        "cell": (64, 96), "actions": [("idle", 6), ("walk", 6), ("build_01", 6), ("build_03", 6)],
        "provisional": True, "preserve_white": False,
        "notes": "PROVISIONAL human-looking interpretation (incomplete bible entry). Physically manipulates and arranges a simple wood/wire snare with real hand movement; no supernatural powers.",
    },
    "infected_the_see": {
        "batch": "batch4", "name": "They See", "category": "infected", "classification": "infected_human",
        "body_plan": "Human-looking survivor in slate-teal high-collar coat with independent eye tracking",
        "cell": (64, 96), "actions": [("idle", 6), ("walk", 6), ("attack_primary", 6), ("special", 6)],
        "provisional": True, "preserve_white": False,
        "notes": "PROVISIONAL human-looking interpretation (incomplete bible entry). Sustained observation and independent eye-tracking before head/torso turn; no supernatural eye beams.",
    },
    "infected_glitch": {
        "batch": "batch4", "name": "Glitch", "category": "infected", "classification": "infected_human",
        "body_plan": "Human-looking survivor in dark charcoal hoodie & jeans (tense joint offset)",
        "cell": (64, 96), "actions": [("idle", 6), ("walk", 6), ("attack_primary", 6), ("special", 6)],
        "provisional": False, "preserve_white": False,
        "notes": "Dimensional instability Infected. Coherent human mesh/rig (not a hologram/neon) using stepped CONSTANT discontinuities, micro-twitches, displacement strikes, and barrier-crossing sequence.",
    },
}


def process_batch(batch_name):
    cids = [cid for cid, meta in REGISTRY.items() if meta["batch"] == batch_name]
    assert cids, f"Unknown batch: {batch_name}"

    if MAN_PATH.exists():
        manifest = json.loads(MAN_PATH.read_text())
    else:
        manifest = {
            "project": "Cygnus / A Different Sky",
            "stage": "Complete Enemy Library",
            "camera": {
                "projection": "orthographic", "pitch_deg": 35.264,
                "px_per_projected_meter": 55.0, "directions_row_order": DIRS,
                "mirrored": False, "outline_hex": "#0B0E13",
            },
            "creatures": [],
        }
    manifest["stage"] = "Complete Enemy Model & Animation Library (Batches 1-4 + Stage 2)"
    by_id = {c["id"]: c for c in manifest["creatures"]}

    turnarounds = {}
    anim_strips = {}

    for cid in cids:
        meta = REGISTRY[cid]
        cw, ch = meta["cell"]
        cat = meta["category"]
        sheet_dir = ENEMIES_DIR / "spritesheets" / cat
        sheet_dir.mkdir(parents=True, exist_ok=True)
        sheets_meta = {}

        for aname, nframes in meta["actions"]:
            sheet = Image.new("RGBA", (cw * nframes, ch * 8), (0, 0, 0, 0))
            for r_idx, dname in enumerate(DIRS):
                for f_idx in range(nframes):
                    raw_fp = RAW_DIR / cid / aname / f"r{r_idx}_{dname}_f{f_idx:02d}.png"
                    cell = pixelize_and_outline(raw_fp, cw, ch, preserve_white=meta["preserve_white"])
                    sheet.paste(cell, (f_idx * cw, r_idx * ch))
                    if aname == "idle" and f_idx == 0:
                        turnarounds.setdefault(cid, []).append(cell)
                    if r_idx == 3:  # SE view for animation contact strip
                        anim_strips.setdefault((cid, aname), []).append(cell)
            out_sheet = sheet_dir / f"{cid}_{aname}_8d.png"
            sheet.save(out_sheet)
            sheets_meta[aname] = {
                "file": str(out_sheet.relative_to(ROOT)),
                "cols": nframes, "rows": 8, "cell_w": cw, "cell_h": ch,
            }

        blend_rel = f"assets/enemies/blender_source/{cat}/{cid}.blend"
        glb_rel = f"assets/enemies/models_glb/{cat}/{cid}.glb"
        atlas_rel = f"assets/enemies/textures/{cid}_atlas.png"
        glb_stats = inspect_glb(ROOT / glb_rel)

        entry = {
            "id": cid,
            "name": meta["name"],
            "batch": batch_name,
            "category": cat,
            "classification": meta["classification"],
            "body_plan": meta["body_plan"],
            "subtitle": meta["body_plan"],
            "provisional": meta["provisional"],
            "cell_w": cw,
            "cell_h": ch,
            "fps": 30,
            "root_orientation": "Blender -Y forward / +Z up -> glTF +Z forward / +Y up",
            "model_scale_px_per_proj_m": 55.0,
            "blend_source": blend_rel,
            "glb": glb_rel,
            "glb_verified": glb_stats,
            "texture_atlas": atlas_rel,
            "spritesheets": sheets_meta,
            "notes": meta["notes"],
            "export_status": "verified",
        }
        if cid == "husk_noire":
            entry["pack_demo_blend"] = "assets/enemies/blender_source/husks/husk_noire_pack_demo.blend"
        by_id[cid] = entry
        print(f"Verified {cid:24s}: {glb_stats['triangles']:4d} tris, {glb_stats['bones']:2d} bones, {len(glb_stats['clips']):2d} clips ({', '.join(glb_stats['clips'])})")

    # Keep deterministic ordering in manifest
    order = ["husk_skoth", "husk_glowbub", "husk_jawie", "husk_white", "husk_oldbones",
             "husk_disabled_blind", "husk_disabled_deaf", "husk_disabled_crippled",
             "husk_noire", "husk_bloater", "husk_aquatic",
             "infected_the_think", "infected_the_talk", "infected_the_trick",
             "infected_the_build", "infected_the_see", "infected_glitch",
             "ghuul_specimen_b"]
    manifest["creatures"] = [by_id[k] for k in order if k in by_id] + [v for k, v in by_id.items() if k not in order]
    MAN_PATH.write_text(json.dumps(manifest, indent=2))

    # ---- 5-Column Presentation Sheet (Neutral Studio Front/Back, Dark Cygnus Front/Back, Viewport Clay) ----
    pw, ph = 220, 264
    pres = Image.new("RGB", (5 * pw, len(cids) * (ph + 24) + 28), (12, 15, 22))
    pdr = ImageDraw.Draw(pres)
    pdr.rectangle([0, 0, pres.width, 28], fill=(16, 20, 30))
    for ci, htxt in enumerate(["Neutral Studio (Front)", "Neutral Studio (Back)", "Dark Cygnus (Front)", "Dark Cygnus (Back)", "Viewport Clay Mesh"]):
        pdr.text((ci * pw + 12, 8), htxt, fill=(225, 222, 212))
    for ri, cid in enumerate(cids):
        meta = REGISTRY[cid]
        y0 = 28 + ri * (ph + 24)
        pdr.rectangle([0, y0, pres.width, y0 + 24], fill=(20, 25, 36))
        tag = " [PROVISIONAL]" if meta["provisional"] else ""
        pdr.text((12, y0 + 6), f"{meta['name']}{tag} - {meta['body_plan']}", fill=(235, 228, 210))
        for ci, k in enumerate(["studio_front", "studio_back", "cygnus_front", "cygnus_back", "viewport_clay"]):
            im = Image.open(RAW_DIR / "present" / f"{cid}_{k}.png").convert("RGB").resize((pw, ph), Image.LANCZOS)
            pres.paste(im, (ci * pw, y0 + 24))
    pres.save(PREV_DIR / f"{batch_name}_presentation_sheet.png")

    # ---- 8-Direction Turnaround Sheet (exact integer 2x NEAREST) ----
    max_w = max(REGISTRY[cid]["cell"][0] for cid in cids)
    max_h = max(REGISTRY[cid]["cell"][1] for cid in cids)
    tw, th = max_w * 2 + 8, max_h * 2 + 8
    tsheet = Image.new("RGB", (8 * tw, len(cids) * (th + 26) + 28), (20, 26, 38))
    tdr = ImageDraw.Draw(tsheet)
    tdr.rectangle([0, 0, tsheet.width, 28], fill=(12, 16, 24))
    for ci, dname in enumerate(DIRS):
        tdr.text((ci * tw + tw // 2 - 8, 8), dname, fill=(225, 222, 212))
    for ri, cid in enumerate(cids):
        meta = REGISTRY[cid]
        y0 = 28 + ri * (th + 26)
        tdr.rectangle([0, y0, tsheet.width, y0 + 26], fill=(14, 18, 28))
        tdr.text((12, y0 + 7), f"{meta['name']} ({meta['cell'][0]}x{meta['cell'][1]})", fill=(235, 228, 210))
        for ci, cell in enumerate(turnarounds[cid]):
            c2 = cell.resize((cell.width * 2, cell.height * 2), Image.NEAREST)
            tsheet.paste(c2, (ci * tw + (tw - c2.width) // 2, y0 + 26 + (th - c2.height)), c2)
    tsheet.save(PREV_DIR / f"{batch_name}_turnarounds_8d.png")

    # ---- Animation Contact Sheet (key actions SE frames side-by-side) ----
    strip_rows = []
    for cid in cids:
        meta = REGISTRY[cid]
        # Show the two most distinctive non-idle actions per creature (e.g. attack + special/run/walk)
        pick = [a for a, _ in meta["actions"] if a != "idle"][:2]
        for aname in pick:
            strip_rows.append((f"{meta['name']} - {aname} (SE)", cid, aname))
    max_cols = max(len(anim_strips[(cid, an)]) for _, cid, an in strip_rows)
    sw_c, sh_c = max_w * 2 + 6, max_h * 2 + 6
    asheet = Image.new("RGB", (max_cols * sw_c, len(strip_rows) * (sh_c + 24) + 24), (16, 22, 32))
    adr = ImageDraw.Draw(asheet)
    adr.rectangle([0, 0, asheet.width, 24], fill=(12, 16, 24))
    adr.text((12, 6), f"{batch_name.upper()} - ANIMATION KEYFRAME CONTACT SHEET (2x NEAREST)", fill=(225, 222, 212))
    for ri, (lbl, cid, aname) in enumerate(strip_rows):
        y0 = 24 + ri * (sh_c + 24)
        adr.rectangle([0, y0, asheet.width, y0 + 24], fill=(20, 26, 38))
        adr.text((10, y0 + 6), lbl, fill=(235, 228, 210))
        for ci, cell in enumerate(anim_strips[(cid, aname)]):
            c2 = cell.resize((cell.width * 2, cell.height * 2), Image.NEAREST)
            asheet.paste(c2, (ci * sw_c + (sw_c - c2.width) // 2, y0 + 24 + (sh_c - c2.height)), c2)
    asheet.save(PREV_DIR / f"{batch_name}_animations_contact.png")

    print(f"Saved {batch_name} sheets + updated {MAN_PATH}")


if __name__ == "__main__":
    for b in sys.argv[1:]:
        process_batch(b)
