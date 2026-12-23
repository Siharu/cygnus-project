"""Bake Glowbub's native rig into eight-direction run and tooth-maw lash cells.
Usage: blender -b assets/enemies/blender_source/husks/husk_glowbub.blend -t 4 \
  --python tools/render_glowbub_special.py -- /tmp/glowbub_cells [preview]
Then: python tools/stitch_glowbub_special.py /tmp/glowbub_cells
The existing source .blend is opened read-only; the added anatomy is reproducible here.
"""
import bpy, math, sys, random
from pathlib import Path
from mathutils import Vector, Matrix
from math import sin, cos, pi

args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else ['/tmp/glowbub_cells']
out=Path(args[0]);out.mkdir(parents=True,exist_ok=True)
preview='preview' in args
scene=bpy.context.scene
rig=bpy.data.objects['Glowbub_Rig']; oldmesh=bpy.data.objects['Glowbub']
cam=scene.camera; base_scale=cam.data.ortho_scale
scene.render.engine='CYCLES';scene.cycles.samples=8;scene.cycles.use_denoising=False
scene.render.film_transparent=True;scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGBA'
scene.render.resolution_percentage=100
# Imported rig's original light and textured atlas are not replaced.
rest=bpy.data.actions['idle'];run=bpy.data.actions['run'];attack=bpy.data.actions['attack_primary']

# Prevent stretched stalk bones from inflating the head's silhouette. The child
# connection still follows the parent tip, while head and shutters keep size.
for name in ['stalk_02','dish_head','shut_top','shut_bot']:
    rig.data.bones[name].inherit_scale='NONE'

# One compact mesh for a concave organic oral cavity and hundreds of tooth tips.
# The outer hooked ring reads at native pixel resolution; the smaller rings
# suggest a writhing mass of tiny teeth rather than six cartoon fangs.
center=Vector((0,-.65,1.335));verts=[];faces=[];midx=[]
def add_face(coords,matindex=0):
    i=len(verts);verts.extend(tuple(c) for c in coords);faces.append(tuple(range(i,i+len(coords))));midx.append(matindex)
def material(name,color,roughness):
    m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*color,1);p.inputs['Roughness'].default_value=roughness
    return m
mats=[material('GLOW - deep oral tissue',(.042,.009,.013),.76), material('GLOW - wet gum',(.14,.036,.035),.57),
      material('GLOW - old enamel',(.51,.48,.39),.68),material('GLOW - stained enamel',(.28,.27,.21),.78),
      material('GLOW - inner tooth glint',(.66,.65,.56),.72)]
# Mesh is modeled in rest-pose world coordinates, with its mouth cavity
# extending slightly beyond the existing dish instead of replacing its rim.
def mouth_point(angle,r,y):return Vector((center.x+cos(angle)*.315*r,y,center.z+sin(angle)*.211*r))
for j in range(48):
    a=2*pi*j/48;b=2*pi*(j+1)/48
    for r0,r1,y0,y1,mat in [(0,.33,-.565,-.608,0),(.33,.71,-.608,-.671,0),(.71,.98,-.671,-.698,1),(.98,1.10,-.698,-.641,1)]:
        add_face([mouth_point(a,r0,y0),mouth_point(b,r0,y0),mouth_point(b,r1,y1),mouth_point(a,r1,y1)],mat)
R=random.Random(271828)
# 2,100+ staggered enamel slivers: the first two rings are conspicuously large,
# the inner rows gradually reduce in size into the shadow of the throat.
counts=[34,57,77,95,112,128,143,156,170,190,210,230,250,270]
for k,n in enumerate(counts):
    rad=1.01-k*.055
    length=(.22 if k==0 else .13 if k==1 else .078 if k<4 else .042)*(1-.22*k/14)
    for j in range(n):
        a=2*pi*(j+R.uniform(-.22,.22)+.38*(k%2))/n
        width=(2*pi/n)*R.uniform(.29,.43)
        y=-.722+(.006*k)+R.uniform(-.012,.012)
        b0=mouth_point(a-width,rad,y);b1=mouth_point(a+width,rad,y)
        back=mouth_point(a,rad+.034,y+.022);tip=mouth_point(a+R.uniform(-.012,.012),rad-length*R.uniform(.7,1.3),y-.028*(1-k*.055))
        toothmat=2 if R.random()<.57 else 3 if R.random()<.72 else 4
        add_face([b0,b1,tip],toothmat);add_face([b1,back,tip],3);add_face([back,b0,tip],toothmat)
