"""Extract unresampled native crown boughs, excluding the 2D trunks.
Source RGB is unchanged; only the authored alpha outside selected leaf groups
is removed. The 3D tree model provides all physical trunks and forks.
"""
from pathlib import Path
import json
from PIL import Image, ImageFilter
import numpy as np
from scipy import ndimage
root=Path(__file__).resolve().parents[1]
game=root/'assets/game'
out=game/'deepwood_art'
# Each window contains the uppermost existing authored leaf bough rather than
# a collage. Whole-leaf masks preserve both original pixel detail and holes.
sources=[
 ('fol_round_canopy_tree',(0,0,270,262)),
 ('fol_wide_branching_tree',(0,0,315,250)),
 ('fol_banyan_tree',(0,0,317,249)),
 ('fol_young_tree',(0,0,195,156)),
]
manifest=[]
for i,(key,box) in enumerate(sources):
 im=Image.open(game/(key+'.png')).convert('RGBA').crop(box)
 a=np.array(im);rgb=a[:,:,:3].astype('int16');r,g,b=rgb.transpose(2,0,1)
 # All true green leaf pigment plus modest native dark outlines, green-dark
 # undersides and twig intersections. Trim detached brown trunk pixels, not
 # authored negative spaces, using nearest-leaf support on original alpha.
 green=(g>=r+4)&(g>=b+4)&(a[:,:,3]>0)
 dense=ndimage.uniform_filter(green.astype('float32'),size=7)>.13
 support=ndimage.maximum_filter(dense,size=3)>0
 support |= green & (ndimage.uniform_filter(green.astype('float32'),size=5)>.09)
 mask=support & (a[:,:,3]>0)
 # Remove the lower central stump/shaft, which is supplied by 3D wood.
 # The bounds taper inward rather than cutting across leaf tips.
 if i<3:
  yy,xx=np.indices(mask.shape)
  start,end,cx,half=[(229,262,135,33),(177,250,153,45),(191,249,158,48)][i]
  cut=(yy>start)&(abs(xx-cx)<(12+half*np.clip((yy-start)/(end-start),0,1)))
  mask &= ~(cut & ~green)
  mask &= ~(cut & (ndimage.uniform_filter(green.astype('float32'),size=9)<.25))
 labels,n=ndimage.label(mask,np.ones((3,3)))
 counts=np.bincount(labels.ravel()); pigment=np.bincount(labels.ravel(),weights=green.ravel(),minlength=len(counts));keep=(counts>=18)&(pigment>=counts*.28);keep[0]=False
 a[:,:,3]=np.where(keep[labels],a[:,:,3],0)
 bough=Image.fromarray(a);bough=bough.crop(bough.getchannel('A').getbbox())
 path=out/f'deepwood_native_bough_{i}.png';bough.save(path)
 manifest.append({'file':path.name,'source':key+'.png','crop':box,'width':bough.width,'height':bough.height})
(out/'native_bough_manifest.json').write_text(json.dumps({'source':'Original Cygnus foliage pixels; no resizing or composite leaves','boughs':manifest},indent=2)+'\n')
