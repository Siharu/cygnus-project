"""
Cygnus Blender 4.0 Core Pipeline — Anatomical Low-Poly Sculpting, Custom Armatures,
30-FPS Actions + NLA Export, GLB Export, and True 8-Direction Isometric Rendering.

Coordinate & Direction Convention (verified against src/station/main.js & assets/game/player_idle.png):
  - Blender world: Character faces -Y (front), +Z up, +X character's left, -X character's right.
  - Root/origin at (0, 0, 0) on the ground plane.
  - Game camera: Orthographic, pitch 35.264 deg downward (Blender cam rot_x = 54.736 deg).
  - 8 sprite-sheet rows (no mirroring; camera orbits true 8 angles):
      row 0: N  (az=180 deg — back view)
      row 1: NE (az=135 deg — back-right)
      row 2: E  (az= 90 deg — profile right)
      row 3: SE (az= 45 deg — front-right)
      row 4: S  (az=  0 deg — front view)
      row 5: SW (az=-45 deg — front-left)
      row 6: W  (az=-90 deg — profile left)
      row 7: NW (az=-135 deg — back-left)
  - Scale calibration: PX_PER_PROJ_M = 55.0 across ALL creatures so every silhouette
    matches the Drifter's exact on-screen scale (Drifter ~1.75m -> ~86-90px in 64x96 cell).
"""
import math
import os
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector, Euler, Matrix

PX_PER_PROJ_M = 55.0
ISO_PITCH_DEG = 35.264
ISO_CAM_ROTX = math.radians(90.0 - ISO_PITCH_DEG)  # 54.736 deg

DIRECTIONS = [
    ("N",   180.0),
    ("NE",  135.0),
    ("E",    90.0),
    ("SE",   45.0),
    ("S",     0.0),
    ("SW",  -45.0),
    ("W",   -90.0),
    ("NW", -135.0),
]

def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = 30
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 16
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 3
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 1
    scene.cycles.transparent_max_bounces = 4
    scene.render.film_transparent = True
    scene.cycles.pixel_filter_type = 'BOX'
    scene.cycles.filter_width = 0.01
    scene.view_settings.view_transform = 'Standard'
    scene.view_settings.look = 'None'
    scene.view_settings.exposure = 0.0
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    return scene

