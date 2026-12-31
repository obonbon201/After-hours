from lib import *; from lib import _h; from headgeo import outer
R0=np.random.default_rng
# ------------------------------------------------ 髪と帽子（head / hat の座標）
def hairmask(P):   # 正で髪が生える場所
    x,y,z=P.T; a=np.abs(x); front=.232+.05*np.clip(1-a/.12,0,1)*.5; line=np.where(z>.02,np.where(a<.235,y-front-.012*np.sin(x*31),np.where(z>.115,-1,y+.02)),np.where(z>-.125,y-.105+.0*a,y+.265)); return line
def hair_base(P):
    n=fbm(P,9,3,4.)-.5; return smax(outer(P)-(.030+.050*n),-hairmask(P)*.8-.004,.03)
def lock(p,n,L,turn,rad,th,down,side,seed,seg=6,k=18):
    r=R0(seed); t=np.linspace(0,1,k); d=A([side*.55,-down,0.])+n*(.75); d/=np.linalg.norm(d); path=[p-n*.022]; v=n*.8+d*.4; v/=np.linalg.norm(v); st=L/(k-1)
    for i in range(1,k): v=v*.80+d*.20+A([0,-.05,0]); v/=np.linalg.norm(v); path.append(path[-1]+v*st)
    path=A(path); T=np.gradient(path,axis=0); T/=np.linalg.norm(T,axis=1,keepdims=True); s=np.cross(T,A([.1,.3,1.])); s/=np.linalg.norm(s,axis=1,keepdims=True); u=np.cross(T,s); ph=r.uniform(0,6.28); w=turn*2*np.pi*t**1.25; amp=rad*np.clip(t*2.2,0,1)*(1-.25*t)
    path=path+amp[:,None]*((np.cos(w+ph)-np.cos(ph)*(1-t))[:,None]*s+(np.sin(w+ph)-np.sin(ph)*(1-t))[:,None]*u)
    for _ in range(3):   # 顔や頭へめり込んだ分を押し出す
        dd=outer(path)-th*.55; g=np.stack([outer(path+e)-outer(path-e) for e in np.eye(3)*.004],1); g/=np.linalg.norm(g,axis=1,keepdims=True)+1e-9; m=(dd<0)&(t>.12); path[m]-=g[m]*dd[m][:,None]
    rr=th*np.interp(t,[0,.12,.55,1],[.8,1,.92,.58]); return tube(path,rr,seg,.80)
def hair():
    M=Mesh(); v,f=sdfmesh(hair_base,(-.46,-.36,-.44),(.46,.47,.36),.012,2600,2); M.add(v,f,'hair',10,np.c_[np.arctan2(v[:,0],-v[:,2])/(2*np.pi)*7,np.clip(.62-v[:,1]*.75,.02,.98)])
    r=R0(12); pts=[]; N=4000; q=r.normal(size=(N,3)); q/=np.linalg.norm(q,axis=1,keepdims=True); lo=np.zeros(N)+.02
    for _ in range(60): lo+=np.clip(-(outer(q*lo[:,None]+A([0,.03,-.05]))),0,.05)*.9+0
    p=q*lo[:,None]+A([0,.03,-.05]); e=.004; n=np.stack([outer(p+d)-outer(p-d) for d in np.eye(3)*e],1); n/=np.linalg.norm(n,axis=1,keepdims=True); hm=hairmask(p); ok=(hm>.012)&(p[:,1]<.335); p,n=p[ok],n[ok]; keep=[]
    for i in range(len(p)):   # ばらけた間隔で根元を選ぶ
        a=abs(p[i,0]); md=.056 if p[i,2]>.05 else .092
        if all(np.linalg.norm(p[i]-p[j])>md for j in keep): keep.append(i)
    for c,i in enumerate(keep):
        x,y,z=p[i]; fr=z>.10; sd=np.sign(x) if abs(x)>.015 else r.choice([-1,1]); kk=R0(100+c)
        if fr: a=lock(p[i],n[i],kk.uniform(.13,.19),kk.uniform(.9,1.5),kk.uniform(.016,.026),kk.uniform(.026,.036),.35,sd*1.5,c,6,17)
        else: a=lock(p[i],n[i],kk.uniform(.13,.185)*(1.12 if abs(x)>.2 else 1),kk.uniform(.8,1.35),kk.uniform(.030,.046),kk.uniform(.042,.058),.55,sd*(1.0 if abs(x)>.12 else .3),c,6,15)
        uv=a[2].copy(); uv[:,0]=uv[:,0]*.5+kk.uniform(0,1); M.add(a[0],a[1],'hair',11,uv)
    print('locks',len(keep)); return M
