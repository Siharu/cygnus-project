"""Tileable pixel bark for solid 3D trees, derived from original Cygnus sprites.

Painted foliage has coherent clusters of dark teal-brown shadows and warm,
small ochre highlights. The old 512x1024 blended quilt rendered as fine,
nearly photographic grain. Keep native bark marks, but construct at the
same useful world texel scale as the crowns and preserve discrete colors.
"""
from pathlib import Path
from PIL import Image
import numpy as np, json
p=Path(__file__).resolve().with_name('make_deepwood_native_art.py')
scope={'__file__':str(p)}
exec(compile(p.read_text().split('def stem_sprite(')[0],p,'exec'),scope)
O=scope['O'];quilt=scope['quilt'];patches=scope['patches']
W,H=128,256
# Quantized color ramps are drawn from the actual native bark pixels, not
# imported photographic material or an unrelated generated texture.
samples=np.concatenate([x.reshape(-1,3) for x in patches])
# Use real foliage-art colors, ordered by brightness. A 24-color median cut
# retains the cool dark grooves and golden edges while controlling noise.
palimg=Image.fromarray(np.uint8(samples.reshape(1,-1,3)),'RGB').quantize(colors=24,method=Image.Quantize.MEDIANCUT,dither=Image.Dither.NONE)
pal=np.asarray(palimg.getpalette(),dtype=np.uint8).reshape(-1,3)[:24].astype(np.float32)
def project_palette(a):
 d=((a[:,:,None,:]-pal[None,None,:,:])**2).sum(3)
 return pal[np.argmin(d,axis=2)]
for v in range(3):
 a=quilt(W,H,8804+v)
 # Long paint marks retain one or two actual native texels of width.
 # A small vertical-only mean groups short flecks into bark strokes instead
 # of baking a blurry photographic image. Keep the horizontal pixel edges.
 a=.64*a+.18*np.roll(a,1,axis=0)+.18*np.roll(a,-1,axis=0)
 y,x=np.mgrid[:H,:W]
 # Offset, broken, gently bending longitudinal grain. Broad value groupings
 # follow the grain without baking a single directional sun into the texture.
 phase=x*(2*np.pi*7/W)+.65*np.sin(y*2*np.pi/H*2+v)+.27*np.sin(y*2*np.pi/H*5+v*2)
 grain=1-.28*np.clip((np.sin(phase)-.36)*2,0,1)+.21*np.clip((np.sin(phase-.80)-.54)*2,0,1)
 a=a*grain[:,:,None]
 # Restore painterly contrast across whole bark clusters; original art
 # has dark cool recesses, ochre-brown middles and occasional lighter flecks.
 a=(a-55)*1.20+55
 # Wrap in both dimensions. Discrete palette applied AFTER seam matching.
 for axis in (1,0):
  a=np.swapaxes(a,axis,0);width=4;band=(a[:width]+a[-width:][::-1])*.5
  for i in range(width):
   f=(1-i/width)**2
   a[i]=a[i]*(1-f)+band[i]*f
   a[-1-i]=a[-1-i]*(1-f)+band[i]*f
  a=np.swapaxes(a,axis,0)
 a[:,0]=a[:,-1]=(a[:,0]+a[:,-1])*.5
 a[0]=a[-1]=(a[0]+a[-1])*.5
 a=project_palette(a)
 Image.fromarray(np.uint8(a),'RGB').save(O/f'deepwood_bark_wrap_{v}.png',optimize=True)

(O/'bark_wrap_manifest.json').write_text(json.dumps({'source':'Original native painted Cygnus foliage trunk pixels','source_sprites':['fol_banyan_tree.png','fol_wide_branching_tree.png','fol_slim_canopy_tree.png','fol_round_canopy_tree.png','fol_young_tree.png'],'technique':'Native bark pixel patches, local longitudinal value groups, 24-color native color ramp and exact toroidal seam, opaque RGB on solid 3D geometry','size':[W,H],'palette_colors':24,'textures':[f'deepwood_bark_wrap_{v}.png' for v in range(3)]},indent=2)+'\n')
