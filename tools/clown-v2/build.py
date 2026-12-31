import sys,os; sys.path.insert(0,'.')
from rnd import *; from headgeo import *; import body, anim
from body import OB
bpy.ops.wm.read_factory_settings(use_empty=True); setup((420,600),14); s=bpy.context.scene; s.render.fps=75
QUICK='quick' in sys.argv
for n,c,ro in(('skin',(.72,.62,.5),.6),('black',(.13,.022,.018),.45),('teeth',(.75,.66,.45),.35),('gum',(.6,.25,.23),.3),('eye',(.70,.64,.50),.38),('pupils',(.006,.005,.005),.25),('hair',(.33,.10,.04),.8),('cloth',(.68,.62,.5),.9),('red',(.3,.05,.04),.45),('skin2',(.55,.42,.26),.6),('nail',(.3,.03,.02),.3),('leather',(.10,.06,.05),.5)): mat(n,c,ro)
mat('frill',(.68,.6,.45),.9,double=True); b=mat('pupils').node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value=(.86,.80,.62,1); b.inputs['Emission Strength'].default_value=.45
e=bpy.data.objects.new('Clown',None); s.collection.objects.link(e); e=bpy.data.objects.new('hips',None); s.collection.objects.link(e); e.parent=bpy.data.objects['Clown']
H=Mesh(); v,f=sdfmesh(head_full,(-.42,-.42,-.38),(.42,.43,.40),.0075,7000); H.add(v,f,'skin',1); teeth(H,True); eyes(H); h=body.hair()
for a in('V','F','U','M','T'): pass
off=H.n; H.V+=h.V; H.F+=[tuple(i+off for i in q) for q in h.F]; H.U+=h.U; H.M+=h.M; H.T+=h.T; H.n+=h.n
J=Mesh(); v,f=sdfmesh(jaw_full,(-.26,-.42,-.2),(.26,.03,.36),.0055,2900); J.add(v,f,'skin',2); teeth(J,False); J.V=[x-PV for x in J.V]
hl=body.handL(); up,fo,tg,sn,ft=body.upper(),body.fore(),body.thigh(),body.shin(),body.foot()
tobj(body.torso(),'torso',parent='hips',loc=(0,0,0)); tobj(H,'head',parent='torso',loc=(0,1.26,.015)); tobj(J,'jaw',parent='head',loc=PV); tobj(body.hat(),'hat',parent='head',loc=(.018,.335,-.032)); bpy.data.objects['hat'].rotation_mode='QUATERNION'; bpy.data.objects['hat'].rotation_quaternion=anim.quat(anim.Rz(-.12)@anim.Rx(-.05))
for k,sg in(('R',1),('L',-1)):
    m=lambda M,own:M if (sg>0)==own else M.mirror()
    tobj(m(up,True),'upper'+k,parent='torso',loc=(sg*.33,.8,0)); tobj(m(fo,True),'fore'+k,parent='upper'+k,loc=(0,-.59,0)); tobj(m(hl,False),'hand'+k,parent='fore'+k,loc=(0,-.68,0))
    tobj(m(tg,True),'thigh'+k,parent='hips',loc=(sg*.155,.02,0)); tobj(m(sn,True),'shin'+k,parent='thigh'+k,loc=(0,-.73,0)); tobj(m(ft,True),'foot'+k,parent='shin'+k,loc=(0,-.86,0))
O=bpy.data.objects; tot=0
# 同じ画像を使う面は1つの材質にまとめる（描画回数を減らす）
for o in O:
    if o.type!='MESH': continue
    me=o.data; bm=mat('body',(.6,.5,.4),.8); ix=np.empty(len(me.polygons),int); me.polygons.foreach_get('material_index',ix); nm=[m.name for m in me.materials]; new=[]; mp=[]
    for q in nm: k='body' if q in('cloth','skin2','red','nail','leather') else q; new.append(k) if k not in new else 0; mp.append(new.index(k))
    me.materials.clear(); [me.materials.append(mat(k)) for k in new]; me.polygons.foreach_set('material_index',A(mp)[ix]); me.update()
for o in O:
    if o.type=='MESH': n=sum(len(p.vertices)-2 for p in o.data.polygons); tot+=n; print(o.name,n,end=' | ')
