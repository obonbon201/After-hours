# 座標はゲームと同じ（x右, y上, z前）で作り、Blenderへ渡すときに (x,-z,y) へ変える
import numpy as np, cv2, numba as nb
from skimage.measure import marching_cubes
from scipy.spatial import cKDTree
import bpy, bmesh
A=np.array
def smin(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b*(1-h)+a*h-k*h*(1-h)
def smax(a,b,k): return -smin(-a,-b,k)
def ell(P,c,r):
    q=(P-A(c))/A(r); k0=np.linalg.norm(q,axis=1); k1=np.linalg.norm(q/A(r),axis=1); return k0*(k0-1)/np.maximum(k1,1e-9)
def cap(P,a,b,ra,rb=None):
    a,b=A(a,float),A(b,float); rb=ra if rb is None else rb; d=b-a; t=np.clip(((P-a)@d)/(d@d),0,1); return np.linalg.norm(P-a-t[:,None]*d,axis=1)-(ra+(rb-ra)*t)
def march(f,lo,hi,h):
    ax=[np.arange(l,u+h,h) for l,u in zip(lo,hi)]; S=[len(a) for a in ax]; G=np.stack(np.meshgrid(*ax,indexing='ij'),-1).reshape(-1,3); D=np.concatenate([f(g) for g in np.array_split(G,max(1,len(G)//400000))]).reshape(S).astype(np.float32)
    v,t,_,_=marching_cubes(D,0,spacing=(h,)*3); return v+A(lo),t[:,::-1].copy()
# --- ノイズ
def _h(i): 
    n=(i[...,0]*374761393+i[...,1]*668265263+i[...,2]*2147483647+1013904223).astype(np.int64)&0xffffffff; n=((n^(n>>13))*1274126177)&0xffffffff; return ((n^(n>>16))&0xffffff)/0xffffff
def noise(P,s=1.,o=0.):
    Q=P*s+o; i=np.floor(Q).astype(np.int64); f=Q-i; f=f*f*(3-2*f); r=0
    for dx in(0,1):
        for dy in(0,1):
            for dz in(0,1):
                r=r+_h(i+A([dx,dy,dz]))*(f[:,0] if dx else 1-f[:,0])*(f[:,1] if dy else 1-f[:,1])*(f[:,2] if dz else 1-f[:,2])
    return r
def fbm(P,s=1.,n=4,o=0.): return sum(noise(P,s*2**i,o+17.3*i)*.5**(i+1) for i in range(n))/(1-.5**n)
def crack(P,n,seed,lo,hi,warp=.02,ws=9):
    r=np.random.default_rng(seed); pts=r.uniform(lo,hi,(n,3)); W=np.stack([fbm(P,ws,3,o)-.5 for o in(1.,31.,61.)],1)*2*warp; d,_=cKDTree(pts).query(P+W,k=2,workers=-1); return d[:,1]-d[:,0]
# --- メッシュをためる
class Mesh:
    def __init__(s): s.V=[];s.F=[];s.U=[];s.M=[];s.T=[];s.n=0
    def add(s,v,f,mat,tag=0,uv=None):   # f: (m,3|4), uv: 頂点ごと (UVを自分で決めた面)
        v=A(v,float); f=[tuple(int(i) for i in q) for q in f]; s.V.append(v)
        for q in f: s.F.append(tuple(i+s.n for i in q)); s.M.append(mat); s.T.append(tag); s.U.append(None if uv is None else [tuple(uv[i]) for i in q])
        s.n+=len(v); return s
    def mirror(s):   # 左右反転したコピー
        m=Mesh(); m.V=[v*A([-1,1,1]) for v in s.V]; m.F=[q[::-1] for q in s.F]; m.M=list(s.M); m.T=list(s.T); m.U=[u[::-1] if u else None for u in s.U]; m.n=s.n; return m
def grid(n,m,wrap=True):
    f=[]
    for i in range(n-1):
        for j in range(m if wrap else m-1): k=(j+1)%m; f.append((i*m+j,i*m+k,(i+1)*m+k,(i+1)*m+j))
    return f
def tube(path,rad,seg=6,flat=1.,twist=0.,capends=True,up=(0.13,1,.21)):
    P=A(path,float); n=len(P); R=np.broadcast_to(rad,(n,)); T=np.gradient(P,axis=0); T/=np.linalg.norm(T,axis=1,keepdims=True)+1e-12; N=np.cross(T[0],A(up)); N/=np.linalg.norm(N); V=[];U=[]; L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]
    for i in range(n):
        N=N-T[i]*(N@T[i]); N/=np.linalg.norm(N); B=np.cross(T[i],N); a=np.arange(seg+1)/seg*2*np.pi+twist*i/n
        V.append(P[i]+R[i]*(np.cos(a)[:,None]*N+flat*np.sin(a)[:,None]*B)); U.append(np.stack([np.arange(seg+1)/seg,np.full(seg+1,L[i]/L[-1])],1))
    m=seg+1; V=np.concatenate(V); U=np.concatenate(U); F=grid(n,m,False)
    if capends:
        for e,r in((0,0),(n-1,1)):
            c=len(V); V=np.r_[V,[P[e]+T[e]*(R[e]*.45)*(1 if r else -1)]]; U=np.r_[U,[[.5,r]]]
            for j in range(seg): a,b=e*m+j,e*m+j+1; F.append((a,b,c) if r else (b,a,c))
    return V,F,U
def loft(rings,uv=True):   # rings: (n,m,3) 閉じた輪
    n,m,_=rings.shape; R=np.concatenate([rings,rings[:,:1]],1).reshape(-1,3); return R,grid(n,m+1,False)
def lathe(prof,seg,sx=1.,sz=1.,p=2.):   # prof:[(y,r)]
    a=np.arange(seg)/seg*2*np.pi; c,s=np.cos(a),np.sin(a); e=2/p; X=np.sign(s)*abs(s)**e; Z=np.sign(c)*abs(c)**e
    return loft(A([[(r*sx*x,y,r*sz*z) for x,z in zip(X,Z)] for y,r in prof]))
def catmull(K,n):
    from scipy.interpolate import PchipInterpolator, CubicSpline
    K=A(K,float); t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(K,axis=0),axis=1))]; return CubicSpline(t,K)(np.linspace(0,t[-1],n))
def pch(xs,ys): 
    from scipy.interpolate import PchipInterpolator
    return PchipInterpolator(xs,ys)
MATS={}
def mat(name,color=(.8,.8,.8),rough=.8,unlit=False,double=False,spec=.5):
    if name in bpy.data.materials: return bpy.data.materials[name]
    m=bpy.data.materials.new(name); m.use_nodes=True; m.use_backface_culling=not double; nt=m.node_tree; b=nt.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*color,1); b.inputs['Roughness'].default_value=rough; b.inputs['Specular IOR Level'].default_value=spec; return m
