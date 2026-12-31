# 姿勢と動き（ゲーム座標）。脚は足首の位置と靴の角度を決めて、股関節と膝を逆算する
import numpy as np
A=np.array
def Rx(a):c,s=np.cos(a),np.sin(a);return A([[1,0,0],[0,c,-s],[0,s,c]])
def Ry(a):c,s=np.cos(a),np.sin(a);return A([[c,0,s],[0,1,0],[-s,0,c]])
def Rz(a):c,s=np.cos(a),np.sin(a);return A([[c,-s,0],[s,c,0],[0,0,1]])
def E(x,y=0,z=0): return Rx(x)@Ry(y)@Rz(z)
def quat(M):
    from scipy.spatial.transform import Rotation; x,y,z,w=Rotation.from_matrix(M).as_quat(); return A([w,x,-z,y])
sm=lambda x:(lambda t:t*t*(3-2*t))(np.clip(x,0,1)); lerp=lambda a,b,t:a+(b-a)*t
from body import soleb,solew
_z=np.r_[-.156,np.linspace(-.13,.492,40)]; SOLE=A([(s*(solew(z)-.004),soleb(z),z) for z in _z for s in(-1,1)]); GROUND=.058
def ankle_h(R): return GROUND-(SOLE@R.T)[:,1].min()
def leg(pose,s,hp,HR,ank,FR):   # hp: 腰の位置, ank: 足首の位置（全身座標）
    k='L' if s<0 else 'R'; p=hp+HR@A([s*.155,.02,0]); d=ank-p; D=np.linalg.norm(d); D=min(D,1.5885); u=d/np.linalg.norm(d); a,b=.73,.86; ca=(a*a+D*D-b*b)/(2*a*D); fw=FR[:,2]*.75+HR[:,2]*.25+A([s*.06,0,0]); f=fw-u*(fw@u); f/=np.linalg.norm(f); kn=p+u*a*ca+f*a*np.sqrt(max(0,1-ca*ca)); h=np.cross(f,-u)*-1; h=np.cross(-u,f); h/=np.linalg.norm(h)
    def fr(dn): y=-dn/np.linalg.norm(dn); z=np.cross(h,y); return np.stack([h,y,z],1)
    T,S=fr(kn-p),fr(p+u*D-kn); pose['thigh'+k]=HR.T@T; pose['shin'+k]=T.T@S; pose['foot'+k]=S.T@FR; return D
def stand():
    o={'loc':A([.012,1.768,-.03])}; H=E(0,.05,.018); o['hips']=H
    for s,x,z,yaw in((-1,-.185,.05,-.20),(1,.195,-.17,.26)): F=Ry(yaw); leg(o,s,o['loc'],H,A([x,ankle_h(F),z]),F)
    o['torso']=E(-.015,-.03,-.030); o['head']=E(.045,-.02,-.155); o['jaw']=Rx(.02)
    o['upperL']=E(.10,0,-1.12); o['foreL']=Rz(-1.70)@Ry(-.62); o['handL']=Ry(-.88)@Rz(.16)
    o['upperR']=E(.05,.0,.13); o['foreR']=E(-.22,0,-.10); o['handR']=E(-.08,.20,-.06); return o
