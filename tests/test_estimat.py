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
        w = lambda ms=300: pg.wait_for_timeout(ms)
        res = []
        def check(name, got, want): res.append((name, got == want, got, want))

        # Boliglånet får varierende beløp uten registrerte innbetalinger
        await pg.evaluate("()=>{S.payments=S.payments.filter(p=>p.loanId!=='xbolig');const l=S.loans.find(x=>x.id==='xbolig');l.est='1';l.monthly=17000;l.due=1;S.fixed.forEach(f=>f.due=0);save();render();}"); await w()
        bill = await pg.evaluate("()=>[...document.querySelectorAll('.bill')].map(x=>x.innerText.replace(/\\s+/g,' ')).find(t=>t.includes('Boliglån'))")
        check('regning viser ca.', bill is not None and 'ca. 17' in bill, True)

        # Avhaking åpner skjema med estimatet, markert
        await pg.click('[data-act=paybill][data-id=xbolig]'); await w()
        check('skjema åpnes', await pg.evaluate("sheetState?.type"), 'payment')
        check('beløp forhåndsutfylt', await pg.evaluate("n(document.querySelector('#f_amount').value)"), 17000)
        check('beløp markert', await pg.evaluate("document.activeElement.id"), 'f_amount')
        await pg.keyboard.type('18234'); await pg.click('.sv'); await w()
        check('innbetaling lagret', await pg.evaluate("S.payments.filter(p=>p.loanId==='xbolig').map(p=>[p.amount,p.date.slice(0,7)])"), [[18234, await pg.evaluate("curMonth()")]])
        check('regning betalt', await pg.evaluate("bills(curMonth(),'all').find(b=>b.it.id==='xbolig').paid"), True)
        check('estimat = snitt', await pg.evaluate("loanEst(S.loans.find(x=>x.id==='xbolig'))"), 18234)

        # Snitt av tre siste måneder, flere innbetalinger i samme måned summeres
        await pg.evaluate("()=>{const m=curMonth();S.payments.push({id:'a',loanId:'xbolig',date:addMonth(m,-1)+'-20',amount:17000,interest:0},{id:'b',loanId:'xbolig',date:addMonth(m,-2)+'-20',amount:16000,interest:0},{id:'c',loanId:'xbolig',date:addMonth(m,-2)+'-25',amount:1000,interest:0},{id:'d',loanId:'xbolig',date:addMonth(m,-3)+'-20',amount:99999,interest:0});}")
        check('snitt 3 mnd', await pg.evaluate("loanEst(S.loans.find(x=>x.id==='xbolig'))"), round((18234+17000+17000)/3))
        # neste måned (ikke betalt) bruker estimatet i beregningen
        check('neste måned bruker estimat', await pg.evaluate("Math.round(calc(addMonth(curMonth(),1),'all').loan) >= Math.round((18234+17000+17000)/3)"), True)

        # «Registrer månedens terminer» hopper over lån som varierer
        await pg.evaluate("()=>{const m=addMonth(curMonth(),1);ui.month=m;S.payments=S.payments.filter(p=>!p.date.startsWith(m));render();}")
        await go('lan'); await w(); await pg.click('[data-act=payAll]'); await w()
        await pg.click('[data-act=confirmYes]'); await w()
        nm = await pg.evaluate("addMonth(curMonth(),1)")
        check('payAll hopper over varierende', await pg.evaluate("m=>S.payments.filter(p=>p.date.startsWith(m)).map(p=>p.loanId).includes('xbolig')", nm), False)
        check('payAll tar med andre', await pg.evaluate("m=>S.payments.filter(p=>p.date.startsWith(m)).length>0", nm), True)

        # Lån-listen og skjema
        txt = await pg.inner_text('#main')
        check('lån-listen viser varierer', 'varierer' in txt, True)
        await pg.click('[data-edit=loan]:has-text("Boliglån")'); await w()
        check('valget står på Varierer', await pg.evaluate("document.querySelector('#f_est').value"), '1')
        await pg.select_option('#f_est', ''); await pg.click('.sv'); await w()
        check('kan settes tilbake til fast', await pg.evaluate("S.loans.find(x=>x.id==='xbolig').est"), '')
        check('fast bruker termin igjen', await pg.evaluate("loanEst(S.loans.find(x=>x.id==='xbolig'))"), 17000)

        # Normalisering fra Sheets (tall 1 / tekst TRUE)
        check('normalisering', await pg.evaluate("[normalize({...S,loans:[{...S.loans[0],est:1}]}).loans[0].est, normalize({...S,loans:[{...S.loans[0],est:'TRUE'}]}).loans[0].est, normalize({...S,loans:[{...S.loans[0],est:''}]}).loans[0].est]"), ['1','1',''])

        # Lånt ut: valget skjules
        await pg.evaluate("()=>{closeSheet();}"); await w()
        await pg.evaluate("openForm('loan','xutl')"); await w()
        check('skjult for utlån', await pg.evaluate("document.querySelector('[data-k=est]').hidden"), True)

        for name, ok, got, want in res: print('OK ' if ok else 'FEIL', name, '' if ok else f'fikk {got}, ventet {want}')
        print(errs); await b.close()
asyncio.run(main())