def tobj(M,name,smooth=True,parent=None,loc=None):
    V=np.concatenate(M.V); V=np.stack([V[:,0],-V[:,2],V[:,1]],1); me=bpy.data.meshes.new(name); me.from_pydata(V.tolist(),[],M.F); names=list(dict.fromkeys(M.M))
    for n in names: me.materials.append(mat(n))
    me.polygons.foreach_set('material_index',[names.index(n) for n in M.M]); t=me.attributes.new('tag','INT','FACE'); t.data.foreach_set('value',M.T); e=me.attributes.new('auto','INT','FACE'); e.data.foreach_set('value',[1 if u is None else 0 for u in M.U])
    uv=me.uv_layers.new(name='UVMap'); buf=[]
    for q,u in zip(M.F,M.U): buf+= [c for p in (u or [(0,0)]*len(q)) for c in p]
    uv.data.foreach_set('uv',buf); me.validate(); me.update()
    b=bmesh.new(); b.from_mesh(me); bmesh.ops.remove_doubles(b,verts=b.verts,dist=2e-6); bmesh.ops.recalc_face_normals(b,faces=[f for f in b.faces]); b.to_mesh(me); b.free(); me.update()
    if smooth: me.shade_smooth()
    o=bpy.data.objects.get(name)
    if o and o.type=='MESH': old=o.data; o.data=me; bpy.data.meshes.remove(old); me.name=name
    else: o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o)
    if parent: o.parent=bpy.data.objects[parent]
    if loc is not None: o.location=(loc[0],-loc[2],loc[1])
    return o
