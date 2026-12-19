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
        ev = pg.evaluate
        res = []
        def check(name, got, want): res.append((name, got == want, got, want))
        cm = await ev("curMonth()"); m3 = await ev("addMonth(curMonth(),-3)")

        # Ny fast overføring via skjemaet, datert for tre måneder siden den 31.
        await ev("()=>{S.transfers=[];save();}")
        await go('bidrag'); await w()
        await ev("openForm('transfer')"); await w()
        check('Gjentas vises', await ev("!document.querySelector('[data-k=rep]').hidden"), True)
        await pg.fill('#f_amount', '8000'); await pg.fill('#f_date', m3 + '-31' if await ev("daysIn(addMonth(curMonth(),-3))") == 31 else m3 + '-30')
        await pg.select_option('#f_rep', 'm'); await pg.fill('#f_name', 'Husleie-andel'); await pg.click('.sv'); await w()
        tr = await ev("S.transfers.map(t=>[t.date.slice(0,7),t.amount,t.rep,t.src?'kopi':'mal']).sort()")
        check('mal + tre kopier', len(tr), 4)
        check('kopier til og med denne måneden', sorted(x[0] for x in tr)[-1], cm)
        check('dato klemmes til månedens lengde', await ev("S.transfers.every(t=>Number(t.date.slice(8))<=daysIn(t.date.slice(0,7)))"), True)
        check('ikke flere ved ny render', await ev("()=>{render();render();return S.transfers.length}"), 4)
        check('deterministisk id', await ev("m=>S.transfers.some(t=>t.id===S.transfers.find(x=>x.rep==='m').id+'-'+m)", cm), True)

        # Bidrag-listen viser «fast»
        await go('bidrag'); await w()
        check('merket fast i listen', 'fast · Husleie-andel' in await pg.inner_text('#main'), True)

        # Sletting av en kopi: kommer ikke tilbake, angre gjør den tilbake
        cid = await ev("m=>S.transfers.find(t=>t.src&&t.date.startsWith(m)).id", cm)
        await ev("id=>openForm('transfer',id)", cid); await w()
        check('kopi: Gjentas skjult', await ev("document.querySelector('[data-k=rep]').hidden"), True)
        await pg.click('[data-act=delete]'); await w()
        check('slettet kopi kommer ikke tilbake', await ev("m=>{render();return S.transfers.filter(t=>t.date.startsWith(m)).length}", cm), 0)
        await pg.click('#toastundo'); await w()
        check('angre gir den tilbake', await ev("m=>S.transfers.filter(t=>t.date.startsWith(m)).length", cm), 1)
        check('angre fjerner skip', await ev("S.transfers.find(t=>t.rep==='m').skip"), [])

        # Kopier fra forrige måned hopper over faste
        await ev("()=>{S.transfers.push({id:'eng',owner:adults()[0].id,to:'f',amount:500,date:addMonth(curMonth(),-1)+'-10',name:'Engang',rep:'',src:'',skip:[]});save();render();}")
        await ev("()=>{const b=document.createElement('button');b.dataset.act='copyTransfers';document.body.appendChild(b);b.click();b.remove()}"); await w()
        check('kopier tar bare engangs', await ev("m=>S.transfers.filter(t=>t.date.startsWith(m)).map(t=>t.amount).sort((a,b)=>a-b)", cm), [500, 8000])

        # Stopp: sett malen til Nei, ingen nye kopier
        await ev("()=>{const t=S.transfers.find(t=>t.rep==='m');t.rep='';S.transfers=S.transfers.filter(x=>!(x.src&&x.date.startsWith(curMonth())));save();render();}")
        check('stoppet: ingen ny kopi', await ev("m=>S.transfers.filter(t=>t.src&&t.date.startsWith(m)).length", cm), 0)

        # Normalisering fra Sheets: skip som JSON-tekst
        check('normalisering', await ev("()=>{const t=normalize({...S,transfers:[{id:'z',owner:adults()[0].id,to:'f',amount:1,date:'2026-01-05',rep:'m',skip:'[\"2026-02\"]'}]}).transfers[0];return [t.rep,t.skip,t.src]}"), ['m', ['2026-02'], ''])

        for name, ok, got, want in res: print('OK ' if ok else 'FEIL', name, '' if ok else f'fikk {got}, ventet {want}')
        print(errs); await b.close()
asyncio.run(main())
