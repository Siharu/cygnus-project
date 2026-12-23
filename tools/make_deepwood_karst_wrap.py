"""Seamless native Cygnus limestone UV wraps from original VERTICAL rock faces.
The quarry sprites contain toppled slabs as well as side-wall paint; only
upright side-wall pixels are quilted into the giant karst surfaces. The moss
comes from actual mossy native sprites, laid over broad irregular crevices.
"""
from pathlib import Path
from PIL import Image
import numpy as np, random, json
ROOT=Path(__file__).resolve().parents[1]
SRC=ROOT/'assets/game'; OUT=SRC/'deepwood_art'; OUT.mkdir(exist_ok=True)
# Authored side face regions. Exclude horizontal tops and exterior dark alpha
# outlines. Rectangular patch height follows the main stone fracture direction.
faces={
 'rok_03':[(.16,.29,.67,.93),(.28,.36,.81,.93)],
 'rok_23':[(.25,.25,.70,.94),(.24,.39,.83,.96)],
 'rok_02':[(.13,.51,.57,.95),(.45,.56,.85,.94)],
 'rok_04':[(.22,.47,.64,.93),(.50,.44,.86,.94)],
 'rok_05':[(.22,.49,.64,.94),(.50,.50,.86,.93)],
 'rok_14':[(.17,.45,.67,.91)],
}
mossKeys=['rok_02','rok_04','rok_14','rok_40','rok_41']
rng=random.Random(61729)

def bank(pw,ph,moss=False):
 out=[]
 for k in (mossKeys if moss else faces):
  a=np.asarray(Image.open(SRC/(k+'.png')).convert('RGBA'));h,w=a.shape[:2]
  regions=[(0.,0.,1.,1.)] if moss else faces[k]
  for l,t,r,b in regions:
   xlo=int(w*l);xhi=int(w*r)-pw;ylo=int(h*t);yhi=int(h*b)-ph
   if xhi<xlo or yhi<ylo:continue
   for n in range(420):
    x=rng.randint(xlo,xhi);y=rng.randint(ylo,yhi);part=a[y:y+ph,x:x+pw];rgb=part[:,:,:3].astype(np.float32)
    if (part[:,:,3]<249).any() or rgb.mean()<36:continue
    greens=((rgb[:,:,1]>rgb[:,:,0]*1.005)&(rgb[:,:,1]>rgb[:,:,2]*1.20)).mean()
    if moss:
     if greens<.45:continue
    elif greens>.24 or rgb.mean()<43 or rgb.mean()>111:continue
    out.append(rgb)
 return out
stone=bank(40,61);moss=bank(31,43,True)
print('Native vertical side patches',len(stone),'native moss',len(moss))
assert len(stone)>50 and len(moss)>25
W,H=768,1024
def quilt(bank,pw,ph,sx,sy,rr,goal):
 out=np.zeros((H,W,3),np.float32);cover=np.zeros((H,W),np.float32)
 yy,xx=np.mgrid[:ph,:pw]
 fx=np.minimum(xx+.5,pw-xx-.5)/(pw-sx)
 fy=np.minimum(yy+.5,ph-yy-.5)/(ph-sy)
 weight=(np.minimum(np.clip(fx,0,1),np.clip(fy,0,1)))**1.35
 for y in range(0,H,sy):
  for x in range(0,W,sx):
   a=rr.choice(bank).copy()
   if rr.random()<.5:a=a[:,::-1]
   # Retain oriented cracks, no top-to-bottom flip or resizing. Retain the
   # source's dark charcoal crevices; broad value only normalized gently.
   a*=np.clip(goal/a.mean(),.74,1.09)*rr.uniform(.93,1.07)
   iy=(np.arange(y,y+ph)%H);ix=(np.arange(x,x+pw)%W)
   out[np.ix_(iy,ix)]+=a*weight[...,None];cover[np.ix_(iy,ix)]+=weight
 return out/np.maximum(cover[...,None],.0001)
for v in range(3):
 rr=random.Random(94738+v*23)
 rock=quilt(stone,40,61,27,42,rr,72);green=quilt(moss,31,43,20,29,rr,77)
 Y,X=np.mgrid[:H,:W];u=X/W;z=Y/H;t=2*np.pi
 # Large natural weathered seams running vertically, not horizontal rows.
 phase=t*(8*u+.09*np.sin(t*(2*z+.17*v))+.03*np.sin(t*(5*z+v)))
 seam=np.clip((np.sin(phase)-.72)*3.8,0,1)
 broad=np.sin(t*(3*u+v*.23))*np.cos(t*(2*z+v*.16))
 rock*=((1-.21*seam)*(1+.15*broad))[...,None]
 # Genuine moss creeps down cracks in large fields, with ragged small side
 # patches. Roughly one-third of the stone carries it rather than a green wash.
 m=.50+.32*np.sin(t*(3*u+v*.13))*np.cos(t*(2*z+v*.21))+.20*np.cos(t*(6*u-2*z+v*.17))+.11*np.sin(t*(11*u+7*z))+.06*np.sin(t*(29*u+13*z))
 mask=np.clip((m-(.61-.025*v))/.30,0,1)*.96
 shade=np.clip(rock.mean(2)/72,.65,1.16)
 green=green*shade[...,None]*np.array([.95,1.07,.84])
 a=rock*(1-mask[...,None])+green*mask[...,None]
 for axis in (1,0):
  a=np.swapaxes(a,axis,0);width=12;band=(a[:width]+a[-width:][::-1])*.5
  for i in range(width):
   f=(1-i/width)**2;a[i]=a[i]*(1-f)+band[i]*f;a[-1-i]=a[-1-i]*(1-f)+band[i]*f
  a=np.swapaxes(a,axis,0)
 a[:,0]=a[:,-1]=(a[:,0]+a[:,-1])*.5;a[0]=a[-1]=(a[0]+a[-1])*.5
 a=np.uint8(np.clip(a,0,255))
 print(v,'mean RGB',a.mean((0,1)).round(1).tolist(),'moss weight',round(mask.mean(),3))
 Image.fromarray(a,'RGB').save(OUT/f'deepwood_karst_wrap_{v}.png',optimize=True)
(OUT/'karst_wrap_manifest.json').write_text(json.dumps({'files':[f'deepwood_karst_wrap_{v}.png' for v in range(3)],'size':[W,H],'source':[k+'.png' for k in dict.fromkeys([*faces,*mossKeys])],'method':'opaque seamless vertically oriented side-face UV quilt from unscaled native painted rock/moss texels; darker native wall palette, broad irregular actual moss fields; RGB'},indent=2)+'\n')
