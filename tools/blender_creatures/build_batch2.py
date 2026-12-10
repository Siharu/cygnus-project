"""
Batch 2 — Locomotion Diversity (Blender 4.0.2):
  4. husk_disabled_blind    (96x96)  — Eyeless scarred face + massive flaring acoustic flange crests
  5. husk_disabled_deaf     (96x112) — Tall crane-necked lookout + multifaceted optical cluster dome
  6. husk_disabled_crippled (112x96) — Twisted low torso on 5 asymmetric mutated runner-limbs
  7. husk_noire             (96x80)  — Razor-low obsidian folded ambush predator + 3-creature pack demo
  8. husk_aquatic           (96x96)  — Heavy seabed bottom-walker with anchor-limbs & shovel jaw

Run via:
  blender --background --python tools/blender_creatures/build_batch2.py -- [all|blind|deaf|crippled|noire|noire_pack|aquatic]
"""
import math
import sys
from pathlib import Path

ROOT = Path("/home/antigravity/Siharu/cygnus-project")
sys.path.insert(0, str(ROOT / "tools/blender_creatures"))

import bpy
from core import (
    SculptBuilder, reset_scene, make_atlas_material, build_armature,
    bind_mesh_to_armature, create_action, setup_cygnus_lights, set_light_mode,
    setup_iso_camera, aim_iso_camera, export_creature_glb,
    render_8dir_action, render_presentation_shots,
)

ENEMIES_DIR = ROOT / "assets/enemies"
TEX_DIR = ENEMIES_DIR / "textures"
RAW_DIR = ROOT / ".tmp_creature_renders"


def _r(deg):
    return math.radians(deg)


def _rot(pb, name, rx=0.0, ry=0.0, rz=0.0):
    if name in pb:
        pb[name].rotation_euler = (_r(rx), _r(ry), _r(rz))


def _loc(pb, name, lx=0.0, ly=0.0, lz=0.0):
    if name in pb:
        pb[name].location = (lx, ly, lz)


