import asyncio,base64,subprocess,sys,time
from playwright.async_api import async_playwright
N=56*24
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(executable_path='/usr/bin/google-chrome'); p=await b.new_page(); p.on('pageerror',lambda e:print('ERR',e)); p.on('console',lambda m:print(m.text) if 'opening' in m.text else None)
        await p.goto('http://localhost:8792/render.html'); r=await p.evaluate("sound()"); print('sound',r,flush=True)
        with open('/tmp/mv.f32','wb') as f:
            for a in range(0,r[3],3_000_000): f.write(base64.b64decode(await p.evaluate("([a,n])=>pcm(a,n)",[a,3_000_000])))
        W=3; ps=[p]
        for _ in range(W-1): q=await b.new_page(); await q.goto('http://localhost:8792/render.html'); ps.append(q)
        q=await b.new_page(viewport={'width':1920,'height':1080}); T=await p.evaluate("lines.map(l=>l.text)")
        await q.set_content('<body style="margin:0;background:transparent"><div id=c style="display:inline-block;writing-mode:vertical-rl;white-space:pre;background:#f6ead0;color:#2b1c17;border:4px solid #2b1c17;border-radius:10px;padding:43px 19px;font:700 47px/1.55 \'Noto Serif CJK JP\',serif;letter-spacing:.06em"></div>')
        for i,x in enumerate(T):
            await q.evaluate("x=>{c.textContent=x}",x); u='data:image/png;base64,'+base64.b64encode(await q.locator('#c').screenshot(omit_background=True,path=f'/tmp/cap{i}.png')).decode()
            for z in ps: await z.evaluate("([i,u])=>setcap(i,u)",[i,u])
        t=time.time()
        async def part(k):
            a,z=N*k//W,N*(k+1)//W; ff=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','image2pipe','-c:v','mjpeg','-framerate','24','-i','-','-c:v','copy',f'/tmp/mv_{k}.mkv'],stdin=subprocess.PIPE)
            for i in range(a,z): ff.stdin.write(base64.b64decode(await ps[k].evaluate("i=>frame(i)",i)))
            ff.stdin.close(); ff.wait()
        await asyncio.gather(*[part(k) for k in range(W)]); print('frames',N,round(time.time()-t),'s'); await b.close()
asyncio.run(main())