def hat():
    M=Mesh(); H=.515; rings=[]; 
    for t in np.r_[np.linspace(0,.9,12),.97,1]:
        a=np.arange(28)/28*2*np.pi; r=.168*(1-t)**.94+.010; w=1+.030*np.sin(3*a+5*t)*np.sin(np.pi*t)+.022*np.sin(7*a+9*t)*(1-t); cx=-.030*np.sin(np.pi*t*.9)*1.2+.05*t*t; cz=-.018*np.sin(np.pi*t*1.4)
        rings.append(np.stack([cx+r*w*np.sin(a),np.full(28,-.012+H*t)+.010*np.cos(a*2+.6)*(1-t),cz+r*w*np.cos(a)],1))
    v,f=loft(A(rings)); M.add(v,f,'cloth',20); b=A(rings[0]); b=np.r_[b,b[:1]]; v,f,_=tube(b*A([1.03,1,1.03]),.0135,8,capends=False); M.add(v,f,'cloth',21)
    c=A([.05,.533,.012])
    def pom(P): q=P-c; l=np.linalg.norm(q,axis=1); return l-(.060+.022*(fbm(P,38,2,3.)-.5)+.012*(fbm(P,90,2,8.)-.5))
    v,f=sdfmesh(pom,c-.09,c+.09,.0075,700,0); M.add(v,f,'hair',12,np.c_[np.arctan2(v[:,0]-c[0],v[:,2])/6.28*4,np.clip(.3+(c[1]-v[:,1])*3,.05,.95)]); return M
# ------------------------------------------------ 衣装
def ruffle(y0,rx,rz,L,droop,folds,seed,rows=5,amp=.026,front=0.,sag=.35,tip=.34,flip=1):
    r=R0(seed); n=folds*8; th=np.arange(n)/n*2*np.pi; ph=np.cumsum(np.repeat(r.uniform(.72,1.28,folds),8)); ph=ph/ph[-1]*folds*2*np.pi; ln=np.repeat(r.uniform(.82,1.12,folds),8); ln=np.convolve(np.r_[ln[-4:],ln,ln[:4]],np.ones(8)/8,'same')[4:-4]; R=[]
    tri=1-np.abs(((ph/(4*np.pi)+.125)%1)*2-1); tri=tri**.8
    for i in range(rows):
        v=i/(rows-1); l=L*ln*v*((1-tip*v)+tip*v*tri); a=np.radians(droop)+sag*v; w=amp*v**.75*np.sin(ph)
        gather=.006*np.sin(ph)*(1-v); rr=l*np.cos(a)+w*np.sin(a)+gather; y=y0-front*np.cos(th)*.5-front*.5-(l*np.sin(a)-w*np.cos(a))*flip-(.018*tri*v**3)
        R.append(np.stack([(rx+rr)*np.sin(th),y,(rz+rr)*np.cos(th)],1))
    return loft(A(R))
