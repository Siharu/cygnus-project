#!/usr/bin/env python3
"""
A Different Sky — Pixelizer & Anti-AI-Slop Post-Processor
Converts raw AI-generated art (Nano Banana 3, etc.) into crisp, palette-quantized
pixel art with hard alpha edges and optional 1px dark outlines matching the game.

Usage:
  python3 tools/pixelize_asset.py input.png out.png --preset icon
  python3 tools/pixelize_asset.py sheet.png out_dir/ --preset icon --cols 4 --rows 4 --bg-key auto
  python3 tools/pixelize_asset.py photo.png out.png --preset photo
  python3 tools/pixelize_asset.py prop.png out.png --preset prop --bg-key magenta
"""
import argparse
import os
from collections import deque
from PIL import Image, ImageEnhance

PRESETS = {
    'icon':  {'w': 32,  'h': 32,  'colors': 20, 'outline': True,  'dither': False, 'trim': True},
    'prop':  {'w': 112, 'h': 112, 'colors': 28, 'outline': True,  'dither': False, 'trim': True},
    'tile':  {'w': 128, 'h': 128, 'colors': 28, 'outline': False, 'dither': True,  'trim': False},
    'photo': {'w': 216, 'h': 135, 'colors': 36, 'outline': False, 'dither': True,  'trim': False},
}

OUTLINE_COL = (18, 20, 24, 255)


def color_dist(c1, c2):
    return abs(c1[0] - c2[0]) + abs(c1[1] - c2[1]) + abs(c1[2] - c2[2])


def flood_remove_bg(im, mode='auto', tol=48):
    """Flood-fill background removal from image border to preserve interior details."""
    im = im.convert('RGBA')
    w, h = im.size
    px = im.load()

    if mode == 'magenta':
        targets = [(255, 0, 255)]
    elif mode == 'white':
        targets = [(255, 255, 255)]
    elif mode == 'dark':
        targets = [(16, 18, 22)]
    else:
        # Sample the 4 corners for auto background keying
        corners = [px[0, 0][:3], px[w - 1, 0][:3], px[0, h - 1][:3], px[w - 1, h - 1][:3]]
        targets = corners

    visited = bytearray(w * h)
    q = deque()
    for x in range(w):
        q.append((x, 0))
        q.append((x, h - 1))
    for y in range(h):
        q.append((0, y))
        q.append((w - 1, y))

    while q:
        x, y = q.popleft()
        idx = y * w + x
        if visited[idx]:
            continue
        visited[idx] = 1
        r, g, b, a = px[x, y]
        if a < 16 or any(color_dist((r, g, b), t) <= tol for t in targets):
            px[x, y] = (0, 0, 0, 0)
            if x > 0: q.append((x - 1, y))
            if x + 1 < w: q.append((x + 1, y))
            if y > 0: q.append((x, y - 1))
            if y + 1 < h: q.append((x, y + 1))
    return im


def add_pixel_outline(im, col=OUTLINE_COL):
    w, h = im.size
    src = im.load()
    out = im.copy()
    dst = out.load()
    for y in range(h):
        for x in range(w):
            if src[x, y][3] >= 128:
                continue
            for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < w and 0 <= ny < h and src[nx, ny][3] >= 128:
                    dst[x, y] = col
                    break
    return out


