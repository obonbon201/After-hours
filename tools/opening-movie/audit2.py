import asyncio,json
from playwright.async_api import async_playwright
JS='''()=>{const D=AHOpeningCartoon._debug,out=[];for(const sh of D.SHOTS){const sim=D.newSim(sh);const H={};let N0=Math.ceil(sh.t0*30),N1=Math.floor(Math.min(sh.t1,56)*30);
for(let n=N0;n<N1;n++){const t=n/30+1e-3;D.stepSim(sh,sim,t);const {acts}=D.evalAll(sh,t,sim);for(const a of acts){const q={};const r=[a.rootX,a.rootY];[0,1].forEach(i=>{q['hand'+i]=a.handsW[i];q['elb'+i]=a.toWorld(a.K.arm[i].J);q['knee'+i]=a.toWorld(a.K.leg[i].knee)});q.head=a.toWorld(a.K.headC);(H[a.A.name]=H[a.A.name]||[]).push([t,q])}}
for(const nm in H){const L=H[nm];for(let i=1;i<L.length-2;i++)for(const k in L[i][1]){const A=L[i-1][1][k],B=L[i][1][k],C=L[i+1][1][k],E=L[i+2][1][k];const d=Math.hypot(C[0]-B[0],C[1]-B[1]),d0=Math.hypot(B[0]-A[0],B[1]-A[1]),d2=Math.hypot(E[0]-C[0],E[1]-C[1]);if(d>34&&d0<d*.18&&d2<d*.18)out.push(['pop',sh.id,nm,+L[i+1][0].toFixed(2),k,+d.toFixed(0)]);
 const o=Math.hypot(B[0]-(A[0]+C[0])/2,B[1]-(A[1]+C[1])/2);if(o>24&&Math.hypot(C[0]-A[0],C[1]-A[1])<12)out.push(['blip',sh.id,nm,+L[i][0].toFixed(2),k,+o.toFixed(0)])}}}
return out}'''
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(executable_path='/usr/bin/google-chrome'); p=await b.new_page(); p.on('pageerror',lambda e:print('ERR',str(e)[:600]))
        await p.goto('http://localhost:8793/strip.html'); r=await p.evaluate(JS); await b.close()
    g={}
    for x in r:
        k=(x[0],x[1],x[2],x[4],x[5] if x[0]=='miss' else ''); g.setdefault(k,[]).append((x[3],x[-1]))
    for k,v in g.items():
        # group consecutive
        runs=[[v[0]]]
        for a in v[1:]:
            (runs[-1].append(a) if a[0]-runs[-1][-1][0]<.08 else runs.append([a]))
        print(k,' | '.join(f"{q[0][0]}-{q[-1][0]} max {max(q,key=lambda z:abs(z[1]))[1]}" for q in runs)[:420])
asyncio.run(main())
