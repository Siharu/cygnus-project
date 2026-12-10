#!/usr/bin/env python3
"""
Generate restrained pixel-art UV texture atlases (128x128, 4x4 grid of 32x32 swatches)
for the Cygnus Stage 2 prototype creatures.
Palette: muted charcoal, dark blue-grey, weathered fabric, bruised organic flesh,
calcified bone-ivory, pure alabaster white + cool-grey shadow clusters (Ghuuls),
and subtle lore tells (cat eyeshine, black healed bite scar, Obsedia brown hair).
"""
import math, random
from pathlib import Path
from PIL import Image, ImageDraw

OUT_DIR = Path("/home/antigravity/Siharu/cygnus-project/assets/enemies/textures")
OUT_DIR.mkdir(parents=True, exist_ok=True)

TILE = 32
GRID = 4
SIZE = TILE * GRID  # 128x128

def clamp(v, lo=0, hi=255):
    return max(lo, min(hi, int(round(v))))

def shift_rgb(c, d):
    return (clamp(c[0] + d), clamp(c[1] + d), clamp(c[2] + d))

def fill_swatch(im, gx, gy, base, dark, light, style="weave", seed=1, accent=None):
    rng = random.Random(seed)
    x0, y0 = gx * TILE, gy * TILE
    px = im.load()
    for y in range(TILE):
        for x in range(TILE):
            c = base
            if style == "weave":
                # Subtle worn pixel fabric weave + dirt near bottom
                n = ((x + y * 2) % 4 == 0)
                m = (x % 3 == 0 and y % 5 == 0)
                if y > TILE - 6 and rng.random() < 0.55:
                    c = dark
                elif n and rng.random() < 0.45:
                    c = dark
                elif m and rng.random() < 0.35:
                    c = light
                elif rng.random() < 0.08:
                    c = dark
            elif style == "skin_pale":
                # Tired gaunt pale skin with cool shadow clusters
                b = math.sin(x * 0.45) * math.cos(y * 0.35)
                if b < -0.35 or (y > TILE - 7 and rng.random() < 0.5):
                    c = dark
                elif b > 0.45 and y < TILE // 2:
                    c = light
                elif rng.random() < 0.12:
                    c = dark
            elif style == "flesh_muscle":
                # Striated matte organic muscle fibers (no glossy sheen)
                stripe = math.sin((x + math.sin(y * 0.3) * 2.2) * 0.85)
                if stripe < -0.35:
                    c = dark
                elif stripe > 0.45:
                    c = light
                elif accent and rng.random() < 0.06:
                    c = accent
            elif style == "bone":
                # Hardened calcified ivory with vertical grain cracks
                if x % 6 == 0 and rng.random() < 0.7:
                    c = dark
                elif y < 8 and rng.random() < 0.45:
                    c = light
                elif rng.random() < 0.10:
                    c = dark
            elif style == "ghuul_white":
                # Pure alabaster white with restrained cool-grey shadow clusters (never dull grey)
                cluster = math.sin(x * 0.38 + 0.7) * math.cos(y * 0.32 - 0.4)
                if cluster < -0.48 or (y > TILE - 5 and (x + y) % 2 == 0):
                    c = dark
                elif cluster > 0.25:
                    c = light
                else:
                    c = base
            elif style == "hair":
                # Vertical pixel hair strands
                col = (x * 7 + (y // 4) * 3) % 5
                if col == 0:
                    c = dark
                elif col == 3 and y < TILE - 6:
                    c = light
                elif rng.random() < 0.12:
                    c = dark
            elif style == "thread":
                # Sinewy taut dark organic tissue strands
                if (x + y) % 3 == 0:
                    c = dark
                elif x % 4 == 1:
                    c = light
                elif accent and (x % 5 == 0):
                    c = accent
            elif style == "wound":
                # Controlled dark organic exposed interior / ribs
                r = ((x - 16) ** 2 + (y - 16) ** 2) ** 0.5
                if r < 6:
                    c = dark
                elif (x + y * 2) % 5 == 0:
                    c = light
                elif accent and rng.random() < 0.22:
                    c = accent
            elif style == "eyeshine":
                # Dark socket with subtle pale-amber reflected pupil glint
                c = dark
                if 11 <= x <= 20 and 11 <= y <= 20:
                    c = base
                if 14 <= x <= 17 and 14 <= y <= 17:
                    c = light
            elif style == "scar":
                # Healed black-swollen bite mark on skin
                c = base
                dx, dy = x - 16, y - 16
                d = (dx * dx + dy * dy) ** 0.5
                if 5 < d < 11 and (abs(dx) > 2 or abs(dy) > 2):
                    c = dark
                elif d <= 5:
                    c = accent or light
            elif style == "leather":
                if y % 8 == 0 or rng.random() < 0.14:
                    c = dark
                elif y % 8 == 1 and rng.random() < 0.4:
                    c = light
            px[x0 + x, y0 + y] = c

def build_skoth_atlas():
    """
    UV swatch layout (gx, gy):
      (0,0) Pale exhausted skin       (1,0) Sunken eye/mouth dark
      (2,0) Torn slate-charcoal coat  (3,0) Worn mud-brown trousers
      (0,1) Dirty off-white undershirt(1,1) Dark matted hair
      (2,1) Bruised/failing flesh     (3,1) Worn dark boots
      (0,2) Exposed bone/rib hint     (1,2) Dark blood-rust grime
    """
    im = Image.new("RGB", (SIZE, SIZE), (24, 27, 34))
    fill_swatch(im, 0, 0, (162, 152, 146), (118, 108, 106), (186, 178, 172), "skin_pale", 11)
    fill_swatch(im, 1, 0, (34, 28, 32), (18, 16, 22), (62, 50, 52), "wound", 12)
    fill_swatch(im, 2, 0, (54, 60, 68), (34, 38, 46), (76, 84, 92), "weave", 13)
    fill_swatch(im, 3, 0, (66, 58, 52), (42, 36, 34), (88, 78, 70), "weave", 14)
    fill_swatch(im, 0, 1, (148, 144, 134), (108, 104, 98), (174, 170, 160), "weave", 15)
    fill_swatch(im, 1, 1, (36, 34, 38), (20, 20, 24), (58, 54, 58), "hair", 16)
    fill_swatch(im, 2, 1, (112, 84, 82), (76, 54, 56), (138, 108, 102), "flesh_muscle", 17)
    fill_swatch(im, 3, 1, (44, 38, 34), (26, 22, 20), (66, 56, 48), "leather", 18)
    fill_swatch(im, 0, 2, (196, 188, 170), (146, 138, 124), (218, 212, 196), "bone", 19)
    fill_swatch(im, 1, 2, (82, 40, 38), (48, 22, 24), (106, 56, 52), "wound", 20)
    im.save(OUT_DIR / "husk_skoth_atlas.png")

def build_jawie_atlas():
    """
    UV swatch layout (gx, gy):
      (0,0) Tough grey-bruised hide   (1,0) Striated dark crimson muscle
      (2,0) Calcified ivory teeth/jaw (3,0) Dark inner maw / gum
      (0,1) Torn tattered belt/pants  (1,1) Calloused dark ram-knuckles
      (2,1) Pale stretched neck tendon(3,1) Deep charcoal crease
    """
    im = Image.new("RGB", (SIZE, SIZE), (26, 24, 28))
    fill_swatch(im, 0, 0, (98, 92, 92), (62, 58, 62), (126, 118, 114), "flesh_muscle", 21, accent=(114, 78, 76))
    fill_swatch(im, 1, 0, (112, 54, 52), (72, 32, 34), (142, 76, 68), "flesh_muscle", 22, accent=(86, 42, 42))
    fill_swatch(im, 2, 0, (206, 198, 176), (150, 142, 124), (232, 226, 208), "bone", 23)
    fill_swatch(im, 3, 0, (56, 22, 26), (26, 12, 16), (88, 38, 42), "wound", 24)
    fill_swatch(im, 0, 1, (54, 50, 46), (32, 30, 28), (74, 68, 62), "weave", 25)
    fill_swatch(im, 1, 1, (76, 68, 68), (44, 40, 42), (102, 92, 88), "leather", 26)
    fill_swatch(im, 2, 1, (146, 126, 118), (104, 86, 82), (174, 154, 144), "flesh_muscle", 27)
    fill_swatch(im, 3, 1, (30, 28, 34), (16, 16, 20), (48, 46, 54), "leather", 28)
    im.save(OUT_DIR / "husk_jawie_atlas.png")

def build_they_talk_atlas():
    """
    UV swatch layout (gx, gy):
      (0,0) Ordinary human skin       (1,0) Cat-like pale-amber eyeshine
      (2,0) Muted olive-grey parka    (3,0) Dark charcoal survivor pants
      (0,1) Warm faded inner sweater  (1,1) Dark brown hair
      (2,1) Healed black bite scar    (3,1) Worn survivor boots
      (0,2) Dark mouth interior       (1,2) Muted scarf/collar trim
    """
    im = Image.new("RGB", (SIZE, SIZE), (28, 30, 34))
    fill_swatch(im, 0, 0, (192, 164, 146), (146, 118, 106), (214, 188, 170), "skin_pale", 31)
    fill_swatch(im, 1, 0, (168, 146, 86), (22, 20, 24), (226, 210, 148), "eyeshine", 32)
    fill_swatch(im, 2, 0, (76, 84, 74), (48, 54, 48), (100, 110, 96), "weave", 33)
    fill_swatch(im, 3, 0, (48, 52, 60), (30, 32, 40), (68, 74, 84), "weave", 34)
    fill_swatch(im, 0, 1, (124, 114, 100), (88, 80, 70), (150, 140, 124), "weave", 35)
    fill_swatch(im, 1, 1, (62, 46, 38), (36, 26, 22), (86, 66, 54), "hair", 36)
    fill_swatch(im, 2, 1, (186, 158, 142), (24, 20, 26), (54, 44, 52), "scar", 37, accent=(32, 26, 34))
    fill_swatch(im, 3, 1, (54, 42, 34), (32, 24, 20), (76, 60, 48), "leather", 38)
    fill_swatch(im, 0, 2, (62, 28, 32), (28, 14, 18), (94, 46, 48), "wound", 39)
    fill_swatch(im, 1, 2, (98, 72, 66), (66, 46, 44), (124, 94, 86), "weave", 40)
    im.save(OUT_DIR / "infected_the_talk_atlas.png")

def build_ghuul_b_atlas(obsedia=False):
    """
    UV swatch layout (gx, gy):
      (0,0) Pure-white alabaster skin (cool-grey shadow clusters, never grey skin!)
      (1,0) Hair (pure white normally; warm muted brown during Rain of Obsedia)
      (2,0) Exposed cracked back interior (dark restrained organic red-charcoal)
      (3,0) Thread-like taut tissue bridges (pale muted crimson-bone sinew)
      (0,1) Calcified cracked rib/spine edge (hardened white-ivory)
      (1,1) Eye — dark brown state
      (2,1) Eye — void black state
      (3,1) Tattered pale-ash shroud/rag
    """
    im = Image.new("RGB", (SIZE, SIZE), (210, 218, 228))
    fill_swatch(im, 0, 0, (240, 243, 248), (186, 198, 216), (252, 253, 255), "ghuul_white", 41)
    if obsedia:
        # Rain of Obsedia: Ghuul hair briefly turns natural muted brown; skin stays pure white!
        fill_swatch(im, 1, 0, (98, 72, 54), (62, 44, 34), (128, 98, 74), "hair", 42)
    else:
        fill_swatch(im, 1, 0, (236, 240, 246), (184, 194, 212), (254, 254, 255), "hair", 42)
    fill_swatch(im, 2, 0, (78, 34, 38), (40, 18, 24), (108, 52, 56), "wound", 43, accent=(58, 26, 30))
    fill_swatch(im, 3, 0, (142, 74, 78), (94, 44, 48), (184, 128, 128), "thread", 44, accent=(168, 96, 98))
    fill_swatch(im, 0, 1, (226, 224, 214), (174, 174, 172), (246, 244, 238), "bone", 45)
    fill_swatch(im, 1, 1, (82, 48, 28), (28, 16, 12), (118, 74, 44), "eyeshine", 46)
    fill_swatch(im, 2, 1, (14, 14, 18), (6, 6, 10), (30, 32, 40), "eyeshine", 47)
    fill_swatch(im, 3, 1, (176, 182, 192), (126, 134, 148), (204, 210, 220), "weave", 48)
    fname = "ghuul_specimen_b_obsedia_atlas.png" if obsedia else "ghuul_specimen_b_atlas.png"
    im.save(OUT_DIR / fname)

if __name__ == "__main__":
    build_skoth_atlas()
    build_jawie_atlas()
    build_they_talk_atlas()
    build_ghuul_b_atlas(obsedia=False)
    build_ghuul_b_atlas(obsedia=True)
    print("Generated 5 pixel-art creature atlases in", OUT_DIR)
