import bpy,math,sys,json
from mathutils import Vector,Quaternion
from pathlib import Path
root=Path(__file__).resolve().parent
dest=Path(sys.argv[sys.argv.index('--')+1]).resolve() if '--' in sys.argv else root.parents[1]/'assets/game/locations/relay_power'
dest.mkdir(parents=True,exist_ok=True)
# Local Blender Z is converted to Three.js Y by the glTF exporter.
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
for m in bpy.data.materials: bpy.data.materials.remove(m)
atlas=bpy.data.images.load(str(root/'power_atlas.png'));atlas.pack()
def mat(name,rough,metal,coat=0):
 m=bpy.data.materials.new(name);m.use_nodes=True;nt=m.node_tree
 bs=nt.nodes.get('Principled BSDF');bs.inputs['Roughness'].default_value=rough;bs.inputs['Metallic'].default_value=metal
 bs.inputs['Coat Weight'].default_value=coat;bs.inputs['Coat Roughness'].default_value=.34
 tex=nt.nodes.new('ShaderNodeTexImage');tex.image=atlas;tex.interpolation='Closest';nt.links.new(tex.outputs['Color'],bs.inputs['Base Color'])
 return m
opaque=mat('ADS weathered painted surfaces',.86,.12)
cells=mat('ADS solar cell glass laminate',.34,.12,.48)
# True low-resolution 512x256 atlas: 120x120 paint clusters, 4-texel bleed.
tiles={'tower':(0,0),'steel':(1,0),'concrete':(2,0),'blade':(0,1),'cell':(1,1),'cabinet':(2,1)}
def UV(tile,u,v):
 x,y=tiles[tile];W=512;H=256
 return ((x*128+4+.5+max(0,min(1,u))*119)/W,1-(y*128+4+.5+max(0,min(1,1-v))*119)/H)
class Build:
 def __init__(self):self.V=[];self.F=[];self.A=[];self.M=[]
 def face(self,coords,tile,uvs=None):
  i=len(self.V);self.V.extend([tuple(v) for v in coords]);self.F.append(tuple(range(i,i+len(coords))))
  if uvs is None:uvs=[(0,0),(1,0),(1,1),(0,1)] if len(coords)==4 else [(0,0),(1,0),(.5,1)]
  self.A.append([UV(tile,u,v) for u,v in uvs]);self.M.append(1 if tile=='cell' else 0)
 def box(self,c,size,tile,rot=None,top_tile=None,front_tile=None):
  x,y,z=[v/2 for v in size];v=[(-x,-y,-z),(x,-y,-z),(x,y,-z),(-x,y,-z),(-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)]
  v=[(rot@Vector(p) if rot else Vector(p))+Vector(c) for p in v]
  for i,f in enumerate([(0,3,2,1),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7)]):
   face_tile=top_tile if i==5 and top_tile else front_tile if i==1 and front_tile else tile
   coords=[v[j] for j in f]
   if face_tile in ('steel','concrete','tower','blade'):
    w=(coords[1]-coords[0]).length; h=(coords[3]-coords[0]).length
    su=min(1,max(3/120,w*38/120));sv=min(1,max(3/120,h*38/120))
    u0=(1-su)*.48;v0=(1-sv)*.42
    self.face(coords,face_tile,[(u0,v0),(u0+su,v0),(u0+su,v0+sv),(u0,v0+sv)])
   else:self.face(coords,face_tile)
 def cylinder(self,c,z0,z1,r0,r1,tile,N=16):
  cx,cy=c;lo=[Vector((cx+r0*math.cos(2*math.pi*i/N),cy+r0*math.sin(2*math.pi*i/N),z0)) for i in range(N)];hi=[Vector((cx+r1*math.cos(2*math.pi*i/N),cy+r1*math.sin(2*math.pi*i/N),z1)) for i in range(N)]
  for i in range(N):
   j=(i+1)%N;u0=i/N;u1=(i+1)/N
   self.face([lo[i],lo[j],hi[j],hi[i]],tile,[(u0,0),(u1,0),(u1,1),(u0,1)])
   self.face([(cx,cy,z0),lo[j],lo[i]],tile,[(.5,.5),(0,0),(1,0)])
   self.face([(cx,cy,z1),hi[i],hi[j]],tile,[(.5,.5),(0,0),(1,0)])
 def beam(self,a,b,w,d,tile):
  a=Vector(a);b=Vector(b);delta=b-a;extra=delta.to_track_quat('Z','Y').to_matrix()
  self.box((a+b)/2,(w,d,delta.length),tile,extra)
 def create(self,name,parent=None):
  mesh=bpy.data.meshes.new(name);mesh.from_pydata(self.V,[],self.F);mesh.update()
  mesh.materials.append(opaque);mesh.materials.append(cells);uv=mesh.uv_layers.new(name='Painted UV atlas')
  for poly,fc,m in zip(mesh.polygons,self.A,self.M):
   poly.material_index=m
   for j,val in zip(poly.loop_indices,fc):uv.data[j].uv=val
  o=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(o)
  if parent:o.parent=parent
  return o
