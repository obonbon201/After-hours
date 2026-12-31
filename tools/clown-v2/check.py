# 接地・膝・手の交差・ループ・顎の検査（wip.blend または GLB を数値で調べる）
import sys; sys.path.insert(0,'.'); from rnd import *; import numpy as np
src=sys.argv[1]
if src.endswith('.glb'):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.scene.render.fps=75; bpy.ops.import_scene.gltf(filepath=src)
else: bpy.ops.wm.open_mainfile(filepath='/home/claude/clown_v2/'+src)
s=bpy.context.scene; O=bpy.data.objects
def clip(n):
    for o in O:
        if o.animation_data:
            o.animation_data.action=None
            for tr in o.animation_data.nla_tracks: tr.mute=tr.name!=n
def W(o): n=len(o.data.vertices); c=np.empty(n*3); o.data.vertices.foreach_get('co',c); return c.reshape(-1,3)
C={k:W(O[k]) for k in('footL','footR','handL','handR','thighL','thighR','shinL','shinR','foreL','foreR')}
def g(k): M=np.array(O[k].matrix_world); return C[k]@M[:3,:3].T+M[:3,3]
from scipy.spatial import cKDTree
for n,L in(('Walk',112),('Run',33),('Roar',112)):
    clip(n); lo={'L':[],'R':[]}; mind=9; kn=9; x={'L':[],'R':[]}; ends=[]; kd=9
    for f in range(0,L+1,1 if L<40 else 2):
        s.frame_set(f); bpy.context.view_layer.update()
        for k in 'LR':
            p=g('foot'+k); lo[k].append(p[:,2].min()); x[k].append(np.array(O['foot'+k].matrix_world)[:3,3].copy())
            h=np.r_[g('hand'+k)]; T=np.r_[g('thigh'+k),g('shin'+k)]; mind=min(mind,cKDTree(T).query(h)[0].min())
            M=np.array(O['shin'+k].matrix_local); kn=min(kn,np.arctan2(M[2,1]*-1 if 0 else -M[1,2],M[2,2]))
        kd=min(kd,np.linalg.norm(np.array(O['shinL'].matrix_world)[:3,3]-np.array(O['shinR'].matrix_world)[:3,3]))
        if f in(0,L) or f>=L-1: ends.append({o.name:np.array(o.matrix_world) for o in O if o.type=='MESH' and o.name!='floor'})
    a,b=ends[0],ends[-1]; gap=max(np.abs(a[k]-b[k]).max() for k in a); lo={k:np.array(v) for k,v in lo.items()}; both=((lo['L']>.0605)&(lo['R']>.0605)).mean()
    print(f"{n}: 靴底の最低 L {lo['L'].min():.4f} R {lo['R'].min():.4f} (床 .058) / 両足が浮く割合 {both:.2f} / どちらも浮く時の高さ {np.minimum(lo['L'],lo['R']).max():.4f} / 手と脚の最短 {mind:.3f} / 膝の曲がり最小 {np.degrees(kn):.1f}度 / 両膝の間 {kd:.3f} / 始点と終点の差 {gap:.5f}")
    if n=='Roar': print('  Roarの足首の移動量', [float(np.ptp(np.array(x[k]),0).max().round(5)) for k in 'LR'])

from mathutils.bvhtree import BVHTree
def tree(k,ms,nz=None):
    o=O[k]; me=o.data; M=o.matrix_world; ok=[i for i,m in enumerate(me.materials) if m.name.split('.')[0] in ms]; P=[tuple(p.vertices) for p in me.polygons if p.material_index in ok]; return BVHTree.FromPolygons([M@v.co for v in me.vertices],P)
clip('Roar'); a=[];b=[];c=[];jw=[]
for f in range(0,113,2):
    s.frame_set(f); bpy.context.view_layer.update(); u,l=tree('head',['teeth']),tree('jaw',['teeth']); a.append(len(u.overlap(l))); j=tree('jaw',['skin']); b.append(len(j.overlap(tree('torso',['frill'])))); c.append(len(j.overlap(tree('torso',['body'])))); jw.append(np.degrees(np.arctan2(O['jaw'].matrix_local[2][1],O['jaw'].matrix_local[2][2])))
print('上下の歯の交差',max(a),'/ 顎と襟の交差面(最大)',max(b),'時刻',np.argmax(b)*2/75,'/ 顎と胴',max(c),'/ 顎の最大角 %.1f度'%np.abs(jw).max(),'/ 立ち姿の全高 %.3f'%max((o.matrix_world@v.co).z for o in O if o.type=='MESH' and o.name in('hat','head') for v in o.data.vertices))
