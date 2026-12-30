import bpy,sys,math,json,pathlib,os
from mathutils import Vector,Matrix,Quaternion
from bpy_extras.object_utils import world_to_camera_view
R=pathlib.Path(os.environ.get('DRIFTER_SOURCE_ROOT',pathlib.Path(__file__).resolve().parent.parent)).resolve()
P=R/'signature-runtime'
args=sys.argv[sys.argv.index('--')+1:]
kind=args[0];outfit=args[1] if len(args)>1 else 'everyday'
s=bpy.context.scene; orig=bpy.data.objects['Drifter | full body rig']
n=int(args[2]) if len(args)>2 else s.frame_end-s.frame_start+1
f0=s.frame_start;f1=s.frame_end
oldmeshes=[o for o in bpy.data.objects if o.type=='MESH']
# Preserve authored prop animation; all human geometry will be replaced by the approved fitted rig.
def allowed_prop(o):
 if kind=='recv':return o.name.startswith('Receiver ')
 if kind in ('quick','heavy'):return o.name.startswith('Crowbar ')
 if kind=='eat':return o.name.startswith('Ration ')
 if kind=='drink':return 'water' in o.name.lower() or 'bottle' in o.name.lower() or 'canteen' in o.name.lower()
 return False
props=[o for o in oldmeshes if allowed_prop(o)]
prop_rest={o.name:o.matrix_basis.copy() for o in props}
for o in oldmeshes:
 if o not in props:o.hide_render=True
tar=R/'weatherproof'/'clothingv4'/f'Drifter-{outfit}-v4.blend'
# Import explicit master skin, original refitted garments/harness and head. Hidden donor models stay excluded.
with bpy.data.libraries.load(str(tar),link=False) as (src,dst):
 names=['Drifter | full body rig']
 names+= [x for x in src.objects if x.startswith(('Body | master continuous skin','New face | directional cels','Swim shorts |','Everyday |','Gear |','Jacket |','Hood |'))]
 dst.objects=list(names)
objs={nm:o for nm,o in zip(names,dst.objects) if o}
r=objs['Drifter | full body rig'];r.animation_data_clear()
def link(o):
 if o.parent and o.parent.name not in s.objects:link(o.parent)
 if o.name not in s.objects:s.collection.objects.link(o)
