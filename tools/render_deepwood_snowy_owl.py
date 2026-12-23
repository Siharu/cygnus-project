"""Original snowy-owl anatomical pose guides, reference study.
Run blender -b -t 2 -P tools/render_deepwood_snowy_owl.py -- /tmp/deepwood-snowy-owl
Then python tools/paint_deepwood_snowy_owl.py /tmp/deepwood-snowy-owl
No photo pixels imported. Human-supplied real snowy owl studies inform sloped
body/wing silhouette, continuous shoulders/head, yellow eyes and sparse barring.
"""
import bpy,math,os,sys,json,tempfile,importlib.util
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
p=os.path.join(os.path.dirname(os.path.abspath(__file__)),'render_woodland.py')
spec=importlib.util.spec_from_file_location('native_woodland',p)
W=importlib.util.module_from_spec(spec);spec.loader.exec_module(W)
OUT=sys.argv[sys.argv.index('--')+1] if '--' in sys.argv else '/tmp/deepwood-snowy-owl'
os.makedirs(OUT,exist_ok=True);TEMP=tempfile.mkdtemp(prefix='snowy-owl-')
D=96; N=6
def setup():
 W.setup()
 for k,c in {'owl':(.62,.64,.59),'owlshade':(.44,.49,.48),'owlwing':(.56,.58,.53),'owlfeather':(.72,.71,.64),
  'owlwarm':(.64,.60,.51),'owlcool':(.51,.58,.58),'owldark':(.29,.32,.31),'owlrim':(.075,.072,.063),
  'owlgold':(.62,.36,.025),'owlpupil':(.012,.015,.019),'owlglint':(.80,.80,.70),'owlclaw':(.19,.19,.18)}.items():W.material(k,c)
def ell(n,loc,scale,mat,angle=0):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=20,ring_count=14,location=loc)
 o=bpy.context.object;o.name=n;o.scale=scale;o.rotation_euler.y=angle
 for p in o.data.polygons:p.use_smooth=True
 return W.assign(o,mat)
def between(n,p,q,wide,thick,mat):
 pa,pb=Vector(p),Vector(q);d=pb-pa
 o=ell(n,(pa+pb)*.5,(d.length*.56,wide,thick),mat);o.rotation_mode='QUATERNION';o.rotation_quaternion=d.to_track_quat('X','Z');return o
def loft_body(zoff=0):
 # A single continuous feathered volume, no stacked head/body balls.
 # Sections taper rear mass, broad chest, thick shoulders into low head.
 sections=[(.055,-.015,.018,.028),(.095,-.03,.125,.093),(.17,-.065,.243,.144),(.26,-.08,.31,.187),
 (.37,-.065,.325,.214),(.47,.005,.286,.215),(.55,.095,.246,.196),(.63,.145,.209,.180),
 (.71,.181,.195,.197),(.79,.199,.194,.198),(.86,.190,.161,.176),(.91,.181,.105,.123),
 (.93,.18,.025,.04)]
 m=24;vs=[];f=[]
 for z,c,xr,yr in sections:
  for j in range(m):
   a=j*2*math.pi/m;vs.append((c+xr*math.cos(a),yr*math.sin(a),z+zoff))
 for i in range(len(sections)-1):
  for j in range(m):f.append((i*m+j,i*m+(j+1)%m,(i+1)*m+(j+1)%m,(i+1)*m+j))
 f.extend([tuple(range(m-1,-1,-1)),tuple(range((len(sections)-1)*m,len(sections)*m))])
 o=W.mesh('continuous owl breast neck and head',vs,f,'owl')
 for p in o.data.polygons:p.use_smooth=True
 return o
def wingplate(n,a,b,width,thick,mat):
 return between(n,a,b,width,thick,mat)
