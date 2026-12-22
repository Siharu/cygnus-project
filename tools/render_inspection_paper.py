"""Render the game's blank, worn inspection slip from actual paper geometry.

Run: blender -b -t 4 --python tools/render_inspection_paper.py
No text is baked: live UI supplies each inspection's own accessible copy.
"""
import bpy
import math
import random
from pathlib import Path
from mathutils import Vector

OUT = Path(__file__).resolve().parents[1] / "assets/game/journal/inspection_slip.png"
rng = random.Random(421)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)

def srgb(hexcode):
    rgb = [int(hexcode[i:i+2], 16)/255 for i in (0,2,4)]
    return tuple(c/12.92 if c < .04045 else ((c+.055)/1.055)**2.4 for c in rgb)+(1,)

def noise(nodes, links, coord, scale, detail=2, rough=.62, mapping=None):
    if mapping:
        vec=nodes.new('ShaderNodeVectorMath');vec.operation='MULTIPLY'
        links.new(coord,vec.inputs[0]);vec.inputs[1].default_value=mapping
        coord=vec.outputs['Vector']
    n=nodes.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=scale
    n.inputs['Detail'].default_value=detail;n.inputs['Roughness'].default_value=rough
    links.new(coord,n.inputs['Vector'])
    return n.outputs['Fac']

def ramp(nodes, links, fac, colors):
    r=nodes.new('ShaderNodeValToRGB')
    for i,(pos,col) in enumerate(colors):
        item=r.color_ramp.elements[i] if i<2 else r.color_ramp.elements.new(pos)
        item.position=pos;item.color=srgb(col) if isinstance(col,str) else (col,col,col,1)
    links.new(fac,r.inputs['Fac'])
    return r.outputs['Color']

def mix(nodes, links, a, b, factor, mode='MIX'):
    n=nodes.new('ShaderNodeMixRGB');n.blend_type=mode
    if isinstance(factor,(int,float)):n.inputs[0].default_value=factor
    else:links.new(factor,n.inputs[0])
    links.new(a,n.inputs[1]);links.new(b,n.inputs[2])
    return n.outputs[0]

def make_material(name,tape=False):
    m=bpy.data.materials.new(name);m.use_nodes=True
    ns=m.node_tree.nodes;ls=m.node_tree.links;ns.clear()
    out=ns.new('ShaderNodeOutputMaterial');p=ns.new('ShaderNodeBsdfPrincipled')
    co=ns.new('ShaderNodeTexCoord').outputs['Object']
    if not tape:
        # The paper is unevenly aged, with fine mottled pulp, foxing at
        # the margin, and two overlapping scales of real fibre bump.
        cloud=noise(ns,ls,co,4.8,4,.7)
        base=ramp(ns,ls,cloud,[(.16,'b5a17d'),(.46,'d4c3a0'),(.82,'e1d3b5')])
        fox=noise(ns,ls,co,35,3,.62)
        flecks=ramp(ns,ls,fox,[(.15,'796344'),(.29,'a18b68'),(.44,'f0e3c9'),(.79,'fff7e4')])
        base=mix(ns,ls,base,flecks,.34,'MULTIPLY')
        attr=ns.new('ShaderNodeAttribute');attr.attribute_name='edge_age'
        dusty=ramp(ns,ls,cloud,[(.16,'514432'),(.5,'9a8058'),(.84,'c9b08a')])
        color=mix(ns,ls,base,dusty,attr.outputs['Fac'])
        fib=noise(ns,ls,co,115,2,.65,(1.0,3.1,1.0))
        fine=noise(ns,ls,co,215,1,.5)
        bump=ns.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.22;bump.inputs['Distance'].default_value=.008
        ls.new(fib,bump.inputs['Height'])
        bump2=ns.new('ShaderNodeBump');bump2.inputs['Strength'].default_value=.20;bump2.inputs['Distance'].default_value=.003
        ls.new(fine,bump2.inputs['Height']);ls.new(bump.outputs['Normal'],bump2.inputs['Normal'])
        ls.new(bump2.outputs['Normal'],p.inputs['Normal'])
        p.inputs['Roughness'].default_value=.92
        p.inputs['Specular IOR Level'].default_value=.20
        ls.new(color,p.inputs['Base Color']);ls.new(p.outputs[0],out.inputs['Surface'])
    else:
        # Yellowed paper-backed transparent tape, cloudy glue and
        # broken adhesive tracks; shadows and overlaps are geometric.
        stain=noise(ns,ls,co,16,3,.72)
        color=ramp(ns,ls,stain,[(.12,'8b774d'),(.42,'b9a06b'),(.72,'d8c48e')])
        ls.new(color,p.inputs['Base Color']);p.inputs['Roughness'].default_value=.66
        p.inputs['Specular IOR Level'].default_value=.27
        p.inputs['Coat Weight'].default_value=.18;p.inputs['Coat Roughness'].default_value=.48
        fine=noise(ns,ls,co,115,2,.75,(1.0,6.0,1.0))
        bump=ns.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.26;bump.inputs['Distance'].default_value=.005
        ls.new(fine,bump.inputs['Height']);ls.new(bump.outputs['Normal'],p.inputs['Normal'])
        transluc=ns.new('ShaderNodeBsdfTransparent')
        transluc.inputs['Color'].default_value=srgb('e5d3a8')
        mixsh=ns.new('ShaderNodeMixShader')
        alpha=ramp(ns,ls,stain,[(.2,.47),(.75,.74)])
        ls.new(alpha,mixsh.inputs[0]);ls.new(transluc.outputs[0],mixsh.inputs[1]);ls.new(p.outputs[0],mixsh.inputs[2]);ls.new(mixsh.outputs[0],out.inputs[0])
    return m

