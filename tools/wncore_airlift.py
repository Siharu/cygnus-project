"""blender -b -t 2 -P tools/wncore_airlift.py (from repository root).
Coordinates in aircraft space: +X nose, +Y up, +Z starboard.
"""
import bpy, bmesh, random, math
from mathutils import Vector as V
from pathlib import Path

bpy.ops.wm.read_factory_settings(use_empty=True)
rng=random.Random(31)
palette=dict(olive='535942',patch='434a39',lip='717456',steel='494f4a',
             rubber='14191b',black='090e14',canvas='383d32',amber='cd9237',
             paint='eee1b9',glass='34485e',visor='101a24',sage='252e29',
             red='af4028',led='72dbbf',bulb='ffdf9a',scarf='542023')
parts={}
group='Hull'
def batch(mat):
    if (group,mat) not in parts: parts[group,mat]=bmesh.new()
    return parts[group,mat]

def face(mat,*points):
    b=batch(mat)
    b.faces.new([b.verts.new((x,-z,y)) for x,y,z in points])

def strip(mat,a,b,closed=False):
    for i in range(0 if closed else 1,len(a)):
        face(mat,a[i-1],a[i],b[i],b[i-1])

def box(mat,x,y,z,w,h,d):
    rings=[[(x+i*w/2,y+j*h/2,z+k*d/2) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]] for k in [-1,1]]
    strip(mat,*rings,True)
    for r in rings: face(mat,*r)

def pipe(mat,a,b,r,r2=None,n=8):
    axis=(V(b)-V(a)).normalized()
    u=axis.orthogonal().normalized()
    v=axis.cross(u)
    circle=[u*math.cos(i*math.tau/n)+v*math.sin(i*math.tau/n) for i in range(n)]
    rings=[[V(c)+p*rad for p in circle] for c,rad in [(a,r),(b,r2 or r)]]
    strip(mat,*rings,True)
    for ring in rings: face(mat,*ring)

def oval(mat,x,y,z,a,b,c):
    mesh=batch(mat)
    verts=bmesh.ops.create_icosphere(mesh,subdivisions=2,radius=1)['verts']
    for vert in verts:
        i,j,k=vert.co
        vert.co=(x+a*i,-z+c*j,y+b*k)

def rail(mat,points,r):
    for a,b in zip(points,points[1:]): pipe(mat,a,b,r)

# Butt-joined transverse sections, with the cabin sides left open.
sections=[(-2.42,.26,.03,.56),(-2,.66,-.48,.8),(-1.52,.94,-.84,.95),
          (-.96,1,-.94,.98),(.55,1,-.94,.98),(1.04,.99,-.92,.94),
          (1.63,.93,-.87,.83),(2.12,.82,-.8,.59),(2.47,.63,-.67,.22),
          (2.65,.4,-.54,-.04),(2.7,.16,-.42,-.2)]
def cross(x,w,lo,hi,s):
    return [(x,lo+(hi-lo)*t,w*z*s) for t,z in
            [(0,0),(.035,.66),(.14,.92),(.28,1),(.46,1),(.84,.96),(.96,.72),(1,0)]]
