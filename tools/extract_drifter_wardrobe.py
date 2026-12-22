#!/usr/bin/env python3
"""Extract registered pixel layers from the original painted Drifter atlases.
The masks are visible-surface segmentation, not reconstructed anatomical art.
Run from the repo root; requires Pillow. Original atlases are never modified.
"""
from pathlib import Path
from PIL import Image
from collections import deque
import json, math

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'assets/game/drifter_wardrobe'
ATLAS={
 'idle':('assets/game/player_idle.png',6,8),
 'walk':('assets/game/player.png',8,8),
 'run':('assets/game/player_run.png',8,8),
 'swing':('assets/game/player_swing.png',6,8),
 'roll':('assets/drifter_player_complete_animations_8d/drifter_player_roll_8d.png',8,8),
 'climb':('assets/game/player_climb.png',8,2),
}
SLOTS=['transparent','skin','hair','detail','jacket','scarf','trousers','boots','backpack']
def mean(points, fallback):
 return tuple(sum(p[i] for p in points)/len(points) for i in (0,1)) if points else fallback

def classify(cell, animation, facing):
 w,h=cell.size; p=cell.load()
 # Hair's dark, near-neutral region is connected even on the upside-down roll poses.
 eligible={(x,y) for y in range(h) for x in range(w) if (lambda q:q[3]>=128 and 13<=max(q[:3])<=75 and max(q[:3])-min(q[:3])<=13 and q[2]>=q[0]-4)(p[x,y])}
 components=[]
 while eligible:
  start=eligible.pop(); group=[start]; q=deque([start])
  while q:
   x,y=q.popleft()
   for n in ((x+1,y),(x-1,y),(x,y+1),(x,y-1)):
    if n in eligible: eligible.remove(n);q.append(n);group.append(n)
  components.append(group)
 if animation!='roll':
  top=[g for g in components if mean(g,(0,0))[1]<h*.42]
  hair=max(top or components,key=len,default=[])
 else: hair=max(components,key=len,default=[])
 hx,hy=mean(hair,(w/2,20))
 blue=[]; olive=[]
 for y in range(h):
  for x in range(w):
   r,g,b,a=p[x,y]
   if a<128:continue
   if b>=r+10 and g>=r+9 and b>=g-5:blue.append((x,y))
   if 29<=r<=135 and abs(r-g)<=13 and 4<=min(r,g)-b<=28:olive.append((x,y))
 jx,jy=mean(blue,(w/2,48)); px,py=mean(olive,(w/2,72))
 if animation!='roll':
  ux,uy=0.,1.
 else:
  dx,dy=px-hx,py-hy;l=math.hypot(dx,dy)
  if l<9:dx,dy=jx-hx,jy-hy;l=math.hypot(dx,dy)
  ux,uy=(dx/l,dy/l) if l>3 else (0.,1.)
 # Normalized long-axis projection; using the actual torso pixels estimates
 # orientation when the roll is genuinely horizontal or inverted.
 def proj(x,y):return ((x-hx)*ux+(y-hy)*uy, (x-hx)*uy-(y-hy)*ux)
 torso=max(11,proj(jx,jy)[0]); hip=max(torso+11,proj(px,py)[0]-5)
 if animation!='roll':hip=max(35,hip)
 seeds={}; undecided=[]
 for y in range(h):
  for x in range(w):
   r,g,b,a=p[x,y]
   if not a:continue
   d,side=proj(x,y); head=math.hypot(x-hx,y-hy)<19
   dark=max(r,g,b)<78
   blueish=b>=r+7 and g>=r+5 and b>=g-7
   red=r>=g+18 and r>=b+14 and (g<=r*.65 and b<=r*.76) and b>=g*.75
   warm=r>=g+9 and g>=b+7
   pink=r>=g+15 and g>=b+4 and r>=92 and (r-g)>=1.13*(g-b)
   neutral=max(r,g,b)-min(r,g,b)<20
   if head and dark and neutral:s=2
   elif head and d<torso*.57 and warm:s=1
   elif pink and (head or (r>=135 and (r-g)>=1.45*(g-b) and d<hip+4 and (abs(side)>7 or d<torso-6 or (facing in (2,6) and d>torso+4)))):s=1
   elif red and d<hip+3 and (not head or d>9):s=5
   elif blueish and (not head or d>10):s=4
   elif d>hip and warm and r<145:s=7 if d>hip+8 or r>=g+15 else 6
   elif d>hip+14 and not head and dark and neutral:s=7
   elif d>hip-4 and not head and (abs(r-g)<22 and b<=max(r,g)+7):s=6
   elif warm and not head and d<hip+4 and abs(side)<24:s=8
   elif pink and head:s=1
   elif head and neutral:s=2
   elif blueish:s=4
   elif red:s=1 if head and d<torso*.57 else 5
   else:s=0
   if s:seeds[x,y]=s
   else:undecided.append((x,y))
 # Assign uncoloured seam/outline pixels only from close semantic neighbours.
 # They belong to the visible garment surface, not an unrelated rectangle.
 labels=dict(seeds)
 for x,y in undecided:
  votes={}
  for radius in (1,2,3):
   for xx in range(x-radius,x+radius+1):
    for yy in range(y-radius,y+radius+1):
     s=seeds.get((xx,yy))
     if s:votes[s]=votes.get(s,0)+1/(1+abs(xx-x)+abs(yy-y))
   if votes:break
  labels[x,y]=max(votes,key=votes.get) if votes else 3
 anchors={
  'head':[round(hx,2),round(hy,2)],'neck':[round(hx+ux*torso*.58,2),round(hy+uy*torso*.58,2)],
  'shoulders':[[round(jx-uy*9,2),round(jy+ux*9,2)],[round(jx+uy*9,2),round(jy-ux*9,2)]],
  'hip':[round(hx+ux*hip,2),round(hy+uy*hip,2)],
  'axis':[round(ux,3),round(uy,3)],
  'contact':[round(w/2,2),max((y for (x,y) in labels),default=h-2)]
 }
 return labels,anchors,proj,torso,hip,jx,jy

