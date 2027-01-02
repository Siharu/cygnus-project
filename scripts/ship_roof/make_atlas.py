#!/usr/bin/env python3
"""Original pixel-scale steel plans appended to reserved atlas space.
No new props baked into deck art: only real-world welded plate, scupper, tread,
salt, abrasion and grime markings. The gameplay geometry remains authoritative."""
import math,random
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw
ROOT=Path(__file__).resolve().parents[2]
ATLAS=ROOT/'assets/game/drift/ship_5d_atlas.png'
# key: (x,z,w,d in vessel metres), (atlas origin, image size in px)
PLANS={
'weather_roof_plan':((-35.46,-7.96,10.92,12.92),(4,744,460,544)),
'weather_bridge_plan':((-45.3,-8.1,20.9,13.2),(472,744,670,424)),
'weather_officers_plan':((-51.7,-9.5,27.5,16.8),(4,1298,660,404)),
}
# Original painted bridge roof uses these patinated colours. Match its
# neutral grey steel, old oxide and moss rather than the brown deck scrap.
def noise(w,h,cell,rng):
    a=rng.uniform(-1,1,(max(2,math.ceil(h/cell)+1),max(2,math.ceil(w/cell)+1)))
    return np.asarray(Image.fromarray(a.astype('float32'),'F').resize((w,h),Image.Resampling.BILINEAR))