def surface_z(x,y):
    z=.013*math.sin(x*3.2+y*2.3)+.009*math.sin(y*4.3-x*1.7)
    # Actual old folds: shallow creases and a secondary opposing trough.
    for dist,depth,width in [(y+.5-.12*x,.019,.038),(x-.48+.18*y,.014,.048),(y-1.03+.32*x,.010,.04)]:
        z+=depth*math.exp(-(dist/width)**2)-depth*.50*math.exp(-((dist-width*.95)/(width*.65))**2)
    ex=abs(x)/1.83;ey=abs(y)/1.65
    z+=.033*(max(0,ex-.84)/.16)**2*(.35+.65*math.sin(y*4.4)**2)
    z+=.040*(max(0,ey-.83)/.17)**2*(.4+.6*math.cos(x*4.3)**2)
    # The lower-right corner has lifted; top-left tape pins the sheet.
    z+=.20*max(0,(x-1.04)/.79)**2*max(0,(-y-.92)/.73)**2
    z-=.022*math.exp(-((x+1.2)**2+(y-1.45)**2)/.18)
    return z

def mesh_object(name,verts,faces,mat):
    me=bpy.data.meshes.new(name);me.from_pydata(verts,[],faces);me.update()
    ob=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(ob);ob.data.materials.append(mat)
    for poly in me.polygons:poly.use_smooth=True
    return ob

n,m=102,92
verts=[];faces=[];age=[]
# Edge irregularities use a seeded variation along each row/column,
# avoiding cartoon teeth (the torn lip is only a few image pixels wide).
left=[rng.uniform(-.012,.019) for _ in range(m+1)]
right=[rng.uniform(-.019,.012) for _ in range(m+1)]
top=[rng.uniform(-.017,.015) for _ in range(n+1)]
bottom=[rng.uniform(-.015,.019) for _ in range(n+1)]
for j in range(m+1):
    v=2*j/m-1
    for i in range(n+1):
        u=2*i/n-1
        x=u*1.83;y=v*1.65
        # Subtle uneven shape, nicks and an irregular torn lower edge.
        x+=(max(0,-u)**10*(left[j]+.017*math.sin(v*11)+.018*math.sin(v*28)))
        x+=(max(0,u)**10*(right[j]+.017*math.sin(v*15)-.024*math.exp(-((v-.36)/.075)**2)))
        y+=(max(0,v)**10*(top[i]+.011*math.sin(u*12)+.013*math.sin(u*31)))
        y+=(max(0,-v)**10*(bottom[i]+.032*math.sin(u*9)+.034*math.exp(-((u-.28)/.09)**2)))
        # Cut corners and knock from a lost tiny fragment.
        if u>.8 and v<-.8:x-=.09*((u-.8)/.2)*((-v-.8)/.2)
        if u<-.86 and v>.86:x+=.036*((-u-.86)/.14)*((v-.86)/.14)
        verts.append((x,y,surface_z(x,y)))
        dist=min((1-abs(u))*1.83,(1-abs(v))*1.65)
        edge=(.66*math.exp(-dist/.045)+.17*math.exp(-dist/.18))*(.68+.32*math.sin(u*19+v*27)**2)
        # Wide, faint tide mark, as from damp storage; avoid centre ink area.
        water=.13*math.exp(-((x+1.53)**2/.24+(y+1.21)**2/.13))
        age.append(min(.85,edge+water))
        if i<n and j<m:
            k=j*(n+1)+i;faces.append((k,k+1,k+n+2,k+n+1))