def make_atlas_material(name, atlas_path, roughness=0.92, specular=0.06, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (400, 0)

    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (100, 0)
    bsdf.inputs["Roughness"].default_value = roughness
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = specular
    if "Metallic" in bsdf.inputs:
        bsdf.inputs["Metallic"].default_value = 0.0
    if emission_strength > 0.0 and "Emission Strength" in bsdf.inputs:
        bsdf.inputs["Emission Strength"].default_value = emission_strength

    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.name = "Cygnus_AtlasTex"
    tex.location = (-360, 120)
    tex.interpolation = 'Closest'
    tex.extension = 'CLIP'
    img = bpy.data.images.load(str(atlas_path), check_existing=True)
    img.pack()
    tex.image = img

    # Raytraced Cycles Ambient Occlusion for crisp anatomical crevice & limb-overlap shadows
    ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
    ao.name = "Cygnus_AO"
    ao.location = (-360, -140)
    ao.samples = 3
    ao.only_local = True
    ao.inputs["Distance"].default_value = 0.34

    mix = nt.nodes.new("ShaderNodeMixRGB")
    mix.name = "Cygnus_AOMult"
    mix.blend_type = 'MULTIPLY'
    mix.location = (-100, 40)
    mix.inputs["Fac"].default_value = 0.58

    nt.links.new(tex.outputs["Color"], mix.inputs["Color1"])
    nt.links.new(ao.outputs["Color"], mix.inputs["Color2"])
    nt.links.new(mix.outputs["Color"], bsdf.inputs["Base Color"])
    if emission_strength > 0.0 and "Emission Color" in bsdf.inputs:
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def _set_material_ao_enabled(arm_obj, enabled):
    """Bypass AO Mix node during glTF export so Base Color stays a clean direct TexImage link for Three.js."""
    mats = set()
    for ch in arm_obj.children:
        if ch.type == 'MESH' and ch.data:
            for m in ch.data.materials:
                if m and m.use_nodes:
                    mats.add(m)
    for m in mats:
        nt = m.node_tree
        tex = nt.nodes.get("Cygnus_AtlasTex")
        mix = nt.nodes.get("Cygnus_AOMult")
        bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if not (tex and mix and bsdf):
            continue
        bc = bsdf.inputs["Base Color"]
        for lk in list(bc.links):
            nt.links.remove(lk)
        if enabled:
            nt.links.new(mix.outputs["Color"], bc)
        else:
            nt.links.new(tex.outputs["Color"], bc)

def uv_swatch_box(gx, gy, grid=4, inset=0.015):
    """Return (u0, v0, u1, v1) in Blender UV space (v=0 bottom, v=1 top) matching Pillow top-down (gx, gy)."""
    step = 1.0 / grid
    u0 = gx * step + inset
    u1 = (gx + 1) * step - inset
    # Pillow gy=0 is top of image -> v in [1-step, 1]
    v1 = 1.0 - gy * step - inset
    v0 = 1.0 - (gy + 1) * step + inset
    return (u0, v0, u1, v1)

class SculptBuilder:
    """
    Clean low-poly anatomical mesh builder with per-vertex bone weights & atlas UV assignment.
    Builds lofted multi-ring organic forms (torsos, hunched backs, split jaws, limbs, claws,
    rib-flaps, hair locks, and taut tissue bridges) with clean edge loops for deformation.
    """
    def __init__(self, name):
        self.name = name
        self.bm = bmesh.new()
        self.uv_layer = self.bm.loops.layers.uv.new("UVMap")
        self.vert_weights = []  # parallel to bm.verts creation order

    def _new_vert(self, co, weights):
        v = self.bm.verts.new(co)
        # Normalize weights
        s = sum(weights.values())
        if s > 0:
            w = {k: val / s for k, val in weights.items() if val > 1e-4}
        else:
            w = {"root": 1.0}
        self.vert_weights.append(w)
        return v

    def add_loft(self, rings, uv_swatch, segs=10, cap_start=True, cap_end=True, profile=None, mat_idx=0):
        """
        rings: list of dicts:
          {
            'pos': (x, y, z),
            'rx': float, 'ry': float,
            'rot': (rx, ry, rz) optional Euler in radians (default faces +Z tangent),
            'w': {bone: weight},
            'skew_y': float optional,
            'pinch_back': float optional,
          }
        profile(theta, ring_dict) -> (px, py) multiplier on unit circle (optional custom silhouette!)
        """
        u0, v0, u1, v1 = uv_swatch_box(*uv_swatch)
        ring_verts = []
        n_rings = len(rings)

        # Estimate tangents along ring centers if rot not supplied
        pts = [Vector(r['pos']) for r in rings]
        for i, r in enumerate(rings):
            c = pts[i]
            if 'rot' in r and r['rot'] is not None:
                mat = Euler(r['rot'], 'XYZ').to_matrix()
            else:
                if i == 0:
                    tang = (pts[1] - pts[0])
                elif i == n_rings - 1:
                    tang = (pts[-1] - pts[-2])
                else:
                    tang = (pts[i + 1] - pts[i - 1])
                if tang.length < 1e-6:
                    tang = Vector((0, 0, 1))
                else:
                    tang.normalize()
                # Build stable frame with Z = tang
                ref = Vector((0, -1, 0)) if abs(tang.y) < 0.92 else Vector((1, 0, 0))
                x_ax = ref.cross(tang).normalized()
                y_ax = tang.cross(x_ax).normalized()
                mat = Matrix((x_ax, y_ax, tang)).transposed()

            rx, ry = r['rx'], r['ry']
            skew_y = r.get('skew_y', 0.0)
            rv = []
            for s in range(segs):
                th = (s / segs) * math.tau
                if profile is not None:
                    lx, ly = profile(th, r)
                    local = Vector((lx * rx, ly * ry + skew_y, 0.0))
                else:
                    local = Vector((math.cos(th) * rx, math.sin(th) * ry + skew_y, 0.0))
                world_co = c + mat @ local
                rv.append(self._new_vert(world_co, r['w']))
            ring_verts.append(rv)

        # Quad strips
        for i in range(n_rings - 1):
            va = ring_verts[i]
            vb = ring_verts[i + 1]
            tv0 = v0 + (v1 - v0) * (i / max(1, n_rings - 1))
            tv1 = v0 + (v1 - v0) * ((i + 1) / max(1, n_rings - 1))
            for s in range(segs):
                sn = (s + 1) % segs
                tu0 = u0 + (u1 - u0) * (s / segs)
                tu1 = u0 + (u1 - u0) * ((s + 1) / segs)
                try:
                    f = self.bm.faces.new((va[s], va[sn], vb[sn], vb[s]))
                    f.material_index = mat_idx
                    uvs = [(tu0, tv0), (tu1, tv0), (tu1, tv1), (tu0, tv1)]
                    for loop, uv in zip(f.loops, uvs):
                        loop[self.uv_layer].uv = uv
                except ValueError:
                    pass

        # End caps
        if cap_start and len(ring_verts[0]) >= 3:
            try:
                f = self.bm.faces.new(list(reversed(ring_verts[0])))
                f.material_index = mat_idx
                for loop in f.loops:
                    loop[self.uv_layer].uv = ((u0 + u1) * 0.5, v0)
            except ValueError:
                pass
        if cap_end and len(ring_verts[-1]) >= 3:
            try:
                f = self.bm.faces.new(ring_verts[-1])
                f.material_index = mat_idx
                for loop in f.loops:
                    loop[self.uv_layer].uv = ((u0 + u1) * 0.5, v1)
            except ValueError:
                pass

    def add_box(self, center, size, rot, uv_swatch, weights, mat_idx=0, taper_top=1.0):
        """Crisp faceted box/plate (useful for jaws, bone plates, teeth, collars, boots)."""
        cx, cy, cz = center
        sx, sy, sz = size[0] * 0.5, size[1] * 0.5, size[2] * 0.5
        mat = Euler(rot, 'XYZ').to_matrix()
        c = Vector((cx, cy, cz))
        corners = [
            (-sx, -sy, -sz), (sx, -sy, -sz), (sx, sy, -sz), (-sx, sy, -sz),
            (-sx * taper_top, -sy * taper_top, sz), (sx * taper_top, -sy * taper_top, sz),
            (sx * taper_top, sy * taper_top, sz), (-sx * taper_top, sy * taper_top, sz),
        ]
        vs = [self._new_vert(c + mat @ Vector(p), weights) for p in corners]
        u0, v0, u1, v1 = uv_swatch_box(*uv_swatch)
        quads = [
            (0, 3, 2, 1), (4, 5, 6, 7),
            (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7),
        ]
        for q in quads:
            try:
                f = self.bm.faces.new([vs[k] for k in q])
                f.material_index = mat_idx
                for loop, uv in zip(f.loops, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]):
                    loop[self.uv_layer].uv = uv
            except ValueError:
                pass

    def add_limb_chain(self, pts, radii, uv_swatch, w_chain, segs=8, profile=None, mat_idx=0):
        """Convenience wrapper for multi-segment limbs with smooth joint blending."""
        rings = []
        for p, r, w in zip(pts, radii, w_chain):
            rx, ry = (r, r) if isinstance(r, (int, float)) else r
            rings.append({'pos': p, 'rx': rx, 'ry': ry, 'w': w})
        self.add_loft(rings, uv_swatch, segs=segs, profile=profile, mat_idx=mat_idx)

    def add_spike(self, base, tip, r_base, uv_swatch, weights, segs=5, mat_idx=0):
        """Sharp calcified tooth, claw, or protruding rib/spine shard."""
        b = Vector(base)
        t = Vector(tip)
        mid = b.lerp(t, 0.55)
        self.add_loft([
            {'pos': tuple(b),   'rx': r_base,        'ry': r_base * 0.85, 'w': weights},
            {'pos': tuple(mid), 'rx': r_base * 0.55, 'ry': r_base * 0.48, 'w': weights},
            {'pos': tuple(t),   'rx': r_base * 0.08, 'ry': r_base * 0.08, 'w': weights},
        ], uv_swatch, segs=segs, cap_start=True, cap_end=True, mat_idx=mat_idx)

    def add_thread(self, p0, p1, sag, r, uv_swatch, w0, w1, segs=5, mat_idx=0):
        """Physical thread-like tissue strand bridging two split body structures."""
        v0, v1 = Vector(p0), Vector(p1)
        m1 = v0.lerp(v1, 0.33) + Vector((0, 0, -sag))
        m2 = v0.lerp(v1, 0.67) + Vector((0, 0, -sag))
        wm1 = {}
        wm2 = {}
        for k, v in w0.items():
            wm1[k] = wm1.get(k, 0) + v * 0.68
            wm2[k] = wm2.get(k, 0) + v * 0.32
        for k, v in w1.items():
            wm1[k] = wm1.get(k, 0) + v * 0.32
            wm2[k] = wm2.get(k, 0) + v * 0.68
        self.add_loft([
            {'pos': tuple(v0), 'rx': r * 1.45, 'ry': r * 1.45, 'w': w0},
            {'pos': tuple(m1), 'rx': r * 0.85, 'ry': r * 0.85, 'w': wm1},
            {'pos': tuple(m2), 'rx': r * 0.85, 'ry': r * 0.85, 'w': wm2},
            {'pos': tuple(v1), 'rx': r * 1.45, 'ry': r * 1.45, 'w': w1},
        ], uv_swatch, segs=segs, cap_start=True, cap_end=True, mat_idx=mat_idx)

    def build_object(self, materials, collection=None, smooth=False):
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        mesh = bpy.data.meshes.new(self.name + "_Mesh")
        self.bm.to_mesh(mesh)
        self.bm.free()

        for m in materials:
            mesh.materials.append(m)

        for poly in mesh.polygons:
            poly.use_smooth = True
        if hasattr(mesh, "use_auto_smooth"):
            mesh.use_auto_smooth = True
            mesh.auto_smooth_angle = math.radians(52.0)

        obj = bpy.data.objects.new(self.name, mesh)
        if collection is not None:
            collection.objects.link(obj)
        else:
            bpy.context.scene.collection.objects.link(obj)

        # Assign normalized vertex weights
        groups = {}
        for vi, wdict in enumerate(self.vert_weights):
            for bname, w in wdict.items():
                if bname not in groups:
                    groups[bname] = obj.vertex_groups.new(name=bname)
                groups[bname].add([vi], w, 'REPLACE')
        return obj