def make(key,world,rect,seed):
    x0,z0,wm,dm=world;_,_,w,h=rect
    sx,sz=w/wm,h/dm
    rng=np.random.default_rng(seed); rand=random.Random(seed)
    xx,zz=np.meshgrid(np.arange(w)/sx+x0, z0+dm-np.arange(h)/sz)
    coarse=noise(w,h,85,rng); med=noise(w,h,24,rng); mottled=noise(w,h,8,rng); fine=noise(w,h,2,rng)
    base=np.array([102.,102.,91.]) if key=='weather_roof_plan' else np.array([96.,99.,94.])
    grain=coarse*8+med*10+mottled*7+fine*3+rng.normal(0,2,(h,w))
    arr=base+grain[...,None]
    oxide=np.clip((coarse*.30+med*.55+mottled*.26-.06)*1.9,0,.75)
    salt=np.clip((med*.45+mottled*.6-.35)*1.05,0,.4)
    arr=arr*(1-oxide[...,None])+np.array([96,67,43])*oxide[...,None]
    arr=arr*(1-salt[...,None])+np.array([152,146,121])*salt[...,None]
    # Localized runoff and darkened edges; not baked directional shadows.
    edge=np.minimum.reduce([xx-x0,x0+wm-xx,zz-z0,z0+dm-zz])
    damp=np.clip(1-edge/(.40+.16*(mottled+1)),0,1)
    arr=arr*(1-damp[...,None]*.22)
    # Staggered broad welded plate rows. Just a small tonal offset per plate,
    # rather than a checkerboard; joints are narrow, with interrupted rust.
    z=0.; seam_rows=[]; plates=[]
    while z<dm-.2:
        dz=min(dm-z,rand.uniform(.98,1.88))
        if dm-z-dz<.6: dz=dm-z
        # texture row goes from high-z towards low-z
        l=0.; row=[]
        while l<wm-.15:
            dl=min(wm-l,rand.uniform(2.25,3.85))
            if wm-l-dl<.72: dl=wm-l
            y1,y2=int(z*sz),min(h,int((z+dz)*sz))
            x1,x2=int(l*sx),min(w,int((l+dl)*sx))
            arr[y1:y2,x1:x2]+=rand.uniform(-5.4,5.4)
            row.append((x1,x2)); plates.append((x1,y1,x2,y2))
            l+=dl
        seam_rows.append((int(z*sz),int((z+dz)*sz),row)); z+=dz
    arr=np.clip(arr,0,255)
    # Actual machinery positions: subtle service wear and a little corrosion
    # just at the mounting ring; do not draw the fan itself into the texture.
    machines=[(-32.5,-4.3,1.1,.65),(-27.2,-4.3,1.1,.65),(-30,-1.1,.32,.32)] if key=='weather_roof_plan' else []
    for mx,mz,rx,rz in machines:
        dist=np.maximum(abs(xx-mx)-rx,abs(zz-mz)-rz)
        grime=np.clip(1-dist/.52,0,1)*np.clip(.55+mottled*.28+med*.18,0,1)*.37
        arr=arr*(1-grime[...,None])+np.array([58,52,40])*grime[...,None]
    # Faint circulation wear (a scuffed grey corridor, not a modern road).
    if key=='weather_roof_plan':
        lane=np.exp(-((zz-1.85)/.56)**4)*np.exp(-((xx+30.2)/4.6)**8)
    else:
        lane=np.exp(-((zz-(z0+.9))/.54)**4)+np.exp(-((zz-(z0+dm-.9))/.54)**4)
    arr+=lane[...,None]*(3.8+fine[...,None]*2.5)
    # Salt-laden spray attacks chipped coating first: irregular pockets at welds,
    # scuppers, perimeter and machinery plinths, with smoother intact walking lanes.
    # Native texel-scale pitting over broader coherent patches, no repeat pattern.
    # Compute distance to the actual existing weld layout (metres).
    yy,px=np.indices((h,w))
    joint=np.full((h,w),99.,dtype=float)
    for a,b,row in seam_rows:
        if a: joint=np.minimum(joint,abs(yy-a)/sz)
        for l,r in row:
            if l:
                dj=np.hypot(abs(px-l)/sx,np.maximum.reduce([a-yy,yy-b,np.zeros_like(yy)])/sz)
                joint=np.minimum(joint,dj)
    near_weld=np.exp(-joint/(.15+.13*np.clip(med+.7,0,1)))
    exposed=np.exp(-np.maximum(edge,0)/(.62+.36*np.clip(coarse+.5,0,1)))
    runoff=np.zeros((h,w))
    for off in [1.9,wm*.47,wm-1.9]:
        for wall,sgn in [(z0+.22,1),(z0+dm-.22,-1)]:
            d=(zz-wall)*sgn
            runoff+=np.exp(-((xx-(x0+off))/.35)**2)*np.exp(-np.maximum(d,0)/.90)*(d>=-.18)
    for mx,mz,rx,rz in machines:
        dist=np.maximum(abs(xx-mx)-rx,abs(zz-mz)-rz)
        runoff+=np.exp(-np.maximum(dist,0)/.36)*.75
    macro=coarse*.43+med*.43+mottled*.22
    coating=np.clip((macro+.02+near_weld*.42+exposed*.30+np.clip(runoff,0,1)*.55-lane*.20)*2.45,0,1)
    # Dark oxide at the centre of old pits, warm sienna in fresh chips, and
    # thin worn ochre edges. Quantised, muted marine colours rather than orange paint.
    pits=np.clip((mottled*.55+fine*.32+med*.25+.10)*1.4,0,1)
    rust=np.array([140.,87.,48.])+((coarse*9+med*11+fine*7)[...,None])
    rust=rust*(1-pits[...,None]*.64)+np.array([68.,42.,29.])*pits[...,None]*.64
    arr=arr*(1-coating[...,None]*.84)+rust*coating[...,None]*.84
    flake=np.clip((fine*.62+mottled*.38-.33)*1.6,0,1)*coating
    arr=arr*(1-flake[...,None]*.48)+np.array([159,113,67])*flake[...,None]*.48
    im=Image.fromarray(np.clip(arr,0,255).astype('uint8'),'RGB')
    p=im.load()
    def darken(x,y,strength,color=None):
        if 0<=x<w and 0<=y<h:
            old=p[x,y]; p[x,y]=tuple(round(c*(1-strength)+(0 if color is None else color[i])*strength) for i,c in enumerate(old))
    # Weld dark seam and oxidized irregular shoulders. Width 1 native texel.
    for i,(a,b,row) in enumerate(seam_rows):
        if a:
            for j in range(w):
                c=.34+.11*rand.random();darken(j,a,c,(41,41,37))
                if rand.random()<.72:darken(j,a-1,.29,(153,146,122))
                if rand.random()<.26:darken(j,a+1,.50,(110,72,47))
        for j,(l,r) in enumerate(row):
            if not l: continue
            for k in range(max(0,a+1),min(b-1,h)):
                darken(l,k,.35+.14*rand.random(),(46,43,36))
                if rand.random()<.68:darken(l-1,k,.28,(144,139,120))
                if rand.random()<.25:darken(l+1,k,.48,(109,74,51))
    # Small old paint scrape and rivet marks. They read as discontinuous
    # surface wear at game zoom, never lined-up repeating decals.
    draw=ImageDraw.Draw(im)
    for k in range(int(w*h/1050)):
        a=rand.randrange(3,w-4);b=rand.randrange(3,h-4)
        if rand.random()<.26:
            color=(117,112,94); draw.line((a,b,a+rand.randint(1,5),b+rand.choice([-1,0,0,1])),fill=color)
        else:
            color=rand.choice([(84,70,53),(121,104,77),(67,66,56),(133,124,103)])
            draw.point((a,b),fill=color)
            if rand.random()<.28:draw.point((a+1,b),fill=color)
    def pix(x,z):return (int((x-x0)*sx),int((z0+dm-z)*sz))
    def scupper(x,z,horizontal=True):
        a,b=pix(x,z); half=round(.21*sx); thick=max(2,round(.10*sz))
        if horizontal:
            draw.rectangle((a-half,b-thick,a+half,b+thick),fill=(55,57,49),outline=(114,109,88))
            for v in range(a-half+2,a+half-1,3):draw.line((v,b-thick+1,v,b+thick-1),fill=(95,94,77))
        else:
            draw.rectangle((a-thick,b-half,a+thick,b+half),fill=(55,57,49),outline=(114,109,88))
            for v in range(b-half+2,b+half-1,3):draw.line((a-thick+1,v,a+thick-1,v),fill=(95,94,77))
    for off in [1.9,wm*.47,wm-1.9]:
        scupper(x0+off,z0+.22); scupper(x0+off,z0+dm-.22)
    # Flush non-skid plate outside the actual ladder. Surface detail only.
    if key=='weather_roof_plan':
        a,b=pix(-34.12,2.75);rx,rz=int(.53*sx),int(.47*sz)
        draw.rectangle((a-rx,b-rz,a+rx,b+rz),fill=(87,88,78),outline=(127,124,101))
        for i in range(a-rx+5,a+rx-2,6):
            for j in range(b-rz+4,b+rz-2,6):
                draw.line((i,j,i+2,j-1),fill=(116,114,96));draw.point((i+2,j),fill=(56,59,53))
        # Faded maintenance hatch line, not a repeated hazard tile.
        for j in range(b-rz,b+rz+1,5):
            if rand.random()<.77:
                draw.point((a-rx,j),fill=(150,130,75));draw.point((a+rx,j),fill=(143,122,70))
    # Surface-only corrosion was painted before foreground scupper details.
    return im.convert('RGBA')
def main():
    atlas=Image.open(ATLAS).convert('RGBA')
    assert atlas.size==(2048,2048)
    for i,(key,(world,rect)) in enumerate(PLANS.items()):
        x,y,w,h=rect
        # Only reserved blank atlas space, reruns update the same destination.
        im=make(key,world,rect,9117+i*183)
        atlas.paste(im,(x,y))
        # Duplicate two pixels at the rims for conservative neighbour safety.
        for d in [1,2]:
            atlas.paste(im.crop((0,0,w,1)),(x,y-d));atlas.paste(im.crop((0,h-1,w,h)),(x,y+h+d-1))
            atlas.paste(im.crop((0,0,1,h)),(x-d,y));atlas.paste(im.crop((w-1,0,w,h)),(x+w+d-1,y))
    atlas.save(ATLAS,optimize=True)
if __name__=='__main__': main()
