"""Original blue-and-gold macaw, hand-shaped and painted at the 96px game grid.
Six transparent cells: perched, blink, look toward us, hop, upstroke/downstroke.
No photographs are incorporated in artwork. User reference photographs guide
curved bill, bare striped facial skin, body posture and plumage distribution.
"""
from PIL import Image, ImageDraw
from pathlib import Path
import numpy as np, json, math
D=96
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'assets/game/critters'
palette={
 'blue':[(14,35,43),(21,48,62),(28,66,83),(33,81,98),(42,99,119),(54,120,139),(77,144,153)],
 'green':[(27,46,34),(36,62,40),(49,80,45),(67,101,51),(84,116,56),(111,137,68),(133,149,87)],
 'gold':[(71,52,29),(100,72,31),(130,94,35),(160,119,42),(185,143,48),(209,165,62),(223,184,86)],
 'skin':[(50,53,49),(78,86,83),(110,119,113),(143,151,142),(172,178,164),(196,199,184),(217,217,202)],
 'black':[(19,22,24),(28,33,36),(39,45,49),(51,57,61),(66,74,78),(86,94,95),(110,116,112)],
}
Y,X=np.mgrid[:D,:D]
class Canvas:
 def __init__(self): self.im=Image.new('RGBA',(D,D))
 def patch(self,poly,kind,level=3,grad=(.02,-.02),seed=0,edge=True):
  m=Image.new('1',(D,D));ImageDraw.Draw(m).polygon([(round(x),round(y)) for x,y in poly],fill=1)
  mask=np.asarray(m,dtype=bool);ys,xs=np.where(mask)
  if not len(xs):return
  cx,cy=xs.mean(),ys.mean()
  v=level+(X-cx)*grad[0]+(Y-cy)*grad[1]
  v+=.26*np.cos((X+seed)*.45+(Y-seed)*.73)+.24*np.sin(X*.82-Y*.63+seed)
  nbr=np.zeros((D,D),np.uint8);nbr[1:]+=mask[:-1];nbr[:-1]+=mask[1:];nbr[:,1:]+=mask[:,:-1];nbr[:,:-1]+=mask[:,1:]
  if edge:v-=.7*(nbr<4)
  i=np.clip(np.floor(v+.5).astype(int),0,6)
  a=np.zeros((D,D,4),np.uint8);a[mask,:3]=np.array(palette[kind])[i[mask]];a[mask,3]=255
  self.im.alpha_composite(Image.fromarray(a))
 def line(self,coords,kind,i,width=1):ImageDraw.Draw(self.im).line(coords,fill=palette[kind][i]+(255,),width=width)
 def dot(self,x,y,kind,i):ImageDraw.Draw(self.im).point((x,y),fill=palette[kind][i]+(255,))
 def feather(self,a,b,width,kind,level,seed=0):
  x,y=a;ex,ey=b;dx,dy=ex-x,ey-y;l=math.hypot(dx,dy);nx=-dy/l*width;ny=dx/l*width
  self.patch([(x-nx,y-ny),(x+dx*.3-nx,y+dy*.3-ny),(ex-nx*.25-dx*.06,ey-ny*.25-dy*.06),(ex,ey),(ex+nx*.45-dx*.1,ey+ny*.45-dy*.1),(x+dx*.35+nx,y+dy*.35+ny),(x+nx,y+ny)],kind,level,(.01,-.025),seed)
  self.line([(round(x+dx*.27),round(y+dy*.27)),(round(x+dx*.75),round(y+dy*.75))],kind,min(5,round(level+1)))
def feet(c,x,y):
 for xx,yy in [(x-3,y-2),(x+3,y)]:
  c.line([(xx+2,yy-10),(xx,yy-4),(xx+3,yy-2),(xx+6,yy-2)],'black',3,2)
  c.line([(xx,yy-4),(xx-4,yy-2),(xx-5,yy)],'black',2)
  c.line([(xx+2,yy-3),(xx+5,yy),(xx+7,yy)],'black',3)
  c.dot(xx+7,yy,'black',1)
