"""Directional deer final HD-2D pixel art. Paint the native Drifter
charcoal/chestnut ramp, directional shade groups and hand-laid flank
marks on the original anatomically posed guides. No smooth shading,
stock imagery, camera-facing flat silhouette or cartoon stare mask.
"""
from pathlib import Path
from PIL import Image,ImageDraw
import numpy as np, json, sys
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'assets/game/critters'
GUIDE=Path(sys.argv[1] if len(sys.argv)>1 else '/tmp/deepwood-deer-directions')
D=96;N=8
# Exact game-compatible walnut/charcoal base colors, restrained deeper
# reddish fur mids, warmer copper only where authored light groups warrant.
PAL=np.array([(27,26,37),(43,34,37),(56,43,41),(70,49,43),(85,55,44),(100,65,49),
 (116,76,57),(132,88,65),(149,102,74),(163,118,85),(138,113,91),(97,79,69),
 (82,69,61),(118,96,69),(153,128,93),(195,160,111)],np.uint8)
RAW_ORDER=[2,1,0,3,4]
# Local paint patches on the real projected torso. No procedural texture
# pasted over the whole animal. Upper haunch, spine, shoulder, flank, belly.
STROKES=[
 (-1,[(0,.15),(.24,.02),(.33,.12),(.30,.32),(.10,.42)]),
 (1,[(.08,.30),(.21,.16),(.33,.20),(.39,.34),(.22,.37),(.15,.51)]),
 (-1,[(.27,.08),(.59,.04),(.77,.15),(.85,.24),(.58,.22),(.48,.18),(.27,.28)]),
 (1,[(.30,.35),(.45,.29),(.64,.35),(.65,.49),(.48,.53),(.36,.48),(.29,.55)]),
 (-1,[(.15,.70),(.44,.59),(.57,.70),(.70,.61),(.80,.76),(.69,.88),(.22,.94)]),
 (1,[(.71,.22),(.83,.16),(.94,.32),(.90,.49),(.76,.45)]),
 (-1,[(.81,.47),(.99,.46),(.98,.71),(.90,.80),(.83,.66)]),
 (1,[(.12,.44),(.24,.37),(.26,.53),(.20,.62),(.13,.56)]),
]
def card(m):
 c=np.zeros(m.shape,np.uint8);c[1:]+=m[:-1];c[:-1]+=m[1:];c[:,1:]+=m[:,:-1];c[:,:-1]+=m[:,1:];return c
