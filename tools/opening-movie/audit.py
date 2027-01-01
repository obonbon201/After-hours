import asyncio,json
from playwright.async_api import async_playwright
JS='''()=>{const D=AHOpeningCartoon._debug,out=[];for(const sh of D.SHOTS){const sim=D.newSim(sh);let prev={},N0=Math.ceil(sh.t0*30),N1=Math.floor(Math.min(sh.t1,56)*30);for(const A of sh.actors){A._h=[]}
for(let n=N0;n<N1;n++){const t=n/30+1e-3;D.stepSim(sh,sim,t);const {acts}=D.evalAll(sh,t,sim);const cam=sh.cam(t);
for(const a of acts){const nm=a.A.name,p=prev[nm],q={feet:[],hand:a.handsW.map(h=>h.slice(0,2)),el:a.K.arm.map(m=>a.toWorld(m.J)),kn:a.K.leg.map(l=>a.toWorld(l.knee)),hd:a.toWorld(a.K.headC),t:a.t};
for(const i of [0,1]){const L=a.K.leg[i],sp=a.A.st.shoe,toe=a.toWorld(L.tr(sp.toeP*L.sx,0)),heel=a.toWorld(L.tr(sp.heelP*L.sx,0)),o=a.toWorld(L.o),y=i?a.P.fRy:a.P.fLy,r=i?a.P.fRr:a.P.fLr;q.feet.push({x:toe[0],h:heel[0],pl:y<.6&&a.P.jump<1&&a.P.ride<.02&&(a.P.up<2||1),r});
 const m=a.K.arm[i];for(const h of a.A.holds)if(h.side===i&&(h.w?a.P[h.w]:1)>.98&&m.miss*a.k>5)out.push(['miss',sh.id,nm,+t.toFixed(2),i,h.w,+(m.miss*a.k).toFixed(1)]);
 if(a.A.gy+0>0){const low=a.toWorld(L.tr(0,0))[1];if(low>a.A.gy+4&&a.P.ride<.02)out.push(['under',sh.id,nm,+t.toFixed(2),i,+(low-a.A.gy).toFixed(1)])}}
if(p&&q.t!==p.t){for(const i of [0,1]){const d1=q.feet[i].x-p.feet[i].x,d2=q.feet[i].h-p.feet[i].h,d=Math.abs(d1)<Math.abs(d2)?d1:d2;if(q.feet[i].pl&&p.feet[i].pl&&Math.abs(d)>3.2)out.push(['slide',sh.id,nm,+t.toFixed(2),i,+d.toFixed(1)]);
 for(const k of ['hand','el','kn']){const dx=q[k][i][0]-p[k][i][0],dy=q[k][i][1]-p[k][i][1],v=Math.hypot(dx,dy);(q.v=q.v||{})[k+i]=v}}
 }
prev[nm]=q.t===p?.t?p:q}}}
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
