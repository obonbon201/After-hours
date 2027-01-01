import asyncio,base64,subprocess,sys,time
from playwright.async_api import async_playwright
N=56*30
# render.py [w h out-prefix]: another size without captions (the game lays its own over the picture)
Q=f'?w={sys.argv[1]}&h={sys.argv[2]}&nocap' if len(sys.argv)>2 else ''
P=sys.argv[3] if len(sys.argv)>3 else '/tmp/w2'
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(executable_path='/usr/bin/google-chrome'); p=await b.new_page(); p.on('pageerror',lambda e:print('ERR',e)); p.on('console',lambda m:print(m.text) if 'opening' in m.text else None)
        await p.goto('http://localhost:8793/render.html'+Q);
        W=4; ps=[p]
        for _ in range(W-1): q=await b.new_page(); await q.goto('http://localhost:8793/render.html'+Q); ps.append(q)
        q=await b.new_page(viewport={'width':1920,'height':1080}); T=await p.evaluate("lines.map(l=>l.text)")
        await q.set_content('<body style="margin:0;background:transparent"><div id=c style="display:inline-block;writing-mode:vertical-rl;white-space:pre;background:#f6ead0;color:#2b1c17;border:4px solid #2b1c17;border-radius:10px;padding:43px 19px;font:700 47px/1.55 \'Noto Serif CJK JP\',serif;letter-spacing:.06em"></div>')
        for i,x in enumerate(T):
            await q.evaluate("x=>{c.textContent=x}",x); u='data:image/png;base64,'+base64.b64encode(await q.locator('#c').screenshot(omit_background=True,path=f'/tmp/cap{i}.png')).decode()
            for z in ps: await z.evaluate("([i,u])=>setcap(i,u)",[i,u])
        t=time.time()
        async def part(k):
            a,z=N*k//W,N*(k+1)//W; ff=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','image2pipe','-c:v','mjpeg','-framerate','30','-i','-','-c:v','copy',f'{P}_{k}.mkv'],stdin=subprocess.PIPE)
            for i in range(a,z): ff.stdin.write(base64.b64decode(await ps[k].evaluate("i=>frame(i)",i)))
            ff.stdin.close(); ff.wait()
        await asyncio.gather(*[part(k) for k in range(W)]); print('frames',N,round(time.time()-t),'s'); await b.close()
asyncio.run(main())