def build_armature(name, bone_specs, collection=None):
    """
    bone_specs: list of (bone_name, parent_name_or_None, head_xyz, tail_xyz)
    """
    arm_data = bpy.data.armatures.new(name + "_ArmData")
    arm_data.display_type = 'STICK'
    arm_obj = bpy.data.objects.new(name + "_Rig", arm_data)
    if collection is not None:
        collection.objects.link(arm_obj)
    else:
        bpy.context.scene.collection.objects.link(arm_obj)

    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode='EDIT')
    ebones = {}
    for bname, parent, head, tail in bone_specs:
        eb = arm_data.edit_bones.new(bname)
        eb.head = Vector(head)
        eb.tail = Vector(tail)
        if (eb.tail - eb.head).length < 0.02:
            eb.tail = eb.head + Vector((0, 0, 0.08))
        if parent and parent in ebones:
            eb.parent = ebones[parent]
            eb.use_connect = False
        ebones[bname] = eb
    bpy.ops.object.mode_set(mode='OBJECT')
    return arm_obj

def bind_mesh_to_armature(mesh_obj, arm_obj):
    mesh_obj.parent = arm_obj
    mod = mesh_obj.modifiers.new(name="Armature", type='ARMATURE')
    mod.object = arm_obj
    mod.use_vertex_groups = True

