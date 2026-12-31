from lib import *
XC=.222
def Uy(x): a=np.abs(x)/XC; return -.160+.112*a**1.8+.010*x/XC          # 上唇の線（右がわずかに高い）
def Ly(x): a=np.abs(x)/XC; return -.268+.200*a**1.9+.010*x/XC          # 下唇の線
def outer(P):   # 口を閉じて塞いだ頭全体の外形
    X=P.copy(); X[:,0]=np.abs(P[:,0])
    d=ell(P,(0,.05,-.05),(.325,.34,.285))
    d=smin(d,ell(P,(0,-.135,.03),(.278,.225,.215)),.07)          # 顔の下半分
    d=smin(d,ell(X,(.212,-.022,.135),(.078,.052,.080)),.045)     # 頬骨
    d=smin(d,ell(P,(0,-.185,.115),(.185,.115,.140)),.05)         # 口もとの張り出し
    d=smin(d,ell(P,(.006,-.335,.115),(.125,.050,.105)),.07)      # 顎先
    d=smin(d,cap(X,(.026,.150,.214),(.225,.176,.128),.050,.038),.034) # 眉弓
    d=smin(d,cap(P,(0,.15,.2),(0,-.01,.232),.024,.034),.04)      # 鼻すじ
    d=smax(d,-ell(X,(.140,.068,.255),(.090,.072,.168)),.022)     # 眼窩（深くえぐる）
    d=smax(d,-ell(X,(.335,.075,.105),(.05,.12,.12)),.06)         # こめかみ
    d=smax(d,-cap(X,(.088,-.045,.272),(.262,-.085,.150),.012,.010),.022)  # 笑いじわ
    d=smax(d,-ell(X,(.300,-.170,.120),(.045,.090,.085)),.07)     # こけた頬
    d=smax(d,-cap(X,(.0,.262,.232),(.13,.250,.205),.006,.003),.014)       # 額のしわ
    d=smax(d,-cap(X,(.0,-.292,.262),(.09,-.280,.235),.012,.006),.03)      # 唇の下のくぼみ
    return d
def nose(P): return ell(P,(.0,-.045,.292),(.064,.061,.060))
def cavity(P,g=0.):
    x,y,z=P.T; return smax(smax(np.abs(x)-(XC+.004+g),y-(Uy(x)-.0+g),.012),-(z+.075),.012)
def head_sdf(P):
    d=smin(outer(P),nose(P),.016); X=P.copy(); X[:,0]=np.abs(P[:,0])
    d=smax(d,-cavity(P),.010)
    d=smin(d,smax(ell(X,(.335,-.005,-.03),(.045,.088,.055)),-ell(X,(.375,.0,-.005),(.035,.055,.032)),.012),.02)   # 耳
    return d
_pts=None
def surfz(f,x,y,z0=.45):
    P=np.stack([x,y,np.full_like(x,z0)],1)
    for _ in range(200): d=f(P); P[:,2]-=np.maximum(d*.6,0.0); 
    return P[:,2]
xs=np.linspace(-XC,XC,41)
def lipcurve(fy,inset,up): 
    y=fy(xs)+up; z=surfz(outer,xs,y); return np.stack([xs,y,z-inset],1)
UL=lipcurve(Uy,.006,.010); LL=lipcurve(Ly,.008,-.012)
def polyd(P,C,r):
    d,i=cKDTree(catmull(C,400)).query(P,workers=-1); return d-np.interp(i/399,np.linspace(0,1,len(r)),r)
rU=.0205-.009*(np.abs(xs)/XC)**3; rL=.0195-.009*(np.abs(xs)/XC)**3
def head_full(P): return smin(head_sdf(P),polyd(P,UL,rU),.010)
PV=A([0,-.16,0.])   # 顎の支点（元のノードのまま）
def jaw_full(P):
    x,y,z=P.T; o=outer(P)+.003
    body=smax(smax(smax(o,np.abs(x)-.2205,.010),y-(Ly(x)-.004),.012),-(z+.055),.014)
    bowl=smax(o+.046,-(y+.312),.02); bowl=smax(smax(bowl,-(z+.02),.01),np.abs(x)-.168,.012); body=smax(body,-bowl,.012)
    r=np.hypot(y+.16,z); wing=smax(np.maximum(np.abs(np.abs(x)-.205)-.012,r-.150),-(z+.13),.01); wing=smax(wing,outer(P)+.012,.008)   # 頬の内側をすべる側壁（支点を中心にした円板）
    d=smin(body,wing,.012); d=smin(d,polyd(P,LL,rL),.010)
    d=smin(d,ell(P,(0,-.300,.075),(.085,.030,.105)),.02)      # 舌
    return d
