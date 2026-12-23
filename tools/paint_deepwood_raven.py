"""Final reference-guided 96px raven sprites; original pose anatomy plus
native charcoal/blue-gray pigment clusters and layered feather strokes.
The dark eye, heavy bill and open calling pose are small real features,
not bright cartoon graphics. No external image pixels sampled.
"""
from pathlib import Path
from PIL import Image,ImageDraw
import numpy as np,json,sys
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'assets/game/critters';GUIDE=Path(sys.argv[1] if len(sys.argv)>1 else '/tmp/deepwood-raven')
D=96;N=6
P=np.array([(22,23,31),(27,26,37),(34,37,47),(43,47,58),(53,58,70),
 (65,71,83),(78,85,98),(93,99,112),(108,113,124),(54,55,62),
 (68,69,76),(91,92,100),(16,18,23),(135,138,143),(38,34,39)],np.uint8)
def card(m):
 c=np.zeros(m.shape,np.uint8);c[1:]+=m[:-1];c[:-1]+=m[1:];c[:,1:]+=m[:,:-1];c[:,:-1]+=m[:,1:];return c
def groups(l,m):
 v=(l*m).reshape(D//2,2,D//2,2).sum((1,3));n=m.reshape(D//2,2,D//2,2).sum((1,3))
 return np.repeat(np.repeat(v/np.maximum(n,1),2,0),2,1)
def paint(raw,meta,pose):
 a=np.asarray(raw.convert('RGBA'));RGB=a[:,:,:3].astype(float);alpha=a[:,:,3];Y,X=np.mgrid[:D,:D]
 mask=(alpha>=104)|((alpha>=69)&(Y>75))
 mask&=(card(mask)>0)|(alpha>228)
 inside=mask&(card(mask)==4);l=RGB@np.array([.299,.587,.114])
 lum=np.where(inside,l*.48+groups(l,mask)*.52,l)
 idx=np.clip(np.digitize(lum,[19,28,38,48,59,70,84,105]),0,8)
 hx,hy=meta['head']
 if pose<4:
  # Hand-laid long feather contours, overlapped shoulder coverts, and
  # narrow warm-black throat hackles. These are distinct native pixel
  # groups aligned to the actual feather geometry rather than uniform noise.
  # Mark coordinates follow the real shoulder/wing slope relative to head.
  patch=[
   (1,[(-22,4),(-17,3),(-13,4),(-16,8),(-21,9),(-24,8)]),
   (-1,[(-25,9),(-20,6),(-16,7),(-18,11),(-23,13)]),
   (1,[(-25,11),(-20,10),(-17,11),(-21,14),(-25,15),(-29,15)]),
   (-1,[(-29,15),(-25,13),(-20,13),(-22,16),(-28,20)]),
   (1,[(-32,17),(-26,14),(-23,14),(-26,18),(-33,23)]),
   (-1,[(-33,23),(-27,18),(-24,18),(-31,23),(-39,28)]),
   (1,[(-31,21),(-26,19),(-25,21),(-33,27),(-39,29)]),
   (1,[(-18,8),(-13,6),(-11,8),(-13,11),(-17,12)]),
   (-1,[(-20,16),(-15,12),(-12,13),(-16,17),(-20,18)]),
   (1,[(-14,11),(-9,10),(-8,11),(-12,14),(-15,15)]),
   (-1,[(-23,24),(-18,20),(-14,19),(-16,23),(-20,26)]),
   (1,[(-16,19),(-11,18),(-9,20),(-13,23),(-16,22)]),
   (-1,[(-12,25),(-7,23),(-4,24),(-7,28),(-12,29)]),
   (1,[(-5,9),(-2,8),(0,10),(-3,15),(-5,15)]),
   (-1,[(-2,12),(0,12),(1,15),(-1,20),(-3,19)]),
  ]
  for delta,p in patch:
   m=Image.new('1',(D,D));d=ImageDraw.Draw(m);d.polygon([(round(hx+x),round(hy+y)) for x,y in p],fill=1)
   q=np.asarray(m,dtype=bool)&inside
   idx[q]=np.clip(idx[q]+delta,1,8)
  # Few deliberate linear highlights on the overlapping remiges, no
  # fake glossy stripes. Real raven coverts have a subtle blue-gray sheen.
  strokes=[([(-19,9),(-22,11),(-24,12)],1),
   ([(-21,14),(-26,17),(-30,20)],1),
   ([(-25,19),(-30,23),(-37,27)],1),
   ([(-29,22),(-34,26),(-41,30)],1),
   ([(-15,11),(-18,14),(-21,15)],1),
   ([(-11,8),(-14,11),(-17,11)],1),
   ([(0,8),(-1,12),(-3,15)],1),
   ([(-3,9),(-4,14),(-6,17)],1),
   ([(-5,8),(-7,12),(-8,15)],1)]
  for points,delta in strokes:
   m=Image.new('1',(D,D));dr=ImageDraw.Draw(m);dr.line([(round(hx+x),round(hy+y)) for x,y in points],fill=1,width=1)
   q=np.asarray(m,dtype=bool)&inside;idx[q]=np.clip(idx[q]+delta,1,7)
 else:
  # Follow the model's distinct primary/secondary fingers. A few broad
  # connected pigment groupings emphasise wing texture, without outlining
  # individual teeth in bright paint.
  wave=np.cos(X*.25-Y*.38)*np.sin(X*.19+Y*.25)
  q=inside&(wave>.79);idx[q]=np.clip(idx[q]+1,1,8)
  q=inside&(wave<-.72);idx[q]=np.clip(idx[q]-1,1,8)
 # Real black feather edge; at 96px scale one slightly shaded inner edge,
 # no inflated rigid contour around the whole animal.
 edge=mask&~inside;idx[edge]=np.maximum(0,idx[edge]-1)
 # Heavy bill has a neutral charcoal ridge rather than blue plumage.
 bx,by=meta['beak'];beakzone=mask&(X>hx+6)&(Y>hy-10)&(Y<hy+(17 if pose==2 else 9))
 idx[beakzone]=9
 idx[beakzone&(l<38)]=1;idx[beakzone&(l>65)]=10;idx[beakzone&(l>89)]=11
 # Bare dark legs/toes.
 idx[mask&(Y>=89)&(X>hx-25)&(l<63)]=2
 out=np.zeros((D,D,4),np.uint8);out[mask,:3]=P[idx[mask]];out[mask,3]=255
 im=Image.fromarray(out,'RGBA');d=ImageDraw.Draw(im)
 def px(x,y,k):
  if 0<=x<D and 0<=y<D and mask[y,x]:d.point((x,y),fill=tuple(P[k])+(255,))
 for eye in meta['eyes']:
  x,y=round(eye[0]),round(eye[1])
  for dx,dy in [(-1,0),(0,-1),(1,0),(0,1)]:px(x+dx,y+dy,1)
  px(x,y,12);px(x-1,y-1,13) # real tiny catchlight, not white eyeball
 px(round(bx)-1,round(by),10)
 if pose==2 and 'gape' in meta:
  gx,gy=map(round,meta['gape'])
  # Dark mouth hinge only. Never fill the true opening silhouette.
  px(gx,gy,14)
 return im
def main():
 raw=Image.open(GUIDE/'raven_poseguide.png').convert('RGBA');meta=json.loads((GUIDE/'raven_landmarks.json').read_text())
 assert raw.size==(D*N,D) and len(meta)==N
 frames=[paint(raw.crop((i*D,0,(i+1)*D,D)),meta[i],i) for i in range(N)]
 for i,im in enumerate(frames):
  a=np.asarray(im);yy,xx=np.where(a[:,:,3]>0);l,t,r,b=im.getbbox()
  if i<3:
   low=yy.max();cx=float(xx[yy>=low-2].mean());dx=round(48-cx);dy=93-low
  elif i==3:
   low=yy.max();cx=float(xx[yy>=low-2].mean());dx=round(48-cx);dy=0
  else:
   dx=max(0,2-l)-max(0,r-94);dy=max(0,2-t)-max(0,b-94)
  shifted=Image.new('RGBA',(D,D));shifted.paste(im,(dx,dy));frames[i]=shifted
 res=Image.new('RGBA',raw.size)
 for i,im in enumerate(frames):res.paste(im,(i*D,0))
 res.save(OUT/'bird_raven.png',optimize=True)
 for path in [OUT/'deepwood_wildlife_manifest.json',OUT/'deepwood_new_birds_manifest.json']:
  m=json.loads(path.read_text());assets=m.setdefault('new_bird_species',{}).setdefault('assets',{})
  assets['bird_raven']={'size':[576,96],'cell':[96,96],'authored_grid':[96,96],
    'description':'Reference-guided raven: sloping powerful charcoal shoulders, long wedge tail, layered wing feathers, heavy recurved bill, shaggy throat; 6 poses including genuinely open calling bill (frame 2).',
    'source':'Original raven anatomy guides tools/render_deepwood_raven.py; native pigment and feather finishing tools/paint_deepwood_raven.py. Morphology informed by two user-supplied real raven studies; no sampled photo pixels.','perched_contact':[48,93],'calling_frame':2}
  path.write_text(json.dumps(m,indent=2)+'\n')
if __name__=='__main__':main()