def run():
 OUT.mkdir(parents=True,exist_ok=True)
 manifest={'format':1,'slots':SLOTS,'cell':[64,96],'directions':['N','NE','E','SE','S','SW','W','NW'],'atlases':{}}
 for anim,(path,cols,rows) in ATLAS.items():
  src=Image.open(ROOT/path).convert('RGBA'); w,h=src.size; fw,fh=w//cols,h//rows
  assert (fw,fh)==(64,96)
  out=OUT/anim;out.mkdir(exist_ok=True)
  mask=Image.new('RGBA',src.size);base=Image.new('RGBA',src.size)
  layers=[None]+[Image.new('RGBA',src.size) for _ in SLOTS[1:]]
  anchors=[]
  for row in range(rows):
   anchor_row=[]
   for frame in range(cols):
    x0,y0=frame*fw,row*fh;cell=src.crop((x0,y0,x0+fw,y0+fh))
    labels,points,proj,torso,hip,jx,jy=classify(cell,anim,row);anchor_row.append(points)
    for (x,y),s in labels.items():
     q=cell.getpixel((x,y));xy=x+x0,y+y0
     mask.putpixel(xy,(s,s,s,255))
     layers[s].putpixel(xy,q)
     if s in (1,2,3):base.putpixel(xy,q);continue
     d,side=proj(x,y)
     # A simple modest thermal shirt/trouser/sock base. Do not retain the
     # backpack/scarf silhouette where it extends beyond the body's core.
     if s==8 and (abs(side)>12 or d<torso*.45 or d>hip+3):continue
     if s==8 and anim!='roll' and row in (2,6) and abs(x-jx)>7.5:continue
     if s==5 and (abs(side)>12 or d<torso*.27):continue
     l=round(sum(q[:3])/3)
     if s in (5,8):
      # Hidden cloth is not a desaturated rucksack. Reconstruct a simple
      # matte inner layer with a shaded edge and small woven variation.
      l=64+round(18*(1-min(1,abs(side)/12)))+((x*13+y*7)%5)-2
     if s in (6,7):rgb=(round(l*.54)+14,round(l*.58)+17,round(l*.62)+22)
     else:rgb=(round(l*.58)+15,round(l*.61)+19,round(l*.66)+25)
     base.putpixel(xy,(*rgb,q[3]))
   anchors.append(anchor_row)
  # Verify RGBA partition exactly, including partially transparent source pixels.
  for y in range(h):
   for x in range(w):
    q=src.getpixel((x,y));tag=mask.getpixel((x,y))[0]
    if q[3]:assert tag and layers[tag].getpixel((x,y))==q,(anim,x,y)
  mask.save(out/'mask.png',optimize=True);base.save(out/'underlayer.png',optimize=True)
  for s,layer in enumerate(layers[1:],1):layer.save(out/(SLOTS[s]+'.png'),optimize=True)
  manifest['atlases'][anim]={'source':path,'cols':cols,'rows':rows,'anchors':anchors}
  print(anim,cols*rows,'frames, exact source partition')
 (OUT/'manifest.json').write_text(json.dumps(manifest,separators=(',',':'))+'\n')
if __name__=='__main__':run()
