#!/usr/bin/env python3
"""
Cygnus Enemy Production — BATCH 4: All Six Human-Looking Infected
  Strict canon rule: ALL SIX Infected remain recognisably human (survivor outfits, natural proportions
  except Trick's subtle skinwalker offness, cat-like pale eyeshine, healed black neck bite scar; NO They Take).

  1. They Think (Strategic Infiltration) — dark navy field trench, calculating scans, tactical feint/grab, door infiltration
  2. They Talk  (Social Imitation — Expanded) — olive parka + scarf, full 16-action suite
  3. They Trick (Voice Imitation) — faded rust cardigan, subtly elongated neck & uneven shoulders, 3 voice-imitation states
  4. They Build [PROVISIONAL] — utility work vest, dexterous hands + real held timber/wire snare prop, build_01/02/03
  5. They See   [PROVISIONAL] — slate-teal high-collar coat, dedicated eye_L/eye_R independent tracking bones
  6. Glitch     (Dimensional Instability) — dark hoodie & jeans, coherent human mesh (ZERO neon/hologram),
                stepped CONSTANT micro-twitches, displacement strikes, and Barrier Crossing sequence

Run:
  blender --background --python tools/blender_creatures/build_batch4.py -- think talk trick
  blender --background --python tools/blender_creatures/build_batch4.py -- build see glitch
"""
import math
import sys
from pathlib import Path
import bpy

ROOT = Path("/home/antigravity/Siharu/cygnus-project")
sys.path.insert(0, str(ROOT / "tools/blender_creatures"))

from core import (
    SculptBuilder, reset_scene, make_atlas_material, build_armature,
    bind_mesh_to_armature, create_action, setup_cygnus_lights, set_light_mode,
    setup_iso_camera, aim_iso_camera, render_presentation_shots,
    render_8dir_action, export_creature_glb,
)

ENEMIES_DIR = ROOT / "assets/enemies"
TEX_DIR = ENEMIES_DIR / "textures"
RAW_DIR = ROOT / ".tmp_creature_renders"


def _rot(pb, name, rx=0.0, ry=0.0, rz=0.0):
    if name in pb:
        pb[name].rotation_euler = (math.radians(rx), math.radians(ry), math.radians(rz))


def _loc(pb, name, x=0.0, y=0.0, z=0.0):
    if name in pb:
        pb[name].location = (x, y, z)


def _human_bones(neck_len=0.10, sh_l_dz=0.0, sh_r_dz=0.0, arm_l_mul=1.0, arm_r_mul=1.0, extra_bones=None):
    """Build clean human-derived armature with optional subtle proportion tweaks (e.g. Trick) or extra bones (eyes, prop)."""
    n_top = 1.44 + neck_len
    h_top = n_top + 0.24
    j_z = n_top + 0.05
    bones = [
        ("root",     None,       (0.0, 0.0, 0.0),      (0.0, 0.0, 0.25)),
        ("pelvis",   "root",     (0.0, 0.0, 0.90),     (0.0, 0.0, 1.05)),
        ("spine_01", "pelvis",   (0.0, 0.0, 1.05),     (0.0, 0.0, 1.24)),
        ("spine_02", "spine_01", (0.0, 0.0, 1.24),     (0.0, 0.0, 1.44)),
        ("neck",     "spine_02", (0.0, 0.0, 1.44),     (0.0, -0.01, n_top)),
        ("head",     "neck",     (0.0, -0.01, n_top),  (0.0, -0.02, h_top)),
        ("jaw",      "head",     (0.0, -0.06, j_z),    (0.0, -0.13, j_z - 0.04)),
        ("clav_L",   "spine_02", (0.04, 0.0, 1.41 + sh_l_dz),   (0.19, 0.0, 1.40 + sh_l_dz)),
        ("uarm_L",   "clav_L",   (0.19, 0.0, 1.40 + sh_l_dz),   (0.24, 0.01, 1.40 + sh_l_dz - 0.28 * arm_l_mul)),
        ("farm_L",   "uarm_L",   (0.24, 0.01, 1.40 + sh_l_dz - 0.28 * arm_l_mul), (0.22, -0.04, 1.40 + sh_l_dz - 0.52 * arm_l_mul)),
        ("hand_L",   "farm_L",   (0.22, -0.04, 1.40 + sh_l_dz - 0.52 * arm_l_mul),(0.21, -0.07, 1.40 + sh_l_dz - 0.62 * arm_l_mul)),
        ("clav_R",   "spine_02", (-0.04, 0.0, 1.41 + sh_r_dz),  (-0.19, 0.0, 1.40 + sh_r_dz)),
        ("uarm_R",   "clav_R",   (-0.19, 0.0, 1.40 + sh_r_dz),  (-0.24, 0.01, 1.40 + sh_r_dz - 0.28 * arm_r_mul)),
        ("farm_R",   "uarm_R",   (-0.24, 0.01, 1.40 + sh_r_dz - 0.28 * arm_r_mul),(-0.22, -0.05, 1.40 + sh_r_dz - 0.52 * arm_r_mul)),
        ("hand_R",   "farm_R",   (-0.22, -0.05, 1.40 + sh_r_dz - 0.52 * arm_r_mul),(-0.20, -0.08, 1.40 + sh_r_dz - 0.62 * arm_r_mul)),
        ("thigh_L",  "pelvis",   (0.10, 0.0, 0.88),    (0.10, -0.01, 0.48)),
        ("shin_L",   "thigh_L",  (0.10, -0.01, 0.48),  (0.10, 0.01, 0.10)),
        ("foot_L",   "shin_L",   (0.10, 0.01, 0.10),   (0.10, -0.13, 0.04)),
        ("thigh_R",  "pelvis",   (-0.10, 0.0, 0.88),   (-0.10, -0.01, 0.48)),
        ("shin_R",   "thigh_R",  (-0.10, -0.01, 0.48), (-0.10, 0.01, 0.10)),
        ("foot_R",   "shin_R",   (-0.10, 0.01, 0.10),  (-0.10, -0.13, 0.04)),
    ]
    if extra_bones:
        bones.extend(extra_bones)
    return bones


