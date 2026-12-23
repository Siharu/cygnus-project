"""Final authored Deepwood deer pixel-art sheets, painted on pose guides.

Reference palette: Drifter-original backpack/boot's charcoal/walnut/copper
ramps and the native Silvan fox/hare sheets. Anatomy comes only from guides;
alpha pixel outlines, bounded hand-laid coat patches, chest and hoof tones,
face markings, and a cluster-based palette are authored at a true 48px grid.
The resulting 96px cells are nearest-neighbor 2x, never smoothly filtered.
"""
from pathlib import Path
from PIL import Image, ImageDraw
import numpy as np, json, sys
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'assets/game/critters'; GUIDE=Path(sys.argv[1] if len(sys.argv)>1 else '/tmp/deepwood-deer-guide')
# Dark desaturated chestnut, walnut and copper from the original character
# art. Deep contour carries the game's charcoal keyline; no pure black.
P=np.array([
 (27,26,37), # ink: literal Drifter hair/gear keyline
 (52,39,42), # burnt umber recess
 (66,46,43), # dark reddish fur
 (81,53,44), # warm shadow
 (99,63,49), # chestnut mid
 (119,76,56),# russet midlight
 (137,89,63),# subdued copper
 (157,105,72),# selective warm rim
 (168,127,91),# fawn throat, not white
 (128,107,85),# greyed pale belly
 (88,76,72), # cool dark horn shadow
 (118,95,72),# horn light
 (151,123,88),# horn tip / inside ear
 (201,164,113),# tiny eye/muzzle fleck only
],dtype=np.uint8)
# Intentionally grouped angular coat strokes, stable across frames. These
# reference the shape of deer haunch, saddle, chest, flank and underside;
# they are not stochastic texture noise or a global overlay.
# (color shift, polygon). All paint is clipped to occupied body pixels.
STROKES=[
 (-1,[(9,25),(13,24),(17,25),(16,27),(12,28),(10,28)]), # haunch shadow
 (1,[(12,24),(15,24),(18,25),(17,26),(14,26),(12,28)]),  # coat light over rump
 (-1,[(16,24),(23,24),(28,25),(28,26),(22,26),(21,25),(18,26)]), # saddle stripe
 (1,[(17,27),(21,26),(26,27),(25,29),(20,29),(19,28),(17,29)]),  # side patch
 (-1,[(18,29),(22,29),(23,30),(28,29),(28,31),(22,32),(17,31)]), # abdomen crease
 (1,[(27,25),(30,24),(32,25),(31,27),(29,28),(27,27)]), # shoulders catch a muted light
 (-1,[(29,28),(33,27),(32,30),(30,31),(29,30)]), # chest edge
 (1,[(13,28),(15,27),(16,29),(15,30),(13,30)]), # irregular haunch coat
 (-1,[(11,29),(13,29),(13,32),(12,33),(10,31)]), # rump contour
 (1,[(22,27),(23,26),(25,26),(25,27),(23,28)]), # short saddle highlight
]
def dilate(m):
    q=m.copy()
    q[1:]|=m[:-1];q[:-1]|=m[1:];q[:,1:]|=m[:,:-1];q[:,:-1]|=m[:,1:]
    return q
def cardinal(m):
    c=np.zeros(m.shape,np.uint8);c[1:]+=m[:-1];c[:-1]+=m[1:];c[:,1:]+=m[:,:-1];c[:,:-1]+=m[:,1:];return c
