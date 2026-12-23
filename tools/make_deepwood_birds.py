"""Hand-authored native-grid woodland bird silhouettes for Deepwood.

All poses use discrete painted pixel clusters and the deep charcoal / muted
copper, gray, cream and olive of the original Drifter/forest bird artwork.
Shapes are separately authored; no stock art, palette-swapped silhouettes,
photographic rendering, or soft antialiasing. 2x nearest-neighbor export.
0 relaxed perched, 1 inspect/peck, 2 alert/look, 3 hop, 4 upstroke, 5 downstroke.
"""
from pathlib import Path
from PIL import Image, ImageDraw
import json
OUT=Path(__file__).resolve().parents[1]/'assets/game/critters'
P={
 'ink':(27,26,37),'shadow':(43,43,49),'coal':(42,48,57),'black':(32,37,45),
 'bluegray':(57,67,78),'slate':(74,83,92),'ash':(91,99,105),'gray':(102,113,115),
 'cold':(136,148,147),'soft':(168,177,169),'cream':(194,198,181),'pale':(213,213,190),
 'graybrown':(118,112,94),'tan':(158,132,91),'gold':(179,142,71),'darkgold':(126,92,43),
 'redshadow':(99,55,53),'red':(151,66,59),'redlight':(185,87,68),
 'brown':(104,76,57),'olive':(92,104,64),'olive2':(112,121,70),
 'ochre':(154,133,62),'yellow':(183,158,76),'butter':(203,181,105),'beige':(176,161,126)
}
def col(k):return P[k]+(255,)
class Art:
 def __init__(self,w):self.w=w;self.im=Image.new('RGBA',(w,w));self.d=ImageDraw.Draw(self.im)
 def shape(self,p,k,outline='ink'):
  self.d.polygon(p,fill=col(k),outline=col(outline) if outline else None)
 def line(self,p,k,w=1):self.d.line(p,fill=col(k),width=w)
 def px(self,p,k):self.d.point(p,fill=col(k))
 def block(self,xy,k):self.d.rectangle(xy,fill=col(k))
 def feather(self,points,shade,light=None):
  self.line(points,shade)
  if light:self.px(points[0],light)