def _build_human_mesh(sb, style="trench", neck_len=0.10, sh_l_dz=0.0, sh_r_dz=0.0, arm_l_mul=1.0, arm_r_mul=1.0,
                      eye_bones=False, coat_swatch=(2, 0), sleeve_swatch=(2, 0), shirt_swatch=(0, 1)):
    """Build clean recognisably human survivor geometry with distinct outfits & hairstyles per Infected type."""
    n_top = 1.44 + neck_len
    # Torso / coat silhouette tailored to each survivor archetype
    if style == "trench":
        # Long dark weathered field trench reaching thighs
        sb.add_loft([
            {'pos': (0.0, 0.0, 0.56), 'rx': 0.22, 'ry': 0.15, 'w': {'pelvis': 0.5, 'thigh_L': 0.25, 'thigh_R': 0.25}},
            {'pos': (0.0, 0.0, 0.82), 'rx': 0.20, 'ry': 0.14, 'w': {'pelvis': 0.9, 'spine_01': 0.1}},
            {'pos': (0.0, 0.0, 1.06), 'rx': 0.17, 'ry': 0.13, 'w': {'spine_01': 0.85, 'spine_02': 0.15}},
            {'pos': (0.0, 0.0, 1.28), 'rx': 0.21, 'ry': 0.14, 'w': {'spine_01': 0.2, 'spine_02': 0.8}},
            {'pos': (0.0, 0.0, 1.44), 'rx': 0.23, 'ry': 0.14, 'w': {'spine_02': 1.0}},
        ], coat_swatch, segs=12)
        sb.add_box((0.0, -0.125, 1.24), (0.09, 0.04, 0.34), (0, 0, 0), shirt_swatch, {'spine_02': 0.8, 'spine_01': 0.2})
        # High lapel collar
        sb.add_box((0.0, 0.04, 1.46), (0.24, 0.14, 0.09), (0, 0, 0), coat_swatch, {'spine_02': 0.7, 'neck': 0.3})
    elif style == "vest":
        # Utility work vest over dark slate work shirt + leather tool belt
        sb.add_loft([
            {'pos': (0.0, 0.0, 0.82), 'rx': 0.20, 'ry': 0.14, 'w': {'pelvis': 0.9, 'spine_01': 0.1}},
            {'pos': (0.0, 0.0, 1.02), 'rx': 0.19, 'ry': 0.14, 'w': {'spine_01': 0.8, 'pelvis': 0.2}},
            {'pos': (0.0, 0.0, 1.26), 'rx': 0.22, 'ry': 0.15, 'w': {'spine_01': 0.2, 'spine_02': 0.8}},
            {'pos': (0.0, 0.0, 1.43), 'rx': 0.21, 'ry': 0.14, 'w': {'spine_02': 1.0}},
        ], coat_swatch, segs=12)
        sb.add_box((0.0, 0.0, 0.92), (0.41, 0.30, 0.06), (0, 0, 0), (3, 1), {'pelvis': 0.7, 'spine_01': 0.3})
        sb.add_box((0.14, -0.14, 0.91), (0.09, 0.06, 0.10), (0, 0, 0), (3, 1), {'pelvis': 1.0})  # tool pouch
    elif style == "hoodie":
        # Worn charcoal hoodie & jeans (Glitch)
        sb.add_loft([
            {'pos': (0.0, 0.0, 0.78), 'rx': 0.19, 'ry': 0.14, 'w': {'pelvis': 1.0}},
            {'pos': (0.0, 0.0, 0.98), 'rx': 0.19, 'ry': 0.14, 'w': {'pelvis': 0.4, 'spine_01': 0.6}},
            {'pos': (0.0, 0.0, 1.24), 'rx': 0.21, 'ry': 0.14, 'w': {'spine_01': 0.2, 'spine_02': 0.8}},
            {'pos': (0.0, 0.0, 1.43), 'rx': 0.22, 'ry': 0.14, 'w': {'spine_02': 1.0}},
        ], coat_swatch, segs=12)
        # Resting hood collar bunched behind neck
        sb.add_loft([
            {'pos': (0.0, 0.06, 1.40), 'rx': 0.16, 'ry': 0.12, 'w': {'spine_02': 0.8, 'neck': 0.2}},
            {'pos': (0.0, 0.08, 1.50), 'rx': 0.14, 'ry': 0.10, 'w': {'spine_02': 0.6, 'neck': 0.4}},
        ], coat_swatch, segs=10)
    else:
        # Parka / cardigan / rain coat
        bot_z = 0.68 if style == "raincoat" else 0.78
        sb.add_loft([
            {'pos': (0.0, 0.0, bot_z), 'rx': 0.21, 'ry': 0.14, 'w': {'pelvis': 0.85, 'thigh_L': 0.08, 'thigh_R': 0.07}},
            {'pos': (0.0, 0.0, 0.94),  'rx': 0.18, 'ry': 0.13, 'w': {'pelvis': 0.7, 'spine_01': 0.3}},
            {'pos': (0.0, 0.0, 1.14),  'rx': 0.18, 'ry': 0.13, 'w': {'spine_01': 0.85, 'spine_02': 0.15}},
            {'pos': (0.0, 0.0, 1.32),  'rx': 0.21, 'ry': 0.14, 'w': {'spine_01': 0.2, 'spine_02': 0.8}},
            {'pos': (0.0, 0.0, 1.43),  'rx': 0.22, 'ry': 0.14, 'w': {'spine_02': 1.0}},
        ], coat_swatch, segs=12)
        sb.add_box((0.0, -0.125, 1.16), (0.10, 0.04, 0.42), (0, 0, 0), shirt_swatch, {'spine_01': 0.5, 'spine_02': 0.5})
        if style in ("parka", "raincoat"):
            col_sw = (1, 2) if style == "parka" else (0, 1)
            sb.add_loft([
                {'pos': (0.0, 0.01, 1.42), 'rx': 0.13, 'ry': 0.12, 'w': {'spine_02': 0.8, 'neck': 0.2}},
                {'pos': (0.0, 0.01, 1.50), 'rx': 0.12, 'ry': 0.11, 'w': {'neck': 0.6, 'spine_02': 0.4}},
            ], col_sw, segs=10)

    # Neck + healed black bite scar on right neck
    sb.add_limb_chain(
        [(0.0, 0.0, 1.44), (0.0, -0.01, 1.44 + neck_len * 0.6), (0.0, -0.02, n_top + 0.06)],
        [0.066, 0.056, 0.060], (0, 0),
        [{'spine_02': 0.3, 'neck': 0.7}, {'neck': 0.85, 'head': 0.15}, {'neck': 0.2, 'head': 0.8}],
        segs=8,
    )
    sb.add_box((-0.046, -0.028, 1.44 + neck_len * 0.75), (0.024, 0.032, 0.034), (0, 0.08, 0.45), (2, 1), {'neck': 0.9, 'head': 0.1})

    # Natural human head
    sb.add_loft([
        {'pos': (0.0, -0.02, n_top + 0.02), 'rx': 0.086, 'ry': 0.096, 'w': {'head': 0.75, 'jaw': 0.25}},
        {'pos': (0.0, -0.02, n_top + 0.11), 'rx': 0.112, 'ry': 0.122, 'w': {'head': 1.0}},
        {'pos': (0.0, -0.02, n_top + 0.20), 'rx': 0.115, 'ry': 0.124, 'w': {'head': 1.0}},
        {'pos': (0.0, -0.01, n_top + 0.26), 'rx': 0.085, 'ry': 0.094, 'w': {'head': 1.0}},
    ], (0, 0), segs=12)
    # Jaw/chin + mouth interior
    sb.add_box((0.0, -0.09, n_top + 0.05), (0.088, 0.085, 0.06), (0, 0, 0), (0, 0), {'jaw': 0.85, 'head': 0.15}, taper_top=1.12)
    if style in ("parka", "cardigan"):
        sb.add_box((0.0, -0.105, n_top + 0.06), (0.062, 0.04, 0.03), (0, 0, 0), (0, 2), {'jaw': 0.6, 'head': 0.4})

    # Cat-like reflected eyes (optionally rigged to eye_L/eye_R for They See!)
    w_er = {'eye_R': 1.0} if eye_bones else {'head': 1.0}
    w_el = {'eye_L': 1.0} if eye_bones else {'head': 1.0}
    esz = (0.038, 0.020, 0.026) if eye_bones else (0.032, 0.018, 0.022)
    sb.add_box((-0.042, -0.138, n_top + 0.135), esz, (0, 0, 0.08), (1, 0), w_er)
    sb.add_box((0.042, -0.138, n_top + 0.135),  esz, (0, 0, -0.08), (1, 0), w_el)

    # Distinct hairstyles so every Infected reads at isometric distance
    sb.add_loft([
        {'pos': (0.0, 0.01, n_top + 0.11), 'rx': 0.126, 'ry': 0.126, 'w': {'head': 1.0}},
        {'pos': (0.0, 0.00, n_top + 0.21), 'rx': 0.130, 'ry': 0.132, 'w': {'head': 1.0}},
        {'pos': (0.0, 0.00, n_top + 0.28), 'rx': 0.102, 'ry': 0.106, 'w': {'head': 1.0}},
    ], (1, 1), segs=12)
    if style == "cardigan":
        # Shoulder-length parted side locks (They Trick)
        for sgn in (-1, 1):
            sb.add_limb_chain(
                [(0.11 * sgn, 0.00, n_top + 0.18), (0.13 * sgn, 0.02, n_top + 0.02), (0.12 * sgn, 0.04, n_top - 0.10)],
                [0.045, 0.040, 0.022], (1, 1), [{'head': 1.0}, {'head': 0.7, 'neck': 0.3}, {'neck': 0.6, 'spine_02': 0.4}], segs=6,
            )
    elif style == "raincoat":
        # Pulled-back low hair bun (They See)
        sb.add_box((0.0, 0.13, n_top + 0.13), (0.10, 0.09, 0.10), (0, 0, 0), (1, 1), {'head': 1.0})

    # Human arms & hands
    for side, sgn, dz, am in (("L", 1, sh_l_dz, arm_l_mul), ("R", -1, sh_r_dz, arm_r_mul)):
        z0 = 1.40 + dz
        sb.add_limb_chain(
            [(0.17 * sgn, 0.0, z0), (0.22 * sgn, 0.005, z0 - 0.14 * am), (0.24 * sgn, 0.01, z0 - 0.28 * am),
             (0.23 * sgn, -0.02, z0 - 0.41 * am), (0.22 * sgn, -0.05, z0 - 0.52 * am)],
            [0.080, 0.070, 0.062, 0.056, 0.048], sleeve_swatch,
            [{f'clav_{side}': 0.65, f'uarm_{side}': 0.35}, {f'uarm_{side}': 1.0},
             {f'uarm_{side}': 0.5, f'farm_{side}': 0.5}, {f'farm_{side}': 0.9, f'hand_{side}': 0.1},
             {f'farm_{side}': 0.35, f'hand_{side}': 0.65}],
            segs=8,
        )
        sb.add_box((0.21 * sgn, -0.06, z0 - 0.58 * am), (0.056, 0.072, 0.095), (0.12, 0, 0), (0, 0), {f'hand_{side}': 1.0})

    # Human legs & boots
    for side, sgn in (("L", 1), ("R", -1)):
        sb.add_limb_chain(
            [(0.10 * sgn, 0.0, 0.88), (0.10 * sgn, -0.005, 0.68), (0.10 * sgn, -0.01, 0.48),
             (0.10 * sgn, 0.0, 0.28), (0.10 * sgn, 0.01, 0.10)],
            [0.088, 0.076, 0.066, 0.060, 0.052], (3, 0),
            [{f'pelvis': 0.35, f'thigh_{side}': 0.65}, {f'thigh_{side}': 1.0},
             {f'thigh_{side}': 0.5, f'shin_{side}': 0.5}, {f'shin_{side}': 1.0},
             {f'shin_{side}': 0.65, f'foot_{side}': 0.35}],
            segs=8,
        )
        sb.add_box((0.10 * sgn, -0.04, 0.055), (0.098, 0.21, 0.11), (0, 0, 0), (3, 1), {f'foot_{side}': 1.0}, taper_top=0.82)


def _std_human_walk(t, pb, stride=26.0, arm_sw=20.0, lean=3.0, hitch=0.0):
    a = t * math.tau
    s, c = math.sin(a), math.cos(a)
    _loc(pb, "pelvis", hitch * 0.03 * s, 0, -0.025 + 0.02 * abs(c))
    _rot(pb, "spine_01", lean, -6 * s, hitch * 4 * s)
    _rot(pb, "head", 0, 5 * s, hitch * -6 * c)
    _rot(pb, "thigh_L", stride * s, 0, 0); _rot(pb, "shin_L", -max(0.0, -34 * c), 0, 0)
    _rot(pb, "thigh_R", -stride * s, 0, 0); _rot(pb, "shin_R", -max(0.0, 34 * c), 0, 0)
    _rot(pb, "uarm_L", -arm_sw * s, 0, 4); _rot(pb, "farm_L", -12 - 10 * max(0.0, -s), 0, 0)
    _rot(pb, "uarm_R", arm_sw * s, 0, -4); _rot(pb, "farm_R", -12 - 10 * max(0.0, s), 0, 0)


