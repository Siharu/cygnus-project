"""Experimental-only military sprite bake. Prepare source swatches with
python tools/experiment_base_ink.py prepare <output>, then run
blender -b -P tools/experiment_base_style.py -- <output>.
The original field.glb is read-only; all outputs stay in the supplied folder.
"""
import bpy, math, json, os, sys
from pathlib import Path
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
bpy.ops.wm.read_factory_settings(use_empty=True)
ROOT=Path(__file__).resolve().parents[1]
OUT=Path(sys.argv[sys.argv.index('--')+1]).resolve()
(OUT/'sprites').mkdir(parents=True,exist_ok=True)
bpy.ops.import_scene.gltf(filepath=str(ROOT/'assets/game/locations/field.glb'))
sc=bpy.context.scene
source={o.name:o for o in sc.objects if o.type=='MESH'}
print('SOURCE',list(source),flush=True)
# Build pixel material projections from original painted station art.
for m in list(bpy.data.materials):
 if not m.name.startswith('paint_'): continue
 m.use_nodes=True; nt=m.node_tree; n=nt.nodes; lk=nt.links
 bs=n.get('Principled BSDF')
 if not bs: continue
 base=tuple(bs.inputs['Base Color'].default_value[:3]); code=m.name[6:12]
 if code in {'473530','694938','946944','b88c56','312826','694c38','453e3c','947354'}: kind='wood'
 elif code in {'3b4335','565f46','79805d','505633','757247','353c26'}:kind='canvas'
 elif code in {'181c20','303337','4b5353','737973','39424c','273037','192b36','365569','668694','314449','496862','748b80'}:kind='steel'
 elif code in {'572929','9f4132','c36340','d4a145'}:kind='roof'
 else:kind='concrete'
 if code in {'39424c','694c38','453e3c','273037'}:kind='roof'
 tex=n.new('ShaderNodeTexImage');tex.image=bpy.data.images.load(str(OUT/'swatches'/f'{kind}.png'),check_existing=True);tex.interpolation='Closest';tex.projection='BOX';tex.projection_blend=.08;tex.extension='REPEAT'
 co=n.new('ShaderNodeTexCoord');scale=n.new('ShaderNodeVectorMath');scale.operation='SCALE';scale.inputs[3].default_value=.24 if kind=='roof' else .6 if kind=='wood' else .95
 lk.new(co.outputs['Object'],scale.inputs[0]);lk.new(scale.outputs['Vector'],tex.inputs['Vector'])
 rgb=n.new('ShaderNodeRGBToBW');lk.new(tex.outputs['Color'],rgb.inputs['Color'])
 ramp=n.new('ShaderNodeValToRGB');ramp.color_ramp.interpolation='CONSTANT'
 r=ramp.color_ramp;r.elements.remove(r.elements[1]);r.elements[0].position=0;r.elements[0].color=(.27,.31,.37,1)
 for pos,c in [(.12,(.55,.54,.52,1)),(.24,(.91,.91,.88,1)),(.42,(1.3,1.27,1.17,1)),(.68,(1.7,1.61,1.43,1))]:r.elements.new(pos).color=c
 lk.new(rgb.outputs[0],ramp.inputs[0])
 mul=n.new('ShaderNodeMixRGB');mul.blend_type='MULTIPLY';mul.inputs[0].default_value=.46 if kind=='roof' else .72;mul.inputs[1].default_value=(*base,1);lk.new(ramp.outputs['Color'],mul.inputs[2])
 # Weathering from block-scale worn pigment; retains original muted material hue.
 noise=n.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=5.7;noise.inputs['Detail'].default_value=2.0;noise.inputs['Roughness'].default_value=.75;lk.new(co.outputs['Object'],noise.inputs['Vector'])
 nr=n.new('ShaderNodeValToRGB');nr.color_ramp.interpolation='CONSTANT';nr.color_ramp.elements[0].position=.25;nr.color_ramp.elements[0].color=(.65,.69,.67,1);nr.color_ramp.elements[1].position=.72;nr.color_ramp.elements[1].color=(1.14,1.08,.94,1);nr.color_ramp.elements.new(.51).color=(.91,.93,.91,1);lk.new(noise.outputs['Fac'],nr.inputs[0])
 worn=n.new('ShaderNodeMixRGB');worn.blend_type='MULTIPLY';worn.inputs[0].default_value=.84
 if kind=='roof':
  pigment=n.new('ShaderNodeMixRGB');pigment.blend_type='MIX';pigment.inputs[0].default_value=.42;lk.new(mul.outputs[0],pigment.inputs[1]);lk.new(tex.outputs['Color'],pigment.inputs[2]);lk.new(pigment.outputs[0],worn.inputs[1])
 else:lk.new(mul.outputs[0],worn.inputs[1])
 lk.new(nr.outputs[0],worn.inputs[2]);lk.new(worn.outputs[0],bs.inputs['Base Color'])
 bs.inputs['Roughness'].default_value=.88
 bs.inputs['Specular IOR Level'].default_value=.24
