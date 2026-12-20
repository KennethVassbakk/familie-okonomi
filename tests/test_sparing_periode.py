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
        await ev("()=>{S.fixed.forEach(f=>f.due=0);S.loans.forEach(l=>l.due=0);S.savingtx=S.savingtx.filter(t=>!(t.savingId==='xbarn'&&t.date.startsWith(curMonth())));save();render();}")
        # skjema
        await ev("openForm('saving','xbarn')"); await w()
        check('felt finnes', await ev("['due','start','end'].every(k=>!!document.querySelector('[data-k='+k+']'))"), True)
        await pg.fill('#f_due', '5'); await pg.fill('#f_end', await ev("addMonth(curMonth(),2)+'-28'")); await pg.click('.sv'); await w()
        sv = "S.savings.find(x=>x.id==='xbarn')"
        check('lagret', await ev(f"[{sv}.due, {sv}.end.slice(0,7)]"), [5, await ev("addMonth(curMonth(),2)")])
        # periode styrer planen
        check('aktiv denne mnd', await ev(f"savePlan({sv},curMonth())"), await ev(f"{sv}.monthly"))
        check('ikke etter slutt', await ev(f"savePlan({sv},addMonth(curMonth(),3))"), 0)
        check('calc bruker periode', await ev(f"Math.round(calc(addMonth(curMonth(),3),'all').save) < Math.round(calc(addMonth(curMonth(),2),'all').save)"), True)
        # vises i regninger og kan hakes av
        check('i regninger', await ev(f"bills(curMonth(),'all').some(b=>b.kind==='saving'&&b.it.id==='xbarn'&&!b.paid)"), True)
        await pg.click('[data-act=paybill][data-kind=saving][data-id=xbarn]'); await w()
        check('innskudd registrert på trekkdagen', await ev("S.savingtx.filter(t=>t.savingId==='xbarn'&&t.date.startsWith(curMonth())).map(t=>[t.date.slice(8),t.payer])"), [[await ev("pad(workDay(curMonth(),5))"), await ev(f"savFrom({sv})")]])
        check('betalt', await ev(f"bills(curMonth(),'all').find(b=>b.kind==='saving'&&b.it.id==='xbarn').paid"), True)
        await pg.click('#toastundo'); await w()
        check('angre', await ev("S.savingtx.some(t=>t.savingId==='xbarn'&&t.date.startsWith(curMonth()))"), False)
        # Månedens sparing bruker trekkdag og hopper over utenfor periode
        await ev("()=>{const m=addMonth(curMonth(),3);ui.month=m;render();const b=document.createElement('button');b.dataset.act='saveAll';document.body.appendChild(b);b.click();b.remove()}"); await w()
        if await ev("!!document.querySelector('[data-act=confirmYes]')"): await pg.click('[data-act=confirmYes]'); await w()
        check('saveAll hopper over utløpt', await ev("S.savingtx.some(t=>t.savingId==='xbarn'&&t.date.startsWith(addMonth(curMonth(),3)))"), False)
        check('transaksjon på trekkdag', await ev("txList(curMonth()).find(t=>t.type==='saving'&&t.it.id==='xbarn')?.date.slice(8)"), await ev("pad(workDay(curMonth(),5))"))
        for name, ok, got, want in res: print('OK ' if ok else 'FEIL', name, '' if ok else f'fikk {got}, ventet {want}')
        print(errs); await b.close()
asyncio.run(main())