def create_action(arm_obj, action_name, frame_count, pose_fn, loop=True, interp='BEZIER'):
    """
    Create a 30-FPS Blender Action and push it to an NLA track for glTF multi-clip export.
    pose_fn(t_norm, frame_idx, pbones):
      Sets pbones[name].rotation_euler and/or .location (using XYZ rotation mode).
      t_norm runs 0.0 .. 1.0 across the action.
    """
    if not arm_obj.animation_data:
        arm_obj.animation_data_create()

    act = bpy.data.actions.new(name=action_name)
    act.use_fake_user = True
    arm_obj.animation_data.action = act

    for pb in arm_obj.pose.bones:
        pb.rotation_mode = 'XYZ'
        pb.location = (0.0, 0.0, 0.0)
        pb.rotation_euler = (0.0, 0.0, 0.0)
        pb.scale = (1.0, 1.0, 1.0)

    # Sample keyframes densely enough to preserve complex body-horror motion faithfully on glTF export
    step = 2 if frame_count >= 16 else 1
    frames = list(range(0, frame_count, step))
    if frames[-1] != frame_count:
        frames.append(frame_count)

    for f in frames:
        t_norm = 0.0 if (loop and f == frame_count) else (f / float(frame_count))
        for pb in arm_obj.pose.bones:
            pb.location = (0.0, 0.0, 0.0)
            pb.rotation_euler = (0.0, 0.0, 0.0)
        pose_fn(t_norm, f, arm_obj.pose.bones)
        for pb in arm_obj.pose.bones:
            pb.keyframe_insert(data_path="rotation_euler", frame=f + 1)
            if pb.location.length > 1e-5 or pb.name in ("root", "pelvis"):
                pb.keyframe_insert(data_path="location", frame=f + 1)

    for fcu in act.fcurves:
        for kp in fcu.keyframe_points:
            kp.interpolation = interp

    # Push to dedicated NLA track so glTF exports every action cleanly as its own named clip
    track = arm_obj.animation_data.nla_tracks.new()
    track.name = action_name
    strip = track.strips.new(action_name, 1, act)
    strip.action_frame_start = 1
    strip.action_frame_end = frame_count + 1
    track.mute = True  # unmuted during export or played via active action
    return act