TP=[(-.13,.105,.085),(-.09,.165,.125),(-.02,.205,.155),(.06,.200,.152),(.14,.176,.135),(.22,.162,.124),(.32,.182,.138),(.44,.222,.160),(.56,.258,.180),(.68,.282,.190),(.77,.286,.182),(.835,.258,.160),(.875,.196,.130),(.90,.120,.100),(.93,.086,.084),(.95,.066,.066)]
Tx,Tz=pch([p[0] for p in TP],[p[1] for p in TP]),pch([p[0] for p in TP],[p[2] for p in TP])
def torso():
    M=Mesh(); n=40; a=np.arange(n)/n*2*np.pi; c,s=np.cos(a),np.sin(a); e=2/2.35; R=[]
    for y in np.r_[np.linspace(-.13,.90,27),.925,.94,.95]:
        k=np.clip(1-abs(y-.20)/.16,0,1); w=1+.022*k*np.sin(a*5+y*38)+.010*np.sin(a*3+y*21)*(y<.85); rx,rz=float(Tx(y))*w,float(Tz(y))*w; R.append(np.stack([rx*np.sign(s)*abs(s)**e,np.full(n,y)+.008*k*np.sin(a*4),rz*np.sign(c)*abs(c)**e+.012*np.sin(np.clip((y-.2)/.6,0,1)*np.pi)],1))
    v,f=loft(A(R)); M.add(v,f,'cloth',30)
    for y in(.705,.525,.345):   # 布に沈めたボタン
        z=float(Tz(y))+.012*np.sin((y-.2)/.6*np.pi); sl=(float(Tz(y+.02))-float(Tz(y-.02)))/.04; pr=[(0,.0),(.018,.010),(.030,.030),(.026,.041),(.012,.047),(.0003,.0475)]; q=np.arange(18)/18*2*np.pi
        v,f=loft(A([[(r*np.cos(t),y+r*np.sin(t)-h*(-sl)*-1*0,z+h*.95-.004+sl*r*np.sin(t)) for t in q] for h,r in pr])); M.add(v,f,'red',31)
    for sg in(-1,1):   # 前身頃の縫い目の玉縁
        ys=np.linspace(.02,.80,22); X=np.interp(ys,[.02,.22,.8],[.125,.098,.165]); p=[]
        for x,y in zip(X,ys): rx,rz=float(Tx(y)),float(Tz(y)); p.append((sg*x,y,rz*(1-(x/rx)**2.35)**(1/2.35)+.012*np.sin(np.clip((y-.2)/.6,0,1)*np.pi)+.001))
        v,f,_=tube(p,.0055,5); M.add(v,f,'cloth',32)
    v,f=ruffle(.925,.085,.085,.300,10,16,1,6,.028,.105,.58); M.add(v,f,'frill',33); v,f=ruffle(.955,.080,.080,.185,6,13,2,5,.022,.085,.50); M.add(v,f,'frill',34)
    v,f=ruffle(.120,.160,.122,.335,6,18,3,7,.034,0,.62); M.add(v,f,'frill',35); v,f=ruffle(.150,.160,.124,.215,-4,16,4,6,.026,0,.62); M.add(v,f,'frill',36)
    v,f,_=tube([( .176*np.sin(t),.155+.004*np.sin(5*t),.138*np.cos(t)) for t in np.linspace(0,2*np.pi,33)],.014,7,capends=False); M.add(v,f,'cloth',37); return M
def limb(P,seg=14,ytw=0):   # P:(y,rx,rz,cx,cz)
    P=A(P); t=np.r_[0,np.cumsum(np.hypot(np.diff(P[:,0]),np.diff(P[:,1]))+1e-4)]; g=[pch(t,P[:,i]) for i in range(5)]; a=np.arange(seg)/seg*2*np.pi; ts=np.unique(np.r_[t,np.linspace(0,t[-1],int(6+t[-1]*20))])
    return loft(A([np.stack([g[3](u)+g[1](u)*np.sin(a),np.full(seg,g[0](u)),g[4](u)+g[2](u)*np.cos(a)],1) for u in ts]))