def _std_human_run(t, pb, lean=16.0):
    a = t * math.tau
    s, c = math.sin(a), math.cos(a)
    _loc(pb, "pelvis", 0, -0.04, -0.06 + 0.04 * abs(c))
    _rot(pb, "spine_01", lean, -10 * s, 0)
    _rot(pb, "head", -10, 6 * s, 0)
    _rot(pb, "thigh_L", 44 * s, 0, 0); _rot(pb, "shin_L", -max(0.0, -56 * c), 0, 0)
    _rot(pb, "thigh_R", -44 * s, 0, 0); _rot(pb, "shin_R", -max(0.0, 56 * c), 0, 0)
    _rot(pb, "uarm_L", -46 * s, 0, 8); _rot(pb, "farm_L", -52, 0, 0)
    _rot(pb, "uarm_R", 46 * s, 0, -8); _rot(pb, "farm_R", -52, 0, 0)


# ==============================================================================
# 1. THEY THINK — STRATEGIC INFILTRATION
# ==============================================================================
def build_they_think():
    scene = reset_scene()
    c_cyg, c_stu = setup_cygnus_lights(scene)
    set_light_mode(scene, c_cyg, c_stu, "cygnus")
    mat = make_atlas_material("TheyThink_AtlasMat", TEX_DIR / "infected_the_think_atlas.png", roughness=0.92, specular=0.05)

    arm = build_armature("TheyThink", _human_bones())
    sb = SculptBuilder("TheyThink")
    _build_human_mesh(sb, style="trench")
    mesh_obj = sb.build_object([mat], smooth=False)
    bind_mesh_to_armature(mesh_obj, arm)

    def anim_idle(t, f, pb):
        # Observation: calm assessing route scan
        a = t * math.tau
        _rot(pb, "spine_01", 2, 6 * math.sin(a * 0.5), 0)
        _rot(pb, "head", 3 * math.sin(a), 24 * math.sin(a), 4 * math.cos(a))
        _rot(pb, "uarm_R", -14, 0, -6); _rot(pb, "farm_R", -32, 0, 10)
        _rot(pb, "uarm_L", -4, 0, 5)

    def anim_idle_v1(t, f, pb):
        # Calculation: hand to chin, head tilts, studies one spot
        k = math.sin(t * math.pi)
        _rot(pb, "head", 6 * k, -14 * k, 12 * k)
        _rot(pb, "uarm_R", -48 * k, 0, -10 * k); _rot(pb, "farm_R", -78 * k, 0, 22 * k)

    def anim_idle_v2(t, f, pb):
        # False Normality: stands casually with tiny watchful head flicks
        a = t * math.tau
        _rot(pb, "spine_01", 1.5 * math.sin(a), 0, 0)
        flick = 16 if (0.45 < t < 0.60) else 0
        _rot(pb, "head", 0, flick, 0)
        _rot(pb, "uarm_L", -6, 0, 4); _rot(pb, "uarm_R", -6, 0, -4)

    def anim_walk(t, f, pb):
        _std_human_walk(t, pb, stride=26, arm_sw=18, lean=4)

    def anim_run(t, f, pb):
        _std_human_run(t, pb, lean=14)

    def anim_notice(t, f, pb):
        k = min(1.0, t / 0.35)
        _rot(pb, "head", -4 * k, 22 * k, 0)
        _rot(pb, "spine_02", 4 * k, 12 * k, 0)

    def anim_investigate(t, f, pb):
        # Inspects a door/obstacle, glances side to side
        a = t * math.tau
        _loc(pb, "pelvis", 0, -0.05, -0.06)
        _rot(pb, "spine_01", 14, 0, 0)
        _rot(pb, "head", -6, 22 * math.sin(a), 0)
        _rot(pb, "uarm_R", -52, 0, -4); _rot(pb, "farm_R", -24, 0, 0)

    def anim_tactical_grab(t, f, pb):
        # Attack 01: deliberate approach -> brief feint left -> sudden grab & bite!
        if t < 0.30:
            k = t / 0.30
            _loc(pb, "pelvis", 0.08 * k, -0.06 * k, -0.06 * k)
            _rot(pb, "spine_01", 8 * k, 18 * k, 0)
            _rot(pb, "uarm_L", -46 * k, 0, -8 * k)
        elif t < 0.62:
            k = (t - 0.30) / 0.32
            _loc(pb, "pelvis", 0.08 - 0.10 * k, -0.06 - 0.24 * k, -0.06 - 0.06 * k)
            _rot(pb, "spine_01", 8 + 20 * k, 18 - 32 * k, 0)
            _rot(pb, "uarm_L", -80 * k, 0, -14 * k); _rot(pb, "uarm_R", -82 * k, 0, 14 * k)
            _rot(pb, "jaw", 36 * k, 0, 0)
        else:
            k = (t - 0.62) / 0.38
            _loc(pb, "pelvis", 0, -0.30 * (1 - k), -0.12 * (1 - k))
            _rot(pb, "spine_01", 28 * (1 - k), -14 * (1 - k), 0)
            _rot(pb, "uarm_L", -80 * (1 - k), 0, 0); _rot(pb, "uarm_R", -82 * (1 - k), 0, 0)

    def anim_ambush(t, f, pb):
        k = math.sin(t * math.pi)
        _loc(pb, "pelvis", -0.10 * k, -0.26 * k, -0.14 * k)
        _rot(pb, "spine_01", 28 * k, -24 * k, 0)
        _rot(pb, "uarm_R", -86 * k, 0, 18 * k); _rot(pb, "uarm_L", -64 * k, 0, -12 * k)

    def anim_recovery(t, f, pb):
        k = 1.0 - t
        _rot(pb, "spine_01", 16 * k, 0, 0)
        _rot(pb, "head", 0, 14 * math.sin(t * math.pi), 0)

    def anim_hit(t, f, pb):
        k = math.sin(t * math.pi)
        _loc(pb, "pelvis", 0, 0.08 * k, -0.04 * k)
        _rot(pb, "spine_01", -16 * k, 12 * k, 0)

    def anim_feed(t, f, pb):
        a = t * math.tau
        _loc(pb, "pelvis", 0, -0.05, -0.34)
        _rot(pb, "thigh_L", -56, 0, 0); _rot(pb, "shin_L", 64, 0, 0)
        _rot(pb, "thigh_R", -52, 0, 0); _rot(pb, "shin_R", 58, 0, 0)
        _rot(pb, "spine_01", 34, 0, 0)
        _rot(pb, "head", 18 + 8 * math.sin(a * 2), 10 * math.sin(a), 0)
        _rot(pb, "jaw", 18 + 16 * abs(math.sin(a * 2)), 0, 0)

    def anim_rest(t, f, pb):
        a = t * math.tau
        _loc(pb, "pelvis", 0, 0.04, -0.38)
        _rot(pb, "thigh_L", -68, 0, 0); _rot(pb, "shin_L", 72, 0, 0)
        _rot(pb, "thigh_R", -68, 0, 0); _rot(pb, "shin_R", 72, 0, 0)
        _rot(pb, "head", 0, 18 * math.sin(a), 0)  # stays alert while resting!

    def anim_special(t, f, pb):
        # Strategic Infiltration: observes entrance -> crouches low -> shifts laterally -> moves smoothly in!
        if t < 0.35:
            k = t / 0.35
            _rot(pb, "head", 0, 26 * math.sin(k * math.pi), 0)
            _rot(pb, "spine_01", 8 * k, 0, 0)
        elif t < 0.68:
            k = (t - 0.35) / 0.33
            _loc(pb, "pelvis", 0.14 * k, -0.06 * k, -0.16 * k)
            _rot(pb, "spine_01", 8 + 16 * k, -18 * k, 0)
            _rot(pb, "thigh_L", -26 * k, 0, 0); _rot(pb, "thigh_R", -26 * k, 0, 0)
        else:
            k = (t - 0.68) / 0.32
            _loc(pb, "pelvis", 0.14 * (1 - k), -0.06 - 0.22 * k, -0.16 * (1 - k))
            _rot(pb, "spine_01", 24 * (1 - k), -18 * (1 - k), 0)
            _rot(pb, "uarm_R", -42 * k, 0, -6)

    for aname, flen, fn, lp in [
        ("idle", 48, anim_idle, True),
        ("idle_variant_01", 44, anim_idle_v1, False),
        ("idle_variant_02", 48, anim_idle_v2, True),
        ("walk", 28, anim_walk, True),
        ("run", 20, anim_run, True),
        ("notice", 18, anim_notice, False),
        ("investigate", 36, anim_investigate, True),
        ("attack_primary", 24, anim_tactical_grab, False),
        ("attack_secondary", 20, anim_ambush, False),
        ("attack_recovery", 14, anim_recovery, False),
        ("hit_front", 12, anim_hit, False),
        ("feed", 40, anim_feed, True),
        ("rest", 48, anim_rest, True),
        ("special", 44, anim_special, False),
    ]:
        create_action(arm, aname, flen, fn, loop=lp)
    arm.animation_data.action = bpy.data.actions["idle"]

    cam, target_z = setup_iso_camera(scene, cell_w=64, cell_h=96, bottom_pad_px=9, render_scale=2)
    aim_iso_camera(cam, 45.0, target_z)
    bp = ENEMIES_DIR / "blender_source/infected/infected_the_think.blend"
    bp.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(bp))
    export_creature_glb(arm, ENEMIES_DIR / "models_glb/infected/infected_the_think.glb")
    render_presentation_shots(scene, arm, cam, target_z, c_cyg, c_stu, RAW_DIR / "present", "infected_the_think", pres_scale=1.18)
    set_light_mode(scene, c_cyg, c_stu, "cygnus")
    render_8dir_action(scene, arm, cam, target_z, "idle", [1, 9, 17, 25, 33, 41], RAW_DIR / "infected_the_think/idle")
    render_8dir_action(scene, arm, cam, target_z, "walk", [1, 6, 11, 16, 21, 26], RAW_DIR / "infected_the_think/walk")
    render_8dir_action(scene, arm, cam, target_z, "attack_primary", [1, 5, 9, 13, 17, 21], RAW_DIR / "infected_the_think/attack_primary")
    render_8dir_action(scene, arm, cam, target_z, "special", [1, 9, 17, 25, 33, 41], RAW_DIR / "infected_the_think/special")
    print("Built infected_the_think OK.")