print('TOTAL',tot)
# --- 髪と歯のテクスチャ（UVは自前）
S=512; yy,xx=np.mgrid[0:S,0:S]/S; Q=np.stack([np.cos(xx*2*np.pi)*1.2,np.sin(xx*2*np.pi)*1.2,yy*.5],-1).reshape(-1,3); st=(fbm(Q,24,4,3.)*.6+fbm(Q*A([1,1,.3]),90,3,7.)*.4).reshape(S,S); V=yy[...,None]
c=(hexc('4a1d10')*(1-V)+hexc('8c3d20')*V)*(.35+1.25*st[...,None]); cv2.imwrite('tex/hair_color.png',(np.clip(c,0,1)[::-1,:,::-1]*255).astype(np.uint8)); r=np.zeros((S,S,3)); r[...,1]=.86-.30*st; cv2.imwrite('tex/hair_rough.png',(r[::-1,:,::-1]*255).astype(np.uint8)); gx=(np.roll(st,-1,1)-np.roll(st,1,1))*5; gy=(np.roll(st,-1,0)-np.roll(st,1,0))*5; n=np.stack([-gx,-gy,np.ones_like(gx)],-1); n/=np.linalg.norm(n,axis=-1,keepdims=True); cv2.imwrite('tex/hair_normal.png',((n[::-1,:,::-1]*.5+.5)*255).astype(np.uint8))
S=128; yy,xx=np.mgrid[0:S,0:S]/S; Q=np.stack([xx,yy*.3,yy*0],-1).reshape(-1,3); st=fbm(Q,14,4,3.).reshape(S,S); w=np.clip((yy-.18)*3.4,0,1)[...,None]; c=(hexc('b89f74')*(1-w)+hexc('e4dac2')*w)*(.90+.16*st[...,None])*(.62+.38*np.clip((yy-.20)/.14,0,1))[...,None]; cv2.imwrite('tex/teeth_color.png',(np.clip(c,0,1)[::-1,:,::-1]*255).astype(np.uint8)); r=np.zeros((S,S,3)); r[...,1]=.30+.35*(1-w[...,0]); cv2.imwrite('tex/teeth_rough.png',(r[::-1,:,::-1]*255).astype(np.uint8)); n=np.zeros((S,S,3)); n[...]=(255,128,128); cv2.imwrite('tex/teeth_normal.png',n.astype(np.uint8))
# --- 頭と体のアトラス
hd=[O['head'],O['jaw']]; bd=[O[k] for k in OB]; S=1024 if QUICK else 2048
unwrap(hd,42); B=bakepts(hd,S); print('頭 px',np.median(B['px']),len(B['x'])/S/S); save(B,*paint_head(B),'head')
unwrap(bd,62); B=bakepts(bd,S); print('体 px',np.median(B['px']),len(B['x'])/S/S)
# 陰りはBlenderで焼く（部品どうしを離して）
A0=1024; im=bpy.data.images.new('ao',A0,A0,float_buffer=True); im.colorspace_settings.name='Non-Color'; keep={}
for i,o in enumerate(bd): keep[o]=(o.parent,o.location.copy(),o.rotation_quaternion.copy(),o.rotation_mode); o.parent=None; o.rotation_mode='QUATERNION'; o.rotation_quaternion=(1,0,0,0); o.location=(20+i*3,0,0)
for m in {m for o in bd for m in o.data.materials}: nd=m.node_tree.nodes.new('ShaderNodeTexImage'); nd.image=im; m.node_tree.nodes.active=nd
bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in bd]; bpy.context.view_layer.objects.active=bd[0]; world((1,1,1),1); s.world.light_settings.distance=.16; s.cycles.samples=24; bpy.ops.object.bake(type='AO',margin=6); s.cycles.samples=14
ao=np.empty(A0*A0*4,np.float32); im.pixels.foreach_get(ao); ao=cv2.resize(cv2.GaussianBlur(ao.reshape(A0,A0,4)[...,0],(3,3),0),(S,S)); print('ao',ao[B['y'],B['x']].mean())
for o,(p,l,q,rm) in keep.items(): o.parent=O[p.name]; o.matrix_parent_inverse.identity(); o.location=l; o.rotation_quaternion=q
save(B,*body.paint_body(B,OB,ao[B['y'],B['x']]),'body',.8); bpy.data.images.remove(im)
usetex(['skin'],'head'); usetex(['body','frill'],'body'); usetex(['hair'],'hair'); usetex(['teeth'],'teeth'); gumtex(); usetex(['gum'],'gum')
# --- 動き
NOD=['hips','torso','head','jaw']+[a+k for k in 'LR' for a in('upper','fore','hand','thigh','shin','foot')]
for k in NOD: O[k].rotation_mode='QUATERNION'
def bake(name,frames,fn):
    act=bpy.data.actions.new(name); act.use_fake_user=True; keys=[fn(i/(frames)) for i in range(frames+1)]; prev={}
    for k in NOD:
        o=O[k]; o.animation_data_create(); o.animation_data.action=act; sl=act.slots.get('OB'+k) or act.slots.new('OBJECT',k); o.animation_data.action_slot=sl
        for i,ps in enumerate(keys):
            q=anim.quat(ps[k]); q=-q if k in prev and prev[k]@q<0 else q; prev[k]=q; o.rotation_quaternion=q; o.keyframe_insert('rotation_quaternion',frame=i)
            if k=='hips': l=ps['loc']; o.location=(l[0],-l[2],l[1]); o.keyframe_insert('location',frame=i)
    for lay in act.layers:
        for stp in lay.strips:
            for cb in stp.channelbags:
                for fc in cb.fcurves:
                    for kp in fc.keyframe_points: kp.interpolation='LINEAR'
    for k in NOD:
        o=O[k]; sl=o.animation_data.action_slot; o.animation_data.action=None; tr=o.animation_data.nla_tracks.new(); tr.name=name; st=tr.strips.new(name,0,act); st.action_slot=sl; tr.mute=True
bake('Walk',112,lambda t:anim.walk(t*2*np.pi)); bake('Run',33,lambda t:anim.walk(t*2*np.pi,True)); bake('Roar',112,lambda t:anim.roar(t*1.5))
for k in NOD: q=anim.quat(anim.S0[k]); O[k].rotation_quaternion=q
l=anim.S0['loc']; O['hips'].location=(l[0],-l[2],l[1])
lights('white'); bpy.ops.file.make_paths_relative() if 0 else None
bpy.ops.wm.save_as_mainfile(filepath='/home/claude/clown_v2/wip.blend')
