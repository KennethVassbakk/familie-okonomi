import asyncio
from playwright.async_api import async_playwright
from pathlib import Path
APP = (Path(__file__).resolve().parent.parent / 'index.html').as_uri()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width':390,'height':844})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP); await pg.wait_for_timeout(300)
        w = lambda ms=300: pg.wait_for_timeout(ms); ev = pg.evaluate
        res = []
        def check(name, got, want): res.append((name, got == want, got, want))
        # Inn til felles = felles inntekt + summen av bidrag (samme tall som Bidrag-fanen)
        r = await ev("()=>{const m=curMonth(),r=calc(m,'f'),c=contrib([m]);return [Math.round(r.tin), Math.round(adults().reduce((s,p)=>s+c[p.id].sum,0)), Math.round(r.inc-r.tin), Math.round(r.own)]}")
        check('bidrag = Bidrag-fanen', r[0], r[1]); check('egen inntekt uendret', r[2], r[3])
        check('bidrag teller', r[0] > 0, True)
        # En ny overføring til felleskontoen øker felles inn med samme beløp
        before = await ev("calc(curMonth(),'f').left")
        await ev("()=>{S.transfers.push({id:'tt',owner:adults()[0].id,to:'f',amount:1234,date:today(),name:'',rep:'',src:'',skip:[]});save();}")
        check('overføring øker felles', round(await ev("calc(curMonth(),'f').left") - before), 1234)
        # En felles regning betalt av en voksen fra egen konto går i null for felles
        before = await ev("calc(curMonth(),'f').left")
        await ev("()=>{S.expenses.push({id:'ee',owner:'f',payer:adults()[0].id,amount:500,date:today(),name:'X',category:'Mat',kid:''});save();}")
        check('regning betalt av voksen går i null', round(await ev("calc(curMonth(),'f').left") - before), 0)
        # Alle og personlig er uendret av dette
        check('alle har ingen bidrag', await ev("calc(curMonth(),'all').tin"), 0)
        check('alle = voksne + felles', round(await ev("calc(curMonth(),'all').left")), round(await ev("calc(curMonth(),'f').left+adults().reduce((s,p)=>s+calc(curMonth(),p.id).left,0)")))
        # Visning
        await pg.click('[data-scope=f]'); await w()
        t = await pg.inner_text('.hero'); check('tekst', 'bidrag fra dere' in t, True)
        check('KPI Inn', await ev("document.querySelector('.kpi[data-tab=bidrag]')?.innerText.split('\\n')[0]"), 'Inn')
        for name, ok, got, want in res: print('OK ' if ok else 'FEIL', name, '' if ok else f'fikk {got}, ventet {want}')
        print(errs); await b.close()
asyncio.run(main())