def setup_cygnus_lights(scene):
    """Create both Dark Cygnus Moonlight and Neutral Studio lighting rigs inside the .blend."""
    def make_coll(name):
        c = bpy.data.collections.new(name)
        scene.collection.children.link(c)
        return c

    c_cyg = make_coll("Lights_Cygnus")
    c_stu = make_coll("Lights_Studio")

    def add_sun(coll, name, energy, color, rot_deg, angle_deg=6.0):
        ld = bpy.data.lights.new(name=name, type='SUN')
        ld.energy = energy
        ld.color = color
        ld.angle = math.radians(angle_deg)
        lo = bpy.data.objects.new(name, ld)
        lo.rotation_euler = tuple(math.radians(a) for a in rot_deg)
        coll.objects.link(lo)
        return lo

    # Dark Cygnus Moonlight: cold slate-blue key + cool fill + moon rim + subtle warm practical bounce accent
    add_sun(c_cyg, "Cygnus_MoonKey",    2.80, (0.78, 0.87, 1.00), (42, 0, 38), 10.0)
    add_sun(c_cyg, "Cygnus_CoolFill",   1.15, (0.62, 0.74, 0.94), (65, 0, -125), 30.0)
    add_sun(c_cyg, "Cygnus_RimEdge",    1.40, (0.74, 0.86, 1.00), (30, 0, -150), 12.0)
    add_sun(c_cyg, "Cygnus_WarmAccent", 0.35, (0.96, 0.74, 0.50), (74, 0, 125), 24.0)

    # Neutral Studio: balanced clean cool-neutral lighting for anatomy review
    add_sun(c_stu, "Studio_Key",  2.9, (0.97, 0.98, 1.00), (45, 0, 35), 8.0)
    add_sun(c_stu, "Studio_Fill", 1.15, (0.86, 0.90, 0.96), (62, 0, -120), 25.0)
    add_sun(c_stu, "Studio_Rim",  1.0, (0.90, 0.94, 1.00), (28, 0, 170), 12.0)

    # World ambient
    w = bpy.data.worlds.new("Cygnus_World")
    w.use_nodes = True
    bg = w.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0.14, 0.18, 0.26, 1.0)
        bg.inputs[1].default_value = 0.55
    scene.world = w
    return c_cyg, c_stu

def set_light_mode(scene, c_cyg, c_stu, mode="cygnus"):
    is_cyg = (mode == "cygnus")
    c_cyg.hide_render = not is_cyg
    c_cyg.hide_viewport = not is_cyg
    c_stu.hide_render = is_cyg
    c_stu.hide_viewport = is_cyg
    bg = scene.world.node_tree.nodes.get("Background")
    if bg:
        if is_cyg:
            bg.inputs[0].default_value = (0.13, 0.17, 0.25, 1.0)
            bg.inputs[1].default_value = 0.58
        else:
            bg.inputs[0].default_value = (0.36, 0.38, 0.42, 1.0)
            bg.inputs[1].default_value = 0.65

