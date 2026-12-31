import bpy, math, mathutils
V=mathutils.Vector
def setup(res=(640,640),samples=24):
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.device='CPU'; s.cycles.samples=samples; s.cycles.use_denoising=True; s.cycles.max_bounces=4
    s.render.resolution_x,s.render.resolution_y=res; s.render.fps=30; s.view_settings.view_transform='AgX'; s.view_settings.look='AgX - Medium High Contrast' if 0 else 'None'; s.render.image_settings.file_format='PNG'
    return s
def col(name='REVIEW'):
    c=bpy.data.collections.get(name)
    if not c: c=bpy.data.collections.new(name); bpy.context.scene.collection.children.link(c)
    return c
def light(name,loc,power,size=2,color=(1,1,1),aim=(0,0,2)):
    l=bpy.data.lights.new(name,'AREA'); l.energy=power; l.size=size; l.color=color; o=bpy.data.objects.new(name,l); o.location=loc; o.rotation_euler=(V(aim)-V(loc)).to_track_quat('-Z','Y').to_euler(); col().objects.link(o); return o
def world(c,k):
    w=bpy.context.scene.world or bpy.data.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True; b=w.node_tree.nodes['Background']; b.inputs[0].default_value=(*c,1); b.inputs[1].default_value=k
def lights(mode='white'):
    for o in list(bpy.data.objects):
        if o.type=='LIGHT': bpy.data.objects.remove(o)
    if mode=='white': world((.5,.52,.55),.55); light('key',(2.2,-4,4.5),260); light('fill',(-3,-3.5,2.5),90,3); light('rim',(-1.5,3.5,4),140)
    if mode=='left': world((.5,.5,.5),.25); light('key',(-4,-2.5,3.5),330)
    if mode=='right': world((.5,.5,.5),.25); light('key',(4,-2.5,3.5),330)
    if mode=='night': world((.05,.07,.1),.35); light('key',(3,-2.2,4.6),110,.6,(1,.72,.42)); light('rim',(-3,2.8,3),45,1,(.45,.6,.9))
def cam(name,loc,aim,lens=50):
    c=bpy.data.objects.get(name)
    if not c: c=bpy.data.objects.new(name,bpy.data.cameras.new(name)); col().objects.link(c)
    c.data.lens=lens; c.location=loc; c.rotation_euler=(V(aim)-V(loc)).to_track_quat('-Z','Y').to_euler(); return c
def shot(c,path,res=None):
    s=bpy.context.scene; s.camera=c
    if res: s.render.resolution_x,s.render.resolution_y=res
    s.render.filepath=path; bpy.ops.render.render(write_still=True)
def sheet(files,out,cols,labels=None):
    from PIL import Image,ImageDraw
    I=[Image.open(f).convert('RGB') for f in files]; w,h=I[0].size; r=-(-len(I)//cols); W=Image.new('RGB',(w*cols,h*r))
    for i,im in enumerate(I):
        W.paste(im,(i%cols*w,i//cols*h))
        if labels: ImageDraw.Draw(W).text((i%cols*w+8,i//cols*h+6),labels[i],fill=(255,255,90))
    W.save(out)
def setclip(name):
    # 1つのクリップだけを各ノードに割り当てる
    a=bpy.data.actions.get(name)
    for o in bpy.data.objects:
        if o.animation_data:
            for t in o.animation_data.nla_tracks: t.mute=True
            if a and o.animation_data.action!=a:
                o.animation_data.action=a
            if a:
                for sl in a.slots:
                    if sl.name_display==o.name: o.animation_data.action_slot=sl
    return a