for o in objs.values():link(o)
body=objs['Body | master continuous skin'];head=objs['New face | directional cels'];H=r.pose.bones['head'];headmat=head.data.materials[0];tex=next(x for x in headmat.node_tree.nodes if x.type=='TEX_IMAGE')
# Visibility from the approved .blend is the authority, not hidden-source collection state.
vis={o.name:o.hide_render for o in objs.values() if o.type=='MESH'}
print('TARGET',kind,outfit,[k for k,v in vis.items() if not v],flush=True)
for o in objs.values():o.hide_set(False)
# The hand-only layer is not a second full actor: select the actual near hand in rest topology.
# Keep the hidden far-side hand out of foreground composite.
side_attr=body.data.attributes.get('signature_hand_side') or body.data.attributes.new('signature_hand_side','INT','FACE')
for facepoly in body.data.polygons:side_attr.data[facepoly.index].value=1 if facepoly.center.x>0 else -1
ng=bpy.data.node_groups.new('Native hand side isolation','GeometryNodeTree')
ng.interface.new_socket(name='Geometry',in_out='INPUT',socket_type='NodeSocketGeometry');ng.interface.new_socket(name='Geometry',in_out='OUTPUT',socket_type='NodeSocketGeometry')
ii=ng.nodes.new('NodeGroupInput');oo=ng.nodes.new('NodeGroupOutput');na=ng.nodes.new('GeometryNodeInputNamedAttribute');na.data_type='INT';na.inputs['Name'].default_value='signature_hand_side'
eq=ng.nodes.new('FunctionNodeCompare');eq.data_type='INT';eq.operation='EQUAL';ng.links.new(na.outputs['Attribute'],eq.inputs[2])
dele=ng.nodes.new('GeometryNodeDeleteGeometry');dele.domain='FACE';ng.links.new(ii.outputs['Geometry'],dele.inputs['Geometry']);ng.links.new(eq.outputs['Result'],dele.inputs['Selection']);ng.links.new(dele.outputs['Geometry'],oo.inputs['Geometry'])
hand_side=body.modifiers.new('Signature hand side','NODES');hand_side.node_group=ng;hand_side.show_render=hand_side.show_viewport=False
body.modifiers.move(len(body.modifiers)-1,len(body.modifiers)-2)
# Most bones match the original B8 rest; convert actual evaluated delta from source rest axes into target local axes.
def retarget(f):
 for o in props:o.matrix_basis=prop_rest[o.name]
 s.frame_set(int(f),subframe=f-int(f));bpy.context.view_layer.update()
 for b in r.pose.bones:
  b.rotation_mode='QUATERNION';b.rotation_quaternion=(1,0,0,0);b.location=(0,0,0);b.scale=(1,1,1)
  a=orig.pose.bones.get(b.name)
  if not a:continue
  # Derive delta from evaluated local matrix, including authored IK/constraints.
  m=a.bone.matrix_local.inverted()@a.matrix if a.parent is None else a.bone.matrix_local.inverted()@a.parent.bone.matrix_local@a.parent.matrix.inverted()@a.matrix
  loc,q,scale=m.decompose()
  k=b.bone.matrix_local.to_quaternion().inverted()@a.bone.matrix_local.to_quaternion()
  b.rotation_quaternion=k@q@k.inverted();b.location=k@loc
  # Source source compression was intentional for a few authored poses; never replace target rest scale.
  b.scale=tuple(max(.85,min(1.15,v)) for v in scale)
 bpy.context.view_layer.update()
 # Preserve original authored root/leg timing; only correct new mesh if it penetrates ground.
 boots=[o for nm,o in objs.items() if nm.startswith('Everyday | original Boot ')]
 if kind not in ('roll',):
  deps=bpy.context.evaluated_depsgraph_get()
  z=min((o.matrix_world@v.co).z for o in boots for v in o.evaluated_get(deps).data.vertices)
  if z<-.006:
   b=r.pose.bones['root'];b.location+=b.bone.matrix_local.to_3x3().inverted()@Vector((0,0,-z+.003))
   bpy.context.view_layer.update()
 # Original props follow the corresponding new palm; no change to source item timings.
 for o in props:
  if o.hide_render:continue
  side='L' if kind=='recv' else 'R';a=orig.pose.bones['hand.'+side];b=r.pose.bones['hand.'+side]
  delta=(r.matrix_world@b.matrix)@(orig.matrix_world@a.matrix).inverted()
  o.matrix_world=delta@o.matrix_world
 bpy.context.view_layer.update()
