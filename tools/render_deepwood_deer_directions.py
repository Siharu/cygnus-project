"""Original directional deer pose guides, not finished art.
blender -b -t 2 -P tools/render_deepwood_deer_directions.py -- /tmp/deepwood-deer-directions
python tools/paint_deepwood_deer_directions.py /tmp/deepwood-deer-directions
Direction rows: side/right, front-right 3/4, front, rear-right 3/4,
rear. Mirror rows 0, 1, 3 for left, never mirror straight front/rear.
"""
import bpy, math, os, tempfile, importlib.util, sys, json
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
p=os.path.join(os.path.dirname(os.path.abspath(__file__)),'render_woodland.py')
spec=importlib.util.spec_from_file_location('native_woodland',p)
W=importlib.util.module_from_spec(spec);spec.loader.exec_module(W)
OUT=sys.argv[sys.argv.index('--')+1] if '--' in sys.argv else '/tmp/deepwood-deer-directions'
os.makedirs(OUT,exist_ok=True);TEMP=tempfile.mkdtemp(prefix='deer-dirs-')
D=96;N=8
AZ=[-math.pi/2,-math.pi/4,0,-math.pi*3/4,-math.pi]
def setup():
    W.setup()
    for n,c in {'deer':(.25,.115,.055),'deerback':(.18,.075,.035),'deerflank':(.36,.165,.078),
               'deerleg':(.20,.10,.055),'deerchest':(.44,.31,.18),'rump':(.48,.38,.25),
               'horn':(.38,.28,.16),'horndark':(.24,.17,.11),'hoof':(.027,.025,.028),
               'innerdeer':(.26,.135,.092)}.items():W.material(n,c)