# ==============================================================================
# 4. DISABLED — BLIND REJECTOR (Flaring acoustic dishes, scarred eyeless face)
# ==============================================================================
def build_disabled_blind():
    scene = reset_scene()
    c_cyg, c_stu = setup_cygnus_lights(scene)
    set_light_mode(scene, c_cyg, c_stu, "cygnus")
    mat = make_atlas_material("Blind_AtlasMat", TEX_DIR / "husk_disabled_blind_atlas.png", roughness=0.92, specular=0.05)

    bones = [
        ("root",     None,       (0.0, 0.0, 0.0),      (0.0, 0.0, 0.22)),
        ("pelvis",   "root",     (0.0, 0.06, 0.82),    (0.0, 0.02, 0.96)),
        ("spine_01", "pelvis",   (0.0, 0.02, 0.96),    (0.0, -0.06, 1.18)),
        ("spine_02", "spine_01", (0.0, -0.06, 1.18),   (0.0, -0.14, 1.38)),
        ("neck",     "spine_02", (0.0, -0.14, 1.38),   (0.0, -0.24, 1.54)),
        ("head",     "neck",     (0.0, -0.24, 1.54),   (0.0, -0.32, 1.76)),
        # Large independent acoustic flange / auditory dish crests!
        ("ear_L",    "head",     (0.10, -0.26, 1.66),  (0.42, -0.18, 1.80)),
        ("ear_R",    "head",     (-0.10, -0.26, 1.66), (-0.42, -0.18, 1.80)),
        # Slender cautious sensing arms & tip-toe legs
        ("clav_L",   "spine_02", (0.05, -0.12, 1.34),  (0.22, -0.14, 1.32)),
        ("uarm_L",   "clav_L",   (0.22, -0.14, 1.32),  (0.30, -0.22, 1.00)),
        ("farm_L",   "uarm_L",   (0.30, -0.22, 1.00),  (0.24, -0.40, 0.78)),
        ("clav_R",   "spine_02", (-0.05, -0.12, 1.34), (-0.22, -0.14, 1.32)),
        ("uarm_R",   "clav_R",   (-0.22, -0.14, 1.32), (-0.30, -0.22, 1.00)),
        ("farm_R",   "uarm_R",   (-0.30, -0.22, 1.00), (-0.24, -0.40, 0.78)),
        ("thigh_L",  "pelvis",   (0.12, 0.06, 0.80),   (0.14, -0.06, 0.44)),
        ("shin_L",   "thigh_L",  (0.14, -0.06, 0.44),  (0.14, 0.06, 0.09)),
        ("thigh_R",  "pelvis",   (-0.12, 0.06, 0.80),  (-0.14, -0.06, 0.44)),
        ("shin_R",   "thigh_R",  (-0.14, -0.06, 0.44), (-0.14, 0.06, 0.09)),
    ]
    arm = build_armature("DisabledBlind", bones)
    sb = SculptBuilder("DisabledBlind")
    # (0,0) pale eyeless hide, (1,0) crimson acoustic dish interior, (2,0) dark ear cartilage, (3,0) slate cloth, (0,1) eye scar seam

    # Lean forward-listening torso
    sb.add_loft([
        {'pos': (0.0, 0.06, 0.76),  'rx': 0.17, 'ry': 0.13, 'w': {'pelvis': 1.0}},
        {'pos': (0.0, 0.00, 0.98),  'rx': 0.15, 'ry': 0.12, 'w': {'pelvis': 0.4, 'spine_01': 0.6}},
        {'pos': (0.0, -0.08, 1.20), 'rx': 0.18, 'ry': 0.14, 'w': {'spine_01': 0.4, 'spine_02': 0.6}},
        {'pos': (0.0, -0.15, 1.38), 'rx': 0.20, 'ry': 0.14, 'w': {'spine_02': 1.0}},
    ], (3, 0), segs=10)
    sb.add_limb_chain(
        [(0.0, -0.14, 1.38), (0.0, -0.22, 1.50), (0.0, -0.28, 1.60)],
        [0.065, 0.056, 0.062], (0, 0),
        [{'spine_02': 0.4, 'neck': 0.6}, {'neck': 0.8, 'head': 0.2}, {'neck': 0.2, 'head': 0.8}], segs=8,
    )
    # Elongated smooth eyeless skull with horizontal scarred eye-seam (zero eyes!)
    sb.add_loft([
        {'pos': (0.0, -0.28, 1.55), 'rx': 0.088, 'ry': 0.100, 'w': {'head': 1.0}},
        {'pos': (0.0, -0.32, 1.66), 'rx': 0.115, 'ry': 0.130, 'w': {'head': 1.0}},
        {'pos': (0.0, -0.30, 1.78), 'rx': 0.105, 'ry': 0.120, 'w': {'head': 1.0}},
    ], (0, 0), segs=10)
    sb.add_box((0.0, -0.44, 1.67), (0.14, 0.028, 0.030), (0, 0, 0), (0, 1), {'head': 1.0})

    # MASSIVE FLARING AUDITORY ACOUSTIC DISHES (distinctive bat/sonar-like cartilaginous crests!)
    for side, sgn in (("L", 1), ("R", -1)):
        eb = f"ear_{side}"
        sb.add_loft([
            {'pos': (0.09 * sgn, -0.26, 1.65), 'rx': 0.05, 'ry': 0.08, 'w': {'head': 0.4, eb: 0.6}},
            {'pos': (0.24 * sgn, -0.22, 1.72), 'rx': 0.06, 'ry': 0.16, 'w': {eb: 1.0}},
            {'pos': (0.40 * sgn, -0.18, 1.80), 'rx': 0.04, 'ry': 0.22, 'w': {eb: 1.0}},
            {'pos': (0.46 * sgn, -0.22, 1.84), 'rx': 0.02, 'ry': 0.14, 'w': {eb: 1.0}},
        ], (2, 0), segs=8)
        # Inner crimson acoustic drum surface facing forward!
        sb.add_box((0.28 * sgn, -0.25, 1.74), (0.24, 0.035, 0.24), (0.1, 0.2 * sgn, -0.28 * sgn), (1, 0), {eb: 1.0}, taper_top=0.85)
        for sz in (1.64, 1.74, 1.84):
            sb.add_spike((0.36 * sgn, -0.18, sz), (0.49 * sgn, -0.25, sz + 0.04), 0.022, (2, 0), {eb: 1.0})

    # Cautious tentative arms & digitigrade-leaning legs
    for side, sgn in (("L", 1), ("R", -1)):
        sb.add_limb_chain(
            [(0.18 * sgn, -0.14, 1.32), (0.27 * sgn, -0.18, 1.16), (0.30 * sgn, -0.22, 1.00), (0.24 * sgn, -0.40, 0.78)],
            [0.068, 0.056, 0.048, 0.040], (0, 0),
            [{f'clav_{side}': 0.6, f'uarm_{side}': 0.4}, {f'uarm_{side}': 1.0}, {f'uarm_{side}': 0.5, f'farm_{side}': 0.5}, {f'farm_{side}': 1.0}],
            segs=8,
        )
        for fi in (-0.018, 0.018):
            sb.add_spike((0.24 * sgn + fi, -0.41, 0.77), (0.24 * sgn + fi * 1.4, -0.50, 0.70), 0.014, (0, 0), {f'farm_{side}': 1.0})
        sb.add_limb_chain(
            [(0.12 * sgn, 0.06, 0.80), (0.14 * sgn, -0.06, 0.44), (0.14 * sgn, 0.06, 0.09)],
            [0.082, 0.064, 0.048], (3, 0),
            [{f'pelvis': 0.35, f'thigh_{side}': 0.65}, {f'thigh_{side}': 0.5, f'shin_{side}': 0.5}, {f'shin_{side}': 1.0}],
            segs=8,
        )
        sb.add_box((0.14 * sgn, -0.02, 0.045), (0.09, 0.20, 0.08), (0, 0, 0), (2, 0), {f'shin_{side}': 1.0})

    mesh_obj = sb.build_object([mat], smooth=False)
    bind_mesh_to_armature(mesh_obj, arm)

    # ---- Animations (Blind: absolute listening stillness, acoustic dish swiveling, sudden sound strike) ----
    def anim_idle(t, f, pb):
        a = t * math.tau
        _rot(pb, "head", 4, 10 * math.sin(a * 0.5), 14 * math.sin(a))
        _rot(pb, "ear_L", 0, 14 * math.sin(a), 8 * math.cos(a))
        _rot(pb, "ear_R", 0, -14 * math.cos(a), -8 * math.sin(a))

    def anim_idle_v1(t, f, pb):
        k = math.sin(t * math.pi)
        _rot(pb, "head", -6 * k, 28 * k, -14 * k)
        _rot(pb, "ear_L", 0, 22 * k, 16 * k); _rot(pb, "ear_R", 0, 18 * k, -10 * k)

    def anim_walk(t, f, pb):
        # Pause-and-listen tentative step!
        a = t * math.tau
        s, c = math.sin(a), math.cos(a)
        _loc(pb, "pelvis", 0, 0, -0.03 + 0.02 * abs(c))
        _rot(pb, "spine_01", 8, -4 * s, 0)
        _rot(pb, "head", 6, 16 * c, 10 * s)
        _rot(pb, "ear_L", 0, 12 * s, 0); _rot(pb, "ear_R", 0, -12 * s, 0)
        _rot(pb, "thigh_L", 22 * s, 0, 0); _rot(pb, "thigh_R", -22 * s, 0, 0)
        _rot(pb, "uarm_L", -14 * s, 0, 6); _rot(pb, "uarm_R", 14 * s, 0, -6)

    def anim_run(t, f, pb):
        a = t * math.tau
        s, c = math.sin(a), math.cos(a)
        _loc(pb, "pelvis", 0, -0.06, -0.08 + 0.05 * abs(c))
        _rot(pb, "spine_01", 20, 0, 0)
        _rot(pb, "ear_L", 0, -16, 0); _rot(pb, "ear_R", 0, 16, 0)
        _rot(pb, "thigh_L", 40 * s, 0, 0); _rot(pb, "thigh_R", -40 * s, 0, 0)
        _rot(pb, "uarm_L", -46 * s, 0, 0); _rot(pb, "uarm_R", 46 * s, 0, 0)

    def anim_notice(t, f, pb):
        k = min(1.0, t / 0.25)
        _rot(pb, "head", -10 * k, -26 * k, 12 * k)
        _rot(pb, "ear_L", 0, 26 * k, 18 * k); _rot(pb, "ear_R", 0, -26 * k, -18 * k)

    def anim_investigate(t, f, pb):
        a = t * math.tau
        _loc(pb, "pelvis", 0, -0.04, -0.22)
        _rot(pb, "spine_01", 28, 0, 0)
        _rot(pb, "head", -16, 22 * math.sin(a), 14 * math.cos(a))
        _rot(pb, "ear_L", 0, 20 * math.sin(a), 0); _rot(pb, "ear_R", 0, -20 * math.sin(a), 0)

    def anim_attack(t, f, pb):
        if t < 0.28:
            k = t / 0.28
            _loc(pb, "pelvis", 0, 0.10 * k, -0.08 * k)
            _rot(pb, "spine_01", -10 * k, 0, 0)
            _rot(pb, "uarm_L", -44 * k, 0, 26 * k); _rot(pb, "uarm_R", -44 * k, 0, -26 * k)
        elif t < 0.58:
            k = (t - 0.28) / 0.30
            _loc(pb, "pelvis", 0, 0.10 - 0.34 * k, -0.08)
            _rot(pb, "spine_01", -10 + 42 * k, 0, 0)
            _rot(pb, "uarm_L", -44 - 46 * k, 0, 26 - 36 * k); _rot(pb, "uarm_R", -44 - 46 * k, 0, -26 + 36 * k)
        else:
            k = (t - 0.58) / 0.42
            _loc(pb, "pelvis", 0, -0.24 * (1 - k), -0.08 * (1 - k))
            _rot(pb, "spine_01", 32 * (1 - k), 0, 0)

    def anim_recovery(t, f, pb):
        k = 1.0 - t
        _rot(pb, "spine_01", 12 * k, 0, 0)
        _rot(pb, "ear_L", 0, 18 * t, 0); _rot(pb, "ear_R", 0, -18 * t, 0)

    def anim_hit(t, f, pb):
        k = math.sin(t * math.pi)
        _loc(pb, "pelvis", 0.06 * k, 0.12 * k, -0.04 * k)
        _rot(pb, "spine_01", -20 * k, 18 * k, 0)
        _rot(pb, "ear_L", 0, -26 * k, 0); _rot(pb, "ear_R", 0, 26 * k, 0)

    def anim_feed(t, f, pb):
        # Feeds low, then snaps ears up mid-loop to listen!
        if t < 0.65:
            a = (t / 0.65) * math.tau * 2
            _loc(pb, "pelvis", 0, -0.06, -0.32)
            _rot(pb, "spine_01", 40, 0, 0)
            _rot(pb, "head", 18 + 10 * math.sin(a), 0, 0)
        else:
            k = math.sin(((t - 0.65) / 0.35) * math.pi)
            _loc(pb, "pelvis", 0, -0.04, -0.24)
            _rot(pb, "spine_01", 20 * (1 - k), 0, 0)
            _rot(pb, "head", -22 * k, 24 * k, 0)
            _rot(pb, "ear_L", 0, 24 * k, 0); _rot(pb, "ear_R", 0, -24 * k, 0)

    def anim_rest(t, f, pb):
        a = t * math.tau
        _loc(pb, "pelvis", 0, 0, -0.34)
        _rot(pb, "thigh_L", -52, 0, 0); _rot(pb, "thigh_R", -52, 0, 0)
        _rot(pb, "head", -14, 10 * math.sin(a), 0)

    def anim_special(t, f, pb):
        # Sound detected: whole body pivots sharply toward distant disturbance!
        k = min(1.0, t / 0.25)
        _rot(pb, "spine_01", -6 * k, 32 * k, 0)
        _rot(pb, "head", -10 * k, 28 * k, 16 * k)
        _rot(pb, "ear_L", 0, 28 * k, 18 * k); _rot(pb, "ear_R", 0, -24 * k, -18 * k)

    for aname, flen, fn, lp in [
        ("idle", 48, anim_idle, True),
        ("idle_variant_01", 32, anim_idle_v1, False),
        ("walk", 32, anim_walk, True),
        ("run", 20, anim_run, True),
        ("notice", 18, anim_notice, False),
        ("investigate", 36, anim_investigate, True),
        ("attack_primary", 22, anim_attack, False),
        ("attack_recovery", 16, anim_recovery, False),
        ("hit_front", 12, anim_hit, False),
        ("feed", 44, anim_feed, True),
        ("rest", 48, anim_rest, True),
        ("special", 32, anim_special, False),
    ]:
        create_action(arm, aname, flen, fn, loop=lp)
    arm.animation_data.action = bpy.data.actions["idle"]

    cam, target_z = setup_iso_camera(scene, cell_w=96, cell_h=96, bottom_pad_px=8, render_scale=2)
    aim_iso_camera(cam, 45.0, target_z)
    bp = ENEMIES_DIR / "blender_source/husks/husk_disabled_blind.blend"
    bp.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(bp))
    export_creature_glb(arm, ENEMIES_DIR / "models_glb/husks/husk_disabled_blind.glb")
    render_presentation_shots(scene, arm, cam, target_z, c_cyg, c_stu, RAW_DIR / "present", "husk_disabled_blind", pres_scale=1.18)
    set_light_mode(scene, c_cyg, c_stu, "cygnus")
    render_8dir_action(scene, arm, cam, target_z, "idle", [1, 9, 17, 25, 33, 41], RAW_DIR / "husk_disabled_blind/idle")
    render_8dir_action(scene, arm, cam, target_z, "walk", [1, 7, 13, 19, 25, 30], RAW_DIR / "husk_disabled_blind/walk")
    render_8dir_action(scene, arm, cam, target_z, "attack_primary", [1, 5, 9, 13, 17, 21], RAW_DIR / "husk_disabled_blind/attack_primary")
    render_8dir_action(scene, arm, cam, target_z, "special", [1, 7, 13, 19, 25, 31], RAW_DIR / "husk_disabled_blind/special")
    print("Built husk_disabled_blind OK.")


