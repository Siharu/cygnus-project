"""
Stage 1 & Stage 2 Prototype Creature Builder (Blender 4.0.2).

Builds 4 distinct, fully rigged, multi-action 3D creatures with custom armatures,
pixel-art UV atlases, editable .blend files, glTF 2.0 .glb exports,
8-direction isometric sprite renders (N..NW), and Studio / Cygnus / Clay presentation renders:
  1. husk_skoth       (64x96)  — Human-looking Husk, early unstable rejection
  2. husk_jawie       (96x96)  — Heavy non-human aggressive Husk, split crushing jaw & ram arm
  3. infected_the_talk(64x96)  — Human-looking Infected, eyeshine & black bite scar tells
  4. ghuul_specimen_b (96x112) — Open-back threadbound Ghuul (pure white + Obsedia brown-hair state)

Run via:
  blender --background --python tools/blender_creatures/build_prototypes.py -- [all|skoth|jawie|talk|ghuul_b]
"""
import json
import math
import sys
from pathlib import Path

ROOT = Path("/home/antigravity/Siharu/cygnus-project")
sys.path.insert(0, str(ROOT / "tools/blender_creatures"))

import bpy
from mathutils import Vector
from core import (
    SculptBuilder, reset_scene, make_atlas_material, build_armature,
    bind_mesh_to_armature, create_action, setup_cygnus_lights, set_light_mode,
    setup_iso_camera, aim_iso_camera, export_creature_glb,
    render_8dir_action, render_presentation_shots,
)

ENEMIES_DIR = ROOT / "assets/enemies"
TEX_DIR = ENEMIES_DIR / "textures"
RAW_DIR = ROOT / ".tmp_creature_renders"  # cleaned up after sheet assembly


def _rad(deg):
    return math.radians(deg)


def _set_rot(pbones, name, rx=0.0, ry=0.0, rz=0.0):
    if name in pbones:
        pbones[name].rotation_euler = (_rad(rx), _rad(ry), _rad(rz))


def _set_loc(pbones, name, lx=0.0, ly=0.0, lz=0.0):
    if name in pbones:
        pbones[name].location = (lx, ly, lz)


