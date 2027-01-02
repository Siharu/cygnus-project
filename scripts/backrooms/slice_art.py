from pathlib import Path
from PIL import Image,ImageEnhance,ImageDraw
import numpy as np
root=Path(__file__).resolve().parents[2]
src=Image.open(Path(__file__).with_name('art-master.png')).convert('RGB')
out=root/'assets/game/backrooms';out.mkdir(exist_ok=True,parents=True)
def swatch(name,box,size,colors,edge='both'):
 im=src.crop(box).resize(size,Image.Resampling.LANCZOS)
 # Normalize only the newly authored art to a native pixel grid. Small seam
 # equalization on opposite edges; retain the aged bottom on wallpaper.
 a=np.array(im).astype(float)
 for i in range(4):
  w=(4-i)/8
  if edge in ('both','x'):
   r=(a[:,i]+a[:,-1-i])*.5
   a[:,i]=a[:,i]*(1-w*2)+r*(w*2);a[:,-1-i]=a[:,-1-i]*(1-w*2)+r*(w*2)
  if edge=='both':
   r=(a[i]+a[-1-i])*.5
   a[i]=a[i]*(1-w*2)+r*(w*2);a[-1-i]=a[-1-i]*(1-w*2)+r*(w*2)
 im=Image.fromarray(a.clip(0,255).astype('uint8')).quantize(colors=colors,dither=Image.Dither.NONE).convert('RGB')
 im.save(out/(name+'.png'),optimize=True)
 return im
wall=swatch('wallpaper',(0,0,625,625),(128,192),80,'x')
carpet=swatch('carpet',(629,0,1254,625),(128,128),72)
ceiling=swatch('ceiling',(0,629,625,1254),(128,128),72)
lamp=src.crop((650,848,1230,1033)).resize((128,40),Image.Resampling.LANCZOS).quantize(colors=72,dither=Image.Dither.NONE).convert('RGBA')
mask=Image.new('L',lamp.size,255);d=ImageDraw.Draw(mask);d.point([(0,0),(127,0),(0,39),(127,39)],fill=0)
lamp.putalpha(mask);lamp.save(out/'fluorescent-on.png',optimize=True)
# Cold burnt-out tubes should look real, never a black rectangle.
a=np.array(lamp);rgb=a[:,:,:3].astype(float);lum=rgb.mean(axis=2)
y,x=np.indices(lum.shape)
m=(x>8)&(x<120)&(y>7)&(y<34)&(lum>173)
rgb[m]*=.48;rgb[~m]*=.73
a[:,:,:3]=rgb.clip(0,255).astype('uint8')
off=Image.fromarray(a);off.save(out/'fluorescent-off.png',optimize=True)
# Independent close-up sheet: actual runtime pixel assets enlarged nearest.
sheet=Image.new('RGB',(900,720),(25,29,26));dr=ImageDraw.Draw(sheet)
for p,name,im in [((25,70),'01 · aged wallpaper',wall),((335,70),'02 · damp carpet',carpet),((645,70),'03 · acoustic ceiling',ceiling)]:
 dr.text((p[0],p[1]-26),name,fill=(230,219,179)); im=im.resize((230,345) if name.startswith('01') else (230,230),Image.Resampling.NEAREST);sheet.paste(im,p)
dr.text((335,370),'04 · fluorescent lit',fill=(230,219,179));sheet.paste(lamp.resize((512,160),Image.Resampling.NEAREST),(335,390),lamp.resize((512,160),Image.Resampling.NEAREST))
dr.text((335,570),'05 · lamp extinguished',fill=(230,219,179));sheet.paste(off.resize((384,120),Image.Resampling.NEAREST),(335,590),off.resize((384,120),Image.Resampling.NEAREST))
dr.text((25,18),'A DIFFERENT SKY / BACKROOMS / NATIVE PIXEL MATERIAL ASSETS',fill=(230,219,179))
sheet.save(root.parent/'Backrooms-Pixel-Sprites.png',optimize=True)
