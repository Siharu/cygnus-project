"""Painted distant foothill sprites; compose native rock and foliage only."""
from pathlib import Path
import json, math, random
from PIL import Image, ImageDraw
import numpy as np
ROOT=Path(__file__).resolve().parents[1]/'assets/game'
OUT=ROOT/'deepwood_art'
W,H=1024,320
NN=Image.Resampling.NEAREST
SRC=set()
def original(k):
 SRC.add(k+'.png')
 im=Image.open(ROOT/(k+'.png')).convert('RGBA')
 return im.crop(im.getchannel('A').point(lambda a:255 if a>50 else 0).getbbox())
def tone(im,f):
 arr=np.asarray(im).copy();arr[:,:,:3]=np.minimum(255,arr[:,:,:3].astype(float)*np.asarray(f)[None,None,:]).astype(np.uint8)
 return Image.fromarray(arr,'RGBA')
def fragment(k,w,h,mirror=False,tint=(1,1,1)):
 a=original(k).resize((w,h),NN)
 if mirror:a=a.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
 return tone(a,tint)
def paste(c,a,x,bottom):
 c.alpha_composite(a,(int(x),int(bottom-a.height)))
layouts=[
 [(0,160),(115,97),(240,141),(355,84),(500,121),(625,58),(792,133),(905,97),(1024,157)],
 [(0,175),(122,139),(236,67),(340,113),(427,82),(550,135),(681,95),(801,128),(925,59),(1024,145)],
 [(0,143),(145,73),(245,132),(361,110),(488,57),(625,102),(748,150),(877,84),(1024,155)],
]
# Genuine original grass/moss ground tile and painted rock pieces form each
# broad rise. Tree crowns overlap at varied heights over the rolling profile.
# The skyline therefore has a natural hill/mountain outline rather than a
# straight row of individually raised tree sprites.
meta=[]
for i,knots in enumerate(layouts):
 r=random.Random(88203+i)
 x=np.arange(W)
 # Soft interpolation through hand-picked hill shoulders, not random polygons.
 p=np.zeros(W)
 for (a,y0),(b,y1) in zip(knots,knots[1:]):
  t=(x[a:b]-a)/(b-a);s=t*t*(3-2*t)
  p[a:b]=y0+(y1-y0)*s
 p+=5*np.sin(x*.04+i)+3*np.sin(x*.093+i*3)
 # Hill behind woodland: original mossy forest floor texture, masked to shape.
 raw=Image.open(OUT/'dw_floor_moss.png').convert('RGB').resize((W,H),NN)
 arr=np.asarray(raw,dtype=float)
 yy=np.arange(H)[:,None]
 mask=(yy>=p[None,:])
 # Darker native ground below trees. Avoid excessive green/blue saturation;
 # real sky/fog at runtime handles distant air.
 tint=np.array([.79,.78,.75])
 rgba=np.zeros((H,W,4),dtype=np.uint8);rgba[:,:,:3]=np.clip(arr*tint,0,255);rgba[:,:,3]=mask*255
 c=Image.fromarray(rgba,'RGBA')
 # Exposed strata and dark rocky pockets. Big native fractured faces break up
 # the ground and remain visible between forest stands.
 for j in range(16):
  xx=r.randrange(-40,W-40);xx0=max(0,min(W-1,xx+50))
  h=r.randrange(72,128);w=r.randrange(72,142)
  rock=fragment(r.choice(['rok_03','rok_05','rok_14','rok_23']),w,h,r.random()<.5,(.78,.81,.79))
  paste(c,rock,xx,max(int(p[xx0])+h*.6,r.randrange(170,301)))
 # Dense treetop clusters in staggered strips, with a few deliberate open
 # rocky gaps. At the extreme distance trunks are small, barely visible.
 keys=['fol_round_canopy_tree','fol_banyan_tree','fol_wide_branching_tree','fol_slim_canopy_tree']
 for lane in range(3):
  xx=-15
  while xx<W:
   center=int(np.clip(xx,0,W-1));gap=math.sin(xx*.022+i*3+lane*.3)
   if lane==2 and gap<-.7 and r.random()<.7:
    xx+=r.randrange(25,42);continue
   h=r.randrange(34,59)-lane*4;w=r.randrange(37,64)
   key=r.choice(keys)
   # Back trees have muted shadow-tone foliage; foreground trees slightly
   # brighter. Keep native highlights but don't make bright neon green dots.
   tint=[(.67,.71,.70),(.74,.77,.72),(.83,.82,.77)][lane]
   im=fragment(key,w,h,r.random()<.5,tint)
   bottom=int(p[center])+16+lane*30+r.randrange(-5,8)
   paste(c,im,xx-w//2,bottom)
   xx+=r.randrange(20,33)
 # Sparse, asymmetrical shrub pockets on the bottom slopes; the base should
 # read as forested rolling land rather than thousands of isolated tree heads.
 for j in range(26):
  xx=r.randrange(0,W);h=r.randrange(22,42);w=r.randrange(40,75)
  paste(c,fragment('fol_dense_bush' if j%2 else 'fol_low_wide_bush',w,h,j%3==0,(.71,.76,.68)),xx-w//2,int(p[xx])+r.randrange(90,130))
 # Crop blank top only; preserve width / base pivot for art planner.
 bb=c.getbbox();c=c.crop((0,max(0,bb[1]-2),W,H))
 name=f'mountain_forested_ridge_{i}.png'
 c.save(OUT/name,optimize=True)
 meta.append({'file':name,'dimensions':list(c.size),'anchor':'bottom-center'})
(OUT/'forested_ridge_manifest.json').write_text(json.dumps({'source':'Existing Cygnus native painted rock and foliage only, with native Deepwood moss ground tile','files':meta,'source_files':sorted(SRC),'use':'Distant layered forest-covered rolling landform, not foreground tree asset'},indent=2)+'\n')