mesh=bpy.data.meshes.new('Glowbub toothed pharynx');mesh.from_pydata(verts,[],faces);mesh.update()
maw=bpy.data.objects.new('Glowbub opened pharynx',mesh);scene.collection.objects.link(maw)
for mat in mats:mesh.materials.append(mat)
for poly,idx in zip(mesh.polygons,midx):poly.material_index=idx
vg=maw.vertex_groups.new(name='dish_head');vg.add(list(range(len(verts))),1,'REPLACE');mod=maw.modifiers.new('Native Glowbub Armature','ARMATURE');mod.object=rig
baseverts=[Vector(v.co) for v in mesh.vertices]

def maw_pose(opening):
    maw.hide_render=opening<.055
    if maw.hide_render:return
    # Unfold the circular mass inside the split dish; small early aperture
    # reveals a dark slit before the dense teeth become readable.
    for v,b in zip(mesh.vertices,baseverts):
        q=b-center
        v.co=center+Vector((q.x*(.70+.30*opening),q.y*(.35+.65*opening),q.z*(.18+.82*opening)))
    mesh.update()

def pose_bone(name,axis=None,loc=None,scale=None):
    b=rig.pose.bones[name]
    if axis is not None:b.rotation_mode='XYZ';b.rotation_euler=axis
    if loc is not None:b.location=loc
    if scale is not None:b.scale=scale

def base_action(action,frame):
    for b in rig.pose.bones:b.matrix_basis.identity()
    rig.animation_data.action=action;scene.frame_set(int(frame),subframe=frame-int(frame))
    bpy.context.view_layer.update()
    basis={b.name:b.matrix_basis.copy() for b in rig.pose.bones}
    rig.animation_data.action=None  # freeze sampled native pose; render depsgraph must not override our edits
    for b in rig.pose.bones:b.matrix_basis=basis[b.name]
    bpy.context.view_layer.update()

def run_pose(i,n):
    phase=2*pi*i/n
    base_action(run,1+20*i/n)
    # A scuttling low sprint: strong alternating diagonal leg reach, uneven
    # shoulder roll, head thrust low and irregularly flicking side to side.
    b=rig.pose.bones['body'];b.rotation_euler.x=.40+.09*sin(phase*2);b.rotation_euler.y=.095*sin(phase);b.rotation_euler.z=.12*sin(phase)
    b.location.y=-.082-.03*cos(phase*2);b.location.z=-.055-.05*sin(phase*2)**2
    for name,offs in [('fl',0),('br',0.17),('fr',pi),('bl',pi+.17)]:
        q=phase+offs;u=rig.pose.bones[name+'_u'];l=rig.pose.bones[name+'_l']
        # Keep the native gait's planted contact, exaggerate the folded recovery.
        u.rotation_euler.x*=1.30;u.rotation_euler.z+=.10*sin(q)
        l.rotation_euler.x*=1.20;l.rotation_euler.z+=.065*cos(q)
    pose_bone('stalk_01',(.30+.12*sin(phase*2+.8),.16*sin(phase*2+.3),.04*sin(phase*3)))
    pose_bone('stalk_02',(.09-.16*cos(phase*2),-.09*sin(phase*2),0))
    pose_bone('dish_head',(-.32+.14*sin(phase*2),-.08*sin(phase),.09*cos(phase*2)))
    pose_bone('shut_top',(-.13,0,0));pose_bone('shut_bot',(.13,0,0));maw_pose(0)