def ball(c,r,seg=14,rows=9,sy=1.): t=np.linspace(.06,np.pi-.06,rows); a=np.arange(seg)/seg*2*np.pi; return loft(A([np.stack([c[0]+r*np.sin(u)*np.sin(a),np.full(seg,c[1]+r*sy*np.cos(u)),c[2]+r*np.sin(u)*np.cos(a)],1) for u in t]))
def upper():   # 右袖（xが外側 +）
    M=Mesh(); n=44; a=np.arange(n)/n*2*np.pi; R=[]
    for y,r in((.099,.0005),(.095,.040),(.085,.078),(.060,.108),(.010,.126),(-.045,.124),(-.095,.102),(-.125,.074),(-.135,.066)):
        k=np.clip(.25+abs(y-.01)/.09,0,1); w=1+.085*k*np.sin(11*a+.8*np.sin(3*a))+.03*np.sin(4*a+1); R.append(np.stack([r*w*np.sin(a)+.004,np.full(n,y),r*w*np.cos(a)*.95],1))
    v,f=loft(A(R)); M.add(v,f,'cloth',40)
    v,f=limb([(-.125,.066,.064,.0,.0),(-.20,.064,.064,.006,.002),(-.32,.057,.058,.006,-.004),(-.46,.052,.052,.0,-.004),(-.535,.060,.060,.0,.0),(-.575,.068,.068,0,0),(-.580,.060,.060,0,0),(-.560,.044,.044,0,0)],16); M.add(v,f,'cloth',41)
    v,f=ruffle(-.118,.064,.062,.135,48,10,5,4,.018,0,.45); M.add(v,f,'frill',42); return M
def fore():
    M=Mesh(); v,f=ball((0,0,0),.054); M.add(v,f,'skin2',50)
    v,f=limb([(-.030,.034,.034,0,0),(-.055,.050,.050,0,0),(-.075,.053,.054,.002,.002),(-.17,.055,.060,.007,.006),(-.30,.047,.050,.005,.004),(-.45,.036,.038,.0,.0),(-.60,.029,.031,-.002,0),(-.70,.027,.030,0,0)],14); M.add(v,f,'skin2',51)
    v,f=ruffle(-.520,.040,.041,.150,58,9,6,5,.018,0,.25); M.add(v,f,'frill',52); v,f=ruffle(-.505,.040,.041,.085,46,8,7,4,.014,0,.3); M.add(v,f,'frill',53)
    v,f,_=tube([(.044*np.sin(t),-.505,.045*np.cos(t)) for t in np.linspace(0,2*np.pi,21)],.009,6,capends=False); M.add(v,f,'cloth',54); return M
def fingers():   # 左手（手のひらが +x、親指が +z）
    F=[]
    for z,L,cu,sp,th in((.034,.178,(8,16,12),.11,.0122),(.011,.200,(10,18,14),.02,.0126),(-.012,.186,(15,24,18),-.05,.0120),(-.033,.146,(22,32,22),-.15,.0108)):
        p=[A([-.002,-.118,z*.92])]; an=0.
        for q,l in zip(cu,(.46,.31,.23)): an+=np.radians(q); d=A([np.sin(an),-np.cos(an),sp*(1 if q==cu[0] else .75)]); d/=np.linalg.norm(d); p.append(p[-1]+d*L*l)
        F.append((p,th))
    p=[A([.004,-.032,.030]),A([.020,-.075,.060]),A([.036,-.122,.078]),A([.050,-.158,.080])]; F.append((p,.0148)); return F
FG=fingers()
def hand_sdf(P):
    x,y,z=P.T; q=np.abs(P-A([.0,-.083,.0]))-A([.004,.034,.024]); d=np.linalg.norm(np.maximum(q,0),axis=1)+np.minimum(q.max(1),0)-.0205
    d=smin(d,cap(P,(0,.05,0),(0,-.045,0),.026,.027),.035); d=smin(d,ell(P,(.012,-.066,.026),(.016,.036,.020)),.016); d=smin(d,ell(P,(.010,-.085,-.028),(.013,.036,.014)),.014); d=smax(d,-ell(P,(.034,-.092,-.002),(.016,.030,.020)),.012)
    for p,t in FG:
        g=cap(P,p[0],p[1],t*1.04,t*.90)
        for i in(1,2): g=smin(g,cap(P,p[i],p[i+1],t*(.92-.10*i),t*(.84-.12*i)),.005); g=smin(g,np.linalg.norm(P-p[i],axis=1)-t*(1.06-.10*i),.007)
        d=smin(d,g,.0075)
    return d