def model(i,stag,az):
    ell,bone=W.ell,W.bone
    gait=i in (3,4,5,6);run=i in (5,6)
    z=1.04+(.08 if i==5 else .11 if i==6 else 0)
    # Graceful deer torso with lean tapered waist, low chest and angular
    # shoulders. Separately modeled upper leg muscles connect the limbs.
    ell('barrel',(-.08,0,z),(.54,.205,.245),'deer')
    ell('upper saddle',(-.10,0,z+.12),(.54,.17,.13),'deerback')
    ell('haunch',(-.45,0,z+.003),(.27,.213,.245),'deer')
    ell('shoulder',(.33,0,z+.007),(.26,.19,.267),'deerflank')
    ell('brisket',(.38,0,z-.13),(.17,.133,.11),'deerchest')
    ell('underside',(-.03,0,z-.174),(.41,.141,.073),'deerchest')
    ell('rump',(-.625,0,z+.015),(.095,.145,.145),'rump')
    tail=(-.77,.013,z+(.12 if run else -.035))
    bone('small tail',(-.65,0,z+.075),tail,.063,.018,'deerback')
    ell('tail underside',(-.715,.005,z+.017),(.051,.044,.048),'rump')
    # Variable neck axis, body stays properly facing its direction.
    if i==2:
      base=Vector((.37,0,z+.09)); neck=Vector((.63,0,.66));h=Vector((.82,0,.35));pitch=-.65
    elif i==1:
      base=Vector((.37,0,z+.09));neck=Vector((.48,0,1.42));h=Vector((.65,0,1.59));pitch=-.09
    elif i==7:
      # Natural head/neck turn follows viewer direction where anatomically
      # possible. For rear view, look over a shoulder instead of twisting
      # the deer's head an impossible 180 degrees.
      turn=max(-2.12,min(2.12,az))
      base=Vector((.37,0,z+.09));neck=Vector((.46,.075*math.sin(turn),1.40))
      h=Vector((.59+.055*math.cos(turn),.13*math.sin(turn),1.55));pitch=-.10
    elif run:
      base=Vector((.38,0,z+.055));neck=Vector((.57,0,z+.21));h=Vector((.80,0,z+.31));pitch=-.13
    else:
      base=Vector((.38,0,z+.09));neck=Vector((.50,0,1.30));h=Vector((.66,0,1.43));pitch=-.21
    bone('neck',base,neck,.17,.105,'deer')
    bone('upper neck',neck,h,.110,.08,'deerflank')
    # A short narrow throat marking, never a broad white chest.
    th=(base+neck)*.5+Vector((.086,0,-.036))
    ell('throat',th,(.079,.096,.148 if i!=2 else .074),'deerchest')
    yaw=max(-2.12,min(2.12,az)) if i==7 else 0
    co,si=math.cos(yaw),math.sin(yaw);cp,sp=math.cos(pitch),math.sin(pitch)
    forward=Vector((co*cp,si*cp,sp));side=Vector((-si,co,0));up=forward.cross(side).normalized()
    def rel(x=0,y=0,zz=0):return h+forward*x+side*y+up*zz
    def turned(n,loc,scale,mat):
        o=ell(n,loc,scale,mat);o.rotation_mode='QUATERNION';o.rotation_quaternion=forward.to_track_quat('X','Z');return o
    # Deer has a tapered head, a long slim bridge and a broad dark nose.
    turned('skull',rel(.0,0,.018),(.148,.107,.132),'deerflank')
    bone('bridge',rel(.025,0,-.005),rel(.245,0,-.022),.09,.054,'deer')
    turned('chin',rel(.170,0,-.065),(.093,.065,.044),'deerchest')
    turned('nose',rel(.251,0,-.019),(.039,.060,.033),'hoof')
    marks={'head':h,'nose':rel(.251,0,-.019),'eyes':[],'ears':[],'antlers':[]}
    camdir=Vector((math.cos(az),math.sin(az),.25))
    for s in [-1,1]:
        eye=rel(.050,s*.101,.027)
        turned('eye',eye,(.025,.017,.023),'hoof')
        # Only project anatomically visible eyes into the paint guide.
        if (camdir.dot(side*s)>.09 or camdir.dot(forward)>.50):
            marks['eyes'].append(eye)
        eb=rel(-.040,s*.072,.082)
        ep=rel(-.09-(.11 if run else 0),s*(.25 if i in (1,7) else .21),.20 if i in (1,7) else .145)
        d=ep-eb;eo=ell('ear',eb+d*.5,(.063,.036,d.length*.64),'deer')
        eo.rotation_mode='QUATERNION';eo.rotation_quaternion=d.to_track_quat('Z','Y')
        ec=eb+d*.54+camdir.normalized()*.025
        inner=ell('ear inner',ec,(.036,.010,d.length*.43),'innerdeer')
        inner.rotation_mode='QUATERNION';inner.rotation_quaternion=d.to_track_quat('Z','Y');marks['ears'].append(ec)
        if stag:
            # Sika-like branched antlers. Build the distinctive crown
            # in the head frame and extend each fork, no exaggerated spikes.
            a=rel(-.034,s*.069,.112); b=rel(-.09,s*.145,.31); c=rel(-.19,s*.246,.51); d=rel(-.27,s*.29,.63)
            bone('beam base',a,b,.035,.029,'horndark');bone('beam',b,c,.029,.018,'horn');bone('beam tip',c,d,.018,.006,'horn')
            t1=rel(.062,s*.18,.42);t2=rel(-.083,s*.32,.59)
            bone('brow tine',b,t1,.022,.006,'horn');bone('fork tine',c,t2,.018,.004,'horn')
            marks['antlers'] += [a,b,c,d,t1,t2]
    # Four articulated slender legs. Unlike the old two merged poles in
    # standing and barely separated run frames, these have visible offset
    # far legs, rear hocks and proper fore/hind extension / gathered poses.
    for n,(hind,s) in enumerate([(True,-1),(False,-1),(True,1),(False,1)]):
        x=-.44 if hind else .34;y=s*(.134 if hind else .116)
        if not gait:
            shift=([-.09,.065,.08,-.075][n] if i!=2 else [-.02,.09,.06,-.05][n]);lift=0
        elif i in (3,4):
            shift=([-.22,.21,.23,-.20] if i==3 else [.22,-.21,-.23,.20])[n];lift=[.06,0,0,.055][n] if i==3 else [0,.055,.06,0][n]
        elif i==5:
            # Full extension; front feet ahead, hinds cast back. One
            # opposing foot lower than the others for readable sprint arc.
            shift=[-.48,.49,-.40,.36][n];lift=[.13,.16,.08,.055][n]
        else:
            # Gathered bound: hinds spring forward under belly while forelegs
            # fold back under chest, articulated elbows and flexed hocks.
            shift=[.43,-.40,.35,-.32][n];lift=[.19,.09,.10,.17][n]
        hip=(x,y,z-.10)
        if hind:
            knee=(x+.13+shift*.36,y,.62+lift*.44)
            hock=(x-.10+shift*.73,y,.365+lift*.6)
            foot=(x+shift,y,.05+lift)
            ell('thigh',(x+.025,y,z-.15),(.125,.075,.155),'deer')
            bone('hind upper',hip,knee,.068,.043,'deerleg')
            bone('hind shin',knee,hock,.043,.028,'deerleg')
            bone('metatarsal',hock,foot,.025,.021,'deerleg')
        else:
            elbow=(x-.065+shift*.29,y,.72+lift*.4)
            knee=(x+.025+shift*.58,y,.49+lift*.6)
            foot=(x+shift,y,.05+lift)
            bone('fore upper',hip,elbow,.057,.042,'deerleg')
            bone('fore arm',elbow,knee,.04,.026,'deerleg')
            bone('fore cannon',knee,foot,.024,.019,'deerleg')
        ell('hoof',(foot[0]+.019,y,foot[2]),(.047,.032,.034),'hoof')
    return marks
