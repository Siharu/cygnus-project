#!/usr/bin/env python3
"""
Cygnus Enemy Production — BATCH 3: Heavy Enemy & Vocal Anatomy
  1. Bloater (Vocal Rejection): split-chest muscular vocal chamber framed by splayed ribs & distended throat (no poison/glow/exploding sacs)
  2. Jawie   (Aggressive Rejection — Expanded Animation Completion): full 16-action suite including Barrier Frustration,
     Barrier Ram, Jaw Strike, Repeated Double-Impact, Notice, Hit Front/Back, Stagger, Wake.

Run:
  blender --background --python tools/blender_creatures/build_batch3.py -- all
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


# ==============================================================================
# 1. BLOATER — VOCAL REJECTION (Muscular oral/throat chamber, splayed chest ribs)
# ==============================================================================
def build_bloater():
    scene = reset_scene()
    c_cyg, c_stu = setup_cygnus_lights(scene)
    set_light_mode(scene, c_cyg, c_stu, "cygnus")
    mat = make_atlas_material("Bloater_AtlasMat", TEX_DIR / "husk_bloater_atlas.png", roughness=0.90, specular=0.07)

    # Custom vocal-chamber rig: grounded heavy stance, dual throat expansion bones,
    # articulated splayed rib-frame bones, wide-hinging upper/lower vocal jaw & inner muscle chamber
    bones = [
        ("root",        None,          (0.0, 0.0, 0.0),      (0.0, 0.0, 0.24)),
        ("pelvis",      "root",        (0.0, 0.14, 0.72),    (0.0, 0.12, 0.90)),
        ("spine_01",    "pelvis",      (0.0, 0.12, 0.90),    (0.0, 0.04, 1.12)),
        ("spine_02",    "spine_01",    (0.0, 0.04, 1.12),    (0.0, -0.02, 1.36)),
        # Dedicated vocal chamber & throat controls
        ("throat_low",  "spine_02",    (0.0, -0.10, 1.18),   (0.0, -0.22, 1.36)),
        ("throat_mid",  "throat_low",  (0.0, -0.22, 1.36),   (0.0, -0.26, 1.54)),
        ("rib_L",       "spine_02",    (0.14, 0.02, 1.24),   (0.32, -0.16, 1.36)),
        ("rib_R",       "spine_02",    (-0.14, 0.02, 1.24),  (-0.32, -0.16, 1.36)),
        # Split head & hypertrophied muscular jaw
        ("head_upper",  "throat_mid",  (0.0, -0.16, 1.52),   (0.0, -0.34, 1.78)),
        ("jaw_lower",   "throat_mid",  (0.0, -0.20, 1.44),   (0.0, -0.44, 1.34)),
        ("oral_muscle", "throat_mid",  (0.0, -0.16, 1.48),   (0.0, -0.36, 1.54)),
        # Short braced counterweight arms
        ("clav_L",      "spine_02",    (0.14, 0.04, 1.32),   (0.34, 0.04, 1.26)),
        ("uarm_L",      "clav_L",      (0.34, 0.04, 1.26),   (0.42, 0.02, 0.96)),
        ("farm_L",      "uarm_L",      (0.42, 0.02, 0.96),   (0.38, -0.10, 0.70)),
        ("clav_R",      "spine_02",    (-0.14, 0.04, 1.32),  (-0.34, 0.04, 1.26)),
        ("uarm_R",      "clav_R",      (-0.34, 0.04, 1.26),  (-0.42, 0.02, 0.96)),
        ("farm_R",      "uarm_R",      (-0.42, 0.02, 0.96),  (-0.38, -0.10, 0.70)),
        # Heavy planted anchor legs
        ("thigh_L",     "pelvis",      (0.20, 0.14, 0.72),   (0.23, 0.06, 0.40)),
        ("shin_L",      "thigh_L",     (0.23, 0.06, 0.40),   (0.22, 0.14, 0.10)),
        ("foot_L",      "shin_L",      (0.22, 0.14, 0.10),   (0.22, -0.06, 0.04)),
        ("thigh_R",     "pelvis",      (-0.20, 0.14, 0.72),  (-0.23, 0.06, 0.40)),
        ("shin_R",      "thigh_R",     (-0.23, 0.06, 0.40),  (-0.22, 0.14, 0.10)),
        ("foot_R",      "shin_R",      (-0.22, 0.14, 0.10),  (-0.22, -0.06, 0.04)),
    ]
    arm = build_armature("Bloater", bones)

    sb = SculptBuilder("Bloater")
    # Swatches: (0,0) stretched pallid torso/limbs, (1,0) striated crimson vocal muscle,
    #           (2,0) deep dark resonant throat cavity, (3,0) splayed ivory ribs & teeth,
    #           (0,1) tattered dark trousers, (1,1) taut neck vocal bands

    # Heavy tattered pelvis & broad lower belly
    sb.add_loft([
        {'pos': (0.0, 0.16, 0.62), 'rx': 0.28, 'ry': 0.22, 'w': {'pelvis': 1.0}},
        {'pos': (0.0, 0.12, 0.84), 'rx': 0.30, 'ry': 0.24, 'w': {'pelvis': 0.65, 'spine_01': 0.35}},
        {'pos': (0.0, 0.06, 1.04), 'rx': 0.29, 'ry': 0.23, 'w': {'spine_01': 1.0}},
    ], (0, 1), segs=12)

    # Rear pallid spine-back & broad hunched shoulders supporting the vocal chamber
    sb.add_loft([
        {'pos': (0.0, 0.06, 1.02), 'rx': 0.30, 'ry': 0.22, 'w': {'spine_01': 0.6, 'spine_02': 0.4}},
        {'pos': (0.0, 0.04, 1.24), 'rx': 0.36, 'ry': 0.24, 'w': {'spine_02': 1.0}},
        {'pos': (0.0, 0.02, 1.44), 'rx': 0.30, 'ry': 0.20, 'w': {'spine_02': 0.7, 'throat_mid': 0.3}},
        {'pos': (0.0, -0.02, 1.54),'rx': 0.20, 'ry': 0.16, 'w': {'throat_mid': 0.6, 'head_upper': 0.4}},
    ], (0, 0), segs=12)

    # MASSIVE DISTENDED MUSCULAR VOCAL THROAT & CHEST CHAMBER (striated muscle, zero glow/sac look!)
    sb.add_loft([
        {'pos': (0.0, -0.10, 1.04), 'rx': 0.22, 'ry': 0.16, 'w': {'spine_01': 0.4, 'throat_low': 0.6}},
        {'pos': (0.0, -0.22, 1.22), 'rx': 0.28, 'ry': 0.22, 'w': {'throat_low': 1.0}},
        {'pos': (0.0, -0.27, 1.38), 'rx': 0.29, 'ry': 0.23, 'w': {'throat_low': 0.4, 'throat_mid': 0.6}},
        {'pos': (0.0, -0.24, 1.52), 'rx': 0.24, 'ry': 0.20, 'w': {'throat_mid': 1.0}},
    ], (1, 1), segs=12)

    # Splayed calcified collarbone/rib arches framing the muscular vocal chamber
    for side, sgn in (("L", 1), ("R", -1)):
        for rz, dr in ((1.14, 0.0), (1.28, 0.04), (1.42, -0.02)):
            sb.add_limb_chain(
                [(0.18 * sgn, 0.06, rz), (0.30 * sgn + dr * sgn, -0.04, rz + 0.04), (0.28 * sgn, -0.22, rz + 0.02)],
                [0.036, 0.030, 0.020], (3, 0),
                [{'spine_02': 0.5, f'rib_{side}': 0.5}, {f'rib_{side}': 1.0}, {f'rib_{side}': 1.0}],
                segs=6,
            )
        # Taut dark-crimson vocal straps wrapping throat to clavicle
        sb.add_limb_chain(
            [(0.22 * sgn, -0.08, 1.18), (0.20 * sgn, -0.24, 1.36), (0.15 * sgn, -0.32, 1.50)],
            [0.055, 0.062, 0.048], (1, 0),
            [{'throat_low': 0.6, f'rib_{side}': 0.4}, {'throat_mid': 1.0}, {'throat_mid': 0.5, 'oral_muscle': 0.5}],
            segs=6,
        )

    # UPPER CRANIUM & FLARED UPPER JAW ROOF (tilted back over the gaping muscular mouth!)
    sb.add_loft([
        {'pos': (0.0, -0.10, 1.56), 'rx': 0.18, 'ry': 0.16, 'w': {'head_upper': 1.0}},
        {'pos': (0.0, -0.20, 1.72), 'rx': 0.20, 'ry': 0.20, 'w': {'head_upper': 1.0}},
        {'pos': (0.0, -0.22, 1.84), 'rx': 0.15, 'ry': 0.15, 'w': {'head_upper': 1.0}},
    ], (0, 0), segs=10)
    # Upper palate muscular lip
    sb.add_box((0.0, -0.33, 1.62), (0.32, 0.20, 0.11), (-0.18, 0, 0), (1, 0), {'head_upper': 1.0}, taper_top=0.88)

    # DEEP DARK RESONANT THROAT CAVITY + DENSE INTERNAL ORAL MUSCLE FOLDS (signature trait!)
    sb.add_box((0.0, -0.30, 1.48), (0.28, 0.22, 0.22), (0.0, 0, 0), (2, 0), {'throat_mid': 0.6, 'oral_muscle': 0.4})
    # Thick striated muscular tissue bundles packed inside the mouth cavity!
    for mx, mz in ((-0.09, 1.52), (0.09, 1.52), (-0.07, 1.43), (0.07, 1.43), (0.0, 1.48)):
        sb.add_loft([
            {'pos': (mx * 0.7, -0.22, mz), 'rx': 0.042, 'ry': 0.042, 'w': {'throat_mid': 0.5, 'oral_muscle': 0.5}},
            {'pos': (mx,       -0.36, mz), 'rx': 0.052, 'ry': 0.048, 'w': {'oral_muscle': 1.0}},
            {'pos': (mx * 0.9, -0.42, mz), 'rx': 0.032, 'ry': 0.030, 'w': {'oral_muscle': 1.0}},
        ], (1, 0), segs=6)

    # HINGED ENLARGED LOWER JAW & FLARED MUSCLE CHEEKS
    sb.add_box((0.0, -0.35, 1.36), (0.34, 0.26, 0.11), (0.18, 0, 0), (0, 0), {'jaw_lower': 1.0}, taper_top=1.06)
    sb.add_box((0.0, -0.36, 1.40), (0.28, 0.20, 0.07), (0.18, 0, 0), (1, 0), {'jaw_lower': 1.0})
    # Upper & lower irregular teeth framing the muscular maw
    for tx in (-0.12, -0.06, 0.0, 0.06, 0.12):
        sb.add_spike((tx, -0.41, 1.58), (tx, -0.42, 1.52), 0.017, (3, 0), {'head_upper': 1.0})
        sb.add_spike((tx, -0.44, 1.40), (tx, -0.45, 1.46), 0.017, (3, 0), {'jaw_lower': 1.0})

    # Short knotted counterweight arms
    for side, sgn in (("L", 1), ("R", -1)):
        sb.add_limb_chain(
            [(0.30 * sgn, 0.04, 1.28), (0.39 * sgn, 0.03, 1.12), (0.42 * sgn, 0.02, 0.96),
             (0.40 * sgn, -0.04, 0.82), (0.38 * sgn, -0.10, 0.70)],
            [0.10, 0.084, 0.074, 0.066, 0.056], (0, 0),
            [{f'clav_{side}': 0.6, f'uarm_{side}': 0.4}, {f'uarm_{side}': 1.0},
             {f'uarm_{side}': 0.5, f'farm_{side}': 0.5}, {f'farm_{side}': 1.0}, {f'farm_{side}': 1.0}],
            segs=8,
        )
        sb.add_box((0.37 * sgn, -0.13, 0.64), (0.085, 0.095, 0.10), (0.2, 0, 0), (0, 0), {f'farm_{side}': 1.0})

    # Heavy wide-planted legs
    for side, sgn in (("L", 1), ("R", -1)):
        sb.add_limb_chain(
            [(0.20 * sgn, 0.14, 0.72), (0.22 * sgn, 0.10, 0.54), (0.23 * sgn, 0.06, 0.40),
             (0.22 * sgn, 0.10, 0.24), (0.22 * sgn, 0.14, 0.10)],
            [0.13, 0.115, 0.10, 0.088, 0.078], (0, 1),
            [{f'pelvis': 0.35, f'thigh_{side}': 0.65}, {f'thigh_{side}': 1.0},
             {f'thigh_{side}': 0.5, f'shin_{side}': 0.5}, {f'shin_{side}': 1.0}, {f'shin_{side}': 1.0}],
            segs=8,
        )
        sb.add_box((0.22 * sgn, 0.04, 0.06), (0.15, 0.27, 0.12), (0, 0, -0.12 * sgn), (0, 0), {f'foot_{side}': 1.0}, taper_top=0.80)

    mesh_obj = sb.build_object([mat], smooth=False)
    bind_mesh_to_armature(mesh_obj, arm)

    # ---- 30-FPS Animations (Bloater: vocal chamber contraction, multi-stage Full Scream!) ----
    def anim_idle(t, f, pb):
        a = t * math.tau
        s = math.sin(a)
        p = math.sin(a * 2)
        _loc(pb, "pelvis", 0, 0, -0.025 * abs(s))
        _rot(pb, "spine_01", 3 + 4 * s, 0, 0)
        _rot(pb, "throat_low", 5 * p, 0, 0)
        _rot(pb, "rib_L", 0, 0, 6 * p); _rot(pb, "rib_R", 0, 0, -6 * p)
        _rot(pb, "head_upper", -5 * s, 4 * math.sin(a * 0.5), 0)
        _rot(pb, "jaw_lower", 8 + 10 * max(0.0, p), 0, 0)
        _rot(pb, "oral_muscle", 6 * p, 0, 0)
        _rot(pb, "uarm_L", 6 * s, 0, 10); _rot(pb, "uarm_R", 6 * s, 0, -10)

    def anim_idle_v1(t, f, pb):
        # Suppressed Vocalization: prepares to scream, contracts throat, stops short!
        if t < 0.55:
            k = t / 0.55
            _rot(pb, "spine_02", -12 * k, 0, 0)
            _rot(pb, "head_upper", -22 * k, 0, 0)
            _rot(pb, "jaw_lower", 34 * k, 0, 0)
            _rot(pb, "rib_L", 0, 0, 16 * k); _rot(pb, "rib_R", 0, 0, -16 * k)
        else:
            k = (t - 0.55) / 0.45
            _rot(pb, "spine_02", -12 * (1 - k) + 10 * math.sin(k * math.pi), 0, 0)
            _rot(pb, "head_upper", -22 * (1 - k), 0, 0)
            _rot(pb, "jaw_lower", 34 * (1 - k), 0, 0)
            _rot(pb, "rib_L", 0, 0, 16 * (1 - k)); _rot(pb, "rib_R", 0, 0, -16 * (1 - k))

    def anim_walk(t, f, pb):
        a = t * math.tau
        s, c = math.sin(a), math.cos(a)
        _loc(pb, "pelvis", 0.05 * s, 0, -0.05 + 0.04 * abs(c))
        _rot(pb, "spine_01", 6, -8 * s, 4 * c)
        _rot(pb, "throat_mid", 6 * c, 0, 0)
        _rot(pb, "jaw_lower", 10 + 8 * abs(s), 0, 0)
        _rot(pb, "thigh_L", 24 * s, 0, 0); _rot(pb, "shin_L", -max(0.0, -26 * c), 0, 0)
        _rot(pb, "thigh_R", -24 * s, 0, 0); _rot(pb, "shin_R", -max(0.0, 26 * c), 0, 0)
        _rot(pb, "uarm_L", -16 * s, 0, 12); _rot(pb, "uarm_R", 16 * s, 0, -12)

    def anim_run(t, f, pb):
        # Heavy forceful advance (not agile)
        a = t * math.tau
        s, c = math.sin(a), math.cos(a)
        _loc(pb, "pelvis", 0.05 * s, -0.04, -0.08 + 0.05 * abs(c))
        _rot(pb, "spine_01", 14, -10 * s, 0)
        _rot(pb, "jaw_lower", 20 + 8 * s, 0, 0)
        _rot(pb, "thigh_L", 32 * s, 0, 0); _rot(pb, "thigh_R", -32 * s, 0, 0)
        _rot(pb, "uarm_L", -24 * s, 0, 16); _rot(pb, "uarm_R", 24 * s, 0, -16)

    def anim_notice(t, f, pb):
        k = min(1.0, t / 0.45)
        _rot(pb, "spine_02", -6 * k, 18 * k, 0)
        _rot(pb, "head_upper", -10 * k, 12 * k, 0)
        _rot(pb, "jaw_lower", 18 * k, 0, 0)

    def anim_full_scream(t, f, pb):
        # Multi-stage Full Scream:
        # 0.00-0.25: Stillness & deep inhale compression
        # 0.25-0.45: Neck/throat extend, ribs flare, oral muscles contract
        # 0.45-0.74: MAXIMUM JAW OPENING & sustained full-body scream tremor!
        # 0.74-1.00: Exhausted recoil & recovery
        if t < 0.25:
            k = t / 0.25
            _loc(pb, "pelvis", 0, 0.06 * k, -0.14 * k)
            _rot(pb, "spine_01", 16 * k, 0, 0)
            _rot(pb, "head_upper", 14 * k, 0, 0)
            _rot(pb, "jaw_lower", -6 * k, 0, 0)
            _rot(pb, "uarm_L", -18 * k, 0, -10 * k); _rot(pb, "uarm_R", -18 * k, 0, 10 * k)
        elif t < 0.45:
            k = (t - 0.25) / 0.20
            _loc(pb, "pelvis", 0, 0.06 - 0.14 * k, -0.14 + 0.12 * k)
            _rot(pb, "spine_01", 16 - 32 * k, 0, 0)
            _rot(pb, "throat_low", -16 * k, 0, 0)
            _rot(pb, "rib_L", 0, 0, 28 * k); _rot(pb, "rib_R", 0, 0, -28 * k)
            _rot(pb, "head_upper", 14 - 56 * k, 0, 0)
            _rot(pb, "jaw_lower", -6 + 68 * k, 0, 0)
            _rot(pb, "oral_muscle", -18 * k, 0, 0)
            _rot(pb, "uarm_L", -18 + 52 * k, 0, 24 * k); _rot(pb, "uarm_R", -18 + 52 * k, 0, -24 * k)
        elif t < 0.74:
            u = (t - 0.45) / 0.29
            vib = math.sin(u * math.tau * 5)
            _loc(pb, "pelvis", 0.015 * vib, -0.08, -0.02)
            _rot(pb, "spine_01", -16 + 3 * vib, 0, 0)
            _rot(pb, "throat_low", -16 + 4 * vib, 0, 0)
            _rot(pb, "rib_L", 0, 0, 28 + 6 * vib); _rot(pb, "rib_R", 0, 0, -28 - 6 * vib)
            _rot(pb, "head_upper", -42 + 4 * vib, 0, 0)
            _rot(pb, "jaw_lower", 62 + 6 * vib, 0, 0)
            _rot(pb, "oral_muscle", -18 + 10 * vib, 0, 0)
            _rot(pb, "uarm_L", 34, 0, 26); _rot(pb, "uarm_R", 34, 0, -26)
        else:
            k = (t - 0.74) / 0.26
            _loc(pb, "pelvis", 0, -0.08 * (1 - k), -0.08 * math.sin(k * math.pi))
            _rot(pb, "spine_01", -16 * (1 - k) + 12 * math.sin(k * math.pi), 0, 0)
            _rot(pb, "throat_low", -16 * (1 - k), 0, 0)
            _rot(pb, "rib_L", 0, 0, 28 * (1 - k)); _rot(pb, "rib_R", 0, 0, -28 * (1 - k))
            _rot(pb, "head_upper", -42 * (1 - k), 0, 0)
            _rot(pb, "jaw_lower", 62 * (1 - k), 0, 0)
            _rot(pb, "uarm_L", 34 * (1 - k), 0, 26 * (1 - k)); _rot(pb, "uarm_R", 34 * (1 - k), 0, -26 * (1 - k))

    def anim_recovery(t, f, pb):
        k = 1.0 - t
        _loc(pb, "pelvis", 0, 0, -0.10 * k)
        _rot(pb, "spine_01", 18 * k, 0, 0)
        _rot(pb, "jaw_lower", 20 * k, 0, 0)

    def anim_hit_front(t, f, pb):
        k = math.sin(t * math.pi)
        _loc(pb, "pelvis", 0, 0.08 * k, -0.04 * k)
        _rot(pb, "spine_01", -16 * k, 0, 0)
        _rot(pb, "throat_low", 14 * k, 0, 0)
        _rot(pb, "jaw_lower", 28 * k, 0, 0)

    def anim_hit_back(t, f, pb):
        k = math.sin(t * math.pi)
        _loc(pb, "pelvis", 0, -0.08 * k, -0.04 * k)
        _rot(pb, "spine_01", 20 * k, 0, 0)
        _rot(pb, "head_upper", 16 * k, 0, 0)

    def anim_feed(t, f, pb):
        a = t * math.tau
        _loc(pb, "pelvis", 0, -0.06, -0.22)
        _rot(pb, "spine_01", 32, 0, 0)
        _rot(pb, "head_upper", -14 + 8 * math.sin(a * 2), 0, 0)
        _rot(pb, "jaw_lower", 26 + 22 * abs(math.sin(a * 2)), 0, 0)
        _rot(pb, "oral_muscle", 18 * math.sin(a * 2), 0, 0)

    def anim_rest(t, f, pb):
        a = t * math.tau
        _loc(pb, "pelvis", 0, 0, -0.22)
        _rot(pb, "spine_01", 16, 0, 0)
        _rot(pb, "throat_low", 6 * math.sin(a), 0, 0)
        _rot(pb, "jaw_lower", 8 + 4 * math.sin(a), 0, 0)

    def anim_special(t, f, pb):
        # Sustained summoning resonance call sweeping side to side
        a = t * math.tau
        k = math.sin(t * math.pi)
        _rot(pb, "spine_01", -12 * k, 22 * math.sin(a), 0)
        _rot(pb, "head_upper", -34 * k, 0, 0)
        _rot(pb, "jaw_lower", 54 * k, 0, 0)
        _rot(pb, "rib_L", 0, 0, 24 * k); _rot(pb, "rib_R", 0, 0, -24 * k)

    for aname, flen, fn, lp in [
        ("idle", 48, anim_idle, True),
        ("idle_variant_01", 44, anim_idle_v1, False),
        ("walk", 32, anim_walk, True),
        ("run", 22, anim_run, True),
        ("notice", 18, anim_notice, False),
        ("attack_primary", 40, anim_full_scream, False),
        ("attack_recovery", 18, anim_recovery, False),
        ("hit_front", 12, anim_hit_front, False),
        ("hit_back", 12, anim_hit_back, False),
        ("feed", 44, anim_feed, True),
        ("rest", 48, anim_rest, True),
        ("special", 44, anim_special, False),
    ]:
        create_action(arm, aname, flen, fn, loop=lp)
    arm.animation_data.action = bpy.data.actions["idle"]

    cam, target_z = setup_iso_camera(scene, cell_w=96, cell_h=112, bottom_pad_px=10, render_scale=2)
    aim_iso_camera(cam, 45.0, target_z)

    bp = ENEMIES_DIR / "blender_source/husks/husk_bloater.blend"
    bp.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(bp))
    export_creature_glb(arm, ENEMIES_DIR / "models_glb/husks/husk_bloater.glb")

    render_presentation_shots(scene, arm, cam, target_z, c_cyg, c_stu, RAW_DIR / "present", "husk_bloater", pres_scale=1.18)
    set_light_mode(scene, c_cyg, c_stu, "cygnus")
    render_8dir_action(scene, arm, cam, target_z, "idle", [1, 9, 17, 25, 33, 41], RAW_DIR / "husk_bloater/idle")
    render_8dir_action(scene, arm, cam, target_z, "walk", [1, 7, 13, 19, 25, 30], RAW_DIR / "husk_bloater/walk")
    render_8dir_action(scene, arm, cam, target_z, "attack_primary", [1, 6, 12, 18, 22, 27, 33, 39], RAW_DIR / "husk_bloater/attack_primary")
    render_8dir_action(scene, arm, cam, target_z, "special", [1, 9, 17, 25, 33, 41], RAW_DIR / "husk_bloater/special")
    print("Built husk_bloater OK.")


# ==============================================================================
# 2. JAWIE — AGGRESSIVE REJECTION (Expanded Batch 3 Complete Animation Library)
# ==============================================================================
def build_jawie_expanded():
    scene = reset_scene()
    c_cyg, c_stu = setup_cygnus_lights(scene)
    set_light_mode(scene, c_cyg, c_stu, "cygnus")
    mat = make_atlas_material("Jawie_AtlasMat", TEX_DIR / "husk_jawie_atlas.png", roughness=0.90, specular=0.08)

    bones = [
        ("root",       None,         (0.0, 0.0, 0.0),      (0.0, 0.0, 0.25)),
        ("pelvis",     "root",       (0.0, 0.24, 0.72),    (0.0, 0.16, 0.90)),
        ("spine_01",   "pelvis",     (0.0, 0.16, 0.90),    (0.0, 0.02, 1.15)),
        ("hump",       "spine_01",   (0.0, 0.02, 1.15),    (0.0, -0.14, 1.44)),
        ("neck_01",    "hump",       (0.0, -0.14, 1.44),   (0.0, -0.36, 1.42)),
        ("skull",      "neck_01",    (0.0, -0.36, 1.42),   (0.0, -0.60, 1.48)),
        ("jaw_lower",  "neck_01",    (0.0, -0.34, 1.32),   (0.0, -0.68, 1.24)),
        ("jaw_L",      "jaw_lower",  (0.14, -0.44, 1.30),  (0.24, -0.68, 1.26)),
        ("jaw_R",      "jaw_lower",  (-0.14, -0.44, 1.30), (-0.24, -0.68, 1.26)),
        ("ram_sh_R",   "hump",       (-0.16, -0.06, 1.36), (-0.42, -0.14, 1.28)),
        ("ram_arm_R",  "ram_sh_R",   (-0.42, -0.14, 1.28), (-0.54, -0.22, 0.86)),
        ("ram_fore_R", "ram_arm_R",  (-0.54, -0.22, 0.86), (-0.50, -0.36, 0.36)),
        ("ram_fist_R", "ram_fore_R", (-0.50, -0.36, 0.36), (-0.48, -0.44, 0.12)),
        ("sh_L",       "hump",       (0.16, -0.04, 1.34),  (0.32, -0.08, 1.24)),
        ("arm_L",      "sh_L",       (0.32, -0.08, 1.24),  (0.40, -0.18, 0.96)),
        ("fore_L",     "arm_L",      (0.40, -0.18, 0.96),  (0.34, -0.34, 0.72)),
        ("hand_L",     "fore_L",     (0.34, -0.34, 0.72),  (0.32, -0.44, 0.62)),
        ("thigh_L",    "pelvis",     (0.22, 0.24, 0.72),   (0.26, 0.06, 0.42)),
        ("shin_L",     "thigh_L",    (0.26, 0.06, 0.42),   (0.24, 0.22, 0.10)),
        ("foot_L",     "shin_L",     (0.24, 0.22, 0.10),   (0.26, 0.02, 0.04)),
        ("thigh_R",    "pelvis",     (-0.22, 0.24, 0.72),  (-0.26, 0.06, 0.42)),
        ("shin_R",     "thigh_R",    (-0.26, 0.06, 0.42),  (-0.24, 0.22, 0.10)),
        ("foot_R",     "shin_R",     (-0.24, 0.22, 0.10),  (-0.26, 0.02, 0.04)),
    ]
    arm = build_armature("Jawie", bones)

    sb = SculptBuilder("Jawie")
    sb.add_loft([
        {'pos': (0.0, 0.26, 0.60), 'rx': 0.28, 'ry': 0.22, 'w': {'pelvis': 1.0}},
        {'pos': (0.0, 0.22, 0.78), 'rx': 0.29, 'ry': 0.23, 'w': {'pelvis': 0.75, 'spine_01': 0.25}},
        {'pos': (0.0, 0.14, 0.94), 'rx': 0.27, 'ry': 0.21, 'w': {'pelvis': 0.3, 'spine_01': 0.7}},
    ], (0, 1), segs=12)
    sb.add_loft([
        {'pos': (0.0, 0.12, 0.92),  'rx': 0.28, 'ry': 0.22, 'w': {'spine_01': 1.0}},
        {'pos': (0.0, 0.02, 1.12),  'rx': 0.36, 'ry': 0.28, 'w': {'spine_01': 0.5, 'hump': 0.5}},
        {'pos': (-0.03, -0.09, 1.34),'rx': 0.42, 'ry': 0.34, 'w': {'hump': 1.0}},
        {'pos': (-0.02, -0.14, 1.56),'rx': 0.32, 'ry': 0.28, 'w': {'hump': 0.85, 'neck_01': 0.15}},
        {'pos': (0.0, -0.12, 1.66), 'rx': 0.18, 'ry': 0.17, 'w': {'hump': 1.0}},
    ], (0, 0), segs=12)
    for sgn in (-1, 1):
        sb.add_limb_chain(
            [(0.16 * sgn, 0.04, 1.48), (0.18 * sgn, -0.18, 1.44), (0.16 * sgn, -0.36, 1.38)],
            [0.11, 0.13, 0.10], (1, 0),
            [{'hump': 0.8, 'neck_01': 0.2}, {'hump': 0.3, 'neck_01': 0.7}, {'neck_01': 0.5, 'skull': 0.5}],
            segs=8,
        )
    sb.add_limb_chain(
        [(0.0, -0.16, 1.16), (0.0, -0.30, 1.24), (0.0, -0.44, 1.28)],
        [(0.18, 0.14), (0.19, 0.16), (0.17, 0.14)], (2, 1),
        [{'hump': 0.5, 'neck_01': 0.5}, {'neck_01': 0.8, 'skull': 0.2}, {'neck_01': 0.4, 'jaw_lower': 0.6}],
        segs=10,
    )
    sb.add_loft([
        {'pos': (0.0, -0.34, 1.42), 'rx': 0.19, 'ry': 0.16, 'w': {'skull': 0.7, 'neck_01': 0.3}},
        {'pos': (0.0, -0.50, 1.46), 'rx': 0.21, 'ry': 0.14, 'w': {'skull': 1.0}},
        {'pos': (0.0, -0.66, 1.42), 'rx': 0.17, 'ry': 0.10, 'w': {'skull': 1.0}},
    ], (0, 0), segs=10)
    sb.add_box((0.0, -0.58, 1.50), (0.32, 0.16, 0.09), (0.2, 0, 0), (2, 0), {'skull': 1.0}, taper_top=0.82)
    sb.add_box((0.0, -0.56, 1.32), (0.30, 0.28, 0.18), (0.1, 0, 0), (3, 0), {'skull': 0.5, 'jaw_lower': 0.5})
    sb.add_box((0.0, -0.58, 1.20), (0.38, 0.42, 0.14), (0.14, 0, 0), (0, 0), {'jaw_lower': 1.0}, taper_top=1.08)
    for side, sgn in (("L", 1), ("R", -1)):
        sb.add_box((0.20 * sgn, -0.60, 1.24), (0.12, 0.40, 0.16), (0.10, 0, -0.18 * sgn), (1, 0), {f'jaw_{side}': 0.8, 'jaw_lower': 0.2}, taper_top=0.92)
        sb.add_box((0.22 * sgn, -0.64, 1.21), (0.08, 0.34, 0.09), (0.08, 0, -0.20 * sgn), (2, 0), {f'jaw_{side}': 0.9, 'jaw_lower': 0.1})
    for tx in (-0.17, -0.10, -0.03, 0.03, 0.10, 0.17):
        h_mul = 1.35 if abs(tx) > 0.13 else 1.0
        sb.add_spike((tx, -0.69, 1.38), (tx * 0.95, -0.71, 1.38 - 0.085 * h_mul), 0.024 * h_mul, (2, 0), {'skull': 1.0})
        sb.add_spike((tx * 1.12, -0.74, 1.24), (tx * 1.05, -0.76, 1.24 + 0.095 * h_mul), 0.026 * h_mul, (2, 0), {'jaw_lower': 1.0})
    sb.add_loft([
        {'pos': (-0.28, -0.10, 1.34), 'rx': 0.21, 'ry': 0.21, 'w': {'hump': 0.4, 'ram_sh_R': 0.6}},
        {'pos': (-0.44, -0.16, 1.20), 'rx': 0.20, 'ry': 0.19, 'w': {'ram_sh_R': 0.3, 'ram_arm_R': 0.7}},
        {'pos': (-0.54, -0.22, 0.86), 'rx': 0.16, 'ry': 0.16, 'w': {'ram_arm_R': 0.5, 'ram_fore_R': 0.5}},
        {'pos': (-0.52, -0.30, 0.54), 'rx': 0.19, 'ry': 0.18, 'w': {'ram_fore_R': 1.0}},
        {'pos': (-0.50, -0.37, 0.30), 'rx': 0.18, 'ry': 0.17, 'w': {'ram_fore_R': 0.4, 'ram_fist_R': 0.6}},
    ], (0, 0), segs=10)
    sb.add_limb_chain(
        [(-0.22, -0.02, 1.50), (-0.36, -0.08, 1.44), (-0.46, -0.14, 1.32), (-0.50, -0.18, 1.14)],
        [(0.11, 0.13), (0.14, 0.15), (0.14, 0.14), (0.09, 0.10)], (1, 0),
        [{'hump': 0.7, 'ram_sh_R': 0.3}, {'ram_sh_R': 0.8, 'hump': 0.2}, {'ram_sh_R': 0.4, 'ram_arm_R': 0.6}, {'ram_arm_R': 1.0}],
        segs=8,
    )
    sb.add_box((-0.49, -0.40, 0.18), (0.26, 0.28, 0.22), (0.15, 0, -0.1), (1, 1), {'ram_fist_R': 1.0}, taper_top=0.90)
    for kx in (-0.57, -0.50, -0.43):
        sb.add_spike((kx, -0.50, 0.16), (kx, -0.56, 0.10), 0.030, (2, 0), {'ram_fist_R': 1.0})
    sb.add_limb_chain(
        [(0.28, -0.06, 1.30), (0.37, -0.12, 1.12), (0.40, -0.18, 0.96), (0.35, -0.30, 0.76)],
        [0.13, 0.10, 0.088, 0.075], (0, 0),
        [{'sh_L': 0.6, 'arm_L': 0.4}, {'arm_L': 1.0}, {'arm_L': 0.5, 'fore_L': 0.5}, {'fore_L': 0.6, 'hand_L': 0.4}],
        segs=8,
    )
    sb.add_box((0.33, -0.39, 0.67), (0.12, 0.14, 0.12), (0.3, 0, 0.2), (1, 1), {'hand_L': 1.0})
    for fi in (-0.035, 0.0, 0.035):
        sb.add_spike((0.33 + fi, -0.44, 0.64), (0.33 + fi, -0.51, 0.56), 0.018, (2, 0), {'hand_L': 1.0})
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

    # ---- Complete Batch 3 16-Action Suite for Jawie ----
    def anim_idle(t, f, pb):
        a = t * math.tau
        b = math.sin(a)
        _loc(pb, "pelvis", 0, 0, -0.03 * abs(b))
        _rot(pb, "spine_01", 4 + 4 * b, 0, 0)
        _rot(pb, "hump", 5 * b, 0, 0)
        _rot(pb, "neck_01", -4 * b, 4 * math.sin(a * 0.5), 0)
        _rot(pb, "jaw_lower", 14 + 12 * max(0.0, math.sin(a * 2)), 0, 0)
        _rot(pb, "jaw_L", 0, 0, 8 * max(0.0, math.sin(a * 2)))
        _rot(pb, "jaw_R", 0, 0, -8 * max(0.0, math.sin(a * 2)))
        _rot(pb, "ram_arm_R", 4 * b, 0, -4); _rot(pb, "arm_L", -6 * b, 0, 6)

    def anim_barrier_frustration(t, f, pb):
        # Idle Variant: short agitated controlled bumps against an unseen barrier!
        bump = max(0.0, math.sin(t * math.tau * 2))
        _loc(pb, "pelvis", 0, -0.12 * bump, -0.06 * bump)
        _rot(pb, "spine_01", 16 * bump, -10 * bump, 0)
        _rot(pb, "ram_arm_R", -32 * bump, 0, 10 * bump)
        _rot(pb, "jaw_lower", 26 * bump, 0, 0)

    def anim_walk(t, f, pb):
        a = t * math.tau
        s, c = math.sin(a), math.cos(a)
        _loc(pb, "pelvis", 0.05 * s, -0.02, -0.06 + 0.04 * abs(c))
        _rot(pb, "pelvis", 6, -8 * s, 0)
        _rot(pb, "spine_01", 8 + 4 * abs(c), 10 * s, 0)
        _rot(pb, "neck_01", -6, -8 * s, 0)
        _rot(pb, "jaw_lower", 16 + 10 * abs(s), 0, 0)
        _rot(pb, "thigh_L", 26 * s, 0, 0); _rot(pb, "shin_L", -max(0.0, -28 * c), 0, 0)
        _rot(pb, "thigh_R", -26 * s, 0, 0); _rot(pb, "shin_R", -max(0.0, 28 * c), 0, 0)
        _rot(pb, "ram_arm_R", 24 * s, 0, -6); _rot(pb, "arm_L", -26 * s, 0, 8)

    def anim_run(t, f, pb):
        a = t * math.tau
        s, c = math.sin(a), math.cos(a)
        _loc(pb, "pelvis", 0.04 * s, -0.08, -0.12 + 0.07 * abs(c))
        _rot(pb, "spine_01", 18, 6 * s, 0)
        _rot(pb, "hump", 14, 0, 0)
        _rot(pb, "skull", -14, 0, 0)
        _rot(pb, "jaw_lower", 30 + 10 * s, 0, 0)
        _rot(pb, "thigh_L", 38 * s, 0, 0); _rot(pb, "thigh_R", -38 * s, 0, 0)
        _rot(pb, "ram_arm_R", 34 * c - 12, 0, -10); _rot(pb, "arm_L", -34 * c, 0, 12)

    def anim_notice(t, f, pb):
        k = min(1.0, t / 0.40)
        _loc(pb, "pelvis", 0, -0.05 * k, -0.06 * k)
        _rot(pb, "spine_01", 10 * k, 0, 0)
        _rot(pb, "neck_01", -8 * k, 14 * k, 0)
        _rot(pb, "jaw_lower", 24 * k, 0, 0)

    def anim_ram(t, f, pb):
        if t < 0.32:
            k = t / 0.32
            _loc(pb, "pelvis", 0, 0.16 * k, -0.10 * k)
            _rot(pb, "spine_01", -12 * k, 18 * k, 0)
            _rot(pb, "ram_arm_R", 28 * k, 0, -18 * k)
            _rot(pb, "jaw_lower", 34 * k, 0, 0)
        elif t < 0.62:
            k = (t - 0.32) / 0.30
            _loc(pb, "pelvis", 0, 0.16 - 0.42 * k, -0.10 - 0.04 * k)
            _rot(pb, "spine_01", -12 + 38 * k, 18 - 40 * k, 0)
            _rot(pb, "hump", 16 * k, 0, 0)
            _rot(pb, "ram_sh_R", 0, -24 * k, 0)
            _rot(pb, "ram_arm_R", 28 - 82 * k, 0, -18 + 24 * k)
            _rot(pb, "jaw_lower", 34 - 28 * k, 0, 0)
        else:
            k = (t - 0.62) / 0.38
            _loc(pb, "pelvis", 0, -0.26 * (1 - k), -0.14 * (1 - k))
            _rot(pb, "spine_01", 26 * (1 - k), -22 * (1 - k), 0)
            _rot(pb, "ram_arm_R", -54 * (1 - k), 0, 6 * (1 - k))

    def anim_bite(t, f, pb):
        if t < 0.38:
            k = t / 0.38
            _loc(pb, "pelvis", 0, 0.08 * k, -0.05 * k)
            _rot(pb, "neck_01", -24 * k, 0, 0); _rot(pb, "skull", -16 * k, 0, 0)
            _rot(pb, "jaw_lower", 54 * k, 0, 0)
            _rot(pb, "jaw_L", 0, 0, 22 * k); _rot(pb, "jaw_R", 0, 0, -22 * k)
        elif t < 0.56:
            k = (t - 0.38) / 0.18
            _loc(pb, "pelvis", 0, 0.08 - 0.24 * k, -0.05)
            _rot(pb, "neck_01", -24 + 44 * k, 0, 0); _rot(pb, "skull", -16 + 24 * k, 0, 0)
            _rot(pb, "jaw_lower", 54 * (1 - k), 0, 0)
            _rot(pb, "jaw_L", 0, 0, 22 * (1 - k)); _rot(pb, "jaw_R", 0, 0, -22 * (1 - k))
        else:
            k = (t - 0.56) / 0.44
            _loc(pb, "pelvis", 0, -0.16 * (1 - k), -0.05 * (1 - k))
            _rot(pb, "neck_01", 20 * (1 - k), 0, 0)
            _rot(pb, "jaw_lower", 10 * math.sin(k * math.pi), 0, 0)

    def anim_double_impact(t, f, pb):
        # Attack 03: Two consecutive rams with different body posture on the second strike + balance recovery!
        if t < 0.35:
            u = t / 0.35
            s = math.sin(u * math.pi)
            _loc(pb, "pelvis", 0, -0.24 * s, -0.08 * s)
            _rot(pb, "spine_01", 22 * s, -20 * s, 0)
            _rot(pb, "ram_arm_R", -52 * s, 0, 14 * s)
            _rot(pb, "jaw_lower", 24 * s, 0, 0)
        elif t < 0.72:
            # Second heavier low-head & shoulder slam!
            u = (t - 0.35) / 0.37
            s = math.sin(u * math.pi)
            _loc(pb, "pelvis", 0.04 * s, -0.34 * s, -0.16 * s)
            _rot(pb, "spine_01", 34 * s, 16 * s, 0)
            _rot(pb, "hump", 20 * s, 0, 0)
            _rot(pb, "neck_01", 14 * s, 0, 0)
            _rot(pb, "jaw_lower", 42 * s, 0, 0)
            _rot(pb, "arm_L", -46 * s, 0, -16 * s)
        else:
            # Balance recovery recoil
            u = (t - 0.72) / 0.28
            s = math.sin(u * math.pi)
            _loc(pb, "pelvis", 0, 0.10 * s, -0.08 * s)
            _rot(pb, "spine_01", -12 * s, 8 * s, 0)

    def anim_recovery(t, f, pb):
        k = math.sin(t * math.pi)
        _loc(pb, "pelvis", 0, -0.06 * (1 - t), -0.06 * k)
        _rot(pb, "neck_01", -12 * k, 10 * math.sin(t * math.tau), 0)
        _rot(pb, "jaw_lower", 20 * k, 0, 0)

    def anim_hit_front(t, f, pb):
        k = math.sin(t * math.pi)
        _loc(pb, "pelvis", 0, 0.06 * k, -0.02 * k)
        _rot(pb, "neck_01", -16 * k, 10 * k, 0)
        _rot(pb, "jaw_lower", 28 * k, 0, 0)

    def anim_hit_back(t, f, pb):
        k = math.sin(t * math.pi)
        _loc(pb, "pelvis", 0, -0.08 * k, -0.04 * k)
        _rot(pb, "spine_01", 18 * k, 0, 0)
        _rot(pb, "jaw_lower", 18 * k, 0, 0)

    def anim_stagger(t, f, pb):
        a = t * math.tau
        k = math.sin(t * math.pi)
        _loc(pb, "pelvis", 0.08 * math.sin(a), 0.14 * k, -0.10 * k)
        _rot(pb, "spine_01", -14 * k, 18 * math.sin(a), 10 * math.cos(a))
        _rot(pb, "ram_arm_R", 20 * k, 0, -16 * k)

    def anim_feed(t, f, pb):
        a = t * math.tau
        _loc(pb, "pelvis", 0, -0.06, -0.22)
        _rot(pb, "spine_01", 28, 0, 0)
        _rot(pb, "neck_01", 26 + 10 * math.sin(a * 2), 12 * math.sin(a), 0)
        _rot(pb, "jaw_lower", 24 + 24 * abs(math.sin(a * 2)), 0, 0)
        _rot(pb, "ram_arm_R", -28, 0, 10)

    def anim_rest(t, f, pb):
        a = t * math.tau
        _loc(pb, "pelvis", 0, 0.06, -0.28)
        _rot(pb, "thigh_L", -34, 0, 0); _rot(pb, "thigh_R", -34, 0, 0)
        _rot(pb, "spine_01", 18 + 3 * math.sin(a), 0, 0)
        _rot(pb, "jaw_lower", 10 + 4 * math.sin(a), 0, 0)

    def anim_wake(t, f, pb):
        k = 1.0 - t
        _loc(pb, "pelvis", 0, 0.06 * k, -0.28 * k)
        _rot(pb, "thigh_L", -34 * k, 0, 0); _rot(pb, "thigh_R", -34 * k, 0, 0)
        _rot(pb, "spine_01", 18 * k, 0, 0)
        _rot(pb, "jaw_lower", 26 * math.sin(t * math.pi), 0, 0)

    def anim_obsedia(t, f, pb):
        a = t * math.tau
        _rot(pb, "spine_01", -10, 0, 0)
        _rot(pb, "neck_01", -24 + 3 * math.sin(a), 0, 0)
        _rot(pb, "skull", -16, 0, 0)
        _rot(pb, "jaw_lower", 12, 0, 0)

    for aname, flen, fn, lp in [
        ("idle", 48, anim_idle, True),
        ("idle_variant_01", 40, anim_barrier_frustration, True),
        ("walk", 28, anim_walk, True),
        ("run", 20, anim_run, True),
        ("notice", 18, anim_notice, False),
        ("attack_primary", 24, anim_ram, False),
        ("attack_secondary", 22, anim_bite, False),
        ("attack_tertiary", 34, anim_double_impact, False),
        ("attack_recovery", 16, anim_recovery, False),
        ("hit_front", 12, anim_hit_front, False),
        ("hit_back", 12, anim_hit_back, False),
        ("stagger", 20, anim_stagger, False),
        ("feed", 40, anim_feed, True),
        ("rest", 48, anim_rest, True),
        ("wake", 22, anim_wake, False),
        ("obsedia_idle", 48, anim_obsedia, True),
    ]:
        create_action(arm, aname, flen, fn, loop=lp)
    arm.animation_data.action = bpy.data.actions["idle"]

    cam, target_z = setup_iso_camera(scene, cell_w=96, cell_h=96, bottom_pad_px=10, render_scale=2)
    aim_iso_camera(cam, 45.0, target_z)

    bp = ENEMIES_DIR / "blender_source/husks/husk_jawie.blend"
    bp.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(bp))
    export_creature_glb(arm, ENEMIES_DIR / "models_glb/husks/husk_jawie.glb")

    render_presentation_shots(scene, arm, cam, target_z, c_cyg, c_stu, RAW_DIR / "present", "husk_jawie", pres_scale=1.18)
    set_light_mode(scene, c_cyg, c_stu, "cygnus")
    render_8dir_action(scene, arm, cam, target_z, "idle", [1, 9, 17, 25, 33, 41], RAW_DIR / "husk_jawie/idle")
    render_8dir_action(scene, arm, cam, target_z, "walk", [1, 6, 11, 16, 21, 26], RAW_DIR / "husk_jawie/walk")
    render_8dir_action(scene, arm, cam, target_z, "attack_primary", [1, 5, 9, 13, 17, 21], RAW_DIR / "husk_jawie/attack_primary")
    render_8dir_action(scene, arm, cam, target_z, "attack_secondary", [1, 5, 9, 12, 16, 20], RAW_DIR / "husk_jawie/attack_secondary")
    render_8dir_action(scene, arm, cam, target_z, "attack_tertiary", [1, 7, 13, 19, 25, 31], RAW_DIR / "husk_jawie/attack_tertiary")
    print("Built husk_jawie (expanded) OK.")


if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else ["all"]
    targets = set(argv)
    if "all" in targets or "bloater" in targets:
        build_bloater()
    if "all" in targets or "jawie" in targets:
        build_jawie_expanded()