def softblocks(a,m):
 # Shape-preserving 2-pixel value groups, sampled from actual volume.
 # Fine silhouettes, leg tips and facial structure remain on 1px grid.
 b=(a*m).reshape(D//2,2,D//2,2).sum((1,3))
 w=m.reshape(D//2,2,D//2,2).sum((1,3))
 return np.repeat(np.repeat(b/np.maximum(w,1),2,axis=0),2,axis=1)
def paint(raw,meta,pose,row,stag):
 a=np.asarray(raw.convert('RGBA'));alpha=a[:,:,3];RGB=a[:,:,:3].astype(float);Y,X=np.mgrid[:D,:D]
 l=RGB@np.array([.299,.587,.114])
 # Keep antler/legs thin and preserve the exact posed volume silhouette.
 mask=(alpha>=104)|(((Y<33)|(Y>73))&(alpha>=62))
 mask &= (card(mask)>0)|(alpha>220)
 nei=card(mask);inside=mask&(nei==4)
 avg=softblocks(l,mask)
 lum=np.where(inside,.48*l+.52*avg,l)
 idx=np.clip(np.digitize(lum,[36,51,64,76,88,100,113,128,145])+1,1,9)
 # Paint coherent, anatomically placed flakes. Front/rear have a narrower
 # torso projection than profile, so map the same marks to its visible
 # projection. Do not paint the grazing head as if it were a flank.
 hx,hy=meta['head']
 torso=mask&(Y>=45)&(Y<=70)&((X-hx)**2+(Y-hy)**2>110)
 yy,xx=np.where(torso)
 if len(xx)>10:
  x0,x1=xx.min(),xx.max();y0,y1=yy.min(),yy.max()
  for shift,coords in STROKES:
   # Direction changes the apparent position of the same coat marks.
   if row in (3,4):coords=[(1-x,y) for x,y in coords]
   m=Image.new('1',(D,D));d=ImageDraw.Draw(m)
   d.polygon([(round(x0+(x1-x0)*x),round(y0+(y1-y0)*y)) for x,y in coords],fill=1)
   select=np.asarray(m,dtype=bool)&inside&torso
   idx[select]=np.clip(idx[select]+shift,1,8)
 # Thin tapered legs darker than main coat; rear hocks and knees retain a
 # handful of muted copper pixels, not solid charcoal rods.
 lower=mask&(Y>70)
 idx[lower]=np.minimum(idx[lower],6)
 idx[lower&(l<60)]=2
 idx[lower&(l<38)]=1
 idx[lower&(Y>=93)]=1
 # Pale throat/rump/underbelly reserved for actual bright neutral markings.
 # A reddish coat should stay the dominant read, never the old tan wash.
 neutral=(RGB[:,:,0]-RGB[:,:,2])<63
 pale=mask&(l>131)&neutral
 idx[pale]=10
 idx[pale&(l<142)]=11
 # Stag horns only near actual guide antler landmarks (pose 2 grazes).
 horn=np.zeros((D,D),bool)
 if stag and meta['antlers']:
  im=Image.new('1',(D,D));dr=ImageDraw.Draw(im)
  # Landmarks six per antler; build the narrow exact branch path mask.
  for j in (0,6):
   v=meta['antlers'][j:j+6]
   if len(v)!=6:continue
   dr.line([tuple(map(round,p)) for p in v[:4]],fill=1,width=5)
   dr.line([tuple(map(round,v[1])),tuple(map(round,v[4]))],fill=1,width=5)
   dr.line([tuple(map(round,v[2])),tuple(map(round,v[5]))],fill=1,width=5)
  horn=np.asarray(im,dtype=bool)&mask
  idx[horn]=12;idx[horn&(l>104)]=13;idx[horn&(l>140)]=14
 # Native charcoal rim, deliberately a single internal pixel. Unlike the
 # earlier enlarged rigid outline, lit upper edges use dark chestnut;
 # fine horn/leg silhouettes retain their slender shape.
 edge=mask&~inside
 idx[edge&~horn]=np.minimum(idx[edge&~horn],2)
 rim=edge&~horn&(l>112)&(Y<67)
 idx[rim]=4
 idx[edge&~horn&(l<45)]=0
 idx[edge&~horn&(Y>=92)]=0
 # Only close tiny alpha pinholes at diagonals; no expanded all-around halo.
 outside=(~mask)&(nei>=3)&(alpha>=24)
 out=np.zeros((D,D,4),np.uint8)
 out[outside,:3]=PAL[1];out[outside,3]=255
 out[mask,:3]=PAL[idx[mask]];out[mask,3]=255
 img=Image.fromarray(out,'RGBA');d=ImageDraw.Draw(img)
 def point(v,k,dx=0,dy=0):
  x=int(round(v[0]))+dx;y=int(round(v[1]))+dy
  if 0<=x<D and 0<=y<D and mask[y,x]:d.point((x,y),fill=tuple(PAL[k])+(255,))
 # The actual neck/eye/ear pose comes from the volume. Hand-mark the tiny
 # visible eyes and dark muzzle at the projected landmarks, not an invented
 # flat face or cartoon mask. For rear gaze only the visible eye appears.
 for eye in meta['eyes']:
  point(eye,0);point(eye,1,0,1);point(eye,7,0,-1)
  if pose==7:point(eye,1,-1,0)
 point(meta['nose'],0);point(meta['nose'],1,0,1)
 for ear in meta['ears']:point(ear,3)
 return img
def main():
 for kind in ('deer_doe','deer_stag'):
  src=Image.open(GUIDE/(kind+'_directions.png')).convert('RGBA')
  meta=json.loads((GUIDE/(kind+'_directions_landmarks.json')).read_text())
  assert src.size==(D*N,D*5) and len(meta)==5
  result=Image.new('RGBA',src.size)
  for row,rawrow in enumerate(RAW_ORDER):
   for i in range(N):
    frame=src.crop((i*D,rawrow*D,(i+1)*D,(rawrow+1)*D))
    result.paste(paint(frame,meta[rawrow][i],i,row,kind.endswith('stag')),(i*D,row*D))
  result.save(OUT/(kind+'_directions.png'),optimize=True)
 manifest=OUT/'deepwood_wildlife_manifest.json';m=json.loads(manifest.read_text())
 m['deer_directional']={'source':'tools/render_deepwood_deer_directions.py (original anatomical posed geometry as guide); tools/paint_deepwood_deer_directions.py (native discrete pigment ramp, direction-specific coat patches, hand-painted visible eyes and charcoal contour).',
  'rows':['front','front-right three-quarter','side-right','rear-right three-quarter','rear'],
  'mirror_rows':[1,2,3],'frames':8,'cell':[96,96],'dimensions':[768,480],'stare_frame':7,'palette_colors':len(PAL)}
 manifest.write_text(json.dumps(m,indent=2)+'\n')
if __name__=='__main__':main()
