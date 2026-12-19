import asyncio
from playwright.async_api import async_playwright
from pathlib import Path
APP = (Path(__file__).resolve().parent.parent / 'index.html').as_uri()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width':390,'height':844}, device_scale_factor=2)
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP); await pg.wait_for_timeout(300)
        go = lambda t: pg.evaluate("t=>{const b=document.createElement('button');b.dataset.tab=t;document.body.appendChild(b);b.click();b.remove()}", t)
        q = "m=>{const S=JSON.parse(localStorage.getItem('familieokonomi.v1'));return S}"
        await go('faste'); await pg.wait_for_timeout(200)
        await pg.screenshot(path='/tmp/f_faste.png', full_page=True)
        # edit Internett amount with split
        await pg.click('[data-edit=fixed]:has-text("Internett")'); await pg.wait_for_timeout(300)
        await pg.screenshot(path='/tmp/f_editform.png', full_page=True)
        await pg.fill('#f_amount','799'); await pg.click('.sv'); await pg.wait_for_timeout(300)
        rows = await pg.evaluate("()=>JSON.parse(localStorage.getItem('familieokonomi.v1')).fixed.filter(f=>f.name==='Internett').map(f=>[f.amount,f.start,f.end])")
        print('internett rows', rows)
        # past month value unchanged
        prev = await pg.evaluate("()=>{const S=JSON.parse(localStorage.getItem('familieokonomi.v1'));return 1}")
        await pg.click('[data-mstep=\"-1\"]'); await pg.wait_for_timeout(200)
        print(await pg.inner_text('.totalbar'))
        await pg.click('[data-mstep=\"1\"]'); await pg.wait_for_timeout(200)
        print(await pg.inner_text('.totalbar'))
        # correction mode
        await pg.click('[data-edit=fixed]:has-text("Felleskostnader")'); await pg.wait_for_timeout(300)
        await pg.select_option('#f_change','all'); await pg.fill('#f_amount','3700'); await pg.click('.sv'); await pg.wait_for_timeout(300)
        print('felles', await pg.evaluate("()=>JSON.parse(localStorage.getItem('familieokonomi.v1')).fixed.filter(f=>f.name==='Felleskostnader').map(f=>[f.amount,f.start,f.end])"))
        print('noindex', await pg.evaluate("document.querySelector('meta[name=robots]').content"))
        print(errs); await b.close()
asyncio.run(main())