def tooth(c,side,out,w,t,yr,ye,slope):   # 角を丸めた四角い歯。根元 yr から噛み合わせ ye まで、slope は歯並びの曲線の傾き
    n=14; a=np.arange(n)/n*2*np.pi; e=2/3.4; X=np.sign(np.cos(a))*np.abs(np.cos(a))**e; Z=np.sign(np.sin(a))*np.abs(np.sin(a))**e; R=[]; S=((0,.84,.95),(.30,.95,1.),(.62,1.,.96),(.86,.99,.84),(.965,.94,.68),(1.,.80,.46)); up=ye<yr
    for q,k,d in S:
        p=c+side*(X[:,None]*w*k)+out*(Z[:,None]*t*d-.0012*q); p[:,1]=yr+(ye-yr)*q+slope*X*w*k; R.append(p)
    v,f=loft(A(R)); m=n+1; uv=np.c_[np.tile(np.arange(m)/n,len(S)),np.repeat([q for q,_,_ in S],m)]; tip=len(v); g=c.copy(); g[1]=ye; v=np.r_[v,[g+out*(-.0012)]]; uv=np.r_[uv,[[.5,1]]]; b=(len(S)-1)*m; f=f+[(b+j,b+j+1,tip) for j in range(n)]
    return v,f,uv
def teeth(M,up):   # きれいにそろった歯並びと、それを包む歯茎
    d=1 if up else -1; fy=Uy if up else Ly; ex=.200 if up else .190; X=np.linspace(-ex,ex,161); y=fy(X)+(.012 if up else -.014); z=surfz(outer,X,y)-(.034 if up else .041)
    W=A([1.16,.96,1.04,.98,.96,.92,.86] if up else [.90,.92,1.0,1.02,.98,.96,.94,.90]); W=np.r_[W[::-1],W]; W=W/W.sum(); K=len(W); l=np.r_[0,np.cumsum(np.hypot(np.diff(X),np.diff(z)))]; E=np.r_[0,np.cumsum(W)]*l[-1]
    gap=lambda x:Uy(x)-Ly(x); cut=lambda x:Uy(x)-(.600 if up else .628)*gap(x)      # 噛み合わせの線
    lip=lambda x:Uy(x)+.010-np.interp(np.abs(x),xs[20:],rU[20:]) if up else Ly(x)-.012+np.interp(np.abs(x),xs[20:],rL[20:])
    mg=lambda x:lip(x)-d*(.0175 if up else .0110)*(gap(x)/.108)**.8                 # 歯茎のふち（唇から見えている幅）
    for k in range(K):
        m=(E[k]+E[k+1])/2; x=np.interp(m,l,X); x0,x1=np.interp(E[k],l,X),np.interp(E[k+1],l,X); zz=np.interp(x,X,z); sd=A([x1-x0,0,np.interp(x1,X,z)-np.interp(x0,X,z)]); L=np.linalg.norm(sd); sd/=L; o=np.cross(sd,A([0,1,0.])); o=o if o[2]>0 else -o
        ye=float(cut(x)); yr=float(mg(x)+.3*(mg(x)-ye)); v,f,uv=tooth(A([x,0,zz]),sd,o,(E[k+1]-E[k])*.488,.0085,yr,ye,float((cut(x1)-cut(x0))/L)); M.add(v,f,'teeth',4,uv)
    # 歯茎：歯ごとに弧を描くふち、歯と歯の間の三角の山、根のふくらみ
    n=8; T=np.r_[(np.arange(K)[:,None]+np.arange(n)/n).ravel(),K]; k=np.minimum(T.astype(int),K-1); t=(T-k)*2-1; S=E[k]+(E[k+1]-E[k])*(T-k); x=np.interp(S,l,X); zz=np.interp(S,l,X*0+z); tx=np.gradient(x); tz=np.gradient(zz); q=np.hypot(tx,tz); O=np.stack([-tz/q,0*q,tx/q],1); O*=np.sign(O[:,2:3])
    hv=np.abs(mg(x)-cut(x)); ym=mg(x)-d*hv*.36*np.abs(t)**2.3; yt=fy(x)+d*.017; ts=.0085*np.maximum(.60,(1-np.minimum(np.abs(t),1)**3.4)**(1/3.4)); bul=np.cos(t*np.pi/2)**1.2; end=np.clip(np.minimum(T,K-T)/.5,0,1)**.5; R=[];U=[]
    HF=[(0,-.0006,0,0),(.025,.0012,0,.05),(.07,.0021,0,.15),(.14,.0025,.0007,.35),(.25,.0024,.0016,.6),(.42,.0028,.0021,.9),(.68,.0036,.0014,1),(1,.0040,0,1)]
    for h,a,b,mx in HF: off=ts*(1-mx)+.0085*mx-.0012*(1-bul)*np.sin(np.pi*min(1,h*1.6))+a+b*bul; R.append((ym+(yt-ym)*h,off*(.55+.45*end))); U.append(.72*h)
    R.append((yt+d*.006,0*ts)); U.append(.76)
    for h,a in((1,.004),(.45,.0035),(.12,.0022),(0,-.0004)): R.append((ym+(yt-ym)*h,-(.0085+a)*(.55+.45*end))); U.append(.98-.18*h)
    P=np.stack([np.stack([x+O[:,0]*o,yy,zz+O[:,2]*o],1) for yy,o in R],1); v,f=loft(P); m=P.shape[1]+1; uv=np.stack([np.repeat(T/K,m),np.tile(np.r_[U,1.]*.5+(.5 if up else 0),len(T))],1)
    for e in(0,len(T)-1):
        c=len(v); v=np.r_[v,[P[e].mean(0)]]; uv=np.r_[uv,[[e>0,.3+.5*up]]]; f=f+[(e*m+j,e*m+j+1,c) for j in range(m-1)]
    M.add(v,f,'gum',7,uv)