def pixelize_image(im, w, h, colors=24, outline=False, dither=False, bg_key=None, trim=True, mute=0.90):
    im = im.convert('RGBA')
    if bg_key:
        im = flood_remove_bg(im, mode=bg_key)

    if trim:
        bbox = im.getbbox()
        if bbox:
            im = im.crop(bbox)
        # Fit inside (w-2, h-2) to leave 1px room for crisp outline
        pad = 2 if outline else 0
        tw, th = max(1, w - pad * 2), max(1, h - pad * 2)
        scale = min(tw / max(1, im.width), th / max(1, im.height))
        nw = max(1, int(round(im.width * scale)))
        nh = max(1, int(round(im.height * scale)))
        small = im.resize((nw, nh), Image.BOX)
        canvas = Image.new('RGBA', (w, h), (0, 0, 0, 0))
        canvas.paste(small, ((w - nw) // 2, (h - nh) // 2))
        im = canvas
    else:
        im = im.resize((w, h), Image.BOX)

    # Hard alpha threshold (eliminates soft fuzzy AI fringes)
    px = im.load()
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            px[x, y] = (r, g, b, 255) if a >= 128 else (0, 0, 0, 0)

    # Slightly mute saturation so AI colors sit naturally in A Different Sky's worn palette
    rgb = im.convert('RGB')
    if mute < 1.0:
        rgb = ImageEnhance.Color(rgb).enhance(mute)

    # Quantize to limited retro palette (optional Floyd-Steinberg dither for photos/tiles)
    dither_flag = Image.Dither.FLOYDSTEINBERG if dither else Image.Dither.NONE
    q_rgb = rgb.quantize(colors=colors, method=Image.Quantize.MEDIANCUT, dither=dither_flag).convert('RGB')

    # Re-apply hard alpha mask
    q_px = q_rgb.load()
    out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    o_px = out.load()
    for y in range(h):
        for x in range(w):
            if px[x, y][3] >= 128:
                r, g, b = q_px[x, y]
                o_px[x, y] = (r, g, b, 255)

    if outline:
        out = add_pixel_outline(out)
    return out


def main():
    ap = argparse.ArgumentParser(description='Pixelize & quantize AI art into A Different Sky pixel art.')
    ap.add_argument('input', help='Input PNG/JPG path')
    ap.add_argument('output', help='Output PNG file (or directory when using --cols/--rows)')
    ap.add_argument('--preset', choices=PRESETS.keys(), default='prop')
    ap.add_argument('--size', help='Override target WxH (e.g. 64x64)')
    ap.add_argument('--colors', type=int, help='Override palette color count')
    ap.add_argument('--bg-key', choices=['auto', 'magenta', 'white', 'dark'], help='Flood-fill remove solid background')
    ap.add_argument('--no-outline', action='store_true')
    ap.add_argument('--cols', type=int, default=1)
    ap.add_argument('--rows', type=int, default=1)
    ap.add_argument('--upscale', type=int, default=1, help='Optional nearest-neighbor preview upscale')
    args = ap.parse_args()

    cfg = dict(PRESETS[args.preset])
    if args.size:
        w_s, h_s = args.size.lower().split('x')
        cfg['w'], cfg['h'] = int(w_s), int(h_s)
    if args.colors:
        cfg['colors'] = args.colors
    if args.no_outline:
        cfg['outline'] = False

    src = Image.open(args.input).convert('RGBA')
    if args.cols > 1 or args.rows > 1:
        os.makedirs(args.output, exist_ok=True)
        cw = src.width // args.cols
        ch = src.height // args.rows
        idx = 0
        for r in range(args.rows):
            for c in range(args.cols):
                cell = src.crop((c * cw, r * ch, (c + 1) * cw, (r + 1) * ch))
                res = pixelize_image(cell, cfg['w'], cfg['h'], cfg['colors'], cfg['outline'], cfg['dither'], args.bg_key, cfg['trim'])
                if args.upscale > 1:
                    res = res.resize((res.width * args.upscale, res.height * args.upscale), Image.NEAREST)
                out_path = os.path.join(args.output, f'tile_{idx:02d}.png')
                res.save(out_path)
                idx += 1
        print(f'Sliced & pixelized {idx} assets -> {args.output}')
    else:
        res = pixelize_image(src, cfg['w'], cfg['h'], cfg['colors'], cfg['outline'], cfg['dither'], args.bg_key, cfg['trim'])
        if args.upscale > 1:
            res = res.resize((res.width * args.upscale, res.height * args.upscale), Image.NEAREST)
        os.makedirs(os.path.dirname(os.path.abspath(args.output)), exist_ok=True)
        res.save(args.output)
        print(f'Pixelized {res.width}x{res.height} -> {args.output}')


if __name__ == '__main__':
    main()
