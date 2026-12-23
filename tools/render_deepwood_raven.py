"""Raven anatomical pose guides, drawn from the author's real raven study.
blender -b -t 2 -P tools/render_deepwood_raven.py -- /tmp/deepwood-raven
python tools/paint_deepwood_raven.py /tmp/deepwood-raven
Original model; neither photo sampled or imported. Heavy recurved bill,
shaggy throat, powerful sloping shoulders, long wedge tail and layered wing
coverts. Frame 2 calls with actual independently opening mandibles.
"""
import bpy,math,os,sys,json,tempfile,importlib.util
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
p=os.path.join(os.path.dirname(os.path.abspath(__file__)),'render_woodland.py')
sp=importlib.util.spec_from_file_location('native_woodland',p);W=importlib.util.module_from_spec(sp);sp.loader.exec_module(W)
OUT=sys.argv[sys.argv.index('--')+1] if '--' in sys.argv else '/tmp/deepwood-raven'
os.makedirs(OUT,exist_ok=True);TEMP=tempfile.mkdtemp(prefix='raven-')
D=96;N=6
def setup():
 W.setup()
 for k,c in {'raven':(.055,.057,.066),'ravenblack':(.030,.029,.036),'ravenwing':(.071,.077,.096),
 'coverts':(.086,.096,.128),'primary':(.043,.047,.062),'rachis':(.085,.095,.119),
 'hackles':(.041,.040,.051),'bill':(.038,.039,.046),'billridge':(.070,.072,.079),
 'mouth':(.025,.017,.021),'pupil':(.006,.008,.012),'eyering':(.046,.045,.052),
 'glint':(.34,.36,.36),'foot':(.058,.056,.060),'claw':(.023,.025,.030)}.items():W.material(k,c)
def ell(n,loc,scale,mat,angle=0):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=20,ring_count=13,location=loc)
 o=bpy.context.object;o.name=n;o.scale=scale;o.rotation_euler.y=angle
 for p in o.data.polygons:p.use_smooth=True
 return W.assign(o,mat)
def between(n,p,q,width,thick,mat):
 a,b=Vector(p),Vector(q);d=b-a;o=ell(n,(a+b)*.5,(d.length*.56,width,thick),mat)
 o.rotation_mode='QUATERNION';o.rotation_quaternion=d.to_track_quat('X','Z');return o
def blade(n,p,q,width,mat,normal=(0,-1,0),thick=.009):
 # A tapered slightly ridged feather plate. Unlike inflated oval feathers
 # these overlap as the real raven's long flattened flight/wing feathers.
 p,q=Vector(p),Vector(q);d=(q-p);nrm=Vector(normal)
 u=d.normalized().cross(nrm)
 if u.length<.01:u=d.normalized().cross(Vector((0,0,1)))
 u.normalize();nrm=u.cross(d.normalized()).normalized()
 v=[]
 for t,w in [(0,.20),(.16,.74),(.36,1),(.72,.82),(.91,.50),(1,0)]:
  c=p+d*t;v += [c+u*width*w+nrm*thick*.25,c+nrm*thick*math.sin(math.pi*t),c-u*width*w+nrm*thick*.25]
 faces=[]
 for i in range(5):
  j=i*3;faces.extend([(j,j+3,j+4,j+1),(j+1,j+4,j+5,j+2)])
 o=W.mesh(n,v,faces,mat)
 for p in o.data.polygons:p.use_smooth=True
 return o
def body(zoff=0,lean=0):
 # Continuous body section along a tilted rear-to-front axis. Heavy chest
 # and shoulder, narrow rear and smooth connection to neck.
 z=.41+zoff
 ell('raven body',(-.095,0,z),(.34,.157,.218),'raven',-.51+lean)
 ell('powerful shoulder',(.069,0,z+.105),(.217,.171,.187),'raven',-.57+lean)
 ell('breast',(.135,0,z-.018),(.155,.145,.19),'ravenblack',-.47+lean)
 ell('lower neck',(.165,0,z+.193),(.135,.133,.18),'raven',-.35+lean)
 # Tail, dark wedge taper with long center feathers. Tail end stays
 # above perch contact (foot bottom origin).
 for j in range(7):
  side=(j-3)/3;length=.33+.14*(1-abs(side))
  start=(-.29,side*.10,z-.095);end=(-.29-length,side*.16,z-.30-.022*(1-abs(side)))
  blade('long wedge rectrix',start,end,.033,'primary',normal=(0,0,1),thick=.007)