def gumtex(W=2048,H=512):   # 歯茎のテクスチャ：上半分=上あご、下半分=下あご。横は歯の本数ぶん、縦はふち→根元
    C=np.zeros((H,W,3)); Rg=np.zeros((H,W)); Z=np.zeros((H,W)); hh=H//2; yy,xx=np.mgrid[0:hh,0:W]; u=(xx+.5)/W; v=(yy+.5)/hh; h=np.where(v<.74,v/.72,np.clip((.98-v)/.18,0,1)).clip(0,1); st=lambda a,b,c:np.clip((a-b)/(c-b),0,1)**2*(3-2*np.clip((a-b)/(c-b),0,1))
    for up,K in((0,16),(1,14)):
        t=(u*K%1)*2-1; P=np.stack([u*.47,h*.042,0*u+up*3.],-1).reshape(-1,3); F=lambda s,n,o:fbm(P,s,n,o).reshape(hh,W); big=F(28,4,2.); mid=F(110,4,9.); fine=F(520,3,5.)
        c=np.broadcast_to(hexc('bd6863'),(hh,W,3)).copy(); mix=lambda c,k,a:c*(1-a[...,None])+hexc(k)*a[...,None]
        c=mix(c,'d48f86',.50*np.cos(t*np.pi/2)**2*np.exp(-((h-.17)/.09)**2))                   # 根のふくらみは血の気が薄い
        c=mix(c,'a14442',.70*(1-st(h,.03,.11)))                                               # ふちは赤い
        c=mix(c,'983a3a',.65*np.clip((np.abs(t)-.62)/.38,0,1)*(1-st(h,.10,.42)))              # 歯の間の山
        jn=.29+.05*np.cos(t*np.pi)+.05*(big-.5); mu=st(h,jn-.05,jn+.09); c=mix(c,'7a2626',.88*mu)   # 奥の粘膜は深い赤
        w1=np.abs(F(70,3,40.)-.5); w2=np.abs(F(130,3,71.)-.5); vn=np.clip(1-w1/.018,0,1)*.75+np.clip(1-w2/.016,0,1)*.45; vn*=(.16+.84*mu); c=mix(c,'6a1c26',np.clip(vn,0,1)*.62)   # 細い血管
        c=c*(.84+.32*mid[...,None])*(.92+.16*big[...,None]); c=c*(1-.55*(1-st(h,0,.035)))[...,None]           # 歯との境目の影
        dot=np.clip((fine-.52)*5,0,1)*(1-mu)*st(h,.06,.13); y0=0 if not up else hh
        C[y0:y0+hh]=c; Rg[y0:y0+hh]=.24+.13*dot+.10*mid*(1-mu); Z[y0:y0+hh]=-.00016*dot-.00030*np.exp(-((h-.085-.01*np.cos(t*np.pi))/.018)**2)+.00016*vn+.0007*(big-.5)+.00035*(mid-.5)
    gx=(np.roll(Z,-1,1)-np.roll(Z,1,1))/2/(.47/W); gy=(np.roll(Z,-1,0)-np.roll(Z,1,0))/2/(.042/(.72*hh)); gy[[0,hh-1,hh,-1]]=0; n=np.stack([-gx,-gy,np.ones_like(gx)],-1); n/=np.linalg.norm(n,axis=-1,keepdims=True); r=np.zeros((H,W,3)); r[...,1]=Rg
    for k,a in(('color',np.clip(C,0,1)[::-1,:,::-1]),('rough',r[::-1]),('normal',(n[::-1,:,::-1]*.5+.5))): cv2.imwrite(f'tex/gum_{k}.png',(a*255+.5).astype(np.uint8))