def owl(i):
 a=Art(36)
 def body(y=0,hop=False):
  # Broad rounded body, narrow tucked tail and powerful short talons.
  a.shape([(13,27+y),(15,32+y),(19,33+y),(23,31+y),(24,26+y)],'gray')
  a.shape([(12,16+y),(8,22+y),(8,27+y),(11,30+y),(16,32+y),(23,31+y),(27,27+y),(27,21+y),(23,15+y)],'cold')
  a.shape([(11,17+y),(9,22+y),(10,27+y),(14,29+y),(16,26+y),(15,19+y)],'gray')
  a.shape([(23,17+y),(26,22+y),(25,27+y),(22,29+y),(20,26+y),(21,19+y)],'gray')
  a.shape([(15,18+y),(21,18+y),(24,23+y),(24,27+y),(21,30+y),(16,30+y),(12,27+y),(12,23+y)],'cream',None)
  a.shape([(13,23+y),(14,27+y),(17,30+y),(21,29+y),(21,27+y),(16,27+y)],'soft',None)
  # Handplaced mottled bars on breast and wing coverts; gray, not black noise.
  for xx,yy,ll in [(11,21,2),(11,24,3),(13,27,2),(23,20,2),(23,23,2),(21,26,3)]:
   a.line([(xx,yy+y),(xx+ll,yy+y+1)],'gray')
  for xx,yy in [(16,22),(20,23),(15,25),(18,27),(22,27),(17,29)]:
   a.line([(xx,yy+y),(xx+1,yy+y+1)],'cold')
  if hop:
   a.line([(15,30+y),(14,32+y),(12,32+y)],'ink')
   a.line([(22,30+y),(24,31+y),(26,30+y)],'ink')
   a.px((14,31+y),'graybrown');a.px((24,31+y),'graybrown')
  else:
   for x in (14,22):
    a.line([(x,30+y),(x,33+y),(x-2,34+y),(x+2,34+y)],'ink')
    a.line([(x-1,33+y),(x+1,33+y)],'graybrown')
 def face(cx=18,cy=12,side=False):
  # White owl's unmistakable rounded facial disc with separate feather
  # ruff, two deep-set eyes and hooked dark beak. No horned ears.
  a.shape([(cx-7,cy-7),(cx-4,cy-9),(cx+3,cy-9),(cx+7,cy-6),(cx+9,cy-2),(cx+8,cy+3),(cx+5,cy+6),(cx,cy+7),(cx-5,cy+6),(cx-8,cy+3),(cx-9,cy-1)],'cold')
  a.shape([(cx-6,cy-6),(cx-2,cy-7),(cx+1,cy-5),(cx+4,cy-7),(cx+7,cy-5),(cx+7,cy+1),(cx+5,cy+4),(cx+1,cy+6),(cx-3,cy+5),(cx-7,cy+2)],'cream',None)
  a.shape([(cx-6,cy-5),(cx-3,cy-6),(cx-1,cy-4),(cx-1,cy+1),(cx-4,cy+3),(cx-6,cy+1)],'pale',None)
  a.shape([(cx+2,cy-4),(cx+5,cy-5),(cx+6,cy-2),(cx+5,cy+2),(cx+2,cy+3)],'soft',None)
  # Tiny dark pupils with warm dark-taupe eye ring, do not glow yellow.
  for x in (cx-3,cx+4):
   if side and x<cx:continue
   a.block((x-1,cy-2,x+1,cy),'graybrown');a.block((x-1,cy-2,x,cy),'ink')
   a.px((x,cy-2),'shadow');a.px((x-1,cy-2),'coal')
  a.shape([(cx-1,cy),(cx+2,cy),(cx+1,cy+3),(cx,cy+3)],'graybrown','shadow')
  a.px((cx,cy+1),'ink')
  for xx,yy in [(cx-6,cy-5),(cx-7,cy),(cx-4,cy+5),(cx+7,cy+2),(cx+2,cy-7)]:
   a.px((xx,yy),'gray')
 if i<4:
  y=-3 if i==3 else 0;body(y,i==3)
  face(19 if i==2 else 18,11+y+(2 if i==1 else 0),i==2)
 else:
  # Real wingbeat silhouettes: broad rounded barred remiges. Draw wings
  # behind the rounded head/torso, not a repeated ground pose that bobs.
  if i==4:
   a.shape([(12,18),(8,13),(3,5),(1,3),(2,10),(5,19),(8,24),(13,27),(18,26),(18,20)],'gray')
   a.shape([(23,18),(28,13),(32,5),(34,3),(34,11),(31,19),(28,24),(23,27),(18,26),(18,20)],'gray')
   a.shape([(3,7),(5,10),(9,17),(15,22),(13,24),(8,20),(5,15)],'soft',None)
   a.shape([(33,7),(31,10),(27,17),(21,22),(23,24),(28,20),(31,15)],'soft',None)
   for x,y in [(5,12),(6,16),(8,20),(11,22),(31,12),(30,16),(28,20),(25,22)]:a.line([(x,y),(x+(-1 if x<18 else 1),y+3)],'cold')
  else:
   a.shape([(13,19),(8,20),(2,24),(1,30),(3,32),(5,30),(7,31),(10,28),(15,27),(18,24)],'gray')
   a.shape([(23,19),(28,20),(34,24),(34,30),(33,32),(31,30),(29,31),(26,28),(21,27),(18,24)],'gray')
   a.shape([(4,25),(11,22),(14,22),(13,26),(7,28),(3,29)],'soft',None)
   a.shape([(32,25),(25,22),(22,22),(23,26),(29,28),(33,29)],'soft',None)
   for x,y in [(4,27),(7,26),(10,25),(13,24),(32,27),(29,26),(26,25),(23,24)]:a.line([(x,y),(x+(-1 if x<18 else 1),y+2)],'cold')
  a.shape([(15,24),(13,29),(15,31),(18,30),(21,31),(23,29),(21,24)],'gray')
  a.shape([(13,16),(11,22),(13,26),(18,28),(22,26),(25,22),(23,16)],'soft')
  a.shape([(14,21),(17,20),(21,21),(22,25),(18,26),(14,25)],'cream',None)
  face(18,14)
 return a.im