# Render snapshots of original kit, fixed native isometric camera, transparent.
for o in source.values():o.hide_render=True
cam_data=bpy.data.cameras.new('Native isometric');cam=bpy.data.objects.new('Native isometric',cam_data);sc.collection.objects.link(cam);sc.camera=cam;cam_data.type='ORTHO'
world=bpy.data.worlds.new('Cloudy fill');sc.world=world;world.use_nodes=True;world.node_tree.nodes['Background'].inputs['Color'].default_value=(.32,.41,.53,1);world.node_tree.nodes['Background'].inputs['Strength'].default_value=.56
def light(name,loc,energy,color,size):
 d=bpy.data.lights.new(name,'AREA');d.energy=energy;d.color=color;d.shape='DISK';d.size=size
 o=bpy.data.objects.new(name,d);sc.collection.objects.link(o);o.location=loc;o.rotation_euler=(-o.location).to_track_quat('-Z','Y').to_euler()
 return o
light('Warm key',(-10,-13,18),2400,(1,.83,.62),9)
light('Cool fill',(12,3,12),950,(.66,.79,1),11)
sc.camera=cam
sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=24;sc.cycles.use_denoising=False
sc.render.threads_mode='FIXED';sc.render.threads=3
sc.render.film_transparent=True;sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGBA';sc.render.resolution_percentage=100
sc.view_settings.view_transform='Standard';sc.view_settings.look='None';sc.view_settings.exposure=.35;sc.view_settings.gamma=1
# Exact view angle matches game camera (Three.js Y-up).
view=Vector((1,-1,1)).normalized()
rot=(-view).to_track_quat('-Z','Y');right=rot@Vector((1,0,0));up=rot@Vector((0,1,0))
items=[('command_post',0),('mess_hut',1),('mess_hut',2),('ridge_tent',1),('sandbags',0),('sandbags',1),('sandbags',2),('fuel_drums',0),('log_bench',0),('fire_ring',0),('kit_lockers',1),('kit_lockers',2),('camp_cot',1),('aid_chest',1),('munitions_case',1),('munitions_case',3)]
meta={}
for name,turn in items:
 o=source[name];o.location=(0,0,0);o.rotation_euler.z=turn*math.pi/2;o.hide_render=False;bpy.context.view_layer.update()
 corners=[o.matrix_world@Vector(v) for v in o.bound_box]
 rmin,rmax=min(v.dot(right) for v in corners),max(v.dot(right) for v in corners)
 umin,umax=min(v.dot(up) for v in corners),max(v.dot(up) for v in corners)
 # uniform texel density, same sprite world dimensions regardless of orientation
 ppm=29 if name in ('command_post','mess_hut','ridge_tent') else 38
 w=math.ceil((rmax-rmin)*ppm)+12;h=math.ceil((umax-umin)*ppm)+12
 target=right*((rmin+rmax)/2)+up*((umin+umax)/2)
 cam.location=target+view*40;cam.rotation_euler=rot.to_euler()
 cam_data.ortho_scale=max(w,h)/ppm
 sc.render.resolution_x=w*2;sc.render.resolution_y=h*2;bpy.context.view_layer.update()
 anchor=world_to_camera_view(sc,cam,Vector((0,0,0)))
 key=f'{name}_{turn}'
 sc.render.filepath=str(OUT/'sprites'/f'{key}_raw.png')
 if not Path(sc.render.filepath).exists():bpy.ops.render.render(write_still=True)
 meta[key]={'anchor':[anchor.x,1-anchor.y],'ppm':ppm,'w':w,'h':h}
 (OUT/'meta.json').write_text(json.dumps(meta,indent=2))
 print('STYLE',key,w,h,flush=True)
 o.hide_render=True
# keep a genuine editable Blender model/material library, with assets visible again
for o in source.values():o.hide_render=False
for i,o in enumerate(source.values()):o.location=(20*(i%7-3),20*(3-i//7),0);o.rotation_euler.z=0
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'base-stylized.blend'))
