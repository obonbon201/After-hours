# usage: strip.py out.png t0 t1 stepFrames cols width [x,y,w,h]
import asyncio,sys
from playwright.async_api import async_playwright
async def main():
    o,t0,t1,st,cols,w=sys.argv[1],float(sys.argv[2]),float(sys.argv[3]),float(sys.argv[4]),int(sys.argv[5]),int(sys.argv[6]); crop=[float(v) for v in sys.argv[7].split(',')] if len(sys.argv)>7 else None
    ts=[]; t=round(t0*30)/30
    while t<t1-1e-6: ts.append(round(t,4)); t+=st/30
    async with async_playwright() as pw:
        b=await pw.chromium.launch(executable_path='/usr/bin/google-chrome'); p=await b.new_page(); p.on('pageerror',lambda e:print('ERR',str(e)[:600]))
        await p.goto('http://localhost:8793/strip.html'); await p.evaluate("([ts,c,w,k])=>strip(ts,c,w,k)",[ts,cols,w,crop]); await p.locator('#c').screenshot(path=o); await b.close()
asyncio.run(main())