def fold(zoff=0):
 for s in [-1,1]:
  # Overlapping remiges follow sloped shoulder and rear body, long outer
  # blade tips; layered short scalloped coverts at the shoulder.
  between('folded wing underform',(.095,s*.137,.54+zoff),(-.39,s*.108,.26+zoff),.142,.059,'ravenwing')
  for j in range(7):
   b=(.05-.033*j,s*(.224-.005*j),.55-.034*j+zoff)
   end=(-.42-.018*j,s*(.171-.006*j),.23-.013*j+zoff)
   blade('folded primary feather',b,end,.038,'primary' if j%3 else 'ravenwing',normal=(0,s,0))
  for row in range(3):
   for j in range(5):
    x=.135-.071*j-.032*row;z=.585-.034*j-.061*row+zoff
    y=s*(.207+.029*math.sin((j+.2)*.6)-row*.003)
    blade('layered rounded coverts',(x,y,z),(x-.12-.023*row,y+s*.01,z-.081),.036-(row*.004),'coverts' if row==0 else 'ravenwing',normal=(0,s,0),thick=.013)
  for j in [1,3,5]:
   x=-.04-.039*j
   blade('muted rachis',(x,s*.234,.47-.027*j+zoff),(x-.29,s*.193,.30-.03*j+zoff),.004,'rachis',normal=(0,s,0),thick=.003)
def billshape(n,h,f,s,u,opening=False):
 # Upper mandible has an arched dorsal ridge then a decurved heavy tip,
 # and a broad thick base. Lower mandible separately opens from the hinge.
 # Each station x,z,halfwidth,halfheight in real beak scale.
 upper=[(.073,.014,.060,.055),(.140,.030,.057,.054),(.215,.028,.046,.042),(.283,.009,.030,.028),(.344,-.023,.004,.007)]
 lower=[(.068,-.036,.050,.021),(.121,-.041,.048,.026),(.195,-.034,.040,.021),(.25,-.028,.023,.012),(.337,-.024,.004,.004)]
 def loft(stations,op=False):
  vs=[];m=12
  for x,z,ww,hh in stations:
   if op:
    dx,dz=x-.07,z+.026;c=math.cos(.43);sn=math.sin(.43);x=.07+c*dx+sn*dz;z=-.026-sn*dx+c*dz
   for j in range(m):
    t=j*math.tau/m;vs.append(h+f*x+s*(math.cos(t)*ww)+u*(z+math.sin(t)*hh))
  faces=[]
  for i in range(len(stations)-1):
   for j in range(m):faces.append((i*m+j,i*m+(j+1)%m,(i+1)*m+(j+1)%m,(i+1)*m+j))
  faces.extend([tuple(range(m-1,-1,-1)),tuple(range((len(stations)-1)*m,len(stations)*m))])
  obj=W.mesh(n+(' lower' if op else ' upper'),vs,faces,'bill')
  for p in obj.data.polygons:p.use_smooth=True
  return obj
 loft(upper,False);loft(lower,opening)
 # Small dark nostril and ridge glint, not a colored beak.
 for side in [-1,1]:
  ell('nostril',h+f*.133+s*(side*.050)+u*.035,(.014,.005,.006),'pupil')
 return h+f*.337+u*(-.018)