EC=[A([-.138,.070,.125]),A([.138,.070,.125])]; ER=.043
def eyes(M):
    for k,c in enumerate(EC):
        th=np.linspace(0,np.pi*.62,11); a=np.arange(20)/20*2*np.pi; look=A([0,-.03,1.4])-c; look/=np.linalg.norm(look); s=np.cross([0,1,0],look); s/=np.linalg.norm(s); u=np.cross(look,s)
        sq=lambda v:c+(v-c)*A([1,.80,1])      # 少し細い目：眼球を上下にわずかにつぶす
        R=A([[c+ER*(np.cos(t)*look+np.sin(t)*(np.cos(q)*s+np.sin(q)*u)) for q in a] for t in th]); v,f=loft(R); M.add(sq(v),f,'eye',5)
        # 黒目は眼球の曲面に沿わせ、白目の縁がわずかに残る大きさにする（浮かない）
        th=np.linspace(0,np.arcsin(.545 if k else .535),8); un=lambda d:d/np.linalg.norm(d); R=A([[c+(ER+.0011)*un(np.cos(t)*look+np.sin(t)*(.92*np.cos(q)*s+np.sin(q)*u)) for q in a] for t in th]); v,f=loft(R); M.add(sq(v),f,'pupils',6,np.zeros((len(v),2)))
def orient(M):   # 面の向きは後でBlenderで統一
    return M

