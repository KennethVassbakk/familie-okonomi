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
        w = lambda ms=300: pg.wait_for_timeout(ms); ev = pg.evaluate
        res = []
        def check(name, got, want): res.append((name, got == want, got, want))

        # Standardverdier for eksisterende sparing
        check('voksen eier -> egen', await ev("[S.savings.find(x=>x.id==='xfond').payFrom, adults()[0].id]"), [await ev("adults()[0].id")]*2)
        check('barn/felles -> felles', await ev("[S.savings.find(x=>x.id==='xbarn').payFrom, S.savings.find(x=>x.id==='xbuf').payFrom]"), ['f','f'])

        # Skjemaet har «Trekkes fra» med personer og kontoer
        await ev("openForm('saving','xbarn')"); await w()
        opts = await ev("[...document.querySelectorAll('[data-k=payFrom] option, [data-k=payFrom] button')].map(o=>o.textContent.trim())")
        check('valg: personer + kontoer', all(x in opts for x in ['Voksen 1','Voksen 2']) and len(opts) >= 3, True)
        acc = await ev("accts().find(a=>a.id!=='f')?.id || 'f'")
        await ev("a=>{const s=document.querySelector('#f_payFrom'); if(s){s.value=a;s.dispatchEvent(new Event('change',{bubbles:true}))} else document.querySelector(`[data-k=payFrom] [data-own=\"${a}\"]`).click()}", acc); await w(100)
        await pg.click('.sv'); await w()
        check('lagret', await ev("S.savings.find(x=>x.id==='xbarn').payFrom"), acc)

        # Vises i sparing-listen
        await go('sparing'); await w()
        check('vises i listen', ('fra ' + await ev("a=>payerName(a)", acc)) in await pg.inner_text('#main'), True)

        # Innskudd-skjema henter kontoen
        await ev("openForm('savingtx')"); await w()
        await pg.select_option('#f_savingId', 'xbarn'); await w(100)
        check('innskudd foreslår kontoen', await ev("sheetState.v.payer"), acc)
        await ev("closeSheet()"); await w()

        # Månedens sparing bruker kontoen
        await ev("()=>{const m=curMonth();S.savingtx=S.savingtx.filter(t=>!t.date.startsWith(m));save();render();}")
        await ev("()=>{const b=document.createElement('button');b.dataset.act='saveAll';document.body.appendChild(b);b.click();b.remove()}"); await w()
        await pg.click('[data-act=confirmYes]'); await w()
        check('saveAll bruker kontoen', await ev("m=>S.savingtx.find(t=>t.savingId==='xbarn'&&t.date.startsWith(m))?.payer", await ev("curMonth()")), acc)
        check('saveAll voksen fra egen', await ev("m=>S.savingtx.find(t=>t.savingId==='xfond'&&t.date.startsWith(m))?.payer", await ev("curMonth()")), await ev("adults()[0].id"))

        # Normalisering: ugyldig konto faller tilbake
        check('normalisering', await ev("normalize({...S,savings:[{...S.savings[0],owner:'k0',payFrom:'tull'}]}).savings[0].payFrom"), 'f')

        for name, ok, got, want in res: print('OK ' if ok else 'FEIL', name, '' if ok else f'fikk {got}, ventet {want}')
        print(errs); await b.close()
asyncio.run(main())
