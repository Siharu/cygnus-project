"""
Batch 1 — Non-Human Anatomical Diversity (Blender 4.0.2):
  1. husk_glowbub  (96x96)  — Obsessive fixation (folded tripod body + tilted non-glowing sensory aperture dish)
  2. husk_white    (96x112) — Sensory overload (shock-white hair, ashen skin, calcified blade-fingers, spring-leap hind legs)
  3. husk_oldbones (96x112) — Structural rejection (massive reinforced domed cranium + extruded articulated bone-lance spine)

Run via:
  blender --background --python tools/blender_creatures/build_batch1.py -- [all|glowbub|white|oldbones]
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
# 1. GLOWBUB — OBSESSIVE FIXATION (Folded non-human body + sensory light dish)
# ==============================================================================
def build_glowbub():
    scene = reset_scene()
    c_cyg, c_stu = setup_cygnus_lights(scene)
    set_light_mode(scene, c_cyg, c_stu, "cygnus")
    mat = make_atlas_material("Glowbub_AtlasMat", TEX_DIR / "husk_glowbub_atlas.png", roughness=0.92, specular=0.06)

    # Custom folded 4-point low tripod/arachnid-like rig with independent elongated neck stalk & tilted sensory dish
    bones = [
        ("root",      None,        (0.0, 0.0, 0.0),      (0.0, 0.0, 0.22)),
        ("body",      "root",      (0.0, 0.08, 0.56),    (0.0, -0.06, 0.72)),
        ("fold_back", "body",      (0.0, 0.08, 0.66),    (0.0, 0.34, 0.84)),
        ("stalk_01",  "body",      (0.0, -0.10, 0.72),   (0.0, -0.26, 0.98)),
        ("stalk_02",  "stalk_01",  (0.0, -0.26, 0.98),   (0.0, -0.34, 1.24)),
        ("dish_head", "stalk_02",  (0.0, -0.34, 1.24),   (0.0, -0.54, 1.38)),
        ("shut_top",  "dish_head", (0.0, -0.44, 1.44),   (0.0, -0.54, 1.52)),
        ("shut_bot",  "dish_head", (0.0, -0.44, 1.18),   (0.0, -0.54, 1.10)),
        # Asymmetric front bracing/grasping limbs (wide hooked mantis/fold joints)
        ("fl_u",      "body",      (0.22, -0.08, 0.56),  (0.46, -0.26, 0.64)),
        ("fl_l",      "fl_u",      (0.46, -0.26, 0.64),  (0.40, -0.40, 0.06)),
        ("fr_u",      "body",      (-0.22, -0.08, 0.56), (-0.48, -0.22, 0.62)),
        ("fr_l",      "fr_u",      (-0.48, -0.22, 0.62), (-0.42, -0.38, 0.06)),
        # Rear folded counter-weight support legs
        ("bl_u",      "body",      (0.20, 0.24, 0.54),   (0.38, 0.44, 0.46)),
        ("bl_l",      "bl_u",      (0.38, 0.44, 0.46),   (0.30, 0.36, 0.06)),
        ("br_u",      "body",      (-0.20, 0.24, 0.54),  (-0.38, 0.44, 0.46)),
        ("br_l",      "br_u",      (-0.38, 0.44, 0.46),  (-0.30, 0.36, 0.06)),
    ]
    arm = build_armature("Glowbub", bones)

    sb = SculptBuilder("Glowbub")
    # Swatches: (0,0) folded charcoal hide, (1,0) pale damp stalk, (2,0) matte pale sensory dish,
    #           (3,0) dark recessed optic aperture, (0,1) torn cloth shred, (1,1) hooked claws, (2,1) ventral folds

    # Compressed folded carapace body (hunched like a folded moth-cocoon / collapsed rib-shell)
    sb.add_loft([
        {'pos': (0.0, 0.40, 0.68),  'rx': 0.16, 'ry': 0.14, 'w': {'fold_back': 1.0}},
        {'pos': (0.0, 0.24, 0.78),  'rx': 0.28, 'ry': 0.22, 'w': {'fold_back': 0.7, 'body': 0.3}},
        {'pos': (0.0, 0.06, 0.72),  'rx': 0.31, 'ry': 0.24, 'w': {'body': 1.0}},
        {'pos': (0.0, -0.10, 0.62), 'rx': 0.24, 'ry': 0.19, 'w': {'body': 0.8, 'stalk_01': 0.2}},
    ], (0, 0), segs=12)
    # Ventral creased belly & tattered remnant cloth clinging underneath
    sb.add_box((0.0, 0.08, 0.48), (0.34, 0.42, 0.14), (0.15, 0, 0), (2, 1), {'body': 1.0}, taper_top=1.12)
    sb.add_box((0.0, 0.22, 0.50), (0.38, 0.26, 0.18), (-0.2, 0, 0), (0, 1), {'body': 0.5, 'fold_back': 0.5})
    # Folded dorsal ridge plates
    for dz, dy, rx in [(0.86, 0.26, 0.20), (0.82, 0.12, 0.23), (0.74, -0.02, 0.18)]:
        sb.add_box((0.0, dy, dz), (rx * 1.4, 0.12, 0.09), (0.3, 0, 0), (0, 0), {'fold_back': 0.6, 'body': 0.4}, taper_top=0.72)

    # Articulated pale damp neck stalk curving up & forward toward external light
    sb.add_limb_chain(
        [(0.0, -0.08, 0.68), (0.0, -0.20, 0.84), (0.0, -0.28, 1.02), (0.0, -0.34, 1.22)],
        [(0.13, 0.11), (0.10, 0.095), (0.09, 0.085), (0.11, 0.10)], (1, 0),
        [{'body': 0.5, 'stalk_01': 0.5}, {'stalk_01': 1.0}, {'stalk_01': 0.4, 'stalk_02': 0.6}, {'stalk_02': 0.5, 'dish_head': 0.5}],
        segs=10,
    )

    # TILTABLE SENSORY FIXATION DISH — wide matte-pale concave acoustic/optic crown (NOT a glowing ball!)
    sb.add_loft([
        {'pos': (0.0, -0.30, 1.24), 'rx': 0.13, 'ry': 0.13, 'w': {'dish_head': 1.0}},
        {'pos': (0.0, -0.40, 1.30), 'rx': 0.26, 'ry': 0.24, 'w': {'dish_head': 1.0}},
        {'pos': (0.0, -0.50, 1.36), 'rx': 0.30, 'ry': 0.26, 'w': {'dish_head': 1.0}},
        {'pos': (0.0, -0.46, 1.34), 'rx': 0.20, 'ry': 0.17, 'w': {'dish_head': 1.0}},
    ], (2, 0), segs=12)
    # Recessed dark pupil/aperture cavity inside the dish
    sb.add_box((0.0, -0.51, 1.34), (0.20, 0.08, 0.18), (0.45, 0, 0), (3, 0), {'dish_head': 1.0})
    # Articulated fleshy eyelid / shutter petals framing top & bottom of the dish
    sb.add_box((0.0, -0.49, 1.50), (0.34, 0.14, 0.08), (0.55, 0, 0), (0, 0), {'shut_top': 0.85, 'dish_head': 0.15}, taper_top=0.75)
    sb.add_box((0.0, -0.50, 1.18), (0.30, 0.14, 0.08), (0.35, 0, 0), (0, 0), {'shut_bot': 0.85, 'dish_head': 0.15}, taper_top=1.15)
    # Four slender sensory feeler flanges around the dish rim
    for sx, sz in [(-0.28, 1.38), (0.28, 1.38), (-0.22, 1.22), (0.22, 1.22)]:
        sb.add_spike((sx, -0.47, sz), (sx * 1.35, -0.58, sz + 0.05), 0.032, (0, 0), {'dish_head': 1.0})

    # 4 Non-human folded support limbs (high bent elbow-knees + hooked dark claws touching ground)
    limb_defs = [
        ("fl", (0.22, -0.08, 0.56), (0.46, -0.26, 0.64), (0.44, -0.35, 0.34), (0.40, -0.40, 0.07), 0.078),
        ("fr", (-0.22, -0.08, 0.56), (-0.48, -0.22, 0.62), (-0.46, -0.32, 0.34), (-0.42, -0.38, 0.07), 0.082),
        ("bl", (0.20, 0.24, 0.54), (0.38, 0.44, 0.46), (0.35, 0.40, 0.24), (0.30, 0.36, 0.07), 0.080),
        ("br", (-0.20, 0.24, 0.54), (-0.38, 0.44, 0.46), (-0.35, 0.40, 0.24), (-0.30, 0.36, 0.07), 0.080),
    ]
    for pref, p0, p1, p2, p3, rad in limb_defs:
        u, l = f"{pref}_u", f"{pref}_l"
        sb.add_limb_chain(
            [p0, p1, p2, p3],
            [rad, rad * 0.78, rad * 0.62, rad * 0.42], (0, 0),
            [{'body': 0.35, u: 0.65}, {u: 0.55, l: 0.45}, {l: 1.0}, {l: 1.0}],
            segs=8,
        )
        sb.add_box((p3[0], p3[1] - 0.03, 0.045), (0.11, 0.16, 0.08), (0, 0, 0), (1, 1), {l: 1.0}, taper_top=0.75)

    mesh_obj = sb.build_object([mat], smooth=False)
    bind_mesh_to_armature(mesh_obj, arm)

    # ---- 30-FPS Animations (Glowbub: eerie light fixation, independent stalk lock, light-failure panic) ----
    def anim_idle(t, f, pb):
        a = t * math.tau
        # Almost completely motionless fixation; tiny compulsive shutter & micro-stalk corrections
        tw = math.sin(a * 4.0) ** 5
        _loc(pb, "body", 0, 0, -0.01 * math.sin(a))
        _rot(pb, "stalk_02", -4 + 3 * tw, 2 * tw, 0)
        _rot(pb, "dish_head", -14 + 2 * math.sin(a), 3 * tw, 4 * tw)
        _rot(pb, "shut_top", 8 * abs(tw), 0, 0)
        _rot(pb, "shut_bot", -8 * abs(tw), 0, 0)

    def anim_idle_v1(t, f, pb):
        a = t * math.tau
        # Extended hypnotic observation: tiny shutter pulse, body slowly settles deeper
        _loc(pb, "body", 0, 0, -0.04 * math.sin(a * 0.5))
        _rot(pb, "dish_head", -18, 6 * math.sin(a), 0)
        _rot(pb, "shut_top", 14 * max(0.0, math.sin(a * 2)), 0, 0)

    def anim_walk(t, f, pb):
        a = t * math.tau
        s, c = math.sin(a), math.cos(a)
        # Body creeps forward/sideways while stalk counter-rotates to keep dish LOCKED on the light!
        _loc(pb, "body", 0.03 * s, 0, -0.03 + 0.025 * abs(c))
        _rot(pb, "body", 4, 8 * s, 0)
        _rot(pb, "stalk_01", -4, -8 * s, 0)
        _rot(pb, "dish_head", -14, 0, 0)
        _rot(pb, "fl_u", 20 * s, 0, 8 * c); _rot(pb, "fl_l", -18 * abs(s), 0, 0)
        _rot(pb, "fr_u", -20 * s, 0, -8 * c); _rot(pb, "fr_l", -18 * abs(c), 0, 0)
        _rot(pb, "bl_u", -18 * s, 0, 0); _rot(pb, "br_u", 18 * s, 0, 0)

    def anim_run(t, f, pb):
        a = t * math.tau
        s, c = math.sin(a), math.cos(a)
        _loc(pb, "body", 0, -0.06, -0.08 + 0.06 * abs(c))
        _rot(pb, "body", 14, 0, 6 * s)
        _rot(pb, "stalk_01", 10, 0, 0)
        _rot(pb, "dish_head", -22, 0, 0)
        _rot(pb, "fl_u", 38 * s, 0, 14); _rot(pb, "fr_u", -38 * s, 0, -14)
        _rot(pb, "bl_u", -34 * s, 0, 0); _rot(pb, "br_u", 34 * s, 0, 0)

    def anim_notice(t, f, pb):
        k = min(1.0, t / 0.35)
        _loc(pb, "body", 0, 0, -0.06 * k)
        _rot(pb, "stalk_01", -12 * k, 16 * k, 0)
        _rot(pb, "dish_head", -20 * k, 12 * k, 0)
        _rot(pb, "shut_top", -18 * k, 0, 0); _rot(pb, "shut_bot", 18 * k, 0, 0)

    def anim_attack(t, f, pb):
        if t < 0.28:
            k = t / 0.28
            _loc(pb, "body", 0, 0.14 * k, -0.14 * k)
            _rot(pb, "stalk_01", -24 * k, 0, 0)
            _rot(pb, "fl_u", -26 * k, 0, 22 * k); _rot(pb, "fr_u", -26 * k, 0, -22 * k)
        elif t < 0.56:
            k = (t - 0.28) / 0.28
            _loc(pb, "body", 0, 0.14 - 0.42 * k, -0.14 + 0.16 * math.sin(k * math.pi))
            _rot(pb, "stalk_01", -24 + 54 * k, 0, 0)
            _rot(pb, "dish_head", 18 * k, 0, 0)
            _rot(pb, "fl_u", -26 + 72 * k, 0, 22 - 34 * k); _rot(pb, "fr_u", -26 + 72 * k, 0, -22 + 34 * k)
        else:
            k = (t - 0.56) / 0.44
            _loc(pb, "body", 0, -0.28 * (1 - k), 0)
            _rot(pb, "stalk_01", 30 * (1 - k), 0, 0)
            _rot(pb, "fl_u", 46 * (1 - k), 0, -12 * (1 - k)); _rot(pb, "fr_u", 46 * (1 - k), 0, 12 * (1 - k))

    def anim_recovery(t, f, pb):
        k = 1.0 - t
        _rot(pb, "stalk_01", 16 * k, 0, 0)
        _rot(pb, "dish_head", -14, 0, 0)

    def anim_hit(t, f, pb):
        k = math.sin(t * math.pi)
        _loc(pb, "body", 0, 0.12 * k, -0.06 * k)
        _rot(pb, "stalk_01", -26 * k, 18 * k, 0)

    def anim_feed(t, f, pb):
        # Quick downward jab interrupted by snapping dish back up toward light!
        if t < 0.55:
            k = math.sin((t / 0.55) * math.pi)
            _loc(pb, "body", 0, -0.06 * k, -0.14 * k)
            _rot(pb, "stalk_01", 42 * k, 0, 0)
            _rot(pb, "dish_head", 28 * k, 0, 0)
        else:
            k = (t - 0.55) / 0.45
            _rot(pb, "stalk_01", -10 * math.sin(k * math.pi), 0, 0)
            _rot(pb, "dish_head", -24 * math.sin(k * math.pi), 0, 0)

    def anim_rest(t, f, pb):
        a = t * math.tau
        _loc(pb, "body", 0, 0, -0.22)
        _rot(pb, "fl_u", -30, 0, 26); _rot(pb, "fr_u", -30, 0, -26)
        _rot(pb, "stalk_01", 12, 0, 0)
        _rot(pb, "dish_head", -22 + 2 * math.sin(a), 0, 0)

    def anim_special(t, f, pb):
        # Light Failure: freezes -> shutters snap wide -> stalk sweeps erratically left/right/up -> recoils to relocate
        if t < 0.25:
            _rot(pb, "dish_head", -16, 0, 0)
            _rot(pb, "shut_top", -24, 0, 0); _rot(pb, "shut_bot", 24, 0, 0)
        elif t < 0.75:
            u = (t - 0.25) / 0.50
            sw = math.sin(u * math.tau * 2.0)
            _loc(pb, "body", 0.04 * sw, 0, -0.06)
            _rot(pb, "stalk_01", -12 + 18 * abs(sw), 36 * sw, 0)
            _rot(pb, "dish_head", -20, 32 * sw, 20 * sw)
        else:
            u = (t - 0.75) / 0.25
            _loc(pb, "body", 0, -0.12 * u, -0.12 * u)
            _rot(pb, "body", 16 * u, 0, 0)
            _rot(pb, "stalk_01", 20 * u, 0, 0)

    for aname, flen, fn, lp in [
        ("idle", 48, anim_idle, True),
        ("idle_variant_01", 60, anim_idle_v1, True),
        ("walk", 28, anim_walk, True),
        ("run", 20, anim_run, True),
        ("notice", 18, anim_notice, False),
        ("attack_primary", 22, anim_attack, False),
        ("attack_recovery", 16, anim_recovery, False),
        ("hit_front", 12, anim_hit, False),
        ("feed", 42, anim_feed, True),
        ("rest", 48, anim_rest, True),
        ("special", 44, anim_special, False),
    ]:
        create_action(arm, aname, flen, fn, loop=lp)
    arm.animation_data.action = bpy.data.actions["idle"]

    cam, target_z = setup_iso_camera(scene, cell_w=96, cell_h=96, bottom_pad_px=10, render_scale=2)
    aim_iso_camera(cam, 45.0, target_z)

    bp = ENEMIES_DIR / "blender_source/husks/husk_glowbub.blend"
    bp.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(bp))
    export_creature_glb(arm, ENEMIES_DIR / "models_glb/husks/husk_glowbub.glb")

    render_presentation_shots(scene, arm, cam, target_z, c_cyg, c_stu, RAW_DIR / "present", "husk_glowbub", pres_scale=1.15)
    set_light_mode(scene, c_cyg, c_stu, "cygnus")
    render_8dir_action(scene, arm, cam, target_z, "idle", [1, 9, 17, 25, 33, 41], RAW_DIR / "husk_glowbub/idle")
    render_8dir_action(scene, arm, cam, target_z, "walk", [1, 6, 11, 16, 21, 26], RAW_DIR / "husk_glowbub/walk")
    render_8dir_action(scene, arm, cam, target_z, "attack_primary", [1, 5, 9, 13, 17, 21], RAW_DIR / "husk_glowbub/attack_primary")
    render_8dir_action(scene, arm, cam, target_z, "special", [1, 9, 17, 25, 33, 41], RAW_DIR / "husk_glowbub/special")
    print("Built husk_glowbub OK.")


# ==============================================================================
# 2. WHITE — SENSORY OVERLOAD (Shock-white hair, calcified blade-fingers, leaper)
# ==============================================================================
def build_white():
    scene = reset_scene()
    c_cyg, c_stu = setup_cygnus_lights(scene)
    set_light_mode(scene, c_cyg, c_stu, "cygnus")
    mat = make_atlas_material("White_AtlasMat", TEX_DIR / "husk_white_atlas.png", roughness=0.92, specular=0.05)

    # Custom crouched angular spring-leaper rig: hyper-long forelimbs with calcified ground-sensing blade-fingers
    bones = [
        ("root",     None,       (0.0, 0.0, 0.0),      (0.0, 0.0, 0.22)),
        ("pelvis",   "root",     (0.0, 0.26, 0.66),    (0.0, 0.16, 0.80)),
        ("spine_01", "pelvis",   (0.0, 0.16, 0.80),    (0.0, -0.04, 1.00)),
        ("spine_02", "spine_01", (0.0, -0.04, 1.00),   (0.0, -0.24, 1.18)),
        ("neck",     "spine_02", (0.0, -0.24, 1.18),   (0.0, -0.36, 1.24)),
        ("head",     "neck",     (0.0, -0.36, 1.24),   (0.0, -0.46, 1.44)),
        ("hair_L",   "head",     (0.11, -0.34, 1.38),  (0.24, -0.10, 0.92)),
        ("hair_C",   "head",     (0.00, -0.30, 1.40),  (0.00, 0.08, 1.02)),
        ("hair_R",   "head",     (-0.11, -0.34, 1.38), (-0.24, -0.10, 0.92)),
        # Hyper-elongated angular forelimbs reaching the ground!
        ("clav_L",   "spine_02", (0.06, -0.20, 1.16),  (0.24, -0.24, 1.18)),
        ("uarm_L",   "clav_L",   (0.24, -0.24, 1.18),  (0.36, -0.18, 0.72)),
        ("farm_L",   "uarm_L",   (0.36, -0.18, 0.72),  (0.30, -0.44, 0.24)),
        ("hand_L",   "farm_L",   (0.30, -0.44, 0.24),  (0.32, -0.60, 0.05)),
        ("clav_R",   "spine_02", (-0.06, -0.20, 1.16), (-0.24, -0.24, 1.18)),
        ("uarm_R",   "clav_R",   (-0.24, -0.24, 1.18), (-0.36, -0.18, 0.72)),
        ("farm_R",   "uarm_R",   (-0.36, -0.18, 0.72), (-0.30, -0.44, 0.24)),
        ("hand_R",   "farm_R",   (-0.30, -0.44, 0.24), (-0.32, -0.60, 0.05)),
        # Coiled reverse-cant spring hind legs for explosive leaps!
        ("thigh_L",  "pelvis",   (0.16, 0.26, 0.66),   (0.22, 0.04, 0.44)),
        ("shin_L",   "thigh_L",  (0.22, 0.04, 0.44),   (0.20, 0.34, 0.14)),
        ("foot_L",   "shin_L",   (0.20, 0.34, 0.14),   (0.20, 0.14, 0.04)),
        ("thigh_R",  "pelvis",   (-0.16, 0.26, 0.66),  (-0.22, 0.04, 0.44)),
        ("shin_R",   "thigh_R",  (-0.22, 0.04, 0.44),  (-0.20, 0.34, 0.14)),
        ("foot_R",   "shin_R",   (-0.20, 0.34, 0.14),  (-0.20, 0.14, 0.04)),
    ]
    arm = build_armature("White", bones)

    sb = SculptBuilder("White")
    # Swatches: (0,0) cold ashen-slate skin (NOT Ghuul pure white!), (1,0) shock-white hair,
    #           (2,0) calcified ivory blade-fingers, (3,0) tattered rag shroud, (0,1) taut tendons, (1,1) dark sockets

    # Gaunt angular hunched torso + torn trailing shroud
    sb.add_loft([
        {'pos': (0.0, 0.28, 0.62),  'rx': 0.16, 'ry': 0.13, 'w': {'pelvis': 1.0}},
        {'pos': (0.0, 0.14, 0.80),  'rx': 0.14, 'ry': 0.11, 'w': {'pelvis': 0.4, 'spine_01': 0.6}},
        {'pos': (0.0, -0.04, 0.98), 'rx': 0.17, 'ry': 0.13, 'w': {'spine_01': 0.5, 'spine_02': 0.5}},
        {'pos': (0.0, -0.22, 1.16), 'rx': 0.21, 'ry': 0.14, 'w': {'spine_02': 1.0}},
    ], (0, 0), segs=10)
    # Tattered rag wrap around waist/ribs
    sb.add_loft([
        {'pos': (0.0, 0.32, 0.46), 'rx': 0.20, 'ry': 0.15, 'w': {'pelvis': 0.85, 'thigh_L': 0.08, 'thigh_R': 0.07}},
        {'pos': (0.0, 0.22, 0.72), 'rx': 0.18, 'ry': 0.14, 'w': {'pelvis': 0.7, 'spine_01': 0.3}},
        {'pos': (0.0, 0.02, 0.94), 'rx': 0.18, 'ry': 0.14, 'w': {'spine_01': 0.7, 'spine_02': 0.3}},
    ], (3, 0), segs=10)

    # Angled sensory neck & narrow head
    sb.add_limb_chain(
        [(0.0, -0.22, 1.16), (0.0, -0.32, 1.22), (0.0, -0.40, 1.28)],
        [0.068, 0.056, 0.060], (0, 0),
        [{'spine_02': 0.4, 'neck': 0.6}, {'neck': 0.8, 'head': 0.2}, {'neck': 0.2, 'head': 0.8}],
        segs=8,
    )
    sb.add_loft([
        {'pos': (0.0, -0.40, 1.24), 'rx': 0.082, 'ry': 0.092, 'w': {'head': 1.0}},
        {'pos': (0.0, -0.44, 1.34), 'rx': 0.106, 'ry': 0.118, 'w': {'head': 1.0}},
        {'pos': (0.0, -0.43, 1.43), 'rx': 0.108, 'ry': 0.118, 'w': {'head': 1.0}},
        {'pos': (0.0, -0.40, 1.49), 'rx': 0.078, 'ry': 0.088, 'w': {'head': 1.0}},
    ], (0, 0), segs=10)
    sb.add_box((-0.038, -0.55, 1.35), (0.032, 0.02, 0.026), (0, 0, 0.1), (1, 1), {'head': 1.0})
    sb.add_box((0.038, -0.55, 1.35),  (0.032, 0.02, 0.026), (0, 0, -0.1), (1, 1), {'head': 1.0})

    # STREAMING SHOCK-WHITE HAIR (species-defining contrast against cold dark ashen skin!)
    sb.add_loft([
        {'pos': (0.0, -0.40, 1.36), 'rx': 0.125, 'ry': 0.125, 'w': {'head': 1.0}},
        {'pos': (0.0, -0.41, 1.46), 'rx': 0.132, 'ry': 0.134, 'w': {'head': 1.0}},
        {'pos': (0.0, -0.39, 1.52), 'rx': 0.098, 'ry': 0.102, 'w': {'head': 1.0}},
    ], (1, 0), segs=12)
    sb.add_limb_chain(
        [(0.10, -0.36, 1.42), (0.18, -0.24, 1.24), (0.24, -0.10, 1.04), (0.26, 0.02, 0.84)],
        [(0.065, 0.048), (0.060, 0.044), (0.048, 0.034), (0.020, 0.016)], (1, 0),
        [{'head': 0.6, 'hair_L': 0.4}, {'hair_L': 1.0}, {'hair_L': 1.0}, {'hair_L': 1.0}], segs=6,
    )
    sb.add_limb_chain(
        [(-0.10, -0.36, 1.42), (-0.18, -0.24, 1.24), (-0.24, -0.10, 1.04), (-0.26, 0.02, 0.84)],
        [(0.065, 0.048), (0.060, 0.044), (0.048, 0.034), (0.020, 0.016)], (1, 0),
        [{'head': 0.6, 'hair_R': 0.4}, {'hair_R': 1.0}, {'hair_R': 1.0}, {'hair_R': 1.0}], segs=6,
    )
    sb.add_limb_chain(
        [(0.0, -0.32, 1.44), (0.0, -0.14, 1.32), (0.0, 0.08, 1.16), (0.0, 0.24, 0.96)],
        [(0.10, 0.055), (0.095, 0.050), (0.075, 0.038), (0.032, 0.020)], (1, 0),
        [{'head': 0.6, 'hair_C': 0.4}, {'hair_C': 1.0}, {'hair_C': 1.0}, {'hair_C': 1.0}], segs=6,
    )

    # HYPER-ELONGATED ANGULAR FORELIMBS + MASSIVE CALCIFIED IVORY BLADE-FINGERS touching the ground!
    for side, sgn in (("L", 1), ("R", -1)):
        sb.add_limb_chain(
            [(0.20 * sgn, -0.22, 1.17), (0.31 * sgn, -0.20, 0.94), (0.36 * sgn, -0.18, 0.72),
             (0.33 * sgn, -0.31, 0.48), (0.30 * sgn, -0.44, 0.24)],
            [0.068, 0.055, 0.052, 0.048, 0.044], (0, 0),
            [{f'clav_{side}': 0.6, f'uarm_{side}': 0.4}, {f'uarm_{side}': 1.0},
             {f'uarm_{side}': 0.5, f'farm_{side}': 0.5}, {f'farm_{side}': 1.0},
             {f'farm_{side}': 0.4, f'hand_{side}': 0.6}],
            segs=8,
        )
        # Taut dark crimson wrist tendons + hardened palm
        sb.add_box((0.31 * sgn, -0.49, 0.17), (0.085, 0.11, 0.09), (0.6, 0, -0.15 * sgn), (0, 1), {f'hand_{side}': 1.0})
        # 4 Long, sharp, splayed CALCIFIED IVORY BLADE-FINGERS pressed to the floor!
        for fi, (ox, oy) in enumerate([(-0.045, -0.02), (-0.015, -0.05), (0.018, -0.05), (0.048, -0.01)]):
            base = (0.31 * sgn + ox, -0.52 + oy, 0.14)
            tip = (0.32 * sgn + ox * 2.2, -0.72 + oy * 1.4, 0.02)
            sb.add_spike(base, tip, 0.022, (2, 0), {f'hand_{side}': 1.0}, segs=5)

    # Coiled angular spring hind legs
    for side, sgn in (("L", 1), ("R", -1)):
        sb.add_limb_chain(
            [(0.16 * sgn, 0.26, 0.66), (0.20 * sgn, 0.14, 0.54), (0.22 * sgn, 0.04, 0.44),
             (0.21 * sgn, 0.20, 0.28), (0.20 * sgn, 0.34, 0.14)],
            [0.092, 0.080, 0.068, 0.056, 0.046], (0, 0),
            [{f'pelvis': 0.35, f'thigh_{side}': 0.65}, {f'thigh_{side}': 1.0},
             {f'thigh_{side}': 0.5, f'shin_{side}': 0.5}, {f'shin_{side}': 1.0},
             {f'shin_{side}': 0.6, f'foot_{side}': 0.4}],
            segs=8,
        )
        sb.add_box((0.20 * sgn, 0.22, 0.055), (0.10, 0.24, 0.09), (0, 0, 0), (2, 0), {f'foot_{side}': 1.0}, taper_top=0.78)

    mesh_obj = sb.build_object([mat], smooth=False)
    bind_mesh_to_armature(mesh_obj, arm)

    # ---- 30-FPS Animations (White: ground vibration sensing, coiled leaps, calcified blade-finger strikes) ----
    def anim_idle(t, f, pb):
        a = t * math.tau
        # Ground listening: calcified fingers remain planted on floor; head angles subtly toward vibration
        _loc(pb, "pelvis", 0, 0, -0.02 * math.sin(a))
        _rot(pb, "spine_02", 4 + 3 * math.sin(a), 0, 0)
        _rot(pb, "head", 8, 12 * math.sin(a * 0.5), 8 * math.cos(a))
        _rot(pb, "hand_L", 4 * math.sin(a * 3), 0, 0)
        _rot(pb, "hand_R", -4 * math.sin(a * 3), 0, 0)
        _rot(pb, "hair_C", 5 * math.sin(a), 0, 0)

    def anim_idle_v1(t, f, pb):
        # Vibration detected: abrupt freeze -> head locks -> hind legs coil to jump!
        k = min(1.0, t / 0.25)
        _loc(pb, "pelvis", 0, 0.06 * k, -0.14 * k)
        _rot(pb, "spine_01", 12 * k, 0, 0)
        _rot(pb, "head", -16 * k, 18 * k, -10 * k)
        _rot(pb, "thigh_L", -24 * k, 0, 0); _rot(pb, "thigh_R", -24 * k, 0, 0)

    def anim_walk(t, f, pb):
        a = t * math.tau
        s, c = math.sin(a), math.cos(a)
        _loc(pb, "pelvis", 0.03 * s, 0, -0.04 + 0.03 * abs(c))
        _rot(pb, "spine_01", 6, -8 * s, 0)
        _rot(pb, "head", 4, 10 * s, 0)
        _rot(pb, "uarm_L", 24 * s, 0, 6); _rot(pb, "uarm_R", -24 * s, 0, -6)
        _rot(pb, "thigh_L", -24 * s, 0, 0); _rot(pb, "thigh_R", 24 * s, 0, 0)

    def anim_run(t, f, pb):
        # Bounding spring leap cycle!
        a = t * math.tau
        if t < 0.30:
            k = t / 0.30
            _loc(pb, "pelvis", 0, 0.12 * k, -0.22 * k)
            _rot(pb, "spine_01", 24 * k, 0, 0)
            _rot(pb, "thigh_L", -36 * k, 0, 0); _rot(pb, "thigh_R", -36 * k, 0, 0)
        elif t < 0.72:
            u = (t - 0.30) / 0.42
            arc = math.sin(u * math.pi)
            _loc(pb, "pelvis", 0, 0.10 - 0.28 * u, -0.20 + 0.50 * arc)
            _rot(pb, "spine_01", -14 * arc, 0, 0)
            _rot(pb, "uarm_L", -48 * arc, 0, -14 * arc); _rot(pb, "uarm_R", -48 * arc, 0, 14 * arc)
            _rot(pb, "thigh_L", 34 * arc, 0, 0); _rot(pb, "thigh_R", 34 * arc, 0, 0)
            _rot(pb, "hair_C", -28 * arc, 0, 0)
        else:
            u = (t - 0.72) / 0.28
            _loc(pb, "pelvis", 0, -0.18 * (1 - u), -0.14 * math.sin(u * math.pi))

    def anim_investigate(t, f, pb):
        a = t * math.tau
        _loc(pb, "pelvis", 0, -0.04, -0.18)
        _rot(pb, "spine_02", 18, 0, 0)
        _rot(pb, "head", 14, 16 * math.sin(a), 0)

    def anim_attack(t, f, pb):
        # Vibration Pounce: deep coil -> airborne lunge -> calcified blade-claw strike -> sensory landing!
        if t < 0.28:
            k = t / 0.28
            _loc(pb, "pelvis", 0, 0.14 * k, -0.22 * k)
            _rot(pb, "spine_01", 24 * k, 0, 0)
            _rot(pb, "thigh_L", -38 * k, 0, 0); _rot(pb, "thigh_R", -38 * k, 0, 0)
        elif t < 0.62:
            u = (t - 0.28) / 0.34
            arc = math.sin(u * math.pi)
            _loc(pb, "pelvis", 0, 0.14 - 0.36 * u, -0.22 + 0.52 * arc)
            _rot(pb, "spine_02", -18 * arc, 0, 0)
            _rot(pb, "uarm_L", -72 * u, 0, -16 * u); _rot(pb, "uarm_R", -72 * u, 0, 16 * u)
            _rot(pb, "hand_L", -32 * u, 0, 0); _rot(pb, "hand_R", -32 * u, 0, 0)
            _rot(pb, "hair_C", -34 * arc, 0, 0)
        else:
            u = (t - 0.62) / 0.38
            _loc(pb, "pelvis", 0, -0.22 * (1 - u), -0.14 * (1 - u))
            _rot(pb, "uarm_L", -72 * (1 - u), 0, 0); _rot(pb, "uarm_R", -72 * (1 - u), 0, 0)

    def anim_claw_strike(t, f, pb):
        k = math.sin(t * math.pi)
        _rot(pb, "spine_02", 12 * k, 32 * k, 0)
        _rot(pb, "uarm_R", -82 * k, 0, 24 * k)
        _rot(pb, "farm_R", -28 * k, 0, 0)

    def anim_recovery(t, f, pb):
        k = 1.0 - t
        _loc(pb, "pelvis", 0, 0, -0.10 * k)
        _rot(pb, "spine_02", 14 * k, 0, 0)

    def anim_hit(t, f, pb):
        k = math.sin(t * math.pi)
        _loc(pb, "pelvis", 0, 0.14 * k, 0.08 * k)
        _rot(pb, "uarm_L", -20 * k, 0, 32 * k); _rot(pb, "uarm_R", -20 * k, 0, -32 * k)

    def anim_feed(t, f, pb):
        a = t * math.tau
        _loc(pb, "pelvis", 0, -0.06, -0.22)
        _rot(pb, "spine_02", 26 + 8 * math.sin(a * 2), 0, 0)
        _rot(pb, "head", 22 + 12 * math.sin(a * 2), 0, 0)
        _rot(pb, "uarm_L", -14, 0, -18); _rot(pb, "uarm_R", -14, 0, 18)

    def anim_rest(t, f, pb):
        a = t * math.tau
        _loc(pb, "pelvis", 0, 0.08, -0.28)
        _rot(pb, "spine_01", 16 + 2 * math.sin(a), 0, 0)
        _rot(pb, "head", 14, 0, 0)

    def anim_special(t, f, pb):
        # Ground detection: taps calcified fingers -> snaps 40 deg toward distant vibration!
        if t < 0.45:
            a = (t / 0.45) * math.tau * 2
            _loc(pb, "pelvis", 0, 0, -0.14)
            _rot(pb, "hand_L", 12 * math.sin(a), 0, 0); _rot(pb, "hand_R", -12 * math.sin(a), 0, 0)
        else:
            k = min(1.0, (t - 0.45) / 0.15)
            _loc(pb, "pelvis", 0, 0, -0.18 * k)
            _rot(pb, "spine_02", -10 * k, 34 * k, 0)
            _rot(pb, "head", -14 * k, 32 * k, -14 * k)
            _rot(pb, "hair_C", 0, -24 * k, 0)

    for aname, flen, fn, lp in [
        ("idle", 48, anim_idle, True),
        ("idle_variant_01", 40, anim_idle_v1, False),
        ("walk", 28, anim_walk, True),
        ("run", 24, anim_run, True),
        ("investigate", 36, anim_investigate, True),
        ("attack_primary", 24, anim_attack, False),
        ("attack_secondary", 18, anim_claw_strike, False),
        ("attack_recovery", 14, anim_recovery, False),
        ("hit_front", 12, anim_hit, False),
        ("feed", 40, anim_feed, True),
        ("rest", 48, anim_rest, True),
        ("special", 38, anim_special, False),
    ]:
        create_action(arm, aname, flen, fn, loop=lp)
    arm.animation_data.action = bpy.data.actions["idle"]

    cam, target_z = setup_iso_camera(scene, cell_w=112, cell_h=112, bottom_pad_px=16, render_scale=2)
    aim_iso_camera(cam, 45.0, target_z)

    bp = ENEMIES_DIR / "blender_source/husks/husk_white.blend"
    bp.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(bp))
    export_creature_glb(arm, ENEMIES_DIR / "models_glb/husks/husk_white.glb")

    render_presentation_shots(scene, arm, cam, target_z, c_cyg, c_stu, RAW_DIR / "present", "husk_white", pres_scale=1.18)
    set_light_mode(scene, c_cyg, c_stu, "cygnus")
    render_8dir_action(scene, arm, cam, target_z, "idle", [1, 9, 17, 25, 33, 41], RAW_DIR / "husk_white/idle")
    render_8dir_action(scene, arm, cam, target_z, "run", [1, 5, 9, 13, 17, 21], RAW_DIR / "husk_white/run")
    render_8dir_action(scene, arm, cam, target_z, "attack_primary", [1, 5, 9, 13, 17, 21], RAW_DIR / "husk_white/attack_primary")
    render_8dir_action(scene, arm, cam, target_z, "special", [1, 8, 15, 22, 29, 36], RAW_DIR / "husk_white/special")
    print("Built husk_white OK.")


# ==============================================================================
# 3. OLDBONES — STRUCTURAL REJECTION (Massive reinforced skull + extruded bone spine)
# ==============================================================================
def build_oldbones():
    scene = reset_scene()
    c_cyg, c_stu = setup_cygnus_lights(scene)
    set_light_mode(scene, c_cyg, c_stu, "cygnus")
    mat = make_atlas_material("Oldbones_AtlasMat", TEX_DIR / "husk_oldbones_atlas.png", roughness=0.93, specular=0.06)

    # Custom structural rig: oversized heavy armored cranium + 4-bone articulated extruded spinal lance!
    bones = [
        ("root",       None,         (0.0, 0.0, 0.0),      (0.0, 0.0, 0.25)),
        ("pelvis",     "root",       (0.0, 0.14, 0.78),    (0.0, 0.10, 0.94)),
        ("spine_01",   "pelvis",     (0.0, 0.10, 0.94),    (0.0, 0.00, 1.16)),
        ("spine_02",   "spine_01",   (0.0, 0.00, 1.16),    (0.0, -0.14, 1.38)),
        ("neck_thick", "spine_02",   (0.0, -0.14, 1.38),   (0.0, -0.28, 1.46)),
        ("head_heavy", "neck_thick", (0.0, -0.28, 1.46),   (0.0, -0.44, 1.72)),
        # EXTRUDED ARTICULATED HARDENED SPINAL COLUMN (bursts out of upper back & arches forward!)
        ("ext_sp_01",  "spine_02",   (0.0, 0.06, 1.24),    (0.0, 0.28, 1.48)),
        ("ext_sp_02",  "ext_sp_01",  (0.0, 0.28, 1.48),    (0.0, 0.26, 1.78)),
        ("ext_sp_03",  "ext_sp_02",  (0.0, 0.26, 1.78),    (0.0, 0.02, 2.00)),
        ("ext_sp_tip", "ext_sp_03",  (0.0, 0.02, 2.00),    (0.0, -0.28, 2.06)),
        # Gnarled asymmetrical elder arms bracing heavy weight
        ("clav_L",     "spine_02",   (0.06, -0.10, 1.34),  (0.26, -0.12, 1.32)),
        ("uarm_L",     "clav_L",     (0.26, -0.12, 1.32),  (0.32, -0.16, 0.98)),
        ("farm_L",     "uarm_L",     (0.32, -0.16, 0.98),  (0.28, -0.26, 0.66)),
        ("clav_R",     "spine_02",   (-0.06, -0.10, 1.32), (-0.26, -0.14, 1.26)),
        ("uarm_R",     "clav_R",     (-0.26, -0.14, 1.26), (-0.34, -0.18, 0.92)),
        ("farm_R",     "uarm_R",     (-0.34, -0.18, 0.92), (-0.28, -0.28, 0.60)),
        # Braced thick resistant legs
        ("thigh_L",    "pelvis",     (0.16, 0.14, 0.78),   (0.18, 0.04, 0.42)),
        ("shin_L",     "thigh_L",    (0.18, 0.04, 0.42),   (0.18, 0.10, 0.09)),
        ("foot_L",     "shin_L",     (0.18, 0.10, 0.09),   (0.18, -0.08, 0.04)),
        ("thigh_R",    "pelvis",     (-0.16, 0.14, 0.78),  (-0.18, 0.04, 0.42)),
        ("shin_R",     "thigh_R",    (-0.18, 0.04, 0.42),  (-0.18, 0.10, 0.09)),
        ("foot_R",     "shin_R",     (-0.18, 0.10, 0.09),  (-0.18, -0.08, 0.04)),
    ]
    arm = build_armature("Oldbones", bones)

    sb = SculptBuilder("Oldbones")
    # Swatches: (0,0) reinforced dense cranial flesh, (1,0) hardened ivory spine/lance,
    #           (2,0) ruptured back seam tissue, (3,0) weathered torn coat, (0,1) gnarled limbs, (1,1) heavy feet

    # Bent hunched torso in weathered torn elder coat
    sb.add_loft([
        {'pos': (0.0, 0.16, 0.68),  'rx': 0.24, 'ry': 0.18, 'w': {'pelvis': 1.0}},
        {'pos': (0.0, 0.10, 0.92),  'rx': 0.23, 'ry': 0.18, 'w': {'pelvis': 0.5, 'spine_01': 0.5}},
        {'pos': (0.0, 0.00, 1.16),  'rx': 0.26, 'ry': 0.21, 'w': {'spine_01': 0.5, 'spine_02': 0.5}},
        {'pos': (0.0, -0.14, 1.38), 'rx': 0.28, 'ry': 0.22, 'w': {'spine_02': 1.0}},
    ], (3, 0), segs=12)
    # Ruptured dark organic back seam where the spinal column tore out!
    sb.add_loft([
        {'pos': (0.0, 0.18, 1.08), 'rx': 0.12, 'ry': 0.08, 'w': {'spine_01': 0.7, 'spine_02': 0.3}},
        {'pos': (0.0, 0.16, 1.30), 'rx': 0.15, 'ry': 0.10, 'w': {'spine_02': 0.6, 'ext_sp_01': 0.4}},
        {'pos': (0.0, 0.06, 1.46), 'rx': 0.12, 'ry': 0.08, 'w': {'spine_02': 0.7, 'neck_thick': 0.3}},
    ], (2, 0), segs=10)

    # MASSIVE REINFORCED DOMED HEAD (visually dominant, layered protective flesh & hardened cranial plates!)
    sb.add_limb_chain(
        [(0.0, -0.14, 1.38), (0.0, -0.26, 1.46)],
        [(0.16, 0.15), (0.18, 0.16)], (0, 0),
        [{'spine_02': 0.4, 'neck_thick': 0.6}, {'neck_thick': 0.6, 'head_heavy': 0.4}], segs=10,
    )
    sb.add_loft([
        {'pos': (0.0, -0.28, 1.40), 'rx': 0.22, 'ry': 0.22, 'w': {'head_heavy': 0.8, 'neck_thick': 0.2}},
        {'pos': (0.0, -0.38, 1.56), 'rx': 0.28, 'ry': 0.29, 'w': {'head_heavy': 1.0}},
        {'pos': (0.0, -0.38, 1.72), 'rx': 0.27, 'ry': 0.28, 'w': {'head_heavy': 1.0}},
        {'pos': (0.0, -0.34, 1.84), 'rx': 0.19, 'ry': 0.20, 'w': {'head_heavy': 1.0}},
    ], (0, 0), segs=12)
    # Thick calcified bone-plate ridges embedded smoothly over the reinforced skull dome!
    sb.add_loft([
        {'pos': (0.0, -0.52, 1.58), 'rx': 0.16, 'ry': 0.08, 'w': {'head_heavy': 1.0}},
        {'pos': (0.0, -0.49, 1.72), 'rx': 0.15, 'ry': 0.09, 'w': {'head_heavy': 1.0}},
        {'pos': (0.0, -0.36, 1.84), 'rx': 0.11, 'ry': 0.07, 'w': {'head_heavy': 1.0}},
        {'pos': (0.0, -0.24, 1.80), 'rx': 0.07, 'ry': 0.05, 'w': {'head_heavy': 1.0}},
    ], (1, 0), segs=8)

    # EXTRUDED ARTICULATED HARDENED IVORY SPINAL COLUMN — real anatomical bone-lance curving up & forward!
    sb.add_loft([
        {'pos': (0.0, 0.08, 1.24),  'rx': 0.10, 'ry': 0.09, 'w': {'spine_02': 0.4, 'ext_sp_01': 0.6}},
        {'pos': (0.0, 0.24, 1.44),  'rx': 0.09, 'ry': 0.08, 'w': {'ext_sp_01': 1.0}},
        {'pos': (0.0, 0.28, 1.66),  'rx': 0.085,'ry': 0.08, 'w': {'ext_sp_01': 0.3, 'ext_sp_02': 0.7}},
        {'pos': (0.0, 0.20, 1.88),  'rx': 0.075,'ry': 0.07, 'w': {'ext_sp_02': 0.4, 'ext_sp_03': 0.6}},
        {'pos': (0.0, -0.02, 2.02), 'rx': 0.060,'ry': 0.055,'w': {'ext_sp_03': 0.5, 'ext_sp_tip': 0.5}},
        {'pos': (0.0, -0.30, 2.06), 'rx': 0.014,'ry': 0.014,'w': {'ext_sp_tip': 1.0}},
    ], (1, 0), segs=8)
    # Protruding jagged vertebra fins along the extruded spine arch!
    vertebrae = [
        ((0.0, 0.24, 1.44), (0.0, 0.42, 1.48), 0.042, {'ext_sp_01': 1.0}),
        ((0.0, 0.28, 1.64), (0.0, 0.48, 1.72), 0.044, {'ext_sp_02': 1.0}),
        ((0.0, 0.22, 1.84), (0.0, 0.38, 2.00), 0.040, {'ext_sp_03': 1.0}),
        ((0.0, 0.04, 2.00), (0.0, 0.10, 2.20), 0.036, {'ext_sp_03': 0.5, 'ext_sp_tip': 0.5}),
    ]
    for b, tip, r, w in vertebrae:
        sb.add_spike(b, tip, r, (1, 0), w, segs=5)
        # Side transverse rib-spurs
        for sgn in (-1, 1):
            sb.add_spike(b, (0.14 * sgn, b[1] + 0.06, b[2] + 0.04), r * 0.65, (1, 0), w, segs=4)

    # Gnarled weathered arms & braced thick legs
    for side, sgn, dz in (("L", 1, 0.0), ("R", -1, -0.05)):
        sb.add_limb_chain(
            [(0.22 * sgn, -0.12, 1.32 + dz), (0.30 * sgn, -0.14, 1.14 + dz), (0.33 * sgn, -0.17, 0.95 + dz), (0.28 * sgn, -0.26, 0.64 + dz)],
            [0.095, 0.082, 0.072, 0.062], (0, 1),
            [{f'clav_{side}': 0.6, f'uarm_{side}': 0.4}, {f'uarm_{side}': 1.0}, {f'uarm_{side}': 0.5, f'farm_{side}': 0.5}, {f'farm_{side}': 1.0}],
            segs=8,
        )
        sb.add_box((0.28 * sgn, -0.29, 0.58 + dz), (0.085, 0.10, 0.11), (0.2, 0, 0), (0, 1), {f'farm_{side}': 1.0})

    for side, sgn in (("L", 1), ("R", -1)):
        sb.add_limb_chain(
            [(0.16 * sgn, 0.14, 0.78), (0.18 * sgn, 0.08, 0.58), (0.18 * sgn, 0.04, 0.42), (0.18 * sgn, 0.08, 0.11)],
            [0.115, 0.102, 0.090, 0.080], (3, 0),
            [{f'pelvis': 0.35, f'thigh_{side}': 0.65}, {f'thigh_{side}': 1.0}, {f'thigh_{side}': 0.5, f'shin_{side}': 0.5}, {f'shin_{side}': 1.0}],
            segs=8,
        )
        sb.add_box((0.18 * sgn, 0.02, 0.06), (0.14, 0.26, 0.12), (0, 0, 0), (1, 1), {f'foot_{side}': 1.0}, taper_top=0.80)

    mesh_obj = sb.build_object([mat], smooth=False)
    bind_mesh_to_armature(mesh_obj, arm)

    # ---- 30-FPS Animations (Oldbones: unstoppable structural weight, spinal spear strike & skull ram) ----
    def anim_idle(t, f, pb):
        a = t * math.tau
        s = math.sin(a)
        _loc(pb, "pelvis", 0, 0, -0.02 * abs(s))
        _rot(pb, "spine_01", 3 + 3 * s, 0, 0)
        _rot(pb, "head_heavy", 4 * s, 6 * math.sin(a * 0.5), 0)
        _rot(pb, "ext_sp_01", 6 * s, 0, 0)
        _rot(pb, "ext_sp_02", 8 * math.sin(a - 0.5), 0, 0)
        _rot(pb, "ext_sp_03", 10 * math.sin(a - 1.0), 0, 0)

    def anim_idle_v1(t, f, pb):
        # Spine tension creak
        k = math.sin(t * math.pi)
        _rot(pb, "ext_sp_01", -12 * k, 0, 0)
        _rot(pb, "ext_sp_02", 18 * k, 0, 0)
        _rot(pb, "ext_sp_03", 22 * k, 0, 0)
        _rot(pb, "head_heavy", 10 * k, 0, 0)

    def anim_walk(t, f, pb):
        a = t * math.tau
        s, c = math.sin(a), math.cos(a)
        _loc(pb, "pelvis", 0.04 * s, 0, -0.04 + 0.03 * abs(c))
        _rot(pb, "spine_01", 5, -6 * s, 4 * c)
        _rot(pb, "head_heavy", 4, 8 * s, -4 * c)
        _rot(pb, "ext_sp_02", 8 * c, -8 * s, 0)
        _rot(pb, "thigh_L", 22 * s, 0, 0); _rot(pb, "shin_L", -max(0.0, -24 * c), 0, 0)
        _rot(pb, "thigh_R", -22 * s, 0, 0); _rot(pb, "shin_R", -max(0.0, 24 * c), 0, 0)
        _rot(pb, "uarm_L", -14 * s, 0, 6); _rot(pb, "uarm_R", 14 * s, 0, -6)

    def anim_run(t, f, pb):
        a = t * math.tau
        s, c = math.sin(a), math.cos(a)
        _loc(pb, "pelvis", 0, -0.05, -0.07 + 0.04 * abs(c))
        _rot(pb, "spine_01", 16, 0, 0)
        _rot(pb, "head_heavy", 10, 0, 0)
        _rot(pb, "ext_sp_02", 18, 0, 0)
        _rot(pb, "thigh_L", 30 * s, 0, 0); _rot(pb, "thigh_R", -30 * s, 0, 0)

    def anim_notice(t, f, pb):
        k1 = min(1.0, t / 0.45)
        k2 = min(1.0, max(0.0, (t - 0.25) / 0.50))
        _rot(pb, "head_heavy", -6 * k1, 22 * k1, 0)
        _rot(pb, "ext_sp_01", 0, 14 * k2, 0)
        _rot(pb, "ext_sp_02", 12 * k2, 16 * k2, 0)

    def anim_spinal_strike(t, f, pb):
        # Attack 1: Extruded hardened spine arches back, then WHIPS forward over the skull like a piercing lance!
        if t < 0.34:
            k = t / 0.34
            _loc(pb, "pelvis", 0, 0.10 * k, -0.08 * k)
            _rot(pb, "spine_01", -12 * k, 0, 0)
            _rot(pb, "ext_sp_01", -24 * k, 0, 0)
            _rot(pb, "ext_sp_02", -20 * k, 0, 0)
            _rot(pb, "ext_sp_03", -16 * k, 0, 0)
        elif t < 0.62:
            k = (t - 0.34) / 0.28
            _loc(pb, "pelvis", 0, 0.10 - 0.26 * k, -0.08)
            _rot(pb, "spine_01", -12 + 40 * k, 0, 0)
            _rot(pb, "ext_sp_01", -24 + 62 * k, 0, 0)
            _rot(pb, "ext_sp_02", -20 + 60 * k, 0, 0)
            _rot(pb, "ext_sp_03", -16 + 48 * k, 0, 0)
        else:
            k = (t - 0.62) / 0.38
            _loc(pb, "pelvis", 0, -0.16 * (1 - k), -0.08 * (1 - k))
            _rot(pb, "spine_01", 28 * (1 - k), 0, 0)
            _rot(pb, "ext_sp_01", 38 * (1 - k), 0, 0)
            _rot(pb, "ext_sp_02", 40 * (1 - k), 0, 0)
            _rot(pb, "ext_sp_03", 32 * (1 - k), 0, 0)

    def anim_head_ram(t, f, pb):
        # Attack 2: Reinforced skull drops low & slams forward!
        if t < 0.35:
            k = t / 0.35
            _loc(pb, "pelvis", 0, 0.12 * k, -0.10 * k)
            _rot(pb, "spine_01", -10 * k, 0, 0)
            _rot(pb, "head_heavy", -18 * k, 0, 0)
        elif t < 0.64:
            k = (t - 0.35) / 0.29
            _loc(pb, "pelvis", 0, 0.12 - 0.36 * k, -0.12 * k)
            _rot(pb, "spine_01", -10 + 46 * k, 0, 0)
            _rot(pb, "head_heavy", -18 + 38 * k, 0, 0)
        else:
            k = (t - 0.64) / 0.36
            _loc(pb, "pelvis", 0, -0.24 * (1 - k), -0.12 * (1 - k))
            _rot(pb, "spine_01", 36 * (1 - k), 0, 0)

    def anim_recovery(t, f, pb):
        k = 1.0 - t
        _rot(pb, "spine_01", 16 * k, 0, 0)
        _rot(pb, "ext_sp_02", 18 * k, 0, 0)

    def anim_hit(t, f, pb):
        # High structural resistance — minimal body shift, spine vibrates
        k = math.sin(t * math.pi)
        _loc(pb, "pelvis", 0, 0.04 * k, 0)
        _rot(pb, "head_heavy", -12 * k, 8 * k, 0)
        _rot(pb, "ext_sp_02", -18 * k, 0, 0)
        _rot(pb, "ext_sp_03", 22 * k, 0, 0)

    def anim_feed(t, f, pb):
        a = t * math.tau
        _loc(pb, "pelvis", 0, -0.06, -0.22)
        _rot(pb, "spine_01", 34 + 6 * math.sin(a), 0, 0)
        _rot(pb, "head_heavy", 24 + 8 * math.sin(a * 2), 0, 0)

    def anim_rest(t, f, pb):
        a = t * math.tau
        _loc(pb, "pelvis", 0, 0, -0.26)
        _rot(pb, "spine_01", 22 + 2 * math.sin(a), 0, 0)
        _rot(pb, "uarm_L", -26, 0, 8); _rot(pb, "uarm_R", -26, 0, -8)

    def anim_special(t, f, pb):
        # Structural Adjustment: spine shifts & locks into braced stance
        k = math.sin(t * math.pi)
        _loc(pb, "pelvis", 0, 0, -0.12 * k)
        _rot(pb, "ext_sp_01", 14 * k, 0, 12 * k)
        _rot(pb, "ext_sp_02", 22 * k, 0, -14 * k)
        _rot(pb, "ext_sp_03", 20 * k, 0, 10 * k)

    for aname, flen, fn, lp in [
        ("idle", 48, anim_idle, True),
        ("idle_variant_01", 40, anim_idle_v1, False),
        ("walk", 32, anim_walk, True),
        ("run", 22, anim_run, True),
        ("notice", 20, anim_notice, False),
        ("attack_primary", 24, anim_spinal_strike, False),
        ("attack_secondary", 22, anim_head_ram, False),
        ("attack_recovery", 16, anim_recovery, False),
        ("hit_front", 12, anim_hit, False),
        ("feed", 44, anim_feed, True),
        ("rest", 48, anim_rest, True),
        ("special", 36, anim_special, False),
    ]:
        create_action(arm, aname, flen, fn, loop=lp)
    arm.animation_data.action = bpy.data.actions["idle"]

    cam, target_z = setup_iso_camera(scene, cell_w=96, cell_h=128, bottom_pad_px=10, render_scale=2)
    aim_iso_camera(cam, 45.0, target_z)

    bp = ENEMIES_DIR / "blender_source/husks/husk_oldbones.blend"
    bp.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(bp))
    export_creature_glb(arm, ENEMIES_DIR / "models_glb/husks/husk_oldbones.glb")

    render_presentation_shots(scene, arm, cam, target_z, c_cyg, c_stu, RAW_DIR / "present", "husk_oldbones", pres_scale=1.18)
    set_light_mode(scene, c_cyg, c_stu, "cygnus")
    render_8dir_action(scene, arm, cam, target_z, "idle", [1, 9, 17, 25, 33, 41], RAW_DIR / "husk_oldbones/idle")
    render_8dir_action(scene, arm, cam, target_z, "walk", [1, 7, 13, 19, 25, 30], RAW_DIR / "husk_oldbones/walk")
    render_8dir_action(scene, arm, cam, target_z, "attack_primary", [1, 5, 9, 13, 17, 21], RAW_DIR / "husk_oldbones/attack_primary")
    render_8dir_action(scene, arm, cam, target_z, "attack_secondary", [1, 5, 9, 13, 17, 20], RAW_DIR / "husk_oldbones/attack_secondary")
    print("Built husk_oldbones OK.")


if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else ["all"]
    targets = set(argv)
    if "all" in targets or "glowbub" in targets:
        build_glowbub()
    if "all" in targets or "white" in targets:
        build_white()
    if "all" in targets or "oldbones" in targets:
        build_oldbones()
