"""Run blender -b -t 5 -P tools/watchtower.py to bake the ranger tower.
Requires ImageMagick convert. Camera matches the station sprite projection. Local south is the climb side.
"""
import bpy, math, random, os, subprocess
from pathlib import Path
from mathutils import Vector
from math import pi
bpy.ops.wm.read_factory_settings(use_empty=True)
rng=random.Random(101)
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=int(os.getenv('TOWER_SAMPLES','24'))
scene.cycles.max_bounces=3
scene.cycles.use_denoising=False
scene.render.film_transparent=True
scene.render.resolution_x=199*3
scene.render.resolution_y=274*3
scene.render.resolution_percentage=100
scene.world=bpy.data.worlds.new('Overcast')
scene.world.color=(.39,.45,.55)
scene.view_settings.view_transform='Standard'

def rgb(h):
    return [pow(c/255,2.2) for c in bytes.fromhex(h)]+[1]
def finish(name,low,high,scale=6,grain=(1,1,1),lit=0):
    m=bpy.data.materials.new(name)
    m.diffuse_color=rgb(high)
    m.use_nodes=True
    nodes=m.node_tree.nodes
    link=m.node_tree.links.new
    def node(kind,x):
        a=nodes.new('ShaderNode'+kind)
        a.location=(x,400)
        return a
    tex=node('TexCoord',-1100)
    mul=node('VectorMath',-880)
    mul.operation='MULTIPLY'
    mul.inputs[1].default_value=grain
    link(tex.outputs['Object'],mul.inputs[0])
    noise=node('TexNoise',-640)
    noise.inputs['Scale'].default_value=scale
    link(mul.outputs[0],noise.inputs['Vector'])
    ramp=node('ValToRGB',-420)
    for element,pos,h in zip(ramp.color_ramp.elements,[.34,.64],[low,high]):
        element.position=pos
        element.color=rgb(h)
    link(noise.outputs[0],ramp.inputs[0])
    shader=nodes['Principled BSDF']
    link(ramp.outputs[0],shader.inputs['Base Color'])
    if lit:
        link(ramp.outputs[0],shader.inputs['Emission Color'])
        shader.inputs['Emission Strength'].default_value=lit
    return m

iron=finish('Oxidized posts','382b29','79604a')
rim=finish('Bare edges','524639','ad9470',10)
tar=finish('Pitch','10161a','353032')
roof=finish('Galvanized roof','1d252c','626368',3,(1,1,.4))
tin=finish('Standing seams','4f5153','a5a09a')
rust=finish('Red oxide','462923','a65e39')
pine=finish('Timber','2c2522','846344',5,(3,3,.25))
sage=finish('Old green stain','202526','62624a',5,(4,4,.4))
pal=finish('Faded ochre','7f4324','f3bf5f')
glass=finish('Smoky glass','091217','465963',2,(.5,.5,2))
lamp=finish('Lamplight','884622','ffcd74',2,lit=1.35)
stone=finish('Spalled concrete','373634','988675')
leaf=finish('Moss','172419','727139')
red=finish('Insulator','6c251b','e26537')
def obj(mesh,m,p,name):
    o=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(o)
    o.location=p
    mesh.materials.append(m)
    return o
def mesh(name,m,p,vs,fs):
    data=bpy.data.meshes.new(name)
    data.from_pydata(vs,[],fs)
    return obj(data,m,p,name)