def pix(v):return tuple(np.clip(np.array(v)/2,0,47).astype(int))
def paint_frame(raw,meta,pose,stag):
    # True art-sized grid (48×48) with box area coverage guide; discard all
    # fractional alpha at this stage. Thin legs and tines preserve silhouette.
    arr=np.asarray(raw.resize((48,48),Image.Resampling.BOX))
    a=arr[:,:,3]; rgb=arr[:,:,:3].astype(float);Y,X=np.mgrid[:48,:48]
    l=rgb@np.array([.299,.587,.114])
    mask=(a>=104)|((Y<19)&(a>=57))|((Y>32)&(a>=75))
    mask&=cardinal(dilate(mask))>=2
    inner=mask&(cardinal(mask)==4)
    # One pixel outline only around substantial silhouette. Skinny antlers
    # and legs use a dark painted edge themselves instead of swollen rims.
    thick=mask&(cardinal(mask)>=2)&(Y>=15)&(Y<=34)
    outside=dilate(thick)&~mask&(Y<47)
    visible=mask|outside
    # Discrete shade groups, from real pixel-art palette, not a tint.
    # Rendered pose guide was pale and smooth; this map deliberately floors
    # the mid values where their dark outlined native neighbors sit.
    idx=np.digitize(l,[50,73,94,112,133,154,180])+1
    idx=np.clip(idx,1,7)
    # Torso and neck use authored blocks of coherent coat strokes.
    # Body position shifts only 1 pixel in the bounding leap.
    off=-1 if pose==5 else 0
    for shift,points in STROKES:
        c=Image.new('1',(48,48));d=ImageDraw.Draw(c)
        d.polygon([(x,y+off) for x,y in points],fill=1)
        where=np.asarray(c,dtype=bool)&inner&(X<34)
        idx[where]=np.clip(idx[where]+shift,1,7)
    # Belly / rump are ochre-gray, never a pale white surface. Limit these
    # special tones to the existing bright markings (not shiny whole body).
    pale=(l>174)&mask&((X<16)|(Y>28))
    idx[pale]=9
    idx[pale&(l>207)]=8
    # Legs become dark on the far side and at the hocks; keep near-side
    # chestnut stripe readable without smooth blended light.
    legs=mask&(Y>34)
    idx[legs]=np.minimum(idx[legs],4)
    idx[legs&(l<86)]=1
    idx[legs&(l>137)&(Y<43)]=5
    idx[mask&(Y>=45)]=1
    # Dark outline inside the silhouette, breaks in the upper rim where
    # copper catches light. Outlines avoid an artificial all-around glow.
    edge=mask&~inner
    idx[edge]=np.minimum(idx[edge],2)
    rim=edge&(l>144)&(Y<30)&(X>12)&(X<33)
    idx[rim]=5
    # Tiny antlers are weathered walnut/ivory - outlined by their dark
    # own color rather than bleached ivory or swollen black borders.
    hx,hy=pix(meta['head'])
    horn=mask&(Y<hy-5)&stag&(X>hx-10) if pose!=2 else mask&(Y<hy-5)&stag&(X>hx-4)
    idx[horn]=10
    idx[horn&(l>122)]=11
    idx[horn&(l>190)]=12
    # Head contour uses warm deep shadow below nose, small light on brow.
    # Pixel landmarks are tied to 3D guide poses, then manually overpainted
    # at the native art grid, notably two actual black eyes in stare pose.
    def point(p,k,dx=0,dy=0):
        x,y=pix(p);x+=dx;y+=dy
        if 0<=x<48 and 0<=y<48 and mask[y,x]:idx[y,x]=k
    eys=meta['eyes']
    if pose==7:
        # Both eyes visible from the actual head-only turn. Dark cheek edges.
        for e in eys:
            point(e,0);point(e,3,0,1);point(e,6,0,-1)
        for e in meta['ears']:point(e,3)
        point(meta['nose'],0)
        point(meta['nose'],1,0,1)
    else:
        # Camera sees the near eye; avoid drawing the hidden far eye through fur.
        e=eys[0];point(e,0);point(e,1,0,1);point(e,6,0,-1)
        point(meta['nose'],0)
    out=np.zeros((48,48,4),np.uint8)
    out[visible,:3]=P[0];out[visible,3]=255
    out[mask,:3]=P[idx[mask]]
    im=Image.fromarray(out,'RGBA')
    if pose==7:
        # Paint the face in a deliberately readable frontal arrangement
        # over the true rotated head shape. Turned head landmarks guide this
        # nine-pixel mask, but paired eyes are authored rather than left to
        # a tiny noisy rendered eye glint. The neck and body remain unchanged.
        d=ImageDraw.Draw(im)
        def poly(points,k):
            d.polygon([(hx+x,hy+y) for x,y in points],fill=tuple(P[k])+(255,))
        def pt(x,y,k):d.point((hx+x,hy+y),fill=tuple(P[k])+(255,))
        poly([(-4,-3),(-3,-4),(3,-4),(4,-3),(4,0),(3,2),(2,3),(1,5),(-1,5),(-2,3),(-3,2),(-4,0)],0)
        poly([(-3,-2),(-2,-3),(2,-3),(3,-2),(3,0),(2,2),(1,4),(-1,4),(-2,2),(-3,0)],4)
        poly([(-2,-3),(0,-3),(2,-2),(2,-1),(0,1),(-1,1),(-2,-1)],6)
        poly([(-2,1),(0,0),(2,1),(1,3),(-1,3)],3)
        for x in [-2,2]:
            pt(x,0,0);pt(x,-1,5)
        pt(-1,3,0);pt(0,3,0);pt(1,3,0);pt(0,2,7);pt(0,4,1)
        # Large ears angled outward, separate from antlers and with warm
        # shadow inner pixels matching the natural body rather than rabbit ears.
        poly([(-3,-3),(-6,-5),(-7,-6),(-6,-3),(-4,-1)],0)
        poly([(-4,-3),(-6,-5),(-5,-3)],5)
        poly([(3,-3),(6,-5),(7,-6),(6,-3),(4,-1)],0)
        poly([(4,-3),(6,-5),(5,-3)],5)
        if stag:
            # Forks that survive the half-scale pixel grid. Keep dark horn
            # tone, not luminous white; draw one or two tiny highlight tips.
            for side in [-1,1]:
                d.line([(hx+side*3,hy-7),(hx+side*6,hy-9),(hx+side*7,hy-11)],fill=tuple(P[10])+(255,),width=1)
                d.line([(hx+side*4,hy-10),(hx+side*3,hy-13)],fill=tuple(P[11])+(255,),width=1)
                pt(side*7,-11,11)
    return im.resize((96,96),Image.Resampling.NEAREST)
def main():
    for kind in ('deer_doe','deer_stag'):
        src=Image.open(GUIDE/(kind+'.png')).convert('RGBA')
        meta=json.loads((GUIDE/(kind+'_landmarks.json')).read_text())
        assert src.size==(768,96) and len(meta)==8
        sheet=Image.new('RGBA',src.size)
        for i in range(8):
            frame=paint_frame(src.crop((i*96,0,(i+1)*96,96)),meta[i],i,kind.endswith('stag'))
            sheet.paste(frame,(i*96,0))
        sheet.save(OUT/(kind+'.png'),optimize=True)
    manifest=OUT/'deepwood_wildlife_manifest.json';m=json.loads(manifest.read_text())
    m['deer']={'source':'Original local pose guides (tools/render_deepwood_deer.py), hand-authored native-pixel contour and coat-stroke paint (tools/paint_deepwood_deer.py). Palette references original Drifter and Silvan wildlife art.','frames':8,'cell':[96,96],'authored_grid':[48,48],'palette_colors':len(P),'stare_frame':7}
    manifest.write_text(json.dumps(m,indent=2)+'\n')
if __name__=='__main__':main()