# ==============================================================================
# 1. SKOTH — THE FIRST REJECTION (Human-looking Husk, unstable & failing)
# ==============================================================================
def build_skoth():
    scene = reset_scene()
    c_cyg, c_stu = setup_cygnus_lights(scene)
    set_light_mode(scene, c_cyg, c_stu, "cygnus")

    mat = make_atlas_material("Skoth_AtlasMat", TEX_DIR / "husk_skoth_atlas.png", roughness=0.93, specular=0.05)

    # Custom unstable human armature: right shoulder visibly dropped, cervical kink left
    bones = [
        ("root",     None,       (0.0, 0.0, 0.0),      (0.0, 0.0, 0.25)),
        ("pelvis",   "root",     (0.0, 0.0, 0.90),     (0.02, -0.01, 1.04)),
        ("spine_01", "pelvis",   (0.02, -0.01, 1.04),  (0.03, -0.04, 1.24)),
        ("spine_02", "spine_01", (0.03, -0.04, 1.24),  (0.01, -0.09, 1.44)),
        ("neck_01",  "spine_02", (0.01, -0.09, 1.44),  (0.04, -0.13, 1.54)),
        ("head",     "neck_01",  (0.04, -0.13, 1.54),  (0.07, -0.16, 1.80)),
        ("jaw",      "head",     (0.05, -0.19, 1.60),  (0.05, -0.25, 1.55)),
        # Left arm (higher shoulder, clenched spasm bend)
        ("clav_L",   "spine_02", (0.04, -0.08, 1.41),  (0.20, -0.07, 1.43)),
        ("uarm_L",   "clav_L",   (0.20, -0.07, 1.43),  (0.28, -0.09, 1.15)),
        ("farm_L",   "uarm_L",   (0.28, -0.09, 1.15),  (0.24, -0.24, 0.96)),
        ("hand_L",   "farm_L",   (0.24, -0.24, 0.96),  (0.22, -0.31, 0.86)),
        # Right arm (dropped 10cm shoulder, elongated dragging arm hanging past knee!)
        ("clav_R",   "spine_02", (-0.02, -0.08, 1.38), (-0.21, -0.09, 1.32)),
        ("uarm_R",   "clav_R",   (-0.21, -0.09, 1.32), (-0.27, -0.10, 0.96)),
        ("farm_R",   "uarm_R",   (-0.27, -0.10, 0.96), (-0.26, -0.16, 0.62)),
        ("hand_R",   "farm_R",   (-0.26, -0.16, 0.62), (-0.25, -0.19, 0.46)),
        # Legs (slightly knock-kneed, uneven stance)
        ("thigh_L",  "pelvis",   (0.11, 0.00, 0.88),   (0.10, -0.05, 0.47)),
        ("shin_L",   "thigh_L",  (0.10, -0.05, 0.47),  (0.13, 0.02, 0.09)),
        ("foot_L",   "shin_L",   (0.13, 0.02, 0.09),   (0.14, -0.14, 0.04)),
        ("thigh_R",  "pelvis",   (-0.11, 0.01, 0.86),  (-0.09, -0.04, 0.46)),
        ("shin_R",   "thigh_R",  (-0.09, -0.04, 0.46), (-0.12, 0.04, 0.09)),
        ("foot_R",   "shin_R",   (-0.12, 0.04, 0.09),  (-0.12, -0.12, 0.04)),
    ]
    arm = build_armature("Skoth", bones)

    sb = SculptBuilder("Skoth")
    # Swatches: (0,0) skin, (1,0) dark eye/mouth, (2,0) slate coat, (3,0) brown pants,
    #           (0,1) undershirt, (1,1) matted hair, (2,1) bruised flesh, (3,1) boots, (0,2) bone rib

    # Pelvis & torn coat hem (asymmetric hanging ragged coat skirt)
    sb.add_loft([
        {'pos': (0.00, 0.01, 0.72),  'rx': 0.21, 'ry': 0.15, 'w': {'pelvis': 0.85, 'thigh_L': 0.08, 'thigh_R': 0.07}},
        {'pos': (0.00, 0.00, 0.88),  'rx': 0.19, 'ry': 0.13, 'w': {'pelvis': 1.0}},
        {'pos': (0.02, -0.01, 1.04), 'rx': 0.17, 'ry': 0.12, 'w': {'pelvis': 0.5, 'spine_01': 0.5}},
        {'pos': (0.03, -0.04, 1.22), 'rx': 0.20, 'ry': 0.14, 'w': {'spine_01': 0.55, 'spine_02': 0.45}},
        {'pos': (0.01, -0.08, 1.40), 'rx': 0.23, 'ry': 0.15, 'w': {'spine_02': 1.0}},
        {'pos': (0.01, -0.09, 1.46), 'rx': 0.14, 'ry': 0.11, 'w': {'spine_02': 0.7, 'neck_01': 0.3}},
    ], (2, 0), segs=12)

    # Exposed dirty undershirt + bruised ribs peeking through torn chest/left flank
    sb.add_loft([
        {'pos': (0.02, -0.08, 1.02), 'rx': 0.11, 'ry': 0.08, 'w': {'spine_01': 0.8, 'pelvis': 0.2}},
        {'pos': (0.03, -0.10, 1.24), 'rx': 0.12, 'ry': 0.09, 'w': {'spine_01': 0.4, 'spine_02': 0.6}},
        {'pos': (0.01, -0.13, 1.40), 'rx': 0.10, 'ry': 0.07, 'w': {'spine_02': 1.0}},
    ], (0, 1), segs=8)
    # Torn bruised flank & two subtle rib ridges
    sb.add_box((0.14, -0.09, 1.17), (0.07, 0.09, 0.14), (0, 0.15, 0.3), (2, 1), {'spine_01': 0.6, 'spine_02': 0.4})
    for rz in (1.13, 1.18, 1.22):
        sb.add_box((0.16, -0.10, rz), (0.05, 0.06, 0.018), (0.1, 0.2, 0.35), (0, 2), {'spine_01': 0.5, 'spine_02': 0.5})

    # Raised disheveled coat collar
    sb.add_loft([
        {'pos': (0.01, -0.08, 1.42), 'rx': 0.15, 'ry': 0.13, 'w': {'spine_02': 0.85, 'neck_01': 0.15}},
        {'pos': (0.02, -0.08, 1.53), 'rx': 0.14, 'ry': 0.12, 'w': {'neck_01': 0.7, 'spine_02': 0.3}},
    ], (2, 0), segs=10, cap_end=False)

    # Kinked thin neck
    sb.add_limb_chain(
        [(0.01, -0.09, 1.44), (0.03, -0.12, 1.52), (0.05, -0.14, 1.59)],
        [0.068, 0.056, 0.060], (0, 0),
        [{'spine_02': 0.4, 'neck_01': 0.6}, {'neck_01': 0.8, 'head': 0.2}, {'neck_01': 0.3, 'head': 0.7}],
        segs=8,
    )

    # Gaunt asymmetric head (slight sideways tilt)
    sb.add_loft([
        {'pos': (0.05, -0.14, 1.57), 'rx': 0.085, 'ry': 0.095, 'w': {'head': 0.8, 'jaw': 0.2}},
        {'pos': (0.06, -0.15, 1.65), 'rx': 0.115, 'ry': 0.125, 'w': {'head': 1.0}},
        {'pos': (0.07, -0.16, 1.74), 'rx': 0.120, 'ry': 0.130, 'w': {'head': 1.0}},
        {'pos': (0.07, -0.15, 1.81), 'rx': 0.085, 'ry': 0.095, 'w': {'head': 1.0}},
    ], (0, 0), segs=10)
    # Slack crooked jaw
    sb.add_box((0.055, -0.21, 1.59), (0.09, 0.09, 0.065), (0.14, 0.08, -0.06), (0, 0), {'jaw': 0.85, 'head': 0.15}, taper_top=1.15)
    # Sunken dark eyes & slack mouth hollow
    sb.add_box((0.02, -0.26, 1.69), (0.042, 0.025, 0.032), (0, 0, 0.15), (1, 0), {'head': 1.0})
    sb.add_box((0.10, -0.26, 1.68), (0.042, 0.025, 0.032), (0, 0, -0.15), (1, 0), {'head': 1.0})
    sb.add_box((0.055, -0.255, 1.60), (0.058, 0.025, 0.036), (0.1, 0, 0), (1, 0), {'jaw': 0.7, 'head': 0.3})
    # Matted dark hair clumps
    sb.add_loft([
        {'pos': (0.07, -0.13, 1.67), 'rx': 0.135, 'ry': 0.135, 'w': {'head': 1.0}},
        {'pos': (0.07, -0.14, 1.77), 'rx': 0.140, 'ry': 0.142, 'w': {'head': 1.0}},
        {'pos': (0.07, -0.14, 1.84), 'rx': 0.105, 'ry': 0.110, 'w': {'head': 1.0}},
    ], (1, 1), segs=10)
    for hx, hy, hz, r in [(0.15, -0.14, 1.64, 0.035), (-0.03, -0.13, 1.66, 0.035), (0.06, -0.05, 1.63, 0.045)]:
        sb.add_spike((hx, hy, hz + 0.06), (hx * 1.15, hy - 0.02, hz - 0.06), r, (1, 1), {'head': 1.0})

    # Left arm (spasmed higher, coat sleeve + pale clenched hand)
    sb.add_limb_chain(
        [(0.16, -0.08, 1.42), (0.23, -0.08, 1.31), (0.28, -0.09, 1.15), (0.25, -0.19, 1.02), (0.24, -0.24, 0.96)],
        [0.085, 0.072, 0.062, 0.054, 0.044], (2, 0),
        [{'clav_L': 0.7, 'uarm_L': 0.3}, {'uarm_L': 1.0}, {'uarm_L': 0.5, 'farm_L': 0.5}, {'farm_L': 0.9, 'hand_L': 0.1}, {'farm_L': 0.3, 'hand_L': 0.7}],
        segs=8,
    )
    sb.add_box((0.23, -0.28, 0.90), (0.065, 0.085, 0.09), (0.35, 0, -0.2), (0, 0), {'hand_L': 1.0})
    for fi in (-0.022, 0.0, 0.022):
        sb.add_spike((0.23 + fi, -0.30, 0.87), (0.22 + fi, -0.34, 0.80), 0.015, (0, 0), {'hand_L': 1.0})

    # Right arm (dropped shoulder, disturbingly elongated & dragging past knee!)
    sb.add_limb_chain(
        [(-0.16, -0.08, 1.35), (-0.23, -0.09, 1.18), (-0.27, -0.10, 0.96), (-0.27, -0.13, 0.78), (-0.26, -0.16, 0.62)],
        [0.082, 0.066, 0.056, 0.048, 0.040], (2, 0),
        [{'clav_R': 0.7, 'uarm_R': 0.3}, {'uarm_R': 1.0}, {'uarm_R': 0.5, 'farm_R': 0.5}, {'farm_R': 0.9, 'hand_R': 0.1}, {'farm_R': 0.3, 'hand_R': 0.7}],
        segs=8,
    )
    # Exposed bruised pale forearm cuff + oversized gaunt dragging hand
    sb.add_box((-0.255, -0.175, 0.55), (0.062, 0.085, 0.11), (0.2, 0.1, 0), (2, 1), {'hand_R': 1.0})
    for fi in (-0.022, 0.0, 0.022):
        sb.add_spike((-0.255 + fi, -0.19, 0.50), (-0.25 + fi * 1.2, -0.22, 0.41), 0.014, (0, 0), {'hand_R': 1.0})

    # Legs (worn trousers + dark scuffed boots, knock-kneed stance)
    for side, sgn in (("L", 1), ("R", -1)):
        hip_z = 0.88 if sgn > 0 else 0.86
        sb.add_limb_chain(
            [(0.11 * sgn, 0.00, hip_z), (0.10 * sgn, -0.03, 0.67), (0.095 * sgn, -0.045, 0.47),
             (0.115 * sgn, -0.01, 0.27), (0.125 * sgn, 0.025, 0.11)],
            [0.092, 0.078, 0.066, 0.060, 0.052], (3, 0),
            [{f'pelvis': 0.35, f'thigh_{side}': 0.65}, {f'thigh_{side}': 1.0},
             {f'thigh_{side}': 0.5, f'shin_{side}': 0.5}, {f'shin_{side}': 1.0},
             {f'shin_{side}': 0.65, f'foot_{side}': 0.35}],
            segs=8,
        )
        sb.add_box((0.13 * sgn, -0.04, 0.055), (0.105, 0.22, 0.11), (0, 0, -0.10 * sgn), (3, 1), {f'foot_{side}': 1.0}, taper_top=0.82)

    mesh_obj = sb.build_object([mat], smooth=False)
    bind_mesh_to_armature(mesh_obj, arm)

    # ---- 30-FPS Animations (Skoth: failing balance, erratic twitches, clumsy lunge) ----
    def anim_idle(t, f, pb):
        a = t * math.tau
        tw = math.sin(a * 3.0) ** 3  # sharp involuntary micro-twitch!
        _set_loc(pb, "pelvis", 0.015 * math.sin(a), 0, -0.018 * abs(math.sin(a)))
        _set_rot(pb, "spine_01", 6 + 3 * math.sin(a), 4 * math.sin(a + 0.5), 3)
        _set_rot(pb, "spine_02", 8 + 4 * math.sin(a - 0.4), -3 + 3 * tw, -4)
        _set_rot(pb, "neck_01", 10 + 8 * tw, 12 + 5 * math.sin(a), -8)
        _set_rot(pb, "head", -6 + 10 * tw, 8 * math.cos(a), 12 * tw)
        _set_rot(pb, "jaw", 14 + 8 * math.sin(a * 2.0), 0, 0)
        _set_rot(pb, "uarm_L", -12 + 5 * math.sin(a), 0, 8)
        _set_rot(pb, "farm_L", -24 + 8 * tw, 0, 0)
        _set_rot(pb, "uarm_R", 8 + 6 * math.sin(a + 1.0), 0, -6)
        _set_rot(pb, "farm_R", -6 + 5 * math.sin(a), 0, 0)

    def anim_walk(t, f, pb):
        a = t * math.tau
        s = math.sin(a)
        c = math.cos(a)
        # Asymmetric limping drag: right leg drags behind, then jerks forward
        _set_loc(pb, "pelvis", 0.04 * s, 0, -0.05 + 0.035 * abs(c))
        _set_rot(pb, "pelvis", 5, 7 * s, 6 * c)
        _set_rot(pb, "spine_01", 10 + 4 * abs(s), -8 * s, 4)
        _set_rot(pb, "spine_02", 12, -5 * s, -6 * c)
        _set_rot(pb, "neck_01", 8, 12 + 9 * c, -8 * s)
        _set_rot(pb, "head", -8 + 6 * s, 10 * s, 6)
        _set_rot(pb, "jaw", 18 + 6 * abs(s), 0, 0)
        _set_rot(pb, "thigh_L", 28 * s, 0, 0)
        _set_rot(pb, "shin_L", -max(0.0, -34 * c) - 8, 0, 0)
        _set_rot(pb, "thigh_R", -22 * s - 6, 0, -4)
        _set_rot(pb, "shin_R", -max(0.0, 26 * c) - 12, 0, 0)
        _set_rot(pb, "uarm_L", -22 * s - 14, 0, 10)
        _set_rot(pb, "farm_L", -30, 0, 0)
        _set_rot(pb, "uarm_R", 26 * s + 10, 0, -8)
        _set_rot(pb, "farm_R", -12 + 10 * c, 0, 0)

    def anim_run(t, f, pb):
        a = t * math.tau
        s, c = math.sin(a), math.cos(a)
        _set_loc(pb, "pelvis", 0.05 * s, -0.06, -0.09 + 0.06 * abs(c))
        _set_rot(pb, "spine_01", 22, -10 * s, 6 * c)
        _set_rot(pb, "spine_02", 18, 8 * s, -8 * c)
        _set_rot(pb, "head", -16, 14 * s, 10 * c)
        _set_rot(pb, "jaw", 28, 0, 0)
        _set_rot(pb, "thigh_L", 42 * s, 0, 0)
        _set_rot(pb, "shin_L", -max(0.0, -52 * c) - 10, 0, 0)
        _set_rot(pb, "thigh_R", -38 * s, 0, 0)
        _set_rot(pb, "shin_R", -max(0.0, 48 * c) - 14, 0, 0)
        _set_rot(pb, "uarm_L", -44 * s - 28, 0, 18)
        _set_rot(pb, "uarm_R", 42 * s - 12, 0, -20)

    def anim_attack(t, f, pb):
        # 0..0.3 anticipation pullback -> 0.3..0.6 desperate lunge grab & bite -> 0.6..1.0 stumble recoil
        if t < 0.30:
            k = t / 0.30
            _set_loc(pb, "pelvis", 0, 0.08 * k, -0.06 * k)
            _set_rot(pb, "spine_01", -12 * k, 0, -10 * k)
            _set_rot(pb, "spine_02", -10 * k, 0, -8 * k)
            _set_rot(pb, "head", -14 * k, 12 * k, 0)
            _set_rot(pb, "jaw", 36 * k, 0, 0)
            _set_rot(pb, "uarm_L", -55 * k, 0, 22 * k)
            _set_rot(pb, "uarm_R", -65 * k, 0, -24 * k)
        elif t < 0.62:
            k = (t - 0.30) / 0.32
            _set_loc(pb, "pelvis", 0, 0.08 - 0.24 * k, -0.06 - 0.04 * k)
            _set_rot(pb, "spine_01", -12 + 44 * k, 0, -10 + 18 * k)
            _set_rot(pb, "spine_02", -10 + 30 * k, 0, -8 + 14 * k)
            _set_rot(pb, "head", -14 + 26 * k, 12 * (1 - k), 0)
            _set_rot(pb, "jaw", 36 - 30 * max(0.0, (k - 0.5) * 2), 0, 0)
            _set_rot(pb, "uarm_L", -55 - 30 * k, 0, 22 - 26 * k)
            _set_rot(pb, "uarm_R", -65 - 35 * k, 0, -24 + 28 * k)
        else:
            k = (t - 0.62) / 0.38
            _set_loc(pb, "pelvis", 0.04 * math.sin(k * math.pi), -0.16 * (1 - k), -0.10 * (1 - k))
            _set_rot(pb, "spine_01", 32 * (1 - k), 0, 8 * (1 - k))
            _set_rot(pb, "spine_02", 20 * (1 - k), 0, 6 * (1 - k))
            _set_rot(pb, "uarm_L", -85 * (1 - k), 0, -4 * (1 - k))
            _set_rot(pb, "uarm_R", -100 * (1 - k), 0, 4 * (1 - k))

    def anim_recovery(t, f, pb):
        k = math.sin(t * math.pi)
        _set_loc(pb, "pelvis", 0.06 * k, 0.05 * k, -0.07 * k)
        _set_rot(pb, "spine_01", 18 * (1 - t), 14 * k, 0)
        _set_rot(pb, "uarm_L", -20 * k, 0, 28 * k)
        _set_rot(pb, "uarm_R", -15 * k, 0, -32 * k)

    def anim_hit(t, f, pb):
        k = math.sin(t * math.pi)
        _set_loc(pb, "pelvis", -0.05 * k, 0.14 * k, -0.05 * k)
        _set_rot(pb, "spine_01", -24 * k, -14 * k, 12 * k)
        _set_rot(pb, "head", -28 * k, 18 * k, -16 * k)
        _set_rot(pb, "jaw", 34 * k, 0, 0)
        _set_rot(pb, "uarm_L", -35 * k, 0, 35 * k)
        _set_rot(pb, "uarm_R", -25 * k, 0, -35 * k)

    def anim_feed(t, f, pb):
        a = t * math.tau
        _set_loc(pb, "pelvis", 0, -0.08, -0.34)
        _set_rot(pb, "thigh_L", -48, 0, 0); _set_rot(pb, "shin_L", 64, 0, 0)
        _set_rot(pb, "thigh_R", -44, 0, 0); _set_rot(pb, "shin_R", 58, 0, 0)
        _set_rot(pb, "spine_01", 44 + 8 * math.sin(a * 2), 6 * math.sin(a), 0)
        _set_rot(pb, "spine_02", 26 + 6 * math.cos(a * 2), 0, 0)
        _set_rot(pb, "head", 18 + 14 * math.sin(a * 2), 0, 0)
        _set_rot(pb, "jaw", 26 + 18 * math.sin(a * 2), 0, 0)
        _set_rot(pb, "uarm_L", -52, 0, -10); _set_rot(pb, "uarm_R", -42, 0, 12)

    def anim_rest(t, f, pb):
        a = t * math.tau
        _set_loc(pb, "pelvis", 0.03, 0.02, -0.42)
        _set_rot(pb, "thigh_L", -62, 0, 12); _set_rot(pb, "shin_L", 86, 0, 0)
        _set_rot(pb, "thigh_R", -55, 0, -14); _set_rot(pb, "shin_R", 78, 0, 0)
        _set_rot(pb, "spine_01", 28 + 3 * math.sin(a), 8, 0)
        _set_rot(pb, "head", 22 + 5 * (math.sin(a * 2) ** 3), 14, 0)
        _set_rot(pb, "uarm_R", -12, 0, -18)

    def anim_obsedia(t, f, pb):
        a = t * math.tau
        _set_rot(pb, "spine_01", -6 + 1.5 * math.sin(a), 0, 0)
        _set_rot(pb, "spine_02", -8, 0, 0)
        _set_rot(pb, "neck_01", -18, 0, 0)
        _set_rot(pb, "head", -24 + 2 * math.sin(a), 4, 0)
        _set_rot(pb, "jaw", 8, 0, 0)

    actions = [
        ("idle", 24, anim_idle, True),
        ("walk", 24, anim_walk, True),
        ("run", 18, anim_run, True),
        ("attack_primary", 20, anim_attack, False),
        ("attack_recovery", 14, anim_recovery, False),
        ("hit", 12, anim_hit, False),
        ("feed", 24, anim_feed, True),
        ("rest", 24, anim_rest, True),
        ("obsedia_idle", 24, anim_obsedia, True),
    ]
    for aname, flen, fn, lp in actions:
        create_action(arm, aname, flen, fn, loop=lp)
    arm.animation_data.action = bpy.data.actions["idle"]

    cam, target_z = setup_iso_camera(scene, cell_w=64, cell_h=96, bottom_pad_px=7, render_scale=2)
    aim_iso_camera(cam, 45.0, target_z)

    blend_path = ENEMIES_DIR / "blender_source/husks/husk_skoth.blend"
    blend_path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(blend_path))
    export_creature_glb(arm, ENEMIES_DIR / "models_glb/husks/husk_skoth.glb")

    render_presentation_shots(scene, arm, cam, target_z, c_cyg, c_stu, RAW_DIR / "present", "husk_skoth")
    set_light_mode(scene, c_cyg, c_stu, "cygnus")
    # Render 8-direction sprite sequences for key animations
    render_8dir_action(scene, arm, cam, target_z, "idle", [1, 5, 9, 13, 17, 21], RAW_DIR / "husk_skoth/idle")
    render_8dir_action(scene, arm, cam, target_z, "walk", [1, 4, 7, 10, 13, 16, 19, 22], RAW_DIR / "husk_skoth/walk")
    render_8dir_action(scene, arm, cam, target_z, "attack_primary", [1, 5, 9, 13, 16, 20], RAW_DIR / "husk_skoth/attack_primary")
    print("Built husk_skoth OK.")