def raven(i):
 a=Art(36)
 def head(cx,cy,peck=False):
  cx=min(cx,24)
  # Large shaggy throat and wedge beak; black slate, not silhouette black.
  a.shape([(cx-5,cy+3),(cx-4,cy-3),(cx,cy-5),(cx+4,cy-4),(cx+5,cy-1),(cx+4,cy+3),(cx+2,cy+5),(cx-2,cy+6)],'coal')
  a.shape([(cx-3,cy-3),(cx,cy-4),(cx+3,cy-3),(cx+4,cy-1),(cx+1,cy),(cx-2,cy)],'slate',None)
  a.shape([(cx+3,cy-2),(cx+9,cy-1),(cx+10,cy+1),(cx+5,cy+2),(cx+3,cy+1)],'bluegray')
  a.line([(cx+5,cy-1),(cx+8,cy),(cx+9,cy+1)],'ash')
  a.px((cx+3,cy-1),'ink');a.px((cx+2,cy-1),'ash')
  a.line([(cx-2,cy+1),(cx-2,cy+4),(cx,cy+5)],'black')
 if i<4:
  y=-3 if i==3 else 0
  # Wedge-shaped tail, elongated wing, shaggy throat, sturdy black feet.
  a.shape([(13,23+y),(6,25+y),(1,29+y),(3,31+y),(8,29+y),(15,27+y)],'black')
  a.shape([(11,19+y),(17,15+y),(23,15+y),(27,18+y),(27,23+y),(22,27+y),(12,28+y),(8,25+y)],'coal')
  a.shape([(11,19+y),(17,17+y),(23,19+y),(21,23+y),(16,25+y),(10,25+y),(9,23+y)],'bluegray',None)
  a.shape([(12,20+y),(19,20+y),(21,21+y),(18,23+y),(14,24+y),(11,24+y)],'slate',None)
  for x,yy in [(12,21),(14,22),(16,22),(18,21),(10,24),(8,27)]:
   a.feather([(x,yy+y),(x-3,yy+2+y)],'coal','ash' if x in (14,18) else None)
  if i==1:head(24,21+y,True)
  elif i==2:head(25,12+y)
  else:head(24,15+y)
  if i==3:
   a.line([(16,27+y),(15,30+y),(13,30+y)],'ink');a.line([(21,27+y),(23,29+y),(25,29+y)],'ink')
  else:
   for x in (16,22):
    a.line([(x,27+y),(x+1,32+y),(x+4,33+y)],'ink')
    a.px((x+1,31+y),'ash')
 else:
  # Black corvid flight: long fingered primaries and long wedge tail.
  a.shape([(14,22),(7,22),(1,25),(3,27),(8,26),(16,25)],'black')
  if i==4:
   a.shape([(16,18),(12,11),(6,2),(4,1),(5,8),(7,6),(8,12),(11,11),(11,16),(14,16),(18,22)],'coal')
   a.shape([(18,18),(20,8),(25,1),(27,3),(26,8),(29,5),(28,12),(31,10),(29,16),(23,21)],'bluegray')
   for x,y in [(7,7),(9,11),(11,14),(23,7),(25,10),(27,13)]:a.line([(x,y),(x-1,y+3)],'slate')
  else:
   a.shape([(16,20),(8,21),(1,28),(2,31),(5,30),(5,33),(8,31),(10,32),(14,28),(20,25)],'coal')
   a.shape([(19,20),(25,21),(34,27),(34,30),(32,30),(31,33),(28,31),(25,31),(23,27)],'bluegray')
   for x,y in [(5,28),(8,27),(11,26),(29,27),(26,26),(23,25)]:a.line([(x,y),(x-1,y+2)],'slate')
  a.shape([(12,19),(18,16),(24,17),(27,20),(24,24),(15,25),(10,23)],'coal')
  a.shape([(14,19),(20,18),(24,20),(21,22),(16,23)],'slate',None)
  head(25,17)
 return a.im

