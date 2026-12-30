from pathlib import Path
from PIL import Image
import json,hashlib,math,sys,os
P=Path(os.environ.get("DRIFTER_RENDER_ROOT",Path(__file__).parent));target=Path(sys.argv[1]);outfit=sys.argv[2] if len(sys.argv)>2 else 'everyday'
m=json.loads((target/'manifest.json').read_text());motions=m['motions'];sockets=json.loads((target/m['interactionSockets']).read_text());grips=json.loads((target/m['locomotionGrips']).read_text())
def sha(data):return hashlib.sha256(data).hexdigest()
def save_json(p,x):p.write_text(json.dumps(x,separators=(',',':'))+'\n');return sha(p.read_bytes())
def save(atlas,out):
 atlas.save(out,lossless=True,method=4,exact=True);assert Image.open(out).convert('RGBA').tobytes()==atlas.tobytes(),out
 return {'file':out.name,'bytes':out.stat().st_size,'sha256':sha(out.read_bytes()),'rgbaSha256':sha(atlas.tobytes())}
# Original animal layer pages are unchanged. Human/hand sheets are replaced only if full source renders are validated.
hands={'petbimo_hands':'petbimo_hands','petshu_hands':'petshu_hands','lift_hands':'lift_hands','carry_hands':'carry_hands',
 'BimoGreetingHands':'BimoGreetingHuman_hands','ShuGreetingHands':'ShuGreetingHuman_hands'}
defaults=['idle','walk','run','crouch','enter','sneak','roll','gather','recv','quick','heavy','bare','stagger','reach','eat','drink','petbimo','petshu','lift','carry','BimoGreetingHuman','ShuGreetingHuman']
keys=sys.argv[3:] or defaults+list(hands)
report={};base=P/'renders'/outfit
for k in keys:
 old=motions[k];kind=hands.get(k,k);parent=kind.removesuffix('_hands')
 n=old['frames'];w=old['cellWidth'];h=old['cellHeight'];cols=old['cols'];a=old['anchorY'];directionpacked=old.get('directionPacked',True)
 points=[];tiles=[];minimum=999;diff=[];blank=0
 # First compute bounds, determine if the approved native size requires a slightly larger canvas.
 records=[]
 for d in range(8):
  p=base/parent/str(d);q=json.loads((p/'sockets.json').read_text());assert len(q)==n,(k,d,len(q),n)
  dr=[]
  for f,rec in enumerate(q):
   im=Image.open(base/kind/str(d)/f'{f+1:03}.png').convert('RGBA');bb=im.getbbox();x,y=rec['anchor']
   if bb:dr.append((im,bb,rec))
   else:
    assert k in hands,(k,d,f,'empty human sprite')
    dr.append((im,None,rec));blank+=1
  records.append(dr)
 # Preserve runtime existing stage wherever possible. Expand if needed for a taller full-size head.
 if directionpacked:
  for dr in records:
   for im,bb,rec in dr:
    if bb is None:continue
    x,y=rec['anchor'];left=bb[0]-x;right=bb[2]-x;top=bb[1]-y;bottom=bb[3]-y
    w=max(w,math.ceil(2*max(-left,right)+4))
    if a+top<2:
     delta=math.ceil(2-(a+top));a+=delta;h+=delta
    h=max(h,math.ceil(a+bottom+2))
  w=math.ceil(w/2)*2;h=math.ceil(h/2)*2
  # Hands must share exactly the parent's dimensions and ground anchor.
  if k in hands:
   meta=motions[parent];w,h,a=meta['cellWidth'],meta['cellHeight'],meta['anchorY']
 else:
  # Greeting composite must never change 192x192 stage shared with live pet art.
  assert (w,h,a)==(192,192,142),(k,w,h,a)
 for d,dr in enumerate(records):
  points.append([]);tiles.append([])
  for im,bb,rec in dr:
   x,y=rec['anchor'];dx,dy=round(w/2-x),round(a-y)
   if bb:
    bbox=(bb[0]+dx,bb[1]+dy,bb[2]+dx,bb[3]+dy);margin=min(bbox[0],bbox[1],w-bbox[2],h-bbox[3]);assert margin>=1,(k,d,bbox,w,h)
    minimum=min(minimum,margin)
   tile=Image.new('RGBA',(w,h));tile.paste(im,(dx,dy));tiles[-1].append(tile)
   points[-1].append({key:[round(v[0]+dx,3),round(v[1]+dy,3)] for key,v in rec.items() if key not in ('anchor','sourceGripDiff')})
   diff.append(rec.get('sourceGripDiff',0))
 pre='signature-' if outfit=='everyday' else 'signature-'+outfit+'-'
 if directionpacked:
  rows=math.ceil(n*8/cols);atlas=Image.new('RGBA',(cols*w,rows*h))
  for d in range(8):
   for f in range(n):
    i=d*n+f;atlas.paste(tiles[d][f],((i%cols)*w,(i//cols)*h))
  file=f'{pre}{k}.webp';entry=save(atlas,target/file)
  motions[k]={**entry,'cols':cols,'rows':rows,'cellWidth':w,'cellHeight':h,'frames':n,'directions':8,'fps':24,'anchorY':a,'directionPacked':True}
 else:
  rows=math.ceil(n/cols);entries=[]
  for d in range(8):
   atlas=Image.new('RGBA',(cols*w,rows*h))
   for f in range(n):atlas.paste(tiles[d][f],((f%cols)*w,(f//cols)*h))
   entries.append(save(atlas,target/f'{pre}{k}-{d}.webp'))
  motions[k]={**old,'files':[e['file'] for e in entries],'pages':entries,'bytes':sum(e['bytes'] for e in entries),'cols':cols,'rows':rows,'cellWidth':w,'cellHeight':h,'frames':n,'directions':8,'fps':24,'anchorY':a,'directionPacked':False}
  for prop in ('assets','fileInfo'):motions[k].pop(prop,None)
 if k in ('idle','walk','run'):grips[k]=[[{j:x[j] for j in ('right','handHead','handTip')} for x in row] for row in points]
 if k in sockets:sockets[k]=[[{j:x[j] for j in ('right','left','center','ground','centerGround')} for x in row] for row in points]
 report[k]={'frames':8*n,'minimumMargin':minimum,'blankHandFrames':blank,'oldBytes':old.get('bytes',0),'newBytes':motions[k]['bytes'],'maxSourceGripDifferencePx':round(max(diff),3),'cell':[w,h,a]}
 print(k,report[k],flush=True)
prefix='signature-' if outfit=='everyday' else 'signature-'+outfit+'-'
m['interactionSockets']=prefix+'interaction-sockets.json';m['interactionSocketsSha256']=save_json(target/m['interactionSockets'],sockets)
m['locomotionGrips']=prefix+'locomotion-grips.json';m['locomotionGripsSha256']=save_json(target/m['locomotionGrips'],grips)
m['revision']='drifter-signature-canonical-v4'+('' if outfit=='everyday' else '-'+outfit)
(target/'manifest.json').write_text(json.dumps(m,indent=2)+'\n')
(P/f'pack-report-{outfit}.json').write_text(json.dumps(report,indent=2)+'\n')
