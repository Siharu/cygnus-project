"""Quilt original painted leaves at native texel density for closed canopy volumes.
No generated leaf noise or palette transforms: all interior pixels come from the
opaque foliage art; only overlap seams and opposite tile edges are blended.
"""
from pathlib import Path
import random,json
import numpy as np
from PIL import Image,ImageDraw
ROOT=Path(__file__).resolve().parents[1]
SRC=ROOT/'assets/game'
OUT=SRC/'deepwood_art'
names=['fol_banyan_tree','fol_round_canopy_tree','fol_wide_branching_tree','fol_slim_canopy_tree','fol_dense_bush','fol_low_wide_bush']
N=512; P=48; O=12; STEP=P-O
candidates=[]
for name in names:
 a=np.asarray(Image.open(SRC/(name+'.png')).convert('RGBA'))
 h,w=a.shape[:2]
 for y in range(5,max(6,int(h*.64)-P),7):
  for x in range(4,w-P,7):
   p=a[y:y+P,x:x+P]
   if p.shape[:2]!=(P,P) or np.mean(p[:,:,3]>245)<.995:continue
   v=p[:,:,:3].astype('int16')
   if np.mean((v[:,:,1]>v[:,:,0]*.86)&(v[:,:,1]>v[:,:,2]*1.03))<.8:continue
   candidates.append(p[:,:,:3].copy())
assert len(candidates)>25,len(candidates)
print('native opaque patch count',len(candidates))
rng=random.Random(264822)
def quilt(variant):
 rng.seed(264822+variant*151)
 full=N+P
 out=np.zeros((full,full,3),dtype=float)
 for y in range(0,N,STEP):
  for x in range(0,N,STEP):
   trial=rng.sample(candidates,min(34,len(candidates)))
   def cost(p):
    q=p.astype(float);dif=0
    if x:dif+=np.mean((q[:,:O]-out[y:y+P,x:x+O])**2)
    if y:dif+=np.mean((q[:O,:]-out[y:y+O,x:x+P])**2)
    return dif*(1+rng.random()*.24)+rng.random()*32
   p=min(trial,key=cost).astype(float)
   # Four-pixel seam feather inside overlap, preserve leaf pixels elsewhere.
   alpha=np.ones((P,P))
   if x:alpha[:,:O]=np.minimum(alpha[:,:O],np.clip((np.arange(O)-3)/6,0,1)[None,:])
   if y:alpha[:O,:]=np.minimum(alpha[:O,:],np.clip((np.arange(O)-3)/6,0,1)[:,None])
   q=out[y:y+P,x:x+P];q[:]=q*(1-alpha[:,:,None])+p*alpha[:,:,None]
 out=out[:N,:N].copy()
 # Repair wrapped edges without shifting the interior authored paint.
 for ax in (0,1):
  a=np.swapaxes(out,ax,0);avg=(a[0]+a[-1])*.5
  for k in range(8):
   f=(1-k/8.)**2;a[k]=a[k]*(1-f)+avg*f;a[-1-k]=a[-1-k]*(1-f)+avg*f
  out=np.swapaxes(a,ax,0)
 return Image.fromarray(np.uint8(np.clip(out,0,255)),'RGB')
ims=[]
for v in range(3):
 im=quilt(v);im.save(OUT/f'deepwood_canopy_wrap_{v}.png',optimize=True);ims.append(im)
(OUT/'canopy_wrap_manifest.json').write_text(json.dumps({'source':'Original Cygnus foliage sprites, opaque native leaf interiors; nearest native patch quilting and short overlap seam repair','sources':[n+'.png' for n in names],'textures':[f'deepwood_canopy_wrap_{v}.png' for v in range(3)],'size':[N,N],'native_patch_size':[P,P],'candidate_count':len(candidates)},indent=2))
board=Image.new('RGB',(990,350),(28,36,31));d=ImageDraw.Draw(board)
for i,im in enumerate(ims):
 board.paste(im.resize((320,320),Image.Resampling.NEAREST),(i*330+5,5));d.text((i*330+5,328),'Native leaf volume wrap '+str(i),fill='white')
board.save(ROOT.parent/'deepwood-volumetric-canopy-texture-preview.png')