def woodpecker(i):
 a=Art(30)
 def head(cx,cy,red=True):
  cx=min(cx,20)
  a.shape([(cx-5,cy+3),(cx-5,cy-2),(cx-2,cy-5),(cx+2,cy-4),(cx+4,cy-1),(cx+3,cy+3),(cx-1,cy+5)],'coal')
  a.shape([(cx-4,cy-2),(cx-2,cy-4),(cx+2,cy-3),(cx+2,cy-1),(cx-1,cy)],'red',None)
  a.px((cx-1,cy-4),'redlight')
  a.shape([(cx-2,cy),(cx+1,cy-1),(cx+2,cy+1),(cx,cy+3),(cx-3,cy+3)],'cream',None)
  a.shape([(cx+3,cy-1),(cx+9,cy),(cx+3,cy+1)],'slate')
  a.px((cx+1,cy-1),'ink')
 if i<4:
  y=-3 if i==3 else 0
  # Upright trunk-clinging silhouette with stiff tapered tail and grasping feet.
  a.shape([(12,20+y),(9,26+y),(10,29+y),(14,26+y),(17,21+y)],'black')
  a.shape([(12,12+y),(17,11+y),(21,15+y),(20,20+y),(17,24+y),(11,23+y),(9,19+y),(10,15+y)],'coal')
  a.shape([(17,14+y),(20,17+y),(18,21+y),(15,22+y),(14,18+y)],'cream',None)
  a.shape([(11,15+y),(15,13+y),(16,16+y),(14,20+y),(11,21+y),(10,18+y)],'bluegray',None)
  for x,yy in [(11,15),(13,16),(11,18),(13,19)]:a.block((x,yy+y,x+1,yy+y),'cold')
  a.shape([(13,22+y),(16,21+y),(16,23+y),(13,24+y)],'redshadow',None)
  if i==1:head(18,16+y)
  elif i==2:head(18,8+y)
  else:head(18,11+y)
  if i==3:a.line([(15,23+y),(13,25+y),(12,24+y)],'ink')
  else:
   a.line([(17,21+y),(18,24+y),(20,24+y),(21,23+y)],'ink')
   a.line([(13,24+y),(14,27+y),(17,27+y)],'graybrown')
 else:
  a.shape([(11,18),(6,20),(2,22),(4,24),(12,23),(16,22)],'black')
  if i==4:
   a.shape([(15,16),(10,9),(6,1),(4,2),(6,11),(9,15),(13,21),(19,20)],'coal')
   a.shape([(18,15),(21,6),(25,1),(27,3),(25,9),(24,15),(21,20)],'bluegray')
   for x,y in [(7,7),(9,10),(11,13),(24,6),(23,9),(21,12)]:a.line([(x,y),(x+1,y+1)],'cream')
  else:
   a.shape([(15,18),(9,22),(4,27),(5,29),(9,28),(13,25),(19,22)],'coal')
   a.shape([(18,18),(24,22),(28,27),(29,25),(26,22),(22,19)],'bluegray')
   for x,y in [(7,26),(10,24),(13,22),(25,25),(23,23),(21,21)]:a.line([(x,y),(x+1,y+1)],'cold')
  a.shape([(11,15),(16,13),(21,15),(23,18),(20,22),(13,23),(10,20)],'coal')
  a.shape([(15,17),(20,17),(21,20),(17,22),(14,21)],'cream',None)
  a.px((13,21),'redshadow');head(21,14)
 return a.im