# ==============================================================================
# 5. DISABLED — DEAF REJECTOR (Tall crane-necked lookout + multi-lens optical dome)
# ==============================================================================
def build_disabled_deaf():
    scene = reset_scene()
    c_cyg, c_stu = setup_cygnus_lights(scene)
    set_light_mode(scene, c_cyg, c_stu, "cygnus")
    mat = make_atlas_material("Deaf_AtlasMat", TEX_DIR / "husk_disabled_deaf_atlas.png", roughness=0.90, specular=0.08)

    # Tall stilted crane-necked silhouette (~2.14m!) with independently swiveling multi-lens optical head crest
    bones = [
        ("root",      None,       (0.0, 0.0, 0.0),      (0.0, 0.0, 0.25)),
        ("pelvis",    "root",     (0.0, 0.0, 1.06),     (0.0, 0.0, 1.22)),
        ("spine_01",  "pelvis",   (0.0, 0.0, 1.22),     (0.0, -0.02, 1.44)),
        ("spine_02",  "spine_01", (0.0, -0.02, 1.44),   (0.0, -0.05, 1.66)),
        ("neck_01",   "spine_02", (0.0, -0.05, 1.66),   (0.0, -0.10, 1.84)),
        ("neck_02",   "neck_01",  (0.0, -0.10, 1.84),   (0.0, -0.12, 1.98)),
        ("optic_hd",  "neck_02",  (0.0, -0.12, 1.98),   (0.0, -0.24, 2.16)),
        ("lens_L",    "optic_hd", (0.10, -0.20, 2.08),  (0.22, -0.32, 2.14)),
        ("lens_R",    "optic_hd", (-0.10, -0.20, 2.08), (-0.22, -0.32, 2.14)),
        ("uarm_L",    "spine_02", (0.18, -0.04, 1.62),  (0.24, -0.06, 1.26)),
        ("farm_L",    "uarm_L",   (0.24, -0.06, 1.26),  (0.20, -0.16, 0.94)),
        ("uarm_R",    "spine_02", (-0.18, -0.04, 1.62), (-0.24, -0.06, 1.26)),
        ("farm_R",    "uarm_R",   (-0.24, -0.06, 1.26), (-0.20, -0.16, 0.94)),
        ("thigh_L",   "pelvis",   (0.11, 0.0, 1.04),    (0.12, -0.03, 0.56)),
        ("shin_L",    "thigh_L",  (0.12, -0.03, 0.56),  (0.11, 0.02, 0.08)),
        ("thigh_R",   "pelvis",   (-0.11, 0.0, 1.04),   (-0.12, -0.03, 0.56)),
        ("shin_R",    "thigh_R",  (-0.12, -0.03, 0.56), (-0.11, 0.02, 0.08)),
    ]
    arm = build_armature("DisabledDeaf", bones)
    sb = SculptBuilder("DisabledDeaf")
    # (0,0) crane-neck pale ochre skin, (1,0) dark multifaceted optical domes, (2,0) refractive corneal rim, (3,0) dark cloth, (0,1) stalk tendons

    # Rigid narrow perched torso
    sb.add_loft([
        {'pos': (0.0, 0.0, 0.96),   'rx': 0.16, 'ry': 0.12, 'w': {'pelvis': 1.0}},
        {'pos': (0.0, -0.01, 1.24), 'rx': 0.14, 'ry': 0.11, 'w': {'pelvis': 0.4, 'spine_01': 0.6}},
        {'pos': (0.0, -0.03, 1.48), 'rx': 0.18, 'ry': 0.12, 'w': {'spine_01': 0.4, 'spine_02': 0.6}},
        {'pos': (0.0, -0.05, 1.66), 'rx': 0.17, 'ry': 0.12, 'w': {'spine_02': 1.0}},
    ], (3, 0), segs=10)
    # Elongated articulated crane neck with tense tendons
    sb.add_limb_chain(
        [(0.0, -0.05, 1.66), (0.0, -0.08, 1.78), (0.0, -0.11, 1.90), (0.0, -0.12, 2.00)],
        [0.068, 0.056, 0.054, 0.065], (0, 0),
        [{'spine_02': 0.3, 'neck_01': 0.7}, {'neck_01': 0.6, 'neck_02': 0.4}, {'neck_02': 0.7, 'optic_hd': 0.3}, {'optic_hd': 1.0}],
        segs=8,
    )
    # NON-HUMAN MULTIFACETED OPTICAL CLUSTER DOME (3 asymmetric dark bulbous lenses in a pale cranial socket!)
    sb.add_loft([
        {'pos': (0.0, -0.12, 1.96), 'rx': 0.095, 'ry': 0.105, 'w': {'optic_hd': 1.0}},
        {'pos': (0.0, -0.15, 2.08), 'rx': 0.155, 'ry': 0.165, 'w': {'optic_hd': 1.0}},
        {'pos': (0.0, -0.14, 2.18), 'rx': 0.120, 'ry': 0.130, 'w': {'optic_hd': 1.0}},
    ], (0, 0), segs=10)
    # Central forward telescopic dark lens + two side-angled wide-arc optic stalks
    sb.add_loft([
        {'pos': (0.0, -0.26, 2.08), 'rx': 0.088, 'ry': 0.088, 'w': {'optic_hd': 1.0}},
        {'pos': (0.0, -0.34, 2.09), 'rx': 0.072, 'ry': 0.072, 'w': {'optic_hd': 1.0}},
    ], (1, 0), segs=10)
    sb.add_box((0.0, -0.34, 2.09), (0.06, 0.03, 0.06), (0, 0, 0), (2, 0), {'optic_hd': 1.0})
    for side, sgn in (("L", 1), ("R", -1)):
        lb = f"lens_{side}"
        sb.add_limb_chain(
            [(0.11 * sgn, -0.18, 2.08), (0.20 * sgn, -0.26, 2.12)],
            [0.052, 0.065], (0, 1), [{'optic_hd': 0.5, lb: 0.5}, {lb: 1.0}], segs=8,
        )
        sb.add_box((0.22 * sgn, -0.30, 2.13), (0.085, 0.085, 0.085), (0, 0, -0.35 * sgn), (1, 0), {lb: 1.0})

    # Slender folded arms + long stilted legs
    for side, sgn in (("L", 1), ("R", -1)):
        sb.add_limb_chain(
            [(0.17 * sgn, -0.04, 1.62), (0.24 * sgn, -0.06, 1.26), (0.20 * sgn, -0.16, 0.94)],
            [0.060, 0.048, 0.038], (0, 0),
            [{f'uarm_{side}': 1.0}, {f'uarm_{side}': 0.5, f'farm_{side}': 0.5}, {f'farm_{side}': 1.0}], segs=8,
        )
        sb.add_limb_chain(
            [(0.11 * sgn, 0.0, 1.04), (0.12 * sgn, -0.03, 0.56), (0.11 * sgn, 0.02, 0.08)],
            [0.074, 0.056, 0.042], (3, 0),
            [{f'pelvis': 0.3, f'thigh_{side}': 0.7}, {f'thigh_{side}': 0.5, f'shin_{side}': 0.5}, {f'shin_{side}': 1.0}], segs=8,
        )
        sb.add_box((0.11 * sgn, -0.04, 0.04), (0.085, 0.21, 0.08), (0, 0, 0), (0, 1), {f'shin_{side}': 1.0})

    mesh_obj = sb.build_object([mat], smooth=False)
    bind_mesh_to_armature(mesh_obj, arm)

    # ---- Animations (Deaf: panoramic visual scanning, locked telescopic tracking) ----
    def anim_idle(t, f, pb):
        a = t * math.tau
        _rot(pb, "neck_01", 2 * math.sin(a), 18 * math.sin(a), 0)
        _rot(pb, "optic_hd", -4 * math.cos(a), 26 * math.sin(a), 0)
        _rot(pb, "lens_L", 0, 18 * math.sin(a * 2), 0); _rot(pb, "lens_R", 0, -18 * math.cos(a * 2), 0)

    def anim_idle_v1(t, f, pb):
        # Locked long-range stare
        _rot(pb, "neck_01", 8, 22, 0)
        _rot(pb, "optic_hd", -4, 16, 0)

    def anim_walk(t, f, pb):
        a = t * math.tau
        s, c = math.sin(a), math.cos(a)
        _loc(pb, "pelvis", 0, 0, -0.03 + 0.02 * abs(c))
        _rot(pb, "spine_01", 4, -6 * s, 0)
        _rot(pb, "neck_01", -4, 6 * s, 0)  # stabilizes optical head while body steps!
        _rot(pb, "thigh_L", 26 * s, 0, 0); _rot(pb, "shin_L", -max(0.0, -32 * c), 0, 0)
        _rot(pb, "thigh_R", -26 * s, 0, 0); _rot(pb, "shin_R", -max(0.0, 32 * c), 0, 0)

    def anim_run(t, f, pb):
        a = t * math.tau
        s, c = math.sin(a), math.cos(a)
        _loc(pb, "pelvis", 0, -0.06, -0.08 + 0.05 * abs(c))
        _rot(pb, "spine_01", 18, 0, 0)
        _rot(pb, "neck_01", -16, 0, 0)  # crane-head locked straight ahead on target!
        _rot(pb, "thigh_L", 42 * s, 0, 0); _rot(pb, "thigh_R", -42 * s, 0, 0)

    def anim_notice(t, f, pb):
        k = min(1.0, t / 0.2)
        _rot(pb, "optic_hd", -8 * k, -38 * k, 0)
        _rot(pb, "lens_L", 0, -24 * k, 0); _rot(pb, "lens_R", 0, -24 * k, 0)

    def anim_investigate(t, f, pb):
        _rot(pb, "spine_02", 12, 0, 0)
        _rot(pb, "neck_01", 18, 0, 0)
        _rot(pb, "optic_hd", -12, 0, 0)

    def anim_attack(t, f, pb):
        if t < 0.30:
            k = t / 0.30
            _rot(pb, "spine_01", -12 * k, 0, 0)
            _rot(pb, "uarm_L", -48 * k, 0, 20 * k); _rot(pb, "uarm_R", -48 * k, 0, -20 * k)
        elif t < 0.60:
            k = (t - 0.30) / 0.30
            _loc(pb, "pelvis", 0, -0.28 * k, -0.06 * k)
            _rot(pb, "spine_01", -12 + 44 * k, 0, 0)
            _rot(pb, "uarm_L", -48 - 44 * k, 0, -10 * k); _rot(pb, "uarm_R", -48 - 44 * k, 0, 10 * k)
        else:
            k = (t - 0.60) / 0.40
            _loc(pb, "pelvis", 0, -0.28 * (1 - k), -0.06 * (1 - k))
            _rot(pb, "spine_01", 32 * (1 - k), 0, 0)

    def anim_recovery(t, f, pb):
        k = 1.0 - t
        _rot(pb, "spine_01", 14 * k, 0, 0)

    def anim_hit(t, f, pb):
        k = math.sin(t * math.pi)
        _loc(pb, "pelvis", 0, 0.12 * k, 0)
        _rot(pb, "spine_01", -20 * k, 0, 0)
        _rot(pb, "neck_01", 16 * k, 0, 0)  # eyes fight to keep target lock even when hit!

    def anim_feed(t, f, pb):
        a = t * math.tau
        _loc(pb, "pelvis", 0, -0.04, -0.34)
        _rot(pb, "spine_01", 36, 0, 0)
        _rot(pb, "optic_hd", -22, 24 * math.sin(a), 0)  # keeps scanning surroundings while feeding!

    def anim_rest(t, f, pb):
        a = t * math.tau
        _loc(pb, "pelvis", 0, 0, -0.40)
        _rot(pb, "thigh_L", -58, 0, 0); _rot(pb, "thigh_R", -58, 0, 0)
        _rot(pb, "optic_hd", 0, 18 * math.sin(a), 0)

    def anim_special(t, f, pb):
        # Sustained 110-deg visual sweep without moving the body at all!
        s = math.sin(t * math.tau)
        _rot(pb, "neck_01", 0, 26 * s, 0)
        _rot(pb, "neck_02", 0, 28 * s, 0)
        _rot(pb, "optic_hd", -6 * abs(s), 32 * s, 0)
        _rot(pb, "lens_L", 0, 22 * s, 0); _rot(pb, "lens_R", 0, 22 * s, 0)

    for aname, flen, fn, lp in [
        ("idle", 60, anim_idle, True),
        ("idle_variant_01", 40, anim_idle_v1, True),
        ("walk", 30, anim_walk, True),
        ("run", 20, anim_run, True),
        ("notice", 16, anim_notice, False),
        ("investigate", 36, anim_investigate, True),
        ("attack_primary", 22, anim_attack, False),
        ("attack_recovery", 14, anim_recovery, False),
        ("hit_front", 12, anim_hit, False),
        ("feed", 44, anim_feed, True),
        ("rest", 48, anim_rest, True),
        ("special", 48, anim_special, True),
    ]:
        create_action(arm, aname, flen, fn, loop=lp)
    arm.animation_data.action = bpy.data.actions["idle"]

    cam, target_z = setup_iso_camera(scene, cell_w=96, cell_h=112, bottom_pad_px=8, render_scale=2)
    aim_iso_camera(cam, 45.0, target_z)
    bp = ENEMIES_DIR / "blender_source/husks/husk_disabled_deaf.blend"
    bp.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(bp))
    export_creature_glb(arm, ENEMIES_DIR / "models_glb/husks/husk_disabled_deaf.glb")
    render_presentation_shots(scene, arm, cam, target_z, c_cyg, c_stu, RAW_DIR / "present", "husk_disabled_deaf", pres_scale=1.20)
    set_light_mode(scene, c_cyg, c_stu, "cygnus")
    render_8dir_action(scene, arm, cam, target_z, "idle", [1, 11, 21, 31, 41, 51], RAW_DIR / "husk_disabled_deaf/idle")
    render_8dir_action(scene, arm, cam, target_z, "walk", [1, 6, 11, 16, 21, 26], RAW_DIR / "husk_disabled_deaf/walk")
    render_8dir_action(scene, arm, cam, target_z, "attack_primary", [1, 5, 9, 13, 17, 21], RAW_DIR / "husk_disabled_deaf/attack_primary")
    render_8dir_action(scene, arm, cam, target_z, "special", [1, 9, 17, 25, 33, 41], RAW_DIR / "husk_disabled_deaf/special")
    print("Built husk_disabled_deaf OK.")


