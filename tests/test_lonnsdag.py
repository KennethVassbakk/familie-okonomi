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
        # helg flyttes til fredag før
        check('lørdag -> fredag', await ev("payDate({due:20},'2026-06')"), '2026-06-19')
        check('søndag -> fredag', await ev("payDate({due:20},'2026-12')"), '2026-12-18')
        check('ukedag uendret', await ev("payDate({due:20},'2027-01')"), '2027-01-20')
        check('31. i kort måned', await ev("payDate({due:31},'2027-02')"), '2027-02-26')
        check('uten dag = 1.', await ev("payDate({due:0},'2027-01')"), '2027-01-01')
        # skjema
        await ev("openForm('income')"); await w()
        check('felt vises for månedlig', await ev("!document.querySelector('[data-k=due]').hidden"), True)
        check('måned skjult for månedlig', await ev("document.querySelector('[data-k=dueMonth]').hidden"), True)
        await pg.fill('#f_name', 'Lønn test'); await pg.fill('#f_amount', '40000'); await pg.fill('#f_due', '25')
        await pg.click('.sv'); await w()
        check('lagret', await ev("S.income.find(i=>i.name==='Lønn test').due"), 25)
        check('transaksjon på utbetalingsdagen', await ev("(()=>{const m=curMonth();return txList(m).find(t=>t.title==='Lønn test').date===payDate(S.income.find(i=>i.name==='Lønn test'),m)})()"), True)
        # feriepenger: årlig i juni
        await ev("()=>{S.income.push({id:'fp',name:'Feriepenger',owner:adults()[0].id,to:'',category:'Lønn',amount:50000,freq:'y',due:20,dueMonth:6,start:'2026-01-01',end:'',date:''});Object.assign(S,normalize(S));}")
        check('feriepenger i juni', await ev("txList('2027-06').find(t=>t.title==='Feriepenger')?.amount"), 50000)
        check('ikke i mai', await ev("!!txList('2027-05').find(t=>t.title==='Feriepenger')"), False)
        check('normalisering', await ev("(()=>{const r=normalize({...S,income:[{...S.income[0],due:'40',dueMonth:'x'}]}).income[0];return [r.due,r.dueMonth]})()"), [31, 0])
        await ev("t=>{const b=document.createElement('button');b.dataset.tab=t;document.body.appendChild(b);b.click();b.remove()}", 'inntekt'); await w()
        check('vises i listen', 'utbet' in await pg.inner_text('#main'), True)
        for name, ok, got, want in res: print('OK ' if ok else 'FEIL', name, '' if ok else f'fikk {got}, ventet {want}')
        print(errs); await b.close()
asyncio.run(main())