def paint_head(B):   # 1画素ごとの位置から色・粗さ・凹凸を決める
    P=B['p'].copy(); J=B['obj']==1; P[J]+=PV; N=B['n']; x,y,z=P.T; ax=np.abs(x); X=P.copy(); X[:,0]=ax
    f=lambda Q:np.where(J,jaw_full(Q),head_full(Q)); ao=1.
    for r in(.02,.05,.09): ao=ao*np.clip(.35+.65*f(P+N*r)/r,0,1)**.6
    o=outer(P); big,mid,fine=fbm(P,5,4,3.),fbm(P,16,4,9.),fbm(P,70,3,21.)
    base=hexc('dccfb4')*(1-big[:,None])+hexc('c9b08c')*big[:,None]; base=base*(.90+.16*mid[:,None])
    c1=crack(P,95,4,(-.4,-.42,-.35),(.4,.42,.35),.03,8); c2=crack(P,1500,5,(-.4,-.42,-.35),(.4,.42,.35),.012,20)
    zone=np.clip((fbm(P,4.5,3,77.)-.38)*5,0,1)                                    # 細かいひびが集まる場所
    k1=np.clip(1-c1/(.0010+.0125*np.clip(fbm(P,7,3,41.)-.32,0,1)),0,1); k2=np.clip(1-c2/.0022,0,1)*zone
    chip=((fbm(P,13,4,50.)-.10*np.clip(c1/.03,0,1))>.585)&(c1<.055); chipE=np.clip((fbm(P,13,4,50.)-.10*np.clip(c1/.03,0,1)-.555)*30,0,1)*(c1<.06)*(~chip)
    wood=hexc('7a5638')*(.75+.5*fbm(P*A([1,.25,1]),60,3,5.))[:,None]
    C=base; C=C*(1-.35*chipE[:,None])+hexc('efe4cb')*(.35*chipE[:,None]); C=np.where(chip[:,None],wood,C)
    ce=np.linalg.norm((X-A([.138,.070,.19]))*A([1,1.05,.6]),axis=1); soot=np.clip((.124-ce+.03*(mid-.5))/.062,0,1)
    drip=np.clip(1-np.abs(ax-.135+.01*np.sin(y*60))/.028,0,1)*np.clip((y+.13)/.12,0,1)*(y<.05)*(fbm(P*A([1,.12,1]),75,3,8.)>.52)*(z>.05)*.65
    k=np.maximum(soot**1.1,drip)[:,None]*.96; C=C*(1-k)+hexc('17100d')*k
    red=hexc('7c1f19')*(.72+.5*mid[:,None]); worn=hexc('b98a6a')
    fy=np.where(J,Ly(x)-.012,Uy(x)+.010); dl=np.where(J,polyd(P,LL,rL),polyd(P,UL,rU)); lip=np.clip((.0075-dl+.006*(fine-.5))/.004,0,1)*(o>-.02)*(ax<XC+.03)
    lk=lip*np.where(fbm(P,40,3,13.)>.63,.35,1.); C=C*(1-lk[:,None])+red*lk[:,None]
    # 口角から頬へ伸びる、かすれた口紅
    s=np.clip((ax-.215)/.075,0,1); sm=np.clip(1-np.abs(y-(-.050+.055*s**1.2+.012*np.sign(x)*0))/(.013*(1-s)+.002),0,1)*(ax>.205)*(ax<.275)*(z>.10)*(~J)*(fbm(P,45,3,2.)>.40)*.8; C=C*(1-sm[:,None])+red*sm[:,None]
    dn=nose(P); nk=np.clip((.010-dn+.008*(mid-.5))/.005,0,1)*(z>.22)*(~J)*np.where((fbm(P,30,3,33.)>.66),.25,1); nr=hexc('8e241c')*(.78+.4*mid[:,None]); C=C*(1-nk[:,None])+nr*nk[:,None]
    ck=np.maximum(k1*.92,k2*.85)*(1-.55*nk)*(1-.5*lk); C=C*(1-ck[:,None])+hexc('24160f')*ck[:,None]
    inn=np.clip((-.017-o)/.012,0,1)*(lip<.5); dep=np.clip((z+.06)/.30,0,1)[:,None]; mc=hexc('120606')*(1-dep)+hexc('4a1512')*dep; tong=(J&(np.abs(ell(P,(0,-.300,.075),(.085,.030,.105)))<.012))[:,None]; mc=np.where(tong,hexc('5a1f1b')*(.8+.4*mid[:,None]),mc); C=C*(1-inn[:,None])+mc*inn[:,None]
    mu=np.clip((-.006-o)/.006,0,1)*(dl<.032)*(lip<.5)*(1-inn)*(ax<.215); C=C*(1-mu[:,None])+hexc('78302d')*(.8+.4*mid[:,None])*mu[:,None]; inn=np.maximum(inn,mu)   # 唇の内側の粘膜
    seam=(np.clip(1-(ax-.19)/.03,0,1)<1)*np.clip((ax-.196)/.018,0,1)*J*(o>-.02)*.55; C=C*(1-seam[:,None])+hexc('2a1a12')*seam[:,None]
    grime=np.clip(1-ao,0,1)*.75*(1-inn); C=C*(1-grime[:,None])+C*hexc('5b4028')*1.1*grime[:,None]
    C=C*(1-.22*np.clip((fbm(P*A([1,.15,1]),30,3,90.)-.55)*4,0,1)*(1-nk))[:,None]
    R=.62+.14*(mid-.5); R=np.where(chip,.86,R); R=R*(1-lk)+.34*lk; R=R*(1-nk)+.27*nk; R=np.maximum(R,ck*.9); R=R*(1-inn)+.38*inn; R=np.clip(R+.25*grime+.2*soot,.2,.95)
    h=-.0022*np.clip(k1*1.3,0,1)-.0009*k2-.0010*chip+.0007*(fine-.5)+.0006*chipE+.0005*mid; h=h*(1-inn)+.0012*(mid-.5)*inn
    return C,R,h