def empty(name,loc=(0,0,0),parent=None):
 o=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(o);o.parent=parent;o.location=loc;return o
# -------------------- TURBINE --------------------
tower_root=empty('StationWindTurbine');fixed=Build()
fixed.box((0,0,.16),(2.15,2.15,.32),'concrete')
fixed.box((0,0,.33),(1.46,1.46,.12),'steel')
fixed.cylinder((0,0),.39,.60,.74,.74,'steel',16)
# Four believable modular tower sections; bolted collars and weathered finish.
ranges=[(.60,3.70,.51,.45),(3.70,6.75,.45,.38),(6.75,9.80,.38,.31),(9.80,12.8,.31,.25)]
for i,(lo,hi,r0,r1) in enumerate(ranges):
 fixed.cylinder((0,0),lo,hi,r0,r1,'tower',16)
 if i<3:fixed.cylinder((0,0),hi-.055,hi+.055,r1+.045,r1+.045,'steel',16)
for i in range(8):
 a=2*math.pi*i/8;fixed.cylinder((.62*math.cos(a),.62*math.sin(a)),.50,.66,.065,.06,'steel',6)
# Low dark sealed service hatch, hinges, no fake glow.
fixed.box((0,.493,1.18),(.40,.11,1.0),'steel')
fixed.box((.16,.56,1.19),(.05,.03,.27),'steel')
fixed.box((.63,.30,.60),(.51,.49,.80),'steel',front_tile='cabinet')
fixed.beam((.64,.30,.99),(.24,.30,1.25),.06,.06,'steel')
tower=fixed.create('Tower_and_footing',tower_root)
yaw=empty('TurbineYaw',(0,0,12.8),tower_root);head=Build()
head.cylinder((0,0),-.13,.16,.35,.35,'steel',16)
# Angled housing with modest dimensions, front seal and rear service vent.
head.box((0,.30,.30),(.82,1.60,.61),'steel')
head.box((0,.30,.60),(.76,1.42,.12),'tower')
head.box((0,-.52,.30),(.67,.13,.52),'tower')
for k in range(5):head.box((0,1.115,.10+k*.09),(.52,.04,.045),'steel')
head.box((.425,.25,.31),(.035,.69,.35),'steel')
head.beam((0,-.62,.30),(0,-1.20,.30),.20,.20,'steel')
head.create('Nacelle',yaw)
rotor=empty('TurbineRotor',(0,-1.24,.30),yaw);blade_mesh=Build()
# Three tapered slightly swept composite blade geometries, low-poly but rounded pitch profile.
# Rotor spins around local Blender Y; exported glTF local Z axis with handedness converted.
def blade_ring(rad,chord,sweep,thick,angle):
 # four-point rounded diamond airfoil in tangential X and pitch Y.
 profile=[(-.48*chord,-.02),(0,-thick),(.52*chord,.04),(.03,thick)]
 theta=math.radians(angle);co,si=math.cos(theta),math.sin(theta)
 out=[]
 for tx,ty in profile:
  x=tx+sweep;z=rad;out.append((x*co+z*si,ty,-x*si+z*co))
 return out
