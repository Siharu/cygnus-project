"""Blender 4.3 deterministic low-poly Silvan animal sprite strips.
Run: blender -b -t 2 -P tools/render_woodland.py
No imported models; alpha background and fixed camera/light between poses.
"""
import bpy, math, os, tempfile
from mathutils import Vector
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT=os.path.join(ROOT,'assets','game','critters')
TEMP=tempfile.mkdtemp(prefix='silvan-woods-')
MATS={}
def material(name,col):
    m=bpy.data.materials.new(name);m.diffuse_color=tuple(col)+(1,);m.use_nodes=True;bsdf=m.node_tree.nodes.get('Principled BSDF');bsdf.inputs['Base Color'].default_value=tuple(col)+(1,);bsdf.inputs['Roughness'].default_value=.86;MATS[name]=m;return name
def assign(o,n):
    o.data.materials.append(MATS[n]);return o
def ell(name, loc, scale, m):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=8,location=loc)
    o=bpy.context.object;o.name=name;o.scale=scale;return assign(o,m)
def bone(name,p,q,r1,r2,m):
    a,b=Vector(p),Vector(q);d=b-a
    bpy.ops.mesh.primitive_cone_add(vertices=9,radius1=r1,radius2=r2,depth=d.length,location=(a+b)*.5)
    o=bpy.context.object;o.name=name;o.rotation_mode='QUATERNION';o.rotation_quaternion=d.to_track_quat('Z','Y');return assign(o,m)
def mesh(name,v,f,m):
    me=bpy.data.meshes.new(name);me.from_pydata(v,[],f);me.update();o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o);return assign(o,m)
