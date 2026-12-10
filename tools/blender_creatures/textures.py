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

TILE = 64
GRID = 4
SIZE = TILE * GRID  # 256x256 HD-2D pixel-cluster UV atlas

def clamp(v, lo=0, hi=255):
    return max(lo, min(hi, int(round(v))))

def shift_rgb(c, d):
    return (clamp(c[0] + d), clamp(c[1] + d), clamp(c[2] + d))

def _mid(a, b, f=0.5):
    return (clamp(a[0] * (1 - f) + b[0] * f), clamp(a[1] * (1 - f) + b[1] * f), clamp(a[2] * (1 - f) + b[2] * f))

def fill_swatch(im, gx, gy, base, dark, light, style="weave", seed=1, accent=None):
    """Paint intentional 64x64 HD-2D pixel clusters (2px texel macro-clusters, zero random speckle noise)."""
    rng = random.Random(seed)
    x0, y0 = gx * TILE, gy * TILE
    px = im.load()
    mid_d = _mid(base, dark, 0.48)
    mid_l = _mid(base, light, 0.48)
    # Paint on an intentional 32x32 pixel-cluster grid scaled 2x cleanly to 64x64 so clusters survive 2x->1x downsampling!
    G = TILE // 2
    grid = [[base] * G for _ in range(G)]

    if style == "weave":
        # Worn fabric with clustered folds, seam creases, and bottom weathering
        for y in range(G):
            for x in range(G):
                fold = math.sin(x * 0.42 + math.sin(y * 0.22) * 1.4)
                if y >= G - 5:
                    grid[y][x] = dark if (x + y) % 2 == 0 else mid_d
                elif fold < -0.52:
                    grid[y][x] = dark
                elif fold < -0.18:
                    grid[y][x] = mid_d
                elif fold > 0.58 and y < G - 8:
                    grid[y][x] = light
                elif (x % 4 == 0 and y % 4 == 0):
                    grid[y][x] = mid_l
        # Intentional seam line + worn patch cluster
        seam_x = 10 + (seed % 12)
        for y in range(G):
            grid[y][seam_x] = dark
            if seam_x + 1 < G:
                grid[y][seam_x + 1] = mid_l
    elif style == "skin_pale":
        # Organic mottled skin patches, darkened anatomical folds, subtle scars
        for y in range(G):
            for x in range(G):
                m1 = math.sin(x * 0.34 + seed * 0.7) * math.cos(y * 0.30 - seed * 0.4)
                m2 = math.sin((x + y * 0.7) * 0.55)
                if m1 < -0.45 or y >= G - 5:
                    grid[y][x] = dark
                elif m1 < -0.10 or m2 < -0.68:
                    grid[y][x] = mid_d
                elif m1 > 0.42 and y < G - 8:
                    grid[y][x] = light
                elif m1 > 0.16:
                    grid[y][x] = mid_l
        # Small clustered surface scar/crease
        sx, sy = 8 + (seed * 5) % 14, 10 + (seed * 3) % 12
        for k in range(5):
            if sx + k < G and sy + (k // 2) < G:
                grid[sy + k // 2][sx + k] = dark
                if sy + k // 2 + 1 < G:
                    grid[sy + k // 2 + 1][sx + k] = light
    elif style == "flesh_muscle":
        # Striated organic muscle bundles with deep recessed dark grooves & fibrous highlights
        for y in range(G):
            for x in range(G):
                wave = math.sin((x + math.sin(y * 0.28 + seed) * 2.4) * 0.92)
                cross = math.sin(y * 0.45)
                if wave < -0.48:
                    grid[y][x] = dark
                elif wave < -0.10:
                    grid[y][x] = mid_d
                elif wave > 0.52 and cross > -0.2:
                    grid[y][x] = light
                elif wave > 0.18:
                    grid[y][x] = mid_l
                if accent and abs(wave + 0.48) < 0.12 and (x + y) % 3 == 0:
                    grid[y][x] = accent
    elif style == "bone":
        # Hardened calcified ivory with layered bevel highlights & irregular fracture lines
        for y in range(G):
            for x in range(G):
                ridge = math.sin(x * 0.48 + seed) + 0.35 * math.cos(y * 0.36)
                if y < 6 and ridge > -0.2:
                    grid[y][x] = light
                elif y >= G - 6:
                    grid[y][x] = dark
                elif ridge < -0.55:
                    grid[y][x] = mid_d
                elif ridge > 0.55:
                    grid[y][x] = mid_l
        # Crisp fracture cracks
        for c_idx in range(3):
            cx = 5 + (seed * 3 + c_idx * 9) % (G - 8)
            for y in range(4, G - 4):
                dx = int(math.sin(y * 0.45 + c_idx) * 1.4)
                px_x = max(0, min(G - 1, cx + dx))
                grid[y][px_x] = dark
                if px_x + 1 < G:
                    grid[y][px_x + 1] = light
    elif style == "ghuul_white":
        # Pure alabaster white with cool-grey sculpted shadow clusters (never dull grey, never emissive)
        for y in range(G):
            for x in range(G):
                cl = math.sin(x * 0.32 + 0.8) * math.cos(y * 0.28 - 0.5)
                if cl < -0.50 or y >= G - 4:
                    grid[y][x] = dark
                elif cl < -0.22:
                    grid[y][x] = mid_d
                elif cl > 0.22:
                    grid[y][x] = light
                else:
                    grid[y][x] = base
    elif style == "hair":
        # Clumped directional pixel-art hair strands with top highlight band & dark clump gaps
        for y in range(G):
            for x in range(G):
                strand = math.sin((x + math.sin(y * 0.24) * 1.3) * 1.15)
                if strand < -0.46:
                    grid[y][x] = dark
                elif strand < -0.10:
                    grid[y][x] = mid_d
                elif strand > 0.45 and 4 <= y <= G - 10:
                    grid[y][x] = light
                elif strand > 0.15:
                    grid[y][x] = mid_l
    elif style == "thread":
        # Taut directional organic tissue cords with dark inter-cord shadows
        for y in range(G):
            for x in range(G):
                cord = (x + (y // 6)) % 4
                if cord == 0:
                    grid[y][x] = dark
                elif cord == 2:
                    grid[y][x] = light
                elif accent and cord == 3 and (y % 3 == 0):
                    grid[y][x] = accent
    elif style == "wound":
        # Deep recessed organic cavity with layered anatomical folds
        for y in range(G):
            for x in range(G):
                r = ((x - G * 0.5) ** 2 + (y - G * 0.5) ** 2) ** 0.5
                if r < 6.5:
                    grid[y][x] = dark
                elif r < 10.5:
                    grid[y][x] = mid_d
                elif (x + y * 2) % 6 == 0:
                    grid[y][x] = light
                elif accent and r < 13.0 and (x % 3 == 0):
                    grid[y][x] = accent
    elif style == "eyeshine":
        for y in range(G):
            for x in range(G):
                c = dark
                if 10 <= x <= 21 and 10 <= y <= 21:
                    c = base
                if 13 <= x <= 18 and 13 <= y <= 18:
                    c = light
                grid[y][x] = c
    elif style == "scar":
        for y in range(G):
            for x in range(G):
                dx, dy = x - G * 0.5, y - G * 0.5
                d = (dx * dx + dy * dy) ** 0.5
                if 5.5 < d < 11.0 and (abs(dx) > 2 or abs(dy) > 2):
                    grid[y][x] = dark
                elif d <= 5.5:
                    grid[y][x] = accent or mid_d
    elif style == "leather":
        for y in range(G):
            for x in range(G):
                if y % 8 == 0:
                    grid[y][x] = dark
                elif y % 8 == 1 and (x % 3 != 0):
                    grid[y][x] = light
                elif math.sin(x * 0.4 + y * 0.2) < -0.4:
                    grid[y][x] = mid_d

    # Write clean 2x2 pixel clusters into the 64x64 swatch
    for y in range(G):
        for x in range(G):
            c = grid[y][x]
            bx, by = x0 + x * 2, y0 + y * 2
            px[bx, by] = c
            px[bx + 1, by] = c
            px[bx, by + 1] = c
            px[bx + 1, by + 1] = c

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
