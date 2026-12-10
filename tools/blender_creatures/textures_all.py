#!/usr/bin/env python3
"""
Generate restrained pixel-art UV texture atlases (128x128, 4x4 grid of 32x32 swatches)
for ALL remaining Cygnus creatures (Batches 1-4).
Every creature has a distinct, lore-grounded muted palette (no neon, no glossy plastic, no generic zombies).
"""
import sys
from pathlib import Path
from PIL import Image

ROOT = Path("/home/antigravity/Siharu/cygnus-project")
sys.path.insert(0, str(ROOT / "tools/blender_creatures"))
from textures import fill_swatch, SIZE, OUT_DIR


def save_atlas(name, swatches):
    im = Image.new("RGB", (SIZE, SIZE), (22, 25, 32))
    for (gx, gy, base, dark, light, style, seed, accent) in swatches:
        fill_swatch(im, gx, gy, base, dark, light, style=style, seed=seed, accent=accent)
    im.save(OUT_DIR / f"{name}_atlas.png")


def build_all_textures():
    # ---- BATCH 1: Glowbub, White, Oldbones ----
    # 1. Glowbub: dark moth-charcoal folded hide, pale waxy optic-aperture dish (non-glowing!), damp slate-olive chitinous folds, pale underside
    save_atlas("husk_glowbub", [
        (0, 0, (62, 66, 74),    (36, 40, 48),   (88, 94, 104),  "leather",      101, None),  # folded dark hide
        (1, 0, (86, 94, 96),    (54, 62, 66),   (114, 124, 126),"flesh_muscle", 102, None),  # pale damp neck stalk
        (2, 0, (172, 184, 182), (118, 130, 132),(208, 218, 214),"skin_pale",    103, None),  # light-fixated pale sensory dish (matte, not glowing)
        (3, 0, (24, 28, 36),    (10, 12, 18),   (46, 54, 66),   "eyeshine",     104, None),  # deep dark pupil/aperture ring
        (0, 1, (74, 66, 62),    (46, 40, 38),   (98, 88, 82),   "weave",        105, None),  # remnant torn clothing shred
        (1, 1, (48, 44, 48),    (26, 24, 28),   (70, 64, 68),   "leather",      106, None),  # dark hooked support claws
        (2, 1, (108, 76, 72),   (70, 46, 46),   (134, 98, 92),  "wound",        107, None),  # creased ventral tissue
    ])

    # 2. White: muted ashen-bruised skin (NOT Ghuul pure white!), long PURE WHITE hair, hardened calcified ivory-bone blade fingers!
    save_atlas("husk_white", [
        (0, 0, (116, 114, 120), (78, 76, 86),   (146, 144, 150),"skin_pale",    111, None),  # cold ashen-slate skin (clearly distinct from Ghuul pure white)
        (1, 0, (238, 242, 248), (186, 196, 212),(252, 254, 255),"hair",         112, None),  # shock-white hair
        (2, 0, (214, 206, 186), (156, 148, 132),(238, 232, 216),"bone",         113, None),  # calcified sharp ivory-bone fingers
        (3, 0, (66, 60, 68),    (40, 36, 44),   (90, 82, 92),   "weave",        114, None),  # tattered muted rag dress/shroud
        (0, 1, (96, 68, 72),    (62, 42, 48),   (124, 92, 96),  "flesh_muscle", 115, None),  # taut forearm/tendon joints
        (1, 1, (26, 24, 30),    (12, 12, 16),   (48, 44, 54),   "wound",        116, None),  # sunken dark sockets
    ])

    # 3. Oldbones: heavily reinforced dense pale-ochre/grey cranial flesh, hardened extruded ivory spinal bone, weathered dark cardigan/coat
    save_atlas("husk_oldbones", [
        (0, 0, (132, 122, 114), (88, 80, 76),   (162, 152, 142),"flesh_muscle", 121, None),  # dense reinforced cranial flesh
        (1, 0, (212, 202, 178), (152, 142, 122),(236, 228, 208),"bone",         122, None),  # hardened extruded ivory spine & bone lance
        (2, 0, (98, 48, 46),    (62, 28, 30),   (126, 68, 64),  "wound",        123, None),  # ruptured spinal seam tissue
        (3, 0, (68, 62, 56),    (42, 38, 34),   (92, 84, 76),   "weave",        124, None),  # torn faded elder coat/trousers
        (0, 1, (108, 100, 96),  (72, 66, 64),   (134, 126, 120),"skin_pale",    125, None),  # gnarled weathered limbs
        (1, 1, (44, 38, 36),    (24, 20, 20),   (66, 58, 54),   "leather",      126, None),  # heavy support feet
    ])

    # ---- BATCH 2: Disabled (Blind, Deaf, Crippled), Noire, Aquatic ----
    # 4. Disabled Blind: pale-grey eyeless scarred hide, ribbed dark-crimson acoustic flange interior, muted tattered slate cloth
    save_atlas("husk_disabled_blind", [
        (0, 0, (124, 118, 116), (84, 78, 80),   (154, 148, 144),"skin_pale",    131, None),  # eyeless scarred hide
        (1, 0, (104, 62, 64),   (66, 36, 40),   (136, 86, 86),  "flesh_muscle", 132, None),  # inner acoustic drum / auditory flanges
        (2, 0, (82, 78, 84),    (50, 48, 54),   (110, 106, 112),"leather",      133, None),  # outer cartilaginous ear crest
        (3, 0, (54, 58, 64),    (32, 36, 42),   (76, 82, 90),   "weave",        134, None),  # torn slate clothes
        (0, 1, (48, 34, 38),    (24, 16, 20),   (72, 52, 56),   "wound",        135, None),  # sealed scarred eye-seam
    ])

    # 5. Disabled Deaf: stretched cold grey-ochre skin, glossy-dark multifaceted optical domes (not glowing!), muted dark wool remnants
    save_atlas("husk_disabled_deaf", [
        (0, 0, (128, 122, 112), (88, 82, 76),   (158, 152, 140),"skin_pale",    141, None),  # elongated crane-neck skin
        (1, 0, (24, 32, 42),    (10, 14, 20),   (62, 82, 104),  "eyeshine",     142, None),  # dark multifaceted optical domes
        (2, 0, (166, 174, 156), (110, 118, 104),(204, 212, 190),"eyeshine",     143, None),  # pale refractive corneal rim
        (3, 0, (58, 54, 52),    (34, 32, 32),   (80, 74, 72),   "weave",        144, None),  # tattered dark cloth
        (0, 1, (92, 76, 74),    (58, 46, 46),   (118, 98, 96),  "flesh_muscle", 145, None),  # tense optic-stalk tendons
    ])

    # 6. Disabled Crippled: bruised charcoal-brown hide, taut striated crimson leg tendons, calcified bone runner-spurs
    save_atlas("husk_disabled_crippled", [
        (0, 0, (98, 90, 88),    (62, 56, 56),   (126, 116, 112),"flesh_muscle", 151, None),  # twisted torso hide
        (1, 0, (112, 56, 54),   (72, 34, 34),   (140, 78, 74),  "flesh_muscle", 152, None),  # hypertrophied runner-limb muscle
        (2, 0, (194, 186, 168), (138, 130, 116),(218, 210, 194),"bone",         153, None),  # calcified bone joints / ground spurs
        (3, 0, (52, 50, 56),    (30, 28, 34),   (74, 70, 78),   "weave",        154, None),  # torn lower garment
        (0, 1, (68, 62, 64),    (40, 36, 38),   (94, 86, 88),   "leather",      155, None),  # toughened ground pads
    ])

    # 7. Noire: deep obsidian-charcoal matte hide, cold blue-slate dorsal ridge catch-highlights, pale-bone folding scissor claws
    save_atlas("husk_noire", [
        (0, 0, (34, 38, 48),    (18, 20, 28),   (56, 64, 78),   "leather",      161, None),  # matte obsidian ambush hide
        (1, 0, (52, 60, 74),    (30, 36, 48),   (78, 88, 108),  "flesh_muscle", 162, None),  # dorsal ridge (catches cool moonlight so silhouette reads!)
        (2, 0, (168, 166, 160), (116, 114, 110),(198, 196, 190),"bone",         163, None),  # pale bone-tipped scissor claws
        (3, 0, (74, 46, 52),    (44, 24, 30),   (100, 66, 72),  "wound",        164, None),  # recessed sensory slit / inner joints
    ])

    # 8. Aquatic: heavy waterlogged blue-slate/kelp-grey hide, pale bloated ventral folds, calcified dark seabed-walker claws
    save_atlas("husk_aquatic", [
        (0, 0, (74, 90, 96),    (46, 58, 66),   (102, 120, 126),"leather",      171, None),  # waterlogged slate-teal matte hide
        (1, 0, (124, 136, 134), (86, 98, 98),   (154, 166, 162),"skin_pale",    172, None),  # pale cold ventral underside
        (2, 0, (52, 66, 60),    (30, 42, 38),   (76, 92, 84),   "flesh_muscle", 173, None),  # heavy silt-stained shoulders
        (3, 0, (186, 182, 166), (132, 128, 116),(212, 208, 192),"bone",         174, None),  # shovel-jaw teeth & anchor claws
        (0, 1, (68, 36, 40),    (36, 18, 22),   (96, 54, 58),   "wound",        175, None),  # dark inner mouth / gill creases
    ])

    # ---- BATCH 3: Bloater ----
    # 9. Bloater: stretched pallid grey-flesh body, dense striated dark-crimson vocal muscle chamber, pale strained ribs framing the throat
    save_atlas("husk_bloater", [
        (0, 0, (118, 110, 108), (78, 72, 74),   (148, 140, 136),"skin_pale",    181, None),  # stretched pallid torso/limbs
        (1, 0, (124, 48, 52),   (78, 26, 30),   (156, 72, 74),  "flesh_muscle", 182, (94, 34, 38)),  # dense striated mouth & vocal chamber muscle
        (2, 0, (62, 20, 26),    (28, 10, 14),   (92, 36, 42),   "wound",        183, None),  # deep resonant throat cavity
        (3, 0, (204, 196, 176), (146, 138, 122),(228, 222, 204),"bone",         184, None),  # splayed reinforcing throat ribs & teeth
        (0, 1, (54, 52, 56),    (32, 30, 34),   (76, 74, 80),   "weave",        185, None),  # tattered trousers
        (1, 1, (148, 106, 102), (104, 70, 70),  (178, 134, 128),"flesh_muscle", 186, None),  # taut neck vocal bands
    ])

    # ---- BATCH 4: Remaining 5 Human-Looking Infected ----
    # 10. They Think: sharp-postured survivor in dark weathered navy-charcoal field trench coat, grey trousers, neat dark hair
    save_atlas("infected_the_think", [
        (0, 0, (186, 162, 146), (140, 118, 106),(210, 186, 168),"skin_pale",    191, None),
        (1, 0, (176, 158, 92),  (22, 20, 24),   (232, 218, 152),"eyeshine",     192, None),  # subtle amber eyeshine
        (2, 0, (50, 58, 70),    (30, 36, 46),   (72, 82, 98),   "weave",        193, None),  # dark navy-slate field trench
        (3, 0, (56, 54, 52),    (34, 32, 32),   (78, 76, 72),   "weave",        194, None),  # charcoal-brown pants
        (0, 1, (118, 122, 126), (82, 86, 92),   (146, 150, 154),"weave",        195, None),  # muted grey turtleneck
        (1, 1, (38, 34, 34),    (20, 18, 20),   (58, 52, 52),   "hair",         196, None),  # neat dark hair
        (2, 1, (180, 156, 140), (24, 20, 26),   (52, 42, 50),   "scar",         197, (30, 24, 32)),  # healed black bite scar
        (3, 1, (44, 38, 36),    (26, 22, 20),   (66, 58, 54),   "leather",      198, None),  # sturdy boots
    ])

    # 11. They Trick: uncanny skinwalker-proportioned human in faded muted rust-brown cardigan/coat, dark skirt/pants, pale skin
    save_atlas("infected_the_trick", [
        (0, 0, (188, 174, 162), (140, 126, 120),(212, 198, 186),"skin_pale",    201, None),  # slightly paler uncanny skin
        (1, 0, (172, 150, 88),  (20, 18, 22),   (228, 212, 146),"eyeshine",     202, None),
        (2, 0, (104, 72, 64),   (68, 46, 42),   (132, 94, 84),  "weave",        203, None),  # faded rust-brown coat/cardigan
        (3, 0, (46, 48, 54),    (28, 30, 36),   (66, 70, 78),   "weave",        204, None),  # dark slate trousers
        (0, 1, (146, 140, 130), (104, 100, 94), (174, 168, 156),"weave",        205, None),  # faded cream shirt
        (1, 1, (54, 44, 38),    (30, 24, 22),   (78, 64, 56),   "hair",         206, None),  # shoulder-length parted hair
        (2, 1, (182, 168, 156), (24, 20, 26),   (52, 42, 50),   "scar",         207, (30, 24, 32)),
        (3, 1, (48, 40, 36),    (28, 22, 20),   (68, 58, 52),   "leather",      208, None),
        (0, 2, (58, 24, 28),    (24, 10, 14),   (88, 42, 46),   "wound",        209, None),  # dark wide mouth interior
    ])

    # 12. They Build (provisional): survivor in worn ochre-brown work vest over charcoal shirt, utility belt, timber/metal scrap prop
    save_atlas("infected_the_build", [
        (0, 0, (184, 156, 138), (138, 112, 100),(208, 180, 160),"skin_pale",    211, None),
        (1, 0, (168, 148, 86),  (22, 20, 24),   (224, 208, 144),"eyeshine",     212, None),
        (2, 0, (108, 92, 68),   (72, 60, 44),   (136, 118, 88), "weave",        213, None),  # worn utility work vest
        (3, 0, (54, 56, 62),    (32, 34, 40),   (74, 78, 86),   "weave",        214, None),  # dark work trousers
        (0, 1, (70, 74, 78),    (44, 48, 52),   (94, 98, 104),  "weave",        215, None),  # dark slate work sleeves
        (1, 1, (68, 52, 40),    (40, 30, 24),   (92, 72, 56),   "hair",         216, None),  # short scruffy hair
        (2, 1, (178, 150, 132), (24, 20, 26),   (52, 42, 50),   "scar",         217, (30, 24, 32)),
        (3, 1, (56, 44, 34),    (34, 26, 20),   (78, 62, 48),   "leather",      218, None),  # leather belt/boots
        (0, 2, (116, 94, 72),   (78, 62, 46),   (144, 118, 92), "bone",         219, None),  # timber/scrap component prop
    ])

    # 13. They See (provisional): survivor in dark slate-teal high-collar rain coat, distinct pale-reflected eyes, sustained stillness
    save_atlas("infected_the_see", [
        (0, 0, (186, 166, 154), (138, 120, 112),(210, 190, 178),"skin_pale",    221, None),
        (1, 0, (192, 186, 128), (18, 20, 26),   (242, 236, 186),"eyeshine",     222, None),  # keen focused pale eyeshine
        (2, 0, (56, 74, 78),    (34, 48, 52),   (80, 102, 106), "weave",        223, None),  # dark slate-teal high-collar coat
        (3, 0, (44, 48, 56),    (26, 28, 34),   (64, 70, 80),   "weave",        224, None),  # dark trousers
        (0, 1, (96, 100, 104),  (64, 68, 74),   (124, 128, 132),"weave",        225, None),  # grey scarf/collar
        (1, 1, (44, 42, 46),    (24, 24, 28),   (68, 66, 72),   "hair",         226, None),  # pulled-back dark hair
        (2, 1, (180, 160, 148), (24, 20, 26),   (52, 42, 50),   "scar",         227, (30, 24, 32)),
        (3, 1, (42, 38, 38),    (24, 22, 22),   (62, 56, 56),   "leather",      228, None),
    ])

    # 14. Glitch: recognisably human survivor in worn dark charcoal hoodie & jeans (NO neon/hologram — subtle cold off-kilter tension!)
    save_atlas("infected_glitch", [
        (0, 0, (176, 164, 158), (128, 118, 118),(202, 190, 184),"skin_pale",    231, None),
        (1, 0, (180, 168, 108), (16, 16, 22),   (232, 220, 162),"eyeshine",     232, None),
        (2, 0, (46, 50, 58),    (26, 28, 36),   (68, 74, 86),   "weave",        233, None),  # dark worn hoodie/jacket
        (3, 0, (54, 62, 74),    (32, 38, 48),   (76, 86, 102),  "weave",        234, None),  # faded dark denim jeans
        (0, 1, (132, 134, 138), (94, 96, 102),  (160, 162, 166),"weave",        235, None),  # grey undershirt
        (1, 1, (32, 30, 36),    (16, 16, 20),   (54, 52, 60),   "hair",         236, None),  # tense disheveled dark hair
        (2, 1, (172, 160, 154), (20, 18, 24),   (48, 40, 48),   "scar",         237, (28, 22, 30)),
        (3, 1, (40, 38, 40),    (22, 20, 24),   (60, 58, 62),   "leather",      238, None),
    ])
    print("Generated all 14 additional creature pixel-art atlases in", OUT_DIR)


if __name__ == "__main__":
    build_all_textures()