def loft(name,seq,colors):
    # Bushy taper in cross sections normal to the local tail direction.
    vs=[];fs=[]
    for i,(p,r) in enumerate(seq):
        a=Vector(p); d=Vector(seq[min(len(seq)-1,i+1)][0])-Vector(seq[max(0,i-1)][0]);d.normalize()
        u=d.cross(Vector((0,0,1)));u.normalize();v=d.cross(u)
        for j in range(9):
            th=j*math.tau/9;vs.append(a+u*(math.cos(th)*r)+v*(math.sin(th)*r*.9))
    for i in range(len(seq)-1):
        for j in range(9):fs.append((i*9+j,i*9+(j+1)%9,(i+1)*9+(j+1)%9,(i+1)*9+j))
    fs.extend([tuple(range(8,-1,-1)),tuple(range((len(seq)-1)*9,len(seq)*9))])
    o=mesh(name,vs,fs,colors[0])
    for c in list(dict.fromkeys(colors))[1:]:o.data.materials.append(MATS[c])
    for j,p in enumerate(o.data.polygons):
        seg=min(len(colors)-1,j//9)
        p.material_index=list(dict.fromkeys(colors)).index(colors[seg])
    return o
def ear(name,x,y,z,h,w,lean,m,inner):
    v=[(x-w*.5,y-w*.33,z),(x+w*.5,y-w*.33,z),(x,y+w*.37,z),(x+lean,y,z+h)]
    mesh(name,v,[(0,1,3),(1,2,3),(2,0,3),(0,2,1)],m)
    mesh(name+'_inner',[(x-w*.24,y-w*.341,z+h*.15),(x+w*.24,y-w*.341,z+h*.13),(x+lean*.8,y-w*.09,z+h*.81)],[(0,1,2)],inner)
def setup():
    bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
    for m in list(bpy.data.materials):
        if m.users==0:bpy.data.materials.remove(m)
    MATS.clear()
    for n,c in {'fox':(.45,.19,.075),'back':(.34,.135,.05),'red':(.58,.27,.095),'brown':(.15,.095,.055),
      'cream':(.73,.63,.46),'white':(.84,.76,.59),'black':(.025,.021,.027),'inner':(.24,.125,.08),
      'hare':(.34,.25,.155),'haunch':(.27,.20,.13),'harelight':(.49,.38,.24),'fur':(.63,.53,.36),'pink':(.34,.20,.17)}.items():material(n,c)
def fox(i):
    z=.59 if i!=4 else .55
    headz=.77 if i!=1 else .48
    ell('body',(-.1,0,z),(.57,.205,.25),'fox')
    ell('haunch',(-.39,0,z-.035),(.30,.22,.245),'back')
    ell('shoulder',(.29,0,z+.01),(.30,.19,.25),'red')
    ell('underside',(.07,0,z-.16),(.40,.158,.11),'cream')
    ell('throat',(.48,0,(z+headz)/2-.075),(.20,.135,.21),'cream')
    bone('neck',(.28,0,z+.05),(.57,0,headz),.20,.145,'fox')
    ell('head',(.67,0,headz),(.225,.167,.16),'red')
    bone('snout',(.74,0,headz-.018),(1.02,0,headz-.105),.12,.035,'red')
    bone('chin',(.72,0,headz-.077),(.99,0,headz-.12),.083,.036,'white')
    ell('nose',(1.025,0,headz-.103),(.048,.049,.04),'black')
    for side in [-1,1]:
        ell('cheek',(.69,side*.12,headz-.078),(.13,.046,.084),'cream')
        ell('eye',(.765,side*.151,headz+.024),(.027,.018,.026),'black')
        ear('ear',.64,side*.103,headz+.087,.26,.155,-.03,'back','inner')
    # One bushy, distinctly pale-tipped tail; curve changes with gait.
    wave=(0,.04,-.035,.045,-.03)[i]; zz=.47+(0,.03,.07,.14,.20)[i]
    loft('brush',[((-.49,0,z+.025),.105),((-.75,.015,zz+.12),.17),((-1.04,.055,zz+.02+wave),.185),((-1.33,.10,zz-.08),.136),((-1.58,.11,zz-.095),.012)],['back','fox','red','white'])
    # Diagonal stride, jointed dark socks and small tapered paws.
    phases=[(0,0,0,0),(.025,0,.015,0),(-.16,.10,.17,-.12),(.10,-.17,-.13,.15),(.27,-.22,-.28,.23)][i]
    for n,(x,y) in enumerate([(-.38,-.14),(.29,-.123),(-.38,.14),(.29,.123)]):
        hind=x<0;shift=phases[n];lift=.10 if i>1 and n in ([1,2] if i%2==0 else [0,3]) else 0
        knee=(x+(-.09 if hind else .03)+shift*.35,y,z*.49+lift*.3)
        foot=(x+shift,y,.055+lift)
        bone('upper',(x,y,z-.045),knee,.094 if hind else .069,.055,'fox')
        bone('sock',knee,foot,.05,.035,'brown')
        ell('paw',(foot[0]+.055,y,foot[2]),(.084,.041,.045),'black')
def hare(i):
    stretch=i==3; bound=i in (2,4); z=.29+(0,0,.055,.02,.055)[i]
    ell('body',(-.07,0,z),(.30 if stretch else .255,.144,.16),'hare')
    ell('hindquarters',(-.20,0,z+.025),(.215,.167,.185),'haunch')
    ell('shoulder',(.09,0,z),(.18,.124,.148),'harelight')
    ell('belly',(.03,0,z-.096),(.24,.11,.08),'fur')
    ell('tail',(-.35,0,z-.01),(.098,.10,.09),'cream')
    hz=.42 if i==1 else z+.085
    ell('head',(.208,0,hz),(.16,.12,.137),'harelight')
    ell('muzzle',(.328,0,hz-.038),(.080,.075,.069),'fur')
    ell('nose',(.396,0,hz-.04),(.026,.032,.022),'black')
    for side in [-1,1]:
        ell('eye',(.272,side*.104,hz+.016),(.026,.022,.028),'black')
        # Flattened ellipsoid ears with dark tips; rear ear bent on leap.
        angle=(-.48 if stretch else -.14 if i==1 else -.32)+side*.07
        v=Vector((math.sin(angle),0,math.cos(angle)))
        base=Vector((.155,side*.065,hz+.087));end=base+v*(.31 if i==1 else .27)
        e=ell('ear',base+v*(.135),(.064,.038,.155),'harelight');e.rotation_euler[1]=angle
        tip=ell('ear tip',end-v*.04,(.041,.034,.055),'brown');tip.rotation_euler[1]=angle
        inside=ell('ear inner',base+v*.135+Vector((0,-.031,0)),(.037,.012,.115),'pink');inside.rotation_euler[1]=angle
    off=(0,.02,.12,-.20,.10)[i]
    for y in [-.11,.11]:
        ell('thigh',(-.19,y,z-.035),(.19,.085,.105),'hare')
        bone('hindleg',(-.20,y,z-.06),(-.10+off,y,.05+(.06 if bound else 0)),.058,.04,'haunch')
        ell('hind paw',(-.02+off,y,.05+(.06 if bound else 0)),(.128,.055,.044),'hare')
        f=.15+(.19 if stretch else -.08 if bound else 0)
        bone('foreleg',(.12,y*.85,z-.04),(f,y*.85,.047+(.085 if bound else 0)),.045,.036,'harelight')
        ell('fore paw',(f+.035,y*.85,.05+(.085 if bound else 0)),(.072,.041,.037),'haunch')
def camera(kind):
    sc=bpy.context.scene
    sc.render.engine='CYCLES';sc.render.film_transparent=True;sc.cycles.samples=32;sc.cycles.use_denoising=False
    sc.cycles.device='CPU';sc.view_settings.view_transform='Standard'
    sc.world.use_nodes=True;sc.world.node_tree.nodes.get('Background').inputs[0].default_value=(.21,.25,.31,1);sc.world.node_tree.nodes.get('Background').inputs[1].default_value=.37
    for pos,power,size,color in [((-2,-4,6),360,4,(1,.85,.66)),((4,-1,3),120,3,(.72,.83,1)),((1,4,3),200,3,(1,.91,.76))]:
        bpy.ops.object.light_add(type='AREA',location=pos)
        l=bpy.context.object;l.data.energy=power;l.data.shape='DISK';l.data.size=size;l.data.color=color
        l.rotation_euler=(-l.location).to_track_quat('-Z','Y').to_euler()
    if kind=='fox':dims=(84,54);scale=2.95;target=Vector((-.25,0,.51));pos=Vector((2.7,-8,4.2))
    else:dims=(64,60);scale=1.17;target=Vector((.015,0,.365));pos=Vector((2.1,-8,4.1))
    bpy.ops.object.camera_add(location=target+pos)
    c=bpy.context.object;c.rotation_euler=(target-c.location).to_track_quat('-Z','Y').to_euler();c.data.type='ORTHO';c.data.ortho_scale=scale
    sc.camera=c;sc.render.resolution_x=dims[0];sc.render.resolution_y=dims[1];sc.render.resolution_percentage=100
    sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGBA';return sc,dims
def main():
    for kind,build in [('fox',fox),('hare',hare)]:
        paths=[]
        for i in range(5):
            setup();build(i);sc,(w,h)=camera(kind)
            path=os.path.join(TEMP,f'{kind}{i}.png');sc.render.filepath=path;bpy.ops.render.render(write_still=True);paths.append(path)
        # Compose the fixed size strip, preserving alpha exactly using Blender image buffers.
        out=[0.]*(w*5*h*4);frames=[]
        for path in paths:
            pic=bpy.data.images.load(path,check_existing=False);frames.append(list(pic.pixels[:]));bpy.data.images.remove(pic)
        # Keep the shared bottom baseline one pixel from the lowest occupied
        # pixel, without erasing the natural relative lift between animation poses.
        low=min(y for pixels in frames for y in range(h) if any(pixels[(y*w+x)*4+3]>.35 for x in range(w)))
        shift=max(0,low-1)
        for i,data in enumerate(frames):
            for y in range(h-shift):
                a=(y+shift)*w*4;out[(y*w*5+i*w)*4:(y*w*5+(i+1)*w)*4]=data[a:a+w*4]
        sheet=bpy.data.images.new(kind,w*5,h,alpha=True);sheet.pixels.foreach_set(out);sheet.filepath_raw=os.path.join(OUT,kind+'.png');sheet.file_format='PNG';sheet.save();bpy.data.images.remove(sheet)
if __name__=='__main__':main()