def head(h,yaw,pitch,mark,calling=False):
 h=Vector(h);f=Vector((math.cos(yaw)*math.cos(pitch),math.sin(yaw)*math.cos(pitch),math.sin(pitch)))
 s=Vector((-math.sin(yaw),math.cos(yaw),0));u=f.cross(s).normalized()
 def rel(x,y,z):return h+f*x+s*y+u*z
 def he(n,pos,sc,mat):
  o=ell(n,pos,sc,mat);o.rotation_mode='QUATERNION';o.rotation_quaternion=f.to_track_quat('X','Z');return o
 he('large raven cranium',h,(.153,.118,.129),'raven')
 he('rounded forehead',rel(.064,0,.03),(.11,.106,.099),'ravenblack')
 he('jaw cheek',rel(.025,0,-.057),(.132,.117,.077),'ravenblack')
 # Shaggy throat hackles flow down into breast, with a serrated rather
 # than toy-rounded neckline. Native pigment pass accentuates tips.
 for i in range(7):
  y=(i-3)*.028;z=-.047-.01*(i%2)
  p=rel(.055,y,z);q=rel(.055-abs(i-3)*.009,y*1.22,-.195-(i%3)*.022)
  blade('throat hackle',p,q,.022,'hackles',normal=(0,-1 if i<3 else 1,.1),thick=.007)
 for sgn in [-1,1]:
  eye=rel(.049,sgn*.111,.034)
  he('small dark orbital rim',eye,(.025,.011,.022),'eyering')
  eye2=eye+s*sgn*.009
  he('small dark eye',eye2,(.018,.007,.018),'pupil')
  ell('brief catchlight',eye2+s*sgn*.004+u*.008,(.005,.003,.005),'glint')
  if sgn==-1:mark['eyes'].append(eye2)
 mark['beak']=billshape('heavy recurved bill',h,f,s,u,calling);mark['head']=h
 if calling:mark['gape']=rel(.15,0,-.070)
def feet(zoff,hop=False):
 for side in [-1,1]:
  y=side*.085;x=.045+(side*.048)
  # Actual slender tarsus and grasping three front toes; claws near branch.
  heel=(x-.025,y,.137+zoff);ank=(x+.065,y,.044+zoff)
  # Feathered thighs join the tarsus to body; no floating feet.
  between('lower thigh', (x-.060,y,.282+zoff),heel,.044,.041,'ravenblack')
  W.bone('short black tarsus',heel,ank,.023,.016,'foot')
  for j in [-1,0,1]:
   a=(ank[0],y+j*.017,ank[2]);b=(ank[0]+.091-abs(j)*.018,y+j*.031,.019+zoff)
   if hop:b=(b[0]-.015,b[1],b[2]+.025)
   W.bone('forward toe',a,b,.011,.006,'foot');W.bone('hook claw',b,(b[0]+.022,b[1],b[2]-.011),.006,.002,'claw')
  W.bone('hind toe',(ank[0],y,ank[2]),(ank[0]-.061,y+.006,.02+zoff),.01,.005,'foot')
def perched(i):
 zoff=.09 if i==3 else 0
 body(zoff,lean=.12 if i==2 else 0);fold(zoff);feet(zoff,i==3)
 mark={'eyes':[]}
 if i==1: # foraging head lowered, thick neck flexes forward
  between('extended foraging neck',(.10,0,.59+zoff),(.32,0,.45+zoff),.103,.115,'raven')
  h=(.315,0,.45+zoff);yaw=-.10;pitch=-.33
 elif i==2: # calling/alert open bill, strong throat extends
  between('extended calling neck',(.11,0,.59+zoff),(.285,0,.69+zoff),.119,.119,'raven')
  h=(.30,0,.71+zoff);yaw=-.10;pitch=.075
 else:
  between('thick perched neck',(.12,0,.59+zoff),(.24,0,.70+zoff),.116,.118,'raven')
  h=(.25,0,.71+zoff);yaw=-.18 if i==3 else -.12;pitch=-.04
 head(h,yaw,pitch,mark,i==2)
 return mark
