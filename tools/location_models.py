"""blender -b -t 2 --python-exit-code 1 -P tools/location_models.py
Optional -- file.blend saves an editable, named source library.
Construction coordinates use X east, Z south, Y up. Origins sit on the floor.
"""
import bpy, math, random, sys
from pathlib import Path
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
root=Path(__file__).resolve().parents[1]/'assets/game/locations'
rng=random.Random(314)
palette='181c20 303337 4b5353 737973 b6af95 d9caaa 473530 694938 946944 b88c56 3b4335 565f46 79805d 572929 9f4132 c36340 d4a145 314449 496862 748b80 192b36 365569 668694 b5caca 5c514b 807261 a39177 312826 39424c 694c38 453e3c 273037 947354 505633 757247 353c26 eb9b45 f8cf76'.split()
mats=[]
for code in palette:
    m=bpy.data.materials.new('paint_'+code)
    m.diffuse_color=tuple((int(code[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)
    m.roughness=.91
    mats.append(m)
verts,faces,colors=[],[],[]
def face(points,c):
    faces.append(tuple(range(len(verts),len(verts)+len(points))))
    verts.extend((x,-z,y) for x,y,z in points)
    colors.append(c)
def tube(a,b,r,c,n=8,r2=None):
    a,b=Vector(a),Vector(b)
    w=(b-a).normalized()
    u=w.orthogonal().normalized()
    v=w.cross(u)
    ring=[u*math.cos(i*math.tau/n)+v*math.sin(i*math.tau/n) for i in range(n)]
    left=[a+t*r for t in ring];right=[b+t*(r2 if r2 is not None else r) for t in ring]
    face(left[::-1],c);face(right,c)
    for i in range(n):face([left[i-1],left[i],right[i],right[i-1]],c)
def box(x,y,z,w,h,d,c,roll=0):
    co,si=math.cos(roll),math.sin(roll)
    p=[(x+i*w*co-j*h*si,y+i*w*si+j*h*co,z+k*d) for k in [-.5,.5] for j in [-.5,.5] for i in [-.5,.5]]
    for ids in [(0,2,3,1),(4,5,7,6),(0,4,6,2),(1,3,7,5),(0,1,5,4),(2,6,7,3)]:face([p[i] for i in ids],c)
def legs(w,d,h,c,th=.055):
    for x in [-w/2,w/2]:
        for z in [-d/2,d/2]:box(x,h/2,z,th,h,th,c)
def latch(x,y,z,s=1):
    box(x,y,z,.14*s,.17*s,.044*s,1)
    box(x,y,z+.025*s,.1*s,.1*s,.035*s,4)
    box(x,y,z+.045*s,.061*s,.042*s,.01*s,0)
def finish(name,bevel=.009):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    ids=sorted(set(colors))
    for k in ids:mesh.materials.append(mats[k])
    for f,i in zip(mesh.polygons,colors):f.material_index=ids.index(i)
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    if bevel:
        mod=obj.modifiers.new('Edge wear','BEVEL')
        mod.width=bevel;mod.segments=1;mod.use_clamp_overlap=False
    verts.clear();faces.clear();colors.clear()
def cross(x,y,z,s,c):
    box(x,y,z,s,s*.32,.035,c);box(x,y,z+.002,s*.32,s,.035,c)
def bars(x,y,z,c,n=6):
    for i in range(n):box(x+i*.038,y,z,.018,.085,.012,c)
# Issue kit, packed and unfolded. Straps, gussets, pull tabs, stitched pockets.
def pouch():
    box(0,.39,0,1.13,.75,.49,10)
    box(0,.405,.02,1.08,.73,.51,11)
    box(0,.36,.272,1,.57,.13,10)
    box(0,.36,.289,.96,.52,.13,12)
    for x in [-.58,.58]:
        box(x,.285,0,.17,.52,.42,11)
        box(x,.484,0,.19,.13,.46,10)
        for h in [.14,.245]:box(x,h,.01,.19,.048,.44,7)
    for x in [-.38,.38]:
        box(x,.406,0,.128,.82,.76,6);box(x,.411,.005,.093,.819,.77,8)
        latch(x,.38,.396,1.18)
    for i in range(16):box(-.28+.037*i,.18,.361,.019,.009,.01,5)
    box(0,.445,.369,.48,.247,.03,1);box(0,.445,.39,.44,.212,.02,7)
    box(-.14,.447,.405,.086,.137,.01,16);bars(-.046,.45,.41,5,5)
    for x in [-.18,.18]:box(x,.86,-.014,.067,.19,.116,6)
    box(0,.952,-.014,.42,.065,.116,8)
pouch();finish('fieldkit',.016)
box(0,.08,0,1.73,.16,1.06,10)
box(0,.16,0,1.63,.07,.94,7)
box(0,.68,-.5,1.73,1.16,.13,10);box(0,.68,-.427,1.58,1.04,.08,11)
for x in [-.73,.73]:box(x,.72,-.354,.08,1,.06,8)
for i in range(3):
    x=-.48+i*.36
    box(x,.79,-.35,.32,.59,.06,4+i%2)
    box(x,.98,-.309,.25,.03,.02,14)
    bars(x-.1,.87,-.307,7)
box(-.12,.51,-.28,1.14,.39,.13,10)
box(-.12,.665,-.2,1.17,.054,.045,12)
for x in [.49,.57]:
    tube((x,.34,-.25),(x,1.05,-.25),.035,16)
    tube((x,1.05,-.25),(x,1.15,-.25),.035,5,8,.003)
box(.54,.57,-.24,.22,.09,.13,6)
for x in [-.49,.55]:
    tube((x-.22,.42,.09),(x+.22,.42,.09),.212,8 if x<0 else 5,16)
    for off in [-.135,.135]:tube((x+off,.42,.09),(x+off+.056,.42,.09),.222,6,16)
box(.04,.284,.07,.53,.16,.56,13);box(.04,.39,.07,.46,.06,.51,14)
box(.04,.425,.07,.25,.018,.08,5);box(.04,.426,.07,.08,.017,.25,5)
for x in [-.59,.59]:latch(x,.1,.545)
finish('fieldkit_open')
# Individually identifiable sealed foods.
for name,c,accent in [('bean_stew',14,16),('salt_fish',21,23)]:
    tube((0,.02,0),(0,.81,0),.36,c,20)
    for y in [.02,.79]:tube((0,y,0),(0,y+.036,0),.377,3,20)
    tube((0,.827,0),(0,.837,0),.29,2,20)
    for radius,y,paint in [(.345,.829,1),(.328,.834,3),(.3,.84,2),(.245,.843,3)]:
        tube((0,y,0),(0,y+.007,0),radius,paint,24)
    for x in [-.065,.065]:box(x,.864,.078,.033,.022,.24,4)
    for z in [-.034,.18]:box(0,.864,z,.141,.021,.038,4)
    tube((0,.85,-.037),(0,.89,-.037),.048,1,10)
    for y in [.09,.199,.6,.726]:tube((0,y,0),(0,y+.013,0),.367,27,24)
    for j in range(9):
        a=.78+j*.068
        tube((.363*math.sin(a),.232,.363*math.cos(a)),(.363*math.sin(a),.30+.054*(j%3),.363*math.cos(a)),.009,5,4)
    for y in [.14,.61]:tube((0,y,0),(0,y+.068,0),.364,accent,20)
    if c==14:
        for x,y in [(-.13,.37),(0,.45),(.1,.31)]:box(x,y,.355,.14,.1,.035,5,.38)
    else:
        box(0,.42,.36,.33,.126,.04,5);box(-.182,.42,.348,.12,.18,.03,5,.5);box(.116,.445,.386,.036,.036,.02,0)
    finish(name,.005)
for name,c,band in [('oat_crackers',9,13),('dried_apples',11,16)]:
    box(0,.42,0,.64,.73,.25,c)
    for y in [.05,.79]:
        box(0,y,0,.7,.093,.18,c)
        for i in range(12):box(-.303+i*.055,y,.095,.018,.075,.018,7)
    box(0,.46,.13,.605,.43,.023,band);box(0,.61,.15,.5,.056,.02,5)
    if c==9:
        for x in [-.12,.09]:box(x,.41,.161,.19,.2,.025,5,.22)
        bars(-.2,.164,.135,6)
    else:
        for x in [-.06,.06]:tube((x,.397,.14),(x,.397,.17),.099,5)
        box(0,.5,.17,.03,.089,.02,6,.25)
    finish(name)
# Freestanding props.
def locker(c,accent):
    box(0,.95,0,1.24,1.9,.55,1)
    for x in [-.31,.31]:
        box(x,.96,.016,.592,1.82,.566,c)
        for y in [.22,.29,1.48,1.55,1.62]:box(x,y,.306,.34,.026,.024,1)
        box(x,1.29,.308,.2,.082,.025,accent)
        latch(x+.19,.92,.31,.61)
for name,c,a in [('kit_lockers',10,16),('corridor_lockers',18,5)]:
    locker(c,a);finish(name)
for name,c in [('munitions_case',10),('aid_chest',19)]:
    box(0,.34,0,1.32,.64,.77,c);box(0,.62,0,1.39,.14,.83,c+1)
    for x in [-.54,.54]:
        box(x,.35,0,.08,.71,.84,2);latch(x,.514,.44)
    if c==19:cross(0,.31,.394,.32,5)
    else:bars(-.2,.31,.39,16,10)
    finish(name)
for name,c in [('bunk',10),('ward_bed',19),('camp_cot',10)]:
    h=1.84 if name=='bunk' else .86 if c==19 else .48
    legs(1,2,h,3)
    for y in ([.42,1.42] if h>1 else [.39]):
        box(0,y,0,1.06,.105,2.06,2);box(0,y+.103,0,.96,.14,1.94,4)
        box(0,y+.19,.28,.989,.11,1.41,c)
        box(0,y+.23,.7,1,.05,.18,5 if c==19 else 8)
        # A tucked pillow with a pressed centre and wrinkled duvet.
        def pillow(i,j):
            u=i/5-1;v=j/3-1
            lift=(1-u*u)*(1-v*v)
            return (u*(.42-.038*v*v),y+.209+.134*math.sqrt(max(0,lift))-.061*lift**5+.015*math.sin(i*7+j*4),-.714+v*(.22-.036*u*u))
        for i in range(10):
            for j in range(6):
                face([pillow(i,j),pillow(i,j+1),pillow(i+1,j+1),pillow(i+1,j)],4 if (i+j*7)%13==0 else 5)
        box(0,y+.19,-.714,.769,.071,.374,4)
        def cover(i,j):
            x=i/8-1;z=j/11
            return (x*.505,y+.25+.03*math.cos(i*1.6+z*3)*(.5+.5*x*x)+.013*math.sin(j*1.4+i*.34),-.32+z*.785)
        for i in range(16):
            for j in range(11):
                face([cover(i,j),cover(i,j+1),cover(i+1,j+1),cover(i+1,j)],c)
        for i in range(6):
            for j in range(3):
                fabric=[6,7,8,9,13,14][(i*5+j*7)%6] if name=='camp_cot' else c
                box((i-2.5)*.165,y+.257,.537+j*.145,.164,.039,.14,fabric)
        for side in [-1,1]:
            for j in range(7):
                box(side*.493,y+.092,.1+j*.127,.046,.27+.081*math.sin(j*2),.128,c)
        box(0,y+.26,-.35,.978,.073,.12,4 if name=='ward_bed' else 8)
    if h>.8:
        for z in [-1,1]:
            for y in [h-.16,h]:box(0,y,z,1.05,.057,.056,3)
    if c==19:
        for x in [-.5,.5]:
            for z in [-1,1]:tube((x-.05,.095,z),(x+.05,.095,z),.1,1)
        box(0,.73,1,.29,.19,.05,18)
    if h>1:
        for i in range(5):box(.54,.27+i*.26,.52,.06,.055,.58,3)
        for z in [.23,.81]:box(.54,.88,z,.06,1.69,.06,3)
    finish(name)
# Mess and classroom furniture
for name,w,d,h,c in [('pupil_desk',1.03,.67,.76,9),('mess_table',2.3,.98,.84,8),('field_radio',1.66,.86,.81,7),('chair',.51,.55,.46,8)]:
    legs(w-.13,d-.13,h,2)
    for i in range(4):box(0,h,(i-1.5)*d/4,w,.085,d/4-.01,c)
    if name=='chair':
        for x in [-.19,.19]:box(x,.7,-.22,.04,.58,.043,2)
        for y in [.79,.94]:box(0,y,-.23,.51,.116,.053,8)
    if name=='pupil_desk':
        box(0,.599,0,.88,.192,.57,7)
        box(.14,.84,.02,.35,.055,.447,21);box(.14,.872,.04,.18,.012,.09,4)
        box(-.2,.822,0,.03,.03,.306,16)
    if name=='field_radio':
        box(-.2,1.11,0,.92,.5,.46,10);box(-.2,1.11,.249,.816,.4,.06,1)
        box(-.34,1.18,.287,.35,.107,.02,12)
        for i in range(6):box(-.53+i*.065,1.02,.287,.03,.12,.021,2)
        for x in [.08,-.052]:tube((x,1.06,.27),(x,1.06,.34),.058,4)
        tube((-.56,1.28,0),(-.62,2.09,0),.018,1)
        for i in range(3):box(.51,.88+.06*i,0,.365,.058,.48,4 if i%2 else 7)
    finish(name)
box(0,1.14,0,2.52,1.28,.095,7);box(0,1.15,.056,2.39,1.14,.04,17)
box(0,.54,.114,2.52,.06,.19,8)
for x in [-1.12,1.12]:box(x,.49,0,.067,.98,.065,7)
for i in range(4):
    for j in range(6-i):box(-.97+j*.17,1.51-i*.18,.082,.113,.012,.008,4,.08*math.sin(j))
for i in range(5):box(.39+i*.092,1.35,.083,.019,.32,.01,5,.06 if i!=4 else -1)
finish('class_board',.003)
for y in [.32,.76,1.2,1.64]:
    box(0,y,0,1.48,.08,.41,7)
    for i in range(12):
        if rng.random()>.19:
            h=rng.uniform(.235,.37)
            box(-.61+i*.106,y+.04+h/2,0,.087,h,.31,rng.choice([6,13,10,8,21]))
            box(-.61+i*.106,y+.128,.16,.087,.024,.017,4)
for x in [-.74,.74]:box(x,1,0,.07,2,.42,6)
box(0,2,0,1.54,.09,.47,7);finish('bookcase')
# Med gear
tube((0,0,0),(0,2,0),.026,3)
for i in [-1,1]:
    tube((0,.12,0),(i*.3,.045,0),.03,2)
    tube((0,.12,0),(0,.045,i*.3),.03,2)
box(0,1.96,0,.51,.032,.035,3)
box(.17,1.69,0,.208,.38,.098,23);box(.17,1.68,.056,.135,.125,.022,4)
tube((.17,1.52,0),(.21,.92,.11),.012,19)
finish('iv_pole',.004)
legs(.79,.51,1,3)
for y in [.16,.93]:box(0,y,0,.91,.07,.61,3)
for y in [.44,.71]:
    box(0,y,0,.792,.24,.52,18)
    box(0,y,.28,.22,.044,.07,4)
box(0,1.19,0,.65,.45,.365,4);box(0,1.19,.19,.57,.376,.035,20)
for x,y,t in [(-.19,1.18,0),(-.09,1.23,1.2),(-.04,1.21,-1.22),(.02,1.17,.6),(.12,1.19,0)]:
    box(x,y,.216,.13,.019,.01,12,t)
finish('triage_cart',.004)
for i in range(4):
    x=(i%2-.5)*.51;z=(i//2-.5)*.51
    tube((x,.025,z),(x,.7,z),.226,10,12)
    for y in [.041,.18,.55,.689]:tube((x,y,z),(x,y+.032,z),.242,2,12)
    tube((x+.115,.71,z),(x+.115,.738,z),.043,8)
finish('fuel_drums')
for i in range(3):
    for j in range(4-i%2):box((j-(3-i%2)/2)*.62,.144+i*.266,0,.61,.28,.53,25 if (i+j)%2 else 26,.012*(j-1))
finish('sandbags',.063)
for x in [-.47,.47]:box(x,.32,0,.11,.64,.61,6)
for i in range(3):box(0,.68,.18*(i-1),1.46,.093,.169,8)
finish('log_bench')
for i in range(11):
    a=i*math.tau/11
    box(math.sin(a)*.62,.134,math.cos(a)*.62,.29,rng.uniform(.19,.32),.31,24+i%2)
tube((0,.002,0),(0,.06,0),.57,1,14)
for i in [-1,1]:tube((-.38,.11,-i*.32),(.38,.17,i*.32),.105,27)
for i in [-1,1]:tube((i*.63,0,0),(0,1.43,0),.044,7)
tube((0,1.42,0),(0,.86,0),.016,2)
tube((0,.48,0),(0,.87,0),.3,1,16);tube((0,.86,0),(0,.905,0),.317,3,16)
finish('fire_ring')
# 2.5 m square surfaces and wall sections with matching trim.
zones=[('army',10,25,2),('camp',7,8,10),('hospital',18,5,19),('school',17,26,13)]
for name,low,high,roof in zones:
    box(0,-.092,0,2.5,.096,2.5,27)
    n=1 if name=='camp' else 5
    m=10 if name=='camp' else 5
    choices={'camp':[7,8,8,7,8,9],'hospital':[4,4,4,19,4],'army':[2,2,2,24],'school':[25,26,26,26]}[name]
    for i in range(n):
        for j in range(m):box((i-(n-1)/2)*2.5/n,-.023,(j-(m-1)/2)*2.5/m,2.5/n-.012,.046,2.5/m-.012,rng.choice(choices))
    finish(name+'_floor',.003)
    for kind in ['wall','window','door']:
        if kind=='wall':
            for i in range(5):
                box(-.98+i*.49,1.47,.074,.016,2.86,.012,low)
            for j in range(3):
                box(0,.25+j*.25,.091,2.44,.028,.017,27)
        for x in [-1.185,1.185]:box(x,1.475,0,.13,2.95,.21,low)
        if kind=='wall':
            box(0,1.475,0,2.32,2.95,.14,high)
        else:
            bottom=1.12 if kind=='window' else 0
            if bottom:box(0,bottom/2,0,2.32,bottom,.14,high)
            for x in [-.92,.92]:box(x,1.145,0,.48,2.29,.14,high)
            box(0,2.61,0,2.32,.68,.14,high)
            for x in [-.68,.68]:box(x,(2.29+bottom)/2,0,.084,2.29-bottom,.22,low)
            box(0,2.3,0,1.48,.102,.23,low)
            if bottom:
                box(0,bottom,0,1.54,.097,.32,low)
                box(0,1.71,0,.047,1.13,.085,low)
                box(0,1.74,0,1.38,.049,.09,low)
        for x,w in ([(-.965,.57),(.965,.57)] if kind=='door' else [(0,2.5)]):
            box(x,.48,0,w,.96,.174,low)
            box(x,.96,0,w,.067,.216,roof)
            box(x,.078,0,w,.156,.221,27)
        box(0,2.91,0,2.5,.13,.25,27)
        finish(name+'_'+kind)
# Exterior shells. South is the entrance. Rear and east windows share a lintel.
details=random.Random(903)
def creeper(x,y,z,n):
    for i in range(n):
        dx=details.uniform(-.24,.24)
        box(x+dx,y,z+details.random()*.09,.15,.12,.07,details.choice([33,34,35]),details.uniform(-1,1))
        y+=.072;x+=details.uniform(-.066,.066)

def building(name,w,d,levels,wall,base,trim,roof,pitched):
    box(0,.14,0,w+.22,.28,d+.22,2)
    box(0,.19,d/2+.45,2.63,.38,.93,24)
    box(0,.093,d/2+.99,2.94,.186,.34,25)
    h=levels*2.92+.28
    box(0,(h+.28)/2,0,w,h-.28,d,wall)
    for x in [-w/2,w/2]:
        for z in [-d/2,d/2]:box(x,h/2,z,.189,h,.189,base)
    for floor in range(levels):
        b=.28+floor*2.92
        box(0,b+.41,0,w+.08,.82,d+.08,base)
        box(0,b+2.85,0,w+.26,.14,d+.26,trim)
        for side in [-1,1]:
            for x in range(-int(w/2)+1,int(w/2),2):
                if side==1 and floor==0 and abs(x)<1.8:continue
                z=side*d/2
                box(x,b+1.63,z+side*.079,1.45,1.45,.14,27)
                for k in [-1,1]:
                    box(x+.322*k,b+1.63,z+side*.154,.577,1.28,.048,(36 if k<0 else 37) if name=="mess_hut" and side==1 and x==2 else rng.choice([20,20,21,17]))
                box(x,b+1.84,z+side*.194,1.369,.065,.058,3)
                box(x,b+.909,z+side*.16,1.56,.09,.29,base)
                if rng.random()<.21:box(x,b+1.47,z+side*.21,1.66,.154,.056,7,.36)
            for i in range(int(d/2)):
                z=1-d/2+2*i
                x=side*w/2
                box(x+side*.07,b+1.65,z,.15,1.36,1.36,27)
                for k in [-1,1]:box(x+side*.161,b+1.65,z+k*.305,.049,1.19,.55,20 if i%2 else 21)
                box(x+side*.2,b+1.8,z,.057,.075,1.3,3)
                box(x+side*.17,b+.95,z,.3,.085,1.5,base)
    z=d/2
    for x in [-.5,.5]:
        box(x,1.36,z+.088,.97,2.2,.18,27)
        box(x,1.34,z+.189,.89,2.1,.048,trim)
        box(x,1.72,z+.23,.72,1.02,.04,20)
        box(x*.34,1.15,z+.29,.06,.42,.1,4)
    box(0,2.68,z+.73,3.42,.194,1.9,trim)
    for x in [-1.52,1.52]:box(x,1.37,z+1.5,.127,2.74,.127,base)
    if pitched:
        for k in [-1,1]:
            # Folded standing seams follow the pitch, with mismatched replacement panels.
            length=d/2+.48
            crest=h+1.65
            for u in [-1,1]:
                face([(u*w/2,h,0),(u*w/2,crest,0),(u*w/2,h,k*d/2)],wall)
            count=int((w+.8)/.66)
            for i in range(count):
                x=-w/2-.4+i*(w+.8)/count
                end=x+(w+.8)/count
                for j in range(3):
                    a=j/3;b=(j+1)/3
                    top=crest-a*1.59;bottom=crest-b*1.59
                    depth=k*length
                    face([(x,top,depth*a),(end,top,depth*a),(end,bottom,depth*b),(x,bottom,depth*b)],details.choice([28,28,30,31,28,29] if levels==1 else [13,30,13,29,30]))
                    tube((x,bottom,depth*b),(end,bottom,depth*b),.023,27,4)
                for fold in range(1,4):
                    u=x+fold*(end-x)*.25
                    tube((u,crest+.015,0),(u,crest-1.58,k*length),.018,details.choice([28,3,30]),4)
                    for t in [.08,.35,.69,.96]:
                        box(u,crest+.035-1.59*t,k*length*t,.048,.046,.055,3)
                tube((x,crest,0),(x,crest-1.59,k*length),.036,3 if i%5 else 8,5)
            box(0,h+.024,k*length,w+.85,.18,.15,27)
            for u in [-1,1]:
                tube((u*(w/2+.4),crest,0),(u*(w/2+.4),crest-1.59,k*length),.083,6)
        box(0,h+1.67,0,w+.81,.156,.33,trim)
        box(w*.28,h+1.29,1,1,2.33,.93,base);box(w*.28,h+2.44,1,1.21,.18,1.09,27)
    else:
        box(0,h+.06,0,w+.33,.16,d+.33,roof)
        for k in [-1,1]:
            box(k*w/2,h+.29,0,.18,.44,d,base);box(0,h+.29,k*d/2,w,.44,.18,base)
        box(w*.26,h+.88,-1,3.4,1.51,2.5,wall)
        box(w*.26,h+1.68,-1,3.55,.16,2.7,trim)
        for x in [-3,-1]:
            box(x,h+.62,-1,1.52,.96,1.62,3)
            for j in range(6):box(x,h+.32+j*.119,-.176,1.35,.067,.05,1)
    if name=='hospital_block':
        box(0,h/2+1.69,z+.32,3.63,h-2.56,.7,18)
        for i in range(1,levels-1):box(0,1.47+i*2.92,z+.71,2.29,1.5,.11,20)
        box(0,h-1,z+.74,2.21,2.2,.15,5);cross(0,h-1,z+.85,1.63,14)
    if name=='command_post':
        for x in [-3,-2.6,-2.2]:tube((x,h,0),(x,h+3.9,0),.045,2)
        for i in range(6):box(-2.6,h+.6+i*.53,0,1.14,.055,.08,3)
        box(0,2.95,z+.46,2.48,.44,.1,10)
        for i in range(5):box(-.71+i*.28,2.95,z+.532,.131,.32,.041,16,.36)
    if name=='school_block':
        tube((0,h-.87,z+.22),(0,h-.87,z+.4),.83,6,24)
        tube((0,h-.87,z+.4),(0,h-.87,z+.46),.73,5,24)
        box(.148,h-.75,z+.48,.45,.06,.04,1,.63);box(0,h-.595,z+.49,.056,.58,.04,1)
    if name=='mess_hut':
        for j in range(9):
            for k in [-1,1]:box(k*w/2,1.54,j*.69-2.8,.185,2.67,.114,6)
    # Utility services, scuppers, exhaust duct, and surviving woodwork.
    for side in [-1,1]:
        x=side*(w/2-.24)
        tube((x,.25,z+.19),(x,h+.08,z+.19),.069,30)
        for i in range(levels*2):
            box(x,.45+i*1.46,z+.19,.21,.08,.207,3)
        for i in range(5):
            creeper(x-side*.27*i,.12,z+.28,details.randint(3,16))
        for i in range(6):
            creeper(x+side*.23,.13,z+.24-.13*i,details.randint(2,8))
        box(x,.19,z+.3,.58,.18,.46,35)
        if not pitched:
            for i in range(5):
                tube((x,h+.13,-d/2+.38+i*.4),(x*.39,h+.13,-d/2+.38+i*.4),.064,30)
    for i in range(2):
        x=w/2+.19
        tube((x,.05,-d*.32+i*.24),(x,h,-d*.32+i*.24),.084,29)
    for i in range(3):
        box(w/2+.18,.7+i*.14,d*.32,.32,.05,.63,27)
    if name=='mess_hut':
        for i in range(14):
            box(0,.32+i*.193,z+.055,w-.23,.025,.028,27)
            box(w/2+.052,.32+i*.193,0,.032,.025,d-.17,27)
        for side in [-1,1]:
            tube((side*1.53,2.01,z+1.5),(side*.96,2.61,z+1.5),.072,6,4)
        for i in range(12):
            box(-1.6+i*.29,2.8,z+.73,.27,.062,1.95,details.choice([28,30,29]))
        for i in range(3):
            box(0,.12+i*.13,z+1.24-i*.31,2.52,.12,.322,7)
    if not pitched:
        for i in range(int(w/1.5)):
            box(i*1.5-w/2+.31,h+.145,0,.034,.015,d-.19,30)
        for i in range(4):
            box(0,h+.148,(i-1.5)*d/4,w-.25,.017,.031,30)
        for x in [-3,-1]:
            tube((x,h+1.09,-1),(x,h+1.16,-1),.61,1,16)
            for i in range(9):
                a=i*math.tau/9
                tube((x,h+1.18,-1),(x+.55*math.cos(a),h+1.18,-1+.55*math.sin(a)),.025,3,4)
            tube((x,h+1.16,-1),(x,h+1.21,-1),.14,2,10)
        box(w*.26,h+.82,.268,1.1,1.25,.03,27)
        box(w*.26,h+.83,.304,.96,1.18,.03,2)
        for j in range(4):box(w*.26,h+1.1+j*.055,.332,.6,.031,.03,1)
    finish(name,.015)
building('command_post',10,8,1,25,10,11,2,False)
building('mess_hut',6,6,1,8,6,7,10,True)
building('hospital_block',18,10,4,4,18,19,3,False)
building('school_block',14,8,2,26,13,6,13,True)
# Canvas ridge tent
for side in [-1,1]:
    x=side*2
    box(x,.57,0,.082,1.14,5,11)
    face([(0,2.74,-2.6),(0,2.74,2.6),(x*1.07,1.1,2.6),(x*1.07,1.1,-2.6)],10 if side<0 else 11)
    for z in [-2.42,0,2.42]:
        tube((0,2.78,z),(x,1.2,z),.044,8)
        tube((x,1.2,z),(x*1.27,.04,z),.021,4)
    box(x*.66,.58,2.46,1.37,1.18,.09,10)
    face([(0,2.74,2.48),(0,1.14,2.48),(x,1.14,2.48)],11)
box(0,.023,0,4,.046,5,6)
box(0,.57,-2.47,4,1.14,.09,11)
face([(0,2.74,-2.48),(-2,1.14,-2.48),(2,1.14,-2.48)],11)
finish('ridge_tent',0)
# Space out the source library for inspection. The loader recentres each root.
for i,obj in enumerate(bpy.context.scene.objects):
    obj.location=(20*(i%7-3),20*(3-i//7),0)
root.mkdir(parents=True,exist_ok=True)
if '--' in sys.argv:bpy.ops.wm.save_as_mainfile(filepath=sys.argv[-1])
bpy.ops.export_scene.gltf(filepath=str(root/'field.glb'),export_format='GLB',export_apply=True,export_yup=True)