def head(c,hx,hy,turn=0,blink=False):
 # Draw head proportionally on a temporary layer and scale to the body.
 dest=c;c=Canvas()
 # The macaw's forehead slopes toward the massive high hook; cheek patch is
 # exposed wrinkled pale skin with rows of black pinfeathers.
 def p(poly,k,v,g=(.025,-.05),s=0):c.patch([(hx+x,hy+y) for x,y in poly],k,v,g,s)
 p([(-14,8),(-16,-4),(-14,-12),(-8,-17),(0,-18),(8,-16),(13,-10),(16,-2),(13,8),(7,16),(-6,16),(-13,12)],'blue',4.3)
 p([(-14,-6),(-11,-13),(-6,-16),(2,-17),(9,-14),(13,-9),(14,-4),(7,-7),(1,-9),(-7,-9)],'green',4.2)
 p([(-7,-6),(-1,-11),(6,-11),(12,-8),(15,-3),(15,3),(10,7),(1,8),(-7,4),(-9,-1)],'skin',5.4)
 p([(-8,5),(-1,10),(8,10),(12,6),(10,12),(6,16),(-4,17),(-10,13)],'black',2.3)
 # Volumetric upper mandible, arced tip closing around lower mandible.
 if turn:
  bill=[(9,-7),(15,-7),(20,-3),(21,3),(19,8),(16,10),(16,4),(11,2),(8,0)]
 else: bill=[(10,-8),(17,-8),(22,-4),(24,1),(24,7),(20,12),(18,13),(19,7),(15,4),(11,3),(8,-1)]
 p([(9,3),(15,3),(19,7),(16,11),(12,12),(7,9)],'black',2.6)
 p(bill,'black',3.6,(-.07,-.05))
 p([(12,-6),(17,-6),(21,-3),(22,1),(18,-1),(14,-2)],'black',5.1)
 c.line([(hx+12,hy+2),(hx+18,hy+5),(hx+19,hy+8)],'black',0)
 # bare cheek streaks around the eye, not cartoon mask.
 for row in [[(-6,-4),(-3,-6),(0,-6)],[(-6,-1),(-4,-2),(-2,-2)],[(-5,2),(-2,1),(0,2)],[(-2,5),(1,4),(5,5)]]:
  c.line([(hx+x,hy+y) for x,y in row],'black',2)
 ex=hx+(5 if turn else 6);ey=hy-5
 c.line([(ex-1,ey),(ex+2,ey)],'black',0)
 if not blink:
  c.dot(ex,ey,'skin',5);c.dot(ex+1,ey,'black',0);c.dot(ex,ey-1,'black',2);c.dot(ex+1,ey+1,'black',1)
 box=c.im.getbbox(); layer=c.im.crop(box); w,h=layer.size; layer=layer.resize((round(w*.84),round(h*.89)),Image.Resampling.NEAREST); dest.im.alpha_composite(layer,(round(hx+(box[0]-hx)*.84),round(hy+(box[1]-hy)*.89)))
 if not blink:
  ex=hx+round((5 if turn else 6)*.84);ey=hy-4
  # Round pale macaw iris separates visually from nearby facial pinfeathers.
  for dx,dy in [(0,-2),(-1,-1),(0,-1),(1,-1),(-2,0),(-1,0),(0,0),(1,0),(2,0),(-1,1),(0,1),(1,1),(0,2)]:
   dest.dot(ex+dx,ey+dy,'skin',3 if abs(dx)+abs(dy)==2 else 6)
  dest.dot(ex,ey,'black',0)
  dest.dot(ex-1,ey,'black',1)
  dest.dot(ex,ey-1,'skin',6)
