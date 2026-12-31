import sys; sys.path.insert(0,'.'); from rnd import *
bpy.ops.wm.read_factory_settings(use_empty=True); s=setup((300,480),12); s.render.fps=75; bpy.ops.import_scene.gltf(filepath='out/clown_v2.glb'); O=bpy.data.objects; F=[]; lights('white')
for n,L in(('Walk',1.4933),('Run',.4427)):
    for o in O:
        if o.animation_data:
            o.animation_data.action=None
            for t in o.animation_data.nla_tracks: t.mute=t.name!=n
    for v in((9.2,0,2),(1.5,-9.2,2)):
        for k in range(3): x=L*k/6*75+3; s.frame_set(int(x),subframe=x%1); f=f'img/w{len(F)}.png'; shot(cam('c',v,(0,0,1.93),62),f); F.append(f)
sheet(F,'img/gait.png',6)