# ==============================================================================
# 2. THEY TALK — SOCIAL IMITATION (Expanded Batch 4 16-Action Suite)
# ==============================================================================
def build_they_talk_expanded():
    scene = reset_scene()
    c_cyg, c_stu = setup_cygnus_lights(scene)
    set_light_mode(scene, c_cyg, c_stu, "cygnus")
    mat = make_atlas_material("TheyTalk_AtlasMat", TEX_DIR / "infected_the_talk_atlas.png", roughness=0.92, specular=0.05)

    arm = build_armature("TheyTalk", _human_bones())
    sb = SculptBuilder("TheyTalk")
    _build_human_mesh(sb, style="parka")
    mesh_obj = sb.build_object([mat], smooth=False)
    bind_mesh_to_armature(mesh_obj, arm)

    def anim_idle(t, f, pb):
        a = t * math.tau
        _loc(pb, "pelvis", 0.01 * math.sin(a), 0, -0.008 * abs(math.sin(a)))
        _rot(pb, "spine_01", 1.5 * math.sin(a), 3 * math.sin(a), 0)
        _rot(pb, "head", 3 * math.sin(a * 2), 6 * math.sin(a), 4 * math.cos(a))
        _rot(pb, "jaw", 4 + 4 * max(0.0, math.sin(a * 3)), 0, 0)
        _rot(pb, "uarm_R", -20 - 8 * math.sin(a), 0, -8); _rot(pb, "farm_R", -38 - 10 * math.cos(a), 0, 12)
        _rot(pb, "uarm_L", -6 + 4 * math.sin(a), 0, 4)

    def anim_idle_v1(t, f, pb):
        # Conversation: open palm gestures, friendly nods
        a = t * math.tau
        _rot(pb, "head", 6 * math.sin(a * 2), 8 * math.sin(a), 4 * math.sin(a))
        _rot(pb, "jaw", 8 + 8 * abs(math.sin(a * 3)), 0, 0)
        _rot(pb, "uarm_L", -30 + 10 * math.sin(a), 0, 10); _rot(pb, "farm_L", -46, 0, -14)
        _rot(pb, "uarm_R", -32 - 10 * math.sin(a), 0, -10); _rot(pb, "farm_R", -48, 0, 14)

    def anim_idle_v2(t, f, pb):
        # False Friendliness: small wave & warm tilt, slight stillness at end
        k = math.sin(t * math.pi)
        _rot(pb, "head", -4 * k, 8 * k, 10 * k)
        _rot(pb, "uarm_R", -76 * k, 0, -24 * k)
        _rot(pb, "farm_R", -34 * k, 0, 18 * math.sin(t * math.tau * 2))

    def anim_walk(t, f, pb):
        _std_human_walk(t, pb, stride=26, arm_sw=22, lean=2)

    def anim_run(t, f, pb):
        _std_human_run(t, pb, lean=16)
        _rot(pb, "jaw", 22, 0, 0)

    def anim_notice(t, f, pb):
        k = min(1.0, t / 0.4)
        _rot(pb, "head", -4 * k, 18 * k, 6 * k)
        _rot(pb, "uarm_R", -26 * k, 0, -8 * k); _rot(pb, "farm_R", -42 * k, 0, 10 * k)

    def anim_talk(t, f, pb):
        a = t * math.tau
        _rot(pb, "spine_01", 3, 6 * math.sin(a), 0)
        _rot(pb, "head", 4 * math.sin(a * 2), 10 * math.sin(a), 6 * math.cos(a))
        _rot(pb, "jaw", 10 + 10 * abs(math.sin(a * 4)), 0, 0)
        _rot(pb, "uarm_R", -36 + 12 * math.sin(a), 0, -10); _rot(pb, "farm_R", -52, 0, 16)
        _rot(pb, "uarm_L", -24 - 10 * math.cos(a), 0, 8); _rot(pb, "farm_L", -40, 0, -10)

    def anim_attack(t, f, pb):
        if t < 0.35:
            k = t / 0.35
            _rot(pb, "head", 4 * k, 8 * k, 6 * k)
            _rot(pb, "uarm_R", -34 * k, 0, -6 * k); _rot(pb, "farm_R", -46 * k, 0, 12 * k)
        elif t < 0.62:
            k = (t - 0.35) / 0.27
            _loc(pb, "pelvis", 0, -0.26 * k, -0.10 * k)
            _rot(pb, "spine_01", 26 * k, 0, 0)
            _rot(pb, "head", -16 * k, 0, 0); _rot(pb, "jaw", 44 * k, 0, 0)
            _rot(pb, "uarm_L", -78 * k, 0, -14 * k); _rot(pb, "uarm_R", -78 * k, 0, 14 * k)
        else:
            k = (t - 0.62) / 0.38
            _loc(pb, "pelvis", 0, -0.26 * (1 - k), -0.10 * (1 - k))
            _rot(pb, "spine_01", 26 * (1 - k), 0, 0)
            _rot(pb, "jaw", 44 * (1 - k), 0, 0)
            _rot(pb, "uarm_L", -78 * (1 - k), 0, 0); _rot(pb, "uarm_R", -78 * (1 - k), 0, 0)

    def anim_enjoyment(t, f, pb):
        # Attack secondary: unsettling predatory pause & quiet laugh-tilt after grabbing
        a = t * math.tau
        _loc(pb, "pelvis", 0, -0.10, -0.06)
        _rot(pb, "spine_01", 12, 0, 0)
        _rot(pb, "head", -12 + 6 * math.sin(a * 3), 0, 16)
        _rot(pb, "jaw", 22 + 12 * abs(math.sin(a * 3)), 0, 0)
        _rot(pb, "uarm_L", -60, 0, -10); _rot(pb, "uarm_R", -60, 0, 10)

    def anim_recovery(t, f, pb):
        k = 1.0 - t
        _rot(pb, "spine_01", 16 * k, 0, 0)
        _rot(pb, "uarm_R", -28 * k, 0, 0)

    def anim_hit_front(t, f, pb):
        k = math.sin(t * math.pi)
        _loc(pb, "pelvis", 0, 0.08 * k, -0.04 * k)
        _rot(pb, "spine_01", -18 * k, 12 * k, 0); _rot(pb, "jaw", 22 * k, 0, 0)

    def anim_hit_back(t, f, pb):
        k = math.sin(t * math.pi)
        _loc(pb, "pelvis", 0, -0.08 * k, -0.04 * k)
        _rot(pb, "spine_01", 20 * k, 0, 0)

    def anim_feed(t, f, pb):
        a = t * math.tau
        _loc(pb, "pelvis", 0, -0.04, -0.34)
        _rot(pb, "thigh_L", -56, 0, 0); _rot(pb, "shin_L", 64, 0, 0)
        _rot(pb, "thigh_R", -52, 0, 0); _rot(pb, "shin_R", 58, 0, 0)
        _rot(pb, "spine_01", 34, 0, 0); _rot(pb, "head", 22 + 8 * math.sin(a * 2), 0, 0)
        _rot(pb, "jaw", 18 + 20 * abs(math.sin(a * 2)), 0, 0)

    def anim_rest(t, f, pb):
        a = t * math.tau
        _loc(pb, "pelvis", 0, 0.02, -0.36)
        _rot(pb, "thigh_L", -64, 0, 0); _rot(pb, "shin_L", 68, 0, 0)
        _rot(pb, "thigh_R", -64, 0, 0); _rot(pb, "shin_R", 68, 0, 0)
        _rot(pb, "spine_01", 10 + 2 * math.sin(a), 0, 0)

    def anim_special(t, f, pb):
        # Social Deception: calm warm conversation -> freezes abruptly -> head snaps predatory!
        if t < 0.55:
            a = (t / 0.55) * math.tau
            _rot(pb, "head", 4 * math.sin(a), 8 * math.sin(a), 6 * math.cos(a))
            _rot(pb, "jaw", 8 * abs(math.sin(a * 2)), 0, 0)
            _rot(pb, "uarm_R", -34, 0, -8); _rot(pb, "farm_R", -48, 0, 14)
        else:
            k = min(1.0, (t - 0.55) / 0.14)
            _rot(pb, "spine_01", 12 * k, 0, 0)
            _rot(pb, "head", -14 * k, 0, 22 * k)
            _rot(pb, "jaw", 36 * k, 0, 0)
            _rot(pb, "uarm_L", -48 * k, 0, -8 * k); _rot(pb, "uarm_R", -48 * k, 0, 8 * k)

    def anim_obsedia(t, f, pb):
        a = t * math.tau
        _rot(pb, "spine_01", -6, 0, 0); _rot(pb, "head", -26 + 2 * math.sin(a), 0, 0)

    for aname, flen, fn, lp in [
        ("idle", 48, anim_idle, True),
        ("idle_variant_01", 48, anim_idle_v1, True),
        ("idle_variant_02", 40, anim_idle_v2, False),
        ("walk", 28, anim_walk, True),
        ("run", 20, anim_run, True),
        ("notice", 18, anim_notice, False),
        ("talk", 40, anim_talk, True),
        ("attack_primary", 24, anim_attack, False),
        ("attack_secondary", 28, anim_enjoyment, True),
        ("attack_recovery", 14, anim_recovery, False),
        ("hit_front", 12, anim_hit_front, False),
        ("hit_back", 12, anim_hit_back, False),
        ("feed", 40, anim_feed, True),
        ("rest", 48, anim_rest, True),
        ("special", 44, anim_special, False),
        ("obsedia_idle", 48, anim_obsedia, True),
    ]:
        create_action(arm, aname, flen, fn, loop=lp)
    arm.animation_data.action = bpy.data.actions["idle"]

    cam, target_z = setup_iso_camera(scene, cell_w=64, cell_h=96, bottom_pad_px=9, render_scale=2)
    aim_iso_camera(cam, 45.0, target_z)
    bp = ENEMIES_DIR / "blender_source/infected/infected_the_talk.blend"
    bp.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(bp))
    export_creature_glb(arm, ENEMIES_DIR / "models_glb/infected/infected_the_talk.glb")
    render_presentation_shots(scene, arm, cam, target_z, c_cyg, c_stu, RAW_DIR / "present", "infected_the_talk", pres_scale=1.18)
    set_light_mode(scene, c_cyg, c_stu, "cygnus")
    render_8dir_action(scene, arm, cam, target_z, "idle", [1, 9, 17, 25, 33, 41], RAW_DIR / "infected_the_talk/idle")
    render_8dir_action(scene, arm, cam, target_z, "walk", [1, 6, 11, 16, 21, 26], RAW_DIR / "infected_the_talk/walk")
    render_8dir_action(scene, arm, cam, target_z, "talk", [1, 8, 15, 22, 29, 36], RAW_DIR / "infected_the_talk/talk")
    render_8dir_action(scene, arm, cam, target_z, "special", [1, 9, 17, 25, 33, 41], RAW_DIR / "infected_the_talk/special")
    print("Built infected_the_talk (expanded) OK.")