paper=mesh_object('Uneven aged pulp sheet',verts,faces,make_material('Paper, worn and foxed'))
attr=paper.data.attributes.new('edge_age','FLOAT','POINT')
for a,val in zip(attr.data,age):a.value=val
th=paper.modifiers.new('Paper thickness','SOLIDIFY');th.thickness=.0058;th.offset=-1

# Tape from a real strip, just over the top left edge. Keep whole tape in
# the corner section of the 9-slice UI texture to prevent stretching it.
tn,tm=46,12;verts=[];faces=[]
cx,cy=-1.20,1.65;ang=math.radians(-7.0)
ca,sa=math.cos(ang),math.sin(ang)
endL=[rng.uniform(-.022,.025) for _ in range(tm+1)]
endR=[rng.uniform(-.025,.022) for _ in range(tm+1)]
for j in range(tm+1):
    v=2*j/tm-1
    for i in range(tn+1):
        u=2*i/tn-1
        a=u*.49+max(0,-u)**8*endL[j]+max(0,u)**8*endR[j]
        b=v*.174+.005*math.sin(u*19+v*4)+.009*math.sin(u*6)
        x=cx+a*ca-b*sa;y=cy+a*sa+b*ca
        z=surface_z(x,max(-1.64,min(1.64,y)))+.014
        # Slight lift, sticky wrinkles, a corner beginning to peel.
        z+=.025*max(0,v-.42)**2+.018*max(0,u-.6)**2
        z+=.006*math.sin(u*18+v*9)*math.sin(v*5)
        verts.append((x,y,z))
        if i<tn and j<tm:
            k=j*(tn+1)+i;faces.append((k,k+1,k+tn+2,k+tn+1))
tape=mesh_object('Frayed adhesive strip',verts,faces,make_material('Yellowed adhesive tape',True))
th=tape.modifiers.new('Tape backing','SOLIDIFY');th.thickness=.003;th.offset=0

def area(name,pos,energy,size,col):
    data=bpy.data.lights.new(name,'AREA');data.energy=energy;data.shape='DISK';data.size=size;data.color=col
    ob=bpy.data.objects.new(name,data);bpy.context.collection.objects.link(ob);ob.location=pos
    ob.rotation_euler=(Vector((0,0,0))-ob.location).to_track_quat('-Z','Y').to_euler()
area('Broad angled daylight',(-3.2,2.5,5.0),470,4.0,(1,.94,.83))
area('Soft room bounce',(3,-2,4),110,5.0,(.78,.86,1))
area('Raking corner light',(2.5,3.6,2.4),80,3.1,(1,.85,.68))

cam_data=bpy.data.cameras.new('Near top-down orthographic')
cam_data.type='ORTHO';cam_data.ortho_scale=4.24
cam=bpy.data.objects.new('Near top-down orthographic',cam_data);bpy.context.collection.objects.link(cam)
cam.location=(0,-.18,8);cam.rotation_euler=(Vector((0,.07,0))-cam.location).to_track_quat('-Z','Y').to_euler()
sc=bpy.context.scene;sc.camera=cam
sc.world.color=(.26,.26,.26)
sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=48
sc.cycles.use_denoising=False
sc.render.film_transparent=True
sc.render.resolution_x=480;sc.render.resolution_y=468;sc.render.resolution_percentage=100
sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGBA';sc.render.image_settings.color_depth='8'
sc.view_settings.view_transform='Standard';sc.view_settings.look='None'
sc.view_settings.exposure=0
sc.render.filepath=str(OUT)
bpy.ops.render.render(write_still=True)
print('Wrote',OUT)