# ==============================================================================
# 2. JAWIE — AGGRESSIVE REJECTION (Massive split crushing jaw & battering-ram arm)
# ==============================================================================
def build_jawie():
    scene = reset_scene()
    c_cyg, c_stu = setup_cygnus_lights(scene)
    set_light_mode(scene, c_cyg, c_stu, "cygnus")

    mat = make_atlas_material("Jawie_AtlasMat", TEX_DIR / "husk_jawie_atlas.png", roughness=0.90, specular=0.07)

    # Custom heavy forward-loaded rig: massive dorsal hump, thick neck, split mandibles, huge right ram-arm
    bones = [
        ("root",       None,         (0.0, 0.0, 0.0),      (0.0, 0.0, 0.25)),
        ("pelvis",     "root",       (0.0, 0.24, 0.72),    (0.0, 0.14, 0.90)),
        ("spine_01",   "pelvis",     (0.0, 0.14, 0.90),    (0.0, -0.02, 1.18)),
        ("hump",       "spine_01",   (0.0, -0.02, 1.18),   (0.0, -0.18, 1.48)),
        ("neck_01",    "hump",       (0.0, -0.18, 1.38),   (0.0, -0.36, 1.38)),
        ("skull",      "neck_01",    (0.0, -0.36, 1.38),   (0.0, -0.62, 1.46)),
        ("jaw_lower",  "skull",      (0.0, -0.40, 1.30),   (0.0, -0.78, 1.18)),
        ("jaw_L",      "jaw_lower",  (0.14, -0.44, 1.28),  (0.24, -0.76, 1.22)),
        ("jaw_R",      "jaw_lower",  (-0.14, -0.44, 1.28), (-0.24, -0.76, 1.22)),
        # Hypertrophied right battering-ram arm (nearly scrapes the ground!)
        ("ram_sh_R",   "hump",       (-0.14, -0.08, 1.36), (-0.42, -0.14, 1.32)),
        ("ram_arm_R",  "ram_sh_R",   (-0.42, -0.14, 1.32), (-0.54, -0.22, 0.84)),
        ("ram_fore_R", "ram_arm_R",  (-0.54, -0.22, 0.84), (-0.50, -0.36, 0.34)),
        ("ram_fist_R", "ram_fore_R", (-0.50, -0.36, 0.34), (-0.48, -0.46, 0.12)),
        # Shorter knotted bracing left arm
        ("sh_L",       "hump",       (0.14, -0.06, 1.34),  (0.34, -0.08, 1.26)),
        ("arm_L",      "sh_L",       (0.34, -0.08, 1.26),  (0.40, -0.18, 0.96)),
        ("fore_L",     "arm_L",      (0.40, -0.18, 0.96),  (0.34, -0.34, 0.72)),
        ("hand_L",     "fore_L",     (0.34, -0.34, 0.72),  (0.32, -0.44, 0.62)),
        # Short powerful reverse-braced legs
        ("thigh_L",    "pelvis",     (0.22, 0.24, 0.72),   (0.26, 0.06, 0.42)),
        ("shin_L",     "thigh_L",    (0.26, 0.06, 0.42),   (0.24, 0.22, 0.10)),
        ("foot_L",     "shin_L",     (0.24, 0.22, 0.10),   (0.26, 0.02, 0.04)),
        ("thigh_R",    "pelvis",     (-0.22, 0.24, 0.72),  (-0.26, 0.06, 0.42)),
        ("shin_R",     "thigh_R",    (-0.26, 0.06, 0.42),  (-0.24, 0.22, 0.10)),
        ("foot_R",     "shin_R",     (-0.24, 0.22, 0.10),  (-0.26, 0.02, 0.04)),
    ]
    arm = build_armature("Jawie", bones)

    sb = SculptBuilder("Jawie")
    # Swatches: (0,0) grey-bruised hide, (1,0) dark crimson muscle, (2,0) calcified ivory teeth/jaw,
    #           (3,0) dark inner maw, (0,1) tattered trousers, (1,1) calloused knuckles, (2,1) neck tendon

    # Tattered lower waist/pelvis
    sb.add_loft([
        {'pos': (0.0, 0.26, 0.60), 'rx': 0.28, 'ry': 0.22, 'w': {'pelvis': 1.0}},
        {'pos': (0.0, 0.22, 0.78), 'rx': 0.29, 'ry': 0.23, 'w': {'pelvis': 0.75, 'spine_01': 0.25}},
        {'pos': (0.0, 0.14, 0.94), 'rx': 0.27, 'ry': 0.21, 'w': {'pelvis': 0.3, 'spine_01': 0.7}},
    ], (0, 1), segs=12)

    # Massive hunched barrel torso & towering muscular hump
    sb.add_loft([
        {'pos': (0.0, 0.12, 0.92),  'rx': 0.28, 'ry': 0.22, 'w': {'spine_01': 1.0}},
        {'pos': (0.0, 0.02, 1.12),  'rx': 0.36, 'ry': 0.28, 'w': {'spine_01': 0.5, 'hump': 0.5}},
        {'pos': (-0.03, -0.09, 1.34),'rx': 0.42, 'ry': 0.34, 'w': {'hump': 1.0}},
        {'pos': (-0.02, -0.14, 1.56),'rx': 0.32, 'ry': 0.28, 'w': {'hump': 0.85, 'neck_01': 0.15}},
        {'pos': (0.0, -0.12, 1.66), 'rx': 0.18, 'ry': 0.17, 'w': {'hump': 1.0}},
    ], (0, 0), segs=12)

    # Exposed striated crimson muscle ridges wrapping the hump & bull-thick neck!
    for sgn in (-1, 1):
        sb.add_limb_chain(
            [(0.16 * sgn, 0.04, 1.48), (0.18 * sgn, -0.18, 1.44), (0.16 * sgn, -0.36, 1.38)],
            [0.11, 0.13, 0.10], (1, 0),
            [{'hump': 0.8, 'neck_01': 0.2}, {'hump': 0.3, 'neck_01': 0.7}, {'neck_01': 0.5, 'skull': 0.5}],
            segs=8,
        )
    # Corded pale-sinew throat & neck tendons supporting the crushing jaw
    sb.add_limb_chain(
        [(0.0, -0.16, 1.16), (0.0, -0.30, 1.24), (0.0, -0.44, 1.28)],
        [(0.18, 0.14), (0.19, 0.16), (0.17, 0.14)], (2, 1),
        [{'hump': 0.5, 'neck_01': 0.5}, {'neck_01': 0.8, 'skull': 0.2}, {'neck_01': 0.4, 'jaw_lower': 0.6}],
        segs=10,
    )

    # Compressed heavy brow cranium (subordinate to the colossal jaw!)
    sb.add_loft([
        {'pos': (0.0, -0.34, 1.42), 'rx': 0.19, 'ry': 0.16, 'w': {'skull': 0.7, 'neck_01': 0.3}},
        {'pos': (0.0, -0.50, 1.46), 'rx': 0.21, 'ry': 0.14, 'w': {'skull': 1.0}},
        {'pos': (0.0, -0.66, 1.42), 'rx': 0.17, 'ry': 0.10, 'w': {'skull': 1.0}},
    ], (0, 0), segs=10)
    # Heavy calcified brow ridge
    sb.add_box((0.0, -0.58, 1.50), (0.32, 0.16, 0.09), (0.2, 0, 0), (2, 0), {'skull': 1.0}, taper_top=0.82)
    # Dark inner maw cavity
    sb.add_box((0.0, -0.56, 1.32), (0.30, 0.28, 0.18), (0.1, 0, 0), (3, 0), {'skull': 0.5, 'jaw_lower': 0.5})

    # COLOSSAL CRUSHING SPLIT MANDIBLE (wider than the cranium!)
    sb.add_box((0.0, -0.58, 1.20), (0.38, 0.42, 0.14), (0.14, 0, 0), (0, 0), {'jaw_lower': 1.0}, taper_top=1.08)
    # Left & Right split side-mandible plates wrapping forward like metal shears
    for side, sgn in (("L", 1), ("R", -1)):
        sb.add_box((0.20 * sgn, -0.60, 1.24), (0.12, 0.40, 0.16), (0.10, 0, -0.18 * sgn), (1, 0), {f'jaw_{side}': 0.8, 'jaw_lower': 0.2}, taper_top=0.92)
        sb.add_box((0.22 * sgn, -0.64, 1.21), (0.08, 0.34, 0.09), (0.08, 0, -0.20 * sgn), (2, 0), {f'jaw_{side}': 0.9, 'jaw_lower': 0.1})

    # Calcified jagged teeth & tusks (upper + lower rows!)
    for tx in (-0.17, -0.10, -0.03, 0.03, 0.10, 0.17):
        h_mul = 1.35 if abs(tx) > 0.13 else 1.0
        # Upper teeth pointing down
        sb.add_spike((tx, -0.69, 1.38), (tx * 0.95, -0.71, 1.38 - 0.085 * h_mul), 0.024 * h_mul, (2, 0), {'skull': 1.0})
        # Lower teeth pointing up
        sb.add_spike((tx * 1.12, -0.74, 1.24), (tx * 1.05, -0.76, 1.24 + 0.095 * h_mul), 0.026 * h_mul, (2, 0), {'jaw_lower': 1.0})

    # HYPERTROPHIED RIGHT BATTERING-RAM ARM (huge swollen shoulder, slab forearm, massive knuckle-club)
    sb.add_loft([
        {'pos': (-0.28, -0.10, 1.34), 'rx': 0.21, 'ry': 0.21, 'w': {'hump': 0.4, 'ram_sh_R': 0.6}},
        {'pos': (-0.44, -0.16, 1.20), 'rx': 0.20, 'ry': 0.19, 'w': {'ram_sh_R': 0.3, 'ram_arm_R': 0.7}},
        {'pos': (-0.54, -0.22, 0.86), 'rx': 0.16, 'ry': 0.16, 'w': {'ram_arm_R': 0.5, 'ram_fore_R': 0.5}},
        {'pos': (-0.52, -0.30, 0.54), 'rx': 0.19, 'ry': 0.18, 'w': {'ram_fore_R': 1.0}},
        {'pos': (-0.50, -0.37, 0.30), 'rx': 0.18, 'ry': 0.17, 'w': {'ram_fore_R': 0.4, 'ram_fist_R': 0.6}},
    ], (0, 0), segs=10)
    # Striated organic muscle crest wrapping over the ram shoulder (lofted, not blocky)
    sb.add_limb_chain(
        [(-0.22, -0.02, 1.50), (-0.36, -0.08, 1.44), (-0.46, -0.14, 1.32), (-0.50, -0.18, 1.14)],
        [(0.11, 0.13), (0.14, 0.15), (0.14, 0.14), (0.09, 0.10)], (1, 0),
        [{'hump': 0.7, 'ram_sh_R': 0.3}, {'ram_sh_R': 0.8, 'hump': 0.2}, {'ram_sh_R': 0.4, 'ram_arm_R': 0.6}, {'ram_arm_R': 1.0}],
        segs=8,
    )
    # Oversized calloused knuckle-ram fist
    sb.add_box((-0.49, -0.40, 0.18), (0.26, 0.28, 0.22), (0.15, 0, -0.1), (1, 1), {'ram_fist_R': 1.0}, taper_top=0.90)
    for kx in (-0.57, -0.50, -0.43):
        sb.add_spike((kx, -0.50, 0.16), (kx, -0.56, 0.10), 0.030, (2, 0), {'ram_fist_R': 1.0})

    # Shorter knotted left bracing arm
    sb.add_limb_chain(
        [(0.28, -0.06, 1.30), (0.37, -0.12, 1.12), (0.40, -0.18, 0.96), (0.35, -0.30, 0.76)],
        [0.13, 0.10, 0.088, 0.075], (0, 0),
        [{'sh_L': 0.6, 'arm_L': 0.4}, {'arm_L': 1.0}, {'arm_L': 0.5, 'fore_L': 0.5}, {'fore_L': 0.6, 'hand_L': 0.4}],
        segs=8,
    )
    sb.add_box((0.33, -0.39, 0.67), (0.12, 0.14, 0.12), (0.3, 0, 0.2), (1, 1), {'hand_L': 1.0})
    for fi in (-0.035, 0.0, 0.035):
        sb.add_spike((0.33 + fi, -0.44, 0.64), (0.33 + fi, -0.51, 0.56), 0.018, (2, 0), {'hand_L': 1.0})

    # Short powerful reverse-canted legs
    for side, sgn in (("L", 1), ("R", -1)):
        sb.add_limb_chain(
            [(0.22 * sgn, 0.24, 0.72), (0.25 * sgn, 0.14, 0.56), (0.26 * sgn, 0.06, 0.42),
             (0.25 * sgn, 0.15, 0.24), (0.24 * sgn, 0.22, 0.10)],
            [0.145, 0.125, 0.105, 0.092, 0.082], (0, 0),
            [{f'pelvis': 0.35, f'thigh_{side}': 0.65}, {f'thigh_{side}': 1.0},
             {f'thigh_{side}': 0.5, f'shin_{side}': 0.5}, {f'shin_{side}': 1.0},
             {f'shin_{side}': 0.6, f'foot_{side}': 0.4}],
            segs=8,
        )
        sb.add_box((0.25 * sgn, 0.10, 0.065), (0.18, 0.30, 0.13), (0, 0, -0.14 * sgn), (1, 1), {f'foot_{side}': 1.0}, taper_top=0.80)

    mesh_obj = sb.build_object([mat], smooth=False)
    bind_mesh_to_armature(mesh_obj, arm)

    # ---- 30-FPS Animations (Jawie: jaw-dominant heavy weight, ram & crushing bite) ----
    def anim_idle(t, f, pb):
        a = t * math.tau
        b = math.sin(a)
        _set_loc(pb, "pelvis", 0, 0, -0.03 * abs(b))
        _set_rot(pb, "spine_01", 4 + 4 * b, 0, 0)
        _set_rot(pb, "hump", 5 * b, 0, 0)
        _set_rot(pb, "neck_01", -4 * b, 4 * math.sin(a * 0.5), 0)
        _set_rot(pb, "jaw_lower", 14 + 12 * max(0.0, math.sin(a * 2)), 0, 0)
        _set_rot(pb, "jaw_L", 0, 0, 8 * max(0.0, math.sin(a * 2)))
        _set_rot(pb, "jaw_R", 0, 0, -8 * max(0.0, math.sin(a * 2)))
        _set_rot(pb, "ram_arm_R", 4 * b, 0, -4)
        _set_rot(pb, "arm_L", -6 * b, 0, 6)

    def anim_walk(t, f, pb):
        a = t * math.tau
        s, c = math.sin(a), math.cos(a)
        _set_loc(pb, "pelvis", 0.05 * s, -0.02, -0.06 + 0.04 * abs(c))
        _set_rot(pb, "pelvis", 6, -8 * s, 0)
        _set_rot(pb, "spine_01", 8 + 4 * abs(c), 10 * s, 0)
        _set_rot(pb, "neck_01", -6, -8 * s, 0)
        _set_rot(pb, "jaw_lower", 16 + 10 * abs(s), 0, 0)
        _set_rot(pb, "thigh_L", 26 * s, 0, 0); _set_rot(pb, "shin_L", -max(0.0, -28 * c), 0, 0)
        _set_rot(pb, "thigh_R", -26 * s, 0, 0); _set_rot(pb, "shin_R", -max(0.0, 28 * c), 0, 0)
        _set_rot(pb, "ram_arm_R", 24 * s, 0, -6)
        _set_rot(pb, "ram_fore_R", -16 + 12 * c, 0, 0)
        _set_rot(pb, "arm_L", -26 * s, 0, 8)

    def anim_run(t, f, pb):
        a = t * math.tau
        s, c = math.sin(a), math.cos(a)
        # Low charging ram-gallop
        _set_loc(pb, "pelvis", 0.04 * s, -0.08, -0.12 + 0.07 * abs(c))
        _set_rot(pb, "spine_01", 18, 6 * s, 0)
        _set_rot(pb, "hump", 14, 0, 0)
        _set_rot(pb, "skull", -14, 0, 0)
        _set_rot(pb, "jaw_lower", 30 + 10 * s, 0, 0)
        _set_rot(pb, "thigh_L", 38 * s, 0, 0); _set_rot(pb, "thigh_R", -38 * s, 0, 0)
        _set_rot(pb, "ram_arm_R", 34 * c - 12, 0, -10)
        _set_rot(pb, "arm_L", -34 * c, 0, 12)

    def anim_ram(t, f, pb):
        # Attack 1: Full-body barrier ram!
        if t < 0.32:
            k = t / 0.32
            _set_loc(pb, "pelvis", 0, 0.16 * k, -0.10 * k)
            _set_rot(pb, "spine_01", -12 * k, 18 * k, 0)
            _set_rot(pb, "ram_arm_R", 28 * k, 0, -18 * k)
            _set_rot(pb, "jaw_lower", 34 * k, 0, 0)
        elif t < 0.62:
            k = (t - 0.32) / 0.30
            _set_loc(pb, "pelvis", 0, 0.16 - 0.42 * k, -0.10 - 0.04 * k)
            _set_rot(pb, "spine_01", -12 + 38 * k, 18 - 40 * k, 0)
            _set_rot(pb, "hump", 16 * k, 0, 0)
            _set_rot(pb, "ram_sh_R", 0, -24 * k, 0)
            _set_rot(pb, "ram_arm_R", 28 - 82 * k, 0, -18 + 24 * k)
            _set_rot(pb, "jaw_lower", 34 - 28 * k, 0, 0)
        else:
            k = (t - 0.62) / 0.38
            _set_loc(pb, "pelvis", 0, -0.26 * (1 - k), -0.14 * (1 - k))
            _set_rot(pb, "spine_01", 26 * (1 - k), -22 * (1 - k), 0)
            _set_rot(pb, "ram_arm_R", -54 * (1 - k), 0, 6 * (1 - k))

    def anim_bite(t, f, pb):
        # Attack 2: Colossal unhinged split-jaw crushing bite!
        if t < 0.38:
            k = t / 0.38
            _set_loc(pb, "pelvis", 0, 0.08 * k, -0.05 * k)
            _set_rot(pb, "neck_01", -24 * k, 0, 0)
            _set_rot(pb, "skull", -16 * k, 0, 0)
            _set_rot(pb, "jaw_lower", 54 * k, 0, 0)
            _set_rot(pb, "jaw_L", 0, 0, 22 * k)
            _set_rot(pb, "jaw_R", 0, 0, -22 * k)
        elif t < 0.56:
            k = (t - 0.38) / 0.18
            _set_loc(pb, "pelvis", 0, 0.08 - 0.24 * k, -0.05)
            _set_rot(pb, "neck_01", -24 + 44 * k, 0, 0)
            _set_rot(pb, "skull", -16 + 24 * k, 0, 0)
            _set_rot(pb, "jaw_lower", 54 * (1 - k), 0, 0)
            _set_rot(pb, "jaw_L", 0, 0, 22 * (1 - k))
            _set_rot(pb, "jaw_R", 0, 0, -22 * (1 - k))
        else:
            k = (t - 0.56) / 0.44
            _set_loc(pb, "pelvis", 0, -0.16 * (1 - k), -0.05 * (1 - k))
            _set_rot(pb, "neck_01", 20 * (1 - k), 0, 0)
            _set_rot(pb, "jaw_lower", 10 * math.sin(k * math.pi), 0, 0)

    def anim_recovery(t, f, pb):
        k = math.sin(t * math.pi)
        _set_loc(pb, "pelvis", 0, -0.06 * (1 - t), -0.06 * k)
        _set_rot(pb, "neck_01", -12 * k, 10 * math.sin(t * math.tau), 0)
        _set_rot(pb, "jaw_lower", 20 * k, 0, 0)

    def anim_hit(t, f, pb):
        k = math.sin(t * math.pi)
        _set_loc(pb, "pelvis", 0, 0.06 * k, -0.02 * k)
        _set_rot(pb, "neck_01", -16 * k, 10 * k, 0)
        _set_rot(pb, "jaw_lower", 28 * k, 0, 0)

    def anim_feed(t, f, pb):
        a = t * math.tau
        _set_loc(pb, "pelvis", 0, -0.06, -0.22)
        _set_rot(pb, "spine_01", 28, 0, 0)
        _set_rot(pb, "neck_01", 26 + 10 * math.sin(a * 2), 12 * math.sin(a), 0)
        _set_rot(pb, "jaw_lower", 24 + 24 * abs(math.sin(a * 2)), 0, 0)
        _set_rot(pb, "ram_arm_R", -28, 0, 10)

    def anim_rest(t, f, pb):
        a = t * math.tau
        _set_loc(pb, "pelvis", 0, 0.06, -0.28)
        _set_rot(pb, "thigh_L", -34, 0, 0); _set_rot(pb, "thigh_R", -34, 0, 0)
        _set_rot(pb, "spine_01", 18 + 3 * math.sin(a), 0, 0)
        _set_rot(pb, "jaw_lower", 10 + 4 * math.sin(a), 0, 0)

    def anim_obsedia(t, f, pb):
        a = t * math.tau
        _set_rot(pb, "spine_01", -10, 0, 0)
        _set_rot(pb, "neck_01", -24 + 3 * math.sin(a), 0, 0)
        _set_rot(pb, "skull", -16, 0, 0)
        _set_rot(pb, "jaw_lower", 12, 0, 0)

    for aname, flen, fn, lp in [
        ("idle", 24, anim_idle, True),
        ("walk", 24, anim_walk, True),
        ("run", 16, anim_run, True),
        ("attack_primary", 22, anim_ram, False),
        ("attack_secondary", 20, anim_bite, False),
        ("attack_recovery", 14, anim_recovery, False),
        ("hit", 12, anim_hit, False),
        ("feed", 24, anim_feed, True),
        ("rest", 24, anim_rest, True),
        ("obsedia_idle", 24, anim_obsedia, True),
    ]:
        create_action(arm, aname, flen, fn, loop=lp)
    arm.animation_data.action = bpy.data.actions["idle"]

    cam, target_z = setup_iso_camera(scene, cell_w=96, cell_h=96, bottom_pad_px=10, render_scale=2)
    aim_iso_camera(cam, 45.0, target_z)

    blend_path = ENEMIES_DIR / "blender_source/husks/husk_jawie.blend"
    blend_path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(blend_path))
    export_creature_glb(arm, ENEMIES_DIR / "models_glb/husks/husk_jawie.glb")

    render_presentation_shots(scene, arm, cam, target_z, c_cyg, c_stu, RAW_DIR / "present", "husk_jawie")
    set_light_mode(scene, c_cyg, c_stu, "cygnus")
    render_8dir_action(scene, arm, cam, target_z, "idle", [1, 5, 9, 13, 17, 21], RAW_DIR / "husk_jawie/idle")
    render_8dir_action(scene, arm, cam, target_z, "walk", [1, 4, 7, 10, 13, 16, 19, 22], RAW_DIR / "husk_jawie/walk")
    render_8dir_action(scene, arm, cam, target_z, "attack_primary", [1, 5, 9, 13, 17, 21], RAW_DIR / "husk_jawie/attack_primary")
    render_8dir_action(scene, arm, cam, target_z, "attack_secondary", [1, 5, 8, 11, 15, 19], RAW_DIR / "husk_jawie/attack_secondary")
    print("Built husk_jawie OK.")