# ==============================================================================
# 3. THEY TRICK — VOICE IMITATION (Subtle skinwalker neck/shoulder wrongness)
# ==============================================================================
def build_they_trick():
    scene = reset_scene()
    c_cyg, c_stu = setup_cygnus_lights(scene)
    set_light_mode(scene, c_cyg, c_stu, "cygnus")
    mat = make_atlas_material("TheyTrick_AtlasMat", TEX_DIR / "infected_the_trick_atlas.png", roughness=0.92, specular=0.05)

    # Human silhouette with uncanny skinwalker proportions: slightly elongated neck (0.16m),
    # subtly dropped right shoulder (-0.035m), and slightly longer left arm (1.09x)!
    arm = build_armature("TheyTrick", _human_bones(neck_len=0.16, sh_l_dz=0.02, sh_r_dz=-0.035, arm_l_mul=1.09, arm_r_mul=0.96))
    sb = SculptBuilder("TheyTrick")
    _build_human_mesh(sb, style="cardigan", neck_len=0.16, sh_l_dz=0.02, sh_r_dz=-0.035, arm_l_mul=1.09, arm_r_mul=0.96)
    mesh_obj = sb.build_object([mat], smooth=False)
    bind_mesh_to_armature(mesh_obj, arm)

    def anim_idle(t, f, pb):
        # Abnormal neck & head drift (uncanny voice-listening)
        a = t * math.tau
        _rot(pb, "spine_02", 2, 0, 4 * math.sin(a * 0.5))
        _rot(pb, "neck", 8 * math.sin(a), 14 * math.sin(a * 0.5), 14 * math.cos(a))
        _rot(pb, "head", -6 * math.sin(a), -8 * math.sin(a * 0.5), -18 * math.cos(a))
        _rot(pb, "jaw", 6 + 6 * max(0.0, math.sin(a * 2)), 0, 0)
        _rot(pb, "uarm_L", -6, 0, 4); _rot(pb, "uarm_R", -12, 0, -6)

    def anim_idle_v1(t, f, pb):
        # Unnatural shoulder slip & slow neck crane
        k = math.sin(t * math.pi)
        _rot(pb, "clav_L", 0, 0, 12 * k); _rot(pb, "clav_R", 0, 0, -14 * k)
        _rot(pb, "neck", 16 * k, 0, 20 * k)
        _rot(pb, "head", -14 * k, 0, -24 * k)

    def anim_walk(t, f, pb):
        # Human gait with subtly incorrect joint transitions (hitch=1.0)
        _std_human_walk(t, pb, stride=25, arm_sw=16, lean=5, hitch=1.0)
        _rot(pb, "neck", 10, 0, 12 * math.sin(t * math.tau))

    def anim_run(t, f, pb):
        # Contorted sprint
        _std_human_run(t, pb, lean=22)
        _rot(pb, "neck", -16, 0, 18 * math.sin(t * math.tau))
        _rot(pb, "jaw", 30, 0, 0)

    def anim_notice(t, f, pb):
        k = min(1.0, t / 0.35)
        _rot(pb, "neck", 12 * k, 24 * k, 16 * k)
        _rot(pb, "head", -8 * k, 12 * k, -22 * k)

    def anim_attack(t, f, pb):
        # Imitation lure -> eerie pause -> sudden wrong-angle lunge!
        if t < 0.38:
            k = t / 0.38
            _rot(pb, "neck", 10 * k, 0, 16 * k)
            _rot(pb, "jaw", 18 * math.sin(k * math.tau), 0, 0)
            _rot(pb, "uarm_L", -36 * k, 0, 8 * k)
        elif t < 0.64:
            k = (t - 0.38) / 0.26
            _loc(pb, "pelvis", 0, -0.30 * k, -0.14 * k)
            _rot(pb, "spine_01", 30 * k, -14 * k, 0)
            _rot(pb, "neck", 18 * k, 0, -12 * k)
            _rot(pb, "jaw", 52 * k, 0, 0)
            _rot(pb, "uarm_L", -88 * k, 0, -14 * k); _rot(pb, "uarm_R", -76 * k, 0, 14 * k)
        else:
            k = (t - 0.64) / 0.36
            _loc(pb, "pelvis", 0, -0.30 * (1 - k), -0.14 * (1 - k))
            _rot(pb, "spine_01", 30 * (1 - k), -14 * (1 - k), 0)
            _rot(pb, "jaw", 52 * (1 - k), 0, 0)

    def anim_recovery(t, f, pb):
        k = 1.0 - t
        _rot(pb, "neck", 14 * k, 0, 16 * k)
        _rot(pb, "spine_01", 14 * k, 0, 0)

    def anim_hit(t, f, pb):
        k = math.sin(t * math.pi)
        _rot(pb, "spine_01", -16 * k, 0, 12 * k)
        _rot(pb, "neck", -20 * k, 0, -24 * k)

    def anim_feed(t, f, pb):
        a = t * math.tau
        _loc(pb, "pelvis", 0, -0.05, -0.32)
        _rot(pb, "thigh_L", -52, 0, 0); _rot(pb, "shin_L", 60, 0, 0)
        _rot(pb, "thigh_R", -52, 0, 0); _rot(pb, "shin_R", 60, 0, 0)
        _rot(pb, "spine_01", 32, 0, 0); _rot(pb, "neck", 24, 0, 14 * math.sin(a))
        _rot(pb, "jaw", 24 + 22 * abs(math.sin(a * 2)), 0, 0)

    def anim_rest(t, f, pb):
        a = t * math.tau
        _loc(pb, "pelvis", 0, 0, -0.34)
        _rot(pb, "thigh_L", -62, 0, 0); _rot(pb, "shin_L", 66, 0, 0)
        _rot(pb, "thigh_R", -62, 0, 0); _rot(pb, "shin_R", 66, 0, 0)
        _rot(pb, "neck", 8, 0, 12 * math.sin(a))

    def anim_special(t, f, pb):
        # Voice Imitation: cycles through 3 distinct borrowed voice-posture states!
        if t < 0.33:
            # Voice 1: pleading tilt, soft jaw
            k = math.sin((t / 0.33) * math.pi)
            _rot(pb, "neck", 10 * k, 12 * k, 18 * k); _rot(pb, "head", -6 * k, 0, -10 * k)
            _rot(pb, "jaw", 14 * k, 0, 0); _rot(pb, "uarm_L", -40 * k, 0, 10 * k)
        elif t < 0.66:
            # Voice 2: stiff calling forward, neck cranes
            k = math.sin(((t - 0.33) / 0.33) * math.pi)
            _rot(pb, "neck", 24 * k, -10 * k, 0); _rot(pb, "head", -20 * k, 0, 0)
            _rot(pb, "jaw", 32 * k, 0, 0); _rot(pb, "uarm_R", -52 * k, 0, -10 * k)
        else:
            # Voice 3: whispered lure, exaggerated opposite neck bend
            k = math.sin(((t - 0.66) / 0.34) * math.pi)
            _rot(pb, "neck", 14 * k, 0, -26 * k); _rot(pb, "head", -10 * k, 0, 20 * k)
            _rot(pb, "jaw", 22 * k, 0, 0)

    for aname, flen, fn, lp in [
        ("idle", 48, anim_idle, True),
        ("idle_variant_01", 40, anim_idle_v1, False),
        ("walk", 28, anim_walk, True),
        ("run", 20, anim_run, True),
        ("notice", 18, anim_notice, False),
        ("attack_primary", 24, anim_attack, False),
        ("attack_recovery", 16, anim_recovery, False),
        ("hit_front", 12, anim_hit, False),
        ("feed", 40, anim_feed, True),
        ("rest", 48, anim_rest, True),
        ("special", 48, anim_special, False),
    ]:
        create_action(arm, aname, flen, fn, loop=lp)
    arm.animation_data.action = bpy.data.actions["idle"]

    cam, target_z = setup_iso_camera(scene, cell_w=64, cell_h=96, bottom_pad_px=9, render_scale=2)
    aim_iso_camera(cam, 45.0, target_z)
    bp = ENEMIES_DIR / "blender_source/infected/infected_the_trick.blend"
    bp.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(bp))
    export_creature_glb(arm, ENEMIES_DIR / "models_glb/infected/infected_the_trick.glb")
    render_presentation_shots(scene, arm, cam, target_z, c_cyg, c_stu, RAW_DIR / "present", "infected_the_trick", pres_scale=1.18)
    set_light_mode(scene, c_cyg, c_stu, "cygnus")
    render_8dir_action(scene, arm, cam, target_z, "idle", [1, 9, 17, 25, 33, 41], RAW_DIR / "infected_the_trick/idle")
    render_8dir_action(scene, arm, cam, target_z, "walk", [1, 6, 11, 16, 21, 26], RAW_DIR / "infected_the_trick/walk")
    render_8dir_action(scene, arm, cam, target_z, "attack_primary", [1, 5, 9, 13, 17, 21], RAW_DIR / "infected_the_trick/attack_primary")
    render_8dir_action(scene, arm, cam, target_z, "special", [1, 9, 17, 25, 33, 41], RAW_DIR / "infected_the_trick/special")
    print("Built infected_the_trick OK.")


