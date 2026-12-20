import asyncio
from playwright.async_api import async_playwright
from pathlib import Path
APP = (Path(__file__).resolve().parent.parent / 'index.html').as_uri()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width':390,'height':844})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP); await pg.wait_for_timeout(300)
        ev = pg.evaluate; w = lambda ms=300: pg.wait_for_timeout(ms); res = []
        def check(name, got, want): res.append((name, got == want, got, want))
        card = "[...document.querySelectorAll('section.card')].find(e=>e.querySelector('h2')?.textContent.startsWith('Kontoer'))"
        check('vises for Alle', await ev(f"!!{card}"), True)
        check('en rad per konto', await ev(f"{card}.querySelectorAll('.acrow').length"), await ev("accts().length"))
        check('saldo i dag', await ev(f"{card}.querySelector('.acrow b').textContent"), await ev("kr(acctBal(accts()[0].id))"))
        check('ved månedsslutt', await ev(f"{card}.querySelector('.acrow small').textContent.includes(kr(acctBal(accts()[0].id, curMonth()+'-'+pad(daysIn(curMonth())))))"), True)
        await pg.click('[data-scope=f]'); await w(); check('vises for Felles', await ev(f"!!{card}"), True)
        await ev("()=>{const b=document.querySelector('[data-scope]:not([data-scope=all]):not([data-scope=f])');b.click()}"); await w()
        check('skjult for voksen', await ev(f"!!{card}"), False)
        await pg.click('[data-scope=all]'); await w()
        await pg.click('.acrow[data-tab=kontoer]'); await w(); check('går til Kontoer', await ev("ui.tab"), 'kontoer')
        await ev("()=>{accts()[0].startDate='';render();}")
        await ev("t=>{const b=document.createElement('button');b.dataset.tab=t;document.body.appendChild(b);b.click();b.remove()}", 'oversikt'); await w()
        check('uten startsaldo: knapp', await ev(f"!!{card}.querySelector('[data-act=acctStart]')"), True)
        for name, ok, got, want in res: print('OK ' if ok else 'FEIL', name, '' if ok else f'fikk {got}, ventet {want}')
        print(errs); await b.close()
asyncio.run(main())