def flight(i):
 # Broad wings, fingered outer primary tips of a raven. Wings have a
 # connected leading/trailing plate and overlapping feathers, rather
 # than loosely attached sticks or mascot arms.
 ell('flight barrel',(-.025,0,.47),(.31,.145,.142),'raven')
 ell('flight shoulders',(.16,0,.49),(.18,.16,.141),'raven')
 ell('neck',(.275,0,.51),(.15,.112,.114),'ravenblack')
 for j in range(7):
  s=(j-3)/3
  blade('wedge flight tail',(-.24,s*.085,.45),(-.57-.087*(1-abs(s)),s*.123,.35),.035,'primary',normal=(0,0,1),thick=.007)
 for side in [-1,1]:
  root=Vector((.12,side*.13,.49));el=Vector((.02,side*.39,.60 if i==4 else .41))
  wr=Vector((-.105,side*.66,.77 if i==4 else .25));tip=Vector((-.25,side*.88,.87 if i==4 else .13))
  between('upper wing continuous',root,el,.155,.056,'ravenwing');between('lower wing continuous',el,wr,.116,.041,'ravenwing')
  between('tapered outer wing',wr,tip,.067,.028,'ravenwing')
  for j in range(10):
   t=j/9
   q=root.lerp(el,t/.44) if t<.44 else el.lerp(wr,(t-.44)/.30) if t<.74 else wr.lerp(tip,(t-.74)/.26)
   # Broad overlapping flight feathers, slight gaps only at wing tips.
   width=.080-.034*t
   dest=q+Vector((-.30+.075*t,side*(.018+.057*t),-.030 if i==4 else -.022))
   blade('flight primary/secondary',q,dest,width,'primary',normal=(0,side,.4),thick=.010)
  for j in range(6):
   q=root.lerp(wr,j/6);dest=q+Vector((-.17,side*.025,-.016))
   blade('flight coverts',q,dest,.057,'coverts' if j%3==0 else 'ravenwing',normal=(0,side,.35),thick=.013)
 mark={'eyes':[]};head((.33,0,.515),-.12,-.04,mark)
 return mark
def camera(i):
 sc,_=W.camera('fox');sc.cycles.samples=20;sc.render.resolution_x=sc.render.resolution_y=D
 c=sc.camera;target=Vector((-.12,0,.36) if i>=4 else (-.035,0,.41))
 pos=Vector((2.9,-8.1,2.25));c.location=target+pos;c.rotation_euler=(target-c.location).to_track_quat('-Z','Y').to_euler()
 c.data.ortho_scale=1.57;bpy.context.view_layer.update();return sc
def main():
 frames=[];marks=[]
 for i in range(N):
  setup();m=perched(i) if i<4 else flight(i);sc=camera(i)
  def project(v):
   q=world_to_camera_view(sc,sc.camera,v);return [q.x*D,(1-q.y)*D]
  marks.append({k:[project(v) for v in x] if isinstance(x,list) else project(x) for k,x in m.items()})
  path=os.path.join(TEMP,f'raven{i}.png');sc.render.filepath=path;bpy.ops.render.render(write_still=True)
  pic=bpy.data.images.load(path,check_existing=False);frames.append(list(pic.pixels[:]));bpy.data.images.remove(pic)
 low=min(y for data in frames[:3] for y in range(D) if any(data[(y*D+x)*4+3]>.35 for x in range(D)))
 shift=max(0,low-2);out=[0.]*(D*N*D*4)
 for i,data in enumerate(frames):
  for y in range(D-shift):
   a=(y+shift)*D*4;dst=(y*D*N+i*D)*4;out[dst:dst+D*4]=data[a:a+D*4]
 for m in marks:
  for v in m.values():
   if not v:continue
   if isinstance(v[0],list):
    for q in v:q[1]+=shift
   else:v[1]+=shift
 im=bpy.data.images.new('raven',D*N,D,alpha=True);im.pixels.foreach_set(out);im.filepath_raw=os.path.join(OUT,'raven_poseguide.png');im.file_format='PNG';im.save();bpy.data.images.remove(im)
 (open(os.path.join(OUT,'raven_landmarks.json'),'w')).write(json.dumps(marks,indent=2))
if __name__=='__main__':main()
