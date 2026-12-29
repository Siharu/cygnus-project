#!/usr/bin/env python3
"""Pack approved V4.1 Blender exports into runtime B8 cells.
Usage: python tools/build_drifter_v41.py /path/to/drifter_b8 /path/to/v41_runtime
Source Blender archive is retained separately; no model files ship to clients.
"""
from pathlib import Path
from PIL import Image
import json,hashlib,math,sys
target=Path(sys.argv[1]);P=Path(sys.argv[2]);r=P/'renders'
m=json.loads((target/'manifest.json').read_text());motions=m['motions']
sockets=json.loads((target/m['interactionSockets']).read_text());grips=json.loads((target/m['locomotionGrips']).read_text())
def sha(data):return hashlib.sha256(data).hexdigest()
def save_json(path,obj):
 path.write_text(json.dumps(obj,separators=(',',':'))+'\n');return sha(path.read_bytes())
deltas={}
# Preserve the existing B8 target/camera scale, not necessarily the old cropped canvas.
# No unsupported gestures or companion layers are modified.
spec={'idle':('idle',1,64,100,8,94),'walk':('walk',28,64,100,16,94),'run':('run',16,104,104,16,98),'crouch':('crouch',1,128,128,16,110),'enter':('enter',8,128,128,16,110),'sneak':('sneak',28,128,128,16,110),'roll':('roll',20,128,128,16,110),'gather':('pickup',30,128,128,16,110)}
for kind,(source,n,w,h,cols,a) in spec.items():
 rows=math.ceil(n*8/cols);atlas=Image.new('RGBA',(cols*w,rows*h));points=[];margin=999
 for d in range(8):
  p=r/source/str(d);q=json.loads((p/'sockets.json').read_text());assert len(q)==n,(kind,d,len(q));dr=[]
  for f,rec in enumerate(q):
   im=Image.open(p/f'{f+1:03}.png').convert('RGBA');x,y=rec['anchor'];dx,dy=round(w/2-x),round(a-y);bb=im.getbbox();bbox=(bb[0]+dx,bb[1]+dy,bb[2]+dx,bb[3]+dy);mi=min(bbox[0],bbox[1],w-bbox[2],h-bbox[3]);assert mi>=1,(kind,d,f,bbox);margin=min(margin,mi)
   # Paste raw RGBA; do not alpha-compose a transparent sprite and change edge alpha.
   tile=Image.new('RGBA',(w,h));tile.paste(im,(dx,dy));i=d*n+f;atlas.paste(tile,((i%cols)*w,(i//cols)*h));dr.append({k:[round(v[0]+dx,3),round(v[1]+dy,3)] for k,v in rec.items() if k!='anchor'})
  points.append(dr)
 old=motions[kind];filename=f'v41-{kind}.webp';out=target/filename
 atlas.save(out,lossless=True,method=4,exact=True);assert Image.open(out).convert('RGBA').tobytes()==atlas.tobytes(),kind
 motions[kind]={'file':filename,'bytes':out.stat().st_size,'sha256':sha(out.read_bytes()),'rgbaSha256':sha(atlas.tobytes()),'cols':cols,'rows':rows,'cellWidth':w,'cellHeight':h,'frames':n,'directions':8,'fps':24,'anchorY':a,'directionPacked':True}
 # Actual source rig projections, not old hand coordinates.
 if kind in ('idle','walk','run'):grips[kind]=[[{k:r[k] for k in ('right','handHead','handTip')} for r in row] for row in points]
 if kind=='gather':sockets[kind]=[[{k:r[k] for k in ('right','left','center','ground','centerGround')} for r in row] for row in points]
 deltas[kind]={'old':old['bytes'],'new':out.stat().st_size,'frames':n*8,'minMargin':margin}
m['interactionSockets']='v41-interaction-sockets.json';m['interactionSocketsSha256']=save_json(target/m['interactionSockets'],sockets)
m['locomotionGrips']='v41-locomotion-grips.json';m['locomotionGripsSha256']=save_json(target/m['locomotionGrips'],grips)
m['revision']='drifter-v4.1-locomotion-pickup-roll'
(target/'manifest.json').write_text(json.dumps(m,indent=2)+'\n')
(P/'pack-report.json').write_text(json.dumps(deltas,indent=2));print(json.dumps(deltas,indent=2))