# ==============================================================================
# 4. THEY BUILD [PROVISIONAL] — PHYSICAL TOOL & TRAP ASSEMBLY
# ==============================================================================
def build_they_build():
    scene = reset_scene()
    c_cyg, c_stu = setup_cygnus_lights(scene)
    set_light_mode(scene, c_cyg, c_stu, "cygnus")
    mat = make_atlas_material("TheyBuild_AtlasMat", TEX_DIR / "infected_the_build_atlas.png", roughness=0.92, specular=0.05)

    extra = [("prop_hold", "hand_R", (-0.20, -0.10, 0.80), (-0.18, -0.34, 0.78))]
    arm = build_armature("TheyBuild", _human_bones(extra_bones=extra))
    sb = SculptBuilder("TheyBuild")
    _build_human_mesh(sb, style="vest", sleeve_swatch=(0, 1))
    # Physical wooden plank / makeshift snare stake held in right hand (no magic!)
    sb.add_box((-0.19, -0.22, 0.79), (0.048, 0.42, 0.042), (0.08, 0, 0.14), (0, 2), {'prop_hold': 1.0})
    sb.add_box((-0.17, -0.36, 0.79), (0.14, 0.04, 0.036), (0.0, 0, 0.14), (3, 1), {'prop_hold': 1.0})  # lashed crossbar
    mesh_obj = sb.build_object([mat], smooth=False)
    bind_mesh_to_armature(mesh_obj, arm)

    def anim_idle(t, f, pb):
        # Manipulates & inspects carried timber scrap with both hands
        a = t * math.tau
        _rot(pb, "head", 16, 6 * math.sin(a), 0)
        _rot(pb, "uarm_R", -38, 0, -6); _rot(pb, "farm_R", -44 + 8 * math.sin(a), 0, 14)
        _rot(pb, "uarm_L", -36, 0, 6); _rot(pb, "farm_L", -48 - 8 * math.sin(a), 0, -16)
        _rot(pb, "prop_hold", 12 * math.sin(a), 18 * math.cos(a), 0)

    def anim_walk(t, f, pb):
        _std_human_walk(t, pb, stride=25, arm_sw=12, lean=5)
        _rot(pb, "uarm_R", -34, 0, -8); _rot(pb, "farm_R", -42, 0, 10)  # carries timber steady

    def anim_run(t, f, pb):
        _std_human_run(t, pb, lean=16)
        _rot(pb, "uarm_R", -44, 0, -6); _rot(pb, "farm_R", -54, 0, 12)  # protects carried object

    def anim_notice(t, f, pb):
        k = min(1.0, t / 0.4)
        _rot(pb, "head", -6 * k, 20 * k, 0)
        _rot(pb, "uarm_R", -48 * k, 0, -8 * k)

    def anim_build_01(t, f, pb):
        # Place material onto ground
        k = math.sin(t * math.pi)
        _loc(pb, "pelvis", 0, -0.06 * k, -0.32 * k)
        _rot(pb, "thigh_L", -48 * k, 0, 0); _rot(pb, "shin_L", 52 * k, 0, 0)
        _rot(pb, "thigh_R", -48 * k, 0, 0); _rot(pb, "shin_R", 52 * k, 0, 0)
        _rot(pb, "spine_01", 34 * k, 0, 0)
        _rot(pb, "uarm_R", -56 * k, 0, -8 * k); _rot(pb, "uarm_L", -52 * k, 0, 8 * k)

    def anim_build_02(t, f, pb):
        # Assemble: crouched, methodical rhythmic hand/wrist fastening
        a = t * math.tau
        _loc(pb, "pelvis", 0, -0.04, -0.28)
        _rot(pb, "thigh_L", -46, 0, 0); _rot(pb, "shin_L", 52, 0, 0)
        _rot(pb, "thigh_R", -46, 0, 0); _rot(pb, "shin_R", 52, 0, 0)
        _rot(pb, "spine_01", 30, 0, 0); _rot(pb, "head", 20, 0, 0)
        _rot(pb, "uarm_R", -48 + 10 * math.sin(a * 2), 0, -8); _rot(pb, "farm_R", -40, 0, 16)
        _rot(pb, "uarm_L", -46 - 10 * math.sin(a * 2), 0, 8); _rot(pb, "farm_L", -42, 0, -16)

    def anim_build_03(t, f, pb):
        # Trap / snare preparation: places crossbar, pulls taut, checks alignment
        a = t * math.tau
        _loc(pb, "pelvis", 0, -0.06, -0.34)
        _rot(pb, "thigh_L", -56, 0, 0); _rot(pb, "shin_L", 62, 0, 0)
        _rot(pb, "thigh_R", -50, 0, 0); _rot(pb, "shin_R", 56, 0, 0)
        _rot(pb, "spine_01", 36, 8 * math.sin(a), 0)
        _rot(pb, "uarm_R", -58, 0, -10 + 10 * math.sin(a)); _rot(pb, "farm_R", -32, 0, 12)
        _rot(pb, "uarm_L", -54, 0, 10 - 10 * math.sin(a)); _rot(pb, "farm_L", -36, 0, -12)
        _rot(pb, "prop_hold", 16 * math.sin(a), 0, 20 * math.cos(a))

    def anim_attack(t, f, pb):
        # Swings held timber piece defensively/aggressively
        if t < 0.35:
            k = t / 0.35
            _rot(pb, "spine_01", -8 * k, 22 * k, 0)
            _rot(pb, "uarm_R", -68 * k, 0, -28 * k)
        elif t < 0.62:
            k = (t - 0.35) / 0.27
            _loc(pb, "pelvis", 0, -0.18 * k, -0.06 * k)
            _rot(pb, "spine_01", -8 + 30 * k, 22 - 48 * k, 0)
            _rot(pb, "uarm_R", -68 - 22 * k, 0, -28 + 56 * k)
        else:
            k = (t - 0.62) / 0.38
            _loc(pb, "pelvis", 0, -0.18 * (1 - k), -0.06 * (1 - k))
            _rot(pb, "spine_01", 22 * (1 - k), -26 * (1 - k), 0)

    def anim_recovery(t, f, pb):
        k = 1.0 - t
        _rot(pb, "spine_01", 16 * k, 0, 0)

    def anim_hit(t, f, pb):
        k = math.sin(t * math.pi)
        _rot(pb, "spine_01", -16 * k, 12 * k, 0)

    def anim_feed(t, f, pb):
        a = t * math.tau
        _loc(pb, "pelvis", 0, -0.04, -0.34)
        _rot(pb, "thigh_L", -54, 0, 0); _rot(pb, "shin_L", 60, 0, 0)
        _rot(pb, "thigh_R", -54, 0, 0); _rot(pb, "shin_R", 60, 0, 0)
        _rot(pb, "spine_01", 34, 0, 0); _rot(pb, "jaw", 18 + 16 * abs(math.sin(a * 2)), 0, 0)

    def anim_rest(t, f, pb):
        a = t * math.tau
        _loc(pb, "pelvis", 0, 0, -0.36)
        _rot(pb, "thigh_L", -64, 0, 0); _rot(pb, "shin_L", 68, 0, 0)
        _rot(pb, "thigh_R", -64, 0, 0); _rot(pb, "shin_R", 68, 0, 0)
        _rot(pb, "uarm_R", -32, 0, -6); _rot(pb, "farm_R", -42 + 6 * math.sin(a * 2), 0, 12)

    for aname, flen, fn, lp in [
        ("idle", 48, anim_idle, True),
        ("walk", 28, anim_walk, True),
        ("run", 20, anim_run, True),
        ("notice", 18, anim_notice, False),
        ("build_01", 34, anim_build_01, False),
        ("build_02", 40, anim_build_02, True),
        ("build_03", 44, anim_build_03, True),
        ("attack_primary", 22, anim_attack, False),
        ("attack_recovery", 14, anim_recovery, False),
        ("hit_front", 12, anim_hit, False),
        ("feed", 40, anim_feed, True),
        ("rest", 48, anim_rest, True),
    ]:
        create_action(arm, aname, flen, fn, loop=lp)
    arm.animation_data.action = bpy.data.actions["idle"]

    cam, target_z = setup_iso_camera(scene, cell_w=64, cell_h=96, bottom_pad_px=9, render_scale=2)
    aim_iso_camera(cam, 45.0, target_z)
    bp = ENEMIES_DIR / "blender_source/infected/infected_the_build.blend"
    bp.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(bp))
    export_creature_glb(arm, ENEMIES_DIR / "models_glb/infected/infected_the_build.glb")
    render_presentation_shots(scene, arm, cam, target_z, c_cyg, c_stu, RAW_DIR / "present", "infected_the_build", pres_scale=1.18)
    set_light_mode(scene, c_cyg, c_stu, "cygnus")
    render_8dir_action(scene, arm, cam, target_z, "idle", [1, 9, 17, 25, 33, 41], RAW_DIR / "infected_the_build/idle")
    render_8dir_action(scene, arm, cam, target_z, "walk", [1, 6, 11, 16, 21, 26], RAW_DIR / "infected_the_build/walk")
    render_8dir_action(scene, arm, cam, target_z, "build_01", [1, 7, 13, 19, 25, 31], RAW_DIR / "infected_the_build/build_01")
    render_8dir_action(scene, arm, cam, target_z, "build_03", [1, 9, 17, 25, 33, 41], RAW_DIR / "infected_the_build/build_03")
    print("Built infected_the_build (provisional) OK.")


