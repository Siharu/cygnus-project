"""Deer pose guides for hand-painted pixel-art sprites; never used as final art.
Run: blender -b -t 2 -P tools/render_deepwood_deer.py -- /tmp/deepwood-deer-guide
Then: python tools/paint_deepwood_deer.py /tmp/deepwood-deer-guide
Original Silvan camera and lighting support reproducible anatomy / gait, with
the final dark outlines and clustered pixel paint applied separately.
"""
import bpy, math, os, tempfile, importlib.util, sys, json
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector
p=os.path.join(os.path.dirname(os.path.abspath(__file__)),'render_woodland.py')
spec=importlib.util.spec_from_file_location('native_woodland',p)
W=importlib.util.module_from_spec(spec);spec.loader.exec_module(W)
OUT=sys.argv[sys.argv.index("--")+1] if "--" in sys.argv else "/tmp/deepwood-deer-guide"
os.makedirs(OUT,exist_ok=True);TEMP=tempfile.mkdtemp(prefix="deepwood-deer-")
DIM=(96,96)
N=8
def setup():
    W.setup()
    for n,c in {'coat':(.39,.235,.12),'backdeer':(.25,.14,.065),'tan':(.55,.365,.19),
    'deercream':(.72,.62,.45),'rump':(.76,.68,.53),'hoof':(.055,.047,.035),
    'antler':(.46,.35,.22),'antlerlight':(.67,.55,.37),'deerinner':(.29,.17,.12)}.items():W.material(n,c)
def deer(i,stag):
    ell,bone,ear=W.ell,W.bone,W.ear
    gait=3<=i<=6; run=5<=i<=6
    body_z=1.01+(0.025 if i==5 else -.015 if i==6 else 0)
    # Longer gracile torso, delicate shoulders, pronounced haunches.
    ell('body',(-.10,0,body_z),(.59,.22,.29),'coat')
    ell('back',(-.13,.01,body_z+.12),(.54,.194,.155),'backdeer')
    ell('haunch',(-.48,0,body_z-.015),(.29,.225,.26),'coat')
    ell('shoulder',(.345,0,body_z+.014),(.24,.20,.28),'tan')
    ell('light belly',(.01,0,body_z-.18),(.43,.157,.097),'deercream')
    ell('rump',(-.65,0,body_z+.009),(.15,.185,.19),'rump')
    tailz=body_z+.07; bone('tail',(-.68,0,tailz),(-.855,.015,tailz+(.035 if run else -.075)),.078,.021,'backdeer')
    ell('tail underside',(-.78,0,tailz-.055),(.08,.058,.045),'rump')
    # Head poses change the actual neck silhouette rather than bobbing.
    if i==2:base=(.40,0,body_z+.07);neck=(.65,0,.68);head=(.86,0,.37);snout=(1.02,0,.20)
    elif i in (1,7):base=(.38,0,body_z+.07);neck=(.53,0,1.46);head=(.68,0,1.61);snout=(.95,0,1.54)
    elif run:base=(.38,0,body_z+.06);neck=(.64,0,1.23);head=(.83,0,1.37);snout=(1.06,0,1.32)
    else:base=(.38,0,body_z+.08);neck=(.54,0,1.34);head=(.69,0,1.48);snout=(.97,0,1.39)
    bone('neck',base,neck,.19,.12,'coat');bone('upper neck',neck,head,.125,.10,'tan')
    # A sliver of pale throat visible from the original camera angle.
    ell('throat',((base[0]+neck[0])*.5+.065,0,(base[2]+neck[2])*.5-.045),(.11,.115,.19 if i!=2 else .12),'deercream')
    # Frame 7 has a true head-only rotation towards the gameplay camera,
    # including the muzzle, eye sockets, ear vanes and both antler branches.
    # The body and feet remain settled in exactly the standing pose.
    angle=-math.atan2(8.8,1.5) if i==7 else 0
    pivot=Vector(head);co,si=math.cos(angle),math.sin(angle)
    def rel(x=0,y=0,z=0):
        return pivot+Vector((co*x-si*y,si*x+co*y,z))
    def turned_ell(n,p,scale,mat):
        o=ell(n,p,scale,mat);o.rotation_euler.z=angle;return o
    sd=Vector(snout)-pivot
    snout=rel(sd.x,0,sd.z)
    turned_ell('head',pivot,(.18,.125,.145),'tan')
    bone('muzzle',rel(.03,0,-.022),snout,.115,.058,'coat')
    turned_ell('muzzle chin',snout-rel(.045,0,.04)+pivot,(.10,.074,.054),'deercream')
    ell('nose',snout,(.054,.059,.037),'hoof')
    landmarks={'head':pivot,'nose':snout,'eyes':[],'ears':[]}
    for s in [-1,1]:
        eye=rel(.060,s*.118,.018);glint=rel(.065,s*.128,.027)
        turned_ell('eye',eye,(.028,.019,.027),'hoof')
        ell('eye glint',glint,(.008,.007,.008),'deercream');landmarks['eyes'].append(eye)
        # Leaf-shaped pinnae, raised and alert in the new stare pose.
        eb=rel(-.07,s*.075,.075)
        ep=rel(-(.19 if run else .13),s*(.27 if i==7 else .235),(.14 if i==2 else .26 if i==7 else .23))
        d=ep-eb;eo=ell('ear',eb+d*.5,(.078,.048,d.length*.59),'coat');eo.rotation_mode='QUATERNION';eo.rotation_quaternion=d.to_track_quat('Z','Y')
        inner=ell('ear inner',eb+d*.54+Vector((0,-.028,0)),(.041,.014,d.length*.42),'deerinner');inner.rotation_mode='QUATERNION';inner.rotation_quaternion=d.to_track_quat('Z','Y');landmarks['ears'].append(eb+d*.52)
        if stag:
            tilt=-.24 if i==2 else 0
            a=rel(-.05,s*.075,.12)
            b=rel(-.11+tilt,s*.155,.30);c=rel(-.21+tilt*1.35,s*.23,.51);d=rel(-.27+tilt*1.35,s*.252,.645)
            bone('main beam a',a,b,.039,.029,'antler');bone('main beam b',b,c,.029,.018,'antlerlight');bone('tip',c,d,.018,.005,'antlerlight')
            bone('brow tine',b,b+(rel(.16,s*.026,.10)-pivot),.024,.006,'antlerlight')
            bone('fork',c,c+(rel(.12,s*.065,.11)-pivot),.019,.004,'antlerlight')
    # Four animated jointed legs, alternated diagonal stride.
    phases=[(0,0,0,0),(0,.016,0,-.012),(.03,-.06,.06,-.04),
            (-.16,.145,.16,-.145),(.16,-.145,-.16,.145),(-.30,.28,.19,-.24),(.23,-.24,-.30,.26),(0,0,0,0)][i]
    for n,(x,y) in enumerate([(-.48,-.145),(.345,-.12),(-.48,.145),(.345,.12)]):
        hind=x<0;shift=phases[n]
        lift=(.095 if run else .045) if gait and n in ([1,2] if i%2 else [0,3]) else 0
        hip=(x,y,body_z-.10);knee=(x+(-.085 if hind else .04)+shift*.42,y,.58+lift*.3)
        fetlock=(x+shift*.89,y,.14+lift);foot=(x+shift,y,.055+lift)
        bone('upper leg',hip,knee,.091 if hind else .061,.042,'coat')
        bone('shin',knee,fetlock,.043,.025,'tan')
        bone('ankle',fetlock,foot,.027,.028,'backdeer')
        ell('hoof',(foot[0]+.018,y,foot[2]),(.055,.038,.042),'hoof')
    return landmarks