def handL():
    M=Mesh(); v,f=sdfmesh(hand_sdf,(-.05,-.36,-.10),(.13,.07,.12),.0042,2000,1); M.add(v,f,'skin2',60)
    for p,t in FG:   # 指先に根元を埋めた爪
        d=p[-1]-p[-2]; d/=np.linalg.norm(d); b=np.cross(d,A([0,0,1.])); b/=np.linalg.norm(b); b=-b if b[0]>0 else b; c=p[-1]-d*.012+b*t*.30; w=np.cross(d,b); R=[]
        for s,k in((0,.60),(.35,.62),(.70,.42),(.92,.16)): a=np.arange(8)/8*2*np.pi; R.append(c+d*.036*s-b*.007*s*s+w*(np.cos(a)[:,None]*t*k)+b*(np.sin(a)[:,None]*t*k*.62))
        v,f=loft(A(R)); tip=len(v); v=np.r_[v,[c+d*.039-b*.0085]]; f=f+[(27+j,28+j,tip) for j in range(8)]; M.add(v,f,'nail',61)
    return M
def thigh():
    M=Mesh(); v,f=limb([(.075,.030,.030,0,0),(.060,.070,.070,0,0),(.02,.092,.096,0,0),(-.10,.092,.098,.004,.006),(-.28,.078,.084,.004,.010),(-.48,.062,.066,.0,.006),(-.62,.056,.058,0,.0),(-.675,.064,.066,0,0),(-.700,.062,.064,0,0),(-.690,.046,.046,0,0)],18); M.add(v,f,'skin2',70); return M
def shin():
    M=Mesh(); v,f=ball((0,0,0),.056,16,9); M.add(v,f,'skin2',71); v,f=ball((0,-.002,.034),.036,12,7,1.25); M.add(v,f,'skin2',72)
    v,f=limb([(-.030,.036,.036,0,0),(-.060,.052,.052,0,0),(-.085,.053,.054,0,0),(-.20,.057,.064,.002,-.016),(-.34,.049,.055,.002,-.014),(-.52,.036,.040,0,-.006),(-.70,.030,.033,0,0),(-.87,.031,.034,0,0)],16); M.add(v,f,'skin2',73)
    v,f=ruffle(-.665,.043,.046,.165,60,9,8,5,.020,0,.22); M.add(v,f,'frill',74); v,f=ruffle(-.650,.043,.046,.095,48,8,9,4,.015,0,.3); M.add(v,f,'frill',75)
    v,f,_=tube([(.047*np.sin(t),-.650,.050*np.cos(t)) for t in np.linspace(0,2*np.pi,21)],.009,6,capends=False); M.add(v,f,'cloth',76); return M
SP=[(-.072,-.082,.066),(-.066,.02,.066),(-.040,.095,.070),(-.066,.215,.086),(-.066,.335,.084),(-.028,.445,.070),(.050,.520,.054),(.128,.528,.045),(.182,.480,.043),(.196,.438,.043)]
def soleb(z): z=A(z,float); return -.163+.020*np.clip(1-np.abs(z-.055)/.075,0,1)**1.3+.155*np.clip((z-.335)/.150,0,None)**1.75
def solew(z): return pch([-.156,-.148,-.10,-.02,.055,.16,.25,.34,.42,.47,.492],[.010,.045,.072,.074,.066,.088,.103,.098,.076,.050,.012])(z)
def shoe_sdf(P):
    x,y,z=P.T; Q=P*A([.86,1,1]); d=None
    for a,b in zip(SP,SP[1:]): c=cap(Q,(0,a[0],a[1]),(0,b[0],b[1]),a[2],b[2]); d=c if d is None else smin(d,c,.022)
    s=cap(P,(0,-.06,-.012),(0,.045,-.014),.066,.058); s=smax(s,y-.052,.01); d=smin(d,s,.04); d=smin(d,np.hypot(np.hypot(x,(z+.014))-.056,y-.052)-.010,.008)
    w=np.maximum(np.abs(x)-(solew(np.clip(z,-.155,.49))-.012),0); b=soleb(z); d=smin(d,np.maximum(np.maximum(np.abs(x)-(solew(np.clip(z,-.155,.49))-.006),np.abs(y-b-.040)-.022),np.maximum(-.140-z,z-.455)),.030)
    d=smax(d,-cap(P,(0,.0,-.012),(0,.12,-.012),.046,.046),.006); d=smin(d,smax(ell(P,(0,.028,.060),(.036,.060,.018)),y-.085,.01),.012)   # 履き口と舌革
    d=smax(d,-(np.abs(np.abs(x)-(.034+.0))-.0018+np.abs(z-.09)*.01),.004) if 0 else d
    return smax(d,soleb(z)+.014-y,.004)
