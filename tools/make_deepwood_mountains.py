"""Deepwood painted karst family.

All colour/texture and silhouette fragments originate in Cygnus' hand-painted
rock and vegetation sprites. Design the formation by overlapping distinct
faces, keeping the native rugged caps and skirts instead of substituting
procedural noise polygons. The elongated limestone core interpolates source
rows, preserving crisp native pixel clusters. No external artwork.
"""
from pathlib import Path
from PIL import Image, ImageDraw
import random, math, json
import numpy as np

ROOT=Path(__file__).resolve().parents[1]
SRC=ROOT/'assets/game'
OUT=SRC/'deepwood_art'
OUT.mkdir(exist_ok=True)
NN=Image.Resampling.NEAREST
sources=set()
meta=[]

def original(key):
    sources.add(key+'.png')
    img=Image.open(SRC/(key+'.png')).convert('RGBA')
    bbox=img.getchannel('A').point(lambda a: 255 if a>50 else 0).getbbox()
    return img.crop(bbox)

def rescale(im,w,h):
    return im.resize((max(1,round(w)),max(1,round(h))),NN)

def flip(im):
    return im.transpose(Image.Transpose.FLIP_LEFT_RIGHT)

def tone(im, factors):
    r,g,b,a=im.split()
    rgb=[c.point(lambda v: min(255,round(v*f))) for c,f in zip((r,g,b),factors)]
    return Image.merge('RGBA',(*rgb,a))

def paste(c,im,x,bottom):
    c.alpha_composite(im,(int(round(x)),int(round(bottom-im.height))))

def stretch_core(key,w,h,lean=0,mirror=False,shade=(1,1,1)):
    """Keep authentic cap and basal silhouette in the hand-painted source;
    lengthen the upper-mid face, not the top cracks or mossy base."""
    s=original(key)
    if mirror:s=flip(s)
    s=tone(s,shade)
    sw,sh=s.size
    c=Image.new('RGBA',(w+abs(lean)*2+6,h))
    # Rock summit and footing keep relative scale, with long but irregular
    # vertical limestone face between them.
    sf=min(w/sw,1.40)
    a=max(12,round(sh*.25*sf))
    b=max(16,round(sh*.32*sf))
    seam1=round(sh*.25);seam2=round(sh*.68)
    for y in range(h):
        if y<a:yy=y/a*seam1
        elif y>=h-b:yy=seam2+(y-(h-b))/b*(sh-1-seam2)
        else:
            t=(y-a)/(h-b-a);yy=seam1+(seam2-seam1)*t
        srcy=min(sh-1,int(yy))
        f=y/max(1,h-1)
        # Asymmetric curved lean changes silhouette, without noise or new pixels.
        x=abs(lean)+3+round(lean*(1-f)**1.6)
        strip=s.crop((0,srcy,sw,srcy+1)).resize((w,1),NN)
        c.alpha_composite(strip,(x,y))
    # Reinstate native-scale face grain across the elongated central sections.
    # Source sprites contain real painted fractures; sample interior faces in
    # irregular overlapping patches, neither repeated rows nor drawn stripes.
    # A soft border is confined to each patch seam. Interior pixels are copied
    # at nearest-neighbour and keep all their original tiny crack details.
    rng=random.Random(7301+w*23+h*13+lean*41)
    dst=np.asarray(c).copy()
    for cy in range(a+24,h-b,37):
        for side in (.32,.70):
            facekey=rng.choice(('rok_03','rok_23','rok_02','rok_04'))
            face=original(facekey)
            bx=(.25 if side<.5 else .47)
            box=(int(face.width*bx),int(face.height*.24),
                 int(face.width*(bx+.27)),int(face.height*.72))
            tile=face.crop(box)
            pw=rng.randint(32,51);ph=round(tile.height*pw/tile.width)
            tile=tone(rescale(tile,pw,ph),shade)
            xx=int(abs(lean)+3+w*side-pw/2+rng.randint(-10,10)+lean*(1-cy/h)**1.6)
            yy=int(cy-ph/2+rng.randint(-8,8))
            x0=max(0,xx);x1=min(c.width,xx+pw)
            y0=max(a-5,yy);y1=min(h-b+9,yy+ph)
            if x1<=x0 or y1<=y0:continue
            pix=np.asarray(tile)[y0-yy:y1-yy,x0-xx:x1-xx,:].astype(float)
            area=dst[y0:y1,x0:x1]
            yg,xg=np.mgrid[y0-yy:y1-yy,x0-xx:x1-xx]
            u=(xg+.5-pw*.5)/(pw*.5);v=(yg+.5-ph*.5)/(ph*.5)
            # Irregular patch perimeter, fades only along the seam. Texture is
            # real source pixels, not this mask.
            shape=u*u+v*v+.15*np.sin(xg*.27+yg*.17)+.08*np.cos(xg*.31-yg*.23)
            mask=np.clip((1-shape)/.46,0,1)*(pix[:,:,3]>=220)*(area[:,:,3]>=220)
            if not np.any(mask>.5):continue
            coord=mask>.5
            # Align luma with source face so light and shadow remain continuous.
            prev=area[:,:,:3].astype(float)
            lum=np.mean(prev[coord]);new=np.mean(pix[:,:,:3][coord])
            scale=np.clip(lum/max(1,new),.78,1.26)
            # Pixel snapping for mask avoids smooth foggy edge over original art.
            mask=np.minimum(1,np.round(mask*4)/4)
            area[:,:,:3]=np.clip(prev*(1-mask[...,None])+pix[:,:,:3]*scale*mask[...,None],0,255)
    c=Image.fromarray(dst,'RGBA')
    bb=c.getchannel('A').getbbox()
    return c.crop(bb)