# ==============================================================================
# 3. THEY TALK — INFECTED (Deceptively normal human survivor; subtle tells)
# ==============================================================================
def build_they_talk():
    scene = reset_scene()
    c_cyg, c_stu = setup_cygnus_lights(scene)
    set_light_mode(scene, c_cyg, c_stu, "cygnus")

    mat = make_atlas_material("TheyTalk_AtlasMat", TEX_DIR / "infected_the_talk_atlas.png", roughness=0.92, specular=0.05)

    # Balanced human-derived armature with jaw & expressive conversational hand bones
    bones = [
        ("root",     None,       (0.0, 0.0, 0.0),      (0.0, 0.0, 0.25)),
        ("pelvis",   "root",     (0.0, 0.0, 0.90),     (0.0, 0.0, 1.05)),
        ("spine_01", "pelvis",   (0.0, 0.0, 1.05),     (0.0, 0.0, 1.24)),
        ("spine_02", "spine_01", (0.0, 0.0, 1.24),     (0.0, 0.0, 1.44)),
        ("neck",     "spine_02", (0.0, 0.0, 1.44),     (0.0, -0.01, 1.54)),
        ("head",     "neck",     (0.0, -0.01, 1.54),   (0.0, -0.02, 1.78)),
        ("jaw",      "head",     (0.0, -0.06, 1.59),   (0.0, -0.13, 1.55)),
        ("clav_L",   "spine_02", (0.04, 0.0, 1.41),    (0.19, 0.0, 1.40)),
        ("uarm_L",   "clav_L",   (0.19, 0.0, 1.40),    (0.24, 0.01, 1.12)),
        ("farm_L",   "uarm_L",   (0.24, 0.01, 1.12),   (0.22, -0.04, 0.88)),
        ("hand_L",   "farm_L",   (0.22, -0.04, 0.88),  (0.21, -0.07, 0.78)),
        ("clav_R",   "spine_02", (-0.04, 0.0, 1.41),   (-0.19, 0.0, 1.40)),
        ("uarm_R",   "clav_R",   (-0.19, 0.0, 1.40),   (-0.24, 0.01, 1.12)),
        ("farm_R",   "uarm_R",   (-0.24, 0.01, 1.12),  (-0.22, -0.06, 0.88)),
        ("hand_R",   "farm_R",   (-0.22, -0.06, 0.88), (-0.20, -0.10, 0.78)),
        ("thigh_L",  "pelvis",   (0.10, 0.0, 0.88),    (0.10, -0.01, 0.48)),
        ("shin_L",   "thigh_L",  (0.10, -0.01, 0.48),  (0.10, 0.01, 0.10)),
        ("foot_L",   "shin_L",   (0.10, 0.01, 0.10),   (0.10, -0.13, 0.04)),
        ("thigh_R",  "pelvis",   (-0.10, 0.0, 0.88),   (-0.10, -0.01, 0.48)),
        ("shin_R",   "thigh_R",  (-0.10, -0.01, 0.48), (-0.10, 0.01, 0.10)),
        ("foot_R",   "shin_R",   (-0.10, 0.01, 0.10),  (-0.10, -0.13, 0.04)),
    ]
    arm = build_armature("TheyTalk", bones)

    sb = SculptBuilder("TheyTalk")
    # Swatches: (0,0) human skin, (1,0) pale-amber cat eyeshine, (2,0) olive parka,
    #           (3,0) charcoal pants, (0,1) knit sweater, (1,1) brown hair, (2,1) black bite scar,
    #           (3,1) boots, (0,2) dark mouth interior, (1,2) muted scarf collar

    # Ordinary survivor parka torso (clean human silhouette!)
    sb.add_loft([
        {'pos': (0.0, 0.0, 0.78), 'rx': 0.20, 'ry': 0.14, 'w': {'pelvis': 0.9, 'thigh_L': 0.05, 'thigh_R': 0.05}},
        {'pos': (0.0, 0.0, 0.94), 'rx': 0.18, 'ry': 0.13, 'w': {'pelvis': 0.7, 'spine_01': 0.3}},
        {'pos': (0.0, 0.0, 1.12), 'rx': 0.18, 'ry': 0.13, 'w': {'spine_01': 0.85, 'spine_02': 0.15}},
        {'pos': (0.0, 0.0, 1.30), 'rx': 0.21, 'ry': 0.14, 'w': {'spine_01': 0.2, 'spine_02': 0.8}},
        {'pos': (0.0, 0.0, 1.43), 'rx': 0.22, 'ry': 0.14, 'w': {'spine_02': 1.0}},
    ], (2, 0), segs=12)
    # Inner sweater strip down open jacket front
    sb.add_box((0.0, -0.125, 1.16), (0.10, 0.04, 0.42), (0, 0, 0), (0, 1), {'spine_01': 0.5, 'spine_02': 0.5})
    # Muted scarf / collar around neck (slightly low on right side so healed black bite scar peeks out!)
    sb.add_loft([
        {'pos': (0.0, 0.01, 1.42), 'rx': 0.13, 'ry': 0.12, 'w': {'spine_02': 0.8, 'neck': 0.2}},
        {'pos': (0.0, 0.01, 1.49), 'rx': 0.12, 'ry': 0.11, 'w': {'neck': 0.6, 'spine_02': 0.4}},
    ], (1, 2), segs=10)

    # Human neck + subtle black-swollen healed bite scar on right neck
    sb.add_limb_chain(
        [(0.0, 0.0, 1.44), (0.0, -0.01, 1.54), (0.0, -0.02, 1.60)],
        [0.066, 0.058, 0.062], (0, 0),
        [{'spine_02': 0.3, 'neck': 0.7}, {'neck': 0.85, 'head': 0.15}, {'neck': 0.2, 'head': 0.8}],
        segs=8,
    )
    sb.add_box((-0.048, -0.028, 1.525), (0.026, 0.034, 0.036), (0, 0.08, 0.45), (2, 1), {'neck': 0.9, 'head': 0.1})

    # Natural human head
    sb.add_loft([
        {'pos': (0.0, -0.02, 1.56), 'rx': 0.088, 'ry': 0.098, 'w': {'head': 0.75, 'jaw': 0.25}},
        {'pos': (0.0, -0.02, 1.65), 'rx': 0.112, 'ry': 0.122, 'w': {'head': 1.0}},
        {'pos': (0.0, -0.02, 1.74), 'rx': 0.116, 'ry': 0.124, 'w': {'head': 1.0}},
        {'pos': (0.0, -0.01, 1.80), 'rx': 0.085, 'ry': 0.095, 'w': {'head': 1.0}},
    ], (0, 0), segs=12)
    # Normal chin/jaw + mouth interior (hidden until predatory lunge!)
    sb.add_box((0.0, -0.09, 1.59), (0.088, 0.085, 0.06), (0, 0, 0), (0, 0), {'jaw': 0.85, 'head': 0.15}, taper_top=1.12)
    sb.add_box((0.0, -0.105, 1.60), (0.062, 0.04, 0.03), (0, 0, 0), (0, 2), {'jaw': 0.6, 'head': 0.4})
    # Subtle cat-like pale-amber reflected eyes!
    sb.add_box((-0.042, -0.138, 1.675), (0.032, 0.018, 0.022), (0, 0, 0.08), (1, 0), {'head': 1.0})
    sb.add_box((0.042, -0.138, 1.675),  (0.032, 0.018, 0.022), (0, 0, -0.08), (1, 0), {'head': 1.0})
    # Ordinary neat-ish dark brown hair
    sb.add_loft([
        {'pos': (0.0, 0.01, 1.65), 'rx': 0.126, 'ry': 0.126, 'w': {'head': 1.0}},
        {'pos': (0.0, 0.00, 1.75), 'rx': 0.130, 'ry': 0.132, 'w': {'head': 1.0}},
        {'pos': (0.0, 0.00, 1.82), 'rx': 0.102, 'ry': 0.106, 'w': {'head': 1.0}},
    ], (1, 1), segs=12)

    # Normal human arms & hands
    for side, sgn in (("L", 1), ("R", -1)):
        sb.add_limb_chain(
            [(0.17 * sgn, 0.0, 1.40), (0.22 * sgn, 0.005, 1.26), (0.24 * sgn, 0.01, 1.12),
             (0.23 * sgn, -0.02, 0.99), (0.22 * sgn, -0.05, 0.88)],
            [0.080, 0.070, 0.062, 0.056, 0.048], (2, 0),
            [{f'clav_{side}': 0.65, f'uarm_{side}': 0.35}, {f'uarm_{side}': 1.0},
             {f'uarm_{side}': 0.5, f'farm_{side}': 0.5}, {f'farm_{side}': 0.9, f'hand_{side}': 0.1},
             {f'farm_{side}': 0.35, f'hand_{side}': 0.65}],
            segs=8,
        )
        sb.add_box((0.21 * sgn, -0.06, 0.82), (0.056, 0.072, 0.095), (0.12, 0, 0), (0, 0), {f'hand_{side}': 1.0})

    # Normal human legs & boots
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

    mesh_obj = sb.build_object([mat], smooth=False)
    bind_mesh_to_armature(mesh_obj, arm)

    # ---- 30-FPS Animations (They Talk: disarmingly normal -> abrupt predatory snap!) ----
    def anim_idle(t, f, pb):
        a = t * math.tau
        _set_loc(pb, "pelvis", 0.01 * math.sin(a), 0, -0.008 * abs(math.sin(a)))
        _set_rot(pb, "spine_01", 1.5 * math.sin(a), 3 * math.sin(a), 0)
        _set_rot(pb, "head", 3 * math.sin(a * 2), 6 * math.sin(a), 4 * math.cos(a))
        _set_rot(pb, "jaw", 4 + 4 * max(0.0, math.sin(a * 3)), 0, 0)  # quiet talking/whispering
        _set_rot(pb, "uarm_R", -20 - 8 * math.sin(a), 0, -8)
        _set_rot(pb, "farm_R", -38 - 10 * math.cos(a), 0, 12)
        _set_rot(pb, "uarm_L", -6 + 4 * math.sin(a), 0, 4)

    def anim_walk(t, f, pb):
        a = t * math.tau
        s, c = math.sin(a), math.cos(a)
        _set_loc(pb, "pelvis", 0, 0, -0.025 + 0.02 * abs(c))
        _set_rot(pb, "spine_01", 2, -5 * s, 0)
        _set_rot(pb, "head", 0, 4 * s, 0)
        _set_rot(pb, "thigh_L", 26 * s, 0, 0); _set_rot(pb, "shin_L", -max(0.0, -32 * c), 0, 0)
        _set_rot(pb, "thigh_R", -26 * s, 0, 0); _set_rot(pb, "shin_R", -max(0.0, 32 * c), 0, 0)
        _set_rot(pb, "uarm_L", -20 * s, 0, 4); _set_rot(pb, "farm_L", -10, 0, 0)
        _set_rot(pb, "uarm_R", 20 * s, 0, -4); _set_rot(pb, "farm_R", -10, 0, 0)

    def anim_run(t, f, pb):
        a = t * math.tau
        s, c = math.sin(a), math.cos(a)
        _set_loc(pb, "pelvis", 0, -0.05, -0.07 + 0.05 * abs(c))
        _set_rot(pb, "spine_01", 16, -10 * s, 0)
        _set_rot(pb, "head", -10, 4 * s, 0)
        _set_rot(pb, "jaw", 14, 0, 0)
        _set_rot(pb, "thigh_L", 44 * s, 0, 0); _set_rot(pb, "shin_L", -max(0.0, -56 * c), 0, 0)
        _set_rot(pb, "thigh_R", -44 * s, 0, 0); _set_rot(pb, "shin_R", -max(0.0, 56 * c), 0, 0)
        _set_rot(pb, "uarm_L", -42 * s, 0, 6); _set_rot(pb, "farm_L", -44, 0, 0)
        _set_rot(pb, "uarm_R", 42 * s, 0, -6); _set_rot(pb, "farm_R", -44, 0, 0)

    def anim_attack(t, f, pb):
        # Calm conversational lean -> abrupt predatory grab & snapping bite!
        if t < 0.34:
            k = t / 0.34
            _set_loc(pb, "pelvis", 0, -0.05 * k, 0)
            _set_rot(pb, "spine_01", 4 * k, 0, 0)
            _set_rot(pb, "uarm_R", -32 * k, 0, -10 * k)
            _set_rot(pb, "farm_R", -30 * k, 0, 12 * k)
        elif t < 0.62:
            k = (t - 0.34) / 0.28
            _set_loc(pb, "pelvis", 0, -0.05 - 0.20 * k, -0.08 * k)
            _set_rot(pb, "spine_01", 4 + 30 * k, 0, 0)
            _set_rot(pb, "neck", 14 * k, 0, 0)
            _set_rot(pb, "head", -10 * k, 0, 16 * k)
            _set_rot(pb, "jaw", 36 * math.sin(k * math.pi), 0, 0)
            _set_rot(pb, "uarm_L", -86 * k, 0, -14 * k)
            _set_rot(pb, "uarm_R", -32 - 58 * k, 0, 14 * k)
        else:
            k = (t - 0.62) / 0.38
            _set_loc(pb, "pelvis", 0, -0.25 * (1 - k), -0.08 * (1 - k))
            _set_rot(pb, "spine_01", 34 * (1 - k), 0, 0)
            _set_rot(pb, "uarm_L", -86 * (1 - k), 0, -14 * (1 - k))
            _set_rot(pb, "uarm_R", -90 * (1 - k), 0, 14 * (1 - k))

    def anim_recovery(t, f, pb):
        # Snaps smoothly back into disarmingly polite human posture
        k = 1.0 - t
        _set_rot(pb, "spine_01", 14 * k, 0, 0)
        _set_rot(pb, "head", 0, 0, 14 * k)
        _set_rot(pb, "uarm_R", -24 * k, 0, -6 * k)

    def anim_hit(t, f, pb):
        k = math.sin(t * math.pi)
        _set_loc(pb, "pelvis", 0, 0.12 * k, -0.03 * k)
        _set_rot(pb, "spine_01", -18 * k, 0, 0)
        _set_rot(pb, "head", -14 * k, 0, 10 * k)

    def anim_feed(t, f, pb):
        a = t * math.tau
        _set_loc(pb, "pelvis", 0, -0.06, -0.36)
        _set_rot(pb, "thigh_L", -56, 0, 0); _set_rot(pb, "shin_L", 76, 0, 0)
        _set_rot(pb, "thigh_R", -52, 0, 0); _set_rot(pb, "shin_R", 70, 0, 0)
        _set_rot(pb, "spine_01", 38 + 5 * math.sin(a), 0, 0)
        _set_rot(pb, "head", 20 + 8 * math.sin(a), 0, 0)
        _set_rot(pb, "jaw", 16 + 12 * math.sin(a), 0, 0)
        _set_rot(pb, "uarm_L", -48, 0, -8); _set_rot(pb, "uarm_R", -48, 0, 8)

    def anim_rest(t, f, pb):
        a = t * math.tau
        _set_loc(pb, "pelvis", 0, 0, -0.34)
        _set_rot(pb, "thigh_L", -52, 0, 8); _set_rot(pb, "shin_L", 72, 0, 0)
        _set_rot(pb, "thigh_R", -52, 0, -8); _set_rot(pb, "shin_R", 72, 0, 0)
        _set_rot(pb, "spine_01", 12 + 2 * math.sin(a), 0, 0)
        _set_rot(pb, "uarm_L", -26, 0, -6); _set_rot(pb, "uarm_R", -26, 0, 6)

    def anim_special(t, f, pb):
        # Friendly conversational wave -> sudden frozen stillness & uncanny 36-deg head-cock!
        if t < 0.50:
            a = (t / 0.50) * math.tau
            _set_rot(pb, "uarm_R", -58, 0, -18)
            _set_rot(pb, "farm_R", -48, 0, 14 * math.sin(a * 2))
            _set_rot(pb, "head", 4 * math.sin(a), 8 * math.sin(a), 0)
            _set_rot(pb, "jaw", 8 * abs(math.sin(a * 2)), 0, 0)
        else:
            k = min(1.0, (t - 0.50) / 0.14)
            _set_rot(pb, "uarm_R", -58 * (1 - k), 0, -18 * (1 - k))
            _set_rot(pb, "farm_R", -48 * (1 - k), 0, 0)
            _set_rot(pb, "neck", 6 * k, 0, 0)
            _set_rot(pb, "head", -6 * k, 0, 36 * k)  # eerie sudden sideways tilt
            _set_rot(pb, "jaw", 18 * k, 0, 0)

    def anim_obsedia(t, f, pb):
        a = t * math.tau
        _set_rot(pb, "spine_01", -6, 0, 0)
        _set_rot(pb, "neck", -16, 0, 0)
        _set_rot(pb, "head", -26 + 2 * math.sin(a), 0, 0)

    for aname, flen, fn, lp in [
        ("idle", 24, anim_idle, True),
        ("walk", 24, anim_walk, True),
        ("run", 16, anim_run, True),
        ("attack_primary", 22, anim_attack, False),
        ("attack_recovery", 16, anim_recovery, False),
        ("hit", 12, anim_hit, False),
        ("feed", 24, anim_feed, True),
        ("rest", 24, anim_rest, True),
        ("special", 28, anim_special, False),
        ("obsedia_idle", 24, anim_obsedia, True),
    ]:
        create_action(arm, aname, flen, fn, loop=lp)
    arm.animation_data.action = bpy.data.actions["idle"]

    cam, target_z = setup_iso_camera(scene, cell_w=64, cell_h=96, bottom_pad_px=7, render_scale=2)
    aim_iso_camera(cam, 45.0, target_z)

    blend_path = ENEMIES_DIR / "blender_source/infected/infected_the_talk.blend"
    blend_path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(blend_path))
    export_creature_glb(arm, ENEMIES_DIR / "models_glb/infected/infected_the_talk.glb")

    render_presentation_shots(scene, arm, cam, target_z, c_cyg, c_stu, RAW_DIR / "present", "infected_the_talk")
    set_light_mode(scene, c_cyg, c_stu, "cygnus")
    render_8dir_action(scene, arm, cam, target_z, "idle", [1, 5, 9, 13, 17, 21], RAW_DIR / "infected_the_talk/idle")
    render_8dir_action(scene, arm, cam, target_z, "walk", [1, 4, 7, 10, 13, 16, 19, 22], RAW_DIR / "infected_the_talk/walk")
    render_8dir_action(scene, arm, cam, target_z, "special", [1, 6, 11, 16, 20, 25], RAW_DIR / "infected_the_talk/special")
    print("Built infected_the_talk OK.")