def foot():
    M=Mesh(); v,f=sdfmesh(shoe_sdf,(-.13,-.175,-.17),(.13,.26,.60),.0085,1900,1); M.add(v,f,'leather',80)
    zs=np.r_[-.156,-.150,np.linspace(-.13,.44,17),.468,.485,.492]; R=[]
    for z in zs:
        w=float(solew(z)); b=float(soleb(z)); t=.034 if z<.30 else .034-.010*min(1,(z-.30)/.18); heel=.0; c=min(.007,w*.5); n=12; o=[(w-c,b),(w,b+c),(w+.002,b+t*.55),(w-.002,b+t-c*.6),(w-c,b+t),(0,b+t)]; o=o+[(-x,y) for x,y in o[4::-1]]+[(0,b)]; sl=(float(soleb(z+.004))-float(soleb(z-.004)))/.008; R.append([(x,y,z-(y-b)*min(sl,1.2)*.55) for x,y in o])
    v,f=loft(A(R)); q=len(R[0])+1; a=len(v); v=np.r_[v,[A(R[0]).mean(0),A(R[-1]).mean(0)]]; e=(len(R)-1)*q; f=f+[(j+1,j,a) for j in range(q-1)]+[(e+j,e+j+1,a+1) for j in range(q-1)]; M.add(v,f,'leather',81)
    for i,(z,y) in enumerate(((.062,.022),(.094,.010),(.126,.004),(.158,.004))):   # くすんだ赤の革ひも
        xs=np.linspace(-.05,.05,9); p=np.stack([xs,np.full(9,.12),np.full(9,z)+xs*(.25 if i%2 else -.25)],1)
        for _ in range(60): p[:,1]-=np.maximum(shoe_sdf(p)-.001,-.01)*.7
        v,f,_=tube(p,.0062,5); M.add(v,f,'red',82)
    return M