# ==============================================================================
# 5. THEY SEE [PROVISIONAL] — SUSTAINED OBSERVATION & EYE TRACKING
# ==============================================================================
def build_they_see():
    scene = reset_scene()
    c_cyg, c_stu = setup_cygnus_lights(scene)
    set_light_mode(scene, c_cyg, c_stu, "cygnus")
    mat = make_atlas_material("TheySee_AtlasMat", TEX_DIR / "infected_the_see_atlas.png", roughness=0.92, specular=0.05)

    extra = [
        ("eye_L", "head", (0.042, -0.125, 1.675), (0.042, -0.155, 1.675)),
        ("eye_R", "head", (-0.042, -0.125, 1.675), (-0.042, -0.155, 1.675)),
    ]
    arm = build_armature("TheySee", _human_bones(extra_bones=extra))
    sb = SculptBuilder("TheySee")
    _build_human_mesh(sb, style="raincoat", eye_bones=True)
    mesh_obj = sb.build_object([mat], smooth=False)
    bind_mesh_to_armature(mesh_obj, arm)

    def anim_idle(t, f, pb):
        # Eerie stillness; eyes scan first, head follows subtly
        a = t * math.tau
        _rot(pb, "eye_L", 0, 22 * math.sin(a), 0); _rot(pb, "eye_R", 0, 22 * math.sin(a), 0)
        _rot(pb, "head", 0, 14 * math.sin(a - 0.5), 0)
        _rot(pb, "uarm_L", -4, 0, 4); _rot(pb, "uarm_R", -4, 0, -4)

    def anim_idle_v1(t, f, pb):
        # Locked Gaze: zero body movement, unwavering focus forward
        _rot(pb, "head", -4, 0, 0)
        _rot(pb, "spine_02", 4, 0, 0)

    def anim_walk(t, f, pb):
        _std_human_walk(t, pb, stride=24, arm_sw=14, lean=2)
        # Head locks to side mid-walk without slowing gait
        _rot(pb, "head", 0, 26 * math.sin(t * math.tau), 0)

    def anim_run(t, f, pb):
        _std_human_run(t, pb, lean=14)
        _rot(pb, "head", -10, 0, 0)

    def anim_notice(t, f, pb):
        k1 = min(1.0, t / 0.25)
        k2 = min(1.0, max(0.0, (t - 0.15) / 0.35))
        _rot(pb, "eye_L", 0, 26 * k1, 0); _rot(pb, "eye_R", 0, 26 * k1, 0)
        _rot(pb, "head", -4 * k2, 26 * k2, 0)

    def anim_attack(t, f, pb):
        if t < 0.30:
            k = t / 0.30
            _rot(pb, "head", -6 * k, 0, 0)
            _loc(pb, "pelvis", 0, 0.06 * k, -0.08 * k)
        elif t < 0.58:
            k = (t - 0.30) / 0.28
            _loc(pb, "pelvis", 0, 0.06 - 0.30 * k, -0.08)
            _rot(pb, "spine_01", 26 * k, 0, 0)
            _rot(pb, "uarm_L", -80 * k, 0, -10 * k); _rot(pb, "uarm_R", -80 * k, 0, 10 * k)
            _rot(pb, "jaw", 34 * k, 0, 0)
        else:
            k = (t - 0.58) / 0.42
            _loc(pb, "pelvis", 0, -0.24 * (1 - k), -0.08 * (1 - k))
            _rot(pb, "spine_01", 26 * (1 - k), 0, 0)

    def anim_recovery(t, f, pb):
        k = 1.0 - t
        _rot(pb, "spine_01", 14 * k, 0, 0)

    def anim_hit(t, f, pb):
        k = math.sin(t * math.pi)
        _rot(pb, "spine_01", -16 * k, 12 * k, 0)
        _rot(pb, "head", 12 * k, -12 * k, 0)  # keeps eyes locked forward through hit!

    def anim_feed(t, f, pb):
        a = t * math.tau
        _loc(pb, "pelvis", 0, -0.04, -0.34)
        _rot(pb, "thigh_L", -56, 0, 0); _rot(pb, "shin_L", 62, 0, 0)
        _rot(pb, "thigh_R", -56, 0, 0); _rot(pb, "shin_R", 62, 0, 0)
        _rot(pb, "spine_01", 30, 0, 0); _rot(pb, "head", 10, 20 * math.sin(a), 0)

    def anim_rest(t, f, pb):
        _loc(pb, "pelvis", 0, 0, -0.36)
        _rot(pb, "thigh_L", -66, 0, 0); _rot(pb, "shin_L", 70, 0, 0)
        _rot(pb, "thigh_R", -66, 0, 0); _rot(pb, "shin_R", 70, 0, 0)
        _rot(pb, "head", -6, 18 * math.sin(t * math.tau), 0)

    def anim_special(t, f, pb):
        # Sustained Visual Tracking: tracks moving target 110 deg across without turning hips/feet!
        s = math.sin(t * math.tau)
        _rot(pb, "eye_L", 0, 24 * s, 0); _rot(pb, "eye_R", 0, 24 * s, 0)
        _rot(pb, "head", -4, 48 * s, 0)
        _rot(pb, "neck", 0, 22 * s, 0)
        _rot(pb, "spine_02", 0, 26 * s, 0)

    for aname, flen, fn, lp in [
        ("idle", 48, anim_idle, True),
        ("idle_variant_01", 48, anim_idle_v1, True),
        ("walk", 28, anim_walk, True),
        ("run", 20, anim_run, True),
        ("notice", 18, anim_notice, False),
        ("attack_primary", 22, anim_attack, False),
        ("attack_recovery", 14, anim_recovery, False),
        ("hit_front", 12, anim_hit, False),
        ("feed", 40, anim_feed, True),
        ("rest", 48, anim_rest, True),
        ("special", 48, anim_special, True),
    ]:
        create_action(arm, aname, flen, fn, loop=lp)
    arm.animation_data.action = bpy.data.actions["idle"]

    cam, target_z = setup_iso_camera(scene, cell_w=64, cell_h=96, bottom_pad_px=9, render_scale=2)
    aim_iso_camera(cam, 45.0, target_z)
    bp = ENEMIES_DIR / "blender_source/infected/infected_the_see.blend"
    bp.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(bp))
    export_creature_glb(arm, ENEMIES_DIR / "models_glb/infected/infected_the_see.glb")
    render_presentation_shots(scene, arm, cam, target_z, c_cyg, c_stu, RAW_DIR / "present", "infected_the_see", pres_scale=1.18)
    set_light_mode(scene, c_cyg, c_stu, "cygnus")
    render_8dir_action(scene, arm, cam, target_z, "idle", [1, 9, 17, 25, 33, 41], RAW_DIR / "infected_the_see/idle")
    render_8dir_action(scene, arm, cam, target_z, "walk", [1, 6, 11, 16, 21, 26], RAW_DIR / "infected_the_see/walk")
    render_8dir_action(scene, arm, cam, target_z, "attack_primary", [1, 5, 9, 13, 17, 20], RAW_DIR / "infected_the_see/attack_primary")
    render_8dir_action(scene, arm, cam, target_z, "special", [1, 9, 17, 25, 33, 41], RAW_DIR / "infected_the_see/special")
    print("Built infected_the_see (provisional) OK.")


