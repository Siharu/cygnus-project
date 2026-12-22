"""Build the weathered perimeter sign in local metres. blender -b -t 1 --python tools/experiment_perimeter_sign.py"""
import bpy, math, struct, zlib, tempfile
from pathlib import Path
from mathutils import Vector
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'assets/game/locations/experiment/perimeter_sign.glb'
bpy.ops.wm.read_factory_settings(use_empty=True)
GLYPHS={
 'A':('01110','11011','11011','11111','11011','11011','11011'),
 'C':('01111','11000','11000','11000','11000','11000','01111'),
 'D':('11110','11011','11011','11011','11011','11011','11110'),
 'E':('11111','11000','11000','11110','11000','11000','11111'),
 'I':('111','010','010','010','010','010','111'),
 'N':('11001','11101','11101','11011','11011','11011','11001'),
 'O':('01110','11011','11011','11011','11011','11011','01110'),
 'R':('11110','11011','11011','11110','11011','11011','11011'),
 'S':('01111','11000','11000','01110','00011','00011','11110'),
 'T':('11111','00100','00100','00100','00100','00100','00100'),
 'Y':('11011','11011','11011','01110','00100','00100','00100'),
 ' ':('000','000','000','000','000','000','000'),
}
def noise(x,y,seed):
 n=(x*374761393+y*668265263+seed*1274126177)&0xffffffff
 n=((n^(n>>13))*1274126177)&0xffffffff
 return (n^(n>>16))/4294967295
def mix(a,b,k): return tuple(round(x+(y-x)*k) for x,y in zip(a,b))
def png(path,w,h,rows):
 def chunk(k,data):return struct.pack('>I',len(data))+k+data+struct.pack('>I',zlib.crc32(k+data)&0xffffffff)
 raw=b''.join(b'\x00'+bytes(v for px in row for v in px) for row in rows)
 path.write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(raw,9))+chunk(b'IEND',b''))
def stencil_mask(label,w,y0,scale):
 total=sum((len(GLYPHS[c][0])+1)*scale for c in label)-scale
 x0=(w-total)//2; dots=set()
 for c in label:
  for j,line in enumerate(GLYPHS[c]):
   for i,v in enumerate(line):
    if v=='1':
     for dy in range(scale):
      for dx in range(scale): dots.add((x0+i*scale+dx,y0+j*scale+dy))
  x0+=(len(GLYPHS[c][0])+1)*scale
 return dots
