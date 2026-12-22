"""Blender geometry-derived pane mask aligned to the command-post sprite.
Run blender -b -P tools/experiment_base_glass_mask.py. Only experimental assets are written.
"""
import bpy, math, json
from pathlib import Path
from mathutils import Vector
ROOT=Path(__file__).resolve().parents[1]
DEST=ROOT/'assets/game/locations/experiment'
meta=json.loads((DEST/'army_style.json').read_text())['command_post_0']
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(ROOT/'assets/game/locations/field.glb'))
sc=bpy.context.scene
obj=bpy.data.objects['command_post']
for o in list(sc.objects):
 if o!=obj:bpy.data.objects.remove(o,do_unlink=True)
obj.location=(0,0,0);obj.rotation_euler=(0,0,0)
# Materials already separate glass polygons from the frames. White/colored
# normal mask is visible only where the actual geometry's panes are visible.
glass={'paint_314449','paint_192b36','paint_365569','paint_668694','paint_eb9b45','paint_f8cf76'}
for m in obj.data.materials:
 m.use_nodes=True;nt=m.node_tree;nt.nodes.clear()
 output=nt.nodes.new('ShaderNodeOutputMaterial');emit=nt.nodes.new('ShaderNodeEmission');nt.links.new(emit.outputs[0],output.inputs['Surface'])
 if m.name in glass:
  geom=nt.nodes.new('ShaderNodeNewGeometry')
  mul=nt.nodes.new('ShaderNodeVectorMath');mul.operation='SCALE';mul.inputs[3].default_value=.5
  add=nt.nodes.new('ShaderNodeVectorMath');add.operation='ADD';add.inputs[1].default_value=(.5,.5,.5)
  nt.links.new(geom.outputs['Normal'],mul.inputs[0]);nt.links.new(mul.outputs[0],add.inputs[0]);nt.links.new(add.outputs[0],emit.inputs['Color'])
 else:emit.inputs['Color'].default_value=(0,0,0,1)
camdata=bpy.data.cameras.new('Native iso mask');cam=bpy.data.objects.new('Native iso mask',camdata);sc.collection.objects.link(cam);sc.camera=cam;camdata.type='ORTHO'
view=Vector((1,-1,1)).normalized();rot=(-view).to_track_quat('-Z','Y');right=rot@Vector((1,0,0));up=rot@Vector((0,1,0))
bpy.context.view_layer.update()
cs=[obj.matrix_world@Vector(v) for v in obj.bound_box]
target=right*((min(v.dot(right) for v in cs)+max(v.dot(right) for v in cs))/2)+up*((min(v.dot(up) for v in cs)+max(v.dot(up) for v in cs))/2)
cam.location=target+view*40;cam.rotation_euler=rot.to_euler();camdata.ortho_scale=max(meta['w'],meta['h'])/meta['ppm']
sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=4;sc.cycles.use_denoising=False
sc.render.threads_mode='FIXED';sc.render.threads=3;sc.render.film_transparent=True;sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGBA'
sc.render.resolution_x=meta['w'];sc.render.resolution_y=meta['h'];sc.render.resolution_percentage=100
sc.view_settings.view_transform='Raw';sc.view_settings.look='None';sc.view_settings.exposure=0;sc.view_settings.gamma=1
sc.render.filepath=str(DEST/'command_post_glass.png')
bpy.ops.render.render(write_still=True)