for s in [-1,1]:
    rings=[cross(*sec,s) for sec in sections]
    for i,(a,b) in enumerate(zip(rings,rings[1:])):
        for j in range(7):
            if i==3 and 2<=j<=5: continue
            window=(4<=i<=5 and j==4) or (6<=i<=8 and j>=4)
            mat='glass' if window else 'patch' if j<2 else 'olive'
            strip(mat,a[j:j+2],b[j:j+2])
    for j in (4,5,7):
        rail('rubber',[r[j] for r in rings[4:10]],.04)
    for i in (4,5,6,9):
        rail('olive',rings[i][3:8],.05)
    rail('lip',[r[2] for r in rings[1:9]],.024)
    # Sliding door, split light, gasket, runners and latch
    if s < 0: box('black',-.205,.03,s*.69,1.53,1.54,.04)
    for y in [-.67,.785]:
        box('rubber',-.58,y,s*1.025,2.4,.083,.082)
        box('steel',-.58,y+.021,s*1.069,2.36,.032,.02)
        for x in [-1.69,-1.24,-.96,.56]:
            box('patch',x,y,s*.886,.094,.098,.294)
    group='Slide'
    z=s*1.033
    box('olive',-.205,-.355,z,1.52,.624,.066)
    box('olive',-.205,.682,z,1.52,.155,.066)
    for x in [-.894,.484]: box('olive',x,.281,z,.142,.65,.065)
    box('glass',-.205,.281,z,1.24,.65,.014)
    box('steel',.248,.28,z+s*.02,.018,.65,.038)
    for x in [-.826,.416]: box('rubber',x,.28,z,.046,.68,.075)
    for y in [-.04,.606]: box('rubber',-.205,y,z,1.25,.053,.075)
    box('patch',-.205,-.533,z+s*.035,1.47,.13,.015)
    box('amber',-.205,-.549,z+s*.045,1.45,.032,.012)
    box('black',.411,-.167,z+s*.04,.18,.085,.025)
    box('steel',.411,-.16,z+s*.064,.152,.032,.04)
    for i in range(16):
        for y in [-.603,.688]:
            box('lip',-.91+i*.094,y,s*1.069,.016,.016,.009)
    group='Hull'
    # Step, landing gear and compression sleeves
    rail('steel',[(-.96,-.69,s*.96),(-.87,-.94,s*1.18),(.51,-.94,s*1.18),(.57,-.69,s*.95)],.032)
    rail('rubber',[(-1.85,-1.48,s*1.07),(1.75,-1.48,s*1.07),(2.04,-1.418,s*1.07),(2.23,-1.27,s*1.07)],.064)
    for x in [-1.12,1.23]:
        rail('steel',[(x,-.8,s*.38),(x,-1.02,s*.86),(x,-1.45,s*1.07)],.065)
        pipe('patch',(x-.115,-1.46,s*1.07),(x+.115,-1.46,s*1.07),.086)
    # Pilot seat, instrument panel, passenger bench, harness webbing
    box('black',1.1,.06,s*.47,.14,1.19,.59)
    box('canvas',1.37,-.39,s*.47,.61,.17,.61)
    box('black',2.06,-.17,s*.44,.35,.45,.65)
    for i in range(5): box('led',1.877,-.06,s*(.24+i*.08),.02,.032,.052)
    box('black',-.23,.03,s*.19,1.16,1.23,.11)
    box('canvas',-.28,-.48,s*.425,.86,.18,.5)
    for x in [-.54,-.02]: box('steel',x,.06,s*.26,.049,1,.028)
    # Engine bay and louvres
    pipe('steel',(-1.31,1.09,s*.39),(-2.13,1.09,s*.42),.24,.19)
    pipe('black',(-2.13,1.09,s*.42),(-2.15,1.09,s*.42),.155)
    for i in range(9): box('rubber',-1.51+i*.094,1.106,s*.597,.054,.239,.035)
    for i in range(7): box('rubber',-1.41+i*.055,.38,s*.962,.025,.185,.035)
    for i in range(3): pipe('amber',(.76+i*.14,-.48,s*1.005),(.85+i*.14,-.26,s*1.005),.029)
face('patch',*rings[-1],*cross(*sections[-1],-1)[-2:0:-1])
box('rubber',-.21,-.663,0,1.61,.065,1.93)
box('patch',-.21,.782,0,1.61,.095,1.93)
box('black',-1.03,.02,0,.08,1.43,1.88)
# Raised doghouse and rotor transmission
for a,b in zip([(-1.78,.38,1.21),(-1.53,.6,1.36),(-.45,.6,1.38),(.27,.45,1.24)],
               [(-1.53,.6,1.36),(-.45,.6,1.38),(.27,.45,1.24),(.73,.28,.94)]):
    for s in [-1,1]:
        strip('olive',*[cross(x,w,.77,h,s) for x,w,h in [a,b]])
for y,r,h,mat in [(1.34,.32,.12,'rubber'),(1.45,.21,.09,'steel'),(1.53,.105,.25,'rubber'),(1.68,.24,.052,'steel')]:
    pipe(mat,(-.25,y,0),(-.25,y+h,0),r,n=14)
for s in [-1,1]:
    pipe('steel',(-.25,1.4,.27*s),(-.25,1.74,.16*s),.028)
# Tail boom, stabilizers and anti-collision beacon mount
pipe('olive',(-1.85,.21,0),(-5.18,.51,0),.426,.122,12)
for i in range(3):
    x=-4.46-i*.165
    y=.21-(x+1.85)*.09
    pipe('amber',(x,y,0),(x-.082,y+.007,0),.195-i*.015,.187-i*.015)