def camera(az):
    sc,_=W.camera('fox');sc.cycles.samples=12
    sc.render.resolution_x=sc.render.resolution_y=D
    c=sc.camera;target=Vector((.02,0,1.065));distance=8.8
    pos=Vector((math.cos(az)*distance,math.sin(az)*distance,2.59))
    c.location=target+pos;c.rotation_euler=(target-c.location).to_track_quat('-Z','Y').to_euler()
    c.data.ortho_scale=2.74
    bpy.context.view_layer.update()
    return sc
def main():
    for kind,stag in [('deer_doe',False),('deer_stag',True)]:
        # Blended alpha is a pose guide only. Painter makes hard 96px grid art.
        allframes=[];guide=[];shifts=[]
        for row,az in enumerate(AZ):
            rowframes=[];rowguide=[]
            for i in range(N):
                setup();landmarks=model(i,stag,az);sc=camera(az)
                def project(v):
                    q=world_to_camera_view(sc,sc.camera,v);return [q.x*D,(1-q.y)*D]
                rowguide.append({k:[project(m) for m in v] if isinstance(v,list) else project(v) for k,v in landmarks.items()})
                path=os.path.join(TEMP,f'{kind}{row}_{i}.png');sc.render.filepath=path;bpy.ops.render.render(write_still=True)
                pic=bpy.data.images.load(path,check_existing=False);rowframes.append(list(pic.pixels[:]));bpy.data.images.remove(pic)
            # Keep every directory row's settled standing feet at baseline
            # with relative run lift. Camera foreshortens feet naturally.
            low=min(y for f in rowframes[:5]+rowframes[7:] for y in range(D) if any(f[(y*D+x)*4+3]>.34 for x in range(D)))
            shift=max(0,low-1);shifts.append(shift)
            for info in rowguide:
                for k,v in info.items():
                    if not v:continue
                    if isinstance(v[0],list):
                        for coord in v:coord[1]+=shift
                    else:v[1]+=shift
            allframes.append(rowframes);guide.append(rowguide)
        sw=D*N;sh=D*len(AZ);out=[0.]*(sw*sh*4)
        for row,frames in enumerate(allframes):
            shift=shifts[row]
            # Blender stores scanlines bottom-up: row 0 is the image's top.
            dstY=(len(AZ)-1-row)*D
            for i,data in enumerate(frames):
                for y in range(D-shift):
                    a=(y+shift)*D*4;off=((dstY+y)*sw+i*D)*4;out[off:off+D*4]=data[a:a+D*4]
        sheet=bpy.data.images.new(kind+'_directions',sw,sh,alpha=True);sheet.pixels.foreach_set(out)
        sheet.filepath_raw=os.path.join(OUT,kind+'_directions.png');sheet.file_format='PNG';sheet.save();bpy.data.images.remove(sheet)
        with open(os.path.join(OUT,kind+'_directions_landmarks.json'),'w') as f:json.dump(guide,f,indent=2)
if __name__=='__main__':main()