# ==============================================================================
# 6. DISABLED — CRIPPLED REJECTOR (5 asymmetric mutated runner-limbs!)
# ==============================================================================
def build_disabled_crippled():
    scene = reset_scene()
    c_cyg, c_stu = setup_cygnus_lights(scene)
    set_light_mode(scene, c_cyg, c_stu, "cygnus")
    mat = make_atlas_material("Crippled_AtlasMat", TEX_DIR / "husk_disabled_crippled_atlas.png", roughness=0.92, specular=0.06)

    # Radical 5-limb asymmetric multi-point runner rig!
    bones = [
        ("root",   None,     (0.0, 0.0, 0.0),      (0.0, 0.0, 0.20)),
        ("torso",  "root",   (0.0, 0.04, 0.62),    (0.0, -0.20, 0.72)),
        ("head",   "torso",  (0.0, -0.24, 0.74),   (0.04, -0.44, 0.86)),
        # Limb 1: Long front-left vaulting crutch-limb
        ("l1_u",   "torso",  (0.20, -0.18, 0.72),  (0.48, -0.34, 0.96)),
        ("l1_l",   "l1_u",   (0.48, -0.34, 0.96),  (0.42, -0.58, 0.05)),
        # Limb 2: Thick hypertrophied front-right pouncing limb
        ("l2_u",   "torso",  (-0.20, -0.14, 0.68), (-0.54, -0.20, 0.84)),
        ("l2_l",   "l2_u",   (-0.54, -0.20, 0.84), (-0.46, -0.46, 0.05)),
        # Limb 3: Mid-right extra mutated lateral stabilizer spur-limb!
        ("l3_u",   "torso",  (-0.18, 0.08, 0.64),  (-0.56, 0.16, 0.74)),
        ("l3_l",   "l3_u",   (-0.56, 0.16, 0.74),  (-0.52, 0.12, 0.05)),
        # Limb 4 & 5: Asymmetric rear spring-driver legs
        ("l4_u",   "torso",  (0.18, 0.24, 0.60),   (0.42, 0.44, 0.72)),
        ("l4_l",   "l4_u",   (0.42, 0.44, 0.72),   (0.32, 0.48, 0.05)),
        ("l5_u",   "torso",  (-0.16, 0.26, 0.58),  (-0.34, 0.52, 0.66)),
        ("l5_l",   "l5_u",   (-0.34, 0.52, 0.66),  (-0.26, 0.54, 0.05)),
    ]
    arm = build_armature("DisabledCrippled", bones)
    sb = SculptBuilder("DisabledCrippled")
    # (0,0) twisted torso hide, (1,0) crimson runner muscle, (2,0) calcified bone spurs, (3,0) torn garment, (0,1) ground pads

    # Low horizontal twisted torso
    sb.add_loft([
        {'pos': (0.0, 0.34, 0.56),  'rx': 0.20, 'ry': 0.16, 'w': {'torso': 1.0}},
        {'pos': (0.02, 0.10, 0.66), 'rx': 0.24, 'ry': 0.19, 'w': {'torso': 1.0}},
        {'pos': (-0.02,-0.16,0.72), 'rx': 0.22, 'ry': 0.17, 'w': {'torso': 0.85, 'head': 0.15}},
    ], (0, 0), segs=12)
    sb.add_box((0.0, 0.16, 0.58), (0.34, 0.28, 0.18), (0.1, 0.12, 0), (3, 0), {'torso': 1.0})
    # Crooked low-slung head tucked forward
    sb.add_loft([
        {'pos': (0.02, -0.26, 0.74), 'rx': 0.11, 'ry': 0.11, 'w': {'head': 1.0}},
        {'pos': (0.04, -0.40, 0.82), 'rx': 0.13, 'ry': 0.12, 'w': {'head': 1.0}},
        {'pos': (0.04, -0.48, 0.80), 'rx': 0.08, 'ry': 0.08, 'w': {'head': 1.0}},
    ], (0, 0), segs=10)

    # 5 Asymmetric Mutated Runner-Limbs (striated crimson upper muscles + calcified bone runner-spurs!)
    limbs = [
        ("l1", (0.20, -0.18, 0.72), (0.48, -0.34, 0.96), (0.45, -0.46, 0.48), (0.42, -0.58, 0.06), 0.085),
        ("l2", (-0.20, -0.14, 0.68), (-0.54, -0.20, 0.84), (-0.50, -0.34, 0.44), (-0.46, -0.46, 0.06), 0.105),
        ("l3", (-0.18, 0.08, 0.64), (-0.56, 0.16, 0.74), (-0.54, 0.14, 0.38), (-0.52, 0.12, 0.06), 0.075),
        ("l4", (0.18, 0.24, 0.60), (0.42, 0.44, 0.72), (0.37, 0.46, 0.38), (0.32, 0.48, 0.06), 0.095),
        ("l5", (-0.16, 0.26, 0.58), (-0.34, 0.52, 0.66), (-0.30, 0.53, 0.36), (-0.26, 0.54, 0.06), 0.088),
    ]
    for pref, p0, p1, p2, p3, rad in limbs:
        u, l = f"{pref}_u", f"{pref}_l"
        sb.add_limb_chain([p0, p1], [rad, rad * 0.85], (1, 0), [{'torso': 0.3, u: 0.7}, {u: 0.6, l: 0.4}], segs=8)
        sb.add_limb_chain([p1, p2, p3], [rad * 0.80, rad * 0.55, rad * 0.34], (2, 0), [{u: 0.4, l: 0.6}, {l: 1.0}, {l: 1.0}], segs=7)
        sb.add_spike(p1, (p1[0] * 1.18, p1[1], p1[2] + 0.14), rad * 0.45, (2, 0), {u: 0.5, l: 0.5})
        sb.add_box((p3[0], p3[1], 0.04), (0.10, 0.14, 0.07), (0, 0, 0), (0, 1), {l: 1.0})

    mesh_obj = sb.build_object([mat], smooth=False)
    bind_mesh_to_armature(mesh_obj, arm)

    def anim_idle(t, f, pb):
        a = t * math.tau
        _loc(pb, "torso", 0.03 * math.sin(a), 0, -0.04 * abs(math.sin(a * 2)))
        _rot(pb, "torso", 4 * math.sin(a), 0, 6 * math.cos(a))
        _rot(pb, "l1_u", 10 * math.sin(a), 0, 0); _rot(pb, "l3_u", -12 * math.cos(a), 0, 0)

    def anim_idle_v1(t, f, pb):
        k = math.sin(t * math.pi)
        _loc(pb, "torso", 0, 0, -0.20 * k)
        for p in ("l1", "l2", "l3", "l4", "l5"):
            _rot(pb, f"{p}_u", -18 * k, 0, 0)

    def anim_walk(t, f, pb):
        a = t * math.tau
        # Irregular 5-point skittering gait!
        _loc(pb, "torso", 0.04 * math.sin(a), 0, -0.05 + 0.04 * abs(math.cos(a)))
        for idx, p in enumerate(("l1", "l2", "l3", "l4", "l5")):
            ph = a + idx * 1.25
            _rot(pb, f"{p}_u", 28 * math.sin(ph), 0, 10 * math.cos(ph))
            _rot(pb, f"{p}_l", -22 * max(0.0, math.cos(ph)), 0, 0)

    def anim_run(t, f, pb):
        # Terrifying fast low-to-ground multi-limb sprint!
        a = t * math.tau
        _loc(pb, "torso", 0, -0.08, -0.14 + 0.08 * abs(math.sin(a)))
        _rot(pb, "torso", 10, 0, 8 * math.sin(a))
        for idx, p in enumerate(("l1", "l2", "l3", "l4", "l5")):
            ph = a + idx * 1.3
            _rot(pb, f"{p}_u", 46 * math.sin(ph), 0, 14 * math.cos(ph))

    def anim_notice(t, f, pb):
        k = min(1.0, t / 0.25)
        _loc(pb, "torso", 0, 0, -0.08 * k)
        _rot(pb, "torso", 0, 20 * k, 0)
        _rot(pb, "head", -14 * k, 18 * k, 0)

    def anim_attack(t, f, pb):
        if t < 0.28:
            k = t / 0.28
            _loc(pb, "torso", 0, 0.16 * k, -0.14 * k)
            _rot(pb, "l1_u", -36 * k, 0, 0); _rot(pb, "l2_u", -42 * k, 0, 0)
        elif t < 0.58:
            k = (t - 0.28) / 0.30
            _loc(pb, "torso", 0, 0.16 - 0.48 * k, -0.14 + 0.18 * math.sin(k * math.pi))
            _rot(pb, "l1_u", -36 + 86 * k, 0, 0); _rot(pb, "l2_u", -42 + 94 * k, 0, 0)
        else:
            k = (t - 0.58) / 0.42
            _loc(pb, "torso", 0, -0.32 * (1 - k), 0)

    def anim_recovery(t, f, pb):
        k = 1.0 - t
        _loc(pb, "torso", 0, 0, -0.12 * k)

    def anim_hit(t, f, pb):
        k = math.sin(t * math.pi)
        _loc(pb, "torso", 0.08 * k, 0.14 * k, 0.06 * k)
        _rot(pb, "torso", -16 * k, 0, 20 * k)

    def anim_feed(t, f, pb):
        a = t * math.tau
        _loc(pb, "torso", 0, -0.06, -0.22)
        _rot(pb, "head", 22 + 12 * math.sin(a * 2), 0, 0)
        _rot(pb, "l1_u", 24, 0, -18); _rot(pb, "l2_u", 24, 0, 18)

    def anim_rest(t, f, pb):
        a = t * math.tau
        _loc(pb, "torso", 0, 0, -0.30)
        for p in ("l1", "l2", "l3", "l4", "l5"):
            _rot(pb, f"{p}_u", -24 + 2 * math.sin(a), 0, 0)

    def anim_special(t, f, pb):
        # Sudden burst from folded rest straight into full sprint!
        if t < 0.40:
            _loc(pb, "torso", 0, 0, -0.28)
        else:
            u = (t - 0.40) / 0.60
            _loc(pb, "torso", 0, -0.36 * u, -0.28 + 0.24 * math.sin(u * math.pi))
            for idx, p in enumerate(("l1", "l2", "l3", "l4", "l5")):
                _rot(pb, f"{p}_u", 48 * math.sin(u * math.tau + idx), 0, 0)

    for aname, flen, fn, lp in [
        ("idle", 48, anim_idle, True),
        ("idle_variant_01", 36, anim_idle_v1, True),
        ("walk", 28, anim_walk, True),
        ("run", 18, anim_run, True),
        ("notice", 16, anim_notice, False),
        ("attack_primary", 22, anim_attack, False),
        ("attack_recovery", 14, anim_recovery, False),
        ("hit_front", 12, anim_hit, False),
        ("feed", 40, anim_feed, True),
        ("rest", 48, anim_rest, True),
        ("special", 32, anim_special, False),
    ]:
        create_action(arm, aname, flen, fn, loop=lp)
    arm.animation_data.action = bpy.data.actions["idle"]

    cam, target_z = setup_iso_camera(scene, cell_w=112, cell_h=96, bottom_pad_px=10, render_scale=2)
    aim_iso_camera(cam, 45.0, target_z)
    bp = ENEMIES_DIR / "blender_source/husks/husk_disabled_crippled.blend"
    bp.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(bp))
    export_creature_glb(arm, ENEMIES_DIR / "models_glb/husks/husk_disabled_crippled.glb")
    render_presentation_shots(scene, arm, cam, target_z, c_cyg, c_stu, RAW_DIR / "present", "husk_disabled_crippled", pres_scale=1.18)
    set_light_mode(scene, c_cyg, c_stu, "cygnus")
    render_8dir_action(scene, arm, cam, target_z, "idle", [1, 9, 17, 25, 33, 41], RAW_DIR / "husk_disabled_crippled/idle")
    render_8dir_action(scene, arm, cam, target_z, "walk", [1, 6, 11, 16, 21, 26], RAW_DIR / "husk_disabled_crippled/walk")
    render_8dir_action(scene, arm, cam, target_z, "run", [1, 4, 7, 10, 13, 16], RAW_DIR / "husk_disabled_crippled/run")
    render_8dir_action(scene, arm, cam, target_z, "attack_primary", [1, 5, 9, 13, 17, 21], RAW_DIR / "husk_disabled_crippled/attack_primary")
    print("Built husk_disabled_crippled OK.")


