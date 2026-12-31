import sys; sys.path.insert(0,'.'); from rnd import *
bpy.ops.wm.read_factory_settings(use_empty=True); s=setup((840,520),40); s.render.fps=75; bpy.ops.import_scene.gltf(filepath='out/clown_v2.glb'); O=bpy.data.objects
for o in O:
    if o.animation_data:
        o.animation_data.action=None
        for t in o.animation_data.nla_tracks: t.mute=t.name!='Roar'
F=[]
for i,(t,d,dz,ln,li) in enumerate(((0,(0,-1.2,.0),-.185,175,'white'),(.62,(0,-1.2,.0),-.2,130,'white'),(.62,(0,-1.1,.35),-.33,150,'white'),(.62,(0,-1.1,-.35),-.15,150,'white'))):
    s.frame_set(int(t*75)); bpy.context.view_layer.update(); h=O['head'].matrix_world@V((0,-.15,dz)); lights(li); f=f'img/g{i}.png'; shot(cam('c',h+V(d),h,ln),f); F.append(f)
sheet(F,'img/gum.png',2)