def perch(n):
 c=Canvas()
 dy=-6 if n==3 else 0; dx=0
 def p(poly,k,v,g=(.025,-.045),s=0):c.patch([(x+dx,y+dy) for x,y in poly],k,v,g,s)
 def f(a,b,w,k,v,seed):c.feather((a[0]+dx,a[1]+dy),(b[0]+dx,b[1]+dy),w,k,v,seed)
 # Long tapered layered rectrices: central longest, edge feather tips unequal
 for j in range(5):
  f((36+j*2,61+j), (4+j*3,91-j*2),2.8,'blue',2.8+(j%3)*.55,j)
 p([(34,35),(47,28),(57,34),(63,43),(62,58),(57,70),(53,78),(45,81),(37,77),(31,68),(29,57),(29,45)],'gold',4.2)
 p([(34,35),(44,33),(50,38),(48,51),(45,60),(39,72),(32,73),(27,67),(26,57),(26,47)],'blue',3.4)
 # Folded flight feathers, overlapping tapered primary layers.
 for j in range(6):
  f((29+j*3,45+j*1.1),(21+j*3,70+j*.7),2.7,'blue',2.5+(j%2)*.6,j)
 for j in range(6):
  f((30+j*3,40+j*1.7),(25+j*2.7,61+j*.8),2.8,'blue',4.0+(j%3)*.40,j+10)
 for j in range(4):
  f((34+j*3,34+j*.5),(30+j*4,49+j*.7),3.1,'blue',4.6+(j%2)*.35,j+30)
 # Throat and breast highlights grouped, rather than airbrushed gradients.
 for shape,v in [([(51,43),(59,44),(60,50),(56,53),(51,51)],5), ([(49,52),(55,55),(59,53),(58,60),(53,61)],5.4), ([(46,63),(53,64),(56,62),(54,69),(50,71)],4.6), ([(46,72),(51,73),(49,77),(44,76)],3.8)]:
  p(shape,'gold',v,(-.02,-.02))
 # Gray thigh and toes gripping a bough at baseline y93.
 p([(43,75),(52,75),(53,83),(48,87),(43,85),(42,80)],'gold',2.8)
 feet(c,45,93+dy)
 head(c,53+(1 if n==2 else 0),29+dy+(2 if n==1 else 0),turn=(n==2),blink=(n==1))
 return c.im
def flight(n):
 c=Canvas();up=n==4
 # Long tail counterbalances the large, elongated body in flight.
 for j in range(6):c.feather((31+j*2,55-j),(4+j*2,76-j*3),2.5,'blue',2.7+j*.22,j)
 # far wing is foreshortened and has a distinctive fanned feathered edge.
 for j in range(6):
  a=(43+j*1.3,47-j*.6);b=(19+j*3, (15+j*2 if up else 80-j*2))
  c.feather(a,b,3.3,'blue' if up else 'gold',2.3+(j%3)*.4,j)
 c.patch([(25,48),(39,36),(54,33),(65,35),(74,42),(72,53),(62,61),(45,65),(32,64),(23,58)],'gold',4.4,(.015,-.07))
 c.patch([(25,48),(37,38),(49,35),(62,34),(57,43),(46,51),(35,57),(26,59)],'blue',4.5)
 # Near wing's broad wrist and elbow with proper staggered flight-feather fan.
 if up:
  for j in range(8):c.feather((43+j*.8,32+j*.9),(7+j*4,7+j*2.5+(j%2)*1.0),2.4,'blue',3.0+(j%3)*.35,j)
  c.patch([(43,48),(28,34),(22,19),(34,16),(43,24),(52,37),(51,44)],'blue',4.1)
  for j in range(6):c.feather((41+j*1.1,38+j*.8),(26+j*2.8,20+j*1.9),3.1,'blue',4.4+(j%2)*.4,j)
 else:
  for j in range(8):c.feather((40+j*2,55-j*.4),(9+j*4,92-j*2.5-(j%2)*1.0),2.4,'blue',2.7+(j%2)*.4,j)
  c.patch([(54,44),(49,61),(37,74),(22,83),(23,69),(35,52),(43,45)],'gold',3.9)
  for j in range(6):c.feather((45+j*.9,47+j*.6),(26+j*3,72-j*1.2),3.0,'gold',4.5+(j%3)*.25,j)
 # Small feet tucked in.
 c.line([(47,62),(49,66),(54,65)],'black',3,2)
 head(c,67,39,turn=True)
 return c.im
def main():
 frames=[perch(i) if i<4 else flight(i) for i in range(6)]
 sheet=Image.new('RGBA',(576,96))
 for i,im in enumerate(frames):
  box=im.getbbox();assert min(box[0],box[1],96-box[2],96-box[3])>=2, (i,box)
  sheet.paste(im,(96*i,0))
 sheet.save(OUT/'bird_macaw.png',optimize=True)
 meta={'asset':'bird_macaw.png','size':[576,96],'cell':[96,96],'perched_contact':[48,93],'frames':['perch','blink','look','hop','upstroke','downstroke'],'source':'Anatomical original pixel painting at native 96px grid from two owner-supplied blue-and-gold macaw references. tools/paint_deepwood_macaw.py. No source photographic pixels embedded.'}
 (OUT/'deepwood_macaw_manifest.json').write_text(json.dumps(meta,indent=2)+'\n')
if __name__=='__main__':main()