def box(m,p,w,d,h,bevel=0):
    vs=[(i*w/2,j*d/2,k*h/2) for k in [-1,1] for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    fs=[(3,2,1,0),(4,5,6,7)]+[(i,(i+1)%4,4+(i+1)%4,4+i) for i in range(4)]
    o=mesh(m.name,m,p,vs,fs)
    if bevel:
        b=o.modifiers.new('Edge wear','BEVEL')
        b.width=bevel
    return o
def beam(m,a,b,w,d=None):
    v=Vector(b)-Vector(a)
    o=box(m,(Vector(a)+Vector(b))/2,w,d or w,v.length,.009 if w>.105 else 0)
    o.rotation_euler=v.to_track_quat('Z','Y').to_euler()
    return o
def drum(m,p,r,h):
    bpy.ops.mesh.primitive_cylinder_add(vertices=12,radius=r,depth=h,location=p)
    o=bpy.context.object
    o.data.materials.append(m)
    return o

# Tapered cross-braced frame. Keep every footing inside the existing collider.
for i in [-1,1]:
    for j in [-1,1]:
        x,y=1.89*i,1.89*j
        box(stone,(x,y,.16),.58,.58,.32,.048)
        box(tar,(x,y,.355),.48,.48,.09)
        beam(iron,(x,y,.38),(1.35*i,1.35*j,7.68),.25)
        for z in [.59,3.88,7.32]:
            t=1.92-.074*z
            box(tar,(i*t,j*t,z),.32,.32,.28,.015)
            box(rim,(i*t,j*t,z+.09),.345,.345,.055)
for k in range(4):
    def side(x,r,z):
        return [(x,-r,z),(r,x,z),(-x,r,z),(-r,-x,z)][k]
    def plank(m,x,r,z,w,d,h):
        o=box(m,side(x,r,z),w,d,h)
        o.rotation_euler.z=k*pi/2
        return o
    for z,t in [(.74,1.865),(3.9,1.63),(7.36,1.39)]:
        beam(iron,side(-t,t,z),side(t,t,z),.15)
        beam(rim,side(-t,t,z+.08),side(t,t,z+.08),.043)
    for z,t,u in [(.8,1.84,1.62),(3.98,1.62,1.37)]:
        for sign in [-1,1]:
            beam(iron,side(-sign*t,t-.1*sign,z),side(sign*u,u-.1*sign,z+3.3),.105)
            beam(iron,side(sign*1.49,1.48,6.34),side(sign*2.17,2.14,7.63),.135)
    # Gallery trim, cable rail and gate above the ladder
    plank(tar,0,2.244,7.76,4.55,.12,.32)
    plank(rim,0,2.31,7.86,4.6,.057,.062)
    for n in range(6):
        x=-2.2+.88*n
        plank(iron,x,2.22,8.42,.073,.075,1.06)
        if n<5 and (k!=0 or n!=1):
            plank(iron,x+.44,2.22,8.45,.88,.05,.05)
            plank(rim,x+.44,2.22,8.94,.91,.074,.08)
    for n in range(17):
        x=(n-8)*.19
        plank(rng.choice([sage,sage,pine]),x,1.59,8.49,.177,.095,1.14)
        plank(pine,x,1.59,10.46,.178,.09,.25)
    for z in [8.07,9.02,10.39]:
        plank(iron,0,1.648,z,3.36,.125,.114)
    for n in range(4):
        x=(n-1.5)*.76
        plank(lamp if (k,n) in [(0,3),(1,0)] else glass,x,1.583,9.71,.749,.075,1.25)
        plank(tar,x,1.635,9.98,.74,.035,.054)
        if n==1 or n==2: plank(tar,x,1.632,9.68,.044,.05,1.21)
    for x in [-1.54,-.76,0,.76,1.54]:
        plank(tar,x,1.62,9.7,.09,.135,1.34)
    plank(tar,1.59,1.59,9.29,.155,.16,2.7)
    plank(rim,0,1.67,9.1,3.4,.17,.055)
    # Slatted covers on the windward windows, diagonal latch and sill flashing.
    if k in (0,1):
        x=-1.14 if k==0 else 1.14
        for n in range(5 if k==1 else 3):
            plank(sage if n%2 else pine,x,1.694,9.21+.154*n,.73,.077,.134)
        beam(tar,side(x-.32,1.74,9.14),side(x+.32,1.74,9.55+.25*k),.06)
        for x in [-.76,0,.76]:
            plank(rim,x,1.696,9.4,.035,.037,.55)
    # Hip roof, rolled seams, repairs and drip edge
    edge=1.99
    for n in range(-6,7):
        x=n*.306
        end=edge-abs(x)
        a=side(x,edge,10.69)
        b=side(x,abs(x),10.69+end*.49)
        beam(tin if n%3 else rust,a,b,.048)
    mesh('Sheet',roof,(0,0,0),[side(-edge,edge,10.67),side(edge,edge,10.67),(0,0,11.645)],[(0,1,2)])
    beam(iron,side(-edge,edge,10.69),(0,0,11.68),.095)
    plank(tar,0,edge,10.6,4.04,.105,.16)
    plank(rim,0,edge+.055,10.67,4,.045,.045)
box(pine,(0,0,7.82),4.49,4.49,.23)
box(tar,(0,0,9.26),3.13,3.13,2.59)
# Access ladder on the side of the interaction prompt.
for x in [-1.25,-.52]:
    beam(rim,(x,-2.12,.16),(x,-2.18,8.98),.087)
    for z in [.5,3.9,7.7]:
        beam(tar,(x,-2.18,z),(x,-1.5,z),.085)
for n in range(22):
    beam(iron,(-1.24,-2.17,.32+n*.348),(-.54,-2.17,.32+n*.348),.068)
for x in [-1.25,-.52]:
    box(pal,(x,-2.18,8.68),.094,.096,.42)
# Mast, wind indicator, field radio cable and utility cabinet.
for x,y,h in [(2.11,.55,12.95),(-2.14,-1.81,11.8)]:
    drum(tar,(x,y,(h+7.77)/2),.058,h-7.77)
    for z in [9,10.59,h-.33]: drum(rim,(x,y,z),.097,.095)
    drum(red,(x,y,h),.076,.18)
    for n in range(3):
        z=h-.59-n*.23
        beam(tin,(x-.29,y,z),(x+.29,y,z),.039)
for n in range(14):
    def cable(t): return (1.49+.36*t,-1.52-.38*t-.19*math.sin(t*pi),7.68-6.8*t)
    beam(tar,cable(n/14),cable((n+1)/14),.041)
box(roof,(1.6,-.75,.69),.65,.84,1.38,.055)
box(tin,(1.6,-.75,1.41),.73,.89,.07)
for z in [.35,.45,.55]: box(tar,(1.936,-.74,z),.035,.52,.036)
box(pal,(1.94,-.75,1.07),.04,.32,.19)
for x,y in [(-1.89,-1.89),(1.89,-1.89),(1.89,1.89)]:
    for i in range(43):
        a=rng.random()*2*pi
        v=Vector((x+.44*math.cos(a),y+.44*math.sin(a),.015))
        beam(leaf,v,v+Vector((.175*math.cos(a),.175*math.sin(a),rng.uniform(.06,.48))),rng.uniform(.035,.09),.028)

# A spare cable coil on the railing and conduit down the service leg.
for i in range(3):
    bpy.ops.mesh.primitive_torus_add(major_radius=.256+i*.027,minor_radius=.043,
        major_segments=14,minor_segments=6,location=(2.31+i*.042,-.95,8.39),
        rotation=(0,pi/2,0))
    bpy.context.object.data.materials.append(tar if i!=1 else iron)
box(rim,(2.34,-.95,8.77),.23,.112,.42)
beam(tar,(1.91,-1.74,.32),(1.38,-1.24,7.62),.071)
for z in [1.21,2.94,4.54,6.15]:
    box(rim,(1.955-.075*z,-1.776+.069*z,z),.15,.173,.066)
# Vented field battery and lidded drum. Leave the ladder approach clear.
drum(sage,(-1.75,-1.05,.68),.392,1.36)
for z in [.08,.49,.94,1.33]: drum(iron,(-1.75,-1.05,z),.418,.075)
drum(rim,(-1.75,-1.05,1.38),.374,.036)
drum(tar,(-1.75,-1.24,1.416),.064,.043)
# Roof cap, patched corners, lightning rod and guy lines.
drum(iron,(0,0,11.68),.136,.154)
drum(tar,(2.11,.55,13.36),.029,.87)
for x in [-.94,1.08]:
    beam(tar,(2.11,.55,11.66),(2.16,x,8.96),.028)
for n in range(11):
    x=rng.uniform(.26,1.6)
    y=rng.uniform(-x,x)
    o=box(rust,(x,y,11.659-x*.49),.107,.092,.021)
    o.rotation_euler.y=.455

def sun(rot,energy,col):
    bpy.ops.object.light_add(type='SUN',rotation=rot)
    l=bpy.context.object.data
    l.energy=energy
    l.angle=.18
    l.color=col
sun((.55,-.55,-.1),3.1,(1,.83,.65))
sun((-.7,.4,.4),1.2,(.71,.81,1))
bpy.ops.object.camera_add(location=(23,-23,5.72+23))
cam=scene.camera=bpy.context.object
cam.rotation_euler=(Vector((0,0,5.72))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO'
cam.data.ortho_scale=13.5
bpy.ops.wm.save_as_mainfile(filepath='/tmp/Watchtower.blend')
scene.render.filepath='/tmp/watch-render.png'
bpy.ops.render.render(write_still=True)

# Pixel bake: resolve oversampling, deepen the blacks and ink only exposed
# silhouette pixels. Keep the open lattice for the game's shadow projection.
dst=Path(__file__).resolve().parents[1]/'assets/game/ranger_tower_blender.png'
subprocess.run(['convert',scene.render.filepath,'-filter','Lanczos','-resize','199x274!',
                '-channel','RGB','-level','7%,98%,.90','-unsharp','0x.75+1.15+.018','+channel',
                '(', '+clone','-channel','A','-morphology','Dilate','Diamond:1','+channel',
                '-fill','#100f12','-colorize','100%',')','+swap','-compose','Over','-composite',
                '-strip','PNG32:'+str(dst)],check=True)
