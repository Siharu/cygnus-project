"""Experimental-only native sprite finish and atlas packing.
Requires Pillow and numpy. Usage: python tools/experiment_base_ink.py prepare <output>
then blender -b -P tools/experiment_base_style.py -- <output>
then python tools/experiment_base_ink.py pack <output>.
"""
from PIL import Image,ImageFilter
import numpy as np,json,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
OUT=Path(sys.argv[2]).resolve()
MODE=sys.argv[1]
if MODE=='prepare':
    dest=OUT/'swatches';dest.mkdir(parents=True,exist_ok=True)
    src=ROOT/'assets/game'
    swatches={
      'roof':('bld_residential_cottage.png',113,42,109,-35,64,69),
      'wood':('interior_hub/cottage_s_left_wall.png',14,80,141,-50,0,105),
      'wood_dark':('interior_hub/cottage_s_left_wall.png',12,207,130,-47,0,32),
      'steel':('architecture/office/roof.png',10,9,195,0,0,111),
      'concrete':('interior_hub/depot_s_left_wall.png',56,112,109,-38,0,67),
      'canvas':('interior_hub/cottage_p_bed.png',61,122,108,45,-46,29),
    }
    for k,(f,x,y,a,b,c,d) in swatches.items():
        im=Image.open(src/f).convert('RGB').transform((128,128),Image.Transform.AFFINE,(a/128,c/128,x,b/128,d/128,y),resample=Image.Resampling.NEAREST)
        im.save(dest/(k+'.png'))
    raise SystemExit(0)
if MODE!='pack':raise ValueError(MODE)
meta=json.loads((OUT/'meta.json').read_text())
for key,m in meta.items():
 im=Image.open(OUT/'sprites'/f'{key}_raw.png').convert('RGBA').resize((m['w'],m['h']),Image.Resampling.BOX)
 a=np.asarray(im).astype(np.float32);rgb=a[:,:,:3];mask=a[:,:,3]>=128
 lum=rgb@np.array([.299,.587,.114])
 # Contrast curve measured against cottage/depot painted sprites. Retain the
 # underlying color/material hue; light facets warm, shadow facets cool.
 target=np.interp(lum,[0,20,34,45,56,65,82,130,255],[0,4,18,41,79,116,166,205,243])
 gain=target/np.maximum(lum,1)
 color=rgb*gain[:,:,None]
 hi=np.clip((target-43)/95,0,1)
 sh=np.clip((45-target)/45,0,1)
 color+=hi[:,:,None]*np.array([12,3,-9])
 color+=sh[:,:,None]*np.array([-3,0,4])
 # Draw darker lines on the shaded side of a material/geometry break; preserve
 # a bright single-pixel chipped highlight on light-facing edges.
 lum_pad=np.pad(lum,1,mode='edge')
 neighbors=[lum_pad[1:-1,:-2],lum_pad[1:-1,2:],lum_pad[:-2,1:-1],lum_pad[2:,1:-1]]
 mp=np.pad(mask,1,constant_values=False)
 mns=[mp[1:-1,:-2],mp[1:-1,2:],mp[:-2,1:-1],mp[2:,1:-1]]
 edge=np.maximum.reduce([np.where(n,m-lum,0) for n,m in zip(mns,neighbors)])
 light=np.maximum(np.where(mns[1],lum-neighbors[1],0),np.where(mns[3],lum-neighbors[3],0))
 color*=1-np.clip((edge-6)/36,0,.66)[:,:,None]
 color+=np.clip((light-8)/20,0,1)[:,:,None]*np.array([27,21,14])
 # Strong one-pixel silhouette ink, as on the station's painted assets.
 edge_mask=np.array(Image.fromarray(mask.astype('uint8')*255).filter(ImageFilter.MaxFilter(3)))>0
 ink=edge_mask&~mask
 if key.startswith("sandbags"):color*=np.array([.82,.80,.75])
 color=np.clip(np.rint(color/5)*5,0,255).astype('uint8')
 res=np.zeros_like(np.asarray(im));res[:,:,:3]=color;res[:,:,3]=np.where(mask,255,0)
 res[ink]=[13,12,15,255]
 Image.fromarray(res).save(OUT/'sprites'/f'{key}.png',optimize=True)
 print(key)
atlas=Image.new('RGBA',(1024,1024))
x=y=4;rh=0
for key,m in sorted(meta.items(),key=lambda kv:-kv[1]['h']):
    im=Image.open(OUT/'sprites'/f'{key}.png').convert('RGBA')
    w,h=im.size
    if x+w+4>1024:x=4;y+=rh+4;rh=0
    if y+h+4>1024:raise ValueError('Style atlas overflow')
    atlas.paste(im,(x,y));m['rect']=[x,y,w,h];x+=w+4;rh=max(rh,h)
dest=ROOT/'assets/game/locations/experiment';dest.mkdir(parents=True,exist_ok=True)
atlas.save(dest/'army_style_atlas.png',optimize=True)
(dest/'army_style.json').write_text(json.dumps(meta,separators=(',',':'))+'\n')
