"""Author native-style Deepwood foliage variants: original Cygnus leaf pixels
plus hand-painted 1px fruit silhouettes at source resolution. No generated
background, antialiasing, photographic source, or flattened rectangular mattes.
"""
from pathlib import Path
from random import Random
from PIL import Image, ImageDraw
import json
R=Path(__file__).resolve().parents[1]/'assets/game'
OUT=R/'deepwood_art'; OUT.mkdir(exist_ok=True)
P=R/'props'
SOURCES={
 'apple': OUT/'deepwood_native_bough_0.png',
 'redberry':R/'fol_low_wide_bush.png',
 'blueberry':R/'fol_dense_bush.png',
}
# muted native branch/leaf palette, small shaded fruit silhouettes
APPLE=['...ss....','...sg....','.oorrro..','orrrrbro.','orhhrrro.','orrrrrdo.','odrrrddo.','.oddddo..','..oo.o...']
RED=['.oo.','ohro','orrd','.od.']
BLUE=['.oo.','ohbo','obbd','.od.']
COLORS={
 'apple':dict(o='#412329',s='#59482e',g='#727638',r='#a85039',b='#b96c44',h='#d29759',d='#71352e'),
 'redberry':dict(o='#47252c',h='#c88062',r='#a74f44',d='#753e36'),
 'blueberry':dict(o='#292a37',h='#8a97a3',b='#556782',d='#414961')
}
def paint(im,kind,x,y,scale=1,variant=0):
    pattern={'apple':APPLE,'redberry':RED,'blueberry':BLUE}[kind]
    colors=COLORS[kind]
    rng=Random(variant)
    # vary orientation of natural apple body / berry pixels, all hard edges
    if rng.random()<.5: pattern=[a[::-1] for a in pattern]
    d=ImageDraw.Draw(im)
    for j,row in enumerate(pattern):
        for i,c in enumerate(row):
            if c in colors:
                d.rectangle((x+i*scale,y+j*scale,x+(i+1)*scale-1,y+(j+1)*scale-1),fill=colors[c])
def isleaf(px):
    r,g,b,a=px
    return a>224 and g>47 and g>=r*.96 and g>b*1.18
def opaque_area(base,x,y,w,h):
    if x<1 or y<1 or x+w>=base.width or y+h>=base.height:return False
    return sum(base.getpixel((i,j))[3]>230 for j in range(y,y+h) for i in range(x,x+w)) > w*h*.88
rows=[]
for kind,source in SOURCES.items():
    base=Image.open(source).convert('RGBA')
    # crop off transparent perimeter only if useful? keep original exact dimensions for UVs.
    base.save(OUT/f'deepwood_{kind}_bare.png',optimize=True)
    im=base.copy(); rng=Random({'apple':11117,'redberry':28991,'blueberry':57239}[kind])
    w,h=base.size
    count=16 if kind=='apple' else 14
    centers=[]
    for _ in range(3000):
        cx=int(w*(.10+.80*rng.random()));cy=int(h*(.20+.57*rng.random()))
        sep=19 if kind=='apple' else 15
        if any((cx-x)**2+(cy-y)**2<sep*sep for x,y in centers):continue
        if not isleaf(base.getpixel((cx,cy))):continue
        if kind=='apple':
            if not opaque_area(base,cx-4,cy-3,9,9):continue
            paint(im,kind,cx-4,cy-3,variant=rng.randrange(99999))
        else:
            if not opaque_area(base,cx-7,cy-4,14,12):continue
            for dx,dy in [(0,0),(-4,2),(4,1),(1,5),(-1,-4)]:
                if rng.random()<.16:continue
                x=cx+dx+rng.randrange(-1,2)-2;y=cy+dy+rng.randrange(-1,2)-2
                if opaque_area(base,x,y,4,4):paint(im,kind,x,y,variant=rng.randrange(99999))
        centers.append((cx,cy))
        if len(centers)>=count:break
    im.save(OUT/f'deepwood_{kind}_ripe.png',optimize=True)
    rows.append({'species':kind,'source':str(source.relative_to(R)), 'size':[w,h],'fruitClusters':len(centers),'files':[f'deepwood_{kind}_bare.png',f'deepwood_{kind}_ripe.png']})
    # Inventory image is a transparent crop of hand-authored fruit shapes.
    icon=Image.new('RGBA',(48,48))
    if kind=='apple':
        paint(icon,kind,5,7,3,0);paint(icon,kind,23,22,2,13)
    else:
        D=ImageDraw.Draw(icon);D.line((16,6,22,18,31,11),fill='#45563b',width=3);D.polygon([(10,5),(23,11),(18,14),(9,11)],fill='#465f3d');D.polygon([(30,9),(41,6),(39,13),(29,15)],fill='#627041')
        for i,(x,y) in enumerate([(7,15),(22,12),(31,21),(16,29),(4,31)]):
            paint(icon,kind,x,y,3,i)
    icon.save(P/('deepwood_'+{'apple':'apple','redberry':'red_berries','blueberry':'blue_berries'}[kind]+'.png'),optimize=True)
(OUT/'deepwood_fruit_manifest.json').write_text(json.dumps({'source':'Native Cygnus foliage crops and original per-pixel fruit shapes; no external art.','rows':rows},indent=2)+'\n')
print(rows)