def finch(i):
 a=Art(30)
 def head(cx,cy):
  a.shape([(cx-4,cy-2),(cx-1,cy-4),(cx+3,cy-3),(cx+4,cy),(cx+2,cy+3),(cx-2,cy+2)],'coal')
  a.shape([(cx-1,cy-2),(cx+2,cy-2),(cx+3,cy),(cx+1,cy+2),(cx-1,cy+1)],'yellow',None)
  a.shape([(cx+3,cy-1),(cx+7,cy),(cx+3,cy+2)],'beige')
  a.px((cx+2,cy-1),'ink')
 if i<4:
  y=-3 if i==3 else 0
  a.shape([(11,19+y),(5,20+y),(3,23+y),(5,24+y),(11,22+y)],'coal')
  a.shape([(10,17+y),(15,14+y),(21,15+y),(24,19+y),(22,23+y),(17,25+y),(11,24+y),(8,21+y)],'olive')
  a.shape([(17,16+y),(21,16+y),(23,19+y),(21,22+y),(17,24+y),(14,23+y)],'yellow',None)
  a.shape([(12,17+y),(17,16+y),(19,18+y),(16,21+y),(11,22+y),(10,20+y)],'coal',None)
  a.line([(12,18+y),(17,18+y)],'butter')
  a.line([(11,21+y),(15,20+y)],'ochre')
  if i==1:head(22,20+y)
  elif i==2:head(22,13+y)
  else:head(22,16+y)
  if i==3:a.line([(16,24+y),(15,26+y),(13,26+y)],'ink')
  else:
   for x in (15,20):
    a.line([(x,24+y),(x,27+y),(x+3,28+y)],'graybrown')
 else:
  a.shape([(11,19),(5,20),(3,22),(6,23),(13,22)],'coal')
  if i==4:
   a.shape([(13,16),(9,10),(5,3),(3,2),(4,9),(6,12),(10,16),(15,20)],'coal')
   a.shape([(18,16),(20,9),(23,3),(26,3),(25,10),(23,15),(21,19)],'bluegray')
   a.line([(5,7),(8,10),(10,13)],'ochre');a.line([(24,7),(22,10),(20,14)],'yellow')
  else:
   a.shape([(14,18),(9,21),(4,27),(5,29),(9,28),(12,25),(18,21)],'coal')
   a.shape([(18,18),(23,21),(27,27),(29,27),(26,23),(22,19)],'bluegray')
   a.line([(7,26),(10,23),(13,21)],'yellow');a.line([(26,25),(24,22),(21,20)],'ochre')
  a.shape([(11,16),(16,14),(22,16),(24,19),(21,22),(16,23),(11,22),(9,19)],'olive')
  a.shape([(16,16),(21,16),(23,19),(20,21),(16,22)],'yellow',None);head(22,16)
 return a.im

def main():
 # Real snowy owl is built only by render_deepwood_snowy_owl.py then
 # paint_deepwood_snowy_owl.py. Never overwrite the approved 96px art
 # with the old rejected 36px-grid cartoon silhouette.
  # Raven likewise uses the dedicated anatomical pose/paint pipeline.
 birds={'bird_woodpecker':(30,woodpecker,'trunk-clinging black/white woodpecker, red crown and stiff tail'),
        'bird_goldfinch':(30,finch,'small olive-gold finch, cap and wing bars')}
 for name,(grid,fn,_) in birds.items():
  w=grid*2;sheet=Image.new('RGBA',(w*6,w))
  for i in range(6):
   im=fn(i)
   # Whole-pixel protective gutter around each animated frame; no alpha
   # edge bleeding across adjacent cells, and running/hop lifts preserved.
   l,t,r,b=im.getbbox()
   dx=max(0,1-l)-max(0,r-(grid-1));dy=max(0,1-t)-max(0,b-(grid-1))
   if dx or dy:
    padded=Image.new('RGBA',(grid,grid));padded.paste(im,(dx,dy));im=padded
   im=im.resize((w,w),Image.Resampling.NEAREST);sheet.paste(im,(i*w,0))
  sheet.save(OUT/(name+'.png'),optimize=True)
 manifest=OUT/'deepwood_new_birds_manifest.json';m=json.loads(manifest.read_text()) if manifest.exists() else {}
 owl_meta=m.get('new_bird_species',{}).get('assets',{}).get('bird_white_owl')
 raven_meta=m.get('new_bird_species',{}).get('assets',{}).get('bird_raven')
 m['new_bird_species']={'source':'Original hand-authored silhouette, pose and discrete pixel clusters in tools/make_deepwood_birds.py, native Drifter/forest bird palette references; no external assets.',
  'frames':6,'pose_order':['idle/perch','inspect/peck','alert/gaze','hop','upstroke','downstroke'],
  'assets':{name:{'size':[grid*12,grid*2],'cell':[grid*2,grid*2],'authored_grid':[grid,grid],'description':desc} for name,(grid,fn,desc) in birds.items()}}
 if owl_meta:m['new_bird_species']['assets']['bird_white_owl']=owl_meta
 if raven_meta:m['new_bird_species']['assets']['bird_raven']=raven_meta
 manifest.write_text(json.dumps(m,indent=2)+'\n')
 shared=OUT/'deepwood_wildlife_manifest.json';allm=json.loads(shared.read_text());allm.update(m);shared.write_text(json.dumps(allm,indent=2)+'\n')
if __name__=='__main__':main()