def camera():
    sc,_=W.camera('fox')
    sc.cycles.samples=16;sc.render.resolution_x=DIM[0];sc.render.resolution_y=DIM[1]
    c=sc.camera;target=Vector((.05,0,1.02));pos=Vector((1.5,-8.8,3.1))
    c.location=target+pos;c.rotation_euler=(target-c.location).to_track_quat('-Z','Y').to_euler()
    c.data.ortho_scale=2.67
    return sc
def main():
    for kind,stag in [('deer_doe',False),('deer_stag',True)]:
        paths=[];guide=[]
        for i in range(N):
            setup();landmarks=deer(i,stag);sc=camera();bpy.context.view_layer.update()
            def project(v):
                q=world_to_camera_view(sc,sc.camera,v);return [q.x*DIM[0],(1-q.y)*DIM[1]]
            guide.append({k:[project(m) for m in v] if isinstance(v,list) else project(v) for k,v in landmarks.items()})
            sc.render.filepath=os.path.join(TEMP,f'{kind}{i}.png')
            bpy.ops.render.render(write_still=True);paths.append(sc.render.filepath)
        w,h=DIM;out=[0.]*(w*N*h*4);frames=[]
        for p in paths:
            pic=bpy.data.images.load(p,check_existing=False);frames.append(list(pic.pixels[:]));bpy.data.images.remove(pic)
        low=min(y for pixels in frames for y in range(h) if any(pixels[(y*w+x)*4+3]>.35 for x in range(w)))
        shift=max(0,low-1)
        for i,data in enumerate(frames):
            for y in range(h-shift):
                a=(y+shift)*w*4;out[(y*w*N+i*w)*4:(y*w*N+(i+1)*w)*4]=data[a:a+w*4]
        sheet=bpy.data.images.new(kind,w*N,h,alpha=True);sheet.pixels.foreach_set(out);sheet.filepath_raw=os.path.join(OUT,kind+'.png')
        sheet.file_format='PNG';sheet.save();bpy.data.images.remove(sheet)
        # Strip composition moves art down by shift pixels. Keep landmarks exact.
        for info in guide:
            for k,v in info.items():
                if isinstance(v[0],list):
                    for q in v:q[1]+=shift
                else:v[1]+=shift
        with open(os.path.join(OUT,kind+'_landmarks.json'),'w') as f:json.dump(guide,f,indent=2)
if __name__=='__main__':main()