# The approved directional head cels are the same source face used for V4; use authored top/down cels for pitch.
face=R/'weatherproof'/'head';oldface=R/'animation-sources'/'Drifter-V4-Blender-Source'/'proportions'/'face'
ims=[bpy.data.images.load(str(face/f'head-source-{d}.png'),check_existing=True) for d in range(8)]
downs=[bpy.data.images.load(str(oldface/f'down-{d}.png'),check_existing=True) for d in range(8)]
scalp=bpy.data.images.load(str(oldface/'scalp.png'),check_existing=True)
fit=json.load(open(face/'face-fit.json'))['fits'];rest=H.bone.matrix_local.to_quaternion()
def headpose(d,i):
 C=s.camera.matrix_world.to_quaternion();right=C@Vector((1,0,0));up=C@Vector((0,1,0));tow=C@Vector((0,0,1))
 q=(r.matrix_world.to_quaternion()@H.matrix.to_quaternion())@rest.inverted();local=q.inverted()@tow
 view=round(math.atan2(local.x,-local.y)/(math.pi/4))%8;info=fit[view]
 tax=(info['neckAnchor'][0]-info['headPlacement'][0])/info['headSize'][0];tay=(info['neckAnchor'][1]-info['headPlacement'][1])/info['headSize'][1]
 w,h=[v/4*.02 for v in info['headSize']]
 headup=q@Vector((0,0,1));forward=q@Vector((0,1,0));angle=math.atan2(headup.dot(right),headup.dot(up))
 isscalp=kind=='roll' and 5<=i<=14 and abs(local.z)>.48
 isdown=not isscalp and view in (0,4) and forward.z<-.33
 if isscalp:angle=math.atan2(forward.dot(right),forward.dot(up))
 elif isdown:angle*=.6
 rr=right*math.cos(angle)-up*math.sin(angle);uu=right*math.sin(angle)+up*math.cos(angle)
 p=r.matrix_world@H.head
 im=ims[view]
 if isscalp:w=h=.60;tax=tay=.5;pos=p+headup*.25+tow*.105-rr*w*.5-uu*h*.5;im=scalp
 else:
  if isdown:
   im=downs[view];tax,tay=[(.50,.96),(.42,.95),(.32,.95),(.36,.94),(.50,.99),(.64,.94),(.68,.95),(.58,.95)][view]
  pos=p+tow*.115-rr*(tax*w)-uu*((1-tay)*h)+uu*.016+headup*.024
 # rain hood face aperture stays cam-relative, same approved original masks
 nd=headmat.node_tree.nodes
 if 'Hood active' in nd:
  nd['Hood active'].inputs[0].default_value=float(outfit=='rain')
 if outfit=='rain':
  masks={2:(.697,.238,.182,.283),3:(.600,.227,.240,.30),4:(.52,.237,.260,.31),5:(.400,.227,.240,.30),6:(.303,.238,.182,.283)}
  head.hide_render=view not in masks
  if view in masks:
   u,v,rx,ry=masks[view];nd['Hood aperture center'].inputs[1].default_value=(u,v,0);nd['Hood aperture inverse radius'].inputs[1].default_value=(1/rx,1/ry,0)
   pos+=tow*(.077 if view==4 else .097 if view in (3,5) else .091)
 else:head.hide_render=False
 pixel=s.camera.data.ortho_scale/s.render.resolution_x;delta=pos-s.camera.matrix_world.translation
 pos+=right*(round(delta.dot(right)/pixel)*pixel-delta.dot(right))+up*(round(delta.dot(up)/pixel)*pixel-delta.dot(up))
 for j,(x,y) in enumerate([(0,0),(w,0),(0,.64*h),(w,.64*h),(0,h),(w,h)]):head.data.vertices[j].co=(x,y,0)
 head.matrix_world=Matrix((rr,uu,tow)).transposed().to_4x4();head.matrix_world.translation=pos;tex.image=im
 # On the full diagonal tumble, orient actual original projected garment artwork locally.
 for nm,o in objs.items():
  if o.type!='MESH' or o==head:continue
  bone='pack' if 'backpack' in nm else 'foot.'+nm[-1] if 'Boot ' in nm else 'thigh.'+nm[-1] if 'Trouser leg ' in nm else 'upper_arm.'+nm[-1] if 'blue sleeve ' in nm else 'chest'
  b=r.pose.bones.get(bone)
  if not b:continue
  l=(b.matrix.to_quaternion()@b.bone.matrix_local.to_quaternion().inverted()).inverted()@tow;row=round(math.atan2(l.x,-l.y)/(math.pi/4))%8
  for m in o.data.materials:
   if not m or not m.use_nodes:continue
   ns=m.node_tree.nodes
   if 'Value' in ns and 'Value.001' in ns:
    ns['Value'].outputs[0].default_value=row;ns['Value.001'].outputs[0].default_value=0 if kind=='roll' and 4<=i<=15 else 1