def boulder(key,w,h=None,mirror=False,shade=(1,1,1)):
    s=original(key)
    if mirror:s=flip(s)
    return tone(rescale(s,w,h or s.height*w/s.width),shade)

def grove(key,w,h,mirror=False):
    s=original(key)
    if mirror:s=flip(s)
    return tone(rescale(s,w,h),(.86,.88,.82))

def save(c,name,kind):
    bb=c.getchannel('A').getbbox()
    # Transparent margin is intentional: avoid texture bleeding and preserve pivots.
    # Crop tightly up high, retain symmetric horizontal anchor and native base.
    if bb:
        c=c.crop((0,max(0,bb[1]-2),c.width,min(c.height,bb[3]+1)))
    c.save(OUT/(name+'.png'),optimize=True)
    meta.append(dict(name=name,file=name+'.png',dimensions=list(c.size),anchor='bottom-center',kind=kind))
    return c

# Taller slender weathered limestone spires; distinct silhouettes reference real
# karst field. Multiple source faces overlap at different heights; actual
# mossy stones and shrubs at the footing preserve the contact with terrain.
towers=[]
variants=[
    ('rok_23','rok_03','rok_02',110,316,14,-8,67,200,0),
    ('rok_03','rok_23','rok_04',122,285,-16,10,77,245,1),
    ('rok_23','rok_23','rok_05',95,330,-9,8,59,225,2),
    ('rok_03','rok_23','rok_14',117,271,21,-6,70,190,3),
    ('rok_23','rok_03','rok_02',102,352,12,-15,67,245,4),
    ('rok_03','rok_23','rok_04',110,300,-18,12,70,223,5),
]
for i,(main,side,base,w,h,lean1,lean2,sw,sh,v) in enumerate(variants):
    c=Image.new('RGBA',(226,370))
    med=stretch_core(main,w,h,lean1,i%2==1)
    sl=stretch_core(side,sw,sh,lean2,i%2==0,shade=(.83,.86,.87))
    # Avoid same shape doubled symmetrically; one side joins at a lower elevation.
    # Offset foot positions remain within the native rock silhouettes.
    if i%2==0:
        paste(c,sl,108+12,363)
        paste(c,med,58,363)
    else:
        paste(c,sl,28,363)
        paste(c,med,86,363)
    foot=boulder(base,90,66,mirror=i%2==0,shade=(.91,.94,.91))
    paste(c,foot,63+(i%3-1)*8,370)
    if i in (0,2,3,5):
        moss=grove('fol_creeping_groundcover',42,27,i%2==0)
        paste(c,moss,34+i%3*18,367)
    # Tiny shrubs clinging to cracks, not a uniformly green face.
    if i in (1,3,4):
        bush=grove('fol_low_wide_bush',26,18,True)
        paste(c,bush,130 if i%2 else 94,307)
    towers.append(save(c,f'mountain_tower_{i}','individual tall limestone crag'))

# Near ravine walls: broader, asymmetric fractured faces with stacked exposed
# rock ledges, planted crevices and genuinely irregular upper edge.
cliffs=[]
for i in range(3):
    c=Image.new('RGBA',(348,334))
    columns=[
        [(0,18,326,140,1.0),(1,106,307,163,.96),(4,207,331,110,1.04)],
        [(5,10,332,142,.92),(4,99,325,116,.99),(2,192,329,136,1.0)],
        [(2,24,325,107,.89),(3,90,332,163,1.0),(1,208,314,133,.83)],
    ][i]
    for k,x,b,w,bright in columns:
        t=towers[k];im=tone(rescale(t,w,t.height*w/t.width), (bright,bright,bright))
        paste(c,im,x,b)
    # Weathered cracked ledges in front prevent a read of mere tall stacks.
    for n,key in enumerate(('rok_02','rok_05','rok_14')):
        im=boulder(key,113+12*((i+n)%2),95 if n==1 else 78,(i+n)%2==1)
        paste(c,im,18+n*96+(i-1)*7,334-5*(n%2))
    for n,(x,y,w) in enumerate(((30,329,54),(142,329,51),(248,332,56))):
        paste(c,grove('fol_creeping_groundcover',w,27,n%2==0),x+(i-1)*5,y)
    cliffs.append(save(c,f'mountain_cliff_{i}','near ravine wall / moss-grown outcrop'))

