# offline mix of the sound track: sound.py out.f32 [1 = with footsteps]
import asyncio,base64,sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(executable_path='/usr/bin/google-chrome'); p=await b.new_page(); p.on('pageerror',lambda e:print('ERR',e))
        await p.goto('http://localhost:8793/render.html')
        if len(sys.argv)>2: await p.evaluate("AHOpeningCartoon.config.footsteps=true")
        r=await p.evaluate("sound()"); print(r)
        with open(sys.argv[1],'wb') as f:
            for a in range(0,r[3],3_000_000): f.write(base64.b64decode(await p.evaluate("([a,n])=>pcm(a,n)",[a,3_000_000])))
        await b.close()
asyncio.run(main())
