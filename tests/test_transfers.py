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
        bal = lambda: pg.evaluate("()=>[...document.querySelectorAll('.card .num')].filter(e=>/kr$/.test(e.textContent)&&e.style.fontSize==='30px').map(e=>e.textContent)")
        await go('kontoer'); await pg.wait_for_timeout(200)
        before = await pg.evaluate("()=>[...document.querySelectorAll('main .card div.num')].map(e=>e.textContent)")
        await pg.click('[data-act=acctMove] >> nth=0'); await pg.wait_for_timeout(300)
        await pg.screenshot(path='/tmp/m_form.png')
        await pg.fill('#f_amount','5000'); await pg.click('.sv'); await pg.wait_for_timeout(300)
        after = await pg.evaluate("()=>[...document.querySelectorAll('main .card div.num')].map(e=>e.textContent)")
        print(before, after)
        await go('bidrag'); await pg.wait_for_timeout(200)
        t = await pg.query_selector_all('table.pp'); print(await t[0].inner_text()); print(await t[1].inner_text())
        # same account validation
        await go('bidrag'); await pg.click('[data-add=transfer] >> nth=0'); await pg.wait_for_timeout(300)
        await pg.select_option('#f_owner','f'); await pg.dispatch_event('#f_owner','change'); await pg.click('[data-key=to][data-own=f]'); await pg.fill('#f_amount','10'); await pg.click('.sv'); await pg.wait_for_timeout(200)
        print('err', await pg.inner_text('#ferr'))
        print(errs); await b.close()
asyncio.run(main())