# Ten frames: tuck, split dish, reach, strike, and whip back; frame 6 is
# exact peak contact, frames 7-9 return to the original closed silhouette.
# tuple=(extension, opening, yaw, body lean, stalk pitch)
LASH=[(0,.02,-.10,.32,.23),(.12,.25,-.15,.32,.27),(.30,.58,-.24,.36,.40),(.58,.86,-.34,.42,.58),(.82,1,-.22,.47,.76),(1,1,-.06,.50,.87),(1,1,.13,.50,.92),(.68,.86,.30,.39,.72),(.28,.43,.20,.29,.39),(0,.02,0,.22,.12)]

def point_bone(name,start,end,cross_scale=1):
    pb=rig.pose.bones[name];rest=pb.bone.matrix_local.to_quaternion()
    direction=end-start;rest_y=rest@Vector((0,1,0))
    rot=rest_y.rotation_difference(direction.normalized())@rest
    stretch=direction.length/pb.bone.length
    pb.matrix=Matrix.Translation(start)@rot.to_matrix().to_4x4()@Matrix.Diagonal((cross_scale,stretch,cross_scale,1))
    bpy.context.view_layer.update()

def lash_pose(i):
    ext,opening,yaw,lean,pitch=LASH[i]
    # The original braced attack supplies body weight and planted feet.
    base_action(attack,[1,3,5,7,9,11,13,16,19,23][i])
    b=rig.pose.bones['body'];b.rotation_euler.x=lean;b.rotation_euler.z=yaw*.16;b.location.y=-.036-.12*ext;b.location.z=-.04-.05*ext
    bpy.context.view_layer.update()
    # Explicit curved articulated chain in armature-space. The dish reaches
    # ~1.4m local from the root at contact (the game's 2.1m hit range),
    # rather than stretching below ground or inflating its original head.
    start=rig.pose.bones['stalk_01'].head.copy()
    arch=.17*sin(pi*ext)
    mid=start+Vector((yaw*.28,-.16-.34*ext,.18+.25*ext+arch))
    head=start+Vector((yaw*.68,-.29-.83*ext,.38-.06*ext+arch))
    point_bone('stalk_01',start,mid,1-.08*ext)
    point_bone('stalk_02',mid,head,1-.15*ext)
    pb=rig.pose.bones['dish_head'];rest=pb.bone.matrix_local.to_quaternion().to_matrix().to_4x4()
    pb.matrix=Matrix.Translation(head)@Matrix.Rotation(yaw*.75,4,'Z')@Matrix.Rotation(-.31-.11*opening,4,'X')@rest
    bpy.context.view_layer.update()
    pose_bone('shut_top',(-1.25*opening,0,-.13*opening));pose_bone('shut_bot',(1.28*opening,0,.11*opening))
    maw_pose(opening)

# Match the old eight row orientations exactly (row 0 back, 4 front).
# The original 96x96 framing is enlarged without changing pixels/metre.
# Game billboard scales by cell dimensions, so feet and body do not jump.
def render_cell(kind,row,col,w,h):
    if kind=='run':run_pose(col,8)
    else:lash_pose(col)
    angle=pi/2+row*pi/4;radius=math.hypot(8.082942962,8.082942962)
    cam.location=(radius*cos(angle),radius*sin(angle),8.929009438)
    target=Vector((0,0,.8460665));cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.ortho_scale=base_scale*max(w,h)/96 # Blender ortho scale = larger image axis
    scene.render.resolution_x=w;scene.render.resolution_y=h
    bpy.context.view_layer.update()
    scene.render.filepath=str(out/f'{kind}_{row}_{col}.png');bpy.ops.render.render(write_still=True)

if preview:
    for row,col in [(4,0),(3,3),(2,6),(4,6),(5,8)]:render_cell('lash',row,col,208,160)
    for row,col in [(3,0),(3,2),(4,4)]:render_cell('run',row,col,144,144)
else:
    for row in range(8):
        for col in range(8):render_cell('run',row,col,144,144)
        for col in range(10):render_cell('lash',row,col,208,160)
