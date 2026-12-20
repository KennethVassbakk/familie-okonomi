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
        menu = "()=>{const b=document.createElement('button');b.dataset.add='choose';document.body.appendChild(b);b.click();b.remove()}"
        # sparing: ekstra kommer i tillegg til planen, og haker ikke av den faste
        await ev("()=>{S.savingtx=S.savingtx.filter(t=>!(t.savingId==='xbarn'&&t.date.startsWith(curMonth())));const s=S.savings.find(x=>x.id==='xbarn');s.due=28;s.monthly=500;save();render();}")
        base = await ev("saveMonth(S.savings.find(x=>x.id==='xbarn'),curMonth())")
        await ev(menu); await w(); await pg.click('[data-add=xsav]'); await w()
        check('ekstra forhåndsvalgt', await ev("document.querySelector('#f_extra').value"), '1')
        await pg.select_option('#f_savingId', 'xbarn'); await pg.fill('#f_amount', '2000'); await pg.click('.sv'); await w()
        check('plan + ekstra', await ev("saveMonth(S.savings.find(x=>x.id==='xbarn'),curMonth())"), base + 2000)
        check('fast ikke haket av', await ev("bills(curMonth(),'all').find(b=>b.kind==='saving'&&b.it.id==='xbarn').paid"), False)
        # lån: ekstra nedbetaling i tillegg
        LID = await ev("S.loans.find(l=>l.name==='Billån').id")
        await ev("id=>{S.payments=S.payments.filter(p=>!(p.loanId===id&&p.date.startsWith(curMonth())));save();}", LID)
        lb = await ev("calc(curMonth(),'all').loan")
        await ev(menu); await w(); await pg.click('[data-add=xpay]'); await w()
        check('ekstra lån forhåndsvalgt', await ev("document.querySelector('#f_extra').value"), '1')
        await pg.select_option('#f_loanId', LID); await w(100); await pg.fill('#f_amount', '10000'); await pg.fill('#f_interest', '0'); await pg.click('.sv'); await w()
        check('termin + ekstra', round(await ev("calc(curMonth(),'all').loan") - lb), 10000)
        check('termin ikke haket av', await ev("id=>bills(curMonth(),'all').find(b=>b.it.id===id)?.paid ?? false", LID), False)
        check('restgjeld ned', await ev("id=>remaining(S.loans.find(l=>l.id===id)) < S.loans.find(l=>l.id===id).balance", LID), True)
        # ekstra inntekt
        ib = await ev("calc(curMonth(),'all').inc")
        await ev(menu); await w(); await pg.click('[data-add=xinc]'); await w()
        check('engang forhåndsvalgt', await ev("document.querySelector('#f_freq').value"), 'once')
        await pg.fill('#f_name', 'Bonus'); await pg.fill('#f_amount', '15000'); await pg.click('.sv'); await w()
        check('inntekt økt', round(await ev("calc(curMonth(),'all').inc") - ib), 15000)
        check('transaksjon merket ekstra', await ev("txList(curMonth()).some(t=>t.note&&t.note.includes('ekstra'))"), True)
        for name, ok, got, want in res: print('OK ' if ok else 'FEIL', name, '' if ok else f'fikk {got}, ventet {want}')
        print(errs); await b.close()
asyncio.run(main())
