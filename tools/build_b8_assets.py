#!/usr/bin/env python3
"""Rebuild runtime B8 atlas assets from the separately archived approved art.

Usage: python tools/build_b8_assets.py /path/to/drifter-interactions
The source archives and their Blender intermediates are intentionally not shipped.
Requires Pillow with WebP support and Blender on PATH. Source includes the
Drifter-B8-Repair-Source.zip and Drifter-B8-Aligned-Run.blend approved inputs.
"""
import argparse
import base64
import hashlib
import io
import json
import math
import re
import subprocess
import tempfile
import zipfile
from pathlib import Path
from PIL import Image, ImageEnhance

N = Image.Resampling.NEAREST
COMBAT = {
    'idle': (1,64,96,8,94), 'walk': (28,64,96,16,94),
    'run': (16,104,104,16,98), 'recv': (80,64,96,16,94),
    'crouch': (1,128,128,16,110), 'sneak': (28,128,128,16,110),
    'enter': (8,128,128,16,110), 'roll': (24,128,128,16,110),
    'quick': (17,128,128,16,110), 'heavy': (26,128,128,16,110),
    'bare': (17,128,128,16,110), 'stagger': (16,128,128,16,110),
}
DAILY = dict(reach=16,gather=18,eat=26,drink=28,petbimo=48,petshu=48,lift=36,carry=1)
HANDS = ('petbimo','petshu','lift','carry')

def sha(data):
    return hashlib.sha256(data).hexdigest()

def load(path):
    return Image.open(path).convert('RGBA')

def save_atlas(image, path):
    """Use exact RGBA, not visual-only tolerance. PNG fallback if necessary."""
    image.save(path.with_suffix('.webp'), lossless=True, method=4, exact=True)
    output = path.with_suffix('.webp')
    if load(output).tobytes() != image.tobytes():
        output.unlink()
        output = path.with_suffix('.png')
        image.save(output, optimize=True)
    assert load(output).tobytes() == image.tobytes(), output
    return {'file':output.name,'bytes':output.stat().st_size,
            'sha256':sha(output.read_bytes()),'rgbaSha256':sha(image.tobytes())}

def packed(im, key, frames, w, h, cols, anchor, target):
    rows = math.ceil(frames*8/cols)
    # Original carry/crouch source uses a padded single row with sixteen cells.
    if im.size != (cols*w,rows*h):
        raise ValueError(f'{key}: unexpected {im.size} for {cols}x{rows} cells {w}x{h}')
    return {**save_atlas(im,target/key),'cols':cols,'rows':rows,'cellWidth':w,
            'cellHeight':h,'frames':frames,'directions':8,'fps':24,
            'anchorY':anchor,'directionPacked':True}