def face_rows():
 w,h=256,128
 text=stencil_mask('RESTRICTED',w,13,3)|stencil_mask('AREA',w,38,3)|stencil_mask('NO ENTRY',w,106,2)
 rows=[]
 for y in range(h):
  row=[]
  for x in range(w):
   f=noise(x,y,1); coarse=noise(x//10,y//8,2); streak=noise(x//3,y//24,3)
   edge=min(x,w-1-x,y,h-1-y);rust=(edge<2+coarse*4 or (coarse>.76 and streak>.57) or (f>.985 and coarse>.45))
   p=mix((49,57,49),(92,99,78),.11+.39*f+.20*coarse)
   p=mix(p,(34,37,33),streak*.21)
   if (x,y) in text and f>.18 and not rust:p=mix(p,(174,176,149),.66+.18*coarse)
   if 61<y<64 and 18<x<238 and f>.28 and not rust:p=mix(p,(125,128,106),.37)
   lo=74+round(2*math.sin(x*.11)+3*coarse); hi=98-round(2*math.sin(x*.15)+3*coarse)
   if 18+round(7*coarse)<x<237-round(7*coarse) and lo<y<hi and not rust:
    scuff=noise(x//14,y//2,9)
    p=mix((89,91,82),(136,132,111),.28+.58*scuff)
    if f>.67:p=mix(p,(44,49,44),.45)
    if y==lo+1 or y==hi-1:p=mix(p,(52,58,53),.57)
   if rust:p=mix((63,43,31),(145,94,53),.20+.57*f+.19*coarse)
   if streak>.85 and (y>70 or f>.56):p=mix(p,(42,32,27),.24)
   if f<.022:p=mix(p,(27,30,28),.36)
   row.append(p)
  rows.append(row)
 return rows
def grain_rows(concrete):
 rows=[]
 for y in range(64):
  row=[]
  for x in range(64):
   f=noise(x,y,11);g=noise(x//5,y//5,13);streak=noise(x//2,y//14,19)
   if concrete:
    p=mix((77,83,77),(125,128,115),.22+.5*f+.15*g)
    if f<.12 or (streak>.8 and g<.55):p=mix(p,(41,49,43),.42)
   else:
    p=mix((48,52,46),(91,92,68),.18+.28*f+.24*g)
    if g>.63 or f>.96:p=mix(p,mix((54,39,29),(141,87,48),.22+.65*f),.84)
   row.append(p)
  rows.append(row)
 return rows
def material(name,image_path,roughness,metal):
 m=bpy.data.materials.new(name);m.use_nodes=True
 bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Roughness'].default_value=roughness;bs.inputs['Metallic'].default_value=metal
 im=bpy.data.images.load(str(image_path),check_existing=False);im.pack()
 tx=m.node_tree.nodes.new('ShaderNodeTexImage');tx.image=im;tx.interpolation='Closest'
 m.node_tree.links.new(tx.outputs['Color'],bs.inputs['Base Color']);return m
def box(name,pos,size,mat,bevel=.012):
 bpy.ops.mesh.primitive_cube_add(size=1,location=pos);o=bpy.context.object;o.name=name;o.dimensions=size
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(mat)
 if bevel:
  mod=o.modifiers.new('weathered steel edges','BEVEL');mod.width=bevel;mod.segments=1;bpy.ops.object.modifier_apply(modifier=mod.name)
 return o
def bar(name,a,b,size,mat):
 a,b=Vector(a),Vector(b);o=box(name,(a+b)*.5,(size,size,(b-a).length),mat,.006)
 o.rotation_mode='QUATERNION';o.rotation_quaternion=Vector((0,0,1)).rotation_difference(b-a);return o
def panel(mat):
 verts=[(-1.17,-.071,1.38),(1.17,-.071,1.38),(1.17,-.071,2.40),(-1.17,-.071,2.40)]
 mesh=bpy.data.meshes.new('enameled steel face');mesh.from_pydata(verts,[],[(0,1,2,3)]);mesh.update()
 uv=mesh.uv_layers.new(name='Sign paint UV')
 for i,v in enumerate(((0,0),(1,0),(1,1),(0,1))):uv.data[i].uv=v
 o=bpy.data.objects.new('worn warning paint',mesh);bpy.context.collection.objects.link(o);mesh.materials.append(mat)
def bolt(x,z,mat):
 bpy.ops.mesh.primitive_cylinder_add(vertices=6,radius=.034,depth=.028,location=(x,-.082,z),rotation=(math.pi*.5,0,0));o=bpy.context.object;o.name='old hex bolt';o.data.materials.append(mat)
with tempfile.TemporaryDirectory() as td:
 td=Path(td);png(td/'enameled-perimeter-paint.png',256,128,face_rows());png(td/'perimeter-steel.png',64,64,grain_rows(False));png(td/'perimeter-concrete.png',64,64,grain_rows(True))
 paint=material('Worn Olive Enamel',td/'enameled-perimeter-paint.png',.90,.14)
 steel=material('Oxidised Steel',td/'perimeter-steel.png',.91,.30)
 concrete=material('Spalled Concrete',td/'perimeter-concrete.png',.99,0.)
 box('concrete plinth',(0,.03,.10),(.79,.84,.60),concrete,.055)
 box('hollow main steel column',(0,.20,1.18),(.22,.22,2.03),steel,.014)
 box('main plate with folded edge',(0,0,1.89),(2.40,.13,1.08),steel,.017)
 panel(paint)
 box('rear mounting crossbar',(0,.19,1.96),(2.12,.13,.13),steel,.009)
 for sign in (-1,1):
  bar('diagonal welded back brace',(0,.25,1.19),(sign*.83,.21,1.92),.095,steel)
  for z in (1.44,2.34):bolt(sign*1.10,z,steel)
 box('rolled drip edge',(0,-.02,2.43),(2.44,.21,.045),steel,.009)
 box('folded lower edge',(0,-.02,1.35),(2.42,.16,.045),steel,.007)
 OUT.parent.mkdir(parents=True,exist_ok=True)
 bpy.ops.export_scene.gltf(filepath=str(OUT),export_format='GLB',export_apply=True,export_yup=True)
 print('perimeter sign saved:',OUT,OUT.stat().st_size,'bytes')