# ==============================================================================
# 7. NOIRE — TEMPORAL REJECTION (Razor-low obsidian folded ambush predator)
# ==============================================================================
def _build_noire_rig_and_mesh(mat, name_prefix="Noire", scale_var=1.0):
    s = scale_var
    bones = [
        ("root",   None,     (0.0, 0.0, 0.0),               (0.0, 0.0, 0.16 * s)),
        ("body",   "root",   (0.0, 0.08 * s, 0.34 * s),     (0.0, -0.26 * s, 0.38 * s)),
        ("tail_r", "body",   (0.0, 0.14 * s, 0.36 * s),     (0.0, 0.52 * s, 0.44 * s)),
        ("head",   "body",   (0.0, -0.26 * s, 0.38 * s),    (0.0, -0.58 * s, 0.42 * s)),
        # Reverse-jointed mantis/scissor folding ambush limbs!
        ("fl_u",   "body",   (0.18 * s, -0.18 * s, 0.36 * s), (0.46 * s, 0.04 * s, 0.56 * s)),
        ("fl_l",   "fl_u",   (0.46 * s, 0.04 * s, 0.56 * s),  (0.36 * s, -0.50 * s, 0.04 * s)),
        ("fr_u",   "body",   (-0.18 * s, -0.18 * s, 0.36 * s),(-0.46 * s, 0.04 * s, 0.56 * s)),
        ("fr_l",   "fr_u",   (-0.46 * s, 0.04 * s, 0.56 * s), (-0.36 * s, -0.50 * s, 0.04 * s)),
        ("bl_u",   "body",   (0.16 * s, 0.22 * s, 0.32 * s),  (0.40 * s, 0.48 * s, 0.50 * s)),
        ("bl_l",   "bl_u",   (0.40 * s, 0.48 * s, 0.50 * s),  (0.28 * s, 0.30 * s, 0.04 * s)),
        ("br_u",   "body",   (-0.16 * s, 0.22 * s, 0.32 * s), (-0.40 * s, 0.48 * s, 0.50 * s)),
        ("br_l",   "br_u",   (-0.40 * s, 0.48 * s, 0.50 * s), (-0.28 * s, 0.30 * s, 0.04 * s)),
    ]
    arm = build_armature(name_prefix, bones)
    sb = SculptBuilder(name_prefix)
    # (0,0) matte obsidian hide, (1,0) cold slate-blue dorsal ridge, (2,0) pale bone scissor claws, (3,0) recessed crimson sensory slit

    # Razor-low wedge-shaped stealth body (readable from behind & all 8 views!)
    sb.add_loft([
        {'pos': (0.0, 0.52 * s, 0.42 * s),  'rx': 0.06 * s, 'ry': 0.05 * s, 'w': {'tail_r': 1.0}},
        {'pos': (0.0, 0.26 * s, 0.40 * s),  'rx': 0.20 * s, 'ry': 0.12 * s, 'w': {'tail_r': 0.5, 'body': 0.5}},
        {'pos': (0.0, 0.00,     0.38 * s),  'rx': 0.26 * s, 'ry': 0.14 * s, 'w': {'body': 1.0}},
        {'pos': (0.0, -0.24 * s, 0.38 * s), 'rx': 0.22 * s, 'ry': 0.12 * s, 'w': {'body': 0.7, 'head': 0.3}},
    ], (0, 0), segs=10)
    # Cool blue-slate segmented dorsal spine crest so dark silhouette ALWAYS reads in moonlight!
    for dy, dz, w_b in [(0.34, 0.49, {'tail_r': 1.0}), (0.14, 0.50, {'body': 1.0}), (-0.06, 0.49, {'body': 1.0}), (-0.22, 0.47, {'body': 0.5, 'head': 0.5})]:
        sb.add_box((0.0, dy * s, dz * s), (0.14 * s, 0.16 * s, 0.08 * s), (0.2, 0, 0), (1, 0), w_b, taper_top=0.55)
    # Flat wedge ambush head with recessed sensory slit
    sb.add_loft([
        {'pos': (0.0, -0.26 * s, 0.38 * s), 'rx': 0.16 * s, 'ry': 0.09 * s, 'w': {'head': 1.0}},
        {'pos': (0.0, -0.46 * s, 0.40 * s), 'rx': 0.19 * s, 'ry': 0.08 * s, 'w': {'head': 1.0}},
        {'pos': (0.0, -0.62 * s, 0.37 * s), 'rx': 0.09 * s, 'ry': 0.05 * s, 'w': {'head': 1.0}},
    ], (0, 0), segs=8)
    sb.add_box((0.0, -0.53 * s, 0.41 * s), (0.24 * s, 0.06 * s, 0.03 * s), (0, 0, 0), (3, 0), {'head': 1.0})

    # Reverse-jointed folding scissor ambush limbs with pale bone-tipped blades!
    for pref, p0, p1, p2 in [
        ("fl", (0.18, -0.18, 0.36), (0.46, 0.04, 0.56), (0.36, -0.50, 0.05)),
        ("fr", (-0.18, -0.18, 0.36), (-0.46, 0.04, 0.56), (-0.36, -0.50, 0.05)),
        ("bl", (0.16, 0.22, 0.32), (0.40, 0.48, 0.50), (0.28, 0.30, 0.05)),
        ("br", (-0.16, 0.22, 0.32), (-0.40, 0.48, 0.50), (-0.28, 0.30, 0.05)),
    ]:
        u, l = f"{pref}_u", f"{pref}_l"
        q0 = tuple(v * s for v in p0)
        q1 = tuple(v * s for v in p1)
        q2 = tuple(v * s for v in p2)
        sb.add_limb_chain([q0, q1], [0.068 * s, 0.058 * s], (0, 0), [{'body': 0.3, u: 0.7}, {u: 0.5, l: 0.5}], segs=7)
        sb.add_limb_chain([q1, q2], [0.052 * s, 0.024 * s], (1, 0), [{u: 0.4, l: 0.6}, {l: 1.0}], segs=6)
        sb.add_spike(q1, (q1[0] * 1.16, q1[1] + 0.08 * s, q1[2] + 0.10 * s), 0.026 * s, (2, 0), {u: 0.5, l: 0.5})
        sb.add_spike(q2, (q2[0], q2[1] - 0.14 * s, 0.02 * s), 0.024 * s, (2, 0), {l: 1.0})

    mesh_obj = sb.build_object([mat], smooth=False)
    bind_mesh_to_armature(mesh_obj, arm)
    return arm, mesh_obj