def walk(g,run=False):
    sp=5.06 if run else 1.5; h=1. if run else 1.5/4.4; u=np.sin(g); X=.55-.09*h; b=1.12*X; o={}; st=[]
    for s in(-1,1):
        d=(g/(2*np.pi)+(0 if s<0 else .5))%1; dn=d<X; p=0 if dn else (d-X)/(1-X); z=b*(1-2*d/X) if dn else -b+2*b*sm(p); st.append((s,d,dn,p,z))
    sway=0 if run else .040; ph=[(d-X/2) for s,d,dn,p,z in st]; lat=-np.cos(2*np.pi*ph[0])*sway   # 支持足の側へ重心を寄せる
    y=(1.665+(-.020*np.cos(2*g+(-.25)) if run else 0)) if run else 1.662+.012*np.cos(2*(2*np.pi*ph[0])); o['loc']=A([lat,y,0.]); H=E(.05 if run else .01,-u*(.10 if run else .055),(lat/sway if sway else 0)*.035); o['hips']=H
    for s,d,dn,p,z in st:
        pitch=0. if dn else (lerp(.62,-.26,sm(p*1.15)) if run else lerp(.40,-.20,sm(p*1.2)))*np.sin(np.pi*np.clip(p,0,1))**.45
        F=Ry(s*.07)@Rx(pitch); lift=0 if dn else np.sin(p*np.pi)*(.20+h*.09)*.86; leg(o,s,o['loc'],H,A([s*(.105 if run else .125),ankle_h(F)+lift,z]),F)
    lean=.33 if run else .135; tz=-u*(.03 if run else .02)-(H[1,0])*.6; o['torso']=H.T@E(lean+.02*np.cos(2*g),u*(.13 if run else .075),tz); o['head']=E(-lean+(.02 if run else .05)-.015*np.cos(2*g+.6),-u*(.10 if run else .05),-.13 if not run else -.10); o['jaw']=Rx(.045+.02*np.cos(2*g) if not run else .10+.03*np.cos(2*g))
    for s,k in((-1,'L'),(1,'R')):
        q=.95 if run else .40; sw=-np.cos(g)*s; o['upper'+k]=E(sw*q*(.8 if (s<0 and not run) else 1)+(-.05 if run else .0),0,s*(.21 if run else .17)); o['fore'+k]=E((-.95 if run else -.24)-max(0,-sw)*(.45 if run else .22),0,-s*.12); o['hand'+k]=E(.05+.10*np.sin(g+.4)*s,0,-s*.05)
    return o
def mix(a,b,t):
    from scipy.spatial.transform import Rotation as Q,Slerp
    return {k:(lerp(a[k],b[k],t) if k=='loc' else Slerp([0,1],Q.from_matrix(np.stack([a[k],b[k]])))(np.clip(t,0,1)).as_matrix()) for k in a}
S0=stand()
def roar(t):   # 引く → 胸を突き出して口を開く → 戻る
    T=1.5; bk=sm(t/.34)*(1-sm((t-.40)/.16)); fw=sm((t-.40)/.20)*(1-sm((t-1.16)/.33)); w=max(bk,fw); sh=fw*(1-.35*sm((t-.8)/.4)); n=lambda f,p:np.sin(2*np.pi*f*t+p)*.6+np.sin(2*np.pi*f*1.73*t+p*2.3)*.4
    o={k:v.copy() for k,v in S0.items()}; o['loc']=S0['loc']+A([0,-.018,-.045])*bk+A([.0,-.105,.045])*fw; H=S0['hips']@E(-.04*bk+.10*fw,0,0); o['hips']=H
    for s,x,z,yaw in((-1,-.185,.05,-.20),(1,.195,-.17,.26)): F=Ry(yaw); leg(o,s,o['loc'],H,A([x,ankle_h(F),z]),F)
    o['torso']=S0['torso']@E(-.24*bk+.34*fw+.018*n(11,.3)*sh,0,.018*n(9,1.)*sh); o['head']=E(.045*(1-w)-.30*bk-.53*fw+.030*n(13,2.)*sh,.02*n(8,.5)*sh,-.155+.035*n(12,.9)*sh); o['jaw']=Rx(.02+.26*bk*(1-fw)+.815*fw+.030*n(14,.2)*sh)
    for s,k in((-1,'L'),(1,'R')):
        wide=(E(-.62,0,s*1.42),E(-.62,0,s*.62)@Ry(s*1.05),E(-.10,0,s*.05)@Rx(-.20)); back=(E(.25,0,s*.85),E(-.75,0,-s*.55)@Ry(s*.4),E(.25,0,0))
        for nme,Wd,Bk in zip(('upper','fore','hand'),wide,back):
            m=mix({'a':S0[nme+k]},{'a':Bk},bk)['a'] if fw<=0 else mix({'a':mix({'a':S0[nme+k]},{'a':Bk},bk)['a']},{'a':Wd},fw)['a']; o[nme+k]=m@E(.03*n(10,s)*sh,0,.025*n(12,s*2)*sh)
    return o