def face(h,az,mark,turn=0):
 # Tiny eyes for the actual head diameter, set forward in the low facial
 # feathers. No colored disc ring or oversized cartoon iris. The feathers
 # flow into forehead and breast; beak is small and downward hooked.
 a=az+turn;f=Vector((math.cos(a),math.sin(a),0));s=Vector((-math.sin(a),math.cos(a),0));u=Vector((0,0,1));h=Vector(h)
 def rel(x,y,z):return h+f*x+s*y+u*z
 def fell(n,p,sc,mat):
  o=ell(n,p,sc,mat);o.rotation_euler.z=a;return o
 # Soft forehead and bilateral cheek masses continuous with ruff.
 fell('low brow',rel(.137,0,.060),(.071,.164,.075),'owlfeather')
 for side in [-1,1]:
  fell('cheek feather padding',rel(.119,side*.091,-.054),(.048,.083,.089),'owlfeather')
  # Iris diameter .042 compared with .40m head width: real snowy owl ratio.
  ce=rel(.184,side*.083,.014)
  fell('dark feather eye recess',ce,(.021,.034,.033),'owlrim')
  iris=ce+f*.016;fell('muted amber iris',iris,(.012,.027,.028),'owlgold')
  pupil=iris+f*.010;fell('black pupil',pupil,(.008,.014,.016),'owlpupil')
  ell('eye glint',pupil+f*.006+u*.007+s*.004,(.004,.003,.004),'owlglint')
  # Stern rather than mascot: brow feathers partly hood top eye edge.
  fell('brow ruff',rel(.164,side*.083,.056),(.029,.040,.012),'owlfeather')
  if math.cos(turn)>.25 or side*(math.sin(turn))<.3:mark['eyes'].append(pupil)
 beak0=rel(.170,0,-.033);beak1=rel(.197,0,-.073);beak2=rel(.176,0,-.104)
 W.bone('hooked small dark beak upper',beak0,beak1,.024,.011,'owlrim')
 W.bone('downward tip',beak1,beak2,.012,.002,'owlpupil')
 mark['beak']=beak1;mark['head']=h
def folded_wings(zoff):
 # True long overlapping folded coverts and remiges taper back to the tail.
 # Major wing shape remains a sloped wing surface on the side of the body.
 for side in [-1,1]:
  y=side*.18
  wingplate('folded primary wing',(.13,y,.47+zoff),(-.51,side*.102,.205+zoff),.146,.088,'owlwing')
  for row in range(2):
   for j in range(5):
    x=.13-.082*j-.045*row;z=.48-.039*j-.055*row+zoff
    y2=y+side*(.044-.012*j-.012*row)
    wingplate('overlapping covert',(x,y2,z),(x-.13-.02*row,y2*.985,z-.073),.034,.016,'owlfeather' if (j+row)%3 else 'owlcool')
  for j in range(5):
   x=-.13-.035*j;y2=side*(.20-.019*j);z=.35-.022*j+zoff
   wingplate('long folded primary',(x,y2,z),(-.55-.025*j,side*(.108-.012*j),.19+zoff+.010*j),.035,.018,'owlwarm' if j%3==0 else 'owlfeather')
  # Sparse natural barring, a few strokes aligned with feather ends.
  for j in (1,3):
   x=-.15-.08*j;y2=side*(.208-.012*j);z=.34-.035*j+zoff
   wingplate('small gray feather bar',(x,y2,z),(x-.055,y2,z-.025),.009,.006,'owlshade')
 # Low tail fan, not a protruding round lump.
 for j in range(6):
  y=(j-2.5)*.048
  wingplate('long tail feather',(-.30,y*.8,.26+zoff),(-.69,y,.15+zoff),.032,.023,'owlwarm' if j in (0,5) else 'owlfeather')
def perched(i):
 zoff=.09 if i==3 else 0
 loft_body(zoff);folded_wings(zoff)
 # Snowy owl's thickly feathered ankles conceal almost all feet. The toes
 # wrap a branch, tiny dark claws at the bottom; no visible stick legs.
 for side in [-1,1]:
  ell('feathered foot',(.07,side*.088,.075+zoff),(.105,.064,.056),'owlshade')
  for toe in [-1,1]:
   a=(.075,side*.088+toe*.024,.038+zoff);b=(.155,side*.096+toe*.032,.024+zoff)
   W.bone('claw toe',a,b,.017,.007,'owlwarm')
   W.bone('hook claw',b,(.17,b[1],.013+zoff),.008,.002,'owlclaw')
 mark={'eyes':[]}
 turn=[0,.36,-.39,0][i]
 # Head itself is broad low-arched continuous mass, turn changes facial
 # features subtly while maintaining overall species shape.
 face((.188,0,.742+zoff),-1.13,mark,turn)
 return mark
