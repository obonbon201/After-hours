import sys; sys.path.insert(0,'.'); from rnd import *
F=[]
for j,p in enumerate(('/tmp/before.glb','out/clown_v2.glb')):
    bpy.ops.wm.read_factory_settings(use_empty=True); s=setup((420,640),20); s.render.fps=75; bpy.ops.import_scene.gltf(filepath=p); O=bpy.data.objects
    for o in O:
        if o.animation_data:
            o.animation_data.action=None
            for t in o.animation_data.nla_tracks: t.mute=t.name!='Roar'
    s.frame_set(0); bpy.context.view_layer.update()
    for i,(l,li) in enumerate((((0,-9.2,2),'white'),((5.6,-7.2,2.5),'night'))): lights(li); f=f'img/c{j}{i}.png'; shot(cam('c',l,(0,0,1.93),62),f); F.append(f)
sheet(F,'img/cmp.png',4)