fin=[(-4.96,.42),(-5.15,-.04),(-5.33,-.03),(-5.52,1.68),(-5.22,1.68),(-4.95,.73)]
sides=[[(x,y,z) for x,y in fin] for z in [-.074,.074]]
strip('patch',*sides,True)
for side in sides: face('olive',*side)
box('amber',-5.348,1.54,0,.33,.075,.166)
box('patch',-4.3,.44,0,.42,.065,1.78)
pipe('rubber',(-5.22,.9,-.11),(-5.22,.9,.24),.1)
oval('rubber',1.95,-.78,0,.2,.195,.2)
oval('bulb',2.027,-.893,0,.134,.08,.133)
# Flight crew in silhouette, with wrap-around visor and comms boom
oval('sage',1.39,-.07,.49,.24,.38,.29)
oval('black',1.464,.313,.49,.144,.182,.14)
oval('steel',1.455,.407,.49,.205,.204,.191)
oval('visor',1.592,.402,.49,.125,.115,.183)
for s in [-1,1]:
    z=.49+s*.179
    oval('rubber',1.415,.36,z,.094,.119,.046)
    oval('patch',1.415,.36,z+.026*s,.071,.089,.039)
    rail('sage',[(1.41,.097,z),(1.56,-.137,z+.06*s),(1.87,-.008,z)],.085)
    oval('black',1.87,-.008,z,.093,.071,.074)
    pipe('rubber',(1.8,-.47,z),(1.89,.042,z),.022)
    pipe('rubber',(1.31,.21,z),(1.62,-.16,z),.026)
rail('black',[(1.41,.32,.7),(1.55,.244,.69),(1.692,.25,.593)],.014)
oval('black',1.692,.25,.593,.034,.02,.03)
group='Rider'
oval('sage',-.26,-.083,.48,.264,.35,.17)
oval('scarf',-.26,.135,.49,.235,.11,.175)
for s in [-1,1]:
    x=-.26+s*.155
    rail('black',[(x,-.29,.45),(x,-.33,.78),(x,-.61,.82)],.09)
    rail('sage',[(x+s*.09,.057,.51),(x+s*.128,-.229,.66),(x,-.227,.78)],.073)
# Stencilled pixel lettering. Chip a few corners with a repeatable seed.
letters={'W':[17,17,21,21,21,21,10],'N':[17,25,25,21,19,19,17],
'C':[14,17,16,16,16,17,14],'O':[14,17,17,17,17,17,14],
'R':[30,17,17,30,20,18,17],'E':[31,16,16,30,16,16,31],
'3':[30,1,1,14,1,1,30],'1':[4,12,4,4,4,4,14]}
def stencil(word,x,y,z,p):
    for j,ch in enumerate(word):
        for row,bits in enumerate(letters[ch]):
            for col in range(5):
                if bits & (16>>col):
                    xx=x+(j*6+col)*p*(1 if z>0 else -1)
                    yy=y-row*p
                    w=p*(.75 if rng.random()<.08 else 1.01)
                    face('paint',(xx,yy,z),(xx+w,yy,z),(xx+w,yy-p,z),(xx,yy-p,z))
for s in [-1,1]:
    group='Slide'
    stencil('WNCORE',-.241-.497*s,-.205,1.072*s,.0284)
    group='Hull'
    box('patch',-2.64,.318,.37*s,.66,.308,.03)
    stencil('31',-2.64-.165*s,.42,.39*s,.03)

for (group,mat),bm in parts.items():
    bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.00001)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    mesh=bpy.data.meshes.new(group+'_'+mat)
    bm.to_mesh(mesh)
    bm.free()
    m=bpy.data.materials.get(mat) or bpy.data.materials.new(mat)
    m.diffuse_color=[(c/255)**2.2 for c in bytes.fromhex(palette[mat])]+[1]
    mesh.materials.append(m)
    obj=bpy.data.objects.new(mesh.name,mesh)
    bpy.context.collection.objects.link(obj)
bpy.ops.wm.save_as_mainfile(filepath='/tmp/WNCORE-31.blend')
bpy.ops.export_scene.gltf(filepath=str(Path(__file__).resolve().parents[1]/'assets/game/wncore31.glb'),export_format='GLB')