def setup_iso_camera(scene, cell_w, cell_h, bottom_pad_px=8, render_scale=2):
    cam_data = bpy.data.cameras.new("Cygnus_IsoCam")
    cam_data.type = 'ORTHO'
    cam_data.ortho_scale = max(cell_w, cell_h) / PX_PER_PROJ_M
    cam_data.clip_start = 0.1
    cam_data.clip_end = 100.0
    cam_obj = bpy.data.objects.new("Cygnus_IsoCam", cam_data)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    scene.render.resolution_x = cell_w * render_scale
    scene.render.resolution_y = cell_h * render_scale
    scene.render.resolution_percentage = 100

    # Ground contact (0, 0, 0) lands bottom_pad_px above cell bottom
    target_z = ((cell_h * 0.5 - bottom_pad_px) / PX_PER_PROJ_M) / math.cos(math.radians(ISO_PITCH_DEG))
    return cam_obj, target_z

def aim_iso_camera(cam_obj, az_deg, target_z, dist=14.0):
    """
    Aim orthographic camera at (0, 0, target_z) from true 8-direction azimuth az_deg:
      0 deg   -> S  (camera at (0, -D), looking +Y -> sees character FRONT)
      45 deg  -> SE (camera at (-0.707D, -0.707D) -> front-right)
      90 deg  -> E  (camera at (-D, 0) -> profile right)
      180 deg -> N  (camera at (0, +D) -> back view)
    """
    a = math.radians(az_deg)
    pitch = math.radians(ISO_PITCH_DEG)
    horiz = dist * math.cos(pitch)
    cx = -horiz * math.sin(a)
    cy = -horiz * math.cos(a)
    cz = target_z + dist * math.sin(pitch)
    cam_obj.location = (cx, cy, cz)
    # Point directly at target_z with world +Z up
    look = Vector((0.0, 0.0, target_z)) - cam_obj.location
    rot_q = look.to_track_quat('-Z', 'Y')
    cam_obj.rotation_euler = rot_q.to_euler()

def export_creature_glb(arm_obj, glb_path):
    """Export rigged + multi-clip animated GLB with embedded pixel-art textures."""
    Path(glb_path).parent.mkdir(parents=True, exist_ok=True)
    # Unmute all NLA tracks and clear active action during export so every NLA strip exports cleanly
    saved_act = arm_obj.animation_data.action if arm_obj.animation_data else None
    if arm_obj.animation_data:
        arm_obj.animation_data.action = None
        for tr in arm_obj.animation_data.nla_tracks:
            tr.mute = False

    bpy.ops.object.select_all(action='DESELECT')
    arm_obj.select_set(True)
    for ch in arm_obj.children:
        ch.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj

    _set_material_ao_enabled(arm_obj, False)
    bpy.ops.export_scene.gltf(
        filepath=str(glb_path),
        export_format='GLB',
        use_selection=True,
        export_yup=True,
        export_apply=False,
        export_texcoords=True,
        export_normals=True,
        export_materials='EXPORT',
        export_image_format='AUTO',
        export_skins=True,
        export_all_influences=False,
        export_animations=True,
        export_nla_strips=True,
        export_nla_strips_merged_animation_name="",
        export_def_bones=False,
        export_optimize_animation_size=False,
    )
    _set_material_ao_enabled(arm_obj, True)

    if arm_obj.animation_data:
        for tr in arm_obj.animation_data.nla_tracks:
            tr.mute = True
        arm_obj.animation_data.action = saved_act

def render_8dir_action(scene, arm_obj, cam_obj, target_z, action_name, frame_indices, out_dir):
    """Render true 8-direction frames (N..NW) for a specific Blender Action."""
    out_dir = Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    act = bpy.data.actions[action_name]
    arm_obj.animation_data.action = act
    for tr in arm_obj.animation_data.nla_tracks:
        tr.mute = True

    paths = []
    for r_idx, (dname, az) in enumerate(DIRECTIONS):
        aim_iso_camera(cam_obj, az, target_z)
        row_paths = []
        for c_idx, frame_num in enumerate(frame_indices):
            scene.frame_set(frame_num)
            fp = out_dir / f"r{r_idx}_{dname}_f{c_idx:02d}.png"
            scene.render.filepath = str(fp)
            bpy.ops.render.render(write_still=True)
            row_paths.append(str(fp))
        paths.append(row_paths)
    return paths

