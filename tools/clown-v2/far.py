# 離れて見るとき用の軽いピエロ（形だけ。色・動きは clown_v2.glb と共用）。export.py と eyes.py の後に実行する
import sys,os; sys.path.insert(0,'.'); from rnd import *
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath='out/clown_v2.glb'); O=[o for o in bpy.data.objects if o.type=='MESH']; tot=[0,0]
for o in bpy.data.objects: o.animation_data_clear()
for o in O:
    n=sum(len(p.vertices)-2 for p in o.data.polygons); bpy.context.view_layer.objects.active=o
    # 材質の境目を保つため、材質ごとに分けて減らしてから戻す
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); names=[m.name for m in o.data.materials]
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=1e-6); bpy.ops.mesh.separate(type='MATERIAL') if len(names)>1 else None; bpy.ops.object.mode_set(mode='OBJECT')
    P=list(bpy.context.selected_objects)
    for q in P:
        m=q.data.materials[q.data.polygons[0].material_index].name.split('.')[0]; k={'hair':.16,'skin':.30,'teeth':.16,'gum':.08,'eye':.30,'pupils':.30,'frill':.24,'body':.24}[m]
        d=q.modifiers.new('d','DECIMATE'); d.ratio=k; d.use_collapse_triangulate=True; bpy.context.view_layer.objects.active=q; bpy.ops.object.modifier_apply(modifier='d')
    bpy.ops.object.select_all(action='DESELECT'); [q.select_set(True) for q in P]; bpy.context.view_layer.objects.active=o
    if len(P)>1: bpy.ops.object.join()
    k=sum(len(p.vertices)-2 for p in o.data.polygons); tot[0]+=n; tot[1]+=k
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath='/home/claude/clown_v2/out/clown_v2_far.glb',export_format='GLB',use_selection=True,export_animations=False,export_image_format='NONE',export_yup=True,export_attributes=False,export_vertex_color='NONE',export_extras=False)
print('FAR',tot,os.path.getsize('out/clown_v2_far.glb')//1024,'KB',sorted(m.name for m in bpy.data.materials))