def flight(i):
 # Stable forward flight posture, broad wing surfaces with fingered
 # rounded primaries. Long tail, body horizontal and head forward.
 ell('flight barrel',(-.06,0,.48),(.335,.185,.174),'owl')
 ell('flight shoulders',(.12,0,.50),(.20,.184,.151),'owl')
 ell('flight neck',(.233,0,.545),(.16,.173,.153),'owl')
 ell('head volume',(.325,0,.565),(.17,.187,.157),'owl')
 for j in range(6):
  y=(j-2.5)*.04
  wingplate('tail feather',(-.27,y*.7,.45),(-.69,y,.36),.028,.016,'owlwarm' if j%3==0 else 'owlfeather')
 for side in [-1,1]:
  # Elbow/wrist form a broad aerodynamic surface, with spanwise wing
  # feathers trailing behind the leading edge. No thin arm-like geometry.
  s=Vector((.12,side*.13,.50));e=Vector((.012,side*.40,.60 if i==4 else .41))
  w=Vector((-.12,side*.68,.81 if i==4 else .28));t=Vector((-.27,side*.93,.94 if i==4 else .17))
  # Feathered continuous plate side, layered coverts plus realistic primary tips.
  wingplate('upper wing mass',s,e,.185,.065,'owlwing');wingplate('lower wing mass',e,w,.137,.046,'owlwing')
  wingplate('wing tapered tip',w,t,.08,.028,'owlfeather')
  for j in range(10):
   v=j/9
   if v<.45:q=s.lerp(e,v/.45)
   elif v<.72:q=e.lerp(w,(v-.45)/.27)
   else:q=w.lerp(t,(v-.72)/.28)
   # Secondaries wide and long, primaries taper progressively near wing tip.
   ln=.38-.15*v
   dest=q+Vector((-ln,side*(.035+.055*v),-.044 if i==4 else -.025))
   wingplate('flight feather',q,dest,.068-.022*v,.017,'owlfeather' if j%3 else 'owlwarm')
   if j%3==1:
    b=q.lerp(dest,.69);wingplate('muted primary marking',b,b.lerp(dest,.66),.013,.006,'owlshade')
  for j in range(5):
   q=s.lerp(w,j/5);dest=q+Vector((-.17,side*.025,-.017))
   wingplate('leading covert',q,dest,.061,.025,'owlcool' if j%2 else 'owlfeather')
 mark={'eyes':[]};face((.325,0,.565),-.55,mark)
 return mark
def camera(i):
 sc,_=W.camera('fox');sc.cycles.samples=20;sc.render.resolution_x=sc.render.resolution_y=D
 c=sc.camera;target=Vector((-.15,0,.43) if i>=4 else (-.048,0,.48));pos=Vector((3.65,-7.60,2.28))
 c.location=target+pos;c.rotation_euler=(target-c.location).to_track_quat('-Z','Y').to_euler()
 c.data.ortho_scale=1.53
 bpy.context.view_layer.update();return sc
def main():
 frames=[];marks=[]
 for i in range(N):
  setup();m=perched(i) if i<4 else flight(i);sc=camera(i)
  def project(p):
   q=world_to_camera_view(sc,sc.camera,p);return [q.x*D,(1-q.y)*D]
  marks.append({k:[project(v) for v in x] if isinstance(x,list) else project(x) for k,x in m.items()})
  path=os.path.join(TEMP,f'owl{i}.png');sc.render.filepath=path;bpy.ops.render.render(write_still=True)
  pic=bpy.data.images.load(path,check_existing=False);frames.append(list(pic.pixels[:]));bpy.data.images.remove(pic)
 # Common baseline is exactly two transparent pixels below perched frame
 # feet; preserve relative hop and flight elevation.
 low=min(y for data in frames[:3] for y in range(D) if any(data[(y*D+x)*4+3]>.35 for x in range(D)))
 shift=max(0,low-2);out=[0.]*(D*N*D*4)
 for i,data in enumerate(frames):
  for y in range(D-shift):
   a=(y+shift)*D*4;dst=(y*D*N+i*D)*4;out[dst:dst+D*4]=data[a:a+D*4]
 for m in marks:
  for k,v in m.items():
   if not v:continue
   if isinstance(v[0],list):
    for q in v:q[1]+=shift
   else:v[1]+=shift
 im=bpy.data.images.new('snowy_owl',D*N,D,alpha=True);im.pixels.foreach_set(out)
 im.filepath_raw=os.path.join(OUT,'owl_poseguide.png');im.file_format='PNG';im.save();bpy.data.images.remove(im)
 with open(os.path.join(OUT,'owl_landmarks.json'),'w') as f:json.dump(marks,f,indent=2)
if __name__=='__main__':main()