segments=[(.34,.24,0,.09),(.74,.59,.02,.10),(1.65,.66,.04,.085),(2.85,.46,.14,.055),(3.79,.27,.27,.033),(4.35,.11,.36,.018),(4.43,.035,.38,.009)]
for angle in (0,120,240):
 rings=[blade_ring(*v,angle) for v in segments]
 for j in range(len(rings)-1):
  for i in range(4):
   q=(i+1)%4
   # Rust-resistant blade paint, wrapped to blade span with no moss at height.
   v0=segments[j][0]/4.43;v1=segments[j+1][0]/4.43
   blade_mesh.face([rings[j][i],rings[j][q],rings[j+1][q],rings[j+1][i]],'blade',[(i/4,v0),((i+1)/4,v0),((i+1)/4,v1),(i/4,v1)])
 blade_mesh.face(list(reversed(rings[0])),'steel');blade_mesh.face(rings[-1],'blade')
# Hub is a real low-sided, rounded cone, oriented along rotor axis. 
# Build axial cylinder then remap its Z to -Y (local rotor axis).
hub=Build();hub.cylinder((0,0),-.18,.34,.34,.25,'steel',16)
for v in hub.F:
 coords=[hub.V[j] for j in v];blade_mesh.face([(x,-z,y) for x,y,z in coords],'steel')
nose=Build();nose.cylinder((0,0),.34,.57,.25,.065,'tower',16)
for v in nose.F:
 coords=[nose.V[j] for j in v];blade_mesh.face([(x,-z,y) for x,y,z in coords],'tower')
rotor_mesh=blade_mesh.create('Rotor_blades_and_hub',rotor)
rotor.rotation_mode='XYZ'
scene=bpy.context.scene;scene.render.fps=24;scene.frame_start=0;scene.frame_end=96
for f in (0,24,48,72,96):
 rotor.rotation_euler=(0,2*math.pi*f/96,0);rotor.keyframe_insert(data_path='rotation_euler',frame=f)
if rotor.animation_data and rotor.animation_data.action:
 rotor.animation_data.action.name='RotorPreview_15rpm'
 for fc in rotor.animation_data.action.fcurves:
  for kp in fc.keyframe_points:kp.interpolation='LINEAR'
scene.frame_set(0)
def export_tree(root_obj,filepath,animation=False):
 bpy.ops.object.select_all(action='DESELECT')
 root_obj.select_set(True)
 for o in root_obj.children_recursive:o.select_set(True)
 bpy.context.view_layer.objects.active=root_obj
 bpy.ops.export_scene.gltf(filepath=str(filepath),export_format='GLB',use_selection=True,export_animations=animation,export_materials='EXPORT',export_yup=True,export_image_format='AUTO',export_apply=False)