def build_noire():
    scene = reset_scene()
    c_cyg, c_stu = setup_cygnus_lights(scene)
    set_light_mode(scene, c_cyg, c_stu, "cygnus")
    mat = make_atlas_material("Noire_AtlasMat", TEX_DIR / "husk_noire_atlas.png", roughness=0.88, specular=0.10)
    arm, _ = _build_noire_rig_and_mesh(mat, "Noire", 1.0)

    # ---- Animations (Noire: absolute stillness -> explosive horizontal ambush rush!) ----
    def anim_idle(t, f, pb):
        # Absolute stillness! Only a tiny 3-deg sensory head shift near frame 50 so it feels dangerously coiled
        tw = math.sin(t * math.tau) ** 9
        _rot(pb, "head", 0, 5 * tw, 0)

    def anim_idle_v1(t, f, pb):
        # Group awareness subtle micro-turn
        k = math.sin(t * math.pi)
        _rot(pb, "head", -4 * k, 18 * k, 0)

    def anim_walk(t, f, pb):
        a = t * math.tau
        s, c = math.sin(a), math.cos(a)
        _loc(pb, "body", 0, 0, -0.04)
        _rot(pb, "fl_u", 24 * s, 0, 0); _rot(pb, "fr_u", -24 * s, 0, 0)
        _rot(pb, "bl_u", -20 * s, 0, 0); _rot(pb, "br_u", 20 * s, 0, 0)

    def anim_run(t, f, pb):
        # Explosive horizontal extension rush!
        a = t * math.tau
        s, c = math.sin(a), math.cos(a)
        _loc(pb, "body", 0, -0.14, 0.04 + 0.07 * abs(s))
        _rot(pb, "body", 8 * c, 0, 0)
        _rot(pb, "fl_u", 54 * s, 0, -14); _rot(pb, "fr_u", 54 * s, 0, 14)
        _rot(pb, "bl_u", -54 * s, 0, 0); _rot(pb, "br_u", -54 * s, 0, 0)

    def anim_notice(t, f, pb):
        k = min(1.0, t / 0.15)
        _loc(pb, "body", 0, -0.05 * k, -0.08 * k)
        _rot(pb, "head", -10 * k, 0, 0)

    def anim_attack(t, f, pb):
        if t < 0.22:
            k = t / 0.22
            _loc(pb, "body", 0, 0.14 * k, -0.12 * k)
            _rot(pb, "fl_u", -28 * k, 0, 0); _rot(pb, "fr_u", -28 * k, 0, 0)
        elif t < 0.52:
            k = (t - 0.22) / 0.30
            _loc(pb, "body", 0, 0.14 - 0.62 * k, -0.12 + 0.22 * math.sin(k * math.pi))
            _rot(pb, "fl_u", -28 + 92 * k, 0, -18 * k); _rot(pb, "fr_u", -28 + 92 * k, 0, 18 * k)
            _rot(pb, "bl_u", -50 * k, 0, 0); _rot(pb, "br_u", -50 * k, 0, 0)
        else:
            k = (t - 0.52) / 0.48
            _loc(pb, "body", 0, -0.48 * (1 - k), 0)

    def anim_recovery(t, f, pb):
        k = 1.0 - t
        _loc(pb, "body", 0, 0, -0.10 * k)

    def anim_hit(t, f, pb):
        k = math.sin(t * math.pi)
        _loc(pb, "body", 0, 0.18 * k, 0.08 * k)
        _rot(pb, "body", -18 * k, 0, 0)

    def anim_feed(t, f, pb):
        a = t * math.tau
        _loc(pb, "body", 0, -0.06, -0.10)
        _rot(pb, "head", 18 + 10 * math.sin(a * 2), 0, 0)

    def anim_rest(t, f, pb):
        _loc(pb, "body", 0, 0, -0.18)
        _rot(pb, "fl_u", -22, 0, 16); _rot(pb, "fr_u", -22, 0, -16)

    for aname, flen, fn, lp in [
        ("idle", 60, anim_idle, True),
        ("idle_variant_01", 40, anim_idle_v1, False),
        ("walk", 28, anim_walk, True),
        ("run", 18, anim_run, True),
        ("notice", 14, anim_notice, False),
        ("attack_primary", 20, anim_attack, False),
        ("attack_recovery", 14, anim_recovery, False),
        ("hit_front", 12, anim_hit, False),
        ("feed", 36, anim_feed, True),
        ("rest", 48, anim_rest, True),
    ]:
        create_action(arm, aname, flen, fn, loop=lp)
    arm.animation_data.action = bpy.data.actions["idle"]

    cam, target_z = setup_iso_camera(scene, cell_w=96, cell_h=80, bottom_pad_px=12, render_scale=2)
    aim_iso_camera(cam, 45.0, target_z)
    bp = ENEMIES_DIR / "blender_source/husks/husk_noire.blend"
    bp.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(bp))
    export_creature_glb(arm, ENEMIES_DIR / "models_glb/husks/husk_noire.glb")
    render_presentation_shots(scene, arm, cam, target_z, c_cyg, c_stu, RAW_DIR / "present", "husk_noire", pres_scale=1.22)
    set_light_mode(scene, c_cyg, c_stu, "cygnus")
    render_8dir_action(scene, arm, cam, target_z, "idle", [1, 11, 21, 31, 41, 51], RAW_DIR / "husk_noire/idle")
    render_8dir_action(scene, arm, cam, target_z, "walk", [1, 6, 11, 16, 21, 26], RAW_DIR / "husk_noire/walk")
    render_8dir_action(scene, arm, cam, target_z, "run", [1, 4, 7, 10, 13, 16], RAW_DIR / "husk_noire/run")
    render_8dir_action(scene, arm, cam, target_z, "attack_primary", [1, 4, 8, 12, 16, 20], RAW_DIR / "husk_noire/attack_primary")
    print("Built husk_noire OK.")


