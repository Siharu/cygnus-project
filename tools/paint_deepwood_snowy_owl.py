"""Final 96px realistic snowy owl pixel sprites.

Paint genuine anatomically rendered pose guides (no photographic pixels)
in native cool/cream gray values, with coherent feather groups and deliberately
small golden irises. The bird's shoulders, folded wing and head remain one
continuous natural silhouette; no dark cartoon circle or glowing eyes.
"""
from pathlib import Path
from PIL import Image,ImageDraw
import numpy as np, json, sys
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'assets/game/critters'
GUIDE=Path(sys.argv[1] if len(sys.argv)>1 else '/tmp/deepwood-snowy-owl')
D=96;N=6
P=np.array([
 (47,53,61),(63,72,77),(82,93,96),(101,113,115),(121,134,132),
 (143,154,152),(161,171,165),(181,189,181),(198,202,190),(213,214,200),
 (223,221,205),(133,128,111),(104,104,94),(27,29,35),
 (115,83,35),(184,137,45),(214,170,67),(227,207,155)
],np.uint8)
def card(m):
 c=np.zeros(m.shape,np.uint8);c[1:]+=m[:-1];c[:-1]+=m[1:];c[:,1:]+=m[:,:-1];c[:,:-1]+=m[:,1:];return c
def groupvalue(l,m):
 v=(l*m).reshape(D//2,2,D//2,2).sum((1,3))
 count=m.reshape(D//2,2,D//2,2).sum((1,3))
 return np.repeat(np.repeat(v/np.maximum(count,1),2,0),2,1)
def paint(raw,meta,pose):
 a=np.asarray(raw.convert('RGBA'));RGB=a[:,:,:3].astype(float);alpha=a[:,:,3];Y,X=np.mgrid[:D,:D]
 mask=alpha>=104
 # Remove isolated antialias specks; retain coherent feather tips and claws.
 mask&=(card(mask)>0)|(alpha>225)
 inside=mask&(card(mask)==4);l=RGB@np.array([.299,.587,.114])
 lum=np.where(inside,l*.49+groupvalue(l,mask)*.51,l)
 idx=np.clip(np.digitize(lum,[66,84,103,121,139,157,175,194,215,235]),0,10)
 # Raised owl feathers catch neighboring gray/cream light; keep the shadows
 # from going dull/slate blue. The feathers are ivory, not metallic.
 idx=np.minimum(idx+((idx<5)&inside).astype(int),10)
 hx,hy=meta['head']
 if pose<4:
  # Hand-laid small feather scallops follow the sloping folded wing
  # (back-left to shoulder) and the rounded breast. Native 96px grid,
  # actual directional guide shape preserved. No uniform repeating bars.
  marks=[
   (-1,[(-34,24),(-29,21),(-24,20),(-25,23),(-30,25)]),
   (1,[(-35,21),(-30,18),(-25,17),(-27,20),(-32,22)]),
   (-1,[(-28,28),(-22,25),(-17,24),(-18,26),(-24,30)]),
   (1,[(-25,19),(-19,16),(-15,16),(-17,19),(-22,21)]),
   (-1,[(-21,23),(-16,21),(-12,21),(-13,24),(-17,25)]),
   (1,[(-18,14),(-13,11),(-8,11),(-8,13),(-14,17)]),
   (-1,[(-14,27),(-10,25),(-7,26),(-9,29),(-13,30)]),
   (1,[(-10,19),(-6,16),(-3,17),(-3,19),(-7,21)]),
   (-1,[(-11,32),(-6,30),(-2,31),(-4,33),(-9,35)]),
   (1,[(-4,23),(0,21),(2,23),(0,25),(-3,26)]),
   (-1,[(-4,28),(0,27),(3,28),(1,31),(-2,31)]),
   (1,[(-2,33),(1,31),(3,33),(1,36),(-2,36)]),
   (1,[(-17,29),(-13,28),(-12,30),(-16,32)]),
   (-1,[(-40,29),(-35,26),(-31,26),(-34,29),(-38,31)]),
   (1,[(-45,30),(-39,27),(-36,27),(-38,30),(-42,31)]),
  ]
  for delta,coords in marks:
   p=Image.new('1',(D,D));d=ImageDraw.Draw(p);d.polygon([(round(hx+x),round(hy+y)) for x,y in coords],fill=1)
   q=np.asarray(p,dtype=bool)&inside
   idx[q]=np.clip(idx[q]+delta,1,10)
  # Snowy owl's few irregular dark feather markings, scattered toward
  # tail and vent; not the cartoon all-over black spots or stripes.
  for x,y,w in [(-33,24,2),(-25,28,2),(-20,21,2),(-14,26,2),(-8,32,1),(-3,29,1),(-37,30,2),(-6,15,1)]:
   for dx in range(w):
    xx=round(hx+x+dx);yy=round(hy+y+(dx//2))
    if 0<=xx<D and 0<=yy<D and inside[yy,xx]:
     idx[yy,xx]=max(2,idx[yy,xx]-2)
  # Soft continuous facial feather groups rather than a two-color disc.
  # Highlights under the crown and along cheeks are small, angular tufts.
  facepatch=[(1,[(-9,-9),(1,-11),(8,-8),(4,-6),(-5,-7)]),
      (1,[(-10,0),(-8,-3),(-5,-1),(-4,2),(-7,5),(-9,4)]),
      (1,[(7,-3),(10,-2),(10,3),(7,6),(5,3)]),
      (1,[(-4,6),(2,5),(5,7),(1,10),(-3,9)]),
      (-1,[(-11,4),(-8,6),(-7,9),(-9,8)]),
      (-1,[(7,6),(10,4),(10,7),(8,9)])]
  for delta,coords in facepatch:
   p=Image.new('1',(D,D));ImageDraw.Draw(p).polygon([(round(hx+x),round(hy+y)) for x,y in coords],fill=1)
   q=np.asarray(p,dtype=bool)&inside;idx[q]=np.clip(idx[q]+delta,1,10)
 else:
  # Wing panels: subtle grouped bars reinforce the true feather geometry
  # and surface shape, not a flat arm with stripes. A few coherent clusters
  # at the guides' remige tips preserve snowy owl wing barring.
  inside2=inside&((X-hx)**2+(Y-hy)**2>160)
  # use low-frequency groups rather than single-pixel stipple
  offset=2 if pose==4 else -1
  wave=np.cos(X*.29+Y*.47+offset)*np.sin(X*.13-Y*.27)
  idx[inside2&(wave>.68)]=np.clip(idx[inside2&(wave>.68)]-1,1,10)
  idx[inside2&(wave<-.74)]=np.clip(idx[inside2&(wave<-.74)]+1,1,10)
 # No hard all-around cartoon keyline: the feather edge is a slightly
 # shaded, irregular continuation of the actual silhouette, not black.
 edge=mask&~inside;idx[edge]=np.maximum(1,idx[edge]-1)
 # Tiny underside toes and beak remain naturally dark charcoal.
 idx[mask&(Y>90)&(l<106)]=2
 out=np.zeros((D,D,4),np.uint8);out[mask,:3]=P[idx[mask]];out[mask,3]=255
 im=Image.fromarray(out,'RGBA');d=ImageDraw.Draw(im)
 def pixel(x,y,k):
  if 0<=x<D and 0<=y<D and mask[y,x]:d.point((x,y),fill=tuple(P[k])+(255,))
 # Real small golden-yellow irises and black pupils with hooded forehead.
 # Diameter ~4px on a 25px head; never oversized solid black mascot eyes.
 for eye in meta['eyes']:
  x,y=round(eye[0]),round(eye[1])
  for dx,dy in [(-2,0),(-1,-1),(0,-1),(1,-1),(2,0),(-1,1),(0,1),(1,1)]:pixel(x+dx,y+dy,14)
  for dx,dy in [(-1,0),(0,0),(1,0),(-1,1),(1,1)]:pixel(x+dx,y+dy,15)
  pixel(x+1,y-0,16);pixel(x,y,13);pixel(x,y+1,13)
  pixel(x+1,y+1,15)
  # Sparse hood feathers above, lifted but never bright eye glow.
  pixel(x-1,y-2,8);pixel(x,y-2,9)
 bx,by=map(round,meta['beak'])
 for dx,dy,k in [(0,-1,1),(-1,0,2),(0,0,13),(1,0,1),(0,1,13),(0,2,1),(0,3,2)]:
  pixel(bx+dx,by+dy,k)
 return im
def main():
 raw=Image.open(GUIDE/'owl_poseguide.png').convert('RGBA');meta=json.loads((GUIDE/'owl_landmarks.json').read_text())
 assert raw.size==(D*N,D) and len(meta)==N
 frames=[paint(raw.crop((i*D,0,(i+1)*D,D)),meta[i],i) for i in range(N)]
 # Establish planted foot contact x=48, baseline y=93. This is the sprite
 # origin used by actual perched bough collision; keep tail shifted behind.
 for i,im in enumerate(frames):
  a=np.asarray(im);yy,xx=np.where(a[:,:,3]>0);l,t,r,b=im.getbbox()
  if i<3:
   low=yy.max();cx=float(xx[yy>=low-2].mean());dx=round(48-cx);dy=93-low
  elif i==3:
   low=yy.max();cx=float(xx[yy>=low-2].mean());dx=round(48-cx);dy=0
  else:
   dx=max(0,2-l)-max(0,r-94);dy=max(0,2-t)-max(0,b-94)
  shifted=Image.new('RGBA',(D,D));shifted.paste(im,(dx,dy));frames[i]=shifted
 sheet=Image.new('RGBA',raw.size)
 for i,im in enumerate(frames):sheet.paste(im,(i*D,0))
 sheet.save(OUT/'bird_white_owl.png',optimize=True)
 # Update both shared manifest and separate bird recovery metadata.
 for path in [OUT/'deepwood_wildlife_manifest.json',OUT/'deepwood_new_birds_manifest.json']:
  m=json.loads(path.read_text());assets=m.setdefault('new_bird_species',{}).setdefault('assets',{})
  assets['bird_white_owl']={'size':[576,96],'cell':[96,96],'authored_grid':[96,96],'description':'Real snowy owl reference study: continuous neck/head, elongated sloped body and folded tail/wing feathers; small golden irises; six physically distinct poses.',
   'source':'Original anatomy pose guides tools/render_deepwood_snowy_owl.py and native pigment/feather finishing tools/paint_deepwood_snowy_owl.py; morphology informed by two user-supplied snowy owl photos (not sampled or reused as pixels).','perched_contact':[48,93]}
  path.write_text(json.dumps(m,indent=2)+'\n')
if __name__=='__main__':main()