# ------------------- SOLAR ARRAY -------------------
solar_root=empty('StationSolarArray',(0,0,0));rack=Build()
theta=math.radians(25);C=math.cos(theta);S=math.sin(theta);zmid=1.37
def pp(x,q,up=0):return (x,q*C-up*S,zmid+q*S+up*C)
def quad(x0,x1,q0,q1,up):return [pp(x0,q0,up),pp(x1,q0,up),pp(x1,q1,up),pp(x0,q1,up)]
W=1.40;D=1.63;gap=.075
# six separately framed dark cell modules; true planar reflective material (no billboard).
for col in range(3):
 for row in range(2):
  xc=(col-1)*(W+gap);qc=(row-.5)*(D+gap);x0=xc-W/2;x1=xc+W/2;q0=qc-D/2;q1=qc+D/2
  bottom=quad(x0,x1,q0,q1,-.075);top=quad(x0,x1,q0,q1,0)
  rack.face(list(reversed(bottom)),'steel')
  for i in range(4):j=(i+1)%4;rack.face([bottom[i],bottom[j],top[j],top[i]],'steel')
  # Metal border and inset glass: real frame rails, geometry prevents white wash.
  frame=.055;rot=Quaternion((1,0,0),theta).to_matrix()
  for xx in (x0+frame/2,x1-frame/2):rack.box(pp(xx,qc,.014),(frame,D,.045),'steel',rot)
  for qq in (q0+frame/2,q1-frame/2):rack.box(pp(xc,qq,.014),(W-frame*2,frame,.045),'steel',rot)
  rack.face(quad(x0+frame,x1-frame,q0+frame,q1-frame,.022),'cell')
# Rail supports and diagonal bracing, separate little concrete feet / realistic ground space.
for x in (-1.69,1.69):
 for q in (-1.17,1.17):
  xx,yy,zz=pp(x,q,-.10)
  rack.box((xx,yy,.12),(.54,.54,.24),'concrete')
  rack.beam((xx,yy,.24),(xx,yy,zz),.13,.13,'steel')
 rack.beam(pp(x,-1.48,-.11),pp(x,1.48,-.11),.13,.13,'steel')
 rack.beam((x,-1.17*C,.36),pp(x,1.04,-.16),.075,.075,'steel')
for q in (-1.20,0,1.20):rack.beam(pp(-2.12,q,-.12),pp(2.12,q,-.12),.11,.10,'steel')
rack.box((2.42,-.36,.15),(.65,.64,.30),'concrete')
rack.box((2.42,-.36,.61),(.54,.39,.75),'steel',front_tile='cabinet')
rack.box((2.42,-.36,1.0),(.61,.47,.075),'steel')
rack.beam((2.18,-.36,.51),(1.69,-.36,.78),.065,.065,'steel')
rack.create('SolarRack_and_six_glazed_modules',solar_root)

# Compact battery enclosure beside the utility shed, purely a visual prop.
battery_root=empty('StationBatteryCabinet',(0,0,0));bat=Build()
bat.box((0,0,.15),(1.76,1.14,.30),'concrete')
bat.box((0,0,.38),(1.53,.93,.17),'steel')
bat.box((0,0,.985),(1.46,.86,1.10),'steel')
bat.box((0,0,1.57),(1.56,.97,.13),'steel')
# Two separately modeled sealed doors and seams; no arbitrary text.
for x in (-.35,.35):
 bat.box((x,-.453,.98),(.668,.055,1.04),'steel',front_tile='cabinet')
 bat.box((x+.23,-.502,1.0),(.045,.04,.15),'steel')
 for z in (.62,1.35):bat.box((x-.31,-.495,z),(.065,.044,.092),'steel')
# Cable-entry shroud and dark side cooling grille.
bat.box((.765,.18,.49),(.14,.34,.28),'steel')
for z in (.65,.76,.87,.98):bat.box((.754,.16,z),(.035,.40,.04),'steel')
bat.create('Battery_cabinet_and_footing',battery_root)

# Keep separate models in one packed editable source scene. Review scene built separately.
bpy.ops.file.pack_all()
bpy.ops.object.select_all(action='DESELECT')
for o in [tower_root,solar_root,battery_root]+list(tower_root.children_recursive)+list(solar_root.children_recursive)+list(battery_root.children_recursive):o.select_set(True)
bpy.context.view_layer.objects.active=tower_root
bpy.ops.export_scene.gltf(filepath=str(dest/'relay_power.glb'),export_format='GLB',use_selection=True,export_animations=True,export_materials='EXPORT',export_yup=True,export_image_format='AUTO')
print('ASSETS_READY',flush=True)
