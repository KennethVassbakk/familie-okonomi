import asyncio
from playwright.async_api import async_playwright
from pathlib import Path
APP = (Path(__file__).resolve().parent.parent / 'index.html').as_uri()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width':390,'height':844})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP); await pg.wait_for_timeout(300)
        go = lambda t: pg.evaluate("t=>{const b=document.createElement('button');b.dataset.tab=t;document.body.appendChild(b);b.click();b.remove()}", t)
        tab = lambda: pg.evaluate("ui.tab")
        h = lambda: pg.evaluate("location.hash")
        sheet = lambda: pg.evaluate("!!document.querySelector('#scrim')")
        back = lambda: pg.evaluate("history.back()")
        w = lambda ms=300: pg.wait_for_timeout(ms)
        res = []
        def check(name, got, want): res.append((name, got == want, got, want))

        check('start', (await tab(), await h()), ('oversikt', ''))
        await go('faste'); await w(); await go('kategorier'); await w()
        check('etter to faner', (await tab(), await h()), ('kategorier', '#kategorier'))
        await back(); await w(); check('tilbake 1', (await tab(), await h()), ('faste', '#faste'))
        await back(); await w(); check('tilbake 2', (await tab(), await h()), ('oversikt', ''))
        await pg.evaluate("history.forward()"); await w(); check('fram', await tab(), 'faste')

        # ark lukkes med tilbake
        await pg.click('[data-add]'); await w(); check('ark åpent', await sheet(), True)
        await back(); await w(); check('tilbake lukker ark', (await sheet(), await tab()), (False, 'faste'))
        await back(); await w(); check('så forrige fane', await tab(), 'oversikt')

        # endret ark: tilbake spør først
        await go('faste'); await w(); await pg.click('[data-add]'); await w()
        await pg.fill('#f_amount', '123'); await back(); await w()
        check('endret ark blir stående', (await sheet(), await pg.evaluate("!!document.querySelector('.discard')")), (True, True))
        await pg.click('[data-act=discardYes]'); await w(); check('forkast lukker', await sheet(), False)
        await back(); await w(); check('ingen ekstra steg etter forkast', await tab(), 'oversikt')

        # ark lukket med knapp etterlater ikke en død oppføring
        await go('faste'); await w(); await pg.click('[data-add]'); await w()
        await pg.click('[data-act=close]'); await w(); check('lukket med knapp', await sheet(), False)
        await back(); await w(); check('ett trykk til forrige fane', await tab(), 'oversikt')

        # fanebytte fra et åpent ark
        await go('faste'); await w(); await pg.click('[data-add]'); await w()
        await go('sparing'); await w(); check('fane fra ark', (await sheet(), await tab()), (False, 'sparing'))
        await back(); await w(); check('tilbake fra den', (await sheet(), await tab()), (False, 'faste'))

        # direkte lenke og oppdatering
        await pg.goto(APP + '#sparing'); await w(); check('lenke til fane', await tab(), 'sparing')
        await pg.reload(); await w(); check('oppdatering', await tab(), 'sparing')

        for name, ok, got, want in res: print('OK ' if ok else 'FEIL', name, '' if ok else f'fikk {got}, ventet {want}')
        print(errs); await b.close()
asyncio.run(main())
