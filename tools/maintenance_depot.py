"""blender -b -t 2 --python-exit-code 1 -P tools/maintenance_depot.py
Append -- path/to/depot.blend to also save a textured editable copy.
Coordinates in the construction helpers use the game's Y-up frame.
"""
import sys
from pathlib import Path
import bpy

assets = Path(__file__).resolve().parents[1] / "assets/game"
bpy.ops.wm.read_factory_settings(use_empty=True)
verts, faces, texcoords = [], [], []

def quad(points, uv):
    i = len(verts)
    verts.extend((x,-z,y) for x,y,z in points)
    faces.append(tuple(range(i,i+4)))
    if len(uv)==4:
        u,v,U,V=uv
        uv=(u,v,U,v,U,V,u,V)
    texcoords.extend((u/394,1-v/211) for u,v in zip(uv[::2],uv[1::2]))

def front(x,X,z,y,Y,uv):
    quad([(x,Y,z),(x,y,z),(X,y,z),(X,Y,z)], transpose(uv))

def transpose(uv):
    if len(uv)==4:
        u,v,U,V=uv
        uv=(u,v,U,v,U,V,u,V)
    return (*uv[:2],*uv[6:],*uv[4:6],*uv[2:4])

def side(x,z,Z,y,Y,uv):
    quad([(x,Y,Z),(x,y,Z),(x,y,z),(x,Y,z)],transpose(uv))

iron=(131,106,136,122)
lip=(143,90,187,99,187,102,143,93)
rust=(202,116,208,147)
def box(x,X,z,Z,y,Y,uv=iron,edge=rust,top=lip):
    front(x,X,Z,y,Y,uv)
    front(X,x,z,y,Y,uv)
    side(X,z,Z,y,Y,edge)
    side(x,Z,z,y,Y,edge)
    for h,a,b in [(Y,x,X),(y,X,x)]:
        quad([(a,h,z),(a,h,Z),(b,h,Z),(b,h,z)],transpose(top))

# Gable ends. The running seam and rust streaks come from the old painted roof.
eave, peak = 4.32, 6.22
for z in [-3.05,3.05]:
    for sign in [-1,1]:
        front(0,sign*5,z,0,eave,(194,103,208,105,208,145,194,149))
        i=len(verts)
        verts.extend([(0,-z,peak), (sign*5,-z,eave), (0,-z,eave)])
        faces.append((i,i+1,i+2))
        texcoords.extend([(122/394,1-55/211),(204/394,1-98/211),(122/394,1-79/211)])
for sign in [-1,1]:
    x=sign*5
    side(x,-3.05,3.05,0,eave,(213,103,341,59,341,131,213,171))
    # Paired folded panels with a raised cap at each join.
    def sheet(a,b,lift):
        def point(t,z):
            return (sign*5.26*t,6.32-2.09*t+lift,z)
        def pixel(t,back):
            return (262+78*t,10+44*t) if back else (125+87*t,50+46*t)
        quad([point(a,3.32),point(a,-3.32),point(b,-3.32),point(b,3.32)],
             (*pixel(a,False),*pixel(a,True),*pixel(b,True),*pixel(b,False)))
    sheet(0,1,0)
    for j in range(1,20):
        sheet(j/20,j/20+.008,.025)
    for z in [-3.32,3.32]:
        quad([(0,6.32,z),(sign*5.26,4.23,z),(sign*5.26,4.06,z),(0,6.15,z)],
             (121,50,211,96,211,100,121,54))
    side(sign*5.26,-3.32,3.32,4.04,4.23,(212,96,341,53,341,58,212,101))
box(-.09,.09,-3.37,3.37,6.23,6.39,iron,lip)
# Rusted shutter guides, lintels, thresholds and a dark finger-width gap.
for i,(x,X) in enumerate([(-3.48,-.45),(.67,3.76)]):
    lower=.04 if i else .21
    front(x,X,3.065,0,3.74,(267,99,274,107))
    front(x,X,3.09,lower,3.66,[(83,84,119,92,119,160,83,152),
                               (154,101,189,110,189,180,154,171)][i])
    box(x-.14,X+.14,3.04,3.19,3.63,3.9,lip)
    box(x,X,3.08,3.16,lower,lower+.08,lip)
    for p in (x,X):
        box(p-.08,p+.08,3.04,3.16,0,3.66,(144,96,149,170))
    box(x,X,3.18,4.05,0,.035,iron,rust,(70,161,114,172,95,181,51,171))
front(-5,-3.55,3.08,0,4.31,(40,73,69,77,69,155,40,151))
front(-.37,.58,3.08,0,4.31,(125,86,142,89,142,170,125,166))
box(-.28,.31,3.07,3.19,1.33,2.12,(128,121,142,137))
box(-.38,.38,3.07,3.16,4.35,4.98,(113,61,128,74))
for x in [-3.82,-.17,4.04]:
    box(x-.105,x+.105,3.12,3.27,0,1.21,(187,154,194,182))
# Caged lamps, drain pipes, and compressor along the east wall.
box(-4.47,-4.01,3.08,3.27,2.48,3.09,(50,90,63,108))
box(5,5.21,1.51,1.97,2.53,3.13,iron,(231,101,245,119))
for z in [-2.93,2.91]:
    box(4.96,5.12,z-.075,z+.075,0,4.12,rust,iron)
box(5,5.94,-2.74,-1.13,0,2.14,(325,106,344,111,344,162,325,157),
    (345,111,365,104,365,157,345,162),(325,102,345,96,365,102,345,110))
for y in [.22,1.85]:
    box(5,5.96,-2.76,-1.11,y,y+.075,lip,lip)
for z in [-.94,2.42]:
    box(5.7,5.89,z-.09,z+.09,0,1.46,(267,143,271,173))
for h in [.38,1.21]:
    box(5.72,5.85,-.94,2.42,h,h+.105,iron,(267,166,318,151,318,155,267,171))
# Rooftop extraction housings and flues seated into the slope.
for z in [-2.1,1.53]:
    box(-2.03,-1.01,z-.59,z+.59,5.25,6.38,(132,28,150,34,150,43,132,38),
        (151,33,168,27,168,36,151,42),(131,25,154,19,170,23,150,31))
    box(-1.96,-1.08,z-.54,z+.54,6.38,6.49,lip,lip,(47,37,64,31,76,34,60,40))

mesh=bpy.data.meshes.new('Depot shell and fittings')
mesh.from_pydata(verts,[],faces)
mesh.update()
uv=mesh.uv_layers.new()
for loop in mesh.loops:
    uv.data[loop.index].uv=texcoords[loop.vertex_index]
obj=bpy.data.objects.new('Maintenance depot',mesh)
bpy.context.collection.objects.link(obj)
# Three.js supplies the existing atlas, day/night tint and stencil at runtime.
bpy.ops.export_scene.gltf(filepath=str(assets/'maintenance_depot.glb'),
                          export_materials='NONE',export_normals=False,export_texcoords=True)
if '--' in sys.argv:
    mat=bpy.data.materials.new('Painted steel')
    mat.use_nodes=True
    tex=mat.node_tree.nodes.new('ShaderNodeTexImage')
    tex.image=bpy.data.images.load(str(assets/'bld_maintenance_depot.png'))
    tex.image.pack()
    tex.interpolation='Closest'
    mat.node_tree.links.new(tex.outputs[0],mat.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    mesh.materials.append(mat)
    bpy.ops.wm.save_as_mainfile(filepath=sys.argv[sys.argv.index('--')+1])
