import sys,json,struct,os; sys.path.insert(0,'.'); from rnd import *; import cv2,numpy as np
bpy.ops.wm.open_mainfile(filepath='/home/claude/clown_v2/wip.blend'); s=bpy.context.scene; O=bpy.data.objects; os.makedirs('out',exist_ok=True)
# ゲーム用に画像を軽くする（色は2048、粗さと凹凸は1024）
for im in list(bpy.data.images):
    n=os.path.basename(im.filepath).split('.')[0]
    if not n or im.size[0]==0: continue
    p=f'tex/{n}.png'; a=cv2.imread(p)
    if a is not None and a.shape[0]>1024 and not n.endswith('color'): cv2.imwrite(f'tex/{n}_1k.png',cv2.resize(a,(1024,1024),interpolation=cv2.INTER_AREA)); im.filepath=os.path.abspath(f'tex/{n}_1k.png'); im.reload()
    im.name=n
mdl=[o for o in O if o.name=='Clown' or (o.parent and o.type in('MESH','EMPTY'))]
c=bpy.data.collections.new('CLOWN_V2'); s.collection.children.link(c)
for o in mdl:
    for q in list(o.users_collection): q.objects.unlink(o)
    c.objects.link(o)
bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in mdl]
for o in mdl:
    if o.animation_data:
        for t in o.animation_data.nla_tracks: t.mute=False
kw=dict(filepath='/home/claude/clown_v2/out/raw.glb',export_format='GLB',use_selection=True,export_animations=True,export_animation_mode='NLA_TRACKS',export_image_format='JPEG',export_image_quality=88,export_yup=True,export_apply=False,export_force_sampling=True,export_optimize_animation_size=True,export_optimize_animation_keep_anim_object=True,export_attributes=False,export_vertex_color='NONE',export_extras=False,export_cameras=False,export_lights=False)
ok=set(bpy.ops.export_scene.gltf.get_rna_type().properties.keys()); print('skip',[k for k in kw if k not in ok]); bpy.ops.export_scene.gltf(**{k:v for k,v in kw.items() if k in ok})
# クリップの長さを原本と同じ秒数へ合わせる
b=open('out/raw.glb','rb').read(); n=struct.unpack('<I',b[12:16])[0]; G=json.loads(b[20:20+n]); B=bytearray(b[28+n:]); T={'Walk':2.24/1.5,'Run':2.24/5.06,'Roar':1.5}
for a in G['animations']:
    L=max(G['accessors'][x['input']]['max'][0] for x in a['samplers']); k=T[a['name']]/L; mp={}
    for x in a['samplers']:
        i=x['input']
        if i not in mp:   # 時刻の並びはクリップごとに持つ
            A=G['accessors'][i]; V=G['bufferViews'][A['bufferView']]; o=V.get('byteOffset',0)+A.get('byteOffset',0); t=(np.frombuffer(bytes(B[o:o+4*A['count']]),np.float32)*k).astype(np.float32)
            while len(B)%4: B.append(0)
            G['bufferViews'].append({'buffer':0,'byteOffset':len(B),'byteLength':len(t)*4}); B.extend(t.tobytes()); G['accessors'].append({'bufferView':len(G['bufferViews'])-1,'componentType':5126,'count':len(t),'type':'SCALAR','min':[float(t.min())],'max':[float(t.max())]}); mp[i]=len(G['accessors'])-1
        x['input']=mp[i]
while len(B)%4: B.append(0)
G['buffers'][0]['byteLength']=len(B)
G['asset']['generator']+=' / AFTER HOURS clown v2'; j=json.dumps(G,separators=(',',':')).encode(); j+=b' '*(-len(j)%4); open('out/clown_v2.glb','wb').write(struct.pack('<4sII',b'glTF',2,28+len(j)+len(B))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(B),b'BIN\0')+bytes(B)); os.remove('out/raw.glb')
print([(a['name'],len(a['channels']),max(G['accessors'][x['input']]['max'][0] for x in a['samplers'])) for a in G['animations']],'nodes',len(G['nodes']),'mats',[m['name'] for m in G['materials']],'prims',sum(len(m['primitives']) for m in G['meshes']),'tris',sum(G['accessors'][p['indices']]['count']//3 for m in G['meshes'] for p in m['primitives']),'MB',os.path.getsize('out/clown_v2.glb')/1e6,[ (i['name'],G['bufferViews'][i['bufferView']]['byteLength']//1024) for i in G['images']])
# --- .blend: 確認用カメラと比較用の原本（非表示）も入れて保存
for o in mdl:
    if o.animation_data:
        for t in o.animation_data.nla_tracks: t.mute=True
for nme,lo,aim,ln in(('CAM_front',(0,-9.2,2),(0,0,1.93),52),('CAM_side',(9.2,0,2),(0,0,1.93),52),('CAM_34',(5.6,-7.2,2.5),(0,0,1.93),52),('CAM_face',(0,-3,3.1),(0,0,3.05),75)): cam(nme,lo,aim,ln)
be=set(O); ba=set(bpy.data.actions); bpy.ops.import_scene.gltf(filepath='/home/claude/clown_v2/original_clown.glb'); oc=bpy.data.collections.new('ORIGINAL_reference'); s.collection.children.link(oc)
for o in set(O)-be:
    o.animation_data_clear(); o.name='ORIG_'+o.name.split('.')[0]
    for q in list(o.users_collection): q.objects.unlink(o)
    oc.objects.link(o)
O['ORIG_Clown'].location.x=2.5
for a in set(bpy.data.actions)-ba: bpy.data.actions.remove(a)
oc.hide_render=True; bpy.context.view_layer.layer_collection.children['ORIGINAL_reference'].hide_viewport=True
s.frame_start=0; s.frame_end=112; s.camera=O['CAM_34']; s.frame_set(0); bpy.ops.outliner.orphans_purge(do_recursive=True); bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath='/home/claude/clown_v2/out/clown_v2.blend',compress=True); print([a.name for a in bpy.data.actions],os.path.getsize('out/clown_v2.blend')/1e6)