def proj(v):
 q=world_to_camera_view(s,s.camera,v);return [round(q.x*128,3),round((1-q.y)*128,3)]
# Source pack rule for current 20-frame diagonal roll. Its origin travels, but the motor remains in control.
travel=[0,.006,.020,.043,.055,.080,.105,.130,.155,.180,.205,.230,.255,.280,.300,.305,.314,.318,.318,.318]
s.render.resolution_x=s.render.resolution_y=128;s.render.resolution_percentage=100;s.render.film_transparent=True;s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGBA';s.render.image_settings.compression=12;s.cycles.samples=2;s.render.use_persistent_data=True
for d in range(8):
 cam=bpy.data.objects[f'View {d}'];cam.data.ortho_scale=2.56;s.camera=cam
 dest=P/'renders'/outfit/kind/str(d);dest.mkdir(parents=True,exist_ok=True);records=[]
 for i in range(n):
  f=f0 if n==1 else f0+(f1-f0)*i/(n-1)
  if kind=='idle':f=f0
  retarget(f);headpose(d,i);bpy.context.view_layer.update()
  origin=Vector((0,travel[i] if kind=='roll' and n==20 else 0,0))
  points=[r.matrix_world@r.pose.bones['hand.'+side].head.lerp(r.pose.bones['hand.'+side].tail,.55) for side in ('R','L')];mid=(points[0]+points[1])/2
  rec=dict(anchor=proj(origin),right=proj(points[0]),left=proj(points[1]),center=proj(mid),ground=proj(Vector((points[0].x,points[0].y,0))),centerGround=proj(Vector((mid.x,mid.y,0))),handHead=proj(r.matrix_world@r.pose.bones['hand.R'].head),handTip=proj(r.matrix_world@r.pose.bones['hand.R'].tail))
  sourcepoints=[orig.matrix_world@orig.pose.bones['hand.'+side].head.lerp(orig.pose.bones['hand.'+side].tail,.55) for side in ('R','L')]
  rec['sourceGripDiff']=max((a-b).length/.02 for a,b in zip(points,sourcepoints));records.append(rec)
  file=dest/f'{i+1:03}.png'
  if not file.exists() or file.stat().st_size<100:
   s.render.filepath=str(file);bpy.ops.render.render(write_still=True)
  # Render an actual separate hand-only view for layered pet/contact poses. Retain correct alpha and anchor.
  if kind in ('petbimo','petshu','lift','carry','BimoGreetingHuman','ShuGreetingHuman'):
   handdir=P/'renders'/outfit/(kind+'_hands')/str(d);handdir.mkdir(parents=True,exist_ok=True)
   handfile=handdir/f'{i+1:03}.png'
   if not handfile.exists() or handfile.stat().st_size<100:
    saved={o.name:o.hide_render for o in objs.values() if o.type=='MESH'}
    for o in objs.values():
     if o.type=='MESH':o.hide_render=o!=body
    masks={md.name:(md.show_render,md.show_viewport) for md in body.modifiers if md.type=='NODES'}
    for md in body.modifiers:
     if md.type=='NODES' and md!=hand_side:md.show_render=md.show_viewport=not md.name.endswith(' | hands')
    hide=1 if kind in ('petbimo','petshu') or d in (5,6,7) else -1 if d in (1,2,3) else 0
    eq.inputs[3].default_value=hide;hand_side.show_render=hand_side.show_viewport=bool(hide)
    bpy.context.view_layer.update();s.render.filepath=str(handfile);bpy.ops.render.render(write_still=True)
    for o in objs.values():
     if o.type=='MESH':o.hide_render=saved[o.name]
    for md in body.modifiers:
     if md.type=='NODES':md.show_render,md.show_viewport=masks[md.name]
 (dest/'sockets.json').write_text(json.dumps(records))
 print('DIRECTION DONE',kind,outfit,d,len(records),flush=True)
print('MOTION DONE',kind,outfit,flush=True)