def stage(image, n=192):
    im=image.resize((n,n),N)
    if n==192:return im
    out=Image.new('RGBA',(192,192))
    out.paste(im,((192-n)//2,(192-n)//2))
    return out

def cat_key(f):
    for end,key in [(5,'r8f1'),(9,'r1f4'),(13,'r9f2'),(16,'r9f3'),
                    (19,'r3f2'),(22,'r6f2'),(27,'r6f3'),(35,'r6f4'),
                    (41,'r6f5')]:
        if f<end:return key
    return 'r6f4'

def shu_cat(src,d,f,points):
    image=load(src/'shu-native'/f'{cat_key(f)}.png')
    image=image.crop(image.getbbox())
    w,h=image.size
    sc=.30; ax=w*.51*sc; ay=(h-26)*sc
    a=image.resize((round(w*sc),round(h*sc)),N)
    if d in (1,2,3):
        a=a.transpose(Image.Transpose.FLIP_LEFT_RIGHT); ax=a.width-ax
    if f<=9:
        x=round(points[0]['ground'][0]-ax); y=round(points[0]['ground'][1]-a.height)
    else:
        x=round(points[f]['body'][0]-ax); y=round(points[f]['body'][1]-ay)
    out=Image.new('RGBA',(192,192))
    out.alpha_composite(a,(x+16,y+16))
    return out

# Direct front/back require the current native v2 facing sprites, not the
# side-biased profile art used by the initial proof.
def place(im,body,box,a,b,anchor,size=.47,shade=1):
    """Pixel-preserving articulation between source and projected rig joints."""
    crop=body.crop(box)
    if shade != 1:
        rgba=ImageEnhance.Brightness(crop.convert('RGB')).enhance(shade);rgba.putalpha(crop.getchannel('A'));crop=rgba
    a=(a[0]-box[0],a[1]-box[1]);b=(b[0]-box[0],b[1]-box[1])
    A,B=anchor
    ux,uy=b[0]-a[0],b[1]-a[1];lu=math.hypot(ux,uy)
    vx,vy=B[0]-A[0],B[1]-A[1];lv=math.hypot(vx,vy)
    if lv<0.5:vx,vy,lv=0,.5,.5
    ux,uy=ux/lu,uy/lu;vx,vy=vx/lv,vy/lv
    s=max(size*.48,min(size*1.5,lv/lu))
    # forward transform from source basis to target (along bone, perpendicular)
    m00=s*vx*ux+size*vy*uy;m01=s*vx*uy-size*vy*ux
    m10=s*vy*ux-size*vx*uy;m11=s*vy*uy+size*vx*ux
    offx=A[0]-m00*a[0]-m01*a[1];offy=A[1]-m10*a[0]-m11*a[1]
    det=m00*m11-m10*m01
    i00,i01,i10,i11=m11/det,-m01/det,-m10/det,m00/det
    layer=crop.transform((192,192),Image.Transform.AFFINE,(i00,i01,-i00*offx-i01*offy,i10,i11,-i10*offx-i11*offy),N)
    im.alpha_composite(layer)

def static(dst,src,box,origin,target,scale=.47):
    a=src.crop(box);a=a.resize((round(a.width*scale),round(a.height*scale)),N)
    x=round(target[0]-(origin[0]-box[0])*scale)
    y=round(target[1]-(origin[1]-box[1])*scale)
    dst.alpha_composite(a,(x,y))

def axis_dog_frame(srcroot,d,f,j):
    direction='up' if d==4 else 'down'
    up=Image.open(srcroot/'up/frame_00.png').convert('RGBA')
    down=Image.open(srcroot/'down/frame_00.png').convert('RGBA')
    out=Image.new('RGBA',(192,192))
    if f<8 or f>=53:
       a=Image.open(srcroot/direction/f'frame_{[0,2,4,6][(f//2)%4]:02}.png').convert('RGBA')
       bbox=a.getbbox();a=a.crop(bbox)
       s=.47;a=a.resize((round(a.width*s),round(a.height*s)),N)
       anchor=max(j["Hind_Paw_L"][1],j["Hind_Paw_R"][1],j["Front_Paw_L"][1],j["Front_Paw_R"][1])
       out.alpha_composite(a,(round(j["Hips"][0]-a.width/2),round(anchor-a.height+2)))
       return out
    rear=d==4
    # actual projected paw positions, separate front and hind textures; the
    # front-facing source artist painted tan legs visible below the muzzle.
    for side in ('L','R'):
        H=j['Hind_Upper_'+side];K=j['Hind_Lower_'+side];P=j['Hind_Paw_'+side]
        # source down side legs, slightly varied widths using same original art
        place(out,up,(86,125,106,163),(96,129),(96,155),(H,P),size=.41,shade=.90 if not rear else 1)
    # two front limbs (root through elbow to paw), behind body if from rear.
    # draw both tapered upper/lower limbs using native tan paw and dark fur.
    for side in ('L','R'):
        H=j['Front_Upper_'+side];K=j['Front_Lower_'+side];P=j['Front_Paw_'+side]
        place(out,down,(88,115,106,146),(96,119),(96,141),(H,K),size=.39,shade=.85 if rear else 1)
        place(out,down,(118,128,138,163),(128,132),(128,156),(K,P),size=.42,shade=.96 if rear else 1)
    # Torso and neck warp along the projected chest -> hips and head -> chest axes.
    H,C,J=j['Hips'],j['Chest'],j['Head']
    if rear:
        place(out,up,(86,64,139,139),(112,77),(112,125),(C,H),size=.42)
        place(out,up,(86,58,139,105),(112,64),(112,95),(J,C),size=.36)
        static(out,up,(86,32,138,78),(112,66),J,.44)
        # tail remains a recognizable, short, dark native back-facing tail, not a profile.
        static(out,up,(104,126,126,149),(114,132),j['Tail1'],.43)
        for side in ('L','R'):
            K=j['Front_Lower_'+side];P=j['Front_Paw_'+side]
            if P[1] < j['Chest'][1]+5:
                # paw contact passes in front of the shoulder silhouette. The
                # visible ends are the original tan forepaw pixels.
                tip=(P[0]+(-2.0 if side=='L' else 2.0),P[1]);elbow=(K[0]+(-2.0 if side=='L' else 2.0),K[1]);place(out,down,(118,140,138,163),(128,142),(128,156),(elbow,tip),size=.30,shade=.84)
    else:
        # Chest below muzzle using the native front-facing source (tan cheeks
        # excluded); head face and ears preserve original pixel silhouette.
        place(out,up,(86,82,139,126),(112,91),(112,117),(C,H),size=.48,shade=.90)
        place(out,up,(87,67,137,106),(112,74),(112,99),(J,C),size=.44,shade=.93)
        static(out,down,(86,73,138,132),(112,104),J,.47)
        # front paw tips to foreground, avoiding hiding them behind chest.
        for side in ('L','R'):
            K=j['Front_Lower_'+side];P=j['Front_Paw_'+side]
            place(out,down,(118,128,138,163),(128,132),(128,156),(K,P),size=.42)
    return out


def greet(src,key,n,dirs,frame=None,source_atlas=None):
    cols=8;rows=math.ceil(n/cols)
    items=[]
    for d in range(8):
        if key=='BimoGreetingDog' and d in (0,4):
            native=Path(__file__).resolve().parents[1]/'assets/companion/SHU_BIMO_sprite_pack_v2/bimo/walk'
            joints=json.loads((src/'bimo-painted-motion'/str(d)/'joints.json').read_text())
            atlas=Image.new('RGBA',(cols*192,rows*192))
            for f in range(n):
                atlas.paste(axis_dog_frame(native,d,f,joints[f]),(f%cols*192,f//cols*192))
        elif source_atlas is not None:
            atlas=load(src/source_atlas.format(d=d))
        else:
            atlas=Image.new('RGBA',(cols*192,rows*192))
            points=json.loads((src/'affection-render/Shu'/str(d)/'sockets.json').read_text()) if key=='ShuGreetingCat' else None
            for f in range(n):
                im=frame(src,d,f,points)
                assert im.size==(192,192),(key,d,f,im.size)
                atlas.paste(im,(f%cols*192,f//cols*192))
        assert atlas.size==(cols*192,rows*192),(key,d,atlas.size)
        items.append(save_atlas(atlas,dirs/f'{key}-{d}'))
    return {'files':[i['file'] for i in items],'pages':items,'cols':cols,'rows':rows,
            'cellWidth':192,'cellHeight':192,'frames':n,'directions':8,
            'fps':24,'anchorY':142,'directionPacked':False}

def from_dir(directory,n):
    return lambda src,d,f,points:stage(load(src/directory/str(d)/f'{f+1:03}.png'),n)


GRIP_EXPORT = r"""import bpy,sys,json
from bpy_extras.object_utils import world_to_camera_view
kind,out=sys.argv[sys.argv.index('--')+1:]
s=bpy.context.scene; rig=bpy.data.objects['Drifter | full body rig']
w,h=(104,104) if kind=='run' else (64,96)
s.render.resolution_x=w*2;s.render.resolution_y=h*2
arr=[]
for d in range(8):
 s.camera=bpy.data.objects[f'View {d}']
 if kind=='run': s.camera.data.ortho_scale*=208/192
 seq=[]
 for f in ([s.frame_start] if kind=='idle' else range(s.frame_start,s.frame_end+1)):
  s.frame_set(f)
  def proj(v):
   p=world_to_camera_view(s,s.camera,rig.matrix_world@v)
   return [round(p.x*w,3),round((1-p.y)*h,3)]
  b=rig.pose.bones['hand.R'];head=proj(b.head);tip=proj(b.tail);pin=proj(b.head.lerp(b.tail,.55));seq.append(dict(right=pin,handHead=head,handTip=tip))
 arr.append(seq)
json.dump(arr,open(out,'w'),separators=(',',':'))
print('grips',kind,len(arr),[len(v) for v in arr])"""

def build_grips(src,target,motions):
    """Projection only: use the same actual Blender cameras and authored frames."""
    with tempfile.TemporaryDirectory(prefix='b8-grips-') as tmp:
        tmp=Path(tmp)
        exporter=tmp/'project_grips.py';exporter.write_text(GRIP_EXPORT)
        required={'idle':'Drifter-B8-Cuff-Receiver.blend','walk':'Drifter-B8-Cuff-Walk.blend'}
        with zipfile.ZipFile(src/'Drifter-B8-Repair-Source.zip') as archive:
            for filename in required.values():
                (tmp/filename).write_bytes(archive.read(filename))
        rigs={k:tmp/v for k,v in required.items()}
        rigs['run']=src/'Drifter-B8-Aligned-Run.blend'
        grips={}
        for kind,rig in rigs.items():
            dest=tmp/(kind+'.json')
            subprocess.run(['blender','-b',str(rig),'-t','2','--python',str(exporter),'--',kind,str(dest)],check=True)
            grips[kind]=json.loads(dest.read_text())
            assert len(grips[kind])==8
            assert all(len(frames)==motions[kind]['frames'] for frames in grips[kind])
            for direction in grips[kind]:
                for sample in direction:
                    for x,y in sample.values():
                        assert 0<=x<=motions[kind]['cellWidth'] and 0<=y<=motions[kind]['cellHeight']
        path=target/'locomotion-grips.json'
        path.write_text(json.dumps(grips,separators=(',',':')))
        return path

def main():
    p=argparse.ArgumentParser();p.add_argument('source',type=Path);p.add_argument('--out',type=Path,default=Path('assets/game/drifter_b8'));opts=p.parse_args()
    src=opts.source.resolve();target=opts.out.resolve();target.mkdir(parents=True,exist_ok=True)
    manifest={'version':1,'directionOrder':['back','rear-right','right','front-right','front','front-left','left','rear-left'],
              'motions':{}}
    motions=manifest['motions']
    html=(src/'Drifter-B8-Combat-Interactive.html').read_text()
    embedded=dict(re.findall(r"assets\.(\w+)\.src=['\"]data:image/png;base64,([^'\"]+)['\"]",html))
    assert set(embedded)==set(COMBAT)
    for key,(n,w,h,cols,anchor) in COMBAT.items():
        print('combat',key,flush=True)
        im=Image.open(io.BytesIO(base64.b64decode(embedded[key]))).convert('RGBA')
        # The source may choose an 8-cell row for static action atlases.
        cols=im.width//w
        motions[key]=packed(im,key,n,w,h,cols,anchor,target)
    motions['roll']['previewFps']=30
    for key,n in DAILY.items():
        for suffix in ('','-hands') if key in HANDS else ('',):
            name=key+suffix.replace('-','_')
            print('daily',name,flush=True)
            im=load(src/f'Drifter-B8-{key}{suffix}-8D.png')
            motions[name]=packed(im,name,n,128,128,16,110,target)
    layers=[
        ('BimoGreetingHuman',60,from_dir('bimo-painted-motion',192),None),
        ('BimoGreetingDog',60,None,'Bimo-Painted-DogOnly-{d}.png'),
        ('BimoGreetingHands',60,from_dir('bimo-painted-hands',192),None),
        ('ShuGreetingHuman',48,from_dir('affection-render/Shu',160),None),
        ('ShuGreetingCat',48,shu_cat,None),
        ('ShuGreetingHands',48,from_dir('affection-render/ShuHands',160),None),
    ]
    for key,n,fn,atlas in layers:
        print('greeting',key,flush=True)
        motions[key]=greet(src,key,n,target,fn,atlas)
    sockets=json.loads((src/'interaction-sockets.json').read_text())
    for key,n in DAILY.items():
        assert len(sockets[key])==8
        assert all(len(d)==n for d in sockets[key]),key
    socketfile=target/'interaction-sockets.json';socketfile.write_text(json.dumps(sockets,separators=(',',':')))
    manifest['interactionSockets']='interaction-sockets.json'
    manifest['interactionSocketsSha256']=sha(socketfile.read_bytes())
    grips=build_grips(src,target,motions)
    manifest['locomotionGrips']=grips.name
    manifest['locomotionGripsSha256']=sha(grips.read_bytes())
    (target/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
    print('runtime atlas assets',sum(p.stat().st_size for p in target.iterdir() if p.is_file()),'bytes',flush=True)

if __name__=='__main__':
    main()
