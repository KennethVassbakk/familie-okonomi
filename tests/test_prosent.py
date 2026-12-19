import asyncio
from playwright.async_api import async_playwright
from pathlib import Path
APP = (Path(__file__).resolve().parent.parent / 'index.html').as_uri()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width':390,'height':844})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP); await pg.wait_for_timeout(300)
        ev = pg.evaluate; res = []
        def check(name, got, want): res.append((name, got == want, got, want))
        pcts = await ev("[...document.querySelectorAll('.legend .pct')].map(x=>parseInt(x.textContent))")
        check('fem prosenter', len(pcts), 5)
        check('summerer til ca. 100', abs(sum(pcts) - 100) <= 2, True)
        c = await ev("(()=>{const c=calc(curMonth(),'all');return Math.round(c.fix/c.inc*100)})()")
        check('faste riktig', pcts[0], c)
        check('KPI viser prosent', 'av inntekten' in await pg.inner_text('.kpis'), True)
        check('Kredittkort-kategori', await ev("CATS.includes('Kredittkort') && !!CATCOL.Kredittkort"), True)
        await ev("openForm('expense')"); await pg.wait_for_timeout(300)
        check('i skjemaet', await ev("[...document.querySelectorAll('#f_category option')].some(o=>o.value==='Kredittkort')"), True)
        for name, ok, got, want in res: print('OK ' if ok else 'FEIL', name, '' if ok else f'fikk {got}, ventet {want}')
        print(errs); await b.close()
asyncio.run(main())