def decim(v,f,target,passes=2):   # Blenderの統合デシメート
    me=bpy.data.meshes.new('d'); me.from_pydata(v.tolist(),[],f.tolist()); o=bpy.data.objects.new('d',me); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.objects.active=o
    for x in bpy.context.selected_objects: x.select_set(False)
    o.select_set(True); s=o.modifiers.new('s','SMOOTH'); s.iterations=passes; s.factor=.5; d=o.modifiers.new('d','DECIMATE'); d.ratio=min(1,target/len(f)); bpy.context.view_layer.update()
    e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); V=np.empty(len(e.vertices)*3); e.vertices.foreach_get('co',V); F=[tuple(p.vertices) for p in e.polygons]; V=V.reshape(-1,3).copy(); bpy.data.objects.remove(o); bpy.data.meshes.remove(me); return V,F
def sdfmesh(f,lo,hi,h,target,passes=1): v,t=march(f,lo,hi,h); return decim(v,t,target,passes)
def unwrap(objs,angle=89,margin=.0013):   # auto=1 の面だけを1枚に詰めて展開（UVを自分で決めた面は隠しておく）
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True); a=np.empty(len(o.data.polygons),int); o.data.attributes['auto'].data.foreach_get('value',a); o.data.polygons.foreach_set('hide',~a.astype(bool))
    bpy.context.view_layer.objects.active=objs[0]; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_mode(type='FACE'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=np.radians(angle),island_margin=0,area_weight=.6); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(rotate=True,scale=True,margin_method='ADD',margin=margin,shape_method='CONCAVE'); bpy.ops.mesh.reveal(select=False); bpy.ops.object.mode_set(mode='OBJECT')
@nb.njit(cache=True)
def _ras(uv,S,fi,bc):
    for t in range(len(uv)):
        a,b,c=uv[t,0]*S-.5,uv[t,1]*S-.5,uv[t,2]*S-.5; d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
        if abs(d)<1e-12: continue
        x0,x1=int(max(0,np.floor(min(a[0],b[0],c[0])))),int(min(S-1,np.ceil(max(a[0],b[0],c[0])))); y0,y1=int(max(0,np.floor(min(a[1],b[1],c[1])))),int(min(S-1,np.ceil(max(a[1],b[1],c[1]))))
        for y in range(y0,y1+1):
            for x in range(x0,x1+1):
                u=((b[1]-c[1])*(x-c[0])+(c[0]-b[0])*(y-c[1]))/d; v=((c[1]-a[1])*(x-c[0])+(a[0]-c[0])*(y-c[1]))/d; w=1-u-v; m=min(u,v,w)
                if m>-.02 or (m>-.5 and fi[y,x]<0 and m*1>-.15): fi[y,x]=t; bc[y,x,0]=u; bc[y,x,1]=v; bc[y,x,2]=w
def bakepts(objs,S):   # アトラスの各画素の 位置・法線・タグ・1画素の実寸
    fi=np.full((S,S),-1,np.int32); bc=np.zeros((S,S,3)); UV=[];P=[];N=[];T=[];O=[]
    for k,o in enumerate(objs):
        me=o.data; me.calc_loop_triangles(); n=len(me.loop_triangles); L=np.empty(n*3,int); me.loop_triangles.foreach_get('loops',L); vi=np.empty(n*3,int); me.loop_triangles.foreach_get('vertices',vi); pi=np.empty(n,int); me.loop_triangles.foreach_get('polygon_index',pi)
        u=np.empty(len(me.loops)*2); me.uv_layers[0].data.foreach_get('uv',u); co=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',co); no=np.empty(len(me.vertices)*3); me.vertices.foreach_get('normal',no); a=np.empty(len(me.polygons),int); me.attributes['auto'].data.foreach_get('value',a); tg=np.empty(len(me.polygons),int); me.attributes['tag'].data.foreach_get('value',tg)
        c=lambda q:np.stack([q[...,0],q[...,2],-q[...,1]],-1); m=a[pi]==1
        UV.append(u.reshape(-1,2)[L].reshape(-1,3,2)[m]); P.append(c(co.reshape(-1,3))[vi].reshape(-1,3,3)[m]); N.append(c(no.reshape(-1,3))[vi].reshape(-1,3,3)[m]); T.append(tg[pi][m]); O.append(np.full(m.sum(),k))
    UV,P,N,T,O=map(np.concatenate,(UV,P,N,T,O)); _ras(UV,S,fi,bc); y,x=np.nonzero(fi>=0); t=fi[y,x]; b=bc[y,x][:,:,None]
    e1,e2=UV[:,1]-UV[:,0],UV[:,2]-UV[:,0]; a2=np.abs(e1[:,0]*e2[:,1]-e1[:,1]*e2[:,0]) ; a3=np.linalg.norm(np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]),axis=1); sc=np.sqrt(a3/np.maximum(a2,1e-12))/S
    n=(N[t]*b).sum(1); return dict(y=y,x=x,p=(P[t]*b).sum(1),n=n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-9),tag=T[t],obj=O[t],px=sc[t],S=S)