# ==============================================================================
# 6. GLITCH — DIMENSIONAL INSTABILITY (Human mesh, CONSTANT stepped motion!)
# ==============================================================================
def build_glitch():
    scene = reset_scene()
    c_cyg, c_stu = setup_cygnus_lights(scene)
    set_light_mode(scene, c_cyg, c_stu, "cygnus")
    mat = make_atlas_material("Glitch_AtlasMat", TEX_DIR / "infected_glitch_atlas.png", roughness=0.92, specular=0.05)

    # Coherent recognisably human rig & hoodie mesh (NO hologram/neon) with slight off-kilter tension
    arm = build_armature("Glitch", _human_bones(sh_l_dz=0.015, sh_r_dz=-0.015))
    sb = SculptBuilder("Glitch")
    _build_human_mesh(sb, style="hoodie", sh_l_dz=0.015, sh_r_dz=-0.015)
    mesh_obj = sb.build_object([mat], smooth=False)
    bind_mesh_to_armature(mesh_obj, arm)

    # Stepped CONSTANT interpolation gives real biological/spatial micro-discontinuity in both Blender & glTF!
    def anim_idle(t, f, pb):
        # Mostly frozen tense stillness interrupted by 2 abrupt micro-twitch snaps
        _rot(pb, "spine_01", 6, 0, 0)
        _rot(pb, "uarm_L", -12, 0, 6); _rot(pb, "uarm_R", -12, 0, -6)
        if 0.28 <= t < 0.36:
            _loc(pb, "pelvis", 0.04, 0, -0.02)
            _rot(pb, "head", -14, 24, -18)
            _rot(pb, "spine_02", 0, -12, 8)
        elif 0.72 <= t < 0.80:
            _loc(pb, "pelvis", -0.05, -0.03, 0.0)
            _rot(pb, "head", 12, -26, 20)
            _rot(pb, "uarm_R", -38, 0, -14)

    def anim_idle_v1(t, f, pb):
        # Micro-twitch burst (high tension tremors)
        if int(t * 12) % 3 == 1:
            _rot(pb, "head", -16, 28, -22); _rot(pb, "clav_R", 0, 0, -14)
        elif int(t * 12) % 3 == 2:
            _rot(pb, "head", 14, -22, 18); _loc(pb, "pelvis", 0.04, 0, -0.03)

    def anim_idle_v2(t, f, pb):
        # Abrupt stillness-to-offset hold
        if t < 0.5:
            _rot(pb, "spine_01", 8, 0, 0)
        else:
            _loc(pb, "pelvis", -0.08, -0.05, -0.04)
            _rot(pb, "spine_01", 16, 14, -6); _rot(pb, "head", -10, -14, 14)

    def anim_walk(t, f, pb):
        # Discontinuous stepped gait (snaps cleanly between stride poses!)
        q = math.floor(t * 6.0) / 6.0
        _std_human_walk(q, pb, stride=28, arm_sw=18, lean=10)
        if int(t * 6.0) == 3:
            _rot(pb, "head", -12, 22, -16)

    def anim_run(t, f, pb):
        # Hyper-rapid snapped sprints
        q = math.floor(t * 6.0) / 6.0
        _std_human_run(q, pb, lean=24)
        _loc(pb, "pelvis", 0.05 * math.sin(q * math.tau * 2), -0.08, -0.08)

    def anim_notice(t, f, pb):
        if t < 0.35:
            _rot(pb, "spine_01", 4, 0, 0)
        else:
            # Instantaneous zero-transition snap toward target!
            _rot(pb, "spine_01", 14, 24, 0)
            _rot(pb, "head", -12, 24, -14)
            _rot(pb, "uarm_L", -36, 0, 8); _rot(pb, "uarm_R", -42, 0, -8)

    def anim_attack(t, f, pb):
        # Displacement Strike: tense freeze -> instant snap forward & strike -> instant snap back!
        if t < 0.25:
            _rot(pb, "spine_01", 10, 0, 0); _rot(pb, "head", -12, 16, -12)
        elif t < 0.42:
            _loc(pb, "pelvis", -0.10, -0.16, -0.08)
            _rot(pb, "spine_01", 20, -18, 0); _rot(pb, "uarm_R", -68, 0, -16)
        elif t < 0.68:
            _loc(pb, "pelvis", 0.06, -0.34, -0.10)
            _rot(pb, "spine_01", 32, 24, 0)
            _rot(pb, "uarm_L", -86, 0, -14); _rot(pb, "uarm_R", -84, 0, 14)
            _rot(pb, "head", -14, -16, 18); _rot(pb, "jaw", 36, 0, 0)
        else:
            _loc(pb, "pelvis", 0, -0.06, -0.02)
            _rot(pb, "spine_01", 8, 0, 0); _rot(pb, "head", 6, -12, 10)

    def anim_attack_double(t, f, pb):
        # Double Displacement Strike (left snap -> right snap -> recovery)
        if t < 0.30:
            _loc(pb, "pelvis", -0.16, -0.18, -0.08)
            _rot(pb, "spine_01", 24, -26, 0); _rot(pb, "uarm_L", -84, 0, -18)
        elif t < 0.65:
            _loc(pb, "pelvis", 0.16, -0.30, -0.10)
            _rot(pb, "spine_01", 28, 28, 0); _rot(pb, "uarm_R", -86, 0, 18)
        else:
            _loc(pb, "pelvis", 0, 0, 0); _rot(pb, "head", -10, 18, -14)

    def anim_recovery(t, f, pb):
        if t < 0.4:
            _rot(pb, "head", 14, -20, 18); _rot(pb, "spine_01", 12, -10, 0)
        elif t < 0.7:
            _rot(pb, "head", -10, 16, -12); _rot(pb, "spine_01", 6, 8, 0)
        else:
            _rot(pb, "spine_01", 6, 0, 0)

    def anim_hit(t, f, pb):
        if t < 0.5:
            _loc(pb, "pelvis", 0.08, 0.10, -0.04)
            _rot(pb, "spine_01", -20, 18, -12); _rot(pb, "head", -18, -22, 20)
        else:
            _loc(pb, "pelvis", -0.04, 0.02, 0); _rot(pb, "spine_01", 8, 0, 0)

    def anim_feed(t, f, pb):
        _loc(pb, "pelvis", 0, -0.04, -0.34)
        _rot(pb, "thigh_L", -56, 0, 0); _rot(pb, "shin_L", 62, 0, 0)
        _rot(pb, "thigh_R", -56, 0, 0); _rot(pb, "shin_R", 62, 0, 0)
        _rot(pb, "spine_01", 34, 0, 0)
        if int(t * 6) % 2 == 0:
            _rot(pb, "head", 22, 14, -12); _rot(pb, "jaw", 32, 0, 0)
        else:
            _rot(pb, "head", 8, -18, 16); _rot(pb, "jaw", 10, 0, 0)

    def anim_rest(t, f, pb):
        _loc(pb, "pelvis", 0, 0, -0.36)
        _rot(pb, "thigh_L", -64, 0, 0); _rot(pb, "shin_L", 68, 0, 0)
        _rot(pb, "thigh_R", -64, 0, 0); _rot(pb, "shin_R", 68, 0, 0)
        if 0.65 < t < 0.78:
            _rot(pb, "head", -16, 26, -20)

    def anim_special(t, f, pb):
        # Barrier Crossing Sequence: faces barrier -> loses continuity (snaps compressed/shifted) ->
        # reappears cleanly forward past barrier plane -> snaps stabilized!
        if t < 0.25:
            _loc(pb, "pelvis", 0, 0.18, 0)
            _rot(pb, "spine_01", 10, 0, 0); _rot(pb, "uarm_L", -36, 0, 6); _rot(pb, "uarm_R", -36, 0, -6)
        elif t < 0.42:
            _loc(pb, "pelvis", 0.08, 0.10, -0.06)
            _rot(pb, "spine_01", 18, -22, 10); _rot(pb, "head", -18, 28, -22)
        elif t < 0.65:
            # Discontinuous spatial leap across the barrier!
            _loc(pb, "pelvis", -0.06, -0.26, -0.08)
            _rot(pb, "spine_01", 24, 20, -10); _rot(pb, "head", 14, -24, 18)
            _rot(pb, "thigh_L", 34, 0, 0); _rot(pb, "thigh_R", -28, 0, 0)
        elif t < 0.82:
            _loc(pb, "pelvis", 0.03, -0.28, -0.03)
            _rot(pb, "spine_01", 10, -8, 4); _rot(pb, "head", -12, 16, -12)
        else:
            _loc(pb, "pelvis", 0, -0.24, 0)
            _rot(pb, "spine_01", 6, 0, 0); _rot(pb, "head", 0, 0, 0)

    for aname, flen, fn, lp in [
        ("idle", 36, anim_idle, True),
        ("idle_variant_01", 28, anim_idle_v1, True),
        ("idle_variant_02", 32, anim_idle_v2, True),
        ("walk", 24, anim_walk, True),
        ("run", 18, anim_run, True),
        ("notice", 16, anim_notice, False),
        ("attack_primary", 22, anim_attack, False),
        ("attack_secondary", 24, anim_attack_double, False),
        ("attack_recovery", 16, anim_recovery, False),
        ("hit_front", 12, anim_hit, False),
        ("feed", 30, anim_feed, True),
        ("rest", 36, anim_rest, True),
        ("special", 32, anim_special, False),
    ]:
        create_action(arm, aname, flen, fn, loop=lp, interp='CONSTANT')
    arm.animation_data.action = bpy.data.actions["idle"]

    cam, target_z = setup_iso_camera(scene, cell_w=64, cell_h=96, bottom_pad_px=9, render_scale=2)
    aim_iso_camera(cam, 45.0, target_z)
    bp = ENEMIES_DIR / "blender_source/infected/infected_glitch.blend"
    bp.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(bp))
    export_creature_glb(arm, ENEMIES_DIR / "models_glb/infected/infected_glitch.glb")
    render_presentation_shots(scene, arm, cam, target_z, c_cyg, c_stu, RAW_DIR / "present", "infected_glitch", pres_scale=1.18)
    set_light_mode(scene, c_cyg, c_stu, "cygnus")
    render_8dir_action(scene, arm, cam, target_z, "idle", [1, 7, 13, 19, 25, 31], RAW_DIR / "infected_glitch/idle")
    render_8dir_action(scene, arm, cam, target_z, "walk", [1, 5, 9, 13, 17, 21], RAW_DIR / "infected_glitch/walk")
    render_8dir_action(scene, arm, cam, target_z, "attack_primary", [1, 5, 9, 12, 16, 20], RAW_DIR / "infected_glitch/attack_primary")
    render_8dir_action(scene, arm, cam, target_z, "special", [1, 7, 12, 17, 23, 29], RAW_DIR / "infected_glitch/special")
    print("Built infected_glitch OK.")


if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else ["all"]
    targets = set(argv)
    if "all" in targets or "think" in targets:
        build_they_think()
    if "all" in targets or "talk" in targets:
        build_they_talk_expanded()
    if "all" in targets or "trick" in targets:
        build_they_trick()
    if "all" in targets or "build" in targets:
        build_they_build()
    if "all" in targets or "see" in targets:
        build_they_see()
    if "all" in targets or "glitch" in targets:
        build_glitch()