def render_presentation_shots(scene, arm_obj, cam_obj, target_z, c_cyg, c_stu, out_dir, prefix, pres_scale=1.18):
    """Render Neutral Studio, Dark Cygnus, and Viewport Clay close-up presentation views."""
    out_dir = Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    act = bpy.data.actions["idle"]
    arm_obj.animation_data.action = act
    scene.frame_set(1)

    orig_rx, orig_ry = scene.render.resolution_x, scene.render.resolution_y
    orig_engine = scene.render.engine
    orig_samples = scene.cycles.samples
    orig_trans = scene.render.film_transparent
    orig_filter = scene.cycles.filter_width
    orig_ortho = cam_obj.data.ortho_scale

    scene.render.resolution_x = 320
    scene.render.resolution_y = 384
    scene.cycles.samples = 20
    scene.cycles.filter_width = 0.8
    cam_obj.data.ortho_scale = orig_ortho * pres_scale

    # 1. Neutral Studio (3/4 front-right SE + back-left NW to show back anatomy!)
    set_light_mode(scene, c_cyg, c_stu, "studio")
    scene.render.film_transparent = False
    scene.world.node_tree.nodes["Background"].inputs[0].default_value = (0.14, 0.15, 0.18, 1.0)
    scene.world.node_tree.nodes["Background"].inputs[1].default_value = 1.0
    aim_iso_camera(cam_obj, 35.0, target_z)
    scene.render.filepath = str(out_dir / f"{prefix}_studio_front.png")
    bpy.ops.render.render(write_still=True)

    aim_iso_camera(cam_obj, 150.0, target_z)
    scene.render.filepath = str(out_dir / f"{prefix}_studio_back.png")
    bpy.ops.render.render(write_still=True)

    # 2. Dark Cygnus Environment lighting (cold moonlit night backdrop)
    set_light_mode(scene, c_cyg, c_stu, "cygnus")
    scene.world.node_tree.nodes["Background"].inputs[0].default_value = (0.025, 0.035, 0.058, 1.0)
    scene.world.node_tree.nodes["Background"].inputs[1].default_value = 1.0
    aim_iso_camera(cam_obj, 35.0, target_z)
    scene.render.filepath = str(out_dir / f"{prefix}_cygnus_front.png")
    bpy.ops.render.render(write_still=True)

    aim_iso_camera(cam_obj, 150.0, target_z)
    scene.render.filepath = str(out_dir / f"{prefix}_cygnus_back.png")
    bpy.ops.render.render(write_still=True)

    # 3. Viewport Clay + Cavity/Wire style (using BLENDER_WORKBENCH or clay override if headless)
    # Note: BLENDER_WORKBENCH needs OpenGL context; in headless Cycles we do a clean clay matcap pass!
    clay_mat = bpy.data.materials.new("_ClayPreview")
    clay_mat.use_nodes = True
    bsdf = clay_mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (0.42, 0.44, 0.48, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.72
    scene.view_layers[0].material_override = clay_mat
    set_light_mode(scene, c_cyg, c_stu, "studio")
    scene.world.node_tree.nodes["Background"].inputs[0].default_value = (0.18, 0.19, 0.21, 1.0)
    aim_iso_camera(cam_obj, 35.0, target_z)
    scene.render.filepath = str(out_dir / f"{prefix}_viewport_clay.png")
    bpy.ops.render.render(write_still=True)

    # Restore exact sprite render state
    scene.view_layers[0].material_override = None
    bpy.data.materials.remove(clay_mat)
    scene.render.resolution_x = orig_rx
    scene.render.resolution_y = orig_ry
    scene.render.engine = orig_engine
    scene.cycles.samples = orig_samples
    scene.render.film_transparent = orig_trans
    scene.cycles.filter_width = orig_filter
    cam_obj.data.ortho_scale = orig_ortho
    set_light_mode(scene, c_cyg, c_stu, "cygnus")