def build_noire_pack_demo():
    """Three-creature synchronized hive-mind Noire pack demonstration (.blend + Cygnus preview image)."""
    scene = reset_scene()
    c_cyg, c_stu = setup_cygnus_lights(scene)
    set_light_mode(scene, c_cyg, c_stu, "cygnus")
    mat = make_atlas_material("NoirePack_AtlasMat", TEX_DIR / "husk_noire_atlas.png", roughness=0.88, specular=0.10)

    specs = [
        ("Noire_Lead",  (0.0, -0.35, 0.0),   0.0,   1.04, 0.00),
        ("Noire_FlankL",(0.95, 0.35, 0.0),  -26.0,  0.94, 0.16),
        ("Noire_FlankR",(-0.92, 0.25, 0.0),  32.0,  0.98, 0.28),
    ]
    for nm, loc, yaw, sc, delay in specs:
        arm, _ = _build_noire_rig_and_mesh(mat, nm, sc)
        arm.location = loc
        arm.rotation_euler = (0.0, 0.0, _r(yaw))
        def make_sync(d):
            def fn(t, f, pb):
                u = max(0.0, min(1.0, (t - d) / max(0.15, 0.55)))
                if u < 0.45:
                    k = u / 0.45
                    _loc(pb, "body", 0, -0.06 * k, -0.10 * k)
                    _rot(pb, "head", -10 * k, -yaw * 0.6 * k, 0)
                else:
                    k = (u - 0.45) / 0.55
                    _loc(pb, "body", 0, -0.06 - 0.42 * k, -0.10 + 0.18 * math.sin(k * math.pi))
                    _rot(pb, "fl_u", 64 * k, 0, -14 * k); _rot(pb, "fr_u", 64 * k, 0, 14 * k)
            return fn
        act = create_action(arm, f"{nm}_sync", 36, make_sync(delay), loop=False)
        arm.animation_data.action = act

    cam, _ = setup_iso_camera(scene, cell_w=320, cell_h=200, bottom_pad_px=24, render_scale=2)
    cam.data.ortho_scale = 3.6
    aim_iso_camera(cam, 38.0, 0.38)
    scene.render.film_transparent = False
    scene.world.node_tree.nodes["Background"].inputs[0].default_value = (0.025, 0.035, 0.055, 1.0)
    scene.world.node_tree.nodes["Background"].inputs[1].default_value = 1.0
    scene.cycles.filter_width = 0.8

    bp = ENEMIES_DIR / "blender_source/husks/husk_noire_pack_demo.blend"
    bpy.ops.wm.save_as_mainfile(filepath=str(bp))
    scene.frame_set(22)
    out_img = ENEMIES_DIR / "previews/batch2_noire_pack_demo.png"
    scene.render.filepath = str(out_img)
    bpy.ops.render.render(write_still=True)
    print("Built husk_noire_pack_demo OK.")