# ------------------------------------------------ 塗装（位置とタグから）
OB=['torso','hat','upperL','upperR','foreL','foreR','handL','handR','thighL','thighR','shinL','shinR','footL','footR']
def paint_body(B,names,ao):
    P=B['p']; N=B['n']; t=B['tag']; x,y,z=P.T; nm=A(names)[B['obj']]; Q=P+B['obj'][:,None]*A([3.7,1.3,2.1]); big,mid,fine=fbm(Q,4,4,2.),fbm(Q,15,4,6.),fbm(Q,80,3,11.); grain=fbm(Q*A([1,.10,1]),85,3,15.); L=lambda c:hexc(c)[None,:]
    ivory=L('d3c6a6')*(.86+.22*big[:,None]); red=L('7a2a22')*(.76+.42*big[:,None]); cream=L('bfa678')*(.84+.26*big[:,None]); C=ivory.copy(); H=np.zeros(len(x)); R=np.full(len(x),.88); th=np.arctan2(x,z); inn=lambda *a:np.isin(t,a); right=np.char.endswith(nm,'R')
    weave=.5*(np.sin(2*np.pi*(x+z)/.0058)*np.sin(2*np.pi*y/.0058))
    def stain(k,c,m): 
        nonlocal C; C=C*(1-(k*m)[:,None])+L(c)*(k*m)[:,None]
    # 胴：前は生成り、左半身はくすんだ赤、右半身は麻色。前身頃に菱形の織り柄
    m=t==30; X=np.interp(y,[.02,.22,.8],[.125,.098,.165]); front=m&(np.abs(x)<X)&(z>0); C=np.where((m&~front&(x>0))[:,None],red,C); C=np.where((m&~front&(x<=0))[:,None],cream,C)
    u,v=(x+y*.62)/.074,(x-y*.62)/.074; ln=np.minimum(np.abs(u-np.round(u)),np.abs(v-np.round(v))); lat=np.clip(1-ln/.022,0,1)*front; stain(lat*.45,'7c6a4a',1.); dia=front&(np.abs(u-np.round(u))+np.abs(v-np.round(v))<.17)&(_h(np.stack([np.round(u),np.round(v),v*0],1).astype(np.int64))<.22); stain(dia*.7,'6b2a22',1.)
    neck=m&(y>.905); C=np.where(neck[:,None],L('bfa27a')*(.8+.3*mid[:,None]),C); stain(np.clip((y-.905)/.02,0,1),'140907',1.*m); stain(np.clip((.34-y)/.5,0,1)*mid,'5f4a30',.55*(m&~neck)); stain(np.clip(1-np.abs(np.abs(x)-X)/.012,0,1),'3b1a14',.6*(m&(z>0)&(y<.82)))
    # 帽子の水玉
    m=t==20; a=np.arctan2(x+.02,z); row=np.round(y/.082); rr=np.maximum(.17*(1-np.clip(y/.515,0,1))+.01,.02); cnt=np.maximum(2,np.round(2*np.pi*rr/.115)); aa=a/(2*np.pi)*cnt+.5*(row%2); d=np.hypot((aa-np.round(aa))*2*np.pi*rr/cnt,(y-row*.082)*1.05); dot=np.clip((.0235+.003*(mid-.5)-d)/.002,0,1)*m; dot=dot*np.where(fbm(Q,45,3,44.)>.64,.25,1); C=C*(1-dot[:,None])+red*1.12*dot[:,None]; stain(np.clip((.07-y)/.09,0,1)*(.4+mid),'5a4229',.7*m); stain(np.clip(1-np.abs(a-2.1)/.02,0,1),'4a3826',.7*m)
    C=np.where(inn(21,37,54,76)[:,None],red*.92,C); C=np.where(inn(32)[:,None],L('4a1a15'),C)
    # 袖
    m=inn(40,41); C=np.where((m&right)[:,None],red,np.where(m[:,None],cream,C)); stain(np.clip(1-np.abs(y+.50)/.10,0,1)*mid,'4a3424',.6*m)
    # フリル：何枚かだけ赤い。裾ほど汚れて擦り切れる
    fr=(t>=33)&(t<=36)|inn(42,52,53,74,75); sec=np.floor((th/(2*np.pi)+.5)*7.5+t*.37); h=_h(np.stack([sec,t,B['obj']],1).astype(np.int64)); C=np.where((fr&(h<.27))[:,None],red*1.05,np.where(fr[:,None],L('c9b78e')*(.84+.26*big[:,None]),C)); y0=np.select([t==33,t==34,t==35,t==36,t==42,t==52,t==53,t==74,t==75],[.925,.955,.125,.15,-.118,-.52,-.505,-.665,-.65],0.); Ld=np.select([t==33,t==34,t==35,t==36,t==42,t==52,t==53,t==74,t==75],[.15,.08,.28,.16,.12,.14,.08,.155,.085],.1); hem=np.clip((y0-y)/Ld,0,1.2); stain(np.clip((hem-.55)/.5,0,1)*(.35+.9*mid),'4f3a24',.8*fr); stain(np.clip(1-hem/.22,0,1),'4a3726',.5*fr)
    cl=fr|inn(20,21,30,32,37,40,41,54,76)&~neck; C=np.where(cl[:,None],C*(.93+.07*weave[:,None]+.10*(fine[:,None]-.5)),C); H=np.where(cl,.00032*weave+.0010*(mid-.5),H); stain(np.clip((fbm(Q,7,4,70.)-.58)*6,0,1),'6b5334',.5*cl)
    # 手足：塗った木の人形肌。関節と先端ほど剥げて汚れる
    sk=(t>=50)&(t<=73)&~inn(61,52,53,54)|neck; joint=np.where(np.char.startswith(nm,'fore')|np.char.startswith(nm,'shin'),np.clip(1-np.abs(y)/.11,0,1),np.where(np.char.startswith(nm,'thigh'),np.clip(1-np.abs(y+.68)/.10,0,1),0)); hd=np.char.startswith(nm,'hand')
    base=L('bd9e70')*(.82+.26*big[:,None])*(.93+.14*grain[:,None]); ck=crack(Q,2600,9,(-1,-2,-1),(50,18,30),.02,9) if 0 else None; cf=.55*fbm(Q*A([1,.55,1]),26,4,30.)+.45*fbm(Q,7,3,64.)+.11*joint+.05*(hd&(y<-.2)); chip=cf>.622; edge=(cf>.604)&~chip; wood=L('6a4a30')*(.7+.6*grain[:,None]); cs=np.where(chip[:,None],wood,np.where(edge[:,None],base*1.10,base)); C=np.where(sk[:,None],cs,C); R=np.where(sk,np.where(chip,.86,.58+.12*(mid-.5)),R); H=np.where(sk,-.0009*chip+.0005*(grain-.5)+.0004*(mid-.5),H); lk=np.clip(1-np.abs(grain-.5)/.012,0,1)*(mid>.52); stain(lk,'35241a',.75*sk); H=H-.0008*lk*sk; stain(joint*mid,'3f2c1d',.55*sk); stain(np.clip((-.21-y)/.12,0,1)*(.3+mid),'4a2f20',.65*(sk&hd))
    m=inn(61); C=np.where(m[:,None],L('6d1512')*(.7+.6*mid[:,None]),C); R=np.where(m,.28,R)
    m=inn(31,82); C=np.where(m[:,None],L('7e231c')*(.72+.5*mid[:,None]),C); R=np.where(m,.42,R); ch=(fbm(Q,28,3,55.)>.63)&(t==31); C=np.where(ch[:,None],L('4b2a1d'),C)
    # 靴：革。つま先・かかと・縁が擦れて明るい
    m=inn(80); C=np.where(m[:,None],L('38241b')*(.72+.55*big[:,None])*(.9+.2*fine[:,None]),C); wear=np.clip((np.maximum(np.clip((z-.40)/.12,0,1)*(y<.12),np.maximum(np.clip((-.105-z)/.04,0,1),np.clip((-.085-y)/.05,0,1)*.8)))*1.6*fbm(Q,24,4,61.)-.25,0,1); stain(wear,'8a6a4c',.75*m); R=np.where(m,.46+.30*wear+.10*(mid-.5),R); cre=np.clip(1-np.abs(((z-.20)/.030+.5*np.sin(x*25))%1-.5)/.10,0,1)*np.clip(1-np.abs(z-.215)/.06,0,1)*(y>-.07); H=np.where(m,-.0014*cre+.0007*(fine-.5)+.0006*(mid-.5),H); stain(cre,'1a100c',.55*m); st=np.clip(1-np.abs(y-soleb(z)-.062)/.0022,0,1)*((np.arctan2(x,z*.3)*38%1)>.35); stain(st,'b09a70',.6*m)
    m=inn(81); C=np.where(m[:,None],L('241812')*(.7+.6*mid[:,None]),C); e=np.clip((y-soleb(z)-.024)/.008,0,1); stain(e*mid,'6b5038',.8*m); stain((y<soleb(z)+.004)*fbm(Q,14,3,5.),'6a5a45',.6*m); R=np.where(m,.80,R)
    g=np.clip(1.15-ao*1.15,0,1)**.9; C=C*(1-(.78*g)[:,None])+C*L('4a3424')*(.78*g)[:,None]*.8
    # 全体を煤けさせる：色味は残して暗くし、黒ずみのむらを重ねる
    sm=np.clip((fbm(Q,4.5,4,140.)-.43)*3.2,0,1)*.50; C=C*.70; C=C*(1-sm[:,None])+L('1b1512')*sm[:,None]
    R=np.clip(R+.10*g,.2,.95); return C,R,H