# ==============================================================================
# 4. GHUUL SPECIMEN B — OPEN-BACK THREADBOUND (Pure white + Obsedia brown hair)
# ==============================================================================
def build_ghuul_b():
    scene = reset_scene()
    c_cyg, c_stu = setup_cygnus_lights(scene)
    set_light_mode(scene, c_cyg, c_stu, "cygnus")

    # Material slot 0: Body (pure-white skin, ribs, tissue threads, eyes — unchanged in Obsedia)
    # Material slot 1: Hair (pure-white normally; swapped to brown-hair Obsedia atlas during Rain of Obsedia!)
    mat_body = make_atlas_material("GhuulB_BodyMat", TEX_DIR / "ghuul_specimen_b_atlas.png", roughness=0.92, specular=0.04)
    mat_hair_white = make_atlas_material("GhuulB_HairWhite", TEX_DIR / "ghuul_specimen_b_atlas.png", roughness=0.90, specular=0.05)
    mat_hair_obsedia = make_atlas_material("GhuulB_HairObsediaBrown", TEX_DIR / "ghuul_specimen_b_obsedia_atlas.png", roughness=0.90, specular=0.05)
    mat_hair_obsedia.use_fake_user = True  # preserved inside .blend for Obsedia switching!

    # Custom tall gaunt threadbound armature (~2.06m tall) with cracked-open back flaps,
    # physical tissue thread anchors, hair chains, and flickering brown/black eye toggle bones
    bones = [
        ("root",      None,       (0.0, 0.0, 0.0),      (0.0, 0.0, 0.25)),
        ("pelvis",    "root",     (0.0, 0.0, 1.04),     (0.0, 0.0, 1.22)),
        ("spine_01",  "pelvis",   (0.0, 0.0, 1.22),     (0.0, -0.02, 1.44)),
        ("spine_02",  "spine_01", (0.0, -0.02, 1.44),   (0.0, -0.05, 1.68)),
        ("neck",      "spine_02", (0.0, -0.05, 1.68),   (0.0, -0.08, 1.82)),
        ("head",      "neck",     (0.0, -0.08, 1.82),   (0.0, -0.09, 2.06)),
        # Flickering brown vs black eyes (animated depth pop inside socket)
        ("eye_brn",   "head",     (0.0, -0.17, 1.93),   (0.0, -0.21, 1.93)),
        ("eye_blk",   "head",     (0.0, -0.17, 1.93),   (0.0, -0.21, 1.93)),
        # Cracked-open back shell halves (splay wide apart when twisting/breathing!)
        ("flap_L",    "spine_02", (0.08, 0.04, 1.54),   (0.32, 0.22, 1.64)),
        ("flap_R",    "spine_02", (-0.08, 0.04, 1.54),  (-0.32, 0.22, 1.64)),
        # Long flowing hair strands
        ("hair_L",    "head",     (0.11, 0.00, 1.94),   (0.16, 0.08, 1.46)),
        ("hair_C",    "head",     (0.00, 0.04, 1.94),   (0.00, 0.14, 1.52)),
        ("hair_R",    "head",     (-0.11, 0.00, 1.94),  (-0.16, 0.08, 1.44)),
        # Gaunt elongated arms with wrong-angled wrists & spindly fingers
        ("clav_L",    "spine_02", (0.04, -0.04, 1.65),  (0.22, -0.03, 1.66)),
        ("uarm_L",    "clav_L",   (0.22, -0.03, 1.66),  (0.29, -0.05, 1.28)),
        ("farm_L",    "uarm_L",   (0.29, -0.05, 1.28),  (0.26, -0.14, 0.90)),
        ("hand_L",    "farm_L",   (0.26, -0.14, 0.90),  (0.25, -0.18, 0.72)),
        ("clav_R",    "spine_02", (-0.04, -0.04, 1.63), (-0.22, -0.04, 1.60)),
        ("uarm_R",    "clav_R",   (-0.22, -0.04, 1.60), (-0.28, -0.06, 1.20)),
        ("farm_R",    "uarm_R",   (-0.28, -0.06, 1.20), (-0.27, -0.12, 0.80)),
        ("hand_R",    "farm_R",   (-0.27, -0.12, 0.80), (-0.26, -0.15, 0.62)),
        # Long slender legs
        ("thigh_L",   "pelvis",   (0.10, 0.0, 1.02),    (0.11, -0.02, 0.54)),
        ("shin_L",    "thigh_L",  (0.11, -0.02, 0.54),  (0.11, 0.02, 0.09)),
        ("foot_L",    "shin_L",   (0.11, 0.02, 0.09),   (0.11, -0.13, 0.03)),
        ("thigh_R",   "pelvis",   (-0.10, 0.0, 1.02),   (-0.11, -0.02, 0.54)),
        ("shin_R",    "thigh_R",  (-0.11, -0.02, 0.54), (-0.11, 0.02, 0.09)),
        ("foot_R",    "shin_R",   (-0.11, 0.02, 0.09),  (-0.11, -0.13, 0.03)),
    ]
    arm = build_armature("GhuulB", bones)

    sb = SculptBuilder("GhuulB")
    # Swatches (mat_idx=0 body, mat_idx=1 hair):
    # (0,0) pure-white skin, (1,0) hair (mat_idx=1!), (2,0) dark cracked back cavity,
    # (3,0) taut thread-like tissue, (0,1) calcified white rib-shell edges,
    # (1,1) brown eye, (2,1) black eye, (3,1) pale tattered waist shroud

    # Pale tattered ash shroud draped over narrow hips
    sb.add_loft([
        {'pos': (0.0, 0.01, 0.72), 'rx': 0.19, 'ry': 0.14, 'w': {'pelvis': 0.8, 'thigh_L': 0.1, 'thigh_R': 0.1}},
        {'pos': (0.0, 0.00, 0.98), 'rx': 0.16, 'ry': 0.11, 'w': {'pelvis': 1.0}},
        {'pos': (0.0, 0.00, 1.14), 'rx': 0.14, 'ry': 0.10, 'w': {'pelvis': 0.6, 'spine_01': 0.4}},
    ], (3, 1), segs=12, mat_idx=0)

    # Slender pure-white front torso (chest + gaunt waist)
    sb.add_loft([
        {'pos': (0.0, -0.01, 1.12), 'rx': 0.13, 'ry': 0.09, 'w': {'pelvis': 0.3, 'spine_01': 0.7}},
        {'pos': (0.0, -0.03, 1.34), 'rx': 0.15, 'ry': 0.10, 'w': {'spine_01': 0.7, 'spine_02': 0.3}},
        {'pos': (0.0, -0.06, 1.56), 'rx': 0.19, 'ry': 0.11, 'w': {'spine_02': 1.0}},
        {'pos': (0.0, -0.06, 1.69), 'rx': 0.14, 'ry': 0.09, 'w': {'spine_02': 0.8, 'neck': 0.2}},
    ], (0, 0), segs=12, mat_idx=0)

    # Dark restrained organic exposed back cavity (behind spine, between the cracked halves)
    sb.add_loft([
        {'pos': (0.0, 0.05, 1.24), 'rx': 0.10, 'ry': 0.06, 'w': {'spine_01': 0.85, 'spine_02': 0.15}},
        {'pos': (0.0, 0.06, 1.46), 'rx': 0.14, 'ry': 0.07, 'w': {'spine_01': 0.35, 'spine_02': 0.65}},
        {'pos': (0.0, 0.05, 1.65), 'rx': 0.12, 'ry': 0.06, 'w': {'spine_02': 1.0}},
    ], (2, 0), segs=10, mat_idx=0)
    # Exposed central spine vertebrae inside the open back!
    for vz in (1.28, 1.36, 1.44, 1.52, 1.60):
        w = {'spine_01': 0.7, 'spine_02': 0.3} if vz < 1.45 else {'spine_02': 1.0}
        sb.add_box((0.0, 0.10, vz), (0.045, 0.055, 0.048), (0.15, 0, 0), (0, 1), w, mat_idx=0)

    # CRACKED-OPEN BACK FLAPS — two dramatic splayed white flesh/rib-shell halves curving outward!
    for side, sgn in (("L", 1), ("R", -1)):
        fbone = f"flap_{side}"
        # Outer white flesh shell splayed open
        sb.add_loft([
            {'pos': (0.13 * sgn, 0.05, 1.32), 'rx': 0.065, 'ry': 0.05, 'w': {'spine_01': 0.35, fbone: 0.65}},
            {'pos': (0.24 * sgn, 0.14, 1.46), 'rx': 0.095, 'ry': 0.055, 'w': {fbone: 1.0}},
            {'pos': (0.31 * sgn, 0.21, 1.60), 'rx': 0.105, 'ry': 0.050, 'w': {fbone: 1.0}},
            {'pos': (0.26 * sgn, 0.18, 1.72), 'rx': 0.070, 'ry': 0.040, 'w': {fbone: 0.85, 'spine_02': 0.15}},
        ], (0, 0), segs=8, mat_idx=0)
        # Inner calcified fractured rib spikes lining the cracked rim!
        for rz, out_x, out_y in [(1.38, 0.21, 0.14), (1.48, 0.29, 0.21), (1.58, 0.33, 0.25), (1.67, 0.28, 0.22)]:
            sb.add_spike(
                (out_x * sgn, out_y, rz),
                ((out_x + 0.09) * sgn, out_y + 0.09, rz + 0.03),
                0.022, (0, 1), {fbone: 1.0}, segs=5, mat_idx=0,
            )

    # 8 PHYSICAL TAUT THREAD-LIKE TISSUE BRIDGES stretching across the cracked-open back!
    # Anchored between flap_L <-> spine <-> flap_R so they visibly stretch & tension during animation!
    thread_pairs = [
        ((0.26, 0.19, 1.66), (-0.26, 0.19, 1.65), 0.020, 0.012, {'flap_L': 1.0}, {'flap_R': 1.0}),
        ((0.30, 0.21, 1.58), (-0.30, 0.21, 1.59), 0.028, 0.013, {'flap_L': 1.0}, {'flap_R': 1.0}),
        ((0.28, 0.18, 1.50), (-0.28, 0.18, 1.49), 0.025, 0.012, {'flap_L': 1.0}, {'flap_R': 1.0}),
        ((0.22, 0.14, 1.40), (-0.22, 0.14, 1.41), 0.022, 0.011, {'flap_L': 1.0}, {'flap_R': 1.0}),
        # Diagonal cross-threads anchoring flaps to central exposed spine
        ((0.28, 0.20, 1.62), (0.00, 0.10, 1.48),  0.015, 0.010, {'flap_L': 1.0}, {'spine_02': 1.0}),
        ((-0.28, 0.20, 1.62),(0.00, 0.10, 1.48),  0.015, 0.010, {'flap_R': 1.0}, {'spine_02': 1.0}),
        ((0.24, 0.15, 1.44), (0.00, 0.10, 1.34),  0.014, 0.010, {'flap_L': 1.0}, {'spine_01': 1.0}),
        ((-0.24, 0.15, 1.44),(0.00, 0.10, 1.34),  0.014, 0.010, {'flap_R': 1.0}, {'spine_01': 1.0}),
    ]
    for p0, p1, sag, rad, w0, w1 in thread_pairs:
        sb.add_thread(p0, p1, sag, rad, (3, 0), w0, w1, segs=5, mat_idx=0)

    # Long slender pale neck & eerie narrow pure-white head
    sb.add_limb_chain(
        [(0.0, -0.05, 1.68), (0.0, -0.07, 1.77), (0.0, -0.08, 1.85)],
        [0.054, 0.046, 0.050], (0, 0),
        [{'spine_02': 0.3, 'neck': 0.7}, {'neck': 0.8, 'head': 0.2}, {'neck': 0.2, 'head': 0.8}],
        segs=8, mat_idx=0,
    )
    sb.add_loft([
        {'pos': (0.0, -0.09, 1.83), 'rx': 0.078, 'ry': 0.092, 'w': {'head': 1.0}},
        {'pos': (0.0, -0.09, 1.93), 'rx': 0.108, 'ry': 0.120, 'w': {'head': 1.0}},
        {'pos': (0.0, -0.08, 2.02), 'rx': 0.112, 'ry': 0.122, 'w': {'head': 1.0}},
        {'pos': (0.0, -0.07, 2.09), 'rx': 0.080, 'ry': 0.090, 'w': {'head': 1.0}},
    ], (0, 0), segs=12, mat_idx=0)

    # Flickering eyes: pair of brown eyes (eye_brn) and pair of void-black eyes (eye_blk)
    for ex in (-0.042, 0.042):
        sb.add_box((ex, -0.205, 1.94), (0.036, 0.018, 0.028), (0, 0, 0.10 if ex < 0 else -0.10), (1, 1), {'eye_brn': 1.0}, mat_idx=0)
        sb.add_box((ex, -0.198, 1.94), (0.036, 0.018, 0.028), (0, 0, 0.10 if ex < 0 else -0.10), (2, 1), {'eye_blk': 1.0}, mat_idx=0)

    # LONG PURE-WHITE HAIR (mat_idx=1 so Rain of Obsedia cleanly swaps ONLY hair to brown!)
    sb.add_loft([
        {'pos': (0.0, -0.06, 1.94), 'rx': 0.122, 'ry': 0.124, 'w': {'head': 1.0}},
        {'pos': (0.0, -0.07, 2.04), 'rx': 0.128, 'ry': 0.130, 'w': {'head': 1.0}},
        {'pos': (0.0, -0.06, 2.11), 'rx': 0.096, 'ry': 0.102, 'w': {'head': 1.0}},
    ], (1, 0), segs=12, mat_idx=1)
    # Three long draping hair curtains (frames face & shoulders without hiding the cracked-open back!)
    sb.add_limb_chain(
        [(0.11, -0.04, 1.98), (0.14, -0.02, 1.80), (0.16, 0.01, 1.62), (0.17, 0.03, 1.44)],
        [(0.055, 0.045), (0.050, 0.040), (0.042, 0.032), (0.018, 0.016)], (1, 0),
        [{'head': 0.7, 'hair_L': 0.3}, {'hair_L': 1.0}, {'hair_L': 1.0}, {'hair_L': 1.0}],
        segs=6, mat_idx=1,
    )
    sb.add_limb_chain(
        [(-0.11, -0.04, 1.98), (-0.14, -0.02, 1.80), (-0.16, 0.01, 1.60), (-0.17, 0.03, 1.42)],
        [(0.055, 0.045), (0.050, 0.040), (0.042, 0.032), (0.018, 0.016)], (1, 0),
        [{'head': 0.7, 'hair_R': 0.3}, {'hair_R': 1.0}, {'hair_R': 1.0}, {'hair_R': 1.0}],
        segs=6, mat_idx=1,
    )
    # Shorter upper-back hair lock that stops cleanly ABOVE the split rib-flaps so the cracked back stays iconic!
    sb.add_limb_chain(
        [(0.0, 0.03, 2.00), (0.0, 0.07, 1.86), (0.0, 0.09, 1.72)],
        [(0.09, 0.045), (0.08, 0.040), (0.04, 0.022)], (1, 0),
        [{'head': 0.65, 'hair_C': 0.35}, {'hair_C': 1.0}, {'hair_C': 1.0}],
        segs=6, mat_idx=1,
    )

    # Gaunt elongated pure-white arms with long spindly splayed fingers
    for side, sgn, drop in (("L", 1, 0.0), ("R", -1, -0.06)):
        sb.add_limb_chain(
            [(0.18 * sgn, -0.04, 1.65 + drop), (0.25 * sgn, -0.04, 1.46 + drop), (0.29 * sgn, -0.05, 1.26 + drop),
             (0.28 * sgn, -0.09, 1.06 + drop), (0.26 * sgn, -0.13, 0.88 + drop)],
            [0.058, 0.048, 0.042, 0.038, 0.032], (0, 0),
            [{f'clav_{side}': 0.65, f'uarm_{side}': 0.35}, {f'uarm_{side}': 1.0},
             {f'uarm_{side}': 0.5, f'farm_{side}': 0.5}, {f'farm_{side}': 0.9, f'hand_{side}': 0.1},
             {f'farm_{side}': 0.3, f'hand_{side}': 0.7}],
            segs=8, mat_idx=0,
        )
        sb.add_box((0.26 * sgn, -0.145, 0.81 + drop), (0.050, 0.065, 0.095), (0.18, 0, 0.10 * sgn), (0, 0), {f'hand_{side}': 1.0}, mat_idx=0)
        for fi in (-0.022, 0.0, 0.022):
            sb.add_spike((0.26 * sgn + fi, -0.16, 0.76 + drop), (0.26 * sgn + fi * 1.6, -0.20, 0.65 + drop), 0.011, (0, 0), {f'hand_{side}': 1.0}, mat_idx=0)

    # Tall slender pure-white legs & bare pale feet
    for side, sgn in (("L", 1), ("R", -1)):
        sb.add_limb_chain(
            [(0.10 * sgn, 0.0, 1.02), (0.105 * sgn, -0.01, 0.78), (0.11 * sgn, -0.02, 0.54),
             (0.11 * sgn, 0.0, 0.30), (0.11 * sgn, 0.02, 0.09)],
            [0.072, 0.062, 0.052, 0.046, 0.038], (0, 0),
            [{f'pelvis': 0.3, f'thigh_{side}': 0.7}, {f'thigh_{side}': 1.0},
             {f'thigh_{side}': 0.5, f'shin_{side}': 0.5}, {f'shin_{side}': 1.0},
             {f'shin_{side}': 0.65, f'foot_{side}': 0.35}],
            segs=8, mat_idx=0,
        )
        sb.add_box((0.11 * sgn, -0.04, 0.04), (0.082, 0.21, 0.08), (0, 0, -0.08 * sgn), (0, 0), {f'foot_{side}': 1.0}, mat_idx=0, taper_top=0.80)

    mesh_obj = sb.build_object([mat_body, mat_hair_white], smooth=False)
    bind_mesh_to_armature(mesh_obj, arm)

    # Helper: flicker eyes between brown & void-black
    def _eye_flicker(f, pb):
        blk = ((f // 5) % 3 == 0)
        _set_loc(pb, "eye_blk", 0, -0.012 if blk else 0.008, 0)
        _set_loc(pb, "eye_brn", 0, 0.008 if blk else -0.004, 0)

    # ---- 30-FPS Animations (Ghuul B: intentional agency, hand inspection, tensioned back threads + Obsedia) ----
    def anim_idle(t, f, pb):
        a = t * math.tau
        _eye_flicker(f, pb)
        _set_loc(pb, "pelvis", 0, 0, -0.012 * math.sin(a))
        _set_rot(pb, "spine_01", 2 * math.sin(a), 4 * math.sin(a * 0.5), 0)
        _set_rot(pb, "spine_02", 3 * math.cos(a), -6, 0)
        # Quiet intentional hand inspection (left arm gently bent forward-inward in front of chest)
        _set_rot(pb, "head", 10 + 3 * math.sin(a), 10, -6)
        _set_rot(pb, "uarm_L", -24 - 5 * math.sin(a), 0, -14)
        _set_rot(pb, "farm_L", -46 - 6 * math.cos(a), 0, -22)
        _set_rot(pb, "uarm_R", 5 + 3 * math.sin(a), 0, 5)
        # Breathing open-back flaps & thread tension
        fl = 6 + 9 * math.sin(a)
        _set_rot(pb, "flap_L", 0, 0, fl)
        _set_rot(pb, "flap_R", 0, 0, -fl)
        _set_rot(pb, "hair_L", 4 * math.sin(a), 0, 4)
        _set_rot(pb, "hair_R", 4 * math.cos(a), 0, -4)

    def anim_walk(t, f, pb):
        a = t * math.tau
        s, c = math.sin(a), math.cos(a)
        _eye_flicker(f, pb)
        _set_loc(pb, "pelvis", 0, 0, -0.03 + 0.025 * abs(c))
        _set_rot(pb, "spine_01", 5, -8 * s, 0)
        _set_rot(pb, "spine_02", 4, 10 * s, 0)
        _set_rot(pb, "head", -4, -6 * s, 6 * c)
        _set_rot(pb, "flap_L", 0, 0, 8 + 10 * s)
        _set_rot(pb, "flap_R", 0, 0, -8 + 10 * s)
        _set_rot(pb, "thigh_L", 28 * s, 0, 0); _set_rot(pb, "shin_L", -max(0.0, -34 * c), 0, 0)
        _set_rot(pb, "thigh_R", -28 * s, 0, 0); _set_rot(pb, "shin_R", -max(0.0, 34 * c), 0, 0)
        _set_rot(pb, "uarm_L", -26 * s, 0, 6); _set_rot(pb, "uarm_R", 26 * s, 0, -6)

    def anim_run(t, f, pb):
        a = t * math.tau
        s, c = math.sin(a), math.cos(a)
        _eye_flicker(f, pb)
        _set_loc(pb, "pelvis", 0, -0.06, -0.08 + 0.05 * abs(c))
        _set_rot(pb, "spine_01", 18, -12 * s, 0)
        _set_rot(pb, "head", -14, 0, 0)
        _set_rot(pb, "flap_L", 0, 0, 18 + 6 * c); _set_rot(pb, "flap_R", 0, 0, -18 - 6 * c)
        _set_rot(pb, "thigh_L", 44 * s, 0, 0); _set_rot(pb, "shin_L", -max(0.0, -54 * c), 0, 0)
        _set_rot(pb, "thigh_R", -44 * s, 0, 0); _set_rot(pb, "shin_R", -max(0.0, 54 * c), 0, 0)
        _set_rot(pb, "uarm_L", -30 * s + 12, 0, 16); _set_rot(pb, "uarm_R", 30 * s + 12, 0, -16)

    def anim_attack(t, f, pb):
        _eye_flicker(f, pb)
        if t < 0.30:
            k = t / 0.30
            _set_rot(pb, "spine_02", -8 * k, -28 * k, 0)
            _set_rot(pb, "uarm_R", -40 * k, 0, -48 * k)
            _set_rot(pb, "flap_L", 0, 0, 16 * k); _set_rot(pb, "flap_R", 0, 0, -16 * k)
        elif t < 0.60:
            k = (t - 0.30) / 0.30
            _set_loc(pb, "pelvis", 0, -0.18 * k, -0.04 * k)
            _set_rot(pb, "spine_02", -8 + 26 * k, -28 + 64 * k, 0)
            _set_rot(pb, "uarm_R", -40 - 48 * k, 0, -48 + 86 * k)
            _set_rot(pb, "flap_L", 0, 0, 16 + 10 * k); _set_rot(pb, "flap_R", 0, 0, -16 - 10 * k)
        else:
            k = (t - 0.60) / 0.40
            _set_loc(pb, "pelvis", 0, -0.18 * (1 - k), -0.04 * (1 - k))
            _set_rot(pb, "spine_02", 18 * (1 - k), 36 * (1 - k), 0)
            _set_rot(pb, "uarm_R", -88 * (1 - k), 0, 38 * (1 - k))

    def anim_recovery(t, f, pb):
        _eye_flicker(f, pb)
        k = 1.0 - t
        _set_rot(pb, "spine_02", 10 * k, 14 * k, 0)
        _set_rot(pb, "flap_L", 0, 0, 14 * k); _set_rot(pb, "flap_R", 0, 0, -14 * k)

    def anim_hit(t, f, pb):
        _eye_flicker(f, pb)
        k = math.sin(t * math.pi)
        _set_loc(pb, "pelvis", 0, 0.12 * k, -0.03 * k)
        _set_rot(pb, "spine_02", -18 * k, 18 * k, 0)
        _set_rot(pb, "flap_L", 0, 0, 24 * k); _set_rot(pb, "flap_R", 0, 0, -24 * k)

    def anim_feed(t, f, pb):
        a = t * math.tau
        _eye_flicker(f, pb)
        _set_loc(pb, "pelvis", 0, -0.04, -0.26)
        _set_rot(pb, "thigh_L", -38, 0, 0); _set_rot(pb, "shin_L", 52, 0, 0)
        _set_rot(pb, "thigh_R", -38, 0, 0); _set_rot(pb, "shin_R", 52, 0, 0)
        _set_rot(pb, "spine_01", 32 + 4 * math.sin(a), 0, 0)
        _set_rot(pb, "uarm_L", -46, 0, -12); _set_rot(pb, "uarm_R", -46, 0, 12)
        _set_rot(pb, "flap_L", 0, 0, 10); _set_rot(pb, "flap_R", 0, 0, -10)

    def anim_rest(t, f, pb):
        a = t * math.tau
        _eye_flicker(f, pb)
        _set_loc(pb, "pelvis", 0, 0, -0.36)
        _set_rot(pb, "thigh_L", -56, 0, 12); _set_rot(pb, "shin_L", 78, 0, 0)
        _set_rot(pb, "thigh_R", -48, 0, -14); _set_rot(pb, "shin_R", 68, 0, 0)
        _set_rot(pb, "spine_01", 10, 10, 0)  # angled gently to relieve strain on cracked back
        _set_rot(pb, "head", 8 + 3 * math.sin(a), -12, 0)
        _set_rot(pb, "flap_L", 0, 0, -4); _set_rot(pb, "flap_R", 0, 0, 4)

    def anim_special(t, f, pb):
        # Torso twists sharply sideways, wrenching cracked back-flaps open & tautening the tissue threads!
        _eye_flicker(f, pb)
        k = math.sin(t * math.pi)
        _set_rot(pb, "spine_01", 6 * k, 22 * k, 0)
        _set_rot(pb, "spine_02", -8 * k, 28 * k, 0)
        _set_rot(pb, "head", -10 * k, -36 * k, 12 * k)
        _set_rot(pb, "flap_L", 8 * k, 0, 32 * k)
        _set_rot(pb, "flap_R", 8 * k, 0, -32 * k)
        _set_rot(pb, "uarm_L", -16 * k, 0, 14 * k)
        _set_rot(pb, "uarm_R", 14 * k, 0, -14 * k)

    # ---- Rain of Obsedia calm actions (brown hair, peaceful upward rain appreciation) ----
    def anim_obsedia_idle(t, f, pb):
        a = t * math.tau
        _eye_flicker(f, pb)
        _set_rot(pb, "spine_01", -5 + 2 * math.sin(a), 0, 0)
        _set_rot(pb, "spine_02", -7, 0, 0)
        _set_rot(pb, "neck", -14, 0, 0)
        _set_rot(pb, "head", -22 + 3 * math.sin(a), 6 * math.sin(a * 0.5), 0)
        # Childlike upturned left palm held forward catching the black rain; right arm relaxed at side
        _set_rot(pb, "uarm_L", -28 - 4 * math.sin(a), 0, -8)
        _set_rot(pb, "farm_L", -44, 0, -14)
        _set_rot(pb, "uarm_R", -8 + 3 * math.cos(a), 0, 8)
        _set_rot(pb, "farm_R", -16, 0, 8)
        _set_rot(pb, "flap_L", 0, 0, 4 + 3 * math.sin(a))
        _set_rot(pb, "flap_R", 0, 0, -4 - 3 * math.sin(a))

    def anim_obsedia_walk(t, f, pb):
        a = t * math.tau
        s, c = math.sin(a), math.cos(a)
        _eye_flicker(f, pb)
        _set_loc(pb, "pelvis", 0, 0, -0.02 + 0.015 * abs(c))
        _set_rot(pb, "spine_02", -6, 4 * s, 0)
        _set_rot(pb, "neck", -14, 0, 0)
        _set_rot(pb, "head", -20, 6 * s, 0)
        _set_rot(pb, "thigh_L", 18 * s, 0, 0); _set_rot(pb, "thigh_R", -18 * s, 0, 0)
        _set_rot(pb, "uarm_L", -28 + 10 * s, 0, 14); _set_rot(pb, "uarm_R", -18 - 10 * s, 0, -14)

    def anim_obsedia_rest(t, f, pb):
        a = t * math.tau
        _eye_flicker(f, pb)
        _set_loc(pb, "pelvis", 0, 0, -0.32)
        _set_rot(pb, "thigh_L", -50, 0, 8); _set_rot(pb, "shin_L", 70, 0, 0)
        _set_rot(pb, "thigh_R", -50, 0, -8); _set_rot(pb, "shin_R", 70, 0, 0)
        _set_rot(pb, "neck", -18, 0, 0)
        _set_rot(pb, "head", -24 + 3 * math.sin(a), 0, 0)

    for aname, flen, fn, lp in [
        ("idle", 28, anim_idle, True),
        ("walk", 24, anim_walk, True),
        ("run", 16, anim_run, True),
        ("attack_primary", 20, anim_attack, False),
        ("attack_recovery", 14, anim_recovery, False),
        ("hit", 12, anim_hit, False),
        ("feed", 24, anim_feed, True),
        ("rest", 24, anim_rest, True),
        ("special", 28, anim_special, False),
        ("obsedia_idle", 28, anim_obsedia_idle, True),
        ("obsedia_walk", 24, anim_obsedia_walk, True),
        ("obsedia_rest", 24, anim_obsedia_rest, True),
    ]:
        create_action(arm, aname, flen, fn, loop=lp)
    arm.animation_data.action = bpy.data.actions["idle"]

    cam, target_z = setup_iso_camera(scene, cell_w=96, cell_h=112, bottom_pad_px=9, render_scale=2)
    aim_iso_camera(cam, 45.0, target_z)

    blend_path = ENEMIES_DIR / "blender_source/ghuuls/ghuul_specimen_b.blend"
    blend_path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(blend_path))
    export_creature_glb(arm, ENEMIES_DIR / "models_glb/ghuuls/ghuul_specimen_b.glb")

    render_presentation_shots(scene, arm, cam, target_z, c_cyg, c_stu, RAW_DIR / "present", "ghuul_specimen_b")
    set_light_mode(scene, c_cyg, c_stu, "cygnus")
    render_8dir_action(scene, arm, cam, target_z, "idle", [1, 6, 11, 16, 21, 25], RAW_DIR / "ghuul_specimen_b/idle")
    render_8dir_action(scene, arm, cam, target_z, "walk", [1, 4, 7, 10, 13, 16, 19, 22], RAW_DIR / "ghuul_specimen_b/walk")
    render_8dir_action(scene, arm, cam, target_z, "special", [1, 6, 11, 15, 20, 25], RAW_DIR / "ghuul_specimen_b/special")

    # Rain of Obsedia variant: swap ONLY Hair material slot -> brown hair, export variant GLB & render obsedia_idle!
    mesh_obj.data.materials[1] = mat_hair_obsedia
    export_creature_glb(arm, ENEMIES_DIR / "models_glb/ghuuls/ghuul_specimen_b_obsedia.glb")
    render_8dir_action(scene, arm, cam, target_z, "obsedia_idle", [1, 6, 11, 16, 21, 25], RAW_DIR / "ghuul_specimen_b/obsedia_idle")
    # Restore default white hair in memory
    mesh_obj.data.materials[1] = mat_hair_white
    print("Built ghuul_specimen_b (+ Obsedia brown-hair variant) OK.")


if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else ["all"]
    targets = set(argv)
    if "all" in targets or "skoth" in targets:
        build_skoth()
    if "all" in targets or "jawie" in targets:
        build_jawie()
    if "all" in targets or "talk" in targets:
        build_they_talk()
    if "all" in targets or "ghuul_b" in targets:
        build_ghuul_b()
