import bpy,math,os
import os; S=os.environ['MAID_WORK']
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=S+'/maid.glb')
arm=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]; me=[o for o in bpy.data.objects if o.type=='MESH' and len(o.data.vertices)>1000][0]
print('bones',len(arm.data.bones),'verts',len(me.data.vertices),'groups',len(me.vertex_groups))
# same blending of the two texture positions as in the game
mat=me.data.materials[0]; nt=mat.node_tree; b=[n for n in nt.nodes if n.type=='BSDF_PRINCIPLED'][0]; t0=[n for n in nt.nodes if n.type=='TEX_IMAGE'][0]
print([a.name for a in me.data.attributes],[u.name for u in me.data.uv_layers])
uv=nt.nodes.new('ShaderNodeUVMap'); uv.uv_map=me.data.uv_layers[1].name; t1=nt.nodes.new('ShaderNodeTexImage'); t1.image=t0.image; nt.links.new(uv.outputs[0],t1.inputs[0])
at=nt.nodes.new('ShaderNodeAttribute'); at.attribute_name='_BLEND'; mx=nt.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'
nt.links.new(at.outputs['Fac'],mx.inputs[0]); nt.links.new(t0.outputs[0],mx.inputs[6]); nt.links.new(t1.outputs[0],mx.inputs[7]); nt.links.new(mx.outputs[2],b.inputs['Base Color'])
sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=24; sc.cycles.use_denoising=False
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.75,.72,.68,1); w.node_tree.nodes['Background'].inputs[1].default_value=1.0
bpy.ops.wm.save_as_mainfile(filepath=S+'/maid.blend',compress=True)
cd=bpy.data.cameras.new('c'); cam=bpy.data.objects.new('c',cd); sc.collection.objects.link(cam); sc.camera=cam; cd.type='ORTHO'; cd.ortho_scale=1.85
sc.render.resolution_x,sc.render.resolution_y=560,960; sc.view_settings.view_transform='Standard'
a=math.radians(-40); cam.location=(math.sin(a)*5+.14,-math.cos(a)*5+0.0,.82); cam.rotation_euler=(math.radians(90),0,a); cam.location.x+=0
sc.render.filepath=S+'/bl.png'; bpy.ops.render.render(write_still=True)
