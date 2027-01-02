"""Author an original modular post atlas in native muted Cygnus palette.
Matches the original checkpoint palette, with corrosion, chipped panels,
rivets, staggered slabs and seams drawn in fixed pixel units.
"""
from PIL import Image,ImageDraw,ImageFont
import numpy as np,random
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
out=ROOT/'assets/game/checkpoint_post/atlas.png'
N=120; atlas=Image.new('RGB',(512,512)); rng=random.Random(44367)
def ctrl(c,v):return tuple(max(0,min(255,int(a+v))) for a in c)
def tile(i,base,metal=False,seams=None,rust=0.35,shade=True):
 rng.seed(44367+i)
 im=Image.new('RGB',(N,N),base); d=ImageDraw.Draw(im)
 for y in range(0,N,3):
  for x in range(0,N,3):
   v=rng.choices([-14,-8,-4,0,3,6,10],[1,4,8,20,8,3,1])[0] - (y/N*8 if shade else 0)
   d.rectangle((x,y,x+2,y+2),fill=ctrl(base,v))
 # sparse overlapping chunky, muted paint abrasion patches (not fine white noise)
 for _ in range(65 if metal else 110):
  x,y=rng.randrange(N),rng.randrange(N); w,h=rng.randrange(1,9),rng.randrange(1,5)
  d.rectangle((x,y,x+w,y+h),fill=ctrl(base,rng.choice([-18,-11,-6,8,13])))
 if seams:
  for x in seams:
   d.line((x,0,x,N),fill=ctrl(base,-27),width=2)
   d.line((x+2,0,x+2,N),fill=ctrl(base,13),width=1)
 if metal:
  for _ in range(int(40*rust)):
   x,y=rng.randrange(3,N-3),rng.randrange(N)
   h=rng.randrange(3,26); c=rng.choice([(93,61,39),(76,54,40),(115,80,49),(47,40,30)])
   d.line((x,y,x,y+h),fill=c,width=rng.choice([1,1,2]))
   d.point((x+1,y),fill=(143,104,71))
  for x in [4,N-5]:
   for y in [5,58,N-6]:
    d.rectangle((x-1,y-1,x+1,y+1),fill=ctrl(base,-33))
    d.point((x,y-1),fill=ctrl(base,22))
 return im
def place(i,img):
 x=(i%4)*128;y=(i//4)*128
 # four pixel replicated gutters prevent atlas sampling bleeding.
 a=np.asarray(img)
 pad=np.pad(a,((4,4),(4,4),(0,0)),mode='edge')
 atlas.paste(Image.fromarray(pad),(x,y))
place(0,tile(0,(71,88,69),True,[29,58,88],.8))
place(1,tile(1,(127,121,107),True,[40,80],.7))
roof=tile(2,(87,82,70),False,shade=False)
d=ImageDraw.Draw(roof);rng.seed(186)
# Sample the original roof palette, not the original projected artwork.
# Unique staggered slabs with irregular joints and moss pockets, so the
# whole roof cannot read as an obvious repeating sprite crop.
palette=[(73,69,60),(91,84,72),(107,98,83),(83,79,68),(96,89,76)]
for row in range(6):
 y=row*20
 starts=([-13,12,38,65,94,123] if row%2 else [0,27,56,86,120])
 for x,X in zip(starts,starts[1:]):
  base=rng.choice(palette)
  x0=max(0,x+2);x1=min(119,X-2)
  d.rectangle((x0,y+2,x1,y+18),fill=base)
  d.line((x0,y+2,x1,y+2),fill=ctrl(base,20))
  d.line((x0,y+18,x1,y+18),fill=ctrl(base,-21))
  d.line((x0,y+2,x0,y+18),fill=ctrl(base,11))
  for _ in range(13):
   xx=rng.randint(x0,max(x0,x1)); yy=rng.randint(y+3,y+17)
   d.rectangle((xx,yy,min(x1,xx+rng.randrange(1,5)),min(y+17,yy+rng.randrange(0,3))),fill=ctrl(base,rng.choice([-14,-7,8,14])))
  if rng.random()<.52:
   xx=rng.randint(x0,max(x0,x1));yy=y+rng.randrange(2,16)
   d.line((xx,yy,min(x1,xx+4),yy+2,min(x1,xx+6),yy+5),fill=ctrl(base,-25))
# Moss is clumped along cracks, not evenly peppered on every roof tile.
for cx,cy,r in [(5,8,11),(107,24,10),(58,40,11),(18,98,10),(114,109,13),(42,61,5),(82,82,6),(77,7,7)]:
 for _ in range(r*7):
  dx=rng.randrange(-r,r+1);dy=rng.randrange(-r,r+1)
  if dx*dx+dy*dy>r*r:continue
  x,y=cx+dx,cy+dy
  if 0<=x<N and 0<=y<N:
   col=rng.choice([(57,67,34),(67,77,38),(78,84,44),(88,92,49),(100,101,58)])
   d.rectangle((x,y,min(N-1,x+rng.randrange(1,4)),min(N-1,y+rng.randrange(1,3))),fill=col)
place(2,roof)
place(3,tile(3,(71,73,69),True,[29,58,88],.45))
place(4,tile(4,(95,94,83),True,None,.7))
place(5,tile(5,(111,105,91),False,None,shade=True))
place(6,tile(6,(67,54,40),True,None,.8))
place(7,tile(7,(93,70,45),False,[30,60,90],shade=False))
door=tile(8,(68,82,70),True,None,.7); d=ImageDraw.Draw(door)
for inset in [6,9]:
 d.rectangle((inset,inset,N-1-inset,N-1-inset),outline=(43,53,44) if inset==6 else (105,112,91),width=2)
d.rectangle((85,72,106,75),fill=(151,142,117))
place(8,door)
sign=tile(9,(41,48,43),True,None,.15); d=ImageDraw.Draw(sign)
d.rectangle((5,12,114,108),outline=(142,141,115),width=1)
# Typeface miniature, nearest pixel scale; readable at close perspective.
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf',27)
d.text((60,25),'POST',font=font,anchor='mt',fill=(199,188,149))
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf',39)
d.text((60,54),'01',font=font,anchor='mt',fill=(199,188,149))
place(9,sign)
place(10,tile(10,(62,59,49),False,[30,60,90],shade=False))
vent=tile(11,(62,66,61),True,None,.45);d=ImageDraw.Draw(vent)
for y in range(13,111,12):d.rectangle((9,y,110,y+6),fill=(28,31,28));d.line((9,y+7,110,y+7),fill=(104,104,89),width=2)
place(11,vent)
place(12,tile(12,(129,106,65),False,None,shade=False))
place(13,tile(13,(110,104,88),True,[20,40,60,80,100],.5))
place(14,tile(14,(63,76,52),False,None))
place(15,tile(15,(147,139,111),False,None))
atlas.save(out,optimize=True)
print(out,atlas.size)