# ==============================================================================
# 8. AQUATIC — ENVIRONMENTAL REJECTION (Heavy seabed bottom-walker, NOT fish-person)
# ==============================================================================
def build_aquatic():
    scene = reset_scene()
    c_cyg, c_stu = setup_cygnus_lights(scene)
    set_light_mode(scene, c_cyg, c_stu, "cygnus")
    mat = make_atlas_material("Aquatic_AtlasMat", TEX_DIR / "husk_aquatic_atlas.png", roughness=0.90, specular=0.07)

    # Heavy low-slung underwater bottom-walker with weighted anchor limbs & wide shovel jaw
    bones = [
        ("root",     None,       (0.0, 0.0, 0.0),      (0.0, 0.0, 0.22)),
        ("pelvis",   "root",     (0.0, 0.20, 0.62),    (0.0, 0.06, 0.78)),
        ("torso",    "pelvis",   (0.0, 0.06, 0.78),    (0.0, -0.18, 1.00)),
        ("head",     "torso",    (0.0, -0.22, 1.00),   (0.0, -0.52, 1.06)),
        ("jaw",      "head",     (0.0, -0.26, 0.92),   (0.0, -0.60, 0.88)),
        # Heavy weighted front anchor-limbs (walk on seabed, NOT swim fins!)
        ("fl_u",     "torso",    (0.28, -0.14, 0.92),  (0.46, -0.26, 0.50)),
        ("fl_l",     "fl_u",     (0.46, -0.26, 0.50),  (0.42, -0.34, 0.08)),
        ("fr_u",     "torso",    (-0.28, -0.14, 0.92), (-0.46, -0.26, 0.50)),
        ("fr_l",     "fr_u",     (-0.46, -0.26, 0.50), (-0.42, -0.34, 0.08)),
        # Thick weighted hind anchor-legs
        ("bl_u",     "pelvis",   (0.24, 0.22, 0.60),   (0.32, 0.16, 0.32)),
        ("bl_l",     "bl_u",     (0.32, 0.16, 0.32),   (0.30, 0.24, 0.08)),
        ("br_u",     "pelvis",   (-0.24, 0.22, 0.60),  (-0.32, 0.16, 0.32)),
        ("br_l",     "br_u",     (-0.32, 0.16, 0.32),  (-0.30, 0.24, 0.08)),
    ]
    arm = build_armature("Aquatic", bones)
    sb = SculptBuilder("Aquatic")
    # (0,0) waterlogged slate-teal hide, (1,0) pale bloated belly, (2,0) silt-dark shoulders, (3,0) bone teeth/anchor claws, (0,1) dark mouth/gill creases

    # Bulbous heavy silt-dark hunched back & pale ventral underside
    sb.add_loft([
        {'pos': (0.0, 0.34, 0.58),  'rx': 0.28, 'ry': 0.22, 'w': {'pelvis': 1.0}},
        {'pos': (0.0, 0.10, 0.80),  'rx': 0.36, 'ry': 0.28, 'w': {'pelvis': 0.4, 'torso': 0.6}},
        {'pos': (0.0, -0.16, 0.98), 'rx': 0.38, 'ry': 0.30, 'w': {'torso': 1.0}},
        {'pos': (0.0, -0.32, 0.96), 'rx': 0.26, 'ry': 0.20, 'w': {'torso': 0.5, 'head': 0.5}},
    ], (0, 0), segs=12)
    sb.add_box((0.0, -0.02, 0.66), (0.48, 0.54, 0.22), (0.2, 0, 0), (1, 0), {'pelvis': 0.4, 'torso': 0.6}, taper_top=1.15)
    sb.add_box((0.0, -0.12, 1.18), (0.50, 0.36, 0.20), (0.25, 0, 0), (2, 0), {'torso': 1.0}, taper_top=0.78)

    # Low wide heavy head + shovel-like biting lower jaw for catching fish!
    sb.add_loft([
        {'pos': (0.0, -0.28, 1.02), 'rx': 0.22, 'ry': 0.16, 'w': {'head': 1.0}},
        {'pos': (0.0, -0.50, 1.04), 'rx': 0.24, 'ry': 0.13, 'w': {'head': 1.0}},
        {'pos': (0.0, -0.64, 0.98), 'rx': 0.18, 'ry': 0.08, 'w': {'head': 1.0}},
    ], (0, 0), segs=10)
    sb.add_box((0.0, -0.48, 0.92), (0.34, 0.32, 0.10), (0.08, 0, 0), (0, 1), {'head': 0.5, 'jaw': 0.5})
    sb.add_box((0.0, -0.50, 0.85), (0.38, 0.36, 0.11), (0.10, 0, 0), (1, 0), {'jaw': 1.0}, taper_top=1.08)
    for tx in (-0.14, -0.06, 0.02, 0.10, 0.16):
        sb.add_spike((tx, -0.62, 0.90), (tx, -0.64, 0.97), 0.020, (3, 0), {'jaw': 1.0})

    # Thick weighted seabed anchor limbs (heavy pillar-like arms & clawed gripping pads)
    for pref, p0, p1, p2, rad in [
        ("fl", (0.28, -0.14, 0.92), (0.46, -0.26, 0.50), (0.42, -0.34, 0.10), 0.135),
        ("fr", (-0.28, -0.14, 0.92), (-0.46, -0.26, 0.50), (-0.42, -0.34, 0.10), 0.135),
        ("bl", (0.24, 0.22, 0.60), (0.32, 0.16, 0.32), (0.30, 0.24, 0.10), 0.125),
        ("br", (-0.24, 0.22, 0.60), (-0.32, 0.16, 0.32), (-0.30, 0.24, 0.10), 0.125),
    ]:
        u, l = f"{pref}_u", f"{pref}_l"
        par = 'torso' if pref.startswith('f') else 'pelvis'
        sb.add_limb_chain([p0, p1, p2], [rad, rad * 0.88, rad * 0.96], (2, 0), [{par: 0.35, u: 0.65}, {u: 0.5, l: 0.5}, {l: 1.0}], segs=8)
        sb.add_box((p2[0], p2[1] - 0.05, 0.06), (0.22, 0.28, 0.12), (0, 0, 0), (0, 0), {l: 1.0}, taper_top=0.82)
        for cx in (-0.07, 0.0, 0.07):
            sb.add_spike((p2[0] + cx, p2[1] - 0.16, 0.06), (p2[0] + cx, p2[1] - 0.26, 0.02), 0.024, (3, 0), {l: 1.0})

    mesh_obj = sb.build_object([mat], smooth=False)
    bind_mesh_to_armature(mesh_obj, arm)

    # ---- Animations (Aquatic: slow heavy underwater seabed walking & fish-snapping bite!) ----
    def anim_idle(t, f, pb):
        a = t * math.tau
        _loc(pb, "pelvis", 0.015 * math.sin(a), 0, -0.02 * math.sin(a))
        _rot(pb, "torso", 2 * math.sin(a), 0, 3 * math.cos(a))
        _rot(pb, "jaw", 8 + 6 * math.sin(a), 0, 0)

    def anim_idle_v1(t, f, pb):
        a = t * math.tau
        _rot(pb, "head", 4, 22 * math.sin(a), 0)

    def anim_walk(t, f, pb):
        # Slow, heavy underwater seabed steps (pressure transfer, never swimming!)
        a = t * math.tau
        s, c = math.sin(a), math.cos(a)
        _loc(pb, "pelvis", 0.04 * s, 0, -0.04 + 0.025 * abs(c))
        _rot(pb, "torso", 4, 8 * s, 5 * c)
        _rot(pb, "fl_u", 22 * s, 0, 0); _rot(pb, "fr_u", -22 * s, 0, 0)
        _rot(pb, "bl_u", -20 * s, 0, 0); _rot(pb, "br_u", 20 * s, 0, 0)

    def anim_run(t, f, pb):
        # Faster heavy plodding advance
        a = t * math.tau
        s, c = math.sin(a), math.cos(a)
        _loc(pb, "pelvis", 0.05 * s, -0.04, -0.06 + 0.04 * abs(c))
        _rot(pb, "torso", 10, 10 * s, 0)
        _rot(pb, "fl_u", 32 * s, 0, 0); _rot(pb, "fr_u", -32 * s, 0, 0)
        _rot(pb, "bl_u", -30 * s, 0, 0); _rot(pb, "br_u", 30 * s, 0, 0)

    def anim_notice(t, f, pb):
        k = min(1.0, t / 0.35)
        _rot(pb, "head", -6 * k, 24 * k, 0)
        _rot(pb, "jaw", 18 * k, 0, 0)

    def anim_attack(t, f, pb):
        if t < 0.42:
            k = t / 0.42
            _loc(pb, "pelvis", 0, 0.08 * k, -0.06 * k)
            _rot(pb, "head", -12 * k, 0, 0)
            _rot(pb, "jaw", 44 * k, 0, 0)
        elif t < 0.62:
            k = (t - 0.42) / 0.20
            _loc(pb, "pelvis", 0, 0.08 - 0.28 * k, -0.06)
            _rot(pb, "head", -12 + 24 * k, 0, 0)
            _rot(pb, "jaw", 44 * (1 - k), 0, 0)
        else:
            k = (t - 0.62) / 0.38
            _loc(pb, "pelvis", 0, -0.20 * (1 - k), -0.06 * (1 - k))

    def anim_feed(t, f, pb):
        # Snaps downward at passing fish & chomps slowly
        a = t * math.tau
        _loc(pb, "pelvis", 0, -0.04, -0.10)
        _rot(pb, "head", 18 + 10 * math.sin(a * 2), 14 * math.sin(a), 0)
        _rot(pb, "jaw", 22 + 22 * abs(math.sin(a * 2)), 0, 0)

    def anim_rest(t, f, pb):
        _loc(pb, "pelvis", 0, 0, -0.18)
        _rot(pb, "jaw", 6, 0, 0)

    def anim_special(t, f, pb):
        # Fish detection: turns head toward passing movement, body slowly shifts to follow
        k1 = min(1.0, t / 0.35)
        k2 = min(1.0, max(0.0, (t - 0.35) / 0.65))
        _rot(pb, "head", 8 * k1, 32 * k1, 0)
        _rot(pb, "torso", 0, 22 * k2, 0)
        _rot(pb, "jaw", 24 * k2, 0, 0)

    for aname, flen, fn, lp in [
        ("idle", 60, anim_idle, True),
        ("idle_variant_01", 48, anim_idle_v1, True),
        ("walk", 36, anim_walk, True),
        ("run", 28, anim_run, True),
        ("notice", 22, anim_notice, False),
        ("attack_primary", 24, anim_attack, False),
        ("feed", 44, anim_feed, True),
        ("rest", 56, anim_rest, True),
        ("special", 40, anim_special, False),
    ]:
        create_action(arm, aname, flen, fn, loop=lp)
    arm.animation_data.action = bpy.data.actions["idle"]

    cam, target_z = setup_iso_camera(scene, cell_w=96, cell_h=96, bottom_pad_px=10, render_scale=2)
    aim_iso_camera(cam, 45.0, target_z)
    bp = ENEMIES_DIR / "blender_source/husks/husk_aquatic.blend"
    bp.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(bp))
    export_creature_glb(arm, ENEMIES_DIR / "models_glb/husks/husk_aquatic.glb")
    render_presentation_shots(scene, arm, cam, target_z, c_cyg, c_stu, RAW_DIR / "present", "husk_aquatic", pres_scale=1.18)
    set_light_mode(scene, c_cyg, c_stu, "cygnus")
    render_8dir_action(scene, arm, cam, target_z, "idle", [1, 11, 21, 31, 41, 51], RAW_DIR / "husk_aquatic/idle")
    render_8dir_action(scene, arm, cam, target_z, "walk", [1, 7, 13, 19, 25, 31], RAW_DIR / "husk_aquatic/walk")
    render_8dir_action(scene, arm, cam, target_z, "attack_primary", [1, 5, 9, 13, 17, 21], RAW_DIR / "husk_aquatic/attack_primary")
    render_8dir_action(scene, arm, cam, target_z, "feed", [1, 8, 15, 22, 29, 36], RAW_DIR / "husk_aquatic/feed")
    print("Built husk_aquatic OK.")


if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else ["all"]
    targets = set(argv)
    if "all" in targets or "blind" in targets:
        build_disabled_blind()
    if "all" in targets or "deaf" in targets:
        build_disabled_deaf()
    if "all" in targets or "crippled" in targets:
        build_disabled_crippled()
    if "all" in targets or "noire" in targets:
        build_noire()
    if "all" in targets or "noire_pack" in targets:
        build_noire_pack_demo()
    if "all" in targets or "aquatic" in targets:
        build_aquatic()
