import sys; sys.path.insert(0,'.'); from rnd import *
bpy.ops.wm.read_factory_settings(use_empty=True); s=setup((560,460),20); s.render.fps=75; bpy.ops.import_scene.gltf(filepath='out/clown_v2.glb'); O=bpy.data.objects
for o in O:
    if o.animation_data:
        o.animation_data.action=None
        for t in o.animation_data.nla_tracks: t.mute=t.name!='Roar'
F=[]
for i,(t,d,li,ln) in enumerate(((0,(0,-2.4,.0),'white',75),(0,(0,-2.4,-.1),'white',150),(0,(1.7,-1.7,.0),'white',75),(.62,(0,-2.4,.0),'white',75),(.8,(.5,-2.2,-.7),'white',75),(.3,(1.9,-1.5,0),'white',75))):
    s.frame_set(int(t*75)); bpy.context.view_layer.update(); h=O['head'].matrix_world@V((0,0,.0 if ln==75 else -.17)); lights(li); f=f'img/e{i}.png'; shot(cam('c',h+V(d),h,ln),f); F.append(f)
sheet(F,'img/teeth.png',3)