# Broad distant ridge sprites: deliberately asymmetrical skyline with shoulders,
# crevasses, and towers rising across an uninterrupted grounded rock group.
# Use in the far field behind the separate 3D relief crags, not across walkways.
for i in range(3):
    c=Image.new('RGBA',(680,310))
    rng=random.Random(5101+i)
    layouts=[
        [(0,22,275,108),(2,89,286,143),(3,205,302,138),(5,306,301,161),(1,449,289,146),(4,537,307,104)],
        [(1,0,300,111),(4,63,304,169),(0,199,297,129),(3,284,309,146),(2,396,286,113),(5,485,304,140)],
        [(3,0,309,135),(5,108,301,117),(2,197,304,167),(1,328,304,125),(4,423,293,143),(0,527,308,102)]
    ][i]
    # Rear towers cooler and darker, retaining painted texture rather than a
    # flat silhouette; scene fog will handle atmospheric perspective.
    for n,(k,x,b,w) in enumerate(layouts):
        t=towers[k];height=min(287,round(t.height*w/t.width))
        shade=(.88+.06*(n%3),.91+.05*(n%3),.94+.035*(n%3))
        paste(c,tone(rescale(t,w,height),shade),x+9,b)
    for n,k in enumerate(('rok_03','rok_02','rok_04','rok_23','rok_05','rok_40','rok_14')):
        x=5+n*88+rng.randrange(-7,9);w=rng.randrange(95,128)
        paste(c,boulder(k,w,rng.randrange(74,123),bool((i+n)%2),(.87,.89,.87)),x+9,310)
    for n in range(8):
        x=rng.randrange(13,600);w=rng.randrange(20,40);h=rng.randrange(23,43)
        paste(c,grove('fol_slim_canopy_tree' if n%3 else 'fol_round_canopy_tree',w,h,n%2==0),x,307-rng.randrange(0,48))
    save(c,f'mountain_ridge_{i}','distant multi-peak rock skyline')

# The isolated balanced glacial erratic: its two original painted rocks actually
# touch, rather than showing a floating upper asset over the supporting plinth.
for i in range(2):
    c=Image.new('RGBA',(242,236))
    upper=boulder('rok_01' if i==0 else 'rok_04',214,148,bool(i))
    base=boulder('rok_31' if i==0 else 'rok_33',152,82,bool(i),(.87,.90,.89))
    paste(c,base,45,236)
    paste(c,upper,10,182)
    # Small native stones hide the horizontal seam at ground.
    paste(c,boulder('rok_35',56,37,True),19,233)
    save(c,f'mountain_erratic_{i}','balanced erratic landmark')

manifest={
    'source':'Cygnus original assets/game painted sprites; native artwork only',
    'technique':'Native pixel row relief with native fracture patches, asymmetric source-face clusters, layered hand-painted cap/moss/crack artwork. Nearest neighbour throughout.',
    'source_files':sorted(sources),
    'files':meta,
    'suggested_filter':'NearestFilter magnification; nearest mip / linear interpolation LOD for distance',
    'lighting':'Keep diffuse colour local; apply actual directional sunlight/moonlight and ambient sky at runtime. No baked global mood filter.',
    'approval_status':'visual prototype for local review; not published',
}
(OUT/'mountain_manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')

# Asset contact sheet. The checkerboard-ish neutral green background is preview
# only: every source asset is a proper RGBA sprite.
board=Image.new('RGB',(1170,1130),(30,39,36));d=ImageDraw.Draw(board)
d.text((16,10),'DEEPWOOD / PAINTED LIMESTONE   |   native game pixels',fill=(225,223,198))
for i,e in enumerate(meta):
    im=Image.open(OUT/e['file']).convert('RGBA')
    if i<6:
        x=16+i*190;y=34;im.thumbnail((172,310),NN);cellw=182
    elif i<9:
        x=16+(i-6)*382;y=392;im.thumbnail((360,290),NN);cellw=366
    elif i<12:
        x=16+(i-9)*382;y=730;im.thumbnail((360,185),NN);cellw=366
    else:
        x=16+(i-12)*190;y=960;im.thumbnail((162,140),NN);cellw=182
    board.paste(im,(x+(cellw-im.width)//2,y),im)
    label=e['name']+'  '+str(e['dimensions'][0])+'x'+str(e['dimensions'][1])
    d.text((x,y+im.height+5),label,fill=(221,220,199))
board.save(ROOT.parent/'deepwood-mountain-sprite-preview.png')
print(json.dumps(meta,indent=2))
