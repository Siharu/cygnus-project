#!/usr/bin/env python3
"""Experimental interior kit: transfer subtle actual relay painted detail onto
native aligned civilian/military art, preserving shape, anchor and glass alpha.
No outside art; deterministic two distinct finishes per existing source.
"""
from pathlib import Path
import numpy as np
from PIL import Image,ImageFilter,ImageOps
ROOT=Path(__file__).resolve().parents[1]
SRC=ROOT/'assets/game/locations/sprites'
RELAY=ROOT/'assets/game/interior'
OUT=ROOT/'assets/game/interior_restyle'
OUT.mkdir(exist_ok=True)
keys=[f'{kind}_{piece}' for kind in ['school','hospital','army','camp'] for piece in ['wall','window','floor']]+['mess_table']
# Pigment remains unique to each district's native source; the subtle
# high-frequency paint and aged concrete are sampled from the OG relay kit.
for key in keys:
    original=Image.open(SRC/f'{key}.png').convert('RGBA')
    scale=3; W,H=original.width*scale,original.height*scale
    alpha=original.getchannel('A').resize((W,H),Image.Resampling.NEAREST)
    # Extend RGB under transparent cutouts before the resize to avoid dark fringes.
    original_rgb=original.convert('RGB')
    base=np.array(original_rgb.resize((W,H),Image.Resampling.BICUBIC),np.float32)
    refname='floor_tile' if key.endswith('_floor') else 'wall_back'
    reference=Image.open(RELAY/f'{refname}.png').convert('RGBA')
    if key=='mess_table':
        reference=Image.open(RELAY/'briefing_table.png').convert('RGBA')
    ref=ImageOps.grayscale(reference.convert('RGB'))
    # Three frequency bands: real original brush grain, paint chips and
    # microcontrast. Exclude all transparent margins of the relay source.
    ref=ref.crop((int(ref.width*.19),int(ref.height*.23),int(ref.width*.81),int(ref.height*.82)))
    for v in range(2):
        rng=np.random.default_rng(611+sum(map(ord,key))*17+v*719)
        tile=ImageOps.mirror(ref) if v else ref.copy()
        detail=np.asarray(tile.resize((W,H),Image.Resampling.BICUBIC),np.float32)
        blur=np.array(Image.fromarray(detail.astype('uint8')).filter(ImageFilter.GaussianBlur(5.5)),np.float32)
        small=np.array(Image.fromarray(detail.astype('uint8')).filter(ImageFilter.GaussianBlur(1.25)),np.float32)
        grain=(detail-small)*.85+(small-blur)*.45
        # Long moisture staining and worn pigment vary across panels;
        # preserve painted mullions and existing tile-grout lines.
        broad=Image.fromarray(rng.integers(75,180,(8,6),dtype=np.uint8)).resize((W,H),Image.Resampling.BICUBIC)
        mid=np.array(broad,np.float32)-128
        yy,xx=np.mgrid[:H,:W]
        if key.endswith('_wall') or key.endswith('_window'):
            streak=np.sin(xx/(W*.045)+v*1.3+np.sin(yy/(H*.17))*0.5)
            damp=(.2+.8*np.clip((yy/H-.35)/.6,0,1))*(streak*.7+mid*.09)
        else:damp=mid*.07
        # Sense of pixel clusters, not added fine photographic noise.
        tiny=rng.normal(0,1,(max(1,H//2),max(1,W//2)))
        tiny=np.asarray(Image.fromarray(np.uint8(np.clip(128+tiny*5,0,255))).resize((W,H),Image.Resampling.NEAREST),np.float32)-128
        lum=base@np.array([.299,.587,.114],np.float32)
        strength=np.clip((lum-14)/48,0,1)*np.clip((220-lum)/65,0,1)
        pigment=base*.88+lum[:,:,None]*.12
        lit=pigment+(grain*1.25+damp*3.1+tiny*.48)[:,:,None]*strength[:,:,None]
        # Gentle contrast lowers the artificial bright beige and deepens
        # dark painted trim without a blanket desaturation.
        lit=(lit-110)*1.07+108
        rgba=np.concatenate([np.uint8(np.clip(lit,0,255)),np.asarray(alpha)[:,:,None]],axis=2)
        Image.fromarray(rgba,'RGBA').save(OUT/f'{key}_{v}.webp',format='WEBP',quality=94,method=6,exact=True)
print(len(list(OUT.glob('*.webp'))),'textures')
