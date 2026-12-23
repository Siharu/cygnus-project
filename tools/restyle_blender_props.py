#!/usr/bin/env python3
"""Derive painted prop variants without overwriting the Blender PNGs.

Native material samples: painted cottage wardrobe, shed workbench, depot chest,
filing cabinet and cottage mattress. All are pre-existing project sprite art.
Only luma/residual is transferred; no signs, icons or narrative markings.
Each sprite keeps the source alpha and exact canvas/pivot/placement.
"""
from pathlib import Path
import hashlib
import numpy as np
from PIL import Image, ImageFilter, ImageDraw

ROOT = Path(__file__).resolve().parents[1] / 'assets/game'
OUT = ROOT / 'furniture_restyle'
GROUPS = {
    'wood': ('crate_wood_closed', 'crate_wood_open','crate_stack','pallet'),
    'rust': ('barrel_metal_rust', 'barrel_metal_olive'),
    'card': ('box_card_closed', 'box_card_open'),
}
# Patches chosen inside unlettered original painted faces. Work at native
# 1-pixel clusters, on a 2-output-pixel grid matching the Blender raster.
PATCHES = {
    'wood': ('interior_hub/cottage_p_wardrobe.png',(122,150,145,193)),
    'wood_flat': ('interior_hub/cottage_p_table.png',(45,85,86,111)),
    'rust': ('interior_hub/depot_p_tool_chest.png',(184,153,228,249)),
    'card': ('interior_hub/cottage_p_bed.png',(184,84,213,114)),
}

def luma(rgb):
    return rgb @ np.array([.25,.6,.15],dtype=np.float32)

def native_sample(key):
    file, box = PATCHES[key]
    im = Image.open(ROOT/file).convert('RGBA').crop(box)
    rgb = np.asarray(im)[...,:3].astype(np.float32)
    a = np.asarray(im)[...,3]
    lum = luma(rgb)
    lum[a<200]=np.median(lum[a>=200])
    # Keep variation only, not the baked face lighting.
    if np.mean(a < 200) > .015: raise ValueError(f'Nonopaque source swatch: {key}')
    low = np.asarray(Image.fromarray(np.uint8(lum)).filter(ImageFilter.GaussianBlur(1.35)),np.float32)
    return np.clip(lum-low,-22,26)

def mirror_index(a, n):
    v=np.mod(a,2*n)
    return np.where(v<n,v,2*n-1-v).astype(int)

def sample(res,y,x,grain=1):
    return res[mirror_index(y*grain,res.shape[0]),mirror_index(x*grain,res.shape[1])]

def quilt(res,h,w,rng):
    # Overlap 4 native-sized regions with fades at the perimeter. The patches
    # are intentionally irregularly offset rather than repeated in columns.
    acc=np.zeros((h,w),np.float32); weight=np.zeros_like(acc)
    size=32; stride=22
    ramp=np.minimum(1,np.minimum(np.arange(size)+1,size-np.arange(size))/7)
    mask=ramp[:,None]*ramp[None,:]
    sy,sx=np.indices((size,size))
    for y in range(-10,h,stride):
        for x in range(-10,w,stride):
            oy=rng.integers(0,res.shape[0]); ox=rng.integers(0,res.shape[1])
            patch=sample(res,sy+oy,sx+ox)
            y0,x0=max(y,0),max(x,0); y1,x1=min(y+size,h),min(x+size,w)
            a,b,c,d=y0-y,y1-y,x0-x,x1-x
            acc[y0:y1,x0:x1]+=patch[a:b,c:d]*mask[a:b,c:d]
            weight[y0:y1,x0:x1]+=mask[a:b,c:d]
    return acc/np.maximum(weight,1e-5)

def shift(arr,dy,dx):
    return np.roll(np.roll(arr,dy,axis=0),dx,axis=1)