def spread(img,mask):   # 島の外へ色を広げる
    d,l=cv2.distanceTransformWithLabels((~mask).astype(np.uint8),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL); yy,xx=np.nonzero(mask); lut=np.zeros(l.max()+1,int); lut[l[yy,xx]]=np.arange(len(yy)); k=lut[l]; return img[yy[k],xx[k]]
def srgb(c): c=np.clip(c,0,1); return np.where(c<.0031308,c*12.92,1.055*c**(1/2.4)-.055)
def hexc(h): return A([int(h[i:i+2],16)/255 for i in(0,2,4)])
def save(B,col,rough,height,name,nk=1.):   # col は sRGB 値
    S=B['S']; m=np.zeros((S,S),bool); m[B['y'],B['x']]=1
    def im(v): I=np.zeros((S,S)+v.shape[1:],np.float32); I[B['y'],B['x']]=v; return spread(I,m)
    C=im(np.clip(col,0,1)); cv2.imwrite(f'tex/{name}_color.png',(C[::-1,:,::-1]*255+.5).astype(np.uint8))
    R=im(rough); g=np.zeros((S,S,3)); g[...,1]=R; cv2.imwrite(f'tex/{name}_rough.png',(g[::-1,:,::-1]*255+.5).astype(np.uint8))
    H=im(height); px=im(B['px']); H=cv2.GaussianBlur(H,(3,3),.6); gx=cv2.Sobel(H,cv2.CV_32F,1,0,ksize=3)/8/px*nk; gy=cv2.Sobel(H,cv2.CV_32F,0,1,ksize=3)/8/px*nk; e=cv2.erode(m.astype(np.uint8),np.ones((3,3)))>0; gx[~e]=0; gy[~e]=0; n=np.stack([-gx,-gy,np.ones_like(gx)],-1); n/=np.linalg.norm(n,axis=-1,keepdims=True); cv2.imwrite(f'tex/{name}_normal.png',((n[::-1,:,::-1]*.5+.5)*255+.5).astype(np.uint8))
def usetex(mats,name,ext='png'):
    im={k:bpy.data.images.load(f'//tex/{name}_{k}.{ext}' if bpy.data.filepath else f'/home/claude/clown_v2/tex/{name}_{k}.{ext}',check_existing=False) for k in('color','rough','normal')}; im['rough'].colorspace_settings.name='Non-Color'; im['normal'].colorspace_settings.name='Non-Color'
    for mn in mats:
        nt=mat(mn).node_tree; b=nt.nodes['Principled BSDF']
        for n in list(nt.nodes):
            if n.type not in('BSDF_PRINCIPLED','OUTPUT_MATERIAL'): nt.nodes.remove(n)
        t={}
        for k in im: t[k]=nt.nodes.new('ShaderNodeTexImage'); t[k].image=im[k]
        sp=nt.nodes.new('ShaderNodeSeparateColor'); nm=nt.nodes.new('ShaderNodeNormalMap'); L=nt.links; L.new(t['color'].outputs[0],b.inputs['Base Color']); L.new(t['rough'].outputs[0],sp.inputs[0]); L.new(sp.outputs[1],b.inputs['Roughness']); L.new(t['normal'].outputs[0],nm.inputs[1]); L.new(nm.outputs[0],b.inputs['Normal'])