def clustered_field(rng,h,w,cell):
    # Low frequency damp/wear patches with stepped boundaries, not random flecks.
    grid=Image.fromarray(rng.integers(0,256,(max(2,h//cell+2),max(2,w//cell+2)),dtype=np.uint8))
    field=grid.resize((w,h),Image.Resampling.BILINEAR)
    return np.asarray(field,np.float32)/255

def crease_mask(h,w,lines):
    im=Image.new('L',(w,h),0); draw=ImageDraw.Draw(im)
    for pts in lines:
        draw.line(pts,fill=140,width=1)
    return np.asarray(im,np.float32)/255

def detail_marks(rgb, kind, name, alpha):
    # Hand-positioned wear on the object's actual visible faces. Coordinates
    # refer to the original same-canvas props, and are converted to 2px cells.
    # RGB brush artwork only; geometry/silhouette unchanged.
    target=Image.new('RGBA',(rgb.shape[1],rgb.shape[0])); d=ImageDraw.Draw(target)
    def lines(points,col,width=1):
        d.line([(int(x/2),int(y/2)) for x,y in points],fill=col,width=width)
    def poly(points,col):
        d.polygon([(int(x/2),int(y/2)) for x,y in points],fill=col)
    if kind=='rust':
        # Oxidized lid scratches and pitted side paint; each follows
        # the curvature/physical bands of the existing barrel.
        for coords in [[(18,52),(30,49),(36,49)],[(96,24),(101,23),(109,26)],
                       [(155,82),(169,76),(175,70)],[(45,102),(50,104),(61,104)],
                       [(24,163),(25,173),(30,177)],[(72,203),(75,211),(76,217)],
                       [(37,267),(41,275),(48,278)],[(123,289),(128,285),(132,286)],
                       [(50,315),(61,317),(67,315)]]:
            lines(coords,(48,38,33,185))
            lines([(x,y-2) for x,y in coords],(158,129,92,120))
        # A broken edge of paint rather than a random ring over the whole prop.
        for x,y in [(48,123),(129,152),(28,197),(106,235),(69,286)]:
            poly([(x,y),(x+7,y+2),(x+9,y+10),(x+4,y+15),(x+2,y+6),(x-3,y+4)],
                 (76,45,34,125))
            lines([(x+1,y),(x+6,y+1),(x+7,y+5)],(169,131,80,125))
    if name in ('crate_wood_closed','crate_wood_open'):
        # Dark, slightly oxidized heads on the existing reinforced corners.
        for x,y in [(15,130),(15,176),(17,228),(153,218),(151,276),
                    (158,320),(315,137),(315,218),(314,254)]:
            poly([(x-2,y-2),(x+2,y-2),(x+4,y),(x+1,y+4),(x-2,y+2)],
                 (29,26,24,200))
            lines([(x-2,y-3),(x+1,y-3)],(156,125,78,180))
        for coords in [[(27,209),(38,215),(42,215)],[(105,271),(111,275),(124,279)],
                       [(172,237),(187,231),(192,230)],[(264,270),(277,260)],
                       [(31,145),(44,151),(50,152)]]:
            lines(coords,(41,28,20,175))
            lines([(x,y-2) for x,y in coords],(171,131,83,135))
        if name.endswith('closed'):
            for coords in [[(77,100),(95,90),(106,84)],[(136,112),(150,104),(157,100)],
                           [(208,71),(216,65),(224,64)],[(208,144),(220,137),(237,127)]]:
                lines(coords,(47,31,22,155))
                lines([(x,y-2) for x,y in coords],(167,132,79,135))
    # Keep original dark ink and transparency, even if a brush point is near
    # the boundary. No strokes may create/collapse silhouette pixels.
    brush=np.asarray(target,np.float32)
    strength=brush[...,3]/255*alpha*np.clip((luma(rgb)-20)/36,0,1)
    return rgb*(1-strength[...,None])+brush[...,:3]*strength[...,None]

def render(name,kind):
    src = Image.open(ROOT/'furniture'/f'{name}.png').convert('RGBA')
    w,h=src.size
    # Blender sprites have 2x pixel cells. Preserve original geometry and
    # use the low-res material field only for RGB. Alpha remains byte-identical.
    lw,lh=(w+1)//2,(h+1)//2
    tiny=src.resize((lw,lh),Image.Resampling.NEAREST)
    arr=np.asarray(tiny).astype(np.float32); rgb=arr[...,:3]
    alpha=arr[...,3]>220
    yy,xx=np.indices((lh,lw))
    light=luma(rgb)
    seed=int.from_bytes(hashlib.sha256(name.split('_open')[0].split('_closed')[0].encode()).digest()[:8],'little')
    rng=np.random.default_rng(seed)
    mottle=clustered_field(rng,lh,lw,13)
    wear=clustered_field(rng,lh,lw,5)
    # Never brighten deep recesses or the original dark ink silhouette.
    body=np.clip((light-18)/64,0,1)*alpha
    # Edge contrast comes from actual geometry folds/highlights; not a blanket border.
    rim = np.maximum(0, light - np.minimum(shift(light,1,0),shift(light,0,1)))
    adjacent=alpha&shift(alpha,1,0)&shift(alpha,0,1)
    rim=np.clip((rim-8)/25,0,1)*adjacent
    if kind=='wood':
        # Vertical grain for slabs, slanted grain for horizontal planks. Choose
        # direction from the rendered face, not pixel-space random noise.
        upright=yy>lh*.48
        grain=np.where(upright,quilt(native_sample('wood'),lh,lw,rng),
            quilt(native_sample('wood_flat'),lh,lw,rng))
        if name=='crate_stack':
            # Top left cardboard package is matte, not varnished timber.
            paper=Image.new('L',(lw,lh),0); ImageDraw.Draw(paper).polygon([(x//2,y//2) for x,y in [(57,96),(130,27),(280,79),(280,171),(208,241),(58,198)]],fill=255)
            cardface=np.asarray(paper)>0
            grain=np.where(cardface,quilt(native_sample('card'),lh,lw,rng)*.45,grain)
        if name=='crate_wood_open':
            # Preserve the straw rather than painting wood streaks over it.
            grain=np.where((yy<lh*.42)&(rgb[...,1]-rgb[...,2]>27)&(light>105),grain*.4,grain)
        # Golden rubbed lips and dark thin wood knots, retained at small scale.
        chip=(grain>12)&(wear>.50)&(rim>.3)
        dark=(grain<-12)&(mottle>.46)
        delta=grain*1.25+(wear-.5)*8
        rgb=rgb*np.array([.94,.99,1.025]) + body[...,None]*(delta[...,None]*np.array([1.05,.92,.72])
          +chip[...,None]*np.array([17,13,6]) - dark[...,None]*np.array([7,6,4]))
    elif kind=='rust':
        grain=quilt(native_sample('rust'),lh,lw,rng)
        # Actual peeled/chipped islands with adjacent exposed-metal glints,
        # rain streaks narrower horizontally; preserve ring shading.
        drip=clustered_field(rng,lh,w//2,7)
        vertical=np.roll(drip,5,axis=0)*.45+np.roll(drip,1,axis=0)*.55
        rust=(mottle>.60)&(vertical>.44)
        chip=(grain<-7)&(wear>.44)
        glint=(grain>6)&((rim>.20)|(shift(chip,1,0)))
        delta=grain*1.45+(wear-.5)*14
        rgb=rgb*np.array([.88,.94,.99])+body[...,None]*(delta[...,None]*np.array([.95,1,1.025])
          +rust[...,None]*np.array([7,-4,-8])-chip[...,None]*np.array([17,16,13])
          +glint[...,None]*np.array([16,13,7]))
    else:
        grain=quilt(native_sample('card'),lh,lw,rng)*.55
        damp=(mottle>.57)&(yy>lh*.52)
        # A few shallow carton creases on visible panels, with dark water
        # tide at lower edges. Don't cover the original tape/flaps or insides.
        lines=[[(int(lw*.28),int(lh*.59)),(int(lw*.30),int(lh*.68)),(int(lw*.30),int(lh*.72))],
               [(int(lw*.72),int(lh*.58)),(int(lw*.68),int(lh*.64)),(int(lw*.68),int(lh*.72))],
               [(int(lw*.43),int(lh*.32)),(int(lw*.47),int(lh*.35)),(int(lw*.49),int(lh*.4))]]
        crease=crease_mask(lh,lw,lines)
        delta=grain*.85+(wear-.5)*10
        rgb=rgb*np.array([.95,.98,1.015])+body[...,None]*(delta[...,None]*np.array([.86,.8,.65])
          -damp[...,None]*np.array([13,11,8])-crease[...,None]*np.array([14,12,8]))
    # Compact tonal steps, no global threshold/outline.
    rgb=detail_marks(rgb,kind,name,alpha)
    rgb=np.clip(np.round(rgb/3)*3,0,255).astype(np.uint8)
    finished=Image.fromarray(rgb,'RGB').resize((w,h),Image.Resampling.NEAREST).convert('RGBA')
    finished.putalpha(src.getchannel('A'))
    return finished

def main():
    OUT.mkdir(exist_ok=True)
    for kind,names in GROUPS.items():
        for name in names: render(name,kind).save(OUT/f'{name}.png',optimize=True)
if __name__=='__main__': main()
